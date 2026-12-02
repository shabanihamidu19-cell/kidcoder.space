/**
 * KIDCODER SECRET VAULT
 * Private file-management CMS
 * - Supabase Auth + Storage + Postgres + RLS
 * - No delete functionality (by design)
 * - Signed URLs only
 */

(function () {
  'use strict';

  // ---------- Config & Supabase client ----------
  const cfg = window.KIDCODER_VAULT_CONFIG || {};
  const SUPABASE_URL = cfg.SUPABASE_URL || '';
  const SUPABASE_ANON_KEY = cfg.SUPABASE_ANON_KEY || '';
  const BUCKET = cfg.STORAGE_BUCKET || 'kidcoder-vault';
  const MAX_SIZE = cfg.MAX_FILE_SIZE || 50 * 1024 * 1024;

  let supabase = null;
  let currentUser = null;
  let currentFolderId = null;   // null = root
  let currentFolderPath = '';
  let allFolders = [];
  let allFiles = [];
  let renameTarget = null;
  let previewTarget = null;

  // ---------- DOM refs ----------
  const $ = (sel) => document.querySelector(sel);
  const loginScreen = $('#loginScreen');
  const dashboard = $('#dashboard');
  const loginForm = $('#loginForm');
  const loginError = $('#loginError');
  const loginBtn = $('#loginBtn');
  const loginBtnText = $('#loginBtnText');
  const loginSpinner = $('#loginSpinner');
  const logoutBtn = $('#logoutBtn');
  const folderTree = $('#folderTree');
  const fileList = $('#fileList');
  const emptyState = $('#emptyState');
  const breadcrumb = $('#breadcrumb');
  const searchInput = $('#searchInput');
  const uploadBtn = $('#uploadBtn');
  const fileInput = $('#fileInput');
  const uploadZone = $('#uploadZone');
  const uploadProgress = $('#uploadProgress');
  const newFolderBtn = $('#newFolderBtn');
  const folderModal = $('#folderModal');
  const folderNameInput = $('#folderName');
  const createFolderBtn = $('#createFolderBtn');
  const cancelFolderBtn = $('#cancelFolderBtn');
  const renameModal = $('#renameModal');
  const renameInput = $('#renameInput');
  const confirmRenameBtn = $('#confirmRenameBtn');
  const cancelRenameBtn = $('#cancelRenameBtn');
  const previewModal = $('#previewModal');
  const previewTitle = $('#previewTitle');
  const previewContent = $('#previewContent');
  const closePreviewBtn = $('#closePreviewBtn');
  const downloadFromPreviewBtn = $('#downloadFromPreviewBtn');
  const toastEl = $('#toast');
  const menuToggle = $('#menuToggle');
  const sidebar = $('#sidebar');
  const refreshBtn = $('#refreshBtn');
  const statFiles = $('#statFiles');
  const statStorage = $('#statStorage');
  const statFolders = $('#statFolders');

  // ---------- Helpers ----------
  function toast(msg, type = 'success') {
    toastEl.textContent = msg;
    toastEl.className = 'toast show ' + type;
    setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function getFileIcon(mime, name) {
    if (!mime && name) {
      const ext = name.split('.').pop().toLowerCase();
      if (['jpg','jpeg','png','gif','webp','svg'].includes(ext)) return '🖼️';
      if (['mp4','webm','mov'].includes(ext)) return '🎬';
      if (ext === 'pdf') return '📄';
      if (['zip','rar','7z'].includes(ext)) return '📦';
      if (['html','css','js','ts','jsx','tsx'].includes(ext)) return '💻';
      if (['txt','md','doc','docx'].includes(ext)) return '📝';
    }
    if (mime) {
      if (mime.startsWith('image/')) return '🖼️';
      if (mime.startsWith('video/')) return '🎬';
      if (mime === 'application/pdf') return '📄';
      if (mime.includes('zip')) return '📦';
      if (mime.includes('javascript') || mime.includes('html') || mime.includes('css')) return '💻';
      if (mime.startsWith('text/') || mime.includes('word')) return '📝';
    }
    return '📎';
  }

  function isConfigReady() {
    return SUPABASE_URL && !SUPABASE_URL.includes('YOUR_PROJECT') &&
           SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');
  }

  // ---------- Auth ----------
  async function initSupabase() {
    if (!isConfigReady()) {
      loginError.textContent = 'Config missing. Edit config.js with your Supabase URL and anon key.';
      return false;
    }
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return true;
  }

  async function checkSession() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      currentUser = session.user;
      showDashboard();
      await loadData();
    } else {
      showLogin();
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    loginError.textContent = '';
    loginBtn.disabled = true;
    loginBtnText.classList.add('hidden');
    loginSpinner.classList.remove('hidden');

    const email = $('#email').value.trim();
    const password = $('#password').value;

    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      currentUser = data.user;
      showDashboard();
      await loadData();
      toast('Welcome back');
    } catch (err) {
      loginError.textContent = err.message || 'Login failed';
    } finally {
      loginBtn.disabled = false;
      loginBtnText.classList.remove('hidden');
      loginSpinner.classList.add('hidden');
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    currentUser = null;
    showLogin();
  }

  function showLogin() {
    loginScreen.style.display = 'flex';
    dashboard.classList.remove('active');
  }

  function showDashboard() {
    loginScreen.style.display = 'none';
    dashboard.classList.add('active');
  }

  // ---------- Data loading ----------
  async function loadData() {
    try {
      const [foldersRes, filesRes] = await Promise.all([
        supabase.from('folders').select('*').order('path'),
        supabase.from('files').select('*').order('created_at', { ascending: false })
      ]);

      if (foldersRes.error) throw foldersRes.error;
      if (filesRes.error) throw filesRes.error;

      allFolders = foldersRes.data || [];
      allFiles = filesRes.data || [];

      renderFolderTree();
      renderFiles();
      updateStats();
    } catch (err) {
      console.error(err);
      toast(err.message || 'Failed to load data', 'error');
    }
  }

  function updateStats() {
    const totalSize = allFiles.reduce((s, f) => s + (f.size || 0), 0);
    statFiles.textContent = allFiles.length;
    statStorage.textContent = formatBytes(totalSize);
    statFolders.textContent = allFolders.length;
  }

  // ---------- Folder tree ----------
  function renderFolderTree() {
    const roots = allFolders.filter(f => !f.parent_id);
    let html = `<div class="folder-item ${currentFolderId === null ? 'active' : ''}" data-id="" data-path="">
      <span class="icon">🏠</span> Root
    </div>`;

    function renderChildren(parentId, depth = 0) {
      const children = allFolders.filter(f => f.parent_id === parentId);
      if (!children.length) return '';
      let out = '<div class="folder-children">';
      children.forEach(f => {
        const active = currentFolderId === f.id ? 'active' : '';
        out += `<div class="folder-item ${active}" data-id="${f.id}" data-path="${f.path}">
          <span class="icon">📁</span> ${escapeHtml(f.name)}
        </div>`;
        out += renderChildren(f.id, depth + 1);
      });
      out += '</div>';
      return out;
    }

    roots.forEach(r => {
      const active = currentFolderId === r.id ? 'active' : '';
      html += `<div class="folder-item ${active}" data-id="${r.id}" data-path="${r.path}">
        <span class="icon">📁</span> ${escapeHtml(r.name)}
      </div>`;
      html += renderChildren(r.id);
    });

    folderTree.innerHTML = html;

    folderTree.querySelectorAll('.folder-item').forEach(el => {
      el.addEventListener('click', () => {
        currentFolderId = el.dataset.id || null;
        currentFolderPath = el.dataset.path || '';
        renderFolderTree();
        renderFiles();
        if (window.innerWidth < 769) sidebar.classList.remove('open');
      });
    });
  }

  // ---------- File list ----------
  function renderFiles() {
    const query = (searchInput.value || '').toLowerCase().trim();
    let files = allFiles;

    if (currentFolderId) {
      files = files.filter(f => f.folder_id === currentFolderId);
    } else if (!query) {
      // Root view shows recent files across all
      files = files.slice(0, 50);
    }

    if (query) {
      files = allFiles.filter(f =>
        f.name.toLowerCase().includes(query) ||
        (f.category && f.category.toLowerCase().includes(query))
      );
    }

    breadcrumb.innerHTML = currentFolderPath
      ? `📁 <span>${escapeHtml(currentFolderPath)}</span>`
      : (query ? `Search: “${escapeHtml(query)}”` : 'Recent & All Files');

    if (!files.length) {
      fileList.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');

    fileList.innerHTML = files.map(f => `
      <div class="file-card" data-id="${f.id}">
        <div class="file-icon">${getFileIcon(f.mime_type, f.name)}</div>
        <div class="file-name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
        <div class="file-meta">${formatBytes(f.size || 0)} · ${new Date(f.created_at).toLocaleDateString()}</div>
        <div class="file-actions">
          <button data-action="preview" title="Preview">👁</button>
          <button data-action="download" title="Download">↓</button>
          <button data-action="rename" title="Rename">✎</button>
        </div>
      </div>
    `).join('');

    fileList.querySelectorAll('.file-card').forEach(card => {
      const id = card.dataset.id;
      const file = allFiles.find(f => f.id === id);
      if (!file) return;

      card.querySelector('[data-action="preview"]').addEventListener('click', (e) => {
        e.stopPropagation();
        openPreview(file);
      });
      card.querySelector('[data-action="download"]').addEventListener('click', (e) => {
        e.stopPropagation();
        downloadFile(file);
      });
      card.querySelector('[data-action="rename"]').addEventListener('click', (e) => {
        e.stopPropagation();
        openRename(file);
      });
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&')
      .replace(/</g, '<')
      .replace(/>/g, '>')
      .replace(/"/g, '"');
  }

  // ---------- Upload ----------
  function triggerUpload() {
    fileInput.click();
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList);
    if (!files.length) return;

    uploadProgress.classList.remove('hidden');
    uploadProgress.innerHTML = '';

    for (const file of files) {
      if (file.size > MAX_SIZE) {
        toast(`${file.name} is too large (max 50 MB)`, 'error');
        continue;
      }

      const progressId = 'p-' + Math.random().toString(36).slice(2);
      uploadProgress.innerHTML += `
        <div class="progress-item" id="${progressId}">
          <span style="min-width:120px;overflow:hidden;text-overflow:ellipsis">${escapeHtml(file.name)}</span>
          <div class="progress-bar"><div class="progress-fill" style="width:0%"></div></div>
          <span class="pct">0%</span>
        </div>`;

      try {
        await uploadOne(file, progressId);
      } catch (err) {
        console.error(err);
        toast(`Failed: ${file.name}`, 'error');
        const el = document.getElementById(progressId);
        if (el) el.querySelector('.pct').textContent = 'Error';
      }
    }

    await loadData();
    setTimeout(() => uploadProgress.classList.add('hidden'), 2000);
  }

  async function uploadOne(file, progressId) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const folderPrefix = currentFolderPath ? currentFolderPath + '/' : '';
    const storagePath = `${folderPrefix}${Date.now()}_${safeName}`;

    // Upload to private storage
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (upErr) throw upErr;

    // Record metadata
    const category = guessCategory(file);
    const { error: dbErr } = await supabase.from('files').insert({
      name: file.name,
      folder_id: currentFolderId || null,
      storage_path: storagePath,
      size: file.size,
      mime_type: file.type || null,
      category
    });

    if (dbErr) throw dbErr;

    const el = document.getElementById(progressId);
    if (el) {
      el.querySelector('.progress-fill').style.width = '100%';
      el.querySelector('.pct').textContent = '100%';
    }
  }

  function guessCategory(file) {
    const name = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/.test(name)) return 'Images';
    if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) return 'Videos';
    if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'PDF';
    if (/\.(html|css|js|ts|jsx|tsx)$/.test(name)) return 'Code';
    if (/\.(zip|rar|7z)$/.test(name)) return 'Archives';
    if (/\.(doc|docx|txt|md)$/.test(name)) return 'Documents';
    return 'Other';
  }

  // ---------- Download (signed URL) ----------
  async function downloadFile(file) {
    try {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(file.storage_path, 60); // 60 seconds

      if (error) throw error;

      const a = document.createElement('a');
      a.href = data.signedUrl;
      a.download = file.name;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('Download started');
    } catch (err) {
      console.error(err);
      toast(err.message || 'Download failed', 'error');
    }
  }

  // ---------- Preview ----------
  async function openPreview(file) {
    previewTarget = file;
    previewTitle.textContent = file.name;
    previewContent.innerHTML = '<div style="text-align:center;padding:40px"><div class="spinner" style="margin:0 auto"></div></div>';
    previewModal.classList.add('open');

    try {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(file.storage_path, 120);

      if (error) throw error;
      const url = data.signedUrl;
      const mime = file.mime_type || '';
      const name = file.name.toLowerCase();

      if (mime.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/.test(name)) {
        previewContent.innerHTML = `<img src="${url}" alt="${escapeHtml(file.name)}" />`;
      } else if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) {
        previewContent.innerHTML = `<video src="${url}" controls autoplay style="max-width:100%"></video>`;
      } else if (mime === 'application/pdf' || name.endsWith('.pdf')) {
        previewContent.innerHTML = `<iframe src="${url}" title="PDF"></iframe>`;
      } else if (mime.startsWith('text/') || /\.(txt|md|html|css|js|json|xml)$/.test(name)) {
        const res = await fetch(url);
        const text = await res.text();
        previewContent.innerHTML = `<pre>${escapeHtml(text.slice(0, 50000))}</pre>`;
      } else {
        previewContent.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:40px">
          Preview not available for this file type.<br>Use Download instead.
        </p>`;
      }
    } catch (err) {
      previewContent.innerHTML = `<p style="color:var(--danger)">${escapeHtml(err.message)}</p>`;
    }
  }

  function closePreview() {
    previewModal.classList.remove('open');
    previewContent.innerHTML = '';
    previewTarget = null;
  }

  // ---------- Rename ----------
  function openRename(file) {
    renameTarget = file;
    renameInput.value = file.name;
    renameModal.classList.add('open');
    renameInput.focus();
  }

  async function confirmRename() {
    const newName = renameInput.value.trim();
    if (!newName || !renameTarget) return;

    try {
      const { error } = await supabase
        .from('files')
        .update({ name: newName, updated_at: new Date().toISOString() })
        .eq('id', renameTarget.id);

      if (error) throw error;

      toast('Renamed successfully');
      renameModal.classList.remove('open');
      renameTarget = null;
      await loadData();
    } catch (err) {
      toast(err.message || 'Rename failed', 'error');
    }
  }

  // ---------- Create folder ----------
  function openFolderModal() {
    folderNameInput.value = '';
    folderModal.classList.add('open');
    folderNameInput.focus();
  }

  async function createFolder() {
    const name = folderNameInput.value.trim().replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_');
    if (!name) {
      toast('Enter a valid folder name', 'error');
      return;
    }

    const path = currentFolderPath ? `${currentFolderPath}/${name}` : name;

    try {
      const { error } = await supabase.from('folders').insert({
        name,
        parent_id: currentFolderId || null,
        path
      });

      if (error) throw error;

      toast('Folder created');
      folderModal.classList.remove('open');
      await loadData();
    } catch (err) {
      toast(err.message || 'Could not create folder', 'error');
    }
  }

  // ---------- Drag & drop ----------
  function setupDragDrop() {
    ['dragenter', 'dragover'].forEach(evt => {
      uploadZone.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadZone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(evt => {
      uploadZone.addEventListener(evt, (e) => {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
      });
    });

    uploadZone.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files.length) handleFiles(files);
    });

    uploadZone.addEventListener('click', triggerUpload);
  }

  // ---------- Event bindings ----------
  function bindEvents() {
    loginForm.addEventListener('submit', handleLogin);
    logoutBtn.addEventListener('click', handleLogout);
    uploadBtn.addEventListener('click', triggerUpload);
    fileInput.addEventListener('change', () => handleFiles(fileInput.files));
    searchInput.addEventListener('input', () => renderFiles());
    newFolderBtn.addEventListener('click', openFolderModal);
    createFolderBtn.addEventListener('click', createFolder);
    cancelFolderBtn.addEventListener('click', () => folderModal.classList.remove('open'));
    confirmRenameBtn.addEventListener('click', confirmRename);
    cancelRenameBtn.addEventListener('click', () => {
      renameModal.classList.remove('open');
      renameTarget = null;
    });
    closePreviewBtn.addEventListener('click', closePreview);
    downloadFromPreviewBtn.addEventListener('click', () => {
      if (previewTarget) downloadFile(previewTarget);
    });
    refreshBtn.addEventListener('click', loadData);
    menuToggle.addEventListener('click', () => sidebar.classList.toggle('open'));

    // Close modals on overlay click
    [folderModal, renameModal, previewModal].forEach(m => {
      m.addEventListener('click', (e) => {
        if (e.target === m) m.classList.remove('open');
      });
    });

    setupDragDrop();
  }

  // ---------- Boot ----------
  async function boot() {
    const ready = await initSupabase();
    if (!ready) return;
    bindEvents();
    await checkSession();

    // Listen for auth changes
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        currentUser = null;
        showLogin();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
