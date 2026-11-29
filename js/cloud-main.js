(() => {
  const config = window.NEXUS_SUPABASE_CONFIG;
  if (!config || !window.supabase) return;

  const db = window.supabase.createClient(config.url, config.anonKey);
  window.nexusSupabase = db;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const publicUrl = path => path ? db.storage.from('nexus-media').getPublicUrl(path).data.publicUrl : '';
  const grid = document.querySelector('.manga-grid');

  const style = document.createElement('style');
  style.textContent = `
    #nexusCloudModal{position:fixed;inset:0;z-index:100;background:#050407e8;display:none;place-items:center;padding:16px}
    #nexusCloudModal.show{display:grid}
    #nexusCloudPanel{background:#1b191f;border:1px solid #e8bd69;padding:22px;width:min(760px,100%);max-height:92vh;overflow:auto}
    #nexusCloudReader{z-index:120}
    #nexusCloudReader .reader-body{width:min(760px,calc(100% - 30px))}
    #nexusCloudReader .reader-intro{padding:20px 0 18px}
    #nexusCloudReader .reader-toolbar{justify-content:center}
    #nexusCloudReader .reader-toolbar select{min-width:150px}
    #nexusCloudReader .reader-settings{justify-content:center}
    #nexusCloudPages .cloud-page{min-height:650px}
    #nexusCloudPages .cloud-page .demo-panel{display:flex;justify-content:center;align-items:center;padding:0;background:transparent;border:0;min-height:110px}
    #nexusCloudPages .cloud-page img{display:block;width:100%;height:auto;max-height:none;object-fit:contain}
    #nexusCloudPages .cloud-page.reader-paper{background:#f4eee3;color:#211e21}
    #nexusCloudPages .cloud-page.reader-paper .demo-label{border-color:#211e21}
    #nexusCloudPages .cloud-page.reader-gray{background:#28272d;color:#f3f1f4}
    #nexusCloudPages .cloud-page.reader-gray .demo-label{border-color:#aaa5ad}
    #nexusCloudPages .cloud-page.reader-gray .demo-panel{background:#41414b}
    #nexusCloudPages.paged-mode .cloud-page{display:none}
    #nexusCloudPages.paged-mode .cloud-page.page-active{display:flex}
    #nexusCloudReader .reader-controls .btn:disabled{opacity:.45;cursor:default}
    @media(max-width:650px){#nexusCloudPages .cloud-page{min-height:0;padding:18px}#nexusCloudReader .reader-intro h2{font-size:36px}}
  `;
  document.head.append(style);

  const modal = document.createElement('div');
  modal.id = 'nexusCloudModal';
  modal.innerHTML = '<section id="nexusCloudPanel"><button class="btn" id="nexusCloudClose">Close ×</button><div id="nexusCloudContent"></div></section>';
  document.body.append(modal);
  const content = document.getElementById('nexusCloudContent');

  const reader = document.createElement('section');
  reader.id = 'nexusCloudReader';
  reader.className = 'reader';
  reader.tabIndex = -1;
  reader.innerHTML = `
    <div class="reader-bar">
      <div class="reader-title"><span id="nexusReaderMangaTitle">Manga</span><small id="nexusReaderAuthor"></small></div>
      <button class="btn" id="nexusReaderClose">✕ Close Reader</button>
    </div>
    <div class="reader-body">
      <div class="reader-intro">
        <div class="eyebrow">PROJECT NEXUS / UPLOADED READER</div>
        <h2 id="nexusReaderHeading">Chapter 1</h2>
        <p id="nexusReaderDescription">Uploaded manga chapter pages.</p>
        <div class="reader-toolbar">
          <label for="nexusReaderChapter">CHOOSE CHAPTER</label>
          <select id="nexusReaderChapter" aria-label="Choose chapter"></select>
          <div class="mode-switch" aria-label="Reading mode">
            <button class="btn mode-active" id="nexusVerticalMode" type="button">Vertical Scroll</button>
            <button class="btn" id="nexusPagedMode" type="button">Page by Page</button>
          </div>
        </div>
        <div class="reader-settings" id="nexusReaderSettings">
          <label for="nexusReaderTheme">PAGE THEME</label>
          <select id="nexusReaderTheme"><option value="dark">Midnight</option><option value="paper">Warm Paper</option><option value="gray">Soft Gray</option></select>
          <label for="nexusReaderFont">TEXT SIZE</label>
          <select id="nexusReaderFont"><option value="normal">Normal</option><option value="large">Large</option></select>
          <button class="btn" id="nexusReaderFullscreen" type="button">Full Screen</button>
        </div>
      </div>
      <div id="nexusCloudPages"></div>
      <div class="reader-controls page-controls" id="nexusPageControls">
        <button class="btn" id="nexusPrevPage" type="button">← Previous Page</button>
        <span id="nexusPageCount">PAGE 1 / 1</span>
        <button class="btn primary" id="nexusNextPage" type="button">Next Page →</button>
      </div>
      <div class="reader-controls">
        <button class="btn" id="nexusPrevChapter" type="button">← Previous Chapter</button>
        <span id="nexusChapterCount">CHAPTER 1 / 1</span>
        <button class="btn primary" id="nexusNextChapter" type="button">Next Chapter →</button>
      </div>
    </div>`;
  document.body.append(reader);

  const $ = id => document.getElementById(id);
  const pagesContainer = $('nexusCloudPages');
  let openMangaId = null;
  let openMangaTitle = 'Manga';
  let openMangaAuthor = '';
  let openMangaChapters = [];
  let activeChapterIndex = 0;
  let activePages = [];
  let pageIndex = 0;
  let readerMode = 'vertical';
  let pageObserver = null;

  function syncReaderTitle() {
    const chapter = openMangaChapters[activeChapterIndex];
    if (!chapter) return;
    $('nexusReaderMangaTitle').textContent = openMangaTitle;
    $('nexusReaderAuthor').textContent = openMangaAuthor.toUpperCase();
    $('nexusReaderHeading').textContent = `Chapter ${chapter.chapter_number}${chapter.title ? `: ${chapter.title}` : ''}`;
    $('nexusReaderDescription').textContent = 'Uploaded manga chapter pages.';
    $('nexusReaderChapter').value = chapter.id;
    $('nexusChapterCount').textContent = `CHAPTER ${activeChapterIndex + 1} / ${openMangaChapters.length}`;
    $('nexusPrevChapter').disabled = activeChapterIndex === 0;
    $('nexusNextChapter').disabled = activeChapterIndex >= openMangaChapters.length - 1;
  }

  function updatePageControls() {
    $('nexusPageCount').textContent = `PAGE ${activePages.length ? pageIndex + 1 : 0} / ${activePages.length}`;
    $('nexusPrevPage').disabled = pageIndex <= 0;
    $('nexusNextPage').disabled = pageIndex >= activePages.length - 1;
  }

  function setPage(index, scroll = true) {
    if (!activePages.length) return;
    pageIndex = Math.max(0, Math.min(activePages.length - 1, index));
    if (readerMode === 'paged') {
      pagesContainer.querySelectorAll('.cloud-page').forEach((page, i) => page.classList.toggle('page-active', i === pageIndex));
    }
    updatePageControls();
    if (scroll) pagesContainer.querySelectorAll('.cloud-page')[pageIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function loadChapterPages(chapterId) {
    const { data: pages, error } = await db.from('chapter_pages')
      .select('page_number,storage_path')
      .eq('chapter_id', chapterId)
      .order('page_number');
    if (error) {
      pagesContainer.innerHTML = '<p class="muted">Could not load chapter pages. Please try again.</p>';
      activePages = [];
      updatePageControls();
      return;
    }
    activePages = pages || [];
    pageIndex = 0;
    const chapter = openMangaChapters[activeChapterIndex];
    const chapterLabel = chapter?.chapter_number ?? '';
    pagesContainer.innerHTML = activePages.map((page, index) => `
      <div class="demo-page cloud-page${index === 0 ? ' page-active' : ''}" data-page-index="${index}">
        <div class="demo-label">NEXUS READER • ${esc(openMangaTitle.toUpperCase())} • CHAPTER ${esc(chapterLabel)} • PAGE ${String(index + 1).padStart(2, '0')}</div>
        <div class="demo-panel"><img loading="lazy" src="${esc(publicUrl(page.storage_path))}" alt="${esc(openMangaTitle)} page ${index + 1}"></div>
      </div>`).join('') || '<p class="muted">This chapter has no uploaded pages.</p>';
    pagesContainer.style.fontSize = $('nexusReaderFont').value === 'large' ? '1.15em' : '';
    pagesContainer.querySelectorAll('.cloud-page').forEach(page => {
      page.classList.toggle('reader-paper', $('nexusReaderTheme').value === 'paper');
      page.classList.toggle('reader-gray', $('nexusReaderTheme').value === 'gray');
    });
    if (pageObserver) pageObserver.disconnect();
    pageObserver = new IntersectionObserver(entries => {
      if (readerMode === 'paged') return;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          pageIndex = Number(entry.target.dataset.pageIndex) || 0;
          updatePageControls();
        }
      }
    }, { root: reader, threshold: 0.55 });
    pagesContainer.querySelectorAll('.cloud-page').forEach(page => pageObserver.observe(page));
    pagesContainer.classList.toggle('paged-mode', readerMode === 'paged');
    updatePageControls();
  }

  async function openUploadedChapter(chapterId) {
    const nextIndex = openMangaChapters.findIndex(chapter => chapter.id === chapterId);
    if (nextIndex >= 0) activeChapterIndex = nextIndex;
    syncReaderTitle();
    modal.classList.remove('show');
    reader.classList.add('show');
    document.body.style.overflow = 'hidden';
    reader.scrollTo({ top: 0 });
    await loadChapterPages(chapterId);
    reader.focus();
  }

  function closeReader() {
    reader.classList.remove('show');
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    if (pageObserver) pageObserver.disconnect();
  }

  $('nexusReaderClose').addEventListener('click', closeReader);
  reader.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeReader();
    if (readerMode === 'paged' && event.key === 'ArrowRight') setPage(pageIndex + 1);
    if (readerMode === 'paged' && event.key === 'ArrowLeft') setPage(pageIndex - 1);
  });
  $('nexusPrevPage').addEventListener('click', () => setPage(pageIndex - 1));
  $('nexusNextPage').addEventListener('click', () => setPage(pageIndex + 1));
  $('nexusPrevChapter').addEventListener('click', () => {
    if (activeChapterIndex > 0) openUploadedChapter(openMangaChapters[activeChapterIndex - 1].id);
  });
  $('nexusNextChapter').addEventListener('click', () => {
    if (activeChapterIndex < openMangaChapters.length - 1) openUploadedChapter(openMangaChapters[activeChapterIndex + 1].id);
  });
  $('nexusReaderChapter').addEventListener('change', event => openUploadedChapter(event.target.value));
  $('nexusVerticalMode').addEventListener('click', () => {
    readerMode = 'vertical';
    pagesContainer.classList.remove('paged-mode');
    $('nexusVerticalMode').classList.add('mode-active');
    $('nexusPagedMode').classList.remove('mode-active');
    pagesContainer.querySelectorAll('.cloud-page').forEach(page => page.classList.add('page-active'));
    if (pageObserver) pageObserver.disconnect();
    pageObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        pageIndex = Number(entry.target.dataset.pageIndex) || 0;
        updatePageControls();
      }
    }, { root: reader, threshold: 0.55 });
    pagesContainer.querySelectorAll('.cloud-page').forEach(page => pageObserver.observe(page));
  });
  $('nexusPagedMode').addEventListener('click', () => {
    readerMode = 'paged';
    pagesContainer.classList.add('paged-mode');
    $('nexusPagedMode').classList.add('mode-active');
    $('nexusVerticalMode').classList.remove('mode-active');
    pagesContainer.querySelectorAll('.cloud-page').forEach((page, index) => page.classList.toggle('page-active', index === pageIndex));
    if (pageObserver) pageObserver.disconnect();
    setPage(pageIndex, false);
  });
  $('nexusReaderTheme').addEventListener('change', () => {
    pagesContainer.querySelectorAll('.cloud-page').forEach(page => {
      page.classList.toggle('reader-paper', $('nexusReaderTheme').value === 'paper');
      page.classList.toggle('reader-gray', $('nexusReaderTheme').value === 'gray');
    });
  });
  $('nexusReaderFont').addEventListener('change', () => {
    pagesContainer.style.fontSize = $('nexusReaderFont').value === 'large' ? '1.15em' : '';
  });
  $('nexusReaderFullscreen').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await reader.requestFullscreen();
      else await document.exitFullscreen();
    } catch { $('nexusReaderDescription').textContent = 'Full screen is not available in this browser.'; }
  });

  modal.addEventListener('click', event => {
    if (event.target === modal || event.target.id === 'nexusCloudClose') {
      modal.classList.remove('show');
      document.body.style.overflow = '';
    }
  });

  async function loadCatalog() {
    if (!grid) return;
    const { data, error } = await db.from('manga').select('*').eq('published', true).order('created_at', { ascending: false });
    if (error) {
      console.error('Could not load shared manga catalog:', error.message);
      return;
    }
    grid.querySelectorAll('[data-cloud-item]').forEach(card => card.remove());
    for (const manga of data || []) {
      const card = document.createElement('article');
      card.className = 'manga-card reveal visible';
      card.dataset.cloudItem = manga.id;
      card.dataset.adminItem = manga.id;
      card.dataset.genres = (manga.genres || []).join(',');
      card.dataset.added = Date.parse(manga.created_at) || 0;
      card.dataset.popular = manga.popular ? '1' : '0';
      const staticCover = [...grid.querySelectorAll('.manga-card')].find(existing => existing.querySelector('h3')?.textContent.trim().toLowerCase() === String(manga.title).trim().toLowerCase())?.querySelector('img')?.src;
      card.innerHTML = `<div class="poster-wrap"><img loading="lazy" alt="${esc(manga.title)} cover" src="${esc(manga.cover_path ? publicUrl(manga.cover_path) : staticCover || '')}"></div><div class="card-meta"><h3>${esc(manga.title)}</h3><small>${esc(manga.status)}</small></div><div class="card-desc">${esc(manga.description)}<br><span>${esc(manga.author)} · ${esc((manga.genres || []).join(', '))}</span></div><div class="card-actions"><button class="btn primary" data-open-manga="${esc(manga.id)}">Open Manga</button></div>`;
      grid.prepend(card);
    }
    window.applyNexusSearch?.();
  }
  window.nexusReloadCatalog = loadCatalog;

  async function openManga(mangaId) {
    openMangaId = mangaId;
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
    content.textContent = 'Loading manga…';
    const { data: manga, error } = await db.from('manga').select('*').eq('id', mangaId).single();
    if (error) {
      content.textContent = 'Could not load manga details.';
      return;
    }
    openMangaTitle = manga.title;
    openMangaAuthor = manga.author || '';
    const { data: chapters, error: chapterError } = await db.from('chapters')
      .select('id,chapter_number,title,release_at')
      .eq('manga_id', manga.id)
      .eq('published', true)
      .lte('release_at', new Date().toISOString())
      .order('chapter_number', { ascending: true });
    if (chapterError) {
      content.textContent = 'Could not load chapters. Please try again.';
      return;
    }
    openMangaChapters = chapters || [];
    content.innerHTML = `<h2>${esc(manga.title)}</h2><p>${esc(manga.author)} · ${esc(manga.status)} · ${esc((manga.genres || []).join(', '))}</p><p>${esc(manga.description)}</p><h3>Chapters</h3>${openMangaChapters.map(chapter => `<button class="btn" data-cloud-chapter="${esc(chapter.id)}">Chapter ${esc(chapter.chapter_number)}${chapter.title ? ` · ${esc(chapter.title)}` : ''}</button>`).join('') || '<p>No published chapters yet.</p>'}`;
  }
  window.nexusOpenMangaByTitle = async title => {
    const { data: manga, error } = await db.from('manga').select('id').eq('title', title).maybeSingle();
    if (error || !manga) {
      modal.classList.add('show');
      content.textContent = 'This title is not in the shared manga catalog yet.';
      return;
    }
    await openManga(manga.id);
  };

  grid?.addEventListener('click', async event => {
    const mangaButton = event.target.closest('[data-open-manga]');
    if (mangaButton) await openManga(mangaButton.dataset.openManga);
  });
  content.addEventListener('click', event => {
    const chapterButton = event.target.closest('[data-cloud-chapter]');
    if (chapterButton) openUploadedChapter(chapterButton.dataset.cloudChapter);
  });

  loadCatalog();
  db.from('site_settings').select('value').eq('key', 'homepage').maybeSingle().then(({ data }) => {
    const settings = data?.value || {};
    if (settings.title) {
      const heading = document.querySelector('.hero h1');
      if (heading) heading.textContent = settings.title;
    }
    if (settings.subtitle) {
      const subtitle = document.querySelector('.hero p');
      if (subtitle) subtitle.textContent = settings.subtitle;
    }
    if (settings.announcement) {
      let banner = document.getElementById('nexusAnnouncement');
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'nexusAnnouncement';
        banner.className = 'wrap';
        banner.style = 'padding:12px;color:#e8bd69;text-align:center';
        document.querySelector('.hero')?.before(banner);
      }
      banner.textContent = settings.announcement;
    }
  });
  db.channel('nexus-public-catalog')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'manga' }, loadCatalog)
    .subscribe();
})();
