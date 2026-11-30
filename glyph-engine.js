/* Glyph Portrait engine: draws a photo as thousands of tiny code characters that scatter away from the pointer.
   GlyphStudio.start({ interactive: 'page' | 'full' }) wires up the studio markup on the page (ids start with "gs")
   and returns { useImage, loadSrc, getSettings, setSettings }.
   'page' = a preview inside a normal scrolling page (the wheel only zooms with Ctrl, touch can still scroll).
   'full' = the recipient's full view (the wheel zooms, touch drags and pinches the portrait). */
(function () {
  'use strict';
  var RAMP = " .'`^,:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
  var POOL = '01{}[]()<>/\;:=+-*&|!?#$%@~^_abcdefxyz';
  var CODE = [
    'function build(){const cols=Math.floor(w/cw);const rows=Math.floor(h/ch);',
    'for(let i=0;i<cells.length;i++){const d=Math.hypot(x-mx,y-my);if(d<R){',
    'vx+=(x-mx)/d*force;vy+=(y-my)/d*force;}vx*=0.82;vy*=0.82;x+=vx;y+=vy;}',
    'const [r,g,b]=ctx.getImageData(i,j,1,1).data;fill=`rgb(${r},${g},${b})`;',
    'requestAnimationFrame(tick);export default{render,update,dispose};=>{}',
    'if(!ready)return;await Promise.all(layers.map(l=>l.load()));return[...set];'
  ].join('').replace(/\s+/g, '');

  function sample() {
    var c = document.createElement('canvas'); c.width = 600; c.height = 760;
    var g = c.getContext('2d'), gr;
    gr = g.createLinearGradient(0, 0, 600, 760);
    gr.addColorStop(0, '#f6b26b'); gr.addColorStop(0.55, '#c2477a'); gr.addColorStop(1, '#2a1a5e');
    g.fillStyle = gr; g.fillRect(0, 0, 600, 760);
    g.fillStyle = 'rgba(255,230,180,.35)'; g.beginPath(); g.arc(470, 150, 90, 0, 7); g.fill();
    g.fillStyle = '#1f3b4d'; g.beginPath(); g.ellipse(300, 790, 300, 190, 0, 0, 7); g.fill();
    g.fillStyle = '#c98b6a'; g.fillRect(255, 480, 90, 140);
    g.fillStyle = '#2a1712'; g.beginPath(); g.ellipse(300, 330, 205, 250, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(110, 330); g.quadraticCurveTo(90, 620, 150, 720); g.lineTo(230, 600); g.lineTo(200, 330); g.fill();
    g.beginPath(); g.moveTo(490, 330); g.quadraticCurveTo(510, 620, 450, 720); g.lineTo(370, 600); g.lineTo(400, 330); g.fill();
    gr = g.createRadialGradient(270, 320, 30, 300, 360, 200);
    gr.addColorStop(0, '#ffd9b8'); gr.addColorStop(1, '#d99a76');
    g.fillStyle = gr; g.beginPath(); g.ellipse(300, 365, 140, 175, 0, 0, 7); g.fill();
    g.fillStyle = '#2a1712'; g.beginPath(); g.moveTo(160, 330); g.quadraticCurveTo(300, 130, 440, 330); g.quadraticCurveTo(330, 230, 160, 330); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(250, 355, 24, 12, 0, 0, 7); g.ellipse(350, 355, 24, 12, 0, 0, 7); g.fill();
    g.fillStyle = '#1b0e0a'; g.beginPath(); g.arc(252, 355, 10, 0, 7); g.arc(352, 355, 10, 0, 7); g.fill();
    g.strokeStyle = '#2a1712'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(220, 322); g.quadraticCurveTo(250, 305, 282, 322); g.moveTo(318, 322); g.quadraticCurveTo(350, 305, 380, 322); g.stroke();
    g.strokeStyle = '#b87858'; g.lineWidth = 5; g.beginPath(); g.moveTo(300, 370); g.quadraticCurveTo(312, 420, 292, 430); g.stroke();
    g.fillStyle = '#9c1f3a'; g.beginPath(); g.ellipse(300, 480, 38, 14, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(230,90,110,.3)'; g.beginPath(); g.arc(215, 425, 30, 0, 7); g.arc(385, 425, 30, 0, 7); g.fill();
    return c;
  }

  function start(opts) {
    opts = opts || {};
    var pageMode = opts.interactive !== 'full';
    var $ = function (id) { return document.getElementById(id); };
    var stage = $('gsStage'), cv = $('gsCanvas'), ctx = cv.getContext('2d');
    /* ---------- light / dark: 'auto' follows the device, the button cycles auto > light > dark (a per-viewer choice) ---------- */
    var root = stage.closest('.gs') || stage, mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null, themePref = 'auto', LT = false;
    try { var tp = localStorage.getItem('pawnote-gs-theme'); if (tp === 'light' || tp === 'dark') themePref = tp; } catch (e0) {}
    function applyTheme(rebuild) {
      var lt = themePref === 'light' || (themePref === 'auto' && !!(mq && mq.matches)), changed = lt !== LT;
      LT = lt; root.classList.toggle('gs-lt', lt); document.body.classList.toggle('gs-lt', lt);
      var tb = $('gsTheme'); if (tb) tb.textContent = 'Theme: ' + (themePref === 'auto' ? 'Auto (' + (lt ? 'light' : 'dark') + ')' : themePref === 'light' ? 'Light' : 'Dark');
      if (rebuild && changed && img) build(false);
    }
    stage.className = 'gs-stage ' + (pageMode ? 'gs-page' : 'gs-full');
    var off = document.createElement('canvas'), octx = off.getContext('2d', { willReadFrequently: true });
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    var S = { cell: 8, radius: 120, force: 1, mode: 'code', color: 'original', contrast: 1.2, invert: false };
    var W = 0, H = 0, dpr = 1, img = null, cs = 8, N = 0, cols = 0, rows = 0, visible = true;
    var hx, hy, x, y, vx, vy, dl;
    var fills = [], glyphs = [], cur = [];
    var t0 = performance.now();
    var mouse = { x: -1e4, y: -1e4, speed: 0, on: false };
    var burst = null, view = { z: 1, px: 0, py: 0 };
    var pointers = new Map(), panning = false, pinch = null;

    function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) * 1.4; }
    function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

    function layout() {
      var r = stage.getBoundingClientRect();
      W = Math.max(200, r.width); H = Math.max(200, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function build(scatter) {
      if (!img) return;
      var iw = img.width, ih = img.height;
      var sc = Math.min(W * 0.94 / iw, H * 0.94 / ih), bw = iw * sc, bh = ih * sc;
      var size = S.cell, cw, ch, c, r;
      for (;;) {
        cw = size * 0.6; ch = size;
        c = Math.max(8, Math.floor(bw / cw)); r = Math.max(8, Math.floor(bh / ch));
        if (c * r <= 22000) break;
        size += 0.5;
      }
      cs = size;
      var ox = (W - c * cw) / 2, oy = (H - r * ch) / 2;
      off.width = c; off.height = r;
      octx.fillStyle = LT ? '#fff' : '#000'; octx.fillRect(0, 0, c, r);
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(img, 0, 0, c, r);
      var data = octx.getImageData(0, 0, c, r).data;
      var n = c * r, same = !scatter && n === N && c === cols;
      if (!same) {
        N = n; cols = c; rows = r;
        hx = new Float32Array(n); hy = new Float32Array(n); x = new Float32Array(n); y = new Float32Array(n);
        vx = new Float32Array(n); vy = new Float32Array(n); dl = new Float32Array(n);
        fills = new Array(n); glyphs = new Array(n); cur = new Array(n);
      }
      var cx = W / 2, cy = H / 2, maxd = Math.hypot(W, H) / 2 * 0.6;
      var f = S.contrast, floorV = S.mode === 'ramp' ? 0 : 30;
      for (var j = 0; j < r; j++) {
        for (var i = 0; i < c; i++) {
          var k = j * c + i, p = k * 4;
          var R = data[p], G = data[p + 1], B = data[p + 2];
          if (S.invert) { R = 255 - R; G = 255 - G; B = 255 - B; }
          R = clamp((R - 128) * f + 128); G = clamp((G - 128) * f + 128); B = clamp((B - 128) * f + 128);
          var gm = LT ? 1.2 : 0.68; R = 255 * Math.pow(R / 255, gm); G = 255 * Math.pow(G / 255, gm); B = 255 * Math.pow(B / 255, gm);
          var l = (0.299 * R + 0.587 * G + 0.114 * B) / 255, rr = R, gg = G, bb = B;
          if (LT) {   /* ink on paper: dark parts of the photo become strong glyphs, bright parts fade out */
            var m = 1 - l;
            if (S.color === 'matrix') { rr = 255 - 255 * m; gg = 255 - 135 * m; bb = 255 - 205 * m; }
            else if (S.color === 'amber') { rr = 255 - 65 * m; gg = 255 - 145 * m; bb = 255 - 255 * m; }
            else if (S.color === 'mono') { rr = gg = bb = 255 * l; }
            rr = rr * 0.9; gg = gg * 0.9; bb = bb * 0.9;
          } else {
          if (S.color === 'matrix') { rr = 20 * l; gg = 255 * l; bb = 95 * l; }
          else if (S.color === 'amber') { rr = 255 * l; gg = 176 * l; bb = 52 * l; }
          else if (S.color === 'mono') { rr = gg = bb = 255 * l; }
          rr = floorV + rr * (1 - floorV / 255); gg = floorV * 0.9 + gg * (1 - floorV / 255); bb = floorV * 1.1 + bb * (1 - floorV / 255);
          }
          fills[k] = 'rgb(' + (rr | 0) + ',' + (gg | 0) + ',' + (bb | 0) + ')';
          var g;
          if (S.mode === 'code') g = CODE.charAt(k % CODE.length);
          else if (S.mode === 'bin') g = ((i * 7 + j * 13 + (i ^ j)) & 1) ? '1' : '0';
          else { var dn = LT ? 1 - l : l; g = dn < 0.05 ? ' ' : RAMP.charAt(Math.min(RAMP.length - 1, Math.floor(dn * (RAMP.length - 1)))); }
          glyphs[k] = g; cur[k] = g;
          hx[k] = ox + (i + 0.5) * cw; hy[k] = oy + (j + 0.5) * ch;
          if (!same) {
            if (reduce) { x[k] = hx[k]; y[k] = hy[k]; dl[k] = 0; }
            else { x[k] = cx + gauss() * 38; y[k] = cy + gauss() * 38; dl[k] = Math.min(1, Math.hypot(hx[k] - cx, hy[k] - cy) / maxd) * 1.1 + Math.random() * 0.4; }
          }
        }
      }
      if (!same) t0 = performance.now();
      $('gsStat').textContent = c + ' × ' + r + ' grid · ' + n.toLocaleString() + ' glyphs';
    }

    var hot = [];
    function frame(now) {
      requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      var age = (now - t0) / 1000, z = view.z;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 * (1 - z) + view.px), dpr * (H / 2 * (1 - z) + view.py));
      if (!N) return;
      ctx.font = '700 ' + cs + 'px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      mouse.speed *= 0.9;
      var R = S.radius / z, R2 = R * R, F = S.force / Math.sqrt(z), sp = Math.min(mouse.speed, 40);
      var mx = (mouse.x - W / 2 - view.px) / z + W / 2, my = (mouse.y - H / 2 - view.py) / z + H / 2, on = mouse.on;
      var b = burst; burst = null;
      if (b) b = { x: (b.x - W / 2 - view.px) / z + W / 2, y: (b.y - H / 2 - view.py) / z + H / 2 };
      var minX = (-20 - W / 2 - view.px) / z + W / 2, maxX = (W + 20 - W / 2 - view.px) / z + W / 2;
      var minY = (-20 - H / 2 - view.py) / z + H / 2, maxY = (H + 20 - H / 2 - view.py) / z + H / 2;
      hot.length = 0;
      for (var k = 0; k < N; k++) {
        if (age < dl[k]) {
          x[k] += (Math.random() - 0.5) * 1.6; y[k] += (Math.random() - 0.5) * 1.6;
          if (Math.random() < 0.2) cur[k] = POOL.charAt((Math.random() * POOL.length) | 0);
        } else {
          var tx = hx[k], ty = hy[k] + Math.sin(age * 1.4 + hx[k] * 0.015) * 0.35;
          vx[k] = (vx[k] + (tx - x[k]) * 0.07) * 0.8; vy[k] = (vy[k] + (ty - y[k]) * 0.07) * 0.8;
          if (b) {
            var bx = x[k] - b.x, by = y[k] - b.y, bd2 = bx * bx + by * by, BR = R * 2.2;
            if (bd2 < BR * BR && bd2 > 0.01) { var bd = Math.sqrt(bd2), bp = (1 - bd / BR) * 20 * F; vx[k] += bx / bd * bp; vy[k] += by / bd * bp; }
          }
          if (on) {
            var dx = x[k] - mx, dy = y[k] - my, d2 = dx * dx + dy * dy;
            if (d2 < R2 && d2 > 0.01) {
              var d = Math.sqrt(d2), fa = 1 - d / R, pw = fa * fa * F * (1.1 + sp * 0.12);
              vx[k] += (dx / d) * pw * 1.7 - (dy / d) * pw * 0.5; vy[k] += (dy / d) * pw * 1.7 + (dx / d) * pw * 0.5;
              if (d < R * 0.55) { if (Math.random() < 0.25) cur[k] = POOL.charAt((Math.random() * POOL.length) | 0); if (d < R * 0.3) hot.push(k); }
              x[k] += vx[k]; y[k] += vy[k];
              ctx.fillStyle = fills[k]; ctx.fillText(cur[k], x[k], y[k]);
              continue;
            }
          }
          if (cur[k] !== glyphs[k] && Math.random() < 0.08) cur[k] = glyphs[k];
          x[k] += vx[k]; y[k] += vy[k];
        }
        var gch = cur[k];
        if (gch === ' ' || x[k] < minX || x[k] > maxX || y[k] < minY || y[k] > maxY) continue;
        ctx.fillStyle = fills[k]; ctx.fillText(gch, x[k], y[k]);
      }
      if (hot.length) { ctx.fillStyle = LT ? '#000000' : '#ffffff'; for (var h = 0; h < hot.length; h++) { var q = hot[h]; ctx.fillText(cur[q], x[q], y[q]); } }
      if (on) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = LT ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mouse.x, mouse.y, S.radius, 0, Math.PI * 2); ctx.stroke();
      }
    }

    /* ---------- pointer, wheel, pinch ---------- */
    function local(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function setPointer(e) {
      var p = local(e);
      if (mouse.on) mouse.speed = Math.max(mouse.speed, Math.hypot(p.x - mouse.x, p.y - mouse.y));
      mouse.x = p.x; mouse.y = p.y; mouse.on = true;
    }
    function clampPan() {
      var mxp = (view.z - 1) * W / 2, myp = (view.z - 1) * H / 2;
      view.px = Math.max(-mxp, Math.min(mxp, view.px)); view.py = Math.max(-myp, Math.min(myp, view.py));
    }
    function syncZoom() { $('gsZoom').value = view.z; $('gsZoomV').textContent = view.z.toFixed(1) + '×'; }
    function setZoom(nz, sx, sy) {
      nz = Math.max(1, Math.min(8, nz));
      var z = view.z, wx = (sx - W / 2 - view.px) / z + W / 2, wy = (sy - H / 2 - view.py) / z + H / 2;
      view.z = nz; view.px = sx - W / 2 - (wx - W / 2) * nz; view.py = sy - H / 2 - (wy - H / 2) * nz;
      if (nz === 1) { view.px = 0; view.py = 0; }
      clampPan(); syncZoom();
    }
    stage.addEventListener('wheel', function (e) {
      if (pageMode && !(e.ctrlKey || e.metaKey)) return;       // in the preview, the wheel keeps scrolling the page
      e.preventDefault(); var p = local(e); setZoom(view.z * Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    }, { passive: false });
    stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    stage.addEventListener('pointermove', function (e) {
      var p = local(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pointers.size >= 2) {
        var ps = Array.from(pointers.values()), a = ps[0], b2 = ps[1];
        var d = Math.hypot(a.x - b2.x, a.y - b2.y), cx = (a.x + b2.x) / 2, cy = (a.y + b2.y) / 2;
        if (pinch && pinch.d > 0) { setZoom(view.z * d / pinch.d, cx, cy); view.px += cx - pinch.cx; view.py += cy - pinch.cy; clampPan(); }
        pinch = { d: d, cx: cx, cy: cy }; mouse.on = false; return;
      }
      if (panning) { view.px += p.x - mouse.x; view.py += p.y - mouse.y; mouse.x = p.x; mouse.y = p.y; clampPan(); return; }
      setPointer(e);
    });
    stage.addEventListener('pointerdown', function (e) {
      var p = local(e); pointers.set(e.pointerId, p);
      if (pointers.size >= 2) { pinch = null; panning = false; mouse.on = false; return; }
      if (e.button === 1 || e.button === 2 || e.shiftKey) { panning = true; mouse.x = p.x; mouse.y = p.y; mouse.on = true; e.preventDefault(); return; }
      setPointer(e); burst = { x: mouse.x, y: mouse.y };
    });
    stage.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') mouse.on = false; });
    function endPointer(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; panning = false; if (e.pointerType === 'touch') mouse.on = false; }
    stage.addEventListener('pointerup', endPointer); stage.addEventListener('pointercancel', endPointer);

    /* ---------- controls ---------- */
    var CONTROLS = [
      ['gsCell', 'cell', function (v) { return v + 'px'; }, true, true],
      ['gsContrast', 'contrast', function (v) { return v.toFixed(2); }, false, true],
      ['gsMode', 'mode', null, false, true],
      ['gsColor', 'color', null, false, true],
      ['gsInvert', 'invert', null, false, true],
      ['gsRadius', 'radius', function (v) { return v + 'px'; }, false, false],
      ['gsForce', 'force', function (v) { return v.toFixed(1); }, false, false]
    ];
    var debounce;
    function show(id, key, fmt) { var out = $(id + 'V'); if (out) out.textContent = fmt ? fmt(S[key]) : S[key]; }
    CONTROLS.forEach(function (c) {
      var el = $(c[0]);
      el.addEventListener('input', function () {
        S[c[1]] = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? parseFloat(el.value) : el.value);
        show(c[0], c[1], c[2]);
        if (c[4]) { clearTimeout(debounce); debounce = setTimeout(function () { build(c[3]); }, c[3] ? 120 : 0); }
      });
      show(c[0], c[1], c[2]);
    });
    if ($('gsTheme')) $('gsTheme').addEventListener('click', function () {
      themePref = themePref === 'auto' ? 'light' : themePref === 'light' ? 'dark' : 'auto';
      try { if (themePref === 'auto') localStorage.removeItem('pawnote-gs-theme'); else localStorage.setItem('pawnote-gs-theme', themePref); } catch (e1) {}
      applyTheme(true);
    });
    if (mq) { var onMq = function () { if (themePref === 'auto') applyTheme(true); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
    applyTheme(false);
    $('gsAgain').addEventListener('click', function () { build(true); });
    $('gsZoom').addEventListener('input', function (e) { setZoom(parseFloat(e.target.value), W / 2, H / 2); });
    $('gsReset').addEventListener('click', function () { setZoom(1, W / 2, H / 2); });

    function getSettings() { return { mode: S.mode, color: S.color, cell: S.cell, contrast: S.contrast, invert: S.invert, radius: S.radius, force: S.force }; }
    function setSettings(o) {
      if (!o || typeof o !== 'object') return;
      var ok = { mode: ['code', 'ramp', 'bin'], color: ['original', 'matrix', 'amber', 'mono'] };
      function num(v, lo, hi, d) { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
      if (ok.mode.indexOf(o.mode) >= 0) S.mode = o.mode;
      if (ok.color.indexOf(o.color) >= 0) S.color = o.color;
      S.cell = num(o.cell, 5, 16, S.cell); S.contrast = num(o.contrast, 0.6, 2, S.contrast);
      S.radius = num(o.radius, 40, 280, S.radius); S.force = num(o.force, 0.3, 3, S.force); S.invert = !!o.invert;
      CONTROLS.forEach(function (c) { var el = $(c[0]); if (el.type === 'checkbox') el.checked = S[c[1]]; else el.value = S[c[1]]; show(c[0], c[1], c[2]); });
      build(true);
    }

    function useImage(source, label) { img = source; $('gsSrc').textContent = label || ''; build(true); }
    function loadSrc(src, label) {
      return new Promise(function (resolve, reject) {
        var im = new Image();
        im.onload = function () { useImage(im, label); resolve(); };
        im.onerror = function () { reject(new Error('decode')); };
        im.src = src;
      });
    }

    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(stage);
    new ResizeObserver(function () { layout(); build(false); }).observe(stage);
    layout();
    if (document.fonts && document.fonts.load) document.fonts.load('12px "JetBrains Mono"');
    requestAnimationFrame(frame);
    return { useImage: useImage, loadSrc: loadSrc, getSettings: getSettings, setSettings: setSettings };
  }
  window.GlyphStudio = { start: start, sample: sample };
})();
