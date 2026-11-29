(() => {
  const config = window.NEXUS_SUPABASE_CONFIG;
  if (!config || !window.supabase) return;
  const db = window.supabase.createClient(config.url, config.anonKey);
  window.nexusSupabase = db;
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const publicUrl = path => path ? db.storage.from('nexus-media').getPublicUrl(path).data.publicUrl : '';
  const grid = document.querySelector('.manga-grid');
  async function loadCatalog() {
    if (!grid) return;
    const {data, error} = await db.from('manga').select('*').eq('published', true).order('created_at', {ascending:false});
    if (error) { console.error('Could not load shared manga catalog:', error.message); return; }
    grid.querySelectorAll('[data-cloud-item]').forEach(e => e.remove());
    for (const m of data || []) {
      const card = document.createElement('article'); card.className='manga-card reveal visible';
      card.dataset.cloudItem=m.id; card.dataset.adminItem=m.id; card.dataset.genres=(m.genres||[]).join(','); card.dataset.added=Date.parse(m.created_at)||0; card.dataset.popular=m.popular?'1':'0';
      card.innerHTML=`<div class="poster-wrap"><img loading="lazy" alt="${esc(m.title)} cover" src="${esc(publicUrl(m.cover_path))}"></div><div class="card-meta"><h3>${esc(m.title)}</h3><small>${esc(m.status)}</small></div><div class="card-desc">${esc(m.description)}<br><span>${esc(m.author)} · ${esc((m.genres||[]).join(', '))}</span></div><div class="card-actions"><button class="btn primary" data-open-manga="${m.id}">Open Manga</button></div>`;
      grid.prepend(card);
    }
    window.applyNexusSearch?.();
  }
  window.nexusReloadCatalog = loadCatalog;
  loadCatalog();
  db.from('site_settings').select('value').eq('key','homepage').maybeSingle().then(({data})=>{
    const s=data?.value||{}; if(s.title){const h=document.querySelector('.hero h1');if(h)h.textContent=s.title} if(s.subtitle){const p=document.querySelector('.hero p');if(p)p.textContent=s.subtitle}
    if(s.announcement){let b=document.getElementById('nexusAnnouncement');if(!b){b=document.createElement('div');b.id='nexusAnnouncement';b.className='wrap';b.style='padding:12px;color:#e8bd69;text-align:center';document.querySelector('.hero')?.before(b)}b.textContent=s.announcement}
  });
  const style=document.createElement('style');style.textContent='#nexusCloudModal{position:fixed;inset:0;z-index:100;background:#050407e8;display:none;place-items:center;padding:16px}#nexusCloudModal.show{display:grid}#nexusCloudPanel{background:#1b191f;border:1px solid #e8bd69;padding:22px;width:min(760px,100%);max-height:92vh;overflow:auto}#nexusCloudPanel img.page{display:block;width:min(100%,650px);height:auto;margin:12px auto}';document.head.append(style);
  const modal=document.createElement('div');modal.id='nexusCloudModal';modal.innerHTML='<section id="nexusCloudPanel"><button class="btn" id="nexusCloudClose">Close ×</button><div id="nexusCloudContent"></div></section>';document.body.append(modal);
  modal.addEventListener('click',e=>{if(e.target===modal||e.target.id==='nexusCloudClose')modal.classList.remove('show')});
  grid?.addEventListener('click',async e=>{const btn=e.target.closest('[data-open-manga]');if(!btn)return;const content=document.getElementById('nexusCloudContent');content.textContent='Loading manga…';modal.classList.add('show');const {data:m,error}=await db.from('manga').select('*').eq('id',btn.dataset.openManga).single();if(error){content.textContent='Could not load manga details.';return}const {data:chapters}=await db.from('chapters').select('id,chapter_number,title').eq('manga_id',m.id).eq('published',true).order('chapter_number',{ascending:false});content.innerHTML=`<h2>${esc(m.title)}</h2><p>${esc(m.author)} · ${esc(m.status)} · ${esc((m.genres||[]).join(', '))}</p><p>${esc(m.description)}</p><h3>Chapters</h3>${(chapters||[]).map(c=>`<button class="btn" data-cloud-chapter="${c.id}">Chapter ${esc(c.chapter_number)} ${esc(c.title)}</button>`).join('')||'<p>No published chapters yet.</p>'}`;
    content.onclick=async ev=>{const cb=ev.target.closest('[data-cloud-chapter]');if(!cb)return;content.innerHTML='<p>Loading pages…</p>';const {data:pages,error:pe}=await db.from('chapter_pages').select('page_number,storage_path').eq('chapter_id',cb.dataset.cloudChapter).order('page_number');if(pe){content.textContent='Could not load chapter pages.';return}content.innerHTML='<h2>'+esc(m.title)+'</h2><div>'+pages.map(p=>`<img class="page" loading="lazy" src="${esc(publicUrl(p.storage_path))}" alt="Page ${p.page_number}">`).join('')+'</div>'};
  });
  db.channel('nexus-public-catalog').on('postgres_changes',{event:'*',schema:'public',table:'manga'},loadCatalog).subscribe();
})();
