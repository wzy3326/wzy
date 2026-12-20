(function(){
  'use strict';
  var doc = document.documentElement;
  var mem = { themeMode: 'dark', adminOn: false, welcomeKey: '', view: 'home' };
  var store = {
    get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},
    set:function(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
  };

  /* 图片回退与文字占位 */
  var EXT_LIST = ['jpg','jpeg','png','webp','gif','svg'];
  var PREFIX_LIST = ['', 'assets/img/', 'img/'];
  function makePlaceholder(label, dark){
    var bg = dark ? '#0b172e' : '#eef2f8';
    var fg = dark ? '#d8b97c' : '#0b1f4b';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">' +
      '<rect width="100%" height="100%" fill="' + bg + '"/>' +
      '<rect x="20" y="20" width="760" height="560" fill="none" stroke="' + fg + '" stroke-width="2" stroke-dasharray="8 8" opacity="0.55"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="KaiTi,STKaiti,sans-serif" font-size="44" font-weight="700" fill="' + fg + '">' + label + '</text>' +
      '<text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="18" fill="' + fg + '" opacity="0.75">图片待补充 · 请放入同名文件</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function bindImageFallback(img){
    if(img.dataset.bound) return;
    img.dataset.bound = '1';
    var base = img.getAttribute('data-img');
    if(!base) return;
    var tried = {}, idx = 0, candidates = [];
    // 如果指定了 data-src 且扩展名已知，先尝试 data-src
    var direct = img.getAttribute('data-src');
    if(direct) candidates.push(direct);
    PREFIX_LIST.forEach(function(p){
      EXT_LIST.forEach(function(e){ candidates.push(p + base + '.' + e); });
    });
    function tryNext(){
      while(idx < candidates.length){
        var url = candidates[idx++];
        if(tried[url]) continue;
        tried[url] = 1; img.src = url; return;
      }
      img.src = makePlaceholder(img.getAttribute('data-placeholder') || base, doc.getAttribute('data-theme') === 'dark');
    }
    img.addEventListener('error', function(){ if(idx < candidates.length) tryNext(); });
    img.addEventListener('load', function(){
      if(base === 'logo'){ document.querySelectorAll('link[rel="icon"]').forEach(function(f){ f.href = img.src; }); }
    });
    tryNext();
  }
  function activateLazyImages(root){
    if(!root) return;
    root.querySelectorAll('img[data-img]').forEach(function(img){
      if(img.dataset.loaded) return;
      img.dataset.loaded = '1';
      bindImageFallback(img);
    });
  }
  document.querySelectorAll('img[data-img]').forEach(function(img){
    if(img.closest('#view-home') || img.closest('.site-header') || img.closest('.site-footer') || img.closest('.modal')){
      img.dataset.loaded = '1'; bindImageFallback(img);
    }
  });

  /* 入场动画 */
  function runEnterAnimations(root){
    if(!root) return;
    var selector = '.nav-shell,.welcome-inner,.announcement-bar,.promo-carousel,.glow-card,.glow-mini,.grid-2 > *,.grid-3 > *,.video-embed-wrap,.video-fallback,.page-head,.tab-bar,.red-dossier,.list-item,.fun-card,.future-box,.timeline-item,.member-card,.step,.egg';
    var nodes = [];
    if(root.matches && root.matches(selector)) nodes.push(root);
    root.querySelectorAll(selector).forEach(function(el){
      var view = el.closest('.view');
      if(view && !view.classList.contains('is-active')) return;
      nodes.push(el);
    });
    nodes.forEach(function(el, i){
      el.classList.remove('is-entering');
      el.style.setProperty('--enter-i', String(i % 10));
      void el.offsetWidth;
      el.classList.add('is-entering');
      var done = function(){ el.classList.remove('is-entering'); };
      el.addEventListener('animationend', done, { once: true });
      setTimeout(done, 700 + (i % 10) * 65 + 100);
    });
  }

  /* 主题三态 */
  var THEME_KEY = 'yuni-theme-v3';
  var themeBtns = {
    light: document.getElementById('theme-light'),
    dark: document.getElementById('theme-dark'),
    auto: document.getElementById('theme-auto')
  };
  function isNightHour(){ var h = new Date().getHours(); return h >= 18 || h < 6; }
  function resolveDark(mode){
    if(mode === 'dark') return true;
    if(mode === 'light') return false;
    return isNightHour();
  }
  function applyTheme(mode, animate){
    mem.themeMode = mode;
    if(animate){
      doc.classList.add('theme-anim');
      setTimeout(function(){ doc.classList.remove('theme-anim'); }, 480);
    }
    doc.setAttribute('data-theme', resolveDark(mode) ? 'dark' : 'light');
    Object.keys(themeBtns).forEach(function(k){ themeBtns[k].classList.toggle('is-active', k === mode); });
    store.set(THEME_KEY, mode);
  }
  mem.themeMode = store.get(THEME_KEY) || 'dark';
  if(['light','dark','auto'].indexOf(mem.themeMode) === -1) mem.themeMode = 'dark';
  applyTheme(mem.themeMode, false);
  Object.keys(themeBtns).forEach(function(k){
    themeBtns[k].addEventListener('click', function(){ applyTheme(k, true); });
  });
  setInterval(function(){
    if(mem.themeMode === 'auto'){
      var shouldDark = resolveDark('auto');
      var nowDark = doc.getAttribute('data-theme') === 'dark';
      if(shouldDark !== nowDark) applyTheme('auto', true);
    }
  }, 30000);
  var systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var onSystemThemeChange = function(){ if(mem.themeMode === 'auto') applyTheme('auto', true); };
  if(systemThemeQuery.addEventListener) systemThemeQuery.addEventListener('change', onSystemThemeChange);
  else if(systemThemeQuery.addListener) systemThemeQuery.addListener(onSystemThemeChange);

  /* 默认数据与管理员本地覆盖 */
  var ADMIN_DATA_KEY = 'yuni-admin-data-v40';
  var DEFAULT_DATA = {
    notice: '祝大家2027新年快乐！',
    navOpacity: 0,
    activities: [
      {status:'ONGOING · 进行中', title:'2026年终总结视频剪辑', desc:'正在整理并剪辑 2026 年度总结视频，回顾这一年的活动、名场面与共同经历。'},
      {status:'UPCOMING · 未来规划', title:'羽你同行社会实践课程', desc:'计划开展羽你同行社会实践课程，属于未来规划内容，具体安排将在后续公布。'},
      {status:'预计', title:'年度大混剪', desc:'从群建立或认识群成员那天开始，把所有经历过的图片、视频、活动，以及在网络上共同刷到的梗、视频混剪在一起。'}
    ],
    future: [
      {title:'第一阶段：基础官网成型', stage:'已完成 / 持续打磨', desc:'完成品牌 Logo、商务科技视觉、透明顶部导航、产品宣传轮播、光感模块、主题切换与响应式适配。'},
      {title:'第二阶段：内容归档与课程规划', stage:'进行中', desc:'整理 2026 年终总结、社会实践课程、年度大混剪、2025 年终混剪与知识库内容。'},
      {title:'第三阶段：互动与服务升级', stage:'规划中', desc:'完善在线反馈与投诉机制、管理员认证与资料下载；逐步开放成员投稿。'},
      {title:'第四阶段：长期运营', stage:'远期规划', desc:'形成年度年鉴、成员风采、工具导航库与社群纪念册。'}
    ]
  };
  function cloneDefaultData(){
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
  function normalizeAdminData(obj){
    if(!obj || typeof obj !== 'object' || Array.isArray(obj)) return cloneDefaultData();
    var activities = Array.isArray(obj.activities) ? obj.activities.map(function(it){
      it = it && typeof it === 'object' ? it : {};
      return { status:String(it.status || '进行中'), title:String(it.title || '').trim(), desc:String(it.desc || '') };
    }).filter(function(it){ return !!it.title; }) : cloneDefaultData().activities;
    var future = Array.isArray(obj.future) ? obj.future.map(function(it){
      it = it && typeof it === 'object' ? it : {};
      return { title:String(it.title || '').trim(), stage:String(it.stage || '规划中'), desc:String(it.desc || '') };
    }).filter(function(it){ return !!it.title; }) : cloneDefaultData().future;
    var opacity = Number(obj.navOpacity);
    if(!Number.isFinite(opacity)) opacity = 0;
    return {
      notice: typeof obj.notice === 'string' ? obj.notice : DEFAULT_DATA.notice,
      navOpacity: Math.max(0, Math.min(1, opacity)),
      activities: activities,
      future: future
    };
  }
  function loadAdminData(){
    var raw = store.get(ADMIN_DATA_KEY);
    if(!raw) return cloneDefaultData();
    try{ return normalizeAdminData(JSON.parse(raw)); }
    catch(e){ return cloneDefaultData(); }
  }
  var adminData = loadAdminData();
  function escapeHTML(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function applyNavOpacity(v){
    var val = Math.max(0, Math.min(1, Number(v) || 0));
    doc.style.setProperty('--nav-bg-alpha', String(val));
  }
  function renderNoticeMarquee(){
    var track = document.getElementById('notice-track');
    var viewport = track && track.parentElement;
    if(!track || !viewport) return;
    var text = adminData.notice || '暂无公告';
    track.innerHTML = '';

    // 每组固定显示两条公告，不再无限增加重复文字，避免视觉拥挤。
    var firstGroup = document.createElement('div');
    firstGroup.className = 'marquee-group';
    var firstItem = document.createElement('span');
    firstItem.textContent = text;
    var secondItem = document.createElement('span');
    secondItem.textContent = text;
    firstGroup.appendChild(firstItem);
    firstGroup.appendChild(secondItem);
    track.appendChild(firstGroup);

    var viewportWidth = Math.max(viewport.clientWidth, 1);
    var itemWidth = Math.max(firstItem.getBoundingClientRect().width, 1);
    var groupWidth = Math.max(viewportWidth, itemWidth * 2 + 64);
    firstGroup.style.width = groupWidth + 'px';

    // 复制整组作为循环接续，滚动距离始终等于一整组的宽度。
    var secondGroup = firstGroup.cloneNode(true);
    secondGroup.setAttribute('aria-hidden', 'true');
    track.appendChild(secondGroup);

    var duration = Math.max(18, Math.min(50, groupWidth / 32));
    track.style.animationDuration = duration + 's';
  }
  window.addEventListener('resize', function(){
    clearTimeout(window.__noticeResizeTimer);
    window.__noticeResizeTimer = setTimeout(renderNoticeMarquee, 120);
  });
  function renderAdminData(){
    renderNoticeMarquee();
    applyNavOpacity(adminData.navOpacity);
    var actWrap = document.getElementById('act-live-dynamic');
    var cardsHtml = '', listHtml = '';
    adminData.activities.forEach(function(it, i){
      if(i < 2){
        cardsHtml += '<article class="card"><span class="card-tag">' + escapeHTML(it.status) + '</span><h3>' + escapeHTML(it.title) + '</h3><p>' + escapeHTML(it.desc) + '</p></article>';
      }else{
        listHtml += '<div class="list-item"><time>' + escapeHTML(it.status) + '</time><div><h3>' + escapeHTML(it.title) + '</h3><p>' + escapeHTML(it.desc) + '</p></div></div>';
      }
    });
    actWrap.innerHTML = '<div class="grid-2">' + (cardsHtml || '<article class="card"><h3>暂无活动</h3><p>可通过本地编辑工具添加活动</p></article>') + '</div>' +
      (listHtml ? '<div class="list">' + listHtml + '</div>' : '');
    var futWrap = document.getElementById('future-dynamic');
    var phaseHtml = adminData.future.map(function(p){
      return '<div class="phase"><b>' + escapeHTML(p.title) + '</b><span>' + escapeHTML(p.stage) + '</span><p>' + escapeHTML(p.desc) + '</p></div>';
    }).join('');
    futWrap.innerHTML = '<h3>总体方向</h3><p>把「羽你同行」建设成可持续维护、可检索、可传承的社群官方网站：既能作为活动与历史的档案馆，也能作为成员学习、交流与展示的平台。</p>' + (phaseHtml || '<p>暂未公布未来规划。</p>');
  }
  renderAdminData();

  /* 本地内容编辑：不模拟登录状态，不把 localStorage 当作权限控制 */
  var adminBtn = document.getElementById('admin-toggle');
  mem.adminOn = false;
  function syncAdminUI(){
    adminBtn.textContent = '本地编辑';
    adminBtn.classList.remove('admin-on');
    updateWelcome(true);
  }
  syncAdminUI();
  function openAdminPanel(){
    document.getElementById('admin-notice').value = adminData.notice;
    document.getElementById('admin-activities').value = adminData.activities.map(function(a){
      return a.status + ' | ' + a.title + ' | ' + a.desc;
    }).join('\n');
    document.getElementById('admin-future').value = adminData.future.map(function(f){
      return f.title + ' | ' + f.stage + ' | ' + f.desc;
    }).join('\n');
    var pct = Math.round((adminData.navOpacity || 0) * 100);
    document.getElementById('admin-nav-opacity').value = String(pct);
    document.getElementById('admin-nav-opacity-val').textContent = pct + '%';
    document.getElementById('admin-msg').textContent = '';
    openModal('modal-admin');
  }
  adminBtn.addEventListener('click', openAdminPanel);
  document.getElementById('admin-nav-opacity').addEventListener('input', function(e){
    var v = Number(e.target.value);
    document.getElementById('admin-nav-opacity-val').textContent = v + '%';
    applyNavOpacity(v / 100);
  });
  document.getElementById('admin-save').addEventListener('click', function(){
    var notice = document.getElementById('admin-notice').value.trim();
    var acts = document.getElementById('admin-activities').value.split('\n').map(function(l){
      if(!l.trim()) return null;
      var p = l.split('|').map(function(x){return x.trim();});
      return {status:p[0]||'进行中', title:p[1]||'未命名活动', desc:p.slice(2).join(' | ')};
    }).filter(Boolean);
    var fut = document.getElementById('admin-future').value.split('\n').map(function(l){
      if(!l.trim()) return null;
      var p = l.split('|').map(function(x){return x.trim();});
      return {title:p[0]||'阶段', stage:p[1]||'规划中', desc:p.slice(2).join(' | ')};
    }).filter(Boolean);
    var navOpacity = Number(document.getElementById('admin-nav-opacity').value) / 100;
    adminData = normalizeAdminData({
      notice: notice,
      navOpacity: navOpacity,
      activities: acts,
      future: fut
    });
    var persisted = store.set(ADMIN_DATA_KEY, JSON.stringify(adminData));
    renderAdminData();
    document.getElementById('admin-msg').textContent = persisted
      ? '已应用并保存在当前浏览器。此数据不会自动同步到其他设备。'
      : '内容已应用到当前页面，但浏览器禁止本地存储；刷新后不会保留。';
  });
  document.getElementById('admin-reset').addEventListener('click', function(){
    adminData = cloneDefaultData();
    var persisted = store.set(ADMIN_DATA_KEY, JSON.stringify(adminData));
    renderAdminData();
    openAdminPanel();
    document.getElementById('admin-msg').textContent = persisted
      ? '已恢复默认内容并保存在当前浏览器。'
      : '已恢复默认内容到当前页面，但浏览器禁止本地存储；刷新后不会保留。';
  });

  /* 首页产品宣传轮播：仅保留 3 张 */
  var SLIDES = [
    {
      img:'logo', accent:'gold',
      tag:'OFFICIAL · 官方网站',
      title:'羽你同行官方网站',
      desc:'深海蓝与纯白字标，代表秩序、专业与团队；记录社群共同记忆，欢迎每一位朋友。',
      view:'about', anchor:'about-intro', cta:'了解我们'
    },
    {
      img:'无限进步', accent:'blue',
      tag:'VISION · 未来规划',
      title:'无限进步 · 未来规划',
      desc:'把「羽你同行」建设成可持续维护、可检索、可传承的社群官方网站，持续整理年度混剪与社会实践课程。',
      view:'about', anchor:'future', cta:'查看未来规划'
    },
    {
      img:'领导会谈', accent:'red',
      tag:'SPECIAL · 2007 会客室',
      title:'2007 会客室专题会谈简报',
      desc:'2026年7月16日，围绕《随州市国土空间总体规划（2025—2035年）》深化实施与动态维护的专题会谈归档。',
      view:'memes', anchor:'red-dossier', cta:'直达专题会谈简报'
    },
    {
      img:'001', accent:'blue',
      tag:'KNOWLEDGE · 思考与探索',
      title:'AI可以取代我，那我的意义是？',
      desc:'当人工智能能够完成越来越多的事情，人依然可以通过判断、创造、关系与选择，建立自己的意义。',
      view:'knowledge', anchor:'knowledge-ai', cta:'进入知识库'
    }
  ];
  var slidesEl = document.getElementById('promo-slides');
  var dotsEl = document.getElementById('promo-dots');
  var carousel = document.getElementById('carousel');
  var current = 0, timer = null, paused = false, INTERVAL = 6000;
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};

  SLIDES.forEach(function(s, idx){
    var el = document.createElement('article');
    el.className = 'promo-slide' + (idx === 0 ? ' is-active' : '');
    if(s.img === 'logo') el.classList.add('promo-slide--square-visual');
    else if(s.img === '无限进步') el.classList.add('promo-slide--wide-visual');
    else if(s.img === '领导会谈') el.classList.add('promo-slide--photo-4x3');
    if(s.accent === 'red') el.setAttribute('data-accent', 'red');
    el.setAttribute('data-target-view', s.view);
    el.setAttribute('data-target-anchor', s.anchor);
    el.innerHTML =
      '<div class="promo-copy">' +
        '<span class="promo-tag">' + s.tag + '</span>' +
        '<h2>' + s.title + '</h2>' +
        '<p>' + s.desc + '</p>' +
        '<div class="promo-cta-row">' +
          '<button class="promo-btn promo-btn-primary" type="button">' + s.cta + ' →</button>' +
        '</div>' +
      '</div>' +
      '<div class="promo-stage">' +
        '<div class="promo-media-frame">' +
          '<img data-img="' + s.img + '" data-src="' + s.img + (s.img === '无限进步' ? '.jpeg' : (s.img === '001' ? '.png' : '.jpg')) + '" alt="' + s.title + '">' +
        '</div>' +
      '</div>';
    slidesEl.appendChild(el);
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'promo-dot' + (idx === 0 ? ' is-active' : '');
    dot.setAttribute('aria-label', '切换到第 ' + (idx + 1) + ' 张轮播图');
    dot.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
    dot.addEventListener('click', function(e){ e.stopPropagation(); goSlide(idx); });
    dotsEl.appendChild(dot);
  });
  function fitPromoImage(img){
    if(!img || !img.naturalWidth || !img.naturalHeight) return;
    var frame = img.closest('.promo-media-frame');
    var stage = img.closest('.promo-stage');
    if(!frame || !stage) return;
    var ratio = img.naturalWidth / img.naturalHeight;
    var stageStyle = window.getComputedStyle(stage);
    var horizontalPadding = (parseFloat(stageStyle.paddingLeft) || 0) + (parseFloat(stageStyle.paddingRight) || 0);
    var maxWidth = Math.max(0, stage.clientWidth - horizontalPadding);
    var maxHeight = Math.min(420, Math.max(0, stage.clientHeight));
    if(window.matchMedia('(max-width: 860px)').matches) maxHeight = Math.min(260, maxHeight || 260);
    if(window.matchMedia('(max-width: 520px)').matches) maxHeight = Math.min(220, maxHeight || 220);
    if(!maxWidth || !maxHeight) return;
    var width = Math.min(maxWidth, maxHeight * ratio);
    var height = width / ratio;
    frame.style.width = width.toFixed(2) + 'px';
    frame.style.height = height.toFixed(2) + 'px';
    frame.style.aspectRatio = 'auto';
  }
  function loadSlide(idx){
    var slide = slidesEl.children[idx];
    if(!slide) return;
    var img = slide.querySelector('img[data-img]');
    if(img){
      if(!img.dataset.fitBound){
        img.dataset.fitBound = '1';
        img.addEventListener('load', function(){ fitPromoImage(img); });
      }
      if(img.complete && img.naturalWidth) fitPromoImage(img);
      if(!img.dataset.loaded){ img.dataset.loaded = '1'; bindImageFallback(img); }
    }
  }
  window.addEventListener('resize', function(){
    slidesEl.querySelectorAll('.promo-slide img').forEach(fitPromoImage);
  }, {passive:true});
  loadSlide(0); loadSlide(1);
  function goSlide(idx){
    var slides = slidesEl.querySelectorAll('.promo-slide');
    var dots = dotsEl.querySelectorAll('.promo-dot');
    slides.forEach(function(el, i){ el.classList.toggle('is-active', i === idx); });
    dots.forEach(function(el, i){ el.classList.toggle('is-active', i === idx); el.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    current = idx;
    loadSlide(idx);
    loadSlide((idx + 1) % SLIDES.length);
    restartProgress();
  }
  function nextSlide(){ goSlide((current + 1) % SLIDES.length); }
  function prevSlide(){ goSlide((current - 1 + SLIDES.length) % SLIDES.length); }
  slidesEl.addEventListener('click', function(e){
    if(e.target.closest('.promo-arrows') || e.target.closest('.promo-dots')) return;
    var btn = e.target.closest('[data-view]');
    if(btn){
      e.preventDefault();
      showView(btn.getAttribute('data-view'), btn.getAttribute('data-anchor') || '', true, true, true);
      return;
    }
    var slide = e.target.closest('.promo-slide');
    if(!slide) return;
    var v = slide.getAttribute('data-target-view');
    var a = slide.getAttribute('data-target-anchor') || '';
    if(v) showView(v, a, true, true, true);
  });
  function restartProgress(){
    clearInterval(timer);
    if(reducedMotion.matches || document.hidden) return;
    timer = setInterval(function(){ if(!paused) nextSlide(); }, INTERVAL);
  }
  carousel.addEventListener('mouseenter', function(){ paused = true; });
  carousel.addEventListener('mouseleave', function(){ paused = false; restartProgress(); });
  carousel.addEventListener('focusin', function(){ paused = true; });
  carousel.addEventListener('focusout', function(e){
    if(!carousel.contains(e.relatedTarget)){ paused = false; restartProgress(); }
  });
  document.addEventListener('visibilitychange', restartProgress);
  if(reducedMotion.addEventListener) reducedMotion.addEventListener('change', restartProgress);
  else if(reducedMotion.addListener) reducedMotion.addListener(restartProgress);
  restartProgress();

  /* 视图切换 + Hash 路由 */
  var views = document.querySelectorAll('.view');
  var header = document.getElementById('site-header');
  function closeDropdown(){
    var aboutDrop = document.getElementById('about-drop');
    if(aboutDrop) aboutDrop.classList.remove('is-open');
  }
  function scrollToTarget(el){
    if(!el) return;
    var offset = (header.classList.contains('is-compact') ? 66 : 86) + 14;
    var top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function showView(name, anchor, updateHash, pushHistory, animate){
    if(!document.getElementById('view-' + name)) name = 'home';
    mem.view = name;
    views.forEach(function(v){ v.classList.toggle('is-active', v.id === 'view-' + name); });
    document.querySelectorAll('.nav-link').forEach(function(b){
      if(b.getAttribute('data-view')) b.classList.toggle('is-active', b.getAttribute('data-view') === name);
    });
    var nav = document.getElementById('nav');
    if(nav) nav.classList.remove('is-open');
    var menuButton = document.getElementById('menu-toggle');
    if(menuButton) menuButton.setAttribute('aria-expanded', 'false');
    var aboutTriggerButton = document.getElementById('about-trigger');
    if(aboutTriggerButton) aboutTriggerButton.setAttribute('aria-expanded', 'false');
    closeDropdown();
    var active = document.getElementById('view-' + name);
    activateLazyImages(active);
    if(animate !== false) runEnterAnimations(active);
    if(name === 'home'){ loadSlide(current); loadSlide((current + 1) % SLIDES.length); }
    if(anchor){
      var target = document.getElementById(anchor);
      if(target){
        if(updateHash !== false){
          var h = '#' + name + '/' + anchor;
          if(pushHistory === false) history.replaceState({view:name, anchor:anchor}, '', h);
          else history.pushState({view:name, anchor:anchor}, '', h);
        }
        setTimeout(function(){ scrollToTarget(target); }, 60);
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if(updateHash !== false){
      var h2 = '#' + name;
      if(pushHistory === false) history.replaceState({view:name}, '', h2);
      else history.pushState({view:name}, '', h2);
    }
  }
  function parseHash(){
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if(!raw) return { view: 'home', anchor: '' };
    var parts = raw.split('/');
    var first = parts[0];
    var anchor = parts[1] || '';
    var knownViews = ['home','activities','knowledge','memes','about'];
    if(knownViews.indexOf(first) !== -1) return { view: first, anchor: anchor };
    var el = document.getElementById(first);
    if(el){
      var parentView = el.closest('.view');
      return { view: parentView ? parentView.id.replace('view-','') : 'home', anchor: first };
    }
    return { view: 'home', anchor: '' };
  }
  document.querySelectorAll('[data-view]').forEach(function(el){
    if(el.id === 'about-trigger') return;
    el.addEventListener('click', function(ev){
      var v = el.getAttribute('data-view');
      if(!v) return;
      ev.preventDefault();
      ev.stopPropagation();
      showView(v, el.getAttribute('data-anchor') || '', true, true, true);
    });
  });
  window.addEventListener('hashchange', function(){
    var parsed = parseHash();
    showView(parsed.view, parsed.anchor, false, false, true);
  });
  window.addEventListener('popstate', function(){
    var parsed = parseHash();
    showView(parsed.view, parsed.anchor, false, false, true);
  });

  /* 滚动导航收缩 */
  function onScroll(){
    if(window.scrollY > 28) header.classList.add('is-compact');
    else header.classList.remove('is-compact');
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 下拉菜单 */
  var aboutDrop = document.getElementById('about-drop');
  var closeTimer = null;
  var mobileNav = document.getElementById('nav');
  var menuToggle = document.getElementById('menu-toggle');
  function setMobileNavOpen(open){
    if(!mobileNav || !menuToggle) return;
    mobileNav.classList.toggle('is-open', !!open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if(aboutDrop){
    aboutDrop.addEventListener('mouseenter', function(){
      clearTimeout(closeTimer);
      if(window.innerWidth > 860) aboutDrop.classList.add('is-open');
    });
    aboutDrop.addEventListener('mouseleave', function(){
      if(window.innerWidth > 860){
        closeTimer = setTimeout(function(){ aboutDrop.classList.remove('is-open'); }, 180);
      }
    });
    var trigger = aboutDrop.querySelector('a.nav-link');
    trigger.addEventListener('click', function(e){
      e.preventDefault();
      if(window.innerWidth <= 860){
        if(mem.view !== 'about') showView('about', '', true, true, true);
        var open = !aboutDrop.classList.contains('is-open');
        setMobileNavOpen(true);
        aboutDrop.classList.toggle('is-open', open);
        trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      }else{
        showView('about', '', true, true, true);
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  }
  document.addEventListener('click', function(e){
    if(aboutDrop && !aboutDrop.contains(e.target)){
      closeDropdown();
      var aboutTrigger = document.getElementById('about-trigger');
      if(aboutTrigger) aboutTrigger.setAttribute('aria-expanded', 'false');
    }
    if(window.innerWidth <= 860 && mobileNav && menuToggle &&
       !mobileNav.contains(e.target) && !menuToggle.contains(e.target)){
      setMobileNavOpen(false);
    }
  });

  /* 活动页签 */
  document.querySelectorAll('.tab-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      var target = btn.getAttribute('data-tab-target');
      document.querySelectorAll('.tab-btn').forEach(function(b){ b.classList.toggle('is-active', b === btn); });
      document.querySelectorAll('.tab-pane').forEach(function(p){ p.classList.toggle('is-active', p.id === target); });
      var pane = document.getElementById(target);
      if(pane) runEnterAnimations(pane);
    });
  });

  /* 时钟 / 农历 / 天气 / 欢迎语 */
  function greeting(h){
    if(h < 6) return '凌晨好';
    if(h < 11) return '上午好';
    if(h < 14) return '中午好';
    if(h < 18) return '下午好';
    return '晚上好';
  }
  var lunarInfo = [
    0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
    0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
    0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
    0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
    0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
    0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0,
    0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
    0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6,
    0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
    0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
    0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
    0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
    0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
    0x05aa0,0x076a3,0x096d0,0x04bd7,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
    0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0
  ];
  function lYearDays(y){
    var i, sum = 348;
    for(i = 0x8000; i > 0x8; i >>= 1) sum += (lunarInfo[y - 1900] & i) ? 1 : 0;
    return sum + leapDays(y);
  }
  function leapMonth(y){ return lunarInfo[y - 1900] & 0xf; }
  function leapDays(y){ return leapMonth(y) ? ((lunarInfo[y - 1900] & 0x10000) ? 30 : 29) : 0; }
  function monthDays(y, m){ return (lunarInfo[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
  function solarToLunar(y, m, d){
    var firstYear = 1900, lastYear = firstYear + lunarInfo.length - 1;
    if(y < firstYear || y > lastYear) return '日期暂不支持';
    var baseDate = new Date(1900, 0, 31);
    var objDate = new Date(y, m - 1, d);
    if(objDate < baseDate || !Number.isFinite(objDate.getTime())) return '日期暂不支持';
    var offset = Math.floor((objDate - baseDate) / 86400000);
    var temp = 0, i;
    for(i = 1900; i < 2101 && offset > 0; i++){ temp = lYearDays(i); offset -= temp; }
    if(offset < 0){ offset += temp; i--; }
    var year = i, leap = leapMonth(i), isLeap = false;
    for(i = 1; i < 13 && offset > 0; i++){
      if(leap > 0 && i === leap + 1 && !isLeap){ --i; isLeap = true; temp = leapDays(year); }
      else { temp = monthDays(year, i); }
      if(isLeap && i === leap + 1) isLeap = false;
      offset -= temp;
    }
    if(offset === 0 && leap > 0 && i === leap + 1){
      if(isLeap){ isLeap = false; } else { isLeap = true; --i; }
    }
    if(offset < 0){ offset += temp; --i; }
    var month = i, day = offset + 1;
    var cnMonths = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
    var cnDays = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
    return (isLeap ? '闰' : '') + cnMonths[month - 1] + cnDays[day - 1];
  }
  function updateWelcome(force){
    var now = new Date();
    var key = greeting(now.getHours()) + '|' + mem.adminOn;
    if(!force && key === mem.welcomeKey) return;
    mem.welcomeKey = key;
    var wt = document.getElementById('welcome-title');
    if(mem.adminOn){
      wt.textContent = '羽你同行官方网站，欢迎您！管理员，' + greeting(now.getHours()) + '！';
    }else{
      wt.textContent = '羽你同行官方网站，欢迎您！' + greeting(now.getHours()) + '！';
    }
  }
  var lastDateKey = '';
  function updateClock(){
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    var ss = String(now.getSeconds()).padStart(2, '0');
    document.getElementById('clock-time').textContent = hh + ':' + mm + ':' + ss;
    var dateKey = now.getFullYear() + '-' + now.getMonth() + '-' + now.getDate();
    if(dateKey !== lastDateKey){
      lastDateKey = dateKey;
      var weeks = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
      document.getElementById('clock-date').textContent = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 ' + weeks[now.getDay()];
      document.getElementById('clock-lunar').textContent = '农历' + solarToLunar(now.getFullYear(), now.getMonth() + 1, now.getDate());
      var SPRING = {'2024':'02-10','2025':'01-29','2026':'02-17','2027':'02-06','2028':'01-26','2029':'02-13','2030':'02-03'};
      var MID = {'2024':'09-17','2025':'10-06','2026':'09-25','2027':'09-15','2028':'10-03','2029':'09-22','2030':'09-12'};
      var y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
      var today = new Date(y, now.getMonth(), now.getDate());
      function near(md){
        if(!md) return false;
        var p = md.split('-');
        var t = new Date(y, parseInt(p[0], 10) - 1, parseInt(p[1], 10));
        return Math.abs(Math.round((today - t) / 86400000)) <= 2;
      }
      var fest = '';
      if(near(SPRING[y])) fest = 'spring';
      else if(near(MID[y])) fest = 'midautumn';
      else if(m === 1 && d <= 2) fest = 'newyear';
      else if(m === 10 && d <= 7) fest = 'national';
      else if(m === 12 && d >= 24 && d <= 26) fest = 'christmas';
      if(fest) doc.setAttribute('data-festival', fest); else doc.removeAttribute('data-festival');
    }
    updateWelcome(false);
  }
  updateClock();
  setInterval(updateClock, 1000);

  var weatherCodes = {0:'晴',1:'大部晴朗',2:'多云',3:'阴',45:'雾',48:'霜雾',51:'小毛毛雨',53:'毛毛雨',55:'大毛毛雨',61:'小雨',63:'中雨',65:'大雨',71:'小雪',73:'中雪',75:'大雪',80:'阵雨',81:'强阵雨',82:'暴雨',95:'雷雨'};
  function setWeatherText(txt){ document.getElementById('weather-text').textContent = txt; }
  function fetchWeather(lat, lon){
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(lat) +
      '&longitude=' + encodeURIComponent(lon) + '&current_weather=true';
    fetch(url).then(function(r){
      if(!r.ok) throw new Error('weather request failed: ' + r.status);
      return r.json();
    }).then(function(data){
      if(data && data.current_weather && Number.isFinite(Number(data.current_weather.temperature))){
        var t = Math.round(Number(data.current_weather.temperature));
        var code = Number(data.current_weather.weathercode);
        var desc = weatherCodes[code] || '天气';
        setWeatherText(desc + ' ' + t + '°C');
      }else{
        setWeatherText('天气暂不可用');
      }
    }).catch(function(){ setWeatherText('天气暂不可用'); });
  }
  setWeatherText('等待定位授权');
  if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(function(pos){
      fetchWeather(pos.coords.latitude, pos.coords.longitude);
    }, function(err){
      setWeatherText(err && err.code === 1 ? '定位未授权' : '定位不可用');
    }, { timeout: 8000, maximumAge: 300000 });
  }else{
    setWeatherText('浏览器不支持定位');
  }

  document.getElementById('menu-toggle').addEventListener('click', function(){
    var nav = document.getElementById('nav');
    var open = !(nav && nav.classList.contains('is-open'));
    setMobileNavOpen(open);
    if(!open){
      closeDropdown();
      var aboutTriggerButton = document.getElementById('about-trigger');
      if(aboutTriggerButton) aboutTriggerButton.setAttribute('aria-expanded', 'false');
    }
  });

  /* 知识库详情 */
  var KNOWLEDGE = {
    guide: {
      title: '新人指南',
      body: '<h4>入群与活动须知</h4>' +
        '<p>1. 添加管理员 QQ：1627877291，或点击「联系我」按钮加好友；</p>' +
        '<p>2. 发送验证备注“羽你同行+年龄+昵称”，一定要备注，否则不通过；</p>' +
        '<p>3. 管理员会与你简单进行线上线下的沟通和交流，通过审核后即可加入；</p>' +
        '<p>4. 参与运动前请完成热身三部曲：手腕绕环 20 次、高抬腿 30 秒、弓步压腿各 10 次；约球建议 2 人以上组队。</p>'
    },
    essay: { title:'人生感悟', body:'<h4>把每一次出场都当作训练</h4><p>羽毛球教会我们的不只是输赢，还有节奏、复盘与长期主义。后续将在这里持续记录个人思考与阶段总结。</p>' },
    tools: { title:'电脑工具', body:'<h4>常用效率工具清单</h4><p>包含截图、压缩、系统维护、网络测试、文本编辑等常用工具整理。后续可做成卡片导航库，方便群成员直接跳转。</p>' },
    bilibili: { title:'B 站教程', body:'<h4>配套视频讲解</h4><p>知识库中的部分文章会配套 B 站视频，方便新手直观理解。本页上方已嵌入精选视频《AI可以取代我，那我的意义是？》。</p><p><a class="btn btn-primary" href="https://www.bilibili.com/video/BV1QMSjBREzr/" target="_blank" rel="noopener">前往 B 站观看</a></p>' },
    repair: { title:'电脑维修记录', body:'<h4>电脑故障排查与维修记录</h4><p>这里用于整理电脑软硬件故障排查过程、维修思路、更换配件与经验总结，方便后续查阅和分享。</p>' },
    note: { title:'随记与灵感', body:'<h4>日常短记</h4><p>这里用于记录碎片化灵感、待整理内容与临时笔记。可在后续版本中扩展为独立文章列表。</p>' }
  };
  document.querySelectorAll('[data-knowledge]').forEach(function(card){
    card.addEventListener('click', function(){
      var key = card.getAttribute('data-knowledge');
      var item = KNOWLEDGE[key];
      if(!item) return;
      document.getElementById('knowledge-modal-title').textContent = item.title;
      document.getElementById('knowledge-modal-body').innerHTML = item.body;
      openModal('modal-knowledge');
    });
  });

  /* 弹窗与表单 */
  function openModal(id){
    var m = document.getElementById(id);
    if(!m) return;
    closeModals();
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var focusTarget = m.querySelector('button, input, textarea, a[href]');
    if(focusTarget) setTimeout(function(){ focusTarget.focus(); }, 0);
  }
  function closeModals(){
    document.querySelectorAll('.modal').forEach(function(m){
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
    });
    document.body.style.overflow = '';
  }
  ['open-donate-card','open-donate-footer'].forEach(function(id){
    var el = document.getElementById(id);
    if(el) el.addEventListener('click', function(){ openModal('modal-donate'); });
  });
  document.getElementById('open-disclaimer').addEventListener('click', function(){ openModal('modal-disclaimer'); });
  document.getElementById('open-report').addEventListener('click', function(){ openModal('modal-report'); });
  document.querySelectorAll('[data-close-modal]').forEach(function(b){ b.addEventListener('click', closeModals); });
  document.querySelectorAll('.modal').forEach(function(m){
    m.addEventListener('click', function(e){ if(e.target === m) closeModals(); });
  });
  document.querySelectorAll('.tab').forEach(function(tab){
    tab.addEventListener('click', function(){
      var t = tab.getAttribute('data-tab');
      document.querySelectorAll('.tab').forEach(function(x){ x.classList.toggle('is-active', x === tab); });
      document.querySelectorAll('.form-panel').forEach(function(p){
        p.classList.toggle('is-active', p.getAttribute('data-panel') === t);
      });
    });
  });
  document.querySelectorAll('form[data-report]').forEach(function(form){
    form.addEventListener('submit', function(ev){
      ev.preventDefault();
      var kind = form.getAttribute('data-report');
      var fd = new FormData(form);
      var lines = ['【' + (kind === 'anon' ? '匿名举报/投诉' : '实名举报/投诉') + '】'];
      fd.forEach(function(v, k){ if(v) lines.push(k + '：' + v); });
      var text = lines.join('\n');
      var msg = form.querySelector('.form-msg');
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(function(){
          msg.style.whiteSpace = ''; 
          msg.textContent = '文本已复制。请自行通过 QQ 等渠道发送给管理员；本站未收到举报。';
        }).catch(function(){
          msg.style.whiteSpace = 'pre-wrap';
          msg.textContent = '自动复制不可用，请长按选择并复制以下内容，再自行发送给管理员：\n' + text;
        });
      }else{
        msg.style.whiteSpace = 'pre-wrap';
        msg.textContent = '自动复制不可用，请长按选择并复制以下内容，再自行发送给管理员：\n' + text;
      }
    });
  });

  /* 灯箱 */
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxCap = document.getElementById('lightbox-cap');
  var lightboxCount = document.getElementById('lightbox-count');
  var lbItems = [];
  var lbIndex = 0;
  function collectLightboxItems(){
    lbItems = [];
    document.querySelectorAll('[data-lightbox]').forEach(function(el){
      var key = el.getAttribute('data-lightbox');
      var img = el.tagName === 'IMG' ? el : el.querySelector('img');
      if(!img) return;
      lbItems.push({ el: el, img: img, key: key });
    });
  }
  function openLightbox(key){
    collectLightboxItems();
    var idx = -1;
    for(var i = 0; i < lbItems.length; i++){
      if(lbItems[i].el === key || lbItems[i].key === key){ idx = i; break; }
    }
    if(idx === -1 && lbItems.length) idx = 0;
    if(idx === -1) return;
    lbIndex = idx;
    showLightbox();
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
  }
  function showLightbox(){
    var item = lbItems[lbIndex];
    if(!item) return;
    if(!item.img.src || item.img.src.indexOf('about:blank') !== -1){ bindImageFallback(item.img); }
    lightboxImg.src = item.img.src || item.img.currentSrc || '';
    lightboxImg.alt = item.key;
    lightboxCap.textContent = item.key;
    lightboxCount.textContent = (lbIndex + 1) + ' / ' + lbItems.length;
  }
  function closeLightbox(){
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
  }
  document.addEventListener('click', function(e){
    var trigger = e.target.closest('[data-lightbox]');
    if(trigger && !e.target.closest('.lightbox')){
      e.preventDefault();
      openLightbox(trigger.getAttribute('data-lightbox'));
    }
  });
  document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
  document.getElementById('lightbox-prev').addEventListener('click', function(){
    lbIndex = (lbIndex - 1 + lbItems.length) % lbItems.length; showLightbox();
  });
  document.getElementById('lightbox-next').addEventListener('click', function(){
    lbIndex = (lbIndex + 1) % lbItems.length; showLightbox();
  });
  lightbox.addEventListener('click', function(e){ if(e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){ closeLightbox(); closeModals(); closeDropdown(); }
    if(lightbox.classList.contains('is-open')){
      if(e.key === 'ArrowLeft') document.getElementById('lightbox-prev').click();
      if(e.key === 'ArrowRight') document.getElementById('lightbox-next').click();
    }
  });

  /* 初始化 */
  var initial = parseHash();
  showView(initial.view, initial.anchor, false, false, false);
  requestAnimationFrame(function(){
    setTimeout(function(){
      runEnterAnimations(document.querySelector('.site-header'));
      runEnterAnimations(document.querySelector('.welcome-bar'));
      var activeView = document.querySelector('.view.is-active');
      if(activeView) runEnterAnimations(activeView);
      activateLazyImages(activeView);
    }, 30);
  });
})();
