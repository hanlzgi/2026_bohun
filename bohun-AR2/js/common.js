/* =========================================================================
   bohun-AR1 공통 스크립트
   - 섹션 공통 유틸(프리로드/사운드/팝업/컷 시퀀스/네비게이션)을 window.AR 로 노출.
   - 각 섹션 js(intro.js, bridge1.js, exp2.js ...)에서 AR.* 를 사용한다.
   - 기존 lowerEl / preSchool 컨벤션(% + absolute, role="button")을 따른다. 폰트=Pretendard.
   ========================================================================= */
(function (global) {
  "use strict";

  /* ---------------------------------------------------------------------
     1. 이미지 프리로드
     - 섹션 진입 시 그 섹션에서 쓸 이미지를 먼저 받아두고 시작한다.
     - 실패(404 등)해도 reject 하지 않고 계속 진행(저사양/누락 대비).
     --------------------------------------------------------------------- */
  // 이미 요청한 URL(프리로드/프리페치 공용) — 중복 다운로드 방지
  const requested = new Set();

  function preload(urls) {
    const list = (urls || []).filter(Boolean);
    return Promise.all(
      list.map(
        (src) =>
          new Promise((resolve) => {
            requested.add(src);
            const img = new Image();
            img.onload = img.onerror = () => resolve(src);
            img.src = src;
          })
      )
    );
  }

  /* ---------------------------------------------------------------------
     1-b. 백그라운드 프리페치 (프로젝트 전역 이미지 미리받기)
     - 현재 화면을 막지 않고(논블로킹), 낮은 동시성으로 이미지를 캐시에 채운다.
     - 같은 출처라 한 페이지에서 받아두면 다음 페이지에서 즉시 캐시 히트.
     --------------------------------------------------------------------- */
  function prefetch(urls, concurrency) {
    const queue = (urls || []).filter((u) => u && !requested.has(u));
    if (!queue.length) return;
    queue.forEach((u) => requested.add(u));
    const max = concurrency || 4;
    let i = 0;
    function next() {
      if (i >= queue.length) return;
      const src = queue[i++];
      const img = new Image();
      img.onload = img.onerror = next; // 한 장 끝나면 다음 장
      img.src = src;
    }
    for (let k = 0; k < Math.min(max, queue.length); k++) next();
  }

  // 현재 페이지 기준으로 "다음 화면들 → 공통 → 현재/이전" 순서로 전역 프리페치.
  // window.AR_MANIFEST(preload-manifest.js)가 있을 때만 동작.
  function prefetchFlow(currentFile) {
    const M = global.AR_MANIFEST;
    if (!M || !Array.isArray(M.flow)) return;
    const file = (currentFile || location.pathname.split("/").pop() || "").toLowerCase();
    const idx = M.flow.findIndex((f) => file.endsWith(f.page.toLowerCase()));
    const order = [];
    if (idx >= 0) {
      for (let i = idx + 1; i < M.flow.length; i++) order.push(...M.flow[i].images); // 다음 화면 우선
      order.push(...(M.common || []));
      order.push(...M.flow[idx].images); // 현재(재방문/팝업 대비)
      for (let i = 0; i < idx; i++) order.push(...M.flow[i].images); // 이전
    } else {
      // 매니페스트에 없는 페이지: 공통 + 전체
      order.push(...(M.common || []));
      M.flow.forEach((f) => order.push(...f.images));
    }
    // 첫 페인트를 방해하지 않도록 idle 시점에 시작
    const start = () => prefetch(order);
    if (typeof global.requestIdleCallback === "function") {
      global.requestIdleCallback(start, { timeout: 2000 });
    } else {
      setTimeout(start, 800);
    }
  }

  /* ---------------------------------------------------------------------
     2. 사운드 매니저
     - 배경음(bgm) 1채널 + 효과음(sfx) 멀티. 파일이 없으면 조용히 무시.
     - 설정 팝업의 배경음/효과음 ON/OFF 와 연동(localStorage 저장).
     --------------------------------------------------------------------- */
  const Sound = (() => {
    const KEY_BGM = "bohun_bgm_on";
    const KEY_SFX = "bohun_sfx_on";
    let bgmOn = localStorage.getItem(KEY_BGM) !== "off";
    let sfxOn = localStorage.getItem(KEY_SFX) !== "off";
    let bgm = null;
    const cache = {};

    function load(src) {
      if (!src) return null;
      if (!cache[src]) {
        const a = new Audio(src);
        a.preload = "auto";
        cache[src] = a;
      }
      return cache[src];
    }

    // 재생 중인 Audio 를 반환(호출부에서 재생 길이만큼 기다렸다 다음 연출로 넘어갈 수 있도록).
    function sfx(src) {
      if (!sfxOn || !src) return null;
      try {
        const base = load(src);
        // 효과음은 겹쳐 재생될 수 있으므로 복제 재생
        const a = base.cloneNode ? base.cloneNode() : base;
        a.currentTime = 0;
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
        return a;
      } catch (e) {
        /* 무음 폴백 */
        return null;
      }
    }

    function playBgm(src, { loop = true, volume = 0.5, startAt = 0 } = {}) {
      try {
        if (bgm) bgm.pause();
        bgm = load(src);
        if (!bgm) return;
        bgm.loop = loop;
        bgm.volume = volume;
        if (startAt > 0) {
          try {
            bgm.currentTime = startAt;
          } catch (e) {}
        }
        if (bgmOn) {
          const p = bgm.play();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (e) {}
    }

    // 현재 BGM 재생 위치(초) — 페이지 이동 시 이어듣기용
    function bgmTime() {
      try {
        return bgm ? bgm.currentTime || 0 : 0;
      } catch (e) {
        return 0;
      }
    }

    // 자동재생 차단으로 멈춰 있던 BGM 을 현재 위치 그대로 재개(첫 사용자 제스처 시).
    function resumeBgm() {
      try {
        if (bgm && bgmOn && bgm.paused) {
          const p = bgm.play();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (e) {}
    }

    // 위치를 유지한 채 일시정지(페이지 이탈 시 중첩 방지용 — 재생위치 보존).
    function pauseBgm() {
      try {
        if (bgm) bgm.pause();
      } catch (e) {}
    }

    function stopBgm() {
      try {
        if (bgm) {
          bgm.pause();
          bgm.currentTime = 0;
        }
      } catch (e) {}
    }

    function setBgm(on) {
      bgmOn = on;
      localStorage.setItem(KEY_BGM, on ? "on" : "off");
      try {
        if (!bgm) return;
        if (on) {
          const p = bgm.play();
          if (p && p.catch) p.catch(() => {});
        } else {
          bgm.pause();
        }
      } catch (e) {}
    }

    /* 효과음을 재생하고 "재생이 끝난 뒤" done() 을 호출한다.
       수정요청안: 도착 효과음이 다 울린 다음 성공 팝업이 뜨도록.
       효과음 OFF·로드 실패면 즉시 done(). ended 가 오지 않는 경우를 대비해 안전 타임아웃. */
    function sfxThen(src, done, { maxWaitMs = 4000 } = {}) {
      const cb = typeof done === "function" ? done : () => {};
      const a = sfx(src);
      if (!a) return cb();
      let fired = false;
      const fire = () => {
        if (fired) return;
        fired = true;
        cb();
      };
      a.addEventListener("ended", fire, { once: true });
      setTimeout(fire, maxWaitMs);
    }

    /* 루프 효과음(터치 강조음처럼 상태가 유지되는 동안 계속 반복되는 소리).
       name 으로 채널을 구분해 겹쳐 운용. sfx ON/OFF 토글과 연동된다.
       want = "지금 켜져 있어야 하는가"(토글 OFF 후 다시 ON 시 자동 복구용). */
    const loops = {};
    function loop(name, src, { volume = 0.6 } = {}) {
      let L = loops[name];
      if (!L) {
        const a = load(src);
        if (!a) return;
        a.loop = true;
        a.volume = volume;
        L = loops[name] = { a };
      }
      L.want = true;
      if (!sfxOn) return;
      try {
        const p = L.a.play();
        if (p && p.catch) p.catch(() => {});
      } catch (e) {}
    }
    function stopLoop(name) {
      const L = loops[name];
      if (!L) return;
      L.want = false;
      try {
        L.a.pause();
        L.a.currentTime = 0;
      } catch (e) {}
    }

    // 지연 최소화용 오디오 프리로드(재생은 하지 않고 Audio 객체만 미리 생성)
    function prime(list) {
      (list || []).filter(Boolean).forEach(load);
    }

    function setSfx(on) {
      sfxOn = on;
      localStorage.setItem(KEY_SFX, on ? "on" : "off");
      // 켜져 있어야 하는 루프음은 토글 상태에 맞춰 재개/정지
      try {
        Object.keys(loops).forEach((k) => {
          const L = loops[k];
          if (!L || !L.want) return;
          if (on) {
            const p = L.a.play();
            if (p && p.catch) p.catch(() => {});
          } else {
            L.a.pause();
          }
        });
      } catch (e) {}
    }

    /* 내레이션(V.O) — bgm/sfx 와 독립된 1채널.
       화면(컷)에 도달하면 자동 재생. 새 내레이션 재생 시 이전 것은 정지.
       재사용: AR.Sound.playNarration("audio/narrations/intro_1-2.mp3") */
    let voice = null;
    function playNarration(src, { volume = 1 } = {}) {
      if (!src) return;
      try {
        stopNarration();
        voice = load(src);
        if (!voice) return;
        voice.loop = false;
        voice.volume = volume;
        voice.currentTime = 0;
        const p = voice.play();
        if (p && p.catch) p.catch(() => {}); // 자동재생 차단/누락 시 무음 진행
      } catch (e) {}
    }
    function stopNarration() {
      try {
        if (voice) {
          voice.pause();
          voice.currentTime = 0;
        }
      } catch (e) {}
    }

    return {
      sfx,
      sfxThen,
      loop,
      stopLoop,
      prime,
      playBgm,
      bgmTime,
      resumeBgm,
      pauseBgm,
      stopBgm,
      setBgm,
      setSfx,
      playNarration,
      stopNarration,
      isBgmOn: () => bgmOn,
      isSfxOn: () => sfxOn,
    };
  })();

  /* ---------------------------------------------------------------------
     3. 팝업(딤드+다이얼로그) 열기/닫기 — common.css 의 .dimmed/.dialog 사용
     --------------------------------------------------------------------- */
  function openPopup(sel) {
    // 딤드 + 안쪽 다이얼로그 모두 표시(.dialog 는 .flex 일 때만 보임)
    const $d = $(sel).addClass("flex");
    $d.find(".dialog").addClass("flex");
    // 목표 화면(모든 목표 팝업) 진입 효과음
    if ($d.find(".dialog.objective").length) {
      Sound.sfx("audio/effects/objective_in.wav");
    }
  }
  function closePopup(sel) {
    $(sel).removeClass("flex").find(".dialog").removeClass("flex");
  }

  /* ---------------------------------------------------------------------
     4. 섹션 이동
     --------------------------------------------------------------------- */
  function go(href) {
    global.location.href = href;
  }

  /* ---------------------------------------------------------------------
     5. CutRunner — 도입/연결 같은 "이미지 컷 전환 시퀀스" 공통 엔진
     config = {
       stage:   컷 클릭 영역 셀렉터(보통 ".container" 또는 ".cut-stage")
       bg:      배경 엘리먼트 셀렉터(background-image 를 교체)
       textEl:  자막 텍스트 셀렉터(없으면 생략)
       subtitle: 자막 래퍼 셀렉터(텍스트 있을 때만 표시)
       nextBtn / skipBtn / touchHint: 셀렉터(옵션)
       cuts:    [{ img, text, vo }]  // vo = 내레이션 사운드 경로(옵션)
       onEnd:   마지막 컷 이후 호출(보통 목표 팝업 표시)
     }
     - 클릭(터치) 또는 [다음] → 다음 컷. [스킵] → 즉시 onEnd.
     --------------------------------------------------------------------- */
  function CutRunner(config) {
    const cfg = Object.assign(
      { stage: ".container", bg: ".cut-bg", textEl: null, subtitle: null, voDir: "" },
      config
    );
    const cuts = cfg.cuts || [];
    let idx = -1;
    let ended = false;
    const $hot = cfg.hotspot ? $(cfg.hotspot) : $();

    /* ----- 컷 배경 크로스 디졸브(블랙 경유 X) -----
       cfg.bg 엘리먼트를 2겹으로 운용한다. 새 컷은 뒤 레이어에 깔고 opacity 0→1로
       올리는 동안 앞 레이어(이전 이미지)가 그대로 보여 두 이미지가 겹쳐 디졸브된다.
       (기존: 한 장의 background-image 교체 + opacity 0→1 → 0구간에 검정이 비쳐 블랙 디졸브)
       HTML 은 그대로 두고 init 시 트윈(복제) 레이어를 만들어 둘을 번갈아 쓴다. */
    const dissolveMs = cfg.dissolveMs == null ? 600 : cfg.dissolveMs;
    let front = 0;
    function bgLayers() {
      const base = document.querySelector(cfg.bg);
      if (!base) return null;
      if (!base._twin) {
        const twin = base.cloneNode(false);
        twin.removeAttribute("id"); // id 중복 방지
        twin.style.opacity = "0";
        base.style.opacity = "1";
        base.parentNode.insertBefore(twin, base.nextSibling);
        base._twin = twin;
      }
      return [base, base._twin];
    }
    function crossTo(imgUrl) {
      const ls = bgLayers();
      if (!ls) return;
      const cur = ls[front];
      const nxt = ls[front ^ 1];
      nxt.style.backgroundImage = `url("${imgUrl}")`;
      // 자막/핫스팟/버튼보다 아래로 유지하면서 두 bg 레이어 간 위/아래만 제어
      nxt.style.zIndex = "1";
      cur.style.zIndex = "0";
      nxt.style.transition = "none";
      nxt.style.opacity = "0";
      void nxt.offsetWidth; // reflow → 트랜지션 리트리거
      nxt.style.transition = `opacity ${dissolveMs}ms ease`;
      nxt.style.opacity = "1";
      front ^= 1;
    }

    // 자막을 한 줄로 유지하며 자막바 폭에 맞게 폰트 자동 축소(최대 = CSS rem 기준)
    function fitSubtitle() {
      if (!cfg.textEl || !cfg.subtitle) return;
      const p = document.querySelector(cfg.textEl);
      const box = document.querySelector(cfg.subtitle);
      if (!p || !box || box.classList.contains("display-none")) return;
      p.style.fontSize = ""; // CSS 기준(rem)으로 리셋 후 측정
      const cs = getComputedStyle(box);
      const avail =
        box.clientWidth -
        parseFloat(cs.paddingLeft || 0) -
        parseFloat(cs.paddingRight || 0);
      if (avail <= 0) return;
      let size = parseFloat(getComputedStyle(p).fontSize);
      let guard = 0;
      while (p.scrollWidth > avail && size > 6 && guard < 400) {
        size -= 0.5;
        p.style.fontSize = size + "px";
        guard++;
      }
    }

    function show(i) {
      if (i < 0 || i >= cuts.length) return;
      idx = i;
      const cut = cuts[i];
      // 배경 크로스 디졸브(이전 컷 위로 새 컷이 겹쳐 페이드 — 블랙 경유 X)
      crossTo(cut.img);

      // 자막(있을 때만 자막바 표시). 기본은 한 줄(폭에 맞게 자동 축소)이나,
      // 문구에 명시적 개행(\n)이 있으면 <br> 로 강제 줄바꿈(nowrap 라도 <br>는 줄을 나눔).
      if (cfg.textEl) {
        const safe = $("<div>").text(cut.text || "").html().replace(/\n/g, "<br>");
        $(cfg.textEl).html(safe);
        if (cfg.subtitle) $(cfg.subtitle).toggleClass("display-none", !cut.text);
        fitSubtitle();
      }

      // 내레이션(V.O) — 해당 컷 도달 시 자동재생(voDir + 파일명). 컷 전환 시 이전 것은 정지.
      Sound.stopNarration();
      if (cut.vo) Sound.playNarration(cfg.voDir + cut.vo);

      // 스킵 버튼(cut.skip === false 면 숨김)
      if (cfg.skipBtn)
        $(cfg.skipBtn).toggleClass("display-none", cut.skip === false);

      // 진행 방식: 오브젝트 핫스팟(glow+손) vs [다음] 버튼
      const useHot = !!cut.hot;
      if (cfg.nextBtn) $(cfg.nextBtn).toggleClass("display-none", useHot);
      if ($hot.length) {
        if (useHot) {
          $hot
            .css({ left: cut.hot.x * 100 + "%", top: cut.hot.y * 100 + "%" })
            .removeClass("display-none");
        } else {
          $hot.addClass("display-none");
        }
      }
      // 터치 강조(핫스팟) 노출 중에는 강조 효과음을 반복 재생, 사라지면 정지
      if (useHot) Sound.loop("touchHint", "audio/effects/touch_highlight.wav", { volume: 0.7 });
      else Sound.stopLoop("touchHint");
    }

    function next() {
      if (ended) return;
      if (idx >= cuts.length - 1) end();
      else {
        Sound.sfx(cfg.clickSfx);
        show(idx + 1);
      }
    }

    function end() {
      if (ended) return;
      ended = true;
      // ※ 메인 BGM(main_music)은 전체 진행 동안 이어지므로 여기서 멈추지 않는다.
      Sound.stopNarration();
      Sound.stopLoop("touchHint"); // 터치 강조음 정지
      $hot.addClass("display-none");
      if (typeof cfg.onEnd === "function") cfg.onEnd();
    }

    function skip() {
      Sound.stopNarration(); // 스킵 시 진행 중 내레이션 정지
      Sound.stopLoop("touchHint"); // 터치 강조음 정지
      // 스킵 시 배경을 스토리 마지막 컷 이미지로 교체(목표 팝업 뒤에 마지막 장면이 보이도록)
      const last = cuts[cuts.length - 1];
      if (last) crossTo(last.img);
      if (typeof cfg.onSkip === "function") cfg.onSkip();
      else end();
    }

    function bind() {
      // 진행: 핫스팟(해당 오브젝트) 또는 [다음] 버튼만. (아무 곳이나 클릭 금지)
      if ($hot.length) $hot.on("click", next);
      if (cfg.nextBtn) $(cfg.nextBtn).on("click", next);
      if (cfg.skipBtn) $(cfg.skipBtn).on("click", skip);
      $(global).on("resize", fitSubtitle); // 창 크기 변하면 자막 한 줄 재맞춤
    }

    function start() {
      bind();
      show(0);
      // 웹폰트(Pretendard) 로드 후 글자폭이 바뀔 수 있어 한 번 더 한 줄 맞춤
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(fitSubtitle).catch(() => {});
      }
    }

    return { start, next, end, current: () => idx };
  }

  /* ---------------------------------------------------------------------
     6. 설정 팝업 공통 바인딩 (게임 화면 공용)
     opts = { popup, toggleBgm, toggleSfx, closeBtn, onPause, onResume }
     - 토글 버튼은 <button data-on>... 이미지 2장(on/off)을 교체.
     --------------------------------------------------------------------- */
  function bindSettings(opts) {
    const o = opts || {};
    function paint($btn, on) {
      $btn.attr("data-on", on ? "1" : "0");
      const onImg = $btn.data("img-on");
      const offImg = $btn.data("img-off");
      if (onImg && offImg)
        $btn.find("img").attr("src", on ? onImg : offImg);
    }
    if (o.toggleBgm) {
      const $b = $(o.toggleBgm);
      paint($b, Sound.isBgmOn());
      $b.on("click", function () {
        const on = !(($(this).attr("data-on") || "1") === "1");
        paint($(this), on);
        Sound.setBgm(on);
      });
    }
    if (o.toggleSfx) {
      const $b = $(o.toggleSfx);
      paint($b, Sound.isSfxOn());
      $b.on("click", function () {
        const on = !(($(this).attr("data-on") || "1") === "1");
        paint($(this), on);
        Sound.setSfx(on);
      });
    }
    if (o.openBtn)
      $(o.openBtn).on("click", function () {
        openPopup(o.popup);
        if (typeof o.onPause === "function") o.onPause();
      });
    if (o.closeBtn)
      $(o.closeBtn).on("click", function () {
        closePopup(o.popup);
        if (typeof o.onResume === "function") o.onResume();
      });
  }

  /* ---------------------------------------------------------------------
     7. 노출
     --------------------------------------------------------------------- */
  global.AR = {
    preload,
    prefetch,
    prefetchFlow,
    Sound,
    openPopup,
    closePopup,
    go,
    CutRunner,
    bindSettings,
  };

  /* ---------------------------------------------------------------------
     8. 페이지 공통 초기화(DOM ready)
     --------------------------------------------------------------------- */
  $(function () {
    // 모바일 세로 → 가로 안내
    if (!$(".mobile-pop").length) {
      $(".container").append(
        "<div class='mobile-pop'><p>모바일 가로모드로 변경해 주세요.</p></div>"
      );
    }

    // 이미지 접근성 속성
    document.querySelectorAll("img").forEach((img) => {
      if (!img.hasAttribute("alt")) img.setAttribute("alt", "");
      img.setAttribute("aria-hidden", "true");
    });

    // role="button" + data-hover-image hover 교체
    $('[role="button"][data-hover-image]')
      .on("mouseenter", function () {
        const $t = $(this);
        $t.data("orig-src", $t.attr("src"));
        $t.attr("src", $t.attr("data-hover-image"));
      })
      .on("mouseleave", function () {
        const $t = $(this);
        const o = $t.data("orig-src");
        if (o) $t.attr("src", o);
      });

    // 공통 클릭 효과음(등록된 경우에만). 섹션에서 AR.clickSfx 지정 가능.
    $(document).on("click", '[role="button"], button, .btn, .btn-effect', function () {
      if (global.AR && global.AR.clickSfx) Sound.sfx(global.AR.clickSfx);
    });

    // 버튼 호버 효과음 — 마우스 호버 시 스케일이 커지는 버튼들(hover 가능한 기기에서만).
    if (!global.matchMedia || global.matchMedia("(hover: hover)").matches) {
      $(document).on(
        "mouseenter",
        'button, [role="button"], .btn-effect, .btn-skip, .btn-next',
        function () {
          Sound.sfx("audio/effects/button.mp3");
        }
      );
    }

    // ===== 메인 BGM(main_music) — 타이틀부터 전체 웹페이지 연속 재생 =====
    // 자동재생 정책상 첫 사용자 제스처 전엔 막힐 수 있어, 로드 시 시도 + 첫 입력에 재개.
    // 페이지 이동 시 재생 위치를 sessionStorage 에 저장해 이어듣는다.
    (function bootstrapBgm() {
      const SRC = "audio/bgm/main_music.mp3";
      const KEY_T = "bohun_bgm_t";
      let at = 0;
      try {
        at = parseFloat(sessionStorage.getItem(KEY_T) || "0") || 0;
      } catch (e) {}
      Sound.playBgm(SRC, { loop: true, volume: 0.2, startAt: at });
      // 첫 사용자 입력에 재개(자동재생 차단 대비). 위치는 그대로 유지(되감기 X).
      const kick = () => {
        Sound.resumeBgm();
        ["click", "touchstart", "keydown"].forEach((ev) =>
          document.removeEventListener(ev, kick)
        );
      };
      ["click", "touchstart", "keydown"].forEach((ev) =>
        document.addEventListener(ev, kick)
      );
      // 페이지 이탈 시: 현재 위치 저장 → 다음 페이지에서 이어듣기. 이전 오디오는 즉시 pause.
      let left = false;
      const onLeave = () => {
        if (left) return;
        left = true;
        try {
          sessionStorage.setItem(KEY_T, String(Sound.bgmTime()));
        } catch (e) {}
        Sound.pauseBgm();
      };
      global.addEventListener("pagehide", onLeave);
      global.addEventListener("beforeunload", onLeave); // pagehide 미지원 환경 대비
    })();

    // 디버그 토글: Ctrl + ;  → localStorage.db "1" 설정/삭제 토글 후 새로고침
    $(document).on("keydown", function (e) {
      if (e.ctrlKey && (e.key === ";" || e.code === "Semicolon")) {
        e.preventDefault();
        try {
          if (localStorage.getItem("db") === "1") {
            localStorage.removeItem("db");
            console.log("[debug] db OFF");
          } else {
            localStorage.setItem("db", "1");
            console.log("[debug] db ON");
          }
        } catch (err) {}
        location.reload();
      }
    });

    // 프로젝트 전역 이미지 프리페치 — 현재 화면을 본 뒤(idle) 다음 화면들을 미리 받아둠.
    prefetchFlow();
  });
})(window);

/* =========================================================================
   모바일(태블릿) 대응 — 2026-11-30 추가
   0) 실제 보이는 화면 크기를 재서 CSS 변수(--app-w/--app-h/--stage-w/--stage-h)로 전달, 16:9 근접 화면 판정(fit-cover)
   0-b) 조이스틱(#joystick)은 체험 화면 틀이 아니라 브라우저의 '보이는 영역' 기준 왼쪽 아래에 고정
   1) 터치 기기 판별 → <html> 에 has-touch / no-touch 클래스 (조이스틱 노출 기준)
   2) 마우스 우클릭·길게 누르기 메뉴 차단(입력칸 제외), 이미지 드래그 차단
   3) 화면 끌기(스크롤 제스처) 차단 — iOS 브라우저가 주소창을 접으려다 높이가 바뀌는 것 방지
   4) 탭을 숨기거나 다른 앱으로 전환하면 모든 소리 일시정지 → 돌아오면 이어서 재생
   ========================================================================= */
(function (global) {
  "use strict";
  var doc = document;
  var root = doc.documentElement;

  // 0) 화면 크기
  var cover = false;
  function measure() {
    var w = global.innerWidth || root.clientWidth;
    var h = global.innerHeight || root.clientHeight;
    if (!w || !h) return;
    root.style.setProperty("--app-w", w + "px");
    root.style.setProperty("--app-h", h + "px");
    // 16:9 근접 판정 — 경계에서 깜빡이지 않도록 여유(±0.02)를 둠
    var a = w / h;
    var lo = 1.65, hi = 1.9, m = 0.02;
    cover = cover ? a >= lo - m && a <= hi + m : a >= lo && a <= hi;
    root.classList.toggle("fit-cover", cover);
    // 체험 화면(16:9 틀)의 실제 크기 — 브라우저 기준으로 배치하는 요소(조이스틱)의 크기 단위
    var sw = cover ? Math.max(w, h * 16 / 9) : Math.min(w, h * 16 / 9);
    root.style.setProperty("--stage-w", sw + "px");
    root.style.setProperty("--stage-h", (sw * 9) / 16 + "px");
    // 실제로 '보이는' 영역(visualViewport) — 조이스틱 위치 기준.
    // iPad 크롬은 화면 고정 요소의 바닥(bottom) 기준을 보이는 화면보다 아래로 잡기 때문에
    // bottom 으로 배치하면 조이스틱이 화면 밖으로 밀린다 → 보이는 영역의 위·높이로 직접 계산.
    var vv = global.visualViewport;
    root.style.setProperty("--vv-top", (vv ? vv.offsetTop : 0) + "px");
    root.style.setProperty("--vv-left", (vv ? vv.offsetLeft : 0) + "px");
    root.style.setProperty("--vv-h", (vv ? vv.height : h) + "px");
  }
  var raf = 0;
  function remeasure() {
    if (raf) return;
    raf = (global.requestAnimationFrame || setTimeout)(function () {
      raf = 0;
      measure();
    });
  }
  measure();
  global.addEventListener("resize", remeasure);
  global.addEventListener("orientationchange", function () {
    setTimeout(measure, 250);
  });
  global.addEventListener("pageshow", measure);
  if (global.visualViewport) {
    global.visualViewport.addEventListener("resize", remeasure);
    global.visualViewport.addEventListener("scroll", remeasure);
  }
  doc.addEventListener("DOMContentLoaded", measure);

  // 1) 터치 기기 판별
  var hasTouch =
    "ontouchstart" in global ||
    (navigator.maxTouchPoints || 0) > 0 ||
    (global.matchMedia && global.matchMedia("(any-pointer: coarse)").matches);
  root.classList.add(hasTouch ? "has-touch" : "no-touch");
  global.AR_HAS_TOUCH = !!hasTouch;

  // 0-b) 조이스틱: 브라우저 화면 기준 배치(터치 기기만)
  //  - 원래 CSS 의 위치·크기 비율(틀 기준 left/bottom/width %)을 읽어 그대로 쓰되,
  //    기준점을 틀이 아니라 브라우저 왼쪽 아래로 바꾼다 → 휴대폰은 좌측 검은 여백, 태블릿은 거의 그대로.
  //  - 틀 밖(body)으로 옮기므로 팝업(딤드)·시작 안내·세로모드 안내가 떠 있으면 숨긴다.
  function mountJoystick() {
    var joy = doc.getElementById("joystick");
    var stage = doc.querySelector(".wrap > .container");
    if (!joy || !stage || !hasTouch || joy.classList.contains("joy-fixed")) return;
    var c = stage.getBoundingClientRect();
    var r = joy.getBoundingClientRect();
    var lx = 0.06, by = 0.08, jw = 0.15;
    if (c.width > 0 && r.width > 0) {
      lx = (r.left - c.left) / c.width;
      by = (c.bottom - r.bottom) / c.height;
      jw = r.width / c.width;
    }
    joy.style.setProperty("--joy-left", lx);
    joy.style.setProperty("--joy-bottom", by);
    joy.style.setProperty("--joy-w", jw);
    doc.body.appendChild(joy);
    joy.classList.add("joy-fixed");
    var sync = function () {
      var blocked = false;
      var list = stage.querySelectorAll(".dimmed.flex, .game-start:not(.display-none)");
      for (var i = 0; i < list.length; i++) {
        if (global.getComputedStyle(list[i]).display !== "none") { blocked = true; break; }
      }
      joy.classList.toggle("joy-hidden", blocked);
    };
    sync();
    if (global.MutationObserver) {
      new MutationObserver(sync).observe(stage, { subtree: true, attributes: true, attributeFilter: ["class", "style"] });
    }
  }
  doc.addEventListener("DOMContentLoaded", function () {
    (global.requestAnimationFrame || setTimeout)(mountJoystick);
  });

  // 2) 우클릭 / 길게 누르기 메뉴 / 드래그 차단
  function isEditable(t) {
    return t && t.closest && t.closest("input, textarea, [contenteditable='true']");
  }
  doc.addEventListener("contextmenu", function (e) {
    if (!isEditable(e.target)) e.preventDefault();
  });
  doc.addEventListener("dragstart", function (e) {
    if (!isEditable(e.target)) e.preventDefault();
  });

  // 3) 화면 끌기 차단 (게임 조작은 각 요소의 이벤트로 그대로 동작)
  doc.addEventListener(
    "touchmove",
    function (e) {
      if (!isEditable(e.target) && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );

  // 4) 탭 비활성화 시 소리 정지
  var media = new Set(); // 재생된 적 있는 오디오/비디오
  var resumeList = [];
  var P = global.HTMLMediaElement && global.HTMLMediaElement.prototype;
  var origPlay = P && P.play;
  if (origPlay) {
    P.play = function () {
      media.add(this);
      if (doc.hidden) {
        // 숨겨진 상태에서 새로 재생하려는 소리는 막고, 돌아왔을 때 재생
        if (resumeList.indexOf(this) < 0) resumeList.push(this);
        return Promise.resolve();
      }
      return origPlay.apply(this, arguments);
    };
  }
  function onVisibility() {
    if (!origPlay) return;
    if (doc.hidden) {
      media.forEach(function (m) {
        try {
          if (!m.paused && !m.ended) {
            if (resumeList.indexOf(m) < 0) resumeList.push(m);
            m.pause();
          }
        } catch (e) {}
      });
    } else {
      var list = resumeList;
      resumeList = [];
      list.forEach(function (m) {
        try {
          if (m.paused && !m.ended) {
            var p = origPlay.call(m);
            if (p && p.catch) p.catch(function () {});
          }
        } catch (e) {}
      });
      measure();
    }
  }
  doc.addEventListener("visibilitychange", onVisibility);
  // 페이지를 떠날 때는 다시 재생하지 않음
  global.addEventListener("pagehide", function () {
    resumeList = [];
  });
})(window);
