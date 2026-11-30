(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PRODUCT_ID = 'glyph';                          // must match the id in config.js
  var S = window.SITE || {};
  var P = (S.products || []).filter(function (p) { return p.id === PRODUCT_ID; })[0];
  var API = String(S.apiBase || '').replace(/\/+$/, '');
  var MAX_SIDE = 900, MAX_CHARS = 320000;            // the stored photo is shrunk so links open fast and storage stays small

  var mk = /^#k=([A-Za-z0-9]{6,12})$/.exec(location.hash || '');
  window.addEventListener('hashchange', function () { location.reload(); });

  /* ================= recipient: open the link ================= */
  if (mk) {
    document.body.classList.add('viewing');
    document.title = 'A Glyph Portrait for you | ' + (S.name || 'Pawnote');
    var studio = GlyphStudio.start({ interactive: 'full' });
    $('gsSrc').textContent = 'Opening the portrait…';
    var fail = function () {
      $('vTitle').textContent = 'This link could not be opened';
      $('vSub').textContent = 'Check that the whole link was copied, or ask the sender for a new one.';
      $('gsSrc').textContent = '';
      studio.useImage(GlyphStudio.sample(), 'Sample');
    };
    if (!API) { fail(); return; }
    fetch(API + '/api/glyph/' + mk[1]).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      if (!j || !/^data:image\/(jpeg|png|webp);base64,/.test(j.img || '')) throw 0;
      var to = String(j.to || '').trim(), from = String(j.from || '').trim(), note = String(j.note || '').trim();
      $('vTitle').textContent = to ? 'For ' + to : 'A Glyph Portrait for you';
      var sub = [];
      if (from) sub.push('From ' + from);
      if (note) sub.push(note);
      $('vSub').textContent = sub.join(' · ') || 'Move your cursor (or finger) over it.';
      if (j.settings) studio.setSettings(j.settings);
      return studio.loadSrc(j.img, 'Your photo');
    }).catch(fail);
    return;
  }

  /* ================= maker: sample preview + upload + pay ================= */
  if (P) { $('title').textContent = P.name; document.title = P.name + ' | ' + S.name; $('priceSlot').appendChild(PawnotePriceBox(P)); }
  var studio2 = GlyphStudio.start({ interactive: 'page' });
  studio2.useImage(GlyphStudio.sample(), 'Sample photo');

  var photo = null, busy = false;
  function say(t, err) { var m = $('note'); m.textContent = t; m.className = 'msg' + (err ? ' err' : ''); }

  function shrink(img) {
    var s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    var w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s)), out = '';
    for (var tries = 0; tries < 6; tries++) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      out = c.toDataURL('image/jpeg', Math.max(0.5, 0.86 - tries * 0.07));
      if (out.length <= MAX_CHARS) return out;
      w = Math.round(w * 0.82); h = Math.round(h * 0.82);
    }
    return out.length <= MAX_CHARS ? out : '';
  }
  function take(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { say('That file is not a picture. Choose a JPG, PNG or WebP image.', true); return; }
    if (file.size > 25 * 1024 * 1024) { say('That photo is very large. Choose one under 25 MB.', true); return; }
    say('Reading your photo…');
    var fr = new FileReader();
    fr.onerror = function () { say('Could not read that file. Try another photo.', true); };
    fr.onload = function () {
      var im = new Image();
      im.onerror = function () { say('This picture format cannot be opened here. Try a JPG or PNG.', true); };
      im.onload = function () {
        var d = shrink(im);
        if (!d) { say('This photo could not be made small enough. Try another one.', true); return; }
        photo = d; $('thumb').src = d; $('thumb').hidden = false;
        $('dropBig').textContent = file.name ? file.name.slice(0, 50) : 'Your photo';
        $('dropSub').textContent = 'Tap to choose a different photo.';
        var b = $('pay'); b.disabled = false; b.textContent = 'Pay ' + (P ? (S.symbol || '₹') + Number(P.price).toLocaleString('en-IN') : '') + ' and get my link';
        say('');
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  $('photo').addEventListener('change', function (e) { take(e.target.files[0]); e.target.value = ''; });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { take(e.dataTransfer && e.dataTransfer.files[0]); });

  $('pay').addEventListener('click', function () {
    if (!photo || busy) return;
    var to = $('toName').value.trim(), from = $('fromName').value.trim(), note = $('noteText').value.trim(), st = studio2.getSettings();
    var look = { 'code': 'Source code', 'ramp': 'Shading ramp', 'bin': 'Binary' }[st.mode] + ', ' + st.color + ', ' + st.cell + 'px';
    var r = PawnoteCheckout.start({
      product: PRODUCT_ID, kind: 'image', code: 'image', image: photo,
      meta: { to: to, from: from, note: note, settings: st },
      summary: to ? 'Glyph Portrait for ' + to : 'Glyph Portrait',
      details: { 'Photo': 'uploaded (saved with the link)', 'For': to, 'From': from, 'Message': note, 'Opening look': look }
    });
    if (!r.opened) say('Your browser would not keep the photo for checkout. Turn off private browsing, free some space, and try again.', true);
  });
})();
