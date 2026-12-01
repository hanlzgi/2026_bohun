/* =========================================================================
   Unity AR 페이지(exp*_ar/index.html) 모바일 대응 — 2026-12-01
   ※ Unity 로더(Build/*.loader.js)보다 먼저 불러와야 함(<head> 안).
   1) 마우스 우클릭·길게 누르기 메뉴 차단, 이미지 드래그 차단
   2) 화면 끌기(스크롤·당겨서 새로고침·출렁임) 차단 — Unity 캔버스 터치 조작은 그대로 동작
   3) 탭을 숨기거나 다른 앱으로 전환하면 소리 정지 → 돌아오면 이어서 재생
      - Unity 소리(WebAudio AudioContext)와 <audio>/<video> 모두 대상
   ========================================================================= */
(function (global) {
  "use strict";
  var doc = document;

  // 1) 우클릭 / 길게 누르기 메뉴 / 드래그 차단
  function isEditable(t) {
    return t && t.closest && t.closest("input, textarea, select, [contenteditable='true']");
  }
  doc.addEventListener("contextmenu", function (e) {
    if (!isEditable(e.target)) e.preventDefault();
  });
  doc.addEventListener("dragstart", function (e) {
    if (!isEditable(e.target)) e.preventDefault();
  });

  // 2) 화면 끌기 차단
  doc.addEventListener(
    "touchmove",
    function (e) {
      if (!isEditable(e.target) && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );

  // 3-a) Unity 가 만드는 AudioContext 를 기록(생성자 감싸기 — instanceof 유지)
  var contexts = [];
  var suspendedByUs = [];
  var AC = global.AudioContext || global.webkitAudioContext;
  if (AC) {
    try {
      var Tracked = (function (Base) {
        function make() {
          var ctx = new (Function.prototype.bind.apply(Base, [null].concat([].slice.call(arguments))))();
          contexts.push(ctx);
          return ctx;
        }
        make.prototype = Base.prototype;
        return make;
      })(AC);
      if (global.AudioContext) global.AudioContext = Tracked;
      if (global.webkitAudioContext) global.webkitAudioContext = Tracked;
    } catch (e) {}
  }

  // 3-b) <audio>/<video> 기록
  var media = new Set();
  var resumeMedia = [];
  var P = global.HTMLMediaElement && global.HTMLMediaElement.prototype;
  var origPlay = P && P.play;
  if (origPlay) {
    P.play = function () {
      media.add(this);
      return origPlay.apply(this, arguments);
    };
  }

  function onHidden() {
    contexts.forEach(function (ctx) {
      try {
        if (ctx.state === "running") {
          suspendedByUs.push(ctx);
          ctx.suspend();
        }
      } catch (e) {}
    });
    media.forEach(function (m) {
      try {
        if (!m.paused && !m.ended) {
          resumeMedia.push(m);
          m.pause();
        }
      } catch (e) {}
    });
  }
  function onVisible() {
    var list = suspendedByUs;
    suspendedByUs = [];
    list.forEach(function (ctx) {
      try {
        if (ctx.state === "suspended") {
          var p = ctx.resume();
          if (p && p.catch) p.catch(function () {});
        }
      } catch (e) {}
    });
    var ml = resumeMedia;
    resumeMedia = [];
    ml.forEach(function (m) {
      try {
        if (m.paused && !m.ended && origPlay) {
          var p = origPlay.call(m);
          if (p && p.catch) p.catch(function () {});
        }
      } catch (e) {}
    });
  }
  doc.addEventListener("visibilitychange", function () {
    if (doc.hidden) onHidden();
    else onVisible();
  });
  global.addEventListener("pagehide", function () {
    suspendedByUs = [];
    resumeMedia = [];
  });
})(window);
