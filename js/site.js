// 站内搜索（Pagefind）与标签即时筛选；无第三方请求。
let pagefind;
async function loadPagefind(){
  if(!pagefind){
    const url = new URL('pagefind/pagefind.js', document.baseURI).href;
    pagefind = await import(url);
  }
  return pagefind;
}
function debounce(fn, ms){
  let t; return (...args)=>{clearTimeout(t); t=setTimeout(()=>fn(...args), ms)};
}
const overlay = document.getElementById('searchOverlay');
const input = document.getElementById('searchInput');
const results = document.getElementById('searchResults');
function openSearch(){ if(!overlay) return; overlay.classList.add('open'); setTimeout(()=>input && input.focus(),30); }
function closeSearch(){ if(overlay) overlay.classList.remove('open'); }
document.getElementById('searchBtn')?.addEventListener('click', openSearch);
overlay?.addEventListener('click', e=>{ if(e.target===overlay) closeSearch(); });
document.addEventListener('keydown', e=>{
  if((e.key==='/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) || ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k')){ e.preventDefault(); openSearch(); }
  if(e.key==='Escape') closeSearch();
});
const runSearch = debounce(async ()=>{
  if(!input || !results) return;
  const q = input.value.trim();
  if(!q){ results.innerHTML=''; return; }
  try{
    const pf = await loadPagefind();
    const search = await pf.search(q, { filters: { section: 'life' } });
    const items = await Promise.all(search.results.slice(0,8).map(r=>r.data()));
    results.innerHTML = items.map(d=>`<a class="result" href="${d.url}"><b>${d.meta?.title || '未命名'}</b><small>生活 · ${d.excerpt ? d.excerpt.replace(/<[^>]*>/g,'').slice(0,80) : ''}</small></a>`).join('') || '<div class="result">没有找到匹配的内容</div>';
  }catch(err){
    results.innerHTML = '<div class="result">搜索索引尚未就绪</div>';
    console.warn('search failed', err);
  }
}, 220);
input?.addEventListener('input', runSearch);

document.querySelectorAll('.chipbar').forEach(bar=>{
  bar.addEventListener('click', e=>{
    const chip = e.target.closest('[data-tag]');
    if(!chip) return;
    e.preventDefault();
    const tag = chip.dataset.tag;
    bar.querySelectorAll('[data-tag]').forEach(c=>c.classList.toggle('active', c===chip));
    const scope = bar.dataset.scope;
    document.querySelectorAll(`.timeline[data-scope="${scope}"] .entry`).forEach(entry=>{
      const tags = (entry.dataset.tags || '').split('|');
      entry.style.display = (!tag || tags.includes(tag)) ? '' : 'none';
    });
  });
});
