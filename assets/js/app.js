(function () {
  // 데이터는 런타임에 .json 로드 (문안=content, 레이아웃=sitemap, 매니페스트=photos)
  let SM = null, PAGES = [], PHOTOS = {}, STAGE_W = 1920, STAGE_H = 1080, R = 34;
  const CONTENT = window.TEXTBOOK_CONTENT || { pages: [] }; // 타이틀/목차 카드(별도)
  const CONTENT_KEY = { title: 'cover', toc: 'toc' };

  const wrap = document.getElementById('stageWrap');
  const stage = document.getElementById('stage');
  const chrome = document.getElementById('chrome');
  const pagerInput = document.getElementById('pagerInput');
  const pagerTotal = document.getElementById('pagerTotal');
  const toastEl = document.getElementById('toast');

  let idx = 0;
  const history = [];
  const textCache = {};

  const GLYPH = {
    link: '⧉', share: '⤴', scrap: '\u{1F516}', note: '\u{1F4D3}', search: '\u{1F50D}',
    pdf: '⬇', fullscreen: '⛶', back: '←', portal: '\u{1F310}', map: '\u{1F4CD}', settings: '⚙', toc: '☰'
  };

  const HOME_SVG = '<svg viewBox="0 0 40 40" fill="none"><path d="M20 7 L34 19 H30 V33 H24 V24 H16 V33 H10 V19 H6 Z" fill="#fff"/></svg>';

  const ICONS = {
    home: HOME_SVG,
    share: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M29 22v7a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2h7"/><path d="M24 9h7v7"/><path d="M31 9 19 21"/></svg>',
    scrap: '<svg viewBox="0 0 40 40" fill="#fff"><path d="M13 7h14a2 2 0 0 1 2 2v25l-9-6.6L11 34V9a2 2 0 0 1 2-2z"/></svg>',
    note: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M27 8l5 5-16 16-6 2 2-6z"/><path d="M11 33h19"/></svg>',
    search: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><circle cx="18" cy="18" r="9"/><line x1="25" y1="25" x2="32" y2="32"/></svg>',
    pdf: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 8v15"/><path d="M13 17l7 7 7-7"/><path d="M9 29v3a1 1 0 0 0 1 1h20a1 1 0 0 0 1-1v-3"/></svg>',
    fullscreen: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 15v-5a1 1 0 0 1 1-1h5"/><path d="M25 9h5a1 1 0 0 1 1 1v5"/><path d="M31 25v5a1 1 0 0 1-1 1h-5"/><path d="M15 31h-5a1 1 0 0 1-1-1v-5"/></svg>',
    back: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12l-8 8 8 8"/><path d="M14 20h13"/></svg>',
    portal: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.5"><circle cx="20" cy="20" r="12"/><ellipse cx="20" cy="20" rx="5" ry="12"/><line x1="8" y1="20" x2="32" y2="20"/><line x1="11" y1="13" x2="29" y2="13"/><line x1="11" y1="27" x2="29" y2="27"/></svg>',
    map: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"><path d="M20 9c4.4 0 8 3.6 8 8 0 5.5-8 14-8 14s-8-8.5-8-14c0-4.4 3.6-8 8-8z"/><circle cx="20" cy="17" r="3.2"/></svg>',
    settings: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"><circle cx="20" cy="20" r="4.5"/><path d="M20 7l1.6 3.4 3.7-.6 1 3.6 3.4 1.6-.6 3.7L33 20l-2.6 2.8.6 3.7-3.4 1.6-1 3.6-3.7-.6L20 33l-1.6-3.4-3.7.6-1-3.6-3.4-1.6.6-3.7L7 20l2.6-2.8-.6-3.7 3.4-1.6 1-3.6 3.7.6z"/></svg>',
    toc: '<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"><line x1="14" y1="12" x2="31" y2="12"/><line x1="14" y1="20" x2="31" y2="20"/><line x1="14" y1="28" x2="31" y2="28"/><circle cx="9" cy="12" r="1.8" fill="#fff" stroke="none"/><circle cx="9" cy="20" r="1.8" fill="#fff" stroke="none"/><circle cx="9" cy="28" r="1.8" fill="#fff" stroke="none"/></svg>'
  }; const el = (t, c, css) => { const n = document.createElement(t); if (c) n.className = c; if (css) Object.assign(n.style, css); return n; };
  const px = v => v + 'px';
  // 고정 캐시 버전 — 에셋(사진/SVG/아이콘) 교체 시 아래 문자열을 수동으로 올릴 것 (브라우저 캐시 활용)
  const V = '?v=20261123';
  const pad3 = n => String(n).padStart(3, '0');

  // 2026-12-01: 무대 크기를 '실제로 보이는 화면' 기준으로 JS 계산 (모든 브라우저)
  //  - CSS 100vh 는 모바일에서 주소창이 접힌 높이 기준이라 스마트폰에서 무대 아래가 잘렸음
  //  - 스마트폰(짧은 변 600px 미만 + 터치)은 body.is-phone → 하단 페이지 번호 UI 숨김
  function viewSize() {
    const vv = window.visualViewport;
    return { W: vv ? vv.width : window.innerWidth, H: vv ? vv.height : window.innerHeight };
  }
  function sizeWrap() {
    if (noteEditing()) return;   // 탐방노트 입력 중 — 가상 키보드 때문에 보이는 높이가 줄어도 무대는 그대로 (아래 noteFit 이 처리)
    const { W, H } = viewSize();
    const w = Math.min(W, H * 16 / 9);
    wrap.style.width = w + 'px';
    wrap.style.height = (w * 9 / 16) + 'px';
    const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
    const shortSide = Math.min(window.screen ? screen.width : W, window.screen ? screen.height : H);
    document.body.classList.toggle('is-phone', touch && shortSide < 600);
  }

  // ===== 2026-12-01 탐방노트 — 터치 기기에서 가상 키보드가 올라오면 '편집 맞춤' =====
  //  키보드가 화면을 가리는 동안 노트 카드만 키보드 위 보이는 영역에 맞춰 크게 보여 준다(글자 약 15px 이상).
  //  키보드가 내려가면(또는 편집기를 벗어나면) 원래 배치로 돌아온다. 물리 키보드(크롬북 등)에서는 작동하지 않는다.
  const IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
  // 휴대폰·태블릿 OS(안드로이드·iOS·iPadOS). 아이패드 사파리는 Mac 으로 표시되므로 멀티터치로 함께 판별. PC·크롬북은 해당 없음
  const IS_MOBILE_OS = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || ((/Macintosh/.test(navigator.userAgent) || navigator.platform === 'MacIntel') && (navigator.maxTouchPoints || 0) > 1);
  const NOTEFIT = { on: false, s: 1, tx: 0, ty: 0, orig: null };
  let baseVH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  function noteEditing() {
    if (!IS_TOUCH || IS_MOBILE_OS) return false;   // 휴대폰·태블릿은 아래 '모바일 탐방노트'(스크롤 화면)가 처리
    const ae = document.activeElement;
    return !!(ae && ae.closest && ae.closest('.note-editor') && PAGES[idx] && PAGES[idx].type === 'note');
  }
  function noteFitOff() {
    if (!NOTEFIT.on) return;
    NOTEFIT.on = false; document.body.classList.remove('note-typing');
    const card = stage.querySelector('.note-card');
    if (card && NOTEFIT.orig) { card.style.width = NOTEFIT.orig.w; card.style.height = NOTEFIT.orig.h; }
    NOTEFIT.orig = null; sizeWrap(); layout();
  }
  function noteFit() {
    const vv = window.visualViewport, card = stage.querySelector('.note-card');
    if (!vv || !card || !noteEditing() || vv.height > baseVH - 80) { noteFitOff(); return; }
    if (!NOTEFIT.on) { NOTEFIT.orig = { w: card.style.width, h: card.style.height }; NOTEFIT.on = true; document.body.classList.add('note-typing'); }
    const ox = parseFloat(card.style.left) || 0, oy = parseFloat(card.style.top) || 0, ow = parseFloat(NOTEFIT.orig.w) || 950;
    const pad = 6, vw = vv.width, vh = vv.height;
    const s = Math.min(1, Math.max(scaleF(), 0.72, vw * 0.98 / ow));   // 0.72 ≒ 본문 21px → 화면 15px
    const cw = Math.min(ow, vw * 0.98 / s), ch = Math.max(120, (vh - pad * 2) / s);
    card.style.width = cw + 'px'; card.style.height = ch + 'px';
    const wr = wrap.getBoundingClientRect();
    NOTEFIT.s = s;
    NOTEFIT.tx = vv.offsetLeft - wr.left + (vw - cw * s) / 2 - ox * s;
    NOTEFIT.ty = vv.offsetTop - wr.top + pad - oy * s;
    layout();
  }
  // ===== 2026-12-01 모바일 탐방노트 (휴대폰·태블릿 전용, PC는 기존 화면 그대로) =====
  //  - 16:9 무대 대신 화면 전체를 쓰는 세로 스크롤 화면. 가로·세로 모두 사용 가능(세로 안내 화면을 띄우지 않음)
  //  - 크기는 '실제로 보이는 영역'(가상 키보드 위)에 맞춘다 → 키보드가 올라와도 노트가 가려지지 않음
  //  - 손가락으로 위아래로 끌어 노트 전체를 스크롤. 입력 중인 줄은 항상 보이는 영역 안으로 맞춘다
  function mnoteEl() { return document.getElementById('mnote'); }
  function mnoteFit() {
    const mn = mnoteEl(); if (!mn) return;
    const vv = window.visualViewport;
    mn.style.top = (vv ? vv.offsetTop : 0) + 'px'; mn.style.left = (vv ? vv.offsetLeft : 0) + 'px';
    mn.style.width = (vv ? vv.width : window.innerWidth) + 'px'; mn.style.height = (vv ? vv.height : window.innerHeight) + 'px';
  }
  function mnoteKeepCaret() {
    const mn = mnoteEl(), q = window._noteQuill; if (!mn || !q || !q.hasFocus()) return;
    const r = q.getSelection(); if (!r) return;
    const b = q.getBounds(r.index, r.length), cr = q.container.getBoundingClientRect(), mr = mn.getBoundingClientRect();
    const tb = mn.querySelector('.note-toolbar'), tbH = tb ? tb.offsetHeight : 0;
    const top = cr.top + b.top, bottom = cr.top + b.top + b.height;
    if (bottom > mr.bottom - 20) mn.scrollTop += bottom - (mr.bottom - 20);
    else if (top < mr.top + tbH + 12) mn.scrollTop -= (mr.top + tbH + 12 - top);
  }
  function mnoteClose() {
    const mn = mnoteEl(); if (!mn) return;
    const ae = document.activeElement; if (ae && mn.contains(ae) && ae.blur) ae.blur();
    mn.remove(); window._noteQuill = null; document.body.classList.remove('mnote-on');
  }
  function noteFitSoon() { setTimeout(noteFit, 60); setTimeout(noteFit, 350); }   // 키보드 애니메이션이 끝난 뒤 한 번 더
  document.addEventListener('focusin', noteFitSoon);
  document.addEventListener('focusout', noteFitSoon);

  function scaleF() { return wrap.clientWidth / STAGE_W; }
  function layout() {
    const s = scaleF();
    if (NOTEFIT.on) { stage.style.transform = `translate(${NOTEFIT.tx}px,${NOTEFIT.ty}px) scale(${NOTEFIT.s})`; return; }
    stage.style.transform = ZOOM.on ? `translate(${ZOOM.tx}px,${ZOOM.ty}px) scale(${s * ZOOM.k})` : `scale(${s})`;
    chrome.querySelectorAll('.hot').forEach(h => {
      const x = +h.dataset.x, y = +h.dataset.y, d = (+h.dataset.r || R) * 2 * s;
      h.style.left = (x * s) + 'px'; h.style.top = (y * s) + 'px'; h.style.width = d + 'px'; h.style.height = d + 'px';
    });
  }
  window.addEventListener('resize', () => { mnoteFit(); if (noteEditing()) { noteFit(); return; } if (ZOOM.on) zoomOff(true); sizeWrap(); layout(); checkPortrait(); });
  window.addEventListener('orientationchange', () => { const ae = document.activeElement; if (noteEditing() && ae && ae.blur) ae.blur(); setTimeout(() => { baseVH = window.visualViewport ? window.visualViewport.height : window.innerHeight; noteFitOff(); sizeWrap(); layout(); checkPortrait(); }, 400); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      if (mnoteEl()) { mnoteFit(); setTimeout(mnoteKeepCaret, 80); }
      if (noteEditing()) { noteFit(); return; }          // 탐방노트 입력 중: 키보드에 맞춰 노트 카드만 맞춤
      baseVH = window.visualViewport.height;            // 키보드 없는 상태의 보이는 높이
      noteFitOff(); if (ZOOM.on) return; sizeWrap(); layout();
    });
    window.visualViewport.addEventListener('scroll', () => { if (mnoteEl()) mnoteFit(); if (NOTEFIT.on) noteFit(); });
  }

  let tT;
  function toast(msg, ms) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => toastEl.classList.remove('show'), ms || 2200); }

  function makeHot(cfg, cls) {
    const b = document.createElement('button');
    b.className = 'hot ' + cls; b.dataset.x = cfg.x; b.dataset.y = cfg.y; b.dataset.action = cfg.action;
    if (cfg.r) b.dataset.r = cfg.r;
    const _inner = cfg.action === 'logo' ? '<img class="logo-img" src="assets/logo.png' + V + '" alt="국가보훈부">' : (ICONS[cfg.action] || GLYPH[cfg.action] || '');
    b.innerHTML = `<span class="glyph">${_inner}</span><span class="tip">${cfg.label || ''}</span>`;
    b.addEventListener('click', () => handle(cfg));
    return b;
  }
  function buildChrome() {
    const c = SM.chrome;
    chrome.appendChild(makeHot({ ...c.logo, action: 'logo' }, 'logo'));
    if (c.home) { const hb = makeHot({ ...c.home, action: 'home' }, 'rail home'); const g = hb.querySelector('.glyph'); if (g) g.innerHTML = HOME_SVG; chrome.appendChild(hb); }
    c.rail.forEach(r => chrome.appendChild(makeHot(r, 'rail')));
    c.top.forEach(t => chrome.appendChild(makeHot(t, 'top')));
  }

  const curPage = () => PAGES[idx];
  // 텍스트·사진 파일 키 — 화면상의 순번이 아니라 '원래 번호'로 찾는다.
  // textFile 이 지정된 페이지(코스별 마지막 페이지 등)는 그 이름을 쓰고 번호 계산에서 빠진다 → 기존 001~075 파일·사진 이름 그대로 유지
  let CKEYS = [];
  function buildKeys() { let n = 0; CKEYS = PAGES.map(p => p.textFile ? p.textFile : pad3(++n)); }
  const ckey = i => CKEYS[i] || pad3(i + 1);
  async function go(i, push = true) {
    if (i < 0 || i >= PAGES.length || i === idx) return;
    if (typeof closeToc === 'function') closeToc();
    if (ZOOM.on) zoomOff(true);
    const _dir = i > idx ? 1 : -1;
    if (push) history.push(idx);
    idx = i; await ensureContent(ckey(idx)); render(_dir);
  }
  function goId(id) { const i = PAGES.findIndex(p => p.id === id); if (i >= 0) go(i); }

  function handle(cfg) {
    const a = cfg.action, p = curPage();
    switch (a) {
      case 'logo': window.open(cfg.url || 'https://www.mpva.go.kr', '_blank'); break;
      case 'home': goId('title'); break;
      case 'portal': window.open(cfg.url, '_blank'); break;
      case 'back': if (ZOOM.on) zoomOff(true); if (history.length) { idx = history.pop(); ensureContent(ckey(idx)).then(render); } else go(Math.max(0, idx - 1), false); break;
      case 'map': if (p.mapPin && p.course) { goId(`c${p.course}-map`); } else { toast('이 페이지에서는 지도 이동이 비활성화입니다'); } break;
      case 'toc': openToc(); break;
      case 'share': copyText(location.href.split('#')[0] + '#' + p.id); break;
      case 'scrap': captureScrap(p); break;
      case 'note': goId('note'); break;
      case 'search': openSearch(); break;
      case 'pdf': { const l = document.createElement('a'); l.href = 'content/download.pdf'; l.download = '보훈교재.pdf'; document.body.appendChild(l); l.click(); l.remove(); toast('PDF 다운로드를 시작합니다'); break; }
      case 'fullscreen': if (!document.fullscreenElement) { document.documentElement.requestFullscreen?.(); } else { document.exitFullscreen?.(); } break;
    }
  }

  // 클립보드 복사 — 비보안 컨텍스트(http LAN 등)에서는 execCommand 폴백, 실패 시 실패 토스트
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(() => toast('링크가 복사되었습니다')).catch(() => legacyCopy(txt));
    } else legacyCopy(txt);
  }
  function legacyCopy(txt) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
      const ok = document.execCommand('copy'); ta.remove();
      toast(ok ? '링크가 복사되었습니다' : '복사에 실패했습니다 — 주소창의 주소를 이용하세요');
    } catch (e) { toast('복사에 실패했습니다 — 주소창의 주소를 이용하세요'); }
  }

  function renderText(t) {
    const n = el('div', 'tx f-' + (t.font || 'sans-r'), { left: px(t.x), top: px(t.y), fontSize: px(t.size), color: t.color || '#000' });
    if (t.w) n.style.width = px(t.w); if (t.align) n.style.textAlign = t.align; n.textContent = t.text; return n;
  }
  function renderCard(c) {
    const hot = el('div', 'card-hotspot toc-card', { left: px(c.x), top: px(c.y), width: px(c.w), height: px(c.h) });
    const img = el('img', 'toc-card-img'); img.src = c.img + V; img.draggable = false; hot.appendChild(img);
    if (c.category) hot.appendChild(renderText({ text: c.category, x: 0, y: c.badge_y - c.y, size: 18, font: 'sans-sb', color: '#fff', w: c.w, align: 'center' }));
    hot.appendChild(renderText({ text: c.region, x: 0, y: c.region_y - c.y, size: 20, font: 'sans-r', color: '#000', w: c.w, align: 'center' }));
    hot.appendChild(renderText({ text: c.title, x: (c.w - c.title_w) / 2, y: c.title_y - c.y, size: 44, font: 'sans-sb', color: '#000', w: c.title_w, align: 'center' }));
    hot.addEventListener('click', () => { const m = /^course(\d)$/.exec(c.id || ''); goId(m ? 'c' + m[1] + '-map' : 'c1-map'); });
    return hot;
  }
  // ===== 표지 QR 버튼 + 확대 오버레이 =====
  // 설정: content/01_title.js → cover.qr { image, caption }
  // QR 이미지 = 네이버 QR(https://m.site.naver.com/2m5HF). 연결 주소는 코드가 아니라 네이버 QR 관리 화면에서 변경 — 이미지는 그대로 둠
  let qrOv = null;
  function renderQrBtn(qr) {
    const b = el('button', 'qr-btn'); b.type = 'button'; b.setAttribute('aria-label', 'QR 코드 크게 보기');
    const im = el('img', 'qr-btn-img'); im.src = qr.image + V; im.alt = ''; im.draggable = false; b.appendChild(im);
    b.addEventListener('click', e => { e.stopPropagation(); openQr(qr); });
    return b;
  }
  function openQr(qr) {
    if (!qrOv) {
      qrOv = el('div', 'qr-ov'); qrOv.setAttribute('role', 'dialog'); qrOv.setAttribute('aria-modal', 'true'); qrOv.setAttribute('aria-label', 'QR 코드');
      qrOv.innerHTML = '<div class="qr-card"><button type="button" class="qr-close" aria-label="닫기"><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="6" x2="20" y2="20"/><line x1="20" y1="6" x2="6" y2="20"/></svg></button><img class="qr-img" alt="교재 바로가기 QR 코드" draggable="false"><div class="qr-cap"></div></div>';
      qrOv.addEventListener('click', closeQr);
      qrOv.querySelector('.qr-card').addEventListener('click', e => e.stopPropagation());
      qrOv.querySelector('.qr-close').addEventListener('click', closeQr);
      document.body.appendChild(qrOv);
    }
    qrOv.querySelector('.qr-img').src = qr.image + V;
    qrOv.querySelector('.qr-cap').textContent = qr.caption || '';
    qrOv.classList.add('open');
  }
  function closeQr() { if (qrOv) qrOv.classList.remove('open'); }
  function renderEditable(page, root) {
    const cp = CONTENT.pages.find(x => x.id === CONTENT_KEY[page.id]);
    if (page.type === 'toc') { root.classList.add('framed'); root.appendChild(el('div', 'frm-panel')); }
    else if (page.type === 'title') { root.classList.add('framed'); const ci = el('img', 'cover-img'); ci.src = page.bg + V; ci.draggable = false; root.appendChild(ci); if (cp && cp.qr) root.appendChild(renderQrBtn(cp.qr)); }
    else { const bg = el('div', 'bg'); bg.style.backgroundImage = `url("${page.bg}${V}")`; root.appendChild(bg); }
    if (cp) { (cp.texts || []).forEach(t => root.appendChild(renderText(t))); (cp.cards || []).forEach(c => root.appendChild(renderCard(c))); }
  }

  function addMapInteraction(page, root) {
    const cr = page.mapCardRect || { x: 733, y: 214, w: 562, h: 679 };
    const dim = el('div', 'map-dim');
    const card = el('img', 'map-card', { left: px(cr.x), top: px(cr.y), width: px(cr.w), height: px(cr.h) });
    dim.appendChild(card); root.appendChild(dim);
    const lay = el('div', 'map-hotspots'); root.appendChild(lay);
    let curLink = null;
    const open = (src, link) => { card.src = src + V; curLink = link || null; root.classList.add('map-open'); };
    const hide = () => root.classList.remove('map-open');
    const xbtn = el('button', 'map-close', { left: px(cr.x + cr.w - 46), top: px(cr.y - 23) }); xbtn.type = 'button'; xbtn.innerHTML = '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="6" x2="20" y2="20"/><line x1="20" y1="6" x2="6" y2="20"/></svg>';
    xbtn.addEventListener('click', e => { e.stopPropagation(); hide(); }); dim.appendChild(xbtn);
    dim.addEventListener('click', hide);
    card.addEventListener('click', e => { e.stopPropagation(); if (curLink) goId(curLink); });
    page.mapHotspots.forEach(h => {
      const b = el('div', 'map-hot', { left: px(h.x - h.r), top: px(h.y - h.r), width: px(h.r * 2), height: px(h.r * 2) });
      b.title = h.label;
      b.addEventListener('mouseenter', () => open(h.card, h.link));
      b.addEventListener('click', e => { e.stopPropagation(); open(h.card, h.link); });
      lay.appendChild(b);
    });
  }

  function appendAnnotated(parent, text, anns, used) {
    if (!anns || !anns.length) { parent.appendChild(document.createTextNode(text)); return; }
    let rest = text, guard = 0;
    while (rest.length && guard++ < 500) {
      let best = null, bi = Infinity;
      anns.forEach(a => { if (used && used.has(a.term)) return; const k = rest.indexOf(a.term); if (k >= 0 && (k < bi || (k === bi && a.term.length > best.term.length))) { bi = k; best = a; } });
      if (!best) { parent.appendChild(document.createTextNode(rest)); break; }
      if (bi > 0) parent.appendChild(document.createTextNode(rest.slice(0, bi)));
      const span = el('span', 'annot'); span.appendChild(document.createTextNode(best.term));
      const tip = el('span', 'annot-tip');
      const h = el('span', 'annot-h'); h.textContent = best.label || best.term; tip.appendChild(h);
      const dd = el('span', 'annot-d'); dd.textContent = best.def; tip.appendChild(dd);
      span.appendChild(tip); parent.appendChild(span);
      if (used) used.add(best.term);
      rest = rest.slice(bi + best.term.length);
    }
  }

  function renderTextBlocks(page, root, content) {
    const fam = { sans: 'var(--font-sans)', rounded: '"NanumSquare",var(--font-sans)' };
    const usedAnnot = new Set();
    (page.textBlocks || []).forEach(b => {
      const val = content && content.text ? content.text[b.id] : null;
      if (val == null) return;
      const anns = (content && content.annotations) || [];
      const n = el('div', 'txt-block', {
        left: px(b.x), top: px(b.y), width: px(b.w), fontSize: px(b.size),
        color: b.color || '#1d1d1b', fontFamily: fam[b.family] || 'var(--font-sans)', fontWeight: String(b.weight || 400),
        textAlign: b.align || 'left', lineHeight: String(b.lineHeight || 1.5)
      });
      if (b.type === 'section' && val && typeof val === 'object') {
        n.appendChild(el('div', 'sec-bullet'));
        if (val.label) { const l = el('div', 'sec-label'); l.textContent = val.label; n.appendChild(l); }
        if (val.body) { const bd = el('div', 'sec-body'); appendAnnotated(bd, val.body, anns, usedAnnot); n.appendChild(bd); }
      }
      else if (Array.isArray(val)) { val.forEach(t => { const p = el('p', 'txt-para'); appendAnnotated(p, t, anns, usedAnnot); n.appendChild(p); }); }
      else n.textContent = val;
      root.appendChild(n);
    });
  }

  function positionTip(tip, rc, place) {
    if (place === 'right') { tip.style.left = px(rc.x + rc.w + 12); tip.style.top = px(rc.y + rc.h - 34); tip.style.transform = 'translateY(-50%)'; }
    else { tip.style.left = px(rc.x + rc.w / 2); tip.style.top = px(rc.y - 8); tip.style.transform = 'translate(-50%,-100%)'; }
  }

  function addPageInteractions(page, root, content) {
    const pdata = (PHOTOS || {})[ckey(idx)] || { display: [], gallery: [] };
    const dim = el('div', 'gal-dim');
    const gimg = el('img', 'gal-img');
    const prev = el('button', 'gal-nav gal-prev'); prev.innerHTML = '‹';
    const next = el('button', 'gal-nav gal-next'); next.innerHTML = '›';
    const cnt = el('div', 'gal-count');
    dim.appendChild(gimg); dim.appendChild(prev); dim.appendChild(next); dim.appendChild(cnt); root.appendChild(dim);
    let glist = [], gi = 0;
    const gshow = () => { gimg.src = glist[gi]; cnt.textContent = (gi + 1) + ' / ' + glist.length; const m = glist.length > 1; prev.style.display = next.style.display = m ? 'flex' : 'none'; cnt.style.display = m ? 'block' : 'none'; };
    const gopen = (arr, st) => { glist = arr; gi = st || 0; gshow(); dim.classList.add('show'); };
    prev.addEventListener('click', e => { e.stopPropagation(); gi = (gi - 1 + glist.length) % glist.length; gshow(); });
    next.addEventListener('click', e => { e.stopPropagation(); gi = (gi + 1) % glist.length; gshow(); });
    gimg.addEventListener('click', e => e.stopPropagation());
    dim.addEventListener('click', () => dim.classList.remove('show'));
    const tipLayer = el('div', 'tip-layer'); root.appendChild(tipLayer);
    (page.buttons || []).forEach(bt => {
      const rc = bt.rect, key = bt.key;
      const label = content && content.labels ? content.labels[key] : '';
      let tipTxt = content && content.tips ? content.tips[key] : '';
      if (!tipTxt && bt.type === 'gmap') tipTxt = '구글 지도로 보기';
      const url = content && content.links ? content.links[key] : null;
      let b;
      if (bt.type === 'ar') {
        b = el('div', 'btn-ar', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h) });
        b.innerHTML = '<img class="ar-ico-img" src="assets/icons/ar-ico.svg' + V + '" alt="AR">';
      }
      else if (bt.type === 'gmap') {
        b = el('div', 'btn-gmap', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h) });
        const gi = el('img', 'btn-gmap-img'); gi.src = 'assets/icons/gmap-marker.png' + V; b.appendChild(gi);
      }
      else if (bt.type === 'inter') {
        b = el('div', 'btn-inter', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h) });
        b.textContent = label || '인터랙티브 활동';
      }
      else if (bt.type === 'vr') {
        b = el('div', 'btn-vr', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h) });
        b.innerHTML = '<img class="ar-ico-img" src="assets/icons/vr-ico.svg' + V + '" alt="VR">';
      }
      else { b = el('div', 'btn-add', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h) }); b.textContent = label || ''; }
      if (url) b.addEventListener('click', () => window.open(bt.type === 'inter' ? withFrom(url, page.id) : url, '_blank'));
      if (tipTxt) {
        const tip = el('div', 'btn-tip'); tip.textContent = tipTxt; tipLayer.appendChild(tip);
        b.setAttribute('aria-label', tipTxt);
        b.addEventListener('mouseenter', () => { positionTip(tip, rc, bt.place); tip.classList.add('show'); });
        b.addEventListener('mouseleave', () => tip.classList.remove('show'));
      }
      root.appendChild(b);
    });
    (page.photoSlots || []).forEach((slot, i) => {
      const fn = pdata.display[i] || pdata.gallery[0]; if (!fn) return; const rc = slot.rect;
      const im = el('img', 'page-photo', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h), borderRadius: px(slot.radius || 20) });
      if (slot.pos) im.style.objectPosition = slot.pos;
      im.src = 'photos/' + fn + V; im.title = '사진 크게 보기';
      im.addEventListener('error', () => { im.style.display = 'none'; });
      im.addEventListener('click', () => { const arr = (pdata.gallery.length ? pdata.gallery : [fn]).map(f => 'photos/' + f + V); gopen(arr, 0); });
      root.appendChild(im);
    });
  }

  function renderQuiz(page, root, content) {
    const q = (content && content.quiz) || {};
    const pnum = ckey(idx); const pd = (PHOTOS || {})[pnum] || { display: [] };
    // 문제 텍스트 (편집 가능)
    if (page.qtext && q.question) {
      const c = page.qtext;
      const qt = el('div', 'quiz-q', { left: px(c.x), top: px(c.y), width: px(c.w), fontSize: px(c.size), color: c.color || '#fff', fontWeight: String(c.weight || 600), lineHeight: String(c.lineHeight || 1.3) });
      qt.textContent = q.question; root.appendChild(qt);
    }
    // 사진 (폴더) + 확대
    const zoom = el('div', 'quiz-zoom'); const zimg = el('img', 'quiz-zoom-img'); zoom.appendChild(zimg); root.appendChild(zoom);
    zoom.addEventListener('click', () => zoom.classList.remove('show'));
    if (page.photoSlot && pd.display[0]) {
      const rc = page.photoSlot.rect;
      const im = el('img', 'quiz-photo', { left: px(rc.x), top: px(rc.y), width: px(rc.w), height: px(rc.h), borderRadius: px(page.photoSlot.radius || 10) });
      im.src = 'photos/' + pd.display[0] + V; im.addEventListener('error', () => { im.style.display = 'none'; });
      if (page.photoSlot.zoom) { im.style.cursor = 'zoom-in'; im.addEventListener('click', () => { zimg.src = 'photos/' + pd.display[0] + V; zoom.classList.add('show'); }); }
      root.appendChild(im);
      if (q.photoCaption) { const cap = el('div', 'quiz-photocap', { left: px(rc.x), top: px(rc.y + rc.h + 10), width: px(rc.w) }); cap.textContent = q.photoCaption; root.appendChild(cap); }
    }
    // 정답 팝업: 딤 레이어 + ansN.svg + 텍스트 오버레이
    const ans = el('div', 'quiz-ans');
    const ap = page.answerPanel;
    if (ap) { const aimg = el('img', 'quiz-ans-svg', { left: px(ap.x), top: px(ap.y), width: px(ap.w), height: px(ap.h) }); aimg.src = ap.src + V; aimg.draggable = false; ans.appendChild(aimg); }
    const AL = page.answerLayout || {};
    const mkTxt = (cfg, text) => { if (!cfg || text == null || text === '') return; const t = el('div', 'quiz-anstext', { left: px(cfg.x), top: px(cfg.y), width: px(cfg.w), fontSize: px(cfg.size || 28), color: cfg.color || '#1d1d1b', fontWeight: String(cfg.weight || 400), textAlign: cfg.align || 'left', lineHeight: String(cfg.lineHeight || 1.5) }); t.textContent = text; ans.appendChild(t); };
    mkTxt(AL.question, q.question);
    mkTxt(AL.label, q.answerLabel || '정답');
    mkTxt(AL.explanation, q.explanation || '');
    ans.addEventListener('click', () => ans.classList.remove('show')); root.appendChild(ans);
    // 오답
    const wrong = el('div', 'quiz-wrong'); const wm = el('div', 'quiz-wrong-msg'); wm.textContent = q.wrongMsg || '다시 풀어보세요!'; wrong.appendChild(wm);
    wrong.addEventListener('click', () => wrong.classList.remove('show')); root.appendChild(wrong);
    // 보기
    const o = page.options || { x: 1063, y: 486, stepY: 123, w: 677, h: 81 };
    (q.options || []).forEach((txt, i) => {
      const row = el('div', 'quiz-opt', { left: px(o.x), top: px(o.y + i * o.stepY), width: px(o.w), height: px(o.h) });
      const c = el('div', 'quiz-opt-num'); c.textContent = String(i + 1); row.appendChild(c);
      const bx = el('div', 'quiz-opt-box'); bx.textContent = txt; row.appendChild(bx);
      row.addEventListener('click', () => { (i + 1 === q.correct ? ans : wrong).classList.add('show'); });
      root.appendChild(row);
    });
  }

  function renderPlaceholder(page, root) {
    const ph = el('div', 'placeholder');
    const tag = page.course ? `${page.course}코스` : '공통';
    ph.innerHTML = `<div class="ph-badge">${tag} · ${typeLabel(page.type)}</div><div class="ph-title">${page.title}</div>
      <div class="ph-sub">${page.available ? '소스 보유 — 콘텐츠 작업 예정' : '세부 페이지 구축 예정'}</div><div class="ph-tag">${page.id}</div>`;
    root.appendChild(ph);
  }
  const typeLabel = t => ({ title: '타이틀', toc: '목차', map: '지도', prestudy: '사전 학습', intro: '개론', reading: '읽기자료', quiz: '퀴즈', note: '탐방노트', end: '자료 출처' }[t] || t);

  // ===== 탐방노트 저장소 (IndexedDB · 로그인 불필요, 브라우저 영속) =====
  const NDB = 'bohun_note'; let _ndb = null;
  function idb() {
    return new Promise((res, rej) => {
      if (_ndb) return res(_ndb); const r = indexedDB.open(NDB, 1);
      r.onupgradeneeded = e => { const db = e.target.result; if (!db.objectStoreNames.contains('scraps')) db.createObjectStore('scraps', { keyPath: 'id', autoIncrement: true }); if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); };
      r.onsuccess = e => { _ndb = e.target.result; res(_ndb); }; r.onerror = () => rej(r.error);
    });
  }
  function idbAdd(s, v) { return idb().then(db => new Promise((res, rej) => { const rq = db.transaction(s, 'readwrite').objectStore(s).add(v); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); })); }
  function idbAll(s) { return idb().then(db => new Promise((res, rej) => { const rq = db.transaction(s, 'readonly').objectStore(s).getAll(); rq.onsuccess = () => res(rq.result || []); rq.onerror = () => rej(rq.error); })); }
  function idbDel(s, k) { return idb().then(db => new Promise((res, rej) => { const rq = db.transaction(s, 'readwrite').objectStore(s).delete(k); rq.onsuccess = () => res(); rq.onerror = () => rej(rq.error); })); }
  function idbPut(s, k, v) { return idb().then(db => new Promise((res, rej) => { const rq = db.transaction(s, 'readwrite').objectStore(s).put(v, k); rq.onsuccess = () => res(); rq.onerror = () => rej(rq.error); })); }
  function idbGet(s, k) { return idb().then(db => new Promise((res, rej) => { const rq = db.transaction(s, 'readonly').objectStore(s).get(k); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); })); }

  // 어느 페이지에서든 '스크랩' → 현재 페이지 이미지 캡처 → 스크랩 모음에 저장
  async function captureScrap(p) {
    if (!window.html2canvas) { toast('스크랩 모듈 로딩 중입니다. 잠시 후 다시 시도하세요'); return; }
    const node = stage.querySelector('.page') || stage;
    try {
      toast('스크랩 중…');
      // html2canvas는 SVG <img>(예: 지도 c1-map.svg)를 그리지 못함 → 미리 PNG로 래스터화해 클론에서 교체
      const svgMap = new Map();
      node.querySelectorAll('img').forEach(img => {
        const isSvg = img.classList.contains('map-svg') || /\.svg(\?|$)/i.test(img.src || '');
        if (!isSvg) return;
        try {
          const cw = img.offsetWidth || img.naturalWidth || 1750, ch = img.offsetHeight || img.naturalHeight || 1050;
          const cnv = document.createElement('canvas'); cnv.width = Math.max(1, Math.round(cw * 1.6)); cnv.height = Math.max(1, Math.round(ch * 1.6));
          cnv.getContext('2d').drawImage(img, 0, 0, cnv.width, cnv.height);
          svgMap.set(img.src, cnv.toDataURL('image/png'));
        } catch (e) {}
      });
      // 2026-12-01: 무대가 작게 축소된 화면(태블릿·휴대폰·작은 창)에서는 축소 상태 그대로 그리면 글자가 겹쳐 그려짐
      //  → 복제본에서 축소(transform)를 풀고 원래 크기(1920×1080) 창으로 그린다
      const cv = await html2canvas(node, { scale: 0.75, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: STAGE_W, windowHeight: STAGE_H, scrollX: 0, scrollY: 0,
        onclone: (doc) => {
          doc.querySelectorAll('img').forEach(ci => { const png = svgMap.get(ci.src); if (png) ci.src = png; });
          const st = doc.getElementById('stage'), wr = doc.getElementById('stageWrap');
          if (st) st.style.transform = 'none';
          if (wr) { wr.style.width = STAGE_W + 'px'; wr.style.height = STAGE_H + 'px'; wr.style.transform = 'none'; }
          doc.body.classList.remove('is-portrait', 'mnote-on');
        } });
      const maxW = 1400; let out = cv;
      if (cv.width > maxW) { const c2 = document.createElement('canvas'); c2.width = maxW; c2.height = Math.round(cv.height * maxW / cv.width); c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); out = c2; }
      const data = out.toDataURL('image/jpeg', 0.9);
      await idbAdd('scraps', { img: data, title: p.title, pid: p.id, ts: Date.now() });
      const all = await idbAll('scraps');
      toast("'" + p.title + "' 스크랩됨 · 모음 " + all.length + "장");
    } catch (e) { toast('스크랩에 실패했습니다'); }
  }

  // ===== 탐방노트 렌더 =====
  let SCRAPS = [];
  const ERASER_SVG = '<svg viewBox="0 0 18 18"><path class="ql-stroke" d="M5 12.5 L12.5 5 L15.5 8 L8 15.5 Z" fill="none"></path><line class="ql-stroke" x1="3" y1="15.5" x2="15.5" y2="15.5"></line></svg>';
  const FLAG_SVG = '<svg viewBox="0 0 22 26" fill="none"><path d="M5 2.6 V23.4" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M5 3.6 H17 l-3.2 4.2 3.2 4.2 H5 Z" fill="#fff"/></svg>';
  const NOTE_ICON_SVG = ' <svg class="note-title-ico" viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6 h13 l8 8 v19 a2 2 0 0 1-2 2 H10 a2 2 0 0 1-2-2 V8 a2 2 0 0 1 2-2 Z"/><path d="M23 6 v8 h8"/><line x1="14" y1="23" x2="26" y2="23"/><line x1="14" y1="29" x2="23" y2="29"/></svg>';
  const SCRAP_HEAD_SVG = '<svg class="note-scrap-ico" viewBox="0 0 24 24" fill="none" stroke="#5a51bd" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4 h6 v6"/><path d="M20 4 L11 13"/><path d="M18 13 v6 a1 1 0 0 1-1 1 H6 a1 1 0 0 1-1-1 V8 a1 1 0 0 1 1-1 h6"/></svg>';
  function noteToolbarHTML() {
    return '<span class="ql-formats"><button type="button" class="ql-bold"></button><button type="button" class="ql-italic"></button><button type="button" class="ql-underline"></button></span>' +
      '<span class="ql-formats"><button type="button" class="ql-list" value="ordered"></button><button type="button" class="ql-list" value="bullet"></button></span>' +
      '<span class="ql-formats"><button type="button" class="ql-image"></button><button type="button" class="ql-link"></button><button type="button" class="ql-eraser" title="선택한 이미지/글 지우기">' + ERASER_SVG + '</button></span>';
  }
  function noteIndexFromPoint(q, x, y) {
    try {
      const rng = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
      if (rng) { const blot = Quill.find(rng.startContainer, true); if (blot && blot.offset) { return blot.offset(q.scroll) + (rng.startOffset || 0); } }
    } catch (e) { }
    const sel = q.getSelection(); return sel ? sel.index : q.getLength();
  }
  let _noteLastSel = null, _scrapTapAt = 0;
  // 노트에 이미지 넣기 — 마지막 커서 위치(없으면 끝). focus=false 면 커서를 옮기지 않아 터치 기기에서 키보드가 올라오지 않는다
  // 모바일: 작성 창 포커스와 문서 선택 영역을 함께 해제 — Quill 은 선택 영역이 남아 있으면 이미지 넣기·크기 조절 때 작성 창에 다시 포커스를 줘서 키보드가 올라옴
  function noteNoKbd() {
    const ae = document.activeElement; if (ae && ae.closest && ae.closest('.ql-editor') && ae.blur) ae.blur();
    try { const sl = window.getSelection(); if (sl) sl.removeAllRanges(); } catch (e) { }
  }
  function insertScrapImg(src, focus) {
    const q = window._noteQuill; if (!q) return;
    const cur = q.getSelection(); const len = q.getLength();
    const i = cur ? cur.index : (_noteLastSel != null ? Math.min(_noteLastSel, len - 1) : len - 1);
    if (!focus && IS_MOBILE_OS) noteNoKbd();
    q.insertEmbed(i, 'image', src, 'user'); _noteLastSel = i + 1;
    if (focus) q.setSelection(i + 1, 0, 'user');
  }
  // 사진 넣기(툴바 이미지 버튼) — 휴대폰 카메라 사진은 수 MB라 저장·PDF가 느려지므로 긴 변 1600px JPEG로 줄여 넣는다
  function pickNoteImage() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = ev => {
        const im = new Image();
        im.onload = () => {
          const M = 1600, k = Math.min(1, M / Math.max(im.naturalWidth, im.naturalHeight));
          let url = ev.target.result;
          if (k < 1 || f.size > 900 * 1024) {
            try { const cv = document.createElement('canvas'); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
              const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height); url = cv.toDataURL('image/jpeg', 0.86); } catch (e) { }
          }
          insertScrapImg(url, !IS_TOUCH);
        };
        im.onerror = () => toast('이미지를 불러오지 못했습니다');
        im.src = ev.target.result;
      };
      rd.readAsDataURL(f);
    });
    inp.click();
  }
  function renderScrapGrid(grid) {
    idbAll('scraps').then(list => {
      SCRAPS = list; grid.innerHTML = '';
      if (!list.length) { grid.innerHTML = '<div class="scrap-empty">아직 스크랩한 페이지가 없습니다.<br>교재를 보다가 상단/좌측의 <b>스크랩</b> 버튼을 누르면<br>이 곳에 페이지 이미지가 모입니다.</div>'; return; }
      list.slice().reverse().forEach(s => {
        const cell = el('div', 'scrap-cell'); cell.draggable = !IS_MOBILE_OS; cell.dataset.id = s.id; cell.title = IS_MOBILE_OS ? '길게 눌러 끌어다 놓기 · 한 번 누르면 바로 넣기' : '끌어다 놓으면 노트의 커서 위치에 들어갑니다 (더블클릭으로도 삽입)';
        const img = el('img'); img.src = s.img; img.alt = s.title || ''; cell.appendChild(img);
        const cap = el('div', 'scrap-cap'); cap.textContent = s.title || ''; cell.appendChild(cap);
        const del = el('button', 'scrap-del'); del.type = 'button'; del.innerHTML = '×'; del.title = '삭제';
        del.addEventListener('click', ev => { ev.stopPropagation(); idbDel('scraps', s.id).then(() => renderScrapGrid(grid)); });
        cell.appendChild(del);
        cell.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', 'scrap:' + s.id); ev.dataTransfer.effectAllowed = 'copy'; cell.classList.add('dragging'); });
        cell.addEventListener('dragend', () => cell.classList.remove('dragging'));
        cell.addEventListener('dblclick', () => { if (Date.now() - _scrapTapAt < 1200) return; insertScrapImg(s.img, true); });
        let tp = null;   // 터치(손가락·펜): 한 번 눌러 넣기 — 끌기·길게 누르기·삭제 버튼은 제외
        cell.addEventListener('pointerdown', ev => { tp = ev.pointerType === 'mouse' ? null : { x: ev.clientX, y: ev.clientY, t: Date.now() }; });
        cell.addEventListener('pointercancel', () => { tp = null; });
        cell.addEventListener('pointerup', ev => {
          if (!tp || ev.pointerType === 'mouse') return; const m = Math.abs(ev.clientX - tp.x) + Math.abs(ev.clientY - tp.y), dt = Date.now() - tp.t; tp = null;
          if (cell._dragged) { cell._dragged = false; return; }
          if (m > 12 || dt > 600 || (ev.target.closest && ev.target.closest('.scrap-del'))) return;
          _scrapTapAt = Date.now(); insertScrapImg(s.img, false); toast("'" + (s.title || '스크랩') + "' 이미지를 노트에 넣었습니다");
        });
        if (IS_MOBILE_OS) touchDragScrap(cell, s);
        grid.appendChild(cell);
      });
    });
  }
  // ===== 2026-12-02 모바일: 스크랩 이미지를 길게 눌러(0.35초) 끌어서 작성 창에 놓기 =====
  //  - 끄는 동안 화면 스크롤은 멈추고, 손가락이 화면 위·아래 끝에 가면 노트 화면이 따라 움직인다
  //  - 작성 창 위에서 손을 떼면 그 자리에 들어간다(키보드는 올라오지 않음). 작성 창 밖이면 취소
  function touchDragScrap(cell, s) {
    let lp = null, drag = null;
    const cancelLp = () => { if (lp) { clearTimeout(lp.timer); lp = null; } };
    function edRect() { const e = document.querySelector('#mnote .ql-editor'); return e ? e.getBoundingClientRect() : null; }
    function start(x, y) {
      lp = null; const g = el('div', 'scrap-ghost'); const gi = el('img'); gi.src = s.img; g.appendChild(gi); document.body.appendChild(g);
      drag = { g: g, x: x, y: y, raf: 0 }; cell.classList.add('dragging'); cell._dragged = true;
      try { navigator.vibrate && navigator.vibrate(15); } catch (e) { }
      move(x, y); loop();
    }
    function move(x, y) {
      if (!drag) return; drag.x = x; drag.y = y;
      drag.g.style.transform = 'translate(' + (x - 60) + 'px,' + (y - 40) + 'px)';
      const r = edRect(), on = !!(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
      const e = document.querySelector('#mnote .ql-editor'); if (e) e.classList.toggle('drop-on', on);
    }
    function loop() {   // 화면 끝 자동 스크롤
      if (!drag) return; const mn = mnoteEl();
      if (mn) { const r = mn.getBoundingClientRect(), edge = 70;
        if (drag.y < r.top + edge) mn.scrollTop -= Math.ceil((r.top + edge - drag.y) / 5);
        else if (drag.y > r.bottom - edge) mn.scrollTop += Math.ceil((drag.y - (r.bottom - edge)) / 5);
        move(drag.x, drag.y); }
      drag.raf = requestAnimationFrame(loop);
    }
    function end(x, y, ok) {
      if (!drag) return; cancelAnimationFrame(drag.raf); drag.g.remove(); cell.classList.remove('dragging');
      const e = document.querySelector('#mnote .ql-editor'); if (e) e.classList.remove('drop-on');
      const r = edRect(), q = window._noteQuill; drag = null;
      if (ok && q && r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        const i = Math.min(noteIndexFromPoint(q, x, y), q.getLength() - 1);
        noteNoKbd(); q.insertEmbed(i, 'image', s.img, 'user'); _noteLastSel = i + 1;
        toast("'" + (s.title || '스크랩') + "' 이미지를 노트에 넣었습니다");
      } else if (ok) toast('작성 창 위에 놓아야 들어갑니다');
    }
    cell.addEventListener('contextmenu', e => e.preventDefault());
    cell.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || (e.target.closest && e.target.closest('.scrap-del'))) return;
      const t = e.touches[0]; cancelLp(); lp = { x: t.clientX, y: t.clientY, timer: setTimeout(() => start(t.clientX, t.clientY), 350) };
    }, { passive: true });
    cell.addEventListener('touchmove', e => {
      const t = e.touches[0];
      if (drag) { if (e.cancelable) e.preventDefault(); move(t.clientX, t.clientY); return; }
      if (lp && Math.abs(t.clientX - lp.x) + Math.abs(t.clientY - lp.y) > 10) cancelLp();   // 길게 누르기 전에 움직이면 = 스크롤
    }, { passive: false });
    cell.addEventListener('touchend', e => { cancelLp(); if (drag) { if (e.cancelable) e.preventDefault(); const t = e.changedTouches[0]; end(t.clientX, t.clientY, true); } }, { passive: false });
    cell.addEventListener('touchcancel', () => { cancelLp(); end(0, 0, false); });
  }
  // 노트 이미지 편집(크기·자르기·삭제·복사·붙여넣기)
  let imgClip = null;
  function setupNoteImages(q, edc, card) {
    const eEl = edc.querySelector('.ql-editor');
    let selImg = null, selIndex = -1;
    const ov = el('div', 'img-ov'); const handle = el('div', 'img-ov-handle');
    const cropBtn = el('button', 'img-ov-crop'); cropBtn.type = 'button'; cropBtn.title = '자르기(crop)';
    cropBtn.innerHTML = '<svg viewBox="0 0 20 20"><path d="M6 2 V6 H2 M14 2 V6 H18 M6 18 V14 H2 M14 18 V14 H18" stroke="#fff" stroke-width="2" fill="none"/></svg>';
    const delb = el('button', 'img-ov-del'); delb.type = 'button'; delb.innerHTML = '×'; delb.title = '이미지 삭제';
    ov.appendChild(handle); ov.appendChild(cropBtn); ov.appendChild(delb); ov.style.display = 'none'; card.appendChild(ov);
    function idxOf(img) { try { const b = Quill.find(img); if (b) return b.offset(q.scroll); } catch (e) { } return -1; }
    function scaleOf() { const cr = card.getBoundingClientRect(); return cr.width / card.offsetWidth || 1; }
    function place() {
      if (!selImg || !selImg.isConnected) { ov.style.display = 'none'; return; }
      const cr = card.getBoundingClientRect(), ir = selImg.getBoundingClientRect(), er = eEl.getBoundingClientRect(), sc = scaleOf();
      if (ir.bottom < er.top + 2 || ir.top > er.bottom - 2) { ov.style.display = 'none'; return; }
      ov.style.display = 'block';
      ov.style.left = ((ir.left - cr.left) / sc) + 'px'; ov.style.top = ((ir.top - cr.top) / sc) + 'px';
      ov.style.width = (ir.width / sc) + 'px'; ov.style.height = (ir.height / sc) + 'px';
    }
    let pickAt = 0, tImg = null;
    function pickImg(img) {   // 이미지 선택(편집 도구 표시) — 커서를 옮기지 않아 키보드가 올라오지 않음
      pickAt = Date.now(); selImg = img; selIndex = idxOf(img); _noteLastSel = selIndex >= 0 ? selIndex + 1 : _noteLastSel;
      noteNoKbd();
      place(); setTimeout(place, 120); setTimeout(place, 450);   // 키보드가 내려가며 화면이 바뀐 뒤 위치 다시 맞춤
    }
    if (IS_MOBILE_OS) {
      eEl.addEventListener('touchstart', e => { const t = e.touches[0]; tImg = (e.touches.length === 1 && e.target && e.target.tagName === 'IMG') ? { img: e.target, x: t.clientX, y: t.clientY } : null; }, { passive: true });
      eEl.addEventListener('touchend', e => {
        if (!tImg) return; const t = e.changedTouches[0], it = tImg; tImg = null;
        if (Math.abs(t.clientX - it.x) + Math.abs(t.clientY - it.y) > 10) return;   // 끌었으면 = 스크롤
        if (e.cancelable) e.preventDefault();   // 탭으로 작성 창에 커서가 들어가 키보드가 뜨는 것을 막음
        pickImg(it.img);
      }, { passive: false });
    }
    eEl.addEventListener('click', e => { if (IS_MOBILE_OS && e.target && e.target.tagName === 'IMG') { pickImg(e.target); return; } if (e.target && e.target.tagName === 'IMG') { selImg = e.target; selIndex = idxOf(selImg); if (selIndex >= 0) q.setSelection(selIndex, 1, 'user'); place(); } else { selImg = null; ov.style.display = 'none'; } });
    eEl.addEventListener('scroll', place);
    delb.addEventListener('click', () => { if (selImg && selIndex >= 0) { q.deleteText(selIndex, 1, 'user'); selImg = null; ov.style.display = 'none'; idbPut('kv', 'note_delta', q.getContents()); } });
    let rz = null;
    handle.addEventListener('pointerdown', e => { e.preventDefault(); if (!selImg) return; const sc = scaleOf(); rz = { x: e.clientX, w: selImg.getBoundingClientRect().width / sc }; document.addEventListener('pointermove', rzMove); document.addEventListener('pointerup', rzUp); document.addEventListener('pointercancel', rzUp); });
    function rzMove(e) { if (!rz || !selImg) return; const sc = scaleOf(); let nw = Math.max(60, rz.w + (e.clientX - rz.x) / sc); nw = Math.min(nw, eEl.clientWidth - 24); if (selIndex >= 0) q.formatText(selIndex, 1, 'width', String(Math.round(nw)), 'user'); place(); }
    function rzUp() { rz = null; document.removeEventListener('pointermove', rzMove); document.removeEventListener('pointerup', rzUp); document.removeEventListener('pointercancel', rzUp); idbPut('kv', 'note_delta', q.getContents()); }
    cropBtn.addEventListener('click', startCrop);
    function startCrop() {
      if (!selImg) return; const sc = scaleOf();
      const cr = card.getBoundingClientRect(), ir = selImg.getBoundingClientRect();
      const ix = (ir.left - cr.left) / sc, iy = (ir.top - cr.top) / sc, iw = ir.width / sc, ih = ir.height / sc;
      ov.style.display = 'none';
      const layer = el('div', 'crop-layer'); const box = el('div', 'crop-box');
      let bx = ix + iw * 0.1, by = iy + ih * 0.1, bw = iw * 0.8, bh = ih * 0.8;
      function draw() { box.style.left = bx + 'px'; box.style.top = by + 'px'; box.style.width = bw + 'px'; box.style.height = bh + 'px'; }
      ['nw', 'ne', 'sw', 'se'].forEach(pos => { const h = el('div', 'crop-h crop-' + pos); h.dataset.pos = pos; box.appendChild(h); });
      const bar = el('div', 'crop-bar'); const ok = el('button', 'crop-ok'); ok.type = 'button'; ok.textContent = '자르기 적용';
      const no = el('button', 'crop-cancel'); no.type = 'button'; no.textContent = '취소'; bar.appendChild(no); bar.appendChild(ok);
      layer.appendChild(box); layer.appendChild(bar); card.appendChild(layer); draw();
      bar.style.left = ix + 'px'; bar.style.top = (Math.min(iy + ih + 8, card.offsetHeight - 44)) + 'px';
      let mode = null, start = null;
      box.addEventListener('pointerdown', e => { if (e.target.classList.contains('crop-h')) { mode = { resize: e.target.dataset.pos }; } else { mode = { move: true }; } start = { x: e.clientX, y: e.clientY, bx: bx, by: by, bw: bw, bh: bh }; e.preventDefault(); e.stopPropagation(); document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); });
      function mv(e) {
        if (!mode) return; const dx = (e.clientX - start.x) / sc, dy = (e.clientY - start.y) / sc;
        if (mode.move) { bx = Math.min(Math.max(ix, start.bx + dx), ix + iw - bw); by = Math.min(Math.max(iy, start.by + dy), iy + ih - bh); }
        else {
          const p = mode.resize; let nx = start.bx, ny = start.by, nw = start.bw, nh = start.bh;
          if (p.indexOf('w') >= 0) { nx = start.bx + dx; nw = start.bw - dx; } if (p.indexOf('e') >= 0) { nw = start.bw + dx; }
          if (p.indexOf('n') >= 0) { ny = start.by + dy; nh = start.bh - dy; } if (p.indexOf('s') >= 0) { nh = start.bh + dy; }
          if (nw > 30 && nx >= ix && nx + nw <= ix + iw) { bx = nx; bw = nw; } if (nh > 30 && ny >= iy && ny + nh <= iy + ih) { by = ny; bh = nh; }
        }
        draw();
      }
      function up() { mode = null; document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); }
      no.addEventListener('click', () => { if (layer.parentNode) card.removeChild(layer); place(); });
      ok.addEventListener('click', () => {
        const nat = selImg.naturalWidth, natH = selImg.naturalHeight;
        const fx = (bx - ix) / iw, fy = (by - iy) / ih, fw = bw / iw, fh = bh / ih;
        const sxN = Math.max(0, Math.round(fx * nat)), syN = Math.max(0, Math.round(fy * natH)), swN = Math.round(fw * nat), shN = Math.round(fh * natH);
        const cv = document.createElement('canvas'); cv.width = swN; cv.height = shN;
        try { const cx2 = cv.getContext('2d'); if (IS_MOBILE_OS) { cx2.fillStyle = '#fff'; cx2.fillRect(0, 0, swN, shN); } cx2.drawImage(selImg, sxN, syN, swN, shN, 0, 0, swN, shN); } catch (err) { toast('자르기에 실패했습니다'); if (layer.parentNode) card.removeChild(layer); return; }
        const url = IS_MOBILE_OS ? cv.toDataURL('image/jpeg', 0.9) : cv.toDataURL('image/png'); const dispW = Math.round(bw);
        if (IS_MOBILE_OS) noteNoKbd();   // 모바일: 자른 뒤 작성 창에 커서를 두지 않음(키보드가 올라와 화면을 가리지 않게)
        if (selIndex >= 0) { q.deleteText(selIndex, 1, 'user'); q.insertEmbed(selIndex, 'image', url, 'user'); q.formatText(selIndex, 1, 'width', String(dispW), 'user'); if (!IS_MOBILE_OS) q.setSelection(selIndex + 1, 0, 'user'); }
        if (layer.parentNode) card.removeChild(layer); selImg = null; ov.style.display = 'none'; idbPut('kv', 'note_delta', q.getContents());
      });
    }
    eEl.addEventListener('keydown', e => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && (e.key === 'c' || e.key === 'C') && selImg) { imgClip = selImg.getAttribute('src'); toast('이미지를 복사했습니다 (Ctrl+V로 붙여넣기)'); }
      else if (ctrl && (e.key === 'v' || e.key === 'V') && imgClip) { e.preventDefault(); const sel = q.getSelection(true); const i = sel ? sel.index : q.getLength(); q.insertEmbed(i, 'image', imgClip, 'user'); q.setSelection(i + 1, 0, 'user'); }
    });
    eEl.addEventListener('paste', e => { const items = (e.clipboardData && e.clipboardData.items) || []; for (let i = 0; i < items.length; i++) { if (items[i].type.indexOf('image') === 0) { const f = items[i].getAsFile(); if (!f) continue; const rd = new FileReader(); rd.onload = ev => { const sel = q.getSelection(true); const idx = sel ? sel.index : q.getLength(); q.insertEmbed(idx, 'image', ev.target.result, 'user'); q.setSelection(idx + 1, 0, 'user'); }; rd.readAsDataURL(f); e.preventDefault(); return; } } });
    // 모바일은 이미지를 고를 때 일부러 포커스를 풀기 때문에 '선택 해제' 신호로 편집 도구를 닫지 않음(작성 창의 글을 누르면 닫힘)
    q.on('selection-change', (range) => { if (!range && !IS_MOBILE_OS && Date.now() - pickAt > 800) { selImg = null; ov.style.display = 'none'; } });
    q.on('text-change', () => { if (selImg && !selImg.isConnected) { selImg = null; ov.style.display = 'none'; } else place(); });
  }

  function renderNote(page, root) {
    let host = root, mn = null;
    if (IS_MOBILE_OS) {
      mnoteClose();
      mn = el('div', 'mnote'); mn.id = 'mnote';
      const hd = el('div', 'mn-head');
      const bk = el('button', 'mn-btn'); bk.type = 'button'; bk.textContent = '‹ 이전 페이지'; bk.addEventListener('click', () => handle({ action: 'back' }));
      const tt = el('div', 'mn-title'); tt.textContent = (page.note && page.note.header) ? page.note.header : '탐방 후기 작성하기';
      const hm = el('button', 'mn-btn'); hm.type = 'button'; hm.textContent = '표지로'; hm.addEventListener('click', () => handle({ action: 'home' }));
      hd.appendChild(bk); hd.appendChild(tt); hd.appendChild(hm); mn.appendChild(hd);
      document.body.appendChild(mn); document.body.classList.add('mnote-on'); host = mn;
      mn.addEventListener('scroll', () => { const e2 = mn.querySelector('.ql-editor'); if (e2) e2.dispatchEvent(new Event('scroll')); }, { passive: true });
      mnoteFit(); checkPortrait();
    }
    root.classList.add('framed');
    root.appendChild(el('div', 'frm-panel'));
    const ttl = el('div', 'note-title'); ttl.innerHTML = (page.note && page.note.header ? page.note.header : '탐방 후기 작성하기') + NOTE_ICON_SVG; root.appendChild(ttl);
    const cfg = page.note || {};
    const ed = cfg.editor || { x: 287, y: 291, w: 861, h: 677 };
    const card = el('div', 'note-card', { left: px(ed.x), top: px(ed.y), width: px(ed.w), height: px(ed.h) });
    const tb = el('div', 'note-toolbar'); tb.innerHTML = noteToolbarHTML();
    card.appendChild(tb);
    const edc = el('div', 'note-editor'); card.appendChild(edc);
    const btns = el('div', 'note-btns');
    const clr = el('button', 'note-clear'); clr.type = 'button'; clr.textContent = '전체 지우기';
    const pdf = el('button', 'note-pdf'); pdf.type = 'button'; pdf.textContent = cfg.pdfLabel || 'PDF 출력';
    btns.appendChild(clr); btns.appendChild(pdf); card.appendChild(btns);
    host.appendChild(card);
    const sc = cfg.scrap || { x: 1223, y: 262, w: 589, h: 696 };
    const scard = el('div', 'note-scrap', { left: px(sc.x), top: px(sc.y), width: px(sc.w), height: px(sc.h) });
    const shd = el('div', 'note-scrap-head'); shd.innerHTML = SCRAP_HEAD_SVG + '<span>' + (cfg.scrapTitle || '페이지 스크랩 모음') + '</span>'; scard.appendChild(shd);
    const sbody = el('div', 'scrap-body'); const grid = el('div', 'scrap-grid'); sbody.appendChild(grid); scard.appendChild(sbody); host.appendChild(scard);
    renderScrapGrid(grid);
    if (!window.Quill) { edc.innerHTML = '<div class="note-noeditor">에디터를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 새로고침하세요.</div>'; return; }
    const q = new Quill(edc, {
      theme: 'snow', placeholder: IS_MOBILE_OS ? '이번 탐방에서 보고 느낀 점을 자유롭게 작성하세요. 아래 스크랩 이미지를 누르면 노트에 들어가요.' : IS_TOUCH ? '이번 탐방에서 보고 느낀 점을 자유롭게 작성하세요. 오른쪽 스크랩 이미지를 누르면 노트에 들어가요.' : '이번 탐방에서 보고 느낀 점을 자유롭게 작성하세요. 오른쪽 스크랩 이미지를 끌어다 놓으면 커서가 있던 자리에 들어가요.',
      modules: { toolbar: { container: tb, handlers: { image: pickNoteImage, eraser: function () { const r = this.quill.getSelection(); if (r && r.length > 0) { this.quill.deleteText(r.index, r.length, 'user'); } else { toast('지울 이미지나 글을 먼저 선택하세요'); } } } } }
    });
    window._noteQuill = q; _noteLastSel = null;
    q.on('selection-change', r => { if (r) _noteLastSel = r.index + r.length; });
    q.on('text-change', () => { const r = q.getSelection(); if (r) _noteLastSel = r.index + r.length; });   // 입력하면서 움직인 커서도 기억
    if (mn) { q.on('selection-change', () => setTimeout(mnoteKeepCaret, 30)); q.on('text-change', () => setTimeout(mnoteKeepCaret, 0)); }
    setupNoteImages(q, edc, card);
    idbGet('kv', 'note_delta').then(d => { if (d) { try { q.setContents(d); } catch (e) { } } });
    let st; q.on('text-change', () => { clearTimeout(st); st = setTimeout(() => idbPut('kv', 'note_delta', q.getContents()), 300); });
    const eEl = edc.querySelector('.ql-editor');
    // 2026-12-02 PC: 스크랩을 끌어다 작성 창에 놓으면 '마지막 커서 위치'에 들어간다(놓은 지점이 아니라).
    //  끄는 동안 그 위치에 깜빡이는 세로 막대(drop-caret)를 보여 주고, 화면 밖이면 작성 창을 그 위치로 스크롤한다.
    //  커서를 한 번도 둔 적이 없으면 노트 맨 끝. (휴대폰·태블릿은 손가락을 뗀 지점에 들어감 — 별도 처리)
    const dropCaret = el('div', 'drop-caret'); card.appendChild(dropCaret);
    const lastIdx = () => { const len = q.getLength(); return _noteLastSel != null ? Math.max(0, Math.min(_noteLastSel, len - 1)) : len - 1; };
    function showDropCaret(scrollTo) {
      const i = lastIdx(); let b = q.getBounds(i);
      const er = eEl.getBoundingClientRect(), qc = q.container.getBoundingClientRect();
      if (scrollTo) {   // 커서 위치가 작성 창에 안 보이면 보이도록 스크롤
        const top = qc.top + b.top, bot = top + b.height;
        if (top < er.top + 8) eEl.scrollTop -= (er.top + 8 - top); else if (bot > er.bottom - 8) eEl.scrollTop += (bot - er.bottom + 8);
        b = q.getBounds(i);
      }
      const cr = card.getBoundingClientRect(), sc = (cr.width / card.offsetWidth) || 1;
      dropCaret.style.left = ((qc.left - cr.left + b.left) / sc - 1) + 'px';
      dropCaret.style.top = ((qc.top - cr.top + b.top) / sc) + 'px';
      dropCaret.style.height = Math.max(24, b.height / sc) + 'px';
      dropCaret.classList.add('on');
    }
    const hideDropCaret = () => { dropCaret.classList.remove('on'); eEl.classList.remove('drop-on'); };
    let _dc = false;
    eEl.addEventListener('dragover', e => { const t = e.dataTransfer.types || []; if ([].indexOf.call(t, 'text/plain') >= 0) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; eEl.classList.add('drop-on'); if (!IS_MOBILE_OS) { showDropCaret(!_dc); _dc = true; } } });
    eEl.addEventListener('dragleave', e => { if (e.relatedTarget && eEl.contains(e.relatedTarget)) return; _dc = false; hideDropCaret(); });
    document.addEventListener('dragend', () => { _dc = false; hideDropCaret(); });
    eEl.addEventListener('drop', e => { _dc = false; hideDropCaret(); const d = e.dataTransfer.getData('text/plain'); if (d.indexOf('scrap:') !== 0) return; e.preventDefault(); const id = +d.slice(6); const s = SCRAPS.find(x => x.id === id); if (!s) return; const i = IS_MOBILE_OS ? noteIndexFromPoint(q, e.clientX, e.clientY) : lastIdx(); q.insertEmbed(i, 'image', s.img, 'user'); q.setSelection(i + 1, 0, 'user'); _noteLastSel = i + 1; });
    clr.addEventListener('click', () => { if (window.confirm('작성한 탐방노트 내용을 모두 지울까요? 되돌릴 수 없습니다.')) { q.setContents([]); idbPut('kv', 'note_delta', q.getContents()); toast('탐방노트를 비웠습니다'); } });
    pdf.addEventListener('click', () => {
      if (!window.html2pdf) { toast('PDF 모듈 로딩 중입니다'); return; }
      const srcEl = eEl.cloneNode(true); const wrap2 = document.createElement('div'); wrap2.className = 'pdf-page'; wrap2.appendChild(srcEl);
      const opt = { margin: [12, 12, 12, 12], filename: '탐방노트.pdf', image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: 'img' } };
      toast('PDF를 생성합니다…'); html2pdf().set(opt).from(wrap2).save();
    });
  }


  function renderFrame(page, root) {
    root.classList.add('framed');
    root.appendChild(el('div', 'frm-panel'));
    root.appendChild(el('div', 'frm-card frm-body'));
    const bd = el('div', 'frm-badge'); if (page.badgeTop != null) { bd.style.top = px(page.badgeTop); } if (page.badgeW != null) { bd.style.width = px(page.badgeW); } const fl = el('span', 'frm-flag'); fl.innerHTML = FLAG_SVG; bd.appendChild(fl); root.appendChild(bd);
  }

  // ===== 코스별 마지막 페이지 — 자료 출처 + [목차로 이동] [다음 코스 시작] [탐방 종료] =====
  // 문안: content/text/end-cN.json — sources 에 {"item": 자료명, "source": 출처 기관} 을 한 줄씩 추가.
  // 레이아웃: sitemap 의 endLayout. 다음 페이지가 다음 코스 지도일 때만 '다음 코스 시작'이 나온다(4코스 뒤에는 없음).
  function renderEnd(page, root, content) {
    const c = content || {}, L = page.endLayout || {};
    const ls = L.list || { x: 315, y: 385, w: 1430, h: 465, size: 26, itemW: 380 };
    const box = el('div', 'end-list', { left: px(ls.x), top: px(ls.y), width: px(ls.w), height: px(ls.h), fontSize: px(ls.size || 26) });
    const srcList = (Array.isArray(c.sources) ? c.sources : []).filter(s => s != null && s !== '');
    if ((ls.cols || 1) > 1) {   // 다단: 자료명 위·출처 아래, 위→아래로 채운 뒤 다음 단 (스크롤 없음, 줄바꿈 없음)
      box.classList.add('end-cols');
      box.style.gridTemplateColumns = 'repeat(' + ls.cols + ', minmax(0, 1fr))';
      box.style.gridTemplateRows = 'repeat(' + Math.max(1, Math.ceil(srcList.length / ls.cols)) + ', auto)';
      box.style.columnGap = px(ls.gap || 45);
    }
    if (c.sourcesTitle) { const h = el('div', 'end-head'); h.textContent = c.sourcesTitle; box.appendChild(h); }
    (Array.isArray(c.sources) ? c.sources : []).forEach(s => {
      if (s == null || s === '') return;
      const row = el('div', 'end-row');
      if (typeof s === 'object') {
        const it = el('div', 'end-item', (ls.cols || 1) > 1 ? {} : { width: px(ls.itemW || 380) }); it.textContent = s.item || ''; row.appendChild(it);
        const sc = el('div', 'end-src'); sc.textContent = s.source || ''; row.appendChild(sc);
      } else { const sc = el('div', 'end-src'); sc.textContent = String(s); row.appendChild(sc); }
      box.appendChild(row);
    });
    root.appendChild(box);
    const lb = c.labels || {};
    const nextIdx = idx + 1, nextPage = PAGES[nextIdx];
    const defs = [
      { cls: 'end-toc', txt: lb.toc || '목차로 이동', fn: () => goId('toc') },
      (nextPage && nextPage.type === 'map') ? { cls: 'end-next', txt: lb.next || '다음 코스 시작', fn: () => go(nextIdx) } : null,
      { cls: 'end-exit', txt: lb.exit || '탐방 종료', fn: () => exitTour(c.exitMsg) }
    ].filter(Boolean);
    const bl = L.buttons || { y: 905, w: 250, h: 64, gap: 36, cx: 1027 };
    let x = (bl.cx || 1027) - (defs.length * bl.w + (defs.length - 1) * bl.gap) / 2;   // 1027 = 흰 본문 카드(232~1823)의 가운데
    defs.forEach(d => {
      const b = el('button', 'end-btn ' + d.cls, { left: px(x), top: px(bl.y), width: px(bl.w), height: px(bl.h) });
      b.type = 'button'; b.textContent = d.txt; b.addEventListener('click', d.fn); root.appendChild(b); x += bl.w + bl.gap;
    });
  }
  // 탐방 종료 — 창 닫기를 시도한다. 스크립트가 연 창이 아니면 브라우저가 막으므로, 안 닫히면 안내만 띄운다.
  function exitTour(msg) {
    try { window.close(); } catch (e) { }
    setTimeout(() => { if (!window.closed) toast(msg || '브라우저 탭을 닫아 주세요', 3500); }, 300);
  }
  // 인터랙티브 영상으로 갈 때 '어느 페이지에서 왔는지'(from)를 붙인다 → 영상 쪽 '교재로 이동하기'가 이 페이지로 돌아온다
  function withFrom(url, pid) {
    const h = url.indexOf('#'), base = h >= 0 ? url.slice(0, h) : url, hash = h >= 0 ? url.slice(h) : '';
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'from=' + encodeURIComponent(pid) + hash;
  }

  let _animTimer = 0;
  function render(dir) {
    const page = curPage();
    const content = textCache[ckey(idx)];
    const root = el('div', 'page');
    if (page.render === 'editable') renderEditable(page, root);
    else if (page.type === 'quiz') {
      root.classList.add('framed'); root.appendChild(el('div', 'frm-panel'));
      if (page.questionPanel) { const qp = page.questionPanel; const bp = el('img', 'quiz-panel', { left: px(qp.x), top: px(qp.y), width: px(qp.w), height: px(qp.h) }); bp.src = qp.src + V; bp.draggable = false; root.appendChild(bp); }
      renderQuiz(page, root, content);
    }
    else if (page.type === 'note') { renderNote(page, root); }
    else if (page.type === 'end') { renderFrame(page, root); renderEnd(page, root, content); }
    else if (page.type === 'reading' || page.type === 'intro' || page.type === 'prestudy') { renderFrame(page, root); }
    else if (page.type === 'map' && page.mapSvg) {
      root.classList.add('framed'); root.appendChild(el('div', 'frm-panel'));
      const mp = el('img', 'map-svg'); mp.src = page.mapSvg + V; mp.draggable = false; root.appendChild(mp);
      if (page.mapBadge) { const bd = el('div', 'map-badge'); bd.textContent = page.mapBadge; root.appendChild(bd); }
      if (page.mapTitle) { const tt = el('div', 'map-title'); tt.textContent = page.mapTitle; root.appendChild(tt); }
    }
    else if (page.render === 'image' && page.image) {
      const im = el('img', 'full'); im.src = page.image + V; root.appendChild(im);
      if (page.imageAnswer) {
        let shown = false; const btn = el('button', 'reveal-btn'); btn.textContent = '정답 확인';
        btn.addEventListener('click', () => { shown = !shown; im.src = (shown ? page.imageAnswer : page.image) + V; btn.textContent = shown ? '문제 보기' : '정답 확인'; });
        root.appendChild(btn);
      }
    } else renderPlaceholder(page, root);
    if (page.mapHotspots) addMapInteraction(page, root);
    if (page.hasText) renderTextBlocks(page, root, content);
    if (page.photoSlots || page.buttons) addPageInteractions(page, root, content);
    if (page.type !== 'note' && page.render !== 'placeholder') {
      const nz1 = el('div', 'nav-zone nav-prev'); nz1.addEventListener('click', () => go(idx - 1));
      const nz2 = el('div', 'nav-zone nav-next'); nz2.addEventListener('click', () => go(idx + 1));
      root.appendChild(nz1); root.appendChild(nz2);
    }
    const _reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const _olds = [...stage.querySelectorAll('.page')];
    if (dir && _olds.length && !_reduce) {
      clearTimeout(_animTimer);
      stage.classList.add('pg-sliding');
      const _old = _olds[_olds.length - 1];
      _olds.slice(0, -1).forEach(o => o.remove());
      _old.style.pointerEvents = 'none';
      root.style.transform = 'translateX(' + (dir > 0 ? 1750 : -1750) + 'px)';
      stage.appendChild(root);
      void root.offsetWidth;
      root.classList.add('pg-anim'); _old.classList.add('pg-anim');
      root.style.transform = 'translateX(0)';
      _old.style.transform = 'translateX(' + (dir > 0 ? -1750 : 1750) + 'px)';
      _animTimer = setTimeout(() => { _old.remove(); root.classList.remove('pg-anim'); root.style.transform = ''; stage.classList.remove('pg-sliding'); }, 400);
    } else {
      _olds.forEach(o => o.remove());
      stage.appendChild(root);
    }
    chrome.classList.toggle('hide-top', page.type === 'title');
    chrome.classList.toggle('show-glyphs', page.render === 'placeholder');
    chrome.classList.toggle('on-frame', page.type==='reading'||page.type==='intro'||page.type==='prestudy'||page.type==='note'||page.type==='map'||page.type==='quiz'||page.type==='toc'||page.type==='end');
    document.body.classList.toggle('on-note', page.type === 'note');
    if (page.type !== 'note') { mnoteClose(); checkPortrait(); }
    const pin=chrome.querySelector('.hot[data-action="map"]');
    if(pin){ pin.disabled = !(page.mapPin && page.course); }
    const _pg=document.querySelector('.pager'); if(_pg) _pg.style.display=(page.type==='note')?'none':'';
    pagerInput.value=(idx+1); pagerTotal.textContent=' / '+PAGES.length;
    layout();
  }

  const sov=document.getElementById('searchOv'), sin=document.getElementById('searchInput'), sres=document.getElementById('searchRes');
  // ===== 전체 검색 — 아직 열지 않은 페이지까지. 여러 단어는 AND(모두 포함), 띄어쓰기는 무시 =====
  // 대상: 제목·본문·사진 설명·주석·퀴즈(문제·보기·해설)·자료 출처. 이미지(지도 카드·SVG) 속 글자는 검색되지 않음.
  let SIDX = null, _sBuilding = null, _sTimer = 0, TOC_NAME = null;
  const norm = t => String(t).replace(/\s+/g, '').toLowerCase();
  const escH = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const escR = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function strs(v, out) { if (v == null) return out; if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => strs(x, out)); else if (typeof v === 'object') Object.keys(v).forEach(k => strs(v[k], out)); return out; }
  function pageStrings(c) {
    if (!c) return [];
    const out = [];
    strs(c.text, out);
    if (c.quiz) { const q = c.quiz; strs([q.question, q.options, q.answerLabel, q.explanation, q.photoCaption], out); }
    (c.annotations || []).forEach(an => strs([an.term, an.label, an.def], out));
    strs([c.sourcesTitle, c.sources], out);
    return out;
  }
  function pageName(p) {
    if (!TOC_NAME) {
      TOC_NAME = {};
      TOC_DATA.forEach(co => {
        TOC_NAME[co.map] = co.name + ' 지도'; TOC_NAME[co.pre] = '사전 조사'; if (co.end) TOC_NAME[co.end] = '자료 출처';
        co.groups.forEach(g => { TOC_NAME[g.link] = '개론 · ' + g.label; g.items.forEach(it => { TOC_NAME[it[1]] = it[0]; }); });
      });
    }
    return TOC_NAME[p.id] || String(p.title || p.id).replace(/^\d코스\s*/, '');
  }
  function buildIndex() {
    if (SIDX) return Promise.resolve(SIDX);
    if (_sBuilding) return _sBuilding;
    const todo = PAGES.map((p, i) => i).filter(i => PAGES[i].hasText);
    _sBuilding = Promise.all(todo.map(i => ensureContent(ckey(i)))).then(() => {
      SIDX = todo.map(i => {
        const p = PAGES[i], name = pageName(p), body = pageStrings(textCache[ckey(i)]).join(' \n ');
        return { i, p, name, body, n: norm(name + ' ' + body) };
      });
      return SIDX;
    });
    return _sBuilding;
  }
  function snippet(raw, terms) {
    const flat = raw.replace(/\s+/g, ' ').trim();
    const pat = t => t.split('').map(escR).join('\\s*');
    let pos = -1, len = 0;
    for (const t of terms) { const m = new RegExp(pat(t), 'i').exec(flat); if (m) { pos = m.index; len = m[0].length; break; } }
    let a = 0, z = Math.min(flat.length, 90);
    if (pos >= 0) { a = Math.max(0, pos - 35); z = Math.min(flat.length, pos + len + 55); }
    const seg = flat.slice(a, z), rs = [];
    terms.forEach(t => { const re = new RegExp(pat(t), 'gi'); let m; while ((m = re.exec(seg))) { if (!m[0].length) { re.lastIndex++; continue; } rs.push([m.index, m.index + m[0].length]); } });
    rs.sort((p, q) => p[0] - q[0]);
    let html = '', cur = 0;
    rs.forEach(r => { if (r[1] <= cur) return; const st = Math.max(r[0], cur); html += escH(seg.slice(cur, st)) + '<mark>' + escH(seg.slice(st, r[1])) + '</mark>'; cur = r[1]; });
    html += escH(seg.slice(cur));
    return (a > 0 ? '…' : '') + html + (z < flat.length ? '…' : '');
  }
  function openSearch(){ sov.classList.add('open'); sin.value=''; sres.innerHTML=''; sin.focus(); buildIndex(); }
  function closeSearch(){ sov.classList.remove('open'); }
  function doSearch(q){
    const terms = String(q).trim().split(/\s+/).map(norm).filter(Boolean);
    if (!terms.length) { sres.innerHTML=''; return; }
    if (!SIDX) { sres.innerHTML='<div class="res res-info">검색 준비 중…</div>'; buildIndex().then(() => { if (sin.value === q) doSearch(q); }); return; }
    const hits = SIDX.filter(r => terms.every(t => r.n.indexOf(t) >= 0));
    sres.innerHTML = '<div class="res-count">' + (hits.length ? '검색 결과 ' + hits.length + '건' : '검색 결과 없음') + '</div>' +
      hits.slice(0, 80).map(r => '<div class="res" data-id="' + escH(r.p.id) + '"><div class="res-h"><b>' + (r.i + 1) + 'p</b>' + (r.p.course ? r.p.course + '코스 · ' : '') + escH(r.name) + '</div>' +
        '<div class="res-s">' + snippet(r.body || r.name, terms) + '</div></div>').join('');
    sres.querySelectorAll('.res[data-id]').forEach(d=>d.addEventListener('click',()=>{ closeSearch(); goId(d.dataset.id); }));
  }
  sin.addEventListener('input',()=>{ clearTimeout(_sTimer); _sTimer=setTimeout(()=>doSearch(sin.value),120); });
  sin.addEventListener('keydown',e=>{ if(e.key==='Enter'){ const f=sres.querySelector('.res[data-id]'); if(f){ e.preventDefault(); f.click(); } } });
  document.getElementById('searchClose').addEventListener('click',closeSearch);

  // 2026-12-01: 세로 화면 안내는 화면을 한 번 터치하면 닫히고, 이후(이 창에서)는 세로로도 그대로 볼 수 있음
  let portraitOk = false;
  try { portraitOk = sessionStorage.getItem('bohun-portrait-ok') === '1'; } catch (e) {}
  function checkPortrait(){ document.body.classList.toggle('is-portrait', !portraitOk && !mnoteEl() && window.innerHeight>window.innerWidth); }
  const portraitEl = document.querySelector('.portrait');
  if (portraitEl) portraitEl.addEventListener('click', () => {
    portraitOk = true;
    try { sessionStorage.setItem('bohun-portrait-ok', '1'); } catch (e) {}
    checkPortrait(); sizeWrap(); layout();
  });

  // ===== 목차 팝업 — top '목차' 버튼. 코스 헤더→map, 사전조사→prestudy, 그룹→개론, 세부→읽기자료 =====
  const TOC_DATA = [
    { num: '01', tag: '[독립]', region: '중국', name: '대한민국 임시정부의 길', map: 'c1-map', pre: 'c1-prestudy', end: 'c1-end', groups: [
      { label: '상하이 시기', link: 'c1-intro1', items: [['상하이 청사', 'c1-read1'], ['훙커우 공원', 'c1-read2']] },
      { label: '이동 시기', link: 'c1-intro2', items: [['자싱 김구 피난처', 'c1-read3'], ['자싱 임시정부 요인 거주지', 'c1-read4'], ['항저우 청사', 'c1-read5'], ['창사 활동 구지 기념관', 'c1-read6'], ['류저우 활동 진열관(낙군사)', 'c1-read7']] },
      { label: '충칭 시기', link: 'c1-intro3', items: [['충칭 연화지 청사', 'c1-read8'], ['한국광복군 총사령부', 'c1-read9'], ['한국광복군 제2지대 OSS 훈련지', 'c1-read10']] }
    ] },
    { num: '02', tag: '[독립]', region: '중국/러시아', name: '항일무장투쟁의 길', map: 'c2-map', pre: 'c2-prestudy', end: 'c2-end', groups: [
      { label: '안중근 의거', link: 'c2-intro1', items: [['안중근 단지동맹비', 'c2-read1'], ['하얼빈역 및 안중근의사기념관', 'c2-read2'], ['여순관동지방법원', 'c2-read3'], ['여순일아감옥구지', 'c2-read4']] },
      { label: '독립군 양성', link: 'c2-intro2', items: [['류허 신흥강습소 터', 'c2-read5'], ['합니하 신흥무관학교 터', 'c2-read6'], ['고산자 신흥무관학교 터', 'c2-read7']] },
      { label: '봉오동 전투와 청산리 대첩', link: 'c2-intro3', items: [['봉오동반일전적지기념비', 'c2-read8'], ['청산리항일대첩 기념비', 'c2-read9'], ['한중우의공원', 'c2-read10']] }
    ] },
    { num: '03', tag: '[독립/호국]', region: '미국', name: '하와이 노동자의 나라에서 우방까지', map: 'c3-map', pre: 'c3-prestudy', end: 'c3-end', groups: [
      { label: '미국 이주 초기(정착)', link: 'c3-intro1', items: [['대한인국민회 하와이지방총본부', 'c3-read1'], ['아후이마누 대조선국민군단 병영 터', 'c3-read2']] },
      { label: '독립운동 지원(자강)', link: 'c3-intro2', items: [['LA 대한인국민회 총회관 기념관', 'c3-read3'], ['LA 흥사단 본부 건물', 'c3-read4'], ['샌프란시스코 대한인국민회 총회관', 'c3-read5'], ['윌로우스 비행가양성소', 'c3-read6'], ['필라델피아 서재필 기념관', 'c3-read7'], ['뉴욕한인교회', 'c3-read8']] },
      { label: '6·25 전쟁 참전(우방)', link: 'c3-intro3', items: [['레인 빅토리호', 'c3-read9'], ['태평양 국립묘지 한국전 참전용사 헌정 기념석', 'c3-read10'], ['워싱턴 D.C. 한국전 참전용사 기념공원', 'c3-read11']] }
    ] },
    { num: '04', tag: '[독립/호국]', region: '유럽', name: '외교 활동의 무대와 6·25 전쟁 참전', map: 'c4-map', pre: 'c4-prestudy', end: 'c4-end', groups: [
      { label: '헤이그 특사', link: 'c4-intro1', items: [['런던 이한응 순국지', 'c4-read1'], ['제2회 만국평화회의 개최지(빈넨호프 왕궁 기사홀)', 'c4-read2'], ['헤이그 이준열사 순국지(기념관)', 'c4-read3']] },
      { label: '대한민국 임시정부 외교 활동', link: 'c4-intro2', items: [['대한민국 임시정부 파리위원부', 'c4-read4'], ['브뤼셀 만국평화대회 개최지', 'c4-read5']] },
      { label: '6·25 전쟁 참전', link: 'c4-intro3', items: [['룩셈부르크 국립 군사박물관', 'c4-read6'], ['벨기에 국립대성심성당', 'c4-read7'], ['파리 한국전 참전비', 'c4-read8'], ['런던 한국전 참전기념비', 'c4-read9']] }
    ] }
  ];

  let tocDim = null;
  function tocGo(id) { closeToc(); goId(id); }
  function buildToc() {
    tocDim = el('div', 'toc-dim');
    tocDim.addEventListener('click', e => { if (e.target === tocDim) closeToc(); });
    const panel = el('aside', 'toc-panel');
    const head = el('div', 'toc-head');
    const ht = el('span', 'toc-title'); ht.textContent = '목차'; head.appendChild(ht);
    const xb = el('button', 'toc-close'); xb.type = 'button'; xb.setAttribute('aria-label', '목차 닫기');
    xb.innerHTML = '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="6" y1="6" x2="20" y2="20"/><line x1="20" y1="6" x2="6" y2="20"/></svg>';
    xb.addEventListener('click', closeToc); head.appendChild(xb); panel.appendChild(head);
    const body = el('div', 'toc-body');
    TOC_DATA.forEach(course => {
      const sec = el('section', 'toc-course');
      const row = el('div', 'toc-crow');
      const numb = el('span', 'toc-num'); numb.textContent = course.num;
      const tt = el('button', 'toc-cname'); tt.type = 'button'; tt.dataset.pid = course.map;
      const sm = document.createElement('small'); sm.textContent = course.tag + ' (' + course.region + ')';
      tt.appendChild(sm); tt.appendChild(document.createTextNode(course.name));
      tt.addEventListener('click', () => tocGo(course.map));
      const cv = el('button', 'toc-chev'); cv.type = 'button'; cv.setAttribute('aria-label', '하위 목차 펼치기');
      cv.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
      cv.addEventListener('click', () => {
        const was = sec.classList.contains('open');
        body.querySelectorAll('.toc-course.open').forEach(o => o.classList.remove('open'));
        if (!was) sec.classList.add('open');
      });
      row.appendChild(numb); row.appendChild(tt); row.appendChild(cv); sec.appendChild(row);
      const dw = el('div', 'toc-drawer');
      const pre = el('button', 'toc-item toc-pre'); pre.type = 'button'; pre.textContent = '사전조사'; pre.dataset.pid = course.pre;
      pre.addEventListener('click', () => tocGo(course.pre)); dw.appendChild(pre);
      let no = 0;
      course.groups.forEach(g => {
        const gh = el('button', 'toc-group'); gh.type = 'button'; gh.textContent = g.label; gh.dataset.pid = g.link;
        gh.addEventListener('click', () => tocGo(g.link)); dw.appendChild(gh);
        g.items.forEach(it => {
          const li = el('button', 'toc-item'); li.type = 'button'; li.dataset.pid = it[1];
          li.textContent = String.fromCharCode(0x2460 + no++) + ' ' + it[0];
          li.addEventListener('click', () => tocGo(it[1])); dw.appendChild(li);
        });
      });
      if (course.end) { const en = el('button', 'toc-item toc-pre toc-end'); en.type = 'button'; en.textContent = '자료 출처'; en.dataset.pid = course.end; en.addEventListener('click', () => tocGo(course.end)); dw.appendChild(en); }
      sec.appendChild(dw); body.appendChild(sec);
    });
    panel.appendChild(body); tocDim.appendChild(panel);
  }
  function openToc() {
    if (!tocDim) { buildToc(); stage.appendChild(tocDim); }
    const pid = curPage().id;
    tocDim.querySelectorAll('.cur').forEach(n => n.classList.remove('cur'));
    tocDim.querySelectorAll('.toc-course.open').forEach(o => o.classList.remove('open'));
    const hit = tocDim.querySelector('[data-pid="' + pid + '"]');
    if (hit) { hit.classList.add('cur'); }
    const tb = tocDim.querySelector('.toc-body'); if (tb) tb.scrollTop = 0;
    tocDim.classList.add('show');
  }
  function closeToc() { if (tocDim) tocDim.classList.remove('show'); }

  // 오버레이(검색/갤러리/확대/퀴즈 정답·오답/지도 팝업) 열림 여부 — 열려 있으면 휠·방향키 페이지 이동 차단
  function overlayOpen(){
    if (sov.classList.contains('open')) return true;
    return !!stage.querySelector('.gal-dim.show, .zoom-dim.show, .quiz-zoom.show, .quiz-ans.show, .quiz-wrong.show, .page.map-open, .toc-dim.show');
  }

  document.getElementById('prev').addEventListener('click',()=>go(idx-1));
  document.getElementById('next').addEventListener('click',()=>go(idx+1));
  // pager 현재 페이지 직접 입력 — Enter/blur 시 이동, 범위 밖·비숫자는 원복
  pagerInput.addEventListener('focus',()=>{ pagerInput.select(); });
  pagerInput.addEventListener('input',()=>{ pagerInput.value=pagerInput.value.replace(/[^0-9]/g,''); });
  function pagerJump(){
    const n=parseInt(pagerInput.value,10);
    if(!isNaN(n) && n>=1 && n<=PAGES.length && n!==idx+1) go(n-1);
    else pagerInput.value=(idx+1);
  }
  pagerInput.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); pagerJump(); pagerInput.blur(); } else if(e.key==='Escape'){ pagerInput.value=(idx+1); pagerInput.blur(); } e.stopPropagation(); });
  pagerInput.addEventListener('blur',pagerJump);
  document.addEventListener('keydown',e=>{
    if(qrOv && qrOv.classList.contains('open')){ if(e.key==='Escape') closeQr(); return; }
    if(sov.classList.contains('open')){ if(e.key==='Escape')closeSearch(); return; }
    if(ZOOM.on && e.key==='Escape'){ zoomOff(); return; }
    if(tocDim && tocDim.classList.contains('show')){ if(e.key==='Escape') closeToc(); return; }
    const ae=document.activeElement;
    if(ae && (ae.isContentEditable || ae.tagName==='INPUT' || ae.tagName==='TEXTAREA')) return;
    if(overlayOpen() || ZOOM.on) return;
    if(e.key==='ArrowLeft')go(idx-1); else if(e.key==='ArrowRight')go(idx+1);
  });

  let _wheelLock=false;
  window.addEventListener('wheel',e=>{
    const p=curPage(); if(p && p.type==='note') return;
    if(overlayOpen()) return;
    if(ZOOM.on){ ZOOM.ty-=e.deltaY; ZOOM.tx-=(e.deltaX||0); zoomClamp(); layout(); return; }   // 확대 중에는 휠 = 화면 이동
    const _el=e.target && e.target.closest ? e.target.closest('.end-list') : null; if(_el && _el.scrollHeight>_el.clientHeight+2) return;   // 출처 목록이 길면 목록 스크롤
    if(Math.abs(e.deltaY)<8) return;
    if(_wheelLock) return; _wheelLock=true; setTimeout(()=>{_wheelLock=false;},650);
    if(e.deltaY>0) go(idx+1); else go(idx-1);
  },{passive:true});

  // ===== 우클릭 금지 — 탐방노트 페이지에서만 허용(편집기 붙여넣기 등) =====
  document.addEventListener('contextmenu', e => { const p = curPage(); if (p && p.type === 'note') return; e.preventDefault(); });

  // ===== 본문 확대 — 더블클릭(터치는 두 번 탭)한 지점을 중심으로 200% =====
  // 본문(stage)만 확대, 좌측 레일·페이저는 그대로. 드래그/휠로 이동. 해제: 다시 더블클릭 · ESC · 안내 배지 클릭 · 페이지 이동.
  // 버튼·사진·지도·퀴즈 보기 등 누르는 요소 위, 탐방노트 페이지에서는 확대하지 않는다. 확대 중 버튼을 누르면 원래 크기로 돌아온 뒤 동작한다.
  const ZOOM = { on: false, k: 2, tx: 0, ty: 0 };   // k = 확대 배율 (2 = 200%). 바꿀 때는 이 숫자와 아래 안내 문구를 함께
  const NOZOOM = 'button, a, input, textarea, select, [contenteditable], .hot, .pager, .nav-zone, .zoom-hint, .map-hot, .map-card, .map-dim, .quiz-opt, .quiz-photo, .quiz-ans, .quiz-wrong, .quiz-zoom, .page-photo, .gal-dim, .btn-add, .btn-inter, .btn-ar, .btn-vr, .btn-gmap, .toc-dim, .toc-card, .card-hotspot, .reveal-btn';
  const zoomHint = el('button', 'zoom-hint'); zoomHint.type = 'button'; zoomHint.textContent = '200% 확대 중 · 두 번 누르거나 ESC로 원래 크기'; wrap.appendChild(zoomHint);
  zoomHint.addEventListener('click', e => { e.stopPropagation(); zoomOff(); });
  function zoomClamp() { const W = wrap.clientWidth, H = wrap.clientHeight; ZOOM.tx = Math.min(0, Math.max(W - W * ZOOM.k, ZOOM.tx)); ZOOM.ty = Math.min(0, Math.max(H - H * ZOOM.k, ZOOM.ty)); }
  function zoomApply(anim) { stage.classList.toggle('zoom-anim', !!anim); layout(); if (anim) setTimeout(() => stage.classList.remove('zoom-anim'), 260); }
  function zoomOn(cx, cy) { ZOOM.on = true; ZOOM.tx = cx - cx * ZOOM.k; ZOOM.ty = cy - cy * ZOOM.k; zoomClamp(); wrap.classList.add('is-zoomed'); zoomApply(true); }
  function zoomOff(instant) { if (!ZOOM.on) return; ZOOM.on = false; ZOOM.tx = ZOOM.ty = 0; wrap.classList.remove('is-zoomed'); zoomApply(!instant); }
  function zoomable(t) { const p = curPage(); if (!p || p.type === 'note' || overlayOpen()) return false; return !(t && t.closest && t.closest(NOZOOM)); }
  function clearSel() { try { const sl = window.getSelection && window.getSelection(); if (sl) sl.removeAllRanges(); } catch (e) { } }
  let _lastTouch = 0, _tap = null, _drag = null, _dragMoved = false;
  wrap.addEventListener('dblclick', e => {
    if (Date.now() - _lastTouch < 800) return;            // 터치 두 번 탭은 touchend 에서 처리
    if (ZOOM.on) { if (!(e.target.closest && e.target.closest(NOZOOM))) { clearSel(); zoomOff(); } return; }
    if (!zoomable(e.target)) return;
    const r = wrap.getBoundingClientRect(); clearSel(); zoomOn(e.clientX - r.left, e.clientY - r.top);
  });
  wrap.addEventListener('touchend', e => {
    _lastTouch = Date.now();
    if (e.touches.length || e.changedTouches.length !== 1 || _dragMoved) { _tap = null; return; }
    const t = e.changedTouches[0], now = Date.now();
    if (_tap && now - _tap.t < 320 && Math.abs(t.clientX - _tap.x) < 30 && Math.abs(t.clientY - _tap.y) < 30) {
      _tap = null;
      if (ZOOM.on) { if (!(e.target.closest && e.target.closest(NOZOOM))) { e.preventDefault(); zoomOff(); } return; }
      if (!zoomable(e.target)) return;
      e.preventDefault(); const r = wrap.getBoundingClientRect(); zoomOn(t.clientX - r.left, t.clientY - r.top);
    } else _tap = { t: now, x: t.clientX, y: t.clientY };
  }, { passive: false });
  wrap.addEventListener('pointerdown', e => {
    if (!ZOOM.on || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target.closest && e.target.closest('.hot, .pager, .zoom-hint')) return;
    _drag = { x: e.clientX, y: e.clientY, tx: ZOOM.tx, ty: ZOOM.ty, id: e.pointerId }; _dragMoved = false;
  });
  window.addEventListener('pointermove', e => {
    if (!_drag || e.pointerId !== _drag.id) return;
    const dx = e.clientX - _drag.x, dy = e.clientY - _drag.y;
    if (!_dragMoved && Math.abs(dx) + Math.abs(dy) < 6) return;
    _dragMoved = true; wrap.classList.add('is-panning');
    ZOOM.tx = _drag.tx + dx; ZOOM.ty = _drag.ty + dy; zoomClamp(); layout();
  });
  const _endDrag = e => { if (!_drag || (e && e.pointerId !== _drag.id)) return; _drag = null; wrap.classList.remove('is-panning'); if (_dragMoved) setTimeout(() => { _dragMoved = false; }, 0); };
  window.addEventListener('pointerup', _endDrag); window.addEventListener('pointercancel', _endDrag);
  // 확대 중 클릭: 드래그 직후 클릭은 무시 / 모서리 탭존은 막음 / 누르는 요소는 원래 크기로 돌린 뒤 그대로 동작
  wrap.addEventListener('click', e => {
    if (!ZOOM.on) return;
    if (_dragMoved) { e.stopPropagation(); e.preventDefault(); _dragMoved = false; return; }
    const t = e.target;
    if (t.closest && t.closest('.nav-zone')) { e.stopPropagation(); e.preventDefault(); return; }
    if (t.closest && t.closest('.zoom-hint')) return;
    if (t.closest && t.closest(NOZOOM)) zoomOff(true);
  }, true);

  async function ensureContent(num){
    if(num in textCache) return textCache[num];
    try{ const r=await fetch('content/text/'+num+'.json',{cache:'no-cache'}); textCache[num]=r.ok?await r.json():null; }
    catch(e){ textCache[num]=null; toast('텍스트 파일 오류: '+num+'.json — JSON 문법을 확인하세요'); }
    return textCache[num];
  }

  async function boot(){
    try{
      const [sm,ph]=await Promise.all([
        fetch('content/sitemap.json',{cache:'no-cache'}).then(r=>r.json()),
        fetch('content/photos.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}))
      ]);
      SM=sm; PAGES=sm.pages; buildKeys(); STAGE_W=sm.stage.w; STAGE_H=sm.stage.h; R=(sm.chrome&&sm.chrome.iconR)||34; PHOTOS=ph;
    }catch(e){
      stage.style.transform='none';
      stage.innerHTML='<div style="padding:60px 40px;font-size:24px;line-height:1.6;color:#1d1d1b">데이터를 불러오지 못했습니다.<br>이 교재는 로컬 서버로 실행해야 합니다 —<br>폴더의 <b>start.bat</b> 더블클릭 (또는 <code>python -m http.server</code> 후 localhost:8000).</div>';
      return;
    }
    sizeWrap(); buildChrome(); checkPortrait();
    const hash=location.hash.replace('#',''); const hi=PAGES.findIndex(p=>p.id===hash);
    idx=hi>=0?hi:0; await ensureContent(ckey(idx)); render();
  }
  boot();
})();
