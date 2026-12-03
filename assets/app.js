(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- reveal on scroll ---------- */
  if (!reduced && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll('.rv').forEach(function (el) {
      var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) {
        return c.classList.contains('rv');
      });
      var i = sibs.indexOf(el);
      if (i > 0) el.style.transitionDelay = Math.min(i, 5) * 0.07 + 's';
      io.observe(el);
    });
    // anything still hidden after load (e.g. above the fold) shows up
    window.setTimeout(function () {
      document.querySelectorAll('.rv:not(.in)').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add('in');
      });
    }, 600);
  }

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
})();
