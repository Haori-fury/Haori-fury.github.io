// 站内搜索（Pagefind）、标签与工作类型即时筛选；无第三方请求。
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
function escapeHtml(str){
  return String(str ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
async function warmSearch(){
  try{ const pf = await loadPagefind(); await pf.init?.(); }catch(err){ /* 预热失败不影响后续搜索 */ }
}
const overlay = document.getElementById('searchOverlay');
const input = document.getElementById('searchInput');
const results = document.getElementById('searchResults');
const searchBtn = document.getElementById('searchBtn');
let lastFocused;
function openSearch(){
  if(!overlay || overlay.classList.contains('open')) return;
  lastFocused = document.activeElement;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  searchBtn?.setAttribute('aria-expanded','true');
  document.body.style.overflow = 'hidden';
  warmSearch();
  setTimeout(()=>input && input.focus(),30);
}
function closeSearch(){
  if(!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden','true');
  searchBtn?.setAttribute('aria-expanded','false');
  document.body.style.overflow = '';
  if(lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
}
searchBtn?.addEventListener('click', openSearch);
document.getElementById('searchClose')?.addEventListener('click', closeSearch);
overlay?.addEventListener('click', e=>{ if(e.target===overlay) closeSearch(); });
if(overlay){
  document.addEventListener('keydown', e=>{
    const open = overlay.classList.contains('open');
    if((e.key==='/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) || ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k')){ e.preventDefault(); openSearch(); }
    if(e.key==='Escape'){ closeSearch(); return; }
    if(e.key==='Tab' && open){
      const focusable = Array.from(overlay.querySelectorAll('input, button, a[href]')).filter(el=>!el.disabled && el.offsetParent!==null);
      const first = focusable[0];
      const last = focusable[focusable.length-1];
      if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last?.focus(); }
      else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first?.focus(); }
    }
  });
}
let searchSequence = 0;
const runSearch = debounce(async ()=>{
  if(!input || !results) return;
  const sequence = ++searchSequence;
  const q = input.value.trim();
  if(!q){ results.innerHTML=''; return; }
  try{
    const pf = await loadPagefind();
    const search = await pf.search(q);
    const items = await Promise.all(search.results.slice(0,8).map(r=>r.data()));
    if(sequence!==searchSequence || q!==input.value.trim()) return;
    results.innerHTML = items.map(d=>{
      const title = escapeHtml(d.meta?.title || '未命名');
      const excerpt = escapeHtml(d.excerpt ? d.excerpt.replace(/<[^>]*>/g,'').slice(0,80) : '');
      const href = escapeHtml(d.url || '#');
      const label = (d.url||'').includes('/reading/') ? '拾文' : '生活';
      return '<a class="result" href="'+href+'"><b>'+title+'</b><small>'+label+' · '+excerpt+'</small></a>';
    }).join('') || '<div class="result">没有找到匹配的内容</div>';
  }catch(err){
    if(sequence!==searchSequence) return;
    results.innerHTML = '<div class="result">搜索暂时不可用，刷新一下再试</div>';
    console.warn('search failed', err);
  }
}, 140);
input?.addEventListener('input', runSearch);

/* 时间线筛选（标签 + 工作报告类型 + 工作页本地关键词 + 自动隐藏空月份） */
const filterState = {};
function applyTimelineFilter(scope){
  const timeline = document.querySelector('.timeline[data-scope="'+scope+'"]');
  const readingList = document.querySelector('.reading-list');
  const state = filterState[scope] || {};
  const tag = state.tag || '';
  const reportType = state.reportType || '';
  const query = (state.query || '').trim().toLowerCase();

  if(timeline){
    timeline.querySelectorAll('.entry').forEach(entry=>{
      const tags = (entry.dataset.tags || '').split('|').filter(Boolean);
      const matchTag = !tag || tags.includes(tag);
      const matchType = !reportType || entry.dataset.reportType === reportType;
      const matchQuery = !query || entry.textContent.toLowerCase().includes(query);
      entry.style.display = (matchTag && matchType && matchQuery) ? '' : 'none';
    });
    timeline.querySelectorAll('.month-group').forEach(group=>{
      const hasVisible = Array.from(group.querySelectorAll('.entry')).some(el=>el.style.display !== 'none');
      group.style.display = hasVisible ? '' : 'none';
    });
  }

  if(readingList && scope==='reading'){
    readingList.querySelectorAll('.reading-card').forEach(card=>{
      const tags = (card.dataset.tags || '').split('|').filter(Boolean);
      card.style.display = (!tag || tags.includes(tag)) ? '' : 'none';
    });
  }
}

document.addEventListener('click', e=>{
  const chip = e.target.closest('.chipbar [data-tag]');
  if(chip){
    e.preventDefault();
    const bar = chip.closest('.chipbar');
    const scope = bar?.dataset.scope;
    if(!scope) return;
    bar.querySelectorAll('[data-tag]').forEach(c=>{
      const active = c===chip;
      c.classList.toggle('active', active);
      c.setAttribute('aria-pressed', String(active));
    });
    filterState[scope] = { ...(filterState[scope] || {}), tag: chip.dataset.tag || '' };
    applyTimelineFilter(scope);
    return;
  }

  const typeBtn = e.target.closest('.typebar [data-report-type]');
  if(typeBtn){
    const bar = typeBtn.closest('.typebar');
    const scope = bar?.dataset.scope;
    if(!scope) return;
    bar.querySelectorAll('[data-report-type]').forEach(b=>{
      const active = b===typeBtn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    filterState[scope] = { ...(filterState[scope] || {}), reportType: typeBtn.dataset.reportType || '' };
    applyTimelineFilter(scope);
  }
});

document.addEventListener('input', e=>{
  if(e.target?.id !== 'workSearch') return;
  filterState.work = { ...(filterState.work || {}), query: e.target.value || '' };
  applyTimelineFilter('work');
});

/* 热力图在窄屏上默认展示最近日期 */
document.querySelectorAll('.heat-scroll').forEach(scroll=>{
  scroll.scrollLeft = scroll.scrollWidth;
});

/* 封面：进入时随机取一句，轻点换一句 */
(()=>{
  const raw = window.__BLOG_QUOTES__;
  const quotes = typeof raw === 'string' ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
  const qBox = document.getElementById('coverQuote');
  const cBox = document.getElementById('coverCite');
  if(!quotes.length || !qBox || !cBox) return;
  let last = -1;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const show = (animate = true)=>{
    let i = Math.floor(Math.random()*quotes.length);
    if(quotes.length > 1 && i === last) i = (i + 1 + Math.floor(Math.random()*(quotes.length-1))) % quotes.length;
    last = i;
    const apply = ()=>{
      qBox.innerHTML = quotes[i].text;
      cBox.textContent = '—— '+quotes[i].author+quotes[i].source;
    };
    if(!animate || reduceMotion.matches){ apply(); return; }
    qBox.style.opacity = 0;
    setTimeout(()=>{ apply(); qBox.style.opacity = 1; }, 170);
  };
  qBox.addEventListener('click', ()=>show(true));
  qBox.setAttribute('role','button');
  qBox.setAttribute('tabindex','0');
  qBox.setAttribute('aria-label','换一句引文');
  qBox.addEventListener('keydown', e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); show(true); } });
  show(false);
})();

/* 文章图片轮播：方向键、按钮、圆点、触摸滑动 */
document.querySelectorAll('.carousel').forEach(carousel=>{
  const track = carousel.querySelector('.carousel-track');
  const slides = Array.from(carousel.querySelectorAll('.carousel-slide'));
  const dots = Array.from(carousel.querySelectorAll('.carousel-dot'));
  const counter = carousel.querySelector('.carousel-counter');
  const prevBtn = carousel.querySelector('.carousel-btn.prev');
  const nextBtn = carousel.querySelector('.carousel-btn.next');
  if(!track || slides.length < 2) return;
  let current = 0;
  const total = slides.length;

  function goTo(index){
    current = (index + total) % total;
    track.style.transform = 'translateX(-' + (current * 100) + '%)';
    slides.forEach((s,i)=>s.classList.toggle('active', i===current));
    dots.forEach((d,i)=>{
      d.classList.toggle('active', i===current);
      d.setAttribute('aria-selected', String(i===current));
    });
    if(counter) counter.textContent = (current+1) + ' / ' + total;
  }

  prevBtn?.addEventListener('click', ()=>goTo(current-1));
  nextBtn?.addEventListener('click', ()=>goTo(current+1));
  dots.forEach((d,i)=>d.addEventListener('click', ()=>goTo(i)));

  carousel.addEventListener('keydown', e=>{
    if(e.key==='ArrowLeft'){ e.preventDefault(); goTo(current-1); }
    if(e.key==='ArrowRight'){ e.preventDefault(); goTo(current+1); }
  });
  carousel.setAttribute('tabindex','0');

  let touchStartX = 0;
  let touchDelta = 0;
  carousel.addEventListener('touchstart', e=>{ touchStartX = e.touches[0].clientX; touchDelta = 0; }, {passive:true});
  carousel.addEventListener('touchmove', e=>{ touchDelta = e.touches[0].clientX - touchStartX; }, {passive:true});
  carousel.addEventListener('touchend', ()=>{
    if(Math.abs(touchDelta) > 50) goTo(current + (touchDelta < 0 ? 1 : -1));
  });
});

/* 引文集：作者筛选 + 锚点跳转 */
(()=>{
  const bar = document.querySelector('.quotes-filter');
  if(!bar) return;
  const groups = Array.from(document.querySelectorAll('.quotes-group'));
  bar.addEventListener('click', e=>{
    const chip = e.target.closest('[data-author]');
    if(!chip) return;
    const author = chip.dataset.author;
    bar.querySelectorAll('[data-author]').forEach(c=>{
      const active = c===chip;
      c.classList.toggle('active', active);
      c.setAttribute('aria-pressed', String(active));
    });
    groups.forEach(g=>{
      g.style.display = (!author || g.dataset.author===author) ? '' : 'none';
    });
    if(author){
      const target = document.getElementById('quote-' + CSS.escape(author));
      if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
    } else {
      window.scrollTo({top:0, behavior:'smooth'});
    }
  });
})();

/* 拾文阅读缩放 */
(()=>{
  const pages = document.getElementById('readingPages');
  const levelEl = document.getElementById('zoomLevel');
  if(!pages || !levelEl) return;
  const KEY = 'reading-zoom';
  let zoom = parseInt(localStorage.getItem(KEY)) || 100;
  const MIN = 80, MAX = 250, STEP = 20;

  function apply(){
    zoom = Math.max(MIN, Math.min(MAX, zoom));
    pages.querySelectorAll('.reading-page img').forEach(img=>{
      img.style.width = zoom + '%';
    });
    pages.classList.toggle('zoomed', zoom > 100);
    levelEl.textContent = zoom + '%';
    localStorage.setItem(KEY, String(zoom));
  }

  document.getElementById('zoomIn')?.addEventListener('click', ()=>{ zoom += STEP; apply(); });
  document.getElementById('zoomOut')?.addEventListener('click', ()=>{ zoom -= STEP; apply(); });
  document.getElementById('zoomReset')?.addEventListener('click', ()=>{ zoom = 100; apply(); });
  apply();
})();