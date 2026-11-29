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
  style.textContent = '#nexusCloudModal{position:fixed;inset:0;z-index:100;background:#050407e8;display:none;place-items:center;padding:16px}#nexusCloudModal.show{display:grid}#nexusCloudPanel{background:#1b191f;border:1px solid #e8bd69;padding:22px;width:min(760px,100%);max-height:92vh;overflow:auto}#nexusCloudPanel img.page{display:block;width:min(100%,650px);height:auto;margin:12px auto}';
  document.head.append(style);
  const modal = document.createElement('div');
  modal.id = 'nexusCloudModal';
  modal.innerHTML = '<section id="nexusCloudPanel"><button class="btn" id="nexusCloudClose">Close ×</button><div id="nexusCloudContent"></div></section>';
  document.body.append(modal);
  const content = document.getElementById('nexusCloudContent');
  let openMangaId = null;
  let openMangaTitle = 'Manga chapter';
  modal.addEventListener('click', event => {
    if (event.target === modal || event.target.id === 'nexusCloudClose') modal.classList.remove('show');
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
      card.innerHTML = `<div class="poster-wrap"><img loading="lazy" alt="${esc(manga.title)} cover" src="${esc(publicUrl(manga.cover_path))}"></div><div class="card-meta"><h3>${esc(manga.title)}</h3><small>${esc(manga.status)}</small></div><div class="card-desc">${esc(manga.description)}<br><span>${esc(manga.author)} · ${esc((manga.genres || []).join(', '))}</span></div><div class="card-actions"><button class="btn primary" data-open-manga="${esc(manga.id)}">Open Manga</button></div>`;
      grid.prepend(card);
    }
    window.applyNexusSearch?.();
  }
  window.nexusReloadCatalog = loadCatalog;

  async function openManga(mangaId) {
    openMangaId = mangaId;
    modal.classList.add('show');
    content.textContent = 'Loading manga…';
    const { data: manga, error } = await db.from('manga').select('*').eq('id', mangaId).single();
    if (error) {
      content.textContent = 'Could not load manga details.';
      return;
    }
    openMangaTitle = manga.title;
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
    content.innerHTML = `<h2>${esc(manga.title)}</h2><p>${esc(manga.author)} · ${esc(manga.status)} · ${esc((manga.genres || []).join(', '))}</p><p>${esc(manga.description)}</p><h3>Chapters</h3>${(chapters || []).map(chapter => `<button class="btn" data-cloud-chapter="${esc(chapter.id)}">Chapter ${esc(chapter.chapter_number)}${chapter.title ? ` · ${esc(chapter.title)}` : ''}</button>`).join('') || '<p>No published chapters yet.</p>'}`;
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
    if (mangaButton) {
      await openManga(mangaButton.dataset.openManga);
    }
  });
  content.addEventListener('click', async event => {
    if (event.target.closest('[data-back-to-chapters]') && openMangaId) {
      await openManga(openMangaId);
      return;
    }
    const chapterButton = event.target.closest('[data-cloud-chapter]');
    if (!chapterButton) return;
    content.innerHTML = '<p>Loading chapter pages…</p>';
    const { data: pages, error } = await db.from('chapter_pages')
      .select('page_number,storage_path')
      .eq('chapter_id', chapterButton.dataset.cloudChapter)
      .order('page_number');
    if (error) {
      content.textContent = 'Could not load chapter pages. Please try again.';
      return;
    }
    if (!pages?.length) {
      content.innerHTML = '<p>This chapter has no uploaded pages.</p><button class="btn" data-back-to-chapters>Back to chapters</button>';
      return;
    }
    content.innerHTML = `<button class="btn" data-back-to-chapters>← Back to chapters</button><h2>${esc(openMangaTitle)}</h2><div>${pages.map(page => `<img class="page" loading="lazy" src="${esc(publicUrl(page.storage_path))}" alt="Page ${page.page_number}">`).join('')}</div>`;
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
