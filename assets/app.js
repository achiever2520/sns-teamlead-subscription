(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supportsIO = 'IntersectionObserver' in window;

  /* ---------- scroll progress ---------- */
  var bar = document.querySelector('.progress');
  function paintProgress() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    bar.style.width = (p * 100).toFixed(2) + '%';
  }
  var atBottom = false;
  function revealRest() {
    if (atBottom) return;
    atBottom = true;
    document.querySelectorAll('.rv:not(.in)').forEach(function (el, i) {
      el.style.setProperty('--d', Math.min(i, 5) * 0.04 + 's');
      el.classList.add('in');
    });
  }

  function onScroll() {
    paintProgress();
    var doc = document.documentElement;
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) revealRest();
  }

  paintProgress();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- reveal on scroll ---------- */
  function stagger(el) {
    var parent = el.parentElement;
    if (!parent) return;
    var sibs = Array.prototype.filter.call(parent.children, function (c) {
      return c.classList && c.classList.contains('rv');
    });
    var i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', (Math.min(i, 6) * 0.075).toFixed(3) + 's');
  }

  if (!reduced && supportsIO) {
    document.documentElement.classList.add('anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    document.querySelectorAll('.rv').forEach(function (el) {
      stagger(el);
      io.observe(el);
    });

    // hero copy enters as a sequence, not a block
    document.querySelectorAll('[data-hero]').forEach(function (el, i) {
      el.style.setProperty('--d', (0.06 + i * 0.09).toFixed(3) + 's');
      window.requestAnimationFrame(function () { el.classList.add('in'); });
    });

    // anything still hidden in the first screen (slow fonts, etc.) shows up
    window.setTimeout(function () {
      document.querySelectorAll('.rv:not(.in)').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add('in');
      });
      if (window.location.hash) revealRest();
    }, 700);
  }

  /* ---------- count-up ---------- */
  function formatNum(v, dec) {
    var s = v.toFixed(dec);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function runCount(el) {
    if (el.getAttribute('data-counted') === '1') return;
    var target = parseFloat(el.getAttribute('data-count'));
    if (isNaN(target)) return;
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var dur = parseInt(el.getAttribute('data-duration') || '1700', 10);
    var t0 = null;

    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = prefix + formatNum(target * eased, dec) + suffix;
      if (p < 1) window.requestAnimationFrame(frame);
      else { el.textContent = prefix + formatNum(target, dec) + suffix; el.setAttribute('data-counted', '1'); }
    }
    window.requestAnimationFrame(frame);
  }

  var counters = document.querySelectorAll('[data-count]');
  if (!reduced && supportsIO) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { runCount(e.target); cio.unobserve(e.target); }
      });
    }, { threshold: 0.55, rootMargin: '0px 0px -8% 0px' });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tabs]').forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll('.tab'));
    var panels = Array.prototype.slice.call(box.querySelectorAll('.tpanel'));
    if (!tabs.length || !panels.length) return;

    function select(i) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.setAttribute('tabindex', on ? '0' : '-1');
      });
      panels.forEach(function (p, j) { p.classList.toggle('on', i === j); });
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (ev) {
        var k = ev.key;
        if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') return;
        ev.preventDefault();
        var n = i;
        if (k === 'ArrowRight') n = (i + 1) % tabs.length;
        if (k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        if (k === 'Home') n = 0;
        if (k === 'End') n = tabs.length - 1;
        tabs[n].focus();
        select(n);
      });
    });
    select(0);
  });

  /* ---------- track preselect ---------- */
  document.querySelectorAll('[data-track]').forEach(function (a) {
    a.addEventListener('click', function () {
      var sel = document.getElementById('track');
      if (!sel) return;
      var want = a.getAttribute('data-track');
      Array.prototype.forEach.call(sel.options, function (o) {
        if (o.text === want || o.text.indexOf(want.split(' (')[0]) === 0) sel.value = o.value || o.text;
      });
    });
  });

  /* ---------- forms (Formspree) ---------- */
  function fieldsToText(data) {
    var lines = [];
    data.forEach(function (v, k) {
      if (k.charAt(0) === '_' || k === '개인정보 동의') return;
      lines.push(k + ': ' + (v || '-'));
    });
    return lines.join('\n');
  }

  document.querySelectorAll('form[data-formspree]').forEach(function (form) {
    var endpoint = form.getAttribute('data-formspree');
    var btn = form.querySelector('button[type=submit]');
    var err = form.querySelector('.err');
    var out = form.querySelector('.out');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (err) err.textContent = '';

      var required = form.querySelectorAll('[required]');
      for (var i = 0; i < required.length; i++) {
        var el = required[i];
        if (el.type === 'checkbox' ? !el.checked : !String(el.value).trim()) {
          if (err) err.textContent = el.type === 'checkbox'
            ? '개인정보 수집·이용에 동의해 주세요.'
            : (el.labels && el.labels[0] ? el.labels[0].textContent.replace('*', '').trim() : '필수 항목') + '을(를) 적어주세요.';
          el.focus({ preventScroll: false });
          return;
        }
      }

      var fd = new FormData(form);
      var payload = {};
      fd.forEach(function (v, k) { payload[k] = v; });

      var original = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) throw new Error('send failed');
        form.querySelectorAll('.fld').forEach(function (f) { f.style.display = 'none'; });
        form.querySelectorAll('.consent').forEach(function (f) { f.style.display = 'none'; });
        if (out) {
          out.classList.add('show');
          var pre = out.querySelector('[data-preview]');
          if (pre) { pre.hidden = false; pre.textContent = fieldsToText(fd); }
        }
        if (err) err.textContent = '';
      }).catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = original; }
        if (err) err.textContent = '전송이 되지 않았습니다. 잠시 후 다시 시도하시거나, 카카오톡으로 보내주세요.';
        if (out) {
          out.classList.add('show');
          var pre = out.querySelector('[data-preview]');
          if (pre) { pre.hidden = false; pre.textContent = fieldsToText(fd); }
        }
      });
    });
  });

  /* ---------- copy fallback ---------- */
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var box = b.closest('.out');
      var pre = box ? box.querySelector('[data-preview]') : null;
      if (!pre) return;
      navigator.clipboard.writeText(pre.textContent).then(function () {
        var t = b.textContent; b.textContent = '복사됐습니다';
        window.setTimeout(function () { b.textContent = t; }, 2000);
      }).catch(function () {
        b.textContent = '길게 눌러 복사해 주세요';
      });
    });
  });
  /* ---------- hero chart draw-in ---------- */
  var chart = document.getElementById('heroChart');
  if (chart) {
    if (reduced || !supportsIO) {
      chart.classList.add('chart-in');
    } else {
      var hio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { chart.classList.add('chart-in'); hio.unobserve(e.target); }
        });
      }, { threshold: 0.18 });
      hio.observe(chart);
      window.setTimeout(function () { chart.classList.add('chart-in'); }, 1400);
    }
  }

  /* ---------- live proof toast ---------- */
  var toast = document.getElementById('proofToast');
  if (toast) {
    var closeBtn = document.getElementById('proofToastClose');
    var tTitle = toast.querySelector('[data-toast-title]');
    var tSub = toast.querySelector('[data-toast-sub]');
    var items = [
      ['정육 대표님 교육 릴스 · 43만 뷰', '글 하나로 1만 → 43만 · 좋아요 400'],
      ['댄스 프랜차이즈 · 창업 문의 3건', '직원 교육 2개월 차 · 일주일 4.3만 뷰'],
      ['반려동물 용품 · 좋아요 2 → 336', '단 1시간 교육 · 조회수 6만'],
      ['와인 계정 · 7일 조회수 56만', '교육 전 20만 → 같은 계정, 같은 사람'],
      ['강남 한의원 · 저장 1,338', '1:1 컨설팅 후 · 문의로 돌아오는 숫자']
    ];
    var idx = 0;
    var timer = null;
    var closed = false;
    try { closed = window.sessionStorage.getItem('sflipToastClosed') === '1'; } catch (e) {}

    function paint(i) {
      if (!tTitle || !tSub) return;
      tTitle.textContent = items[i][0];
      tSub.textContent = items[i][1];
    }

    function tick() {
      if (closed) return;
      toast.classList.add('is-swapping');
      window.setTimeout(function () {
        idx = (idx + 1) % items.length;
        paint(idx);
        toast.classList.remove('is-swapping');
      }, 240);
    }

    function start() {
      if (closed) return;
      toast.classList.add('show');
      if (!reduced) timer = window.setInterval(tick, 7000);
    }
    function stop() { if (timer) { window.clearInterval(timer); timer = null; } }

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        closed = true;
        stop();
        toast.classList.remove('show');
        try { window.sessionStorage.setItem('sflipToastClosed', '1'); } catch (e) {}
      });
    }
    toast.addEventListener('mouseenter', stop);
    toast.addEventListener('mouseleave', function () {
      if (!closed && !reduced && !timer) timer = window.setInterval(tick, 7000);
    });

    paint(0);
    window.setTimeout(start, 2400);
  }

  /* ---------- demo: 떡상분석 샘플 ---------- */
  var dSamples = [
    {
      f: [
        '인스타 릴스 1건 · 7일 조회 43만 · 좋아요 400 · 댓글에 부위 문의',
        '3초: 지방 결 따라 칼이 들어가는 클로즈업 + “이 부위, 이름 아세요?”',
        '정답을 말하지 않고 부위 이름을 물었습니다. 아는 사람은 맞는지 확인하려고, 모르는 사람은 답을 알려고 끝까지 봅니다.',
        '업종의 “보는 맛”(단면·손질)을 1초에 몰았고, 정답을 아는 사람이 댓글로 검증하며 참여가 붙었습니다. 저장·공유도 함께 올랐습니다.',
        '우리 제품에서 눈으로 확인되는 결을 첫 1초에. 정답을 아는 사람은 댓글로, 모르는 사람은 저장으로 남게 합니다.',
        '“이 마감재, 이름 아세요?” / “시공 전에 이 3가지만 확인하세요”'
      ]
    },
    {
      f: [
        '인스타 릴스 1건 · 7일 조회 56만(교육 전 20만) · 같은 계정, 같은 사람',
        '3초: 라벨을 가린 병 + “이 와인, 얼마짜리 같으세요?”',
        '가격을 감춘 채 추측하게 만들었습니다. 정답을 확인하려는 마음이 시청을 끝까지 끌고 갑니다.',
        '가격을 말하지 않는 동안 시청 지속이 확보됐고, 정답 공개 구간에서 댓글이 몰렸습니다. 대표가 직접 “고르는 기준”을 말해 권위가 붙었습니다.',
        '가격·스펙을 먼저 말하지 않기. 대신 우리가 고르는 기준 3가지를 우리 말로 먼저 보여줍니다.',
        '“이거 얼마짜리 같으세요?” / “가격보다 먼저 봐야 할 3가지”'
      ]
    }
  ];
  var dVals = document.querySelectorAll('#dp-1 .drow .v');
  var dFillBtn = document.getElementById('dFill');
  var dSampBtns = document.querySelectorAll('.dsamp');
  var dStatePill = document.getElementById('dAnalyzeState');

  function paintSample(i) {
    var s = dSamples[i];
    if (!s || !dVals.length) return;
    Array.prototype.forEach.call(dSampBtns, function (b, j) {
      var on = j === i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(dVals, function (el, j) {
      el.classList.remove('idle', 'filled');
      el.textContent = s.f[j] || '—';
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
      el.style.animationDelay = (j * 0.05).toFixed(2) + 's';
      el.classList.add('filled');
    });
    if (dStatePill) {
      dStatePill.textContent = '제출 완료 · 피드백 대기';
      dStatePill.classList.add('done');
    }
  }

  if (dFillBtn) {
    dFillBtn.addEventListener('click', function () {
      var on = Array.prototype.findIndex.call(dSampBtns, function (b) { return b.classList.contains('on'); });
      paintSample(on < 0 ? 0 : on);
    });
  }
  Array.prototype.forEach.call(dSampBtns, function (b, j) {
    b.addEventListener('click', function () { paintSample(j); });
  });

  /* ---------- demo: AI 1차 피드백 시연 ---------- */
  var dAiBtn = document.getElementById('dAi');
  var dIdle = document.getElementById('dFeedIdle');
  var dLoad = document.getElementById('dLoad');
  var dRes = document.getElementById('dRes');
  var dDir = document.getElementById('dDir');
  var dLoadStep = document.getElementById('dLoadStep');
  var dPlanState = document.getElementById('dPlanState');
  var dAiHint = document.getElementById('dAiHint');
  var dTimers = [];
  var dSteps = [
    '후킹 심리 3축 측정 · 초반 3초 대조 · 업종 레퍼런스 대입',
    '대표님 릴스 기준으로 3초 카피 비교 중',
    '디렉터 컨펌 형식으로 정리 중'
  ];

  function dClear() {
    dTimers.forEach(function (t) { window.clearTimeout(t); });
    dTimers = [];
  }

  function dBarIn() {
    Array.prototype.forEach.call(document.querySelectorAll('#dRes .scores i'), function (el) {
      el.style.width = '0%';
      window.requestAnimationFrame(function () {
        el.style.width = (el.getAttribute('data-w') || 0) + '%';
      });
    });
  }

  function dRunAi() {
    if (!dRes) return;
    dClear();
    if (dIdle) dIdle.hidden = true;
    dRes.hidden = true;
    if (dDir) dDir.hidden = true;
    if (dLoad) dLoad.hidden = false;
    if (dAiBtn) {
      dAiBtn.disabled = true;
      dAiBtn.textContent = '진단하는 중…';
    }
    if (dLoadStep) dLoadStep.textContent = dSteps[0];
    if (dPlanState) { dPlanState.textContent = 'AI 진단 중'; dPlanState.classList.remove('done'); }
    if (dAiHint) dAiHint.textContent = '대표님 릴스 기준으로 진단합니다';
    dTimers.push(window.setTimeout(function () { if (dLoadStep) dLoadStep.textContent = dSteps[1]; }, 380));
    dTimers.push(window.setTimeout(function () { if (dLoadStep) dLoadStep.textContent = dSteps[2]; }, 760));
    dTimers.push(window.setTimeout(function () {
      if (dLoad) dLoad.hidden = true;
      dRes.hidden = false;
      dBarIn();
      if (dAiBtn) {
        dAiBtn.disabled = false;
        dAiBtn.textContent = '다시 진단하기';
      }
      if (dPlanState) { dPlanState.textContent = 'AI 1차 완료'; dPlanState.classList.add('done'); }
      if (dAiHint) dAiHint.textContent = '매주 이 기준으로 1차 피드백이 돌아옵니다';
    }, 1050));
    dTimers.push(window.setTimeout(function () {
      if (dDir) dDir.hidden = false;
      if (dPlanState) { dPlanState.textContent = '디렉터 컨펌 완료'; dPlanState.classList.add('done'); }
      if (dAiHint) dAiHint.textContent = '제출 → AI 1차 → 디렉터 컨펌까지 완료';
    }, 1950));
  }

  if (dAiBtn) dAiBtn.addEventListener('click', dRunAi);

  /* ---------- demo: 주간 실행 보드 ---------- */
  var dWeek = document.querySelector('.dweek');
  if (dWeek) {
    var dBoxes = Array.prototype.slice.call(dWeek.querySelectorAll('input[type=checkbox]'));
    var dProgNum = document.getElementById('dProgNum');
    var dProgBar = document.getElementById('dProgBar');
    var dRepNum = document.getElementById('dRepNum');
    var dRepRate = document.getElementById('dRepRate');
    var dRep = {
      plan: document.getElementById('dRepPlan'),
      an: document.getElementById('dRepAn'),
      prod: document.getElementById('dRepProd')
    };

    function dSync() {
      var total = dBoxes.length;
      var done = 0;
      var got = { plan: 0, an: 0, prod: 0 };
      var max = { plan: 0, an: 0, prod: 0 };

      dBoxes.forEach(function (b) {
        var k = b.getAttribute('data-g') || 'an';
        max[k] = (max[k] || 0) + 1;
        if (b.checked) { done += 1; got[k] = (got[k] || 0) + 1; }
      });

      if (dProgNum) dProgNum.innerHTML = done + '<i>/' + total + '</i>';
      if (dProgBar) dProgBar.style.width = (total ? (done / total) * 100 : 0) + '%';
      if (dRepNum) dRepNum.textContent = done + '/' + total;
      if (dRepRate) dRepRate.textContent = (total ? Math.round((done / total) * 100) : 0) + '%';

      Object.keys(dRep).forEach(function (k) {
        var el = dRep[k];
        if (!el) return;
        el.textContent = got[k] + '/' + max[k];
        el.classList.toggle('done', max[k] > 0 && got[k] === max[k]);
      });
    }

    dBoxes.forEach(function (b) { b.addEventListener('change', dSync); });
    dSync();
  }

  /* ---------- demo: 부스터 자료집 아코디언 ---------- */
  document.querySelectorAll('.bgc').forEach(function (card) {
    card.addEventListener('toggle', function () {
      if (!card.open) return;
      document.querySelectorAll('.bgc').forEach(function (other) {
        if (other !== card) other.open = false;
      });
    });
  });

})();
