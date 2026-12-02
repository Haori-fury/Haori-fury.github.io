// 站内搜索（Pagefind）与标签即时筛选；无第三方请求。
let pagefind;
async function loadPagefind(){
  if(!pagefind){
    const url = document.body.dataset.searchIndex || new URL('pagefind/pagefind.js', location.origin).href;
    pagefind = await import(url);
  }
  return pagefind;
}
function debounce(fn, ms){
  let t; return (...args)=>{clearTimeout(t); t=setTimeout(()=>fn(...args), ms)};
}
async function warmSearch(){
  try{ const pf = await loadPagefind(); await pf.init?.(); }catch(err){ /* 预热失败不影响后续搜索 */ }
}
const overlay = document.getElementById('searchOverlay');
const input = document.getElementById('searchInput');
const results = document.getElementById('searchResults');
function openSearch(){ if(!overlay) return; overlay.classList.add('open'); warmSearch(); setTimeout(()=>input && input.focus(),30); }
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
    results.innerHTML = '<div class="result">搜索暂时不可用，刷新一下再试</div>';
    console.warn('search failed', err);
  }
}, 140);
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

/* 封面：进入时随机取一句，轻点换一句 */
(()=>{ 
  const raw = window.__BLOG_QUOTES__;
  const quotes = typeof raw === 'string' ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
  const qBox = document.getElementById('coverQuote');
  const cBox = document.getElementById('coverCite');
  if(!quotes.length || !qBox || !cBox) return;
  let last = -1;
  const show = ()=>{
    let i = Math.floor(Math.random()*quotes.length);
    if(quotes.length > 1 && i === last) i = (i + 1 + Math.floor(Math.random()*(quotes.length-1))) % quotes.length;
    last = i;
    qBox.style.opacity = 0;
    setTimeout(()=>{
      qBox.innerHTML = quotes[i].text;
      cBox.textContent = `—— ${quotes[i].author}${quotes[i].source}`;
      qBox.style.opacity = 1;
    }, 170);
  };
  qBox.addEventListener('click', show);
  qBox.setAttribute('role','button');
  qBox.setAttribute('tabindex','0');
  qBox.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); show(); } });
  show();
})();
