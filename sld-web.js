/* Menu Simulasi Manuver SLD (permintaan Zuhal, 15 Des 2026).
   Topologi dibaca otomatis dari PDF SLD Sistem Ambon 2026 v4 (garis vektor, simbol, status NC/NO)
   dan disimpan di data/sld/ambon_net.json; latar gambar asli di data/sld/ambon_bg.svg.
   LBS 3 Ways Mardika: input Stain 01 (tutup) dan Pattimura (buka), output ke GH AMPLAZ.
   LBS 3-way Waihaong: semua kaki tutup (arahan Zuhal, dibiarkan dulu).
   Simulasi hanya menelusuri keterhubungan dan arah aliran dari GI, tanpa hitungan beban atau jatuh tegangan.
   Trafo di dalam GH (16 buah, simbol dua lingkaran) dipasok langsung dari CB OG; dibaca sebagai titik beban (D.t).
   Data dimuat hanya saat menu dibuka pertama kali. */
(function(){
  'use strict';
  if (window.__sldWeb) return; window.__sldWeb = true;
  var SISTEM = {nama:'Sistem Ambon 20 kV', sumber:'SLD Sistem Ambon 2026 v4', net:'data/sld/ambon_net.json?v=20261215b', bg:'data/sld/ambon_bg.svg?v=20261215b'};
  var IK = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 4v16M4 8h6m0-3v6m0-3h5m3 0h2M15 8l3-2M4 16h7m3 0h6M11 16l3-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var NS = 'http://www.w3.org/2000/svg';
  var KN = {LBS3:'LBS 3-way (2 input, 1 output)', LEG:'Kaki LBS 3-way', CB:'CB', CPL:'Kopel', LBS:'LBS Motorized', LBSMAN:'LBS Manual', PMCB:'PMCB', REC:'Recloser', CO:'Fuse Cut Out'};
  var DEAD = '#c4c4c0', LOOP = '#e0281b', GI = '#222';
  var trEls = [], arrEls = [];
  var ARR_STEP = 70, ARR_MIN = 18; /* satu panah tiap ±70 satuan gambar; ruas lebih pendek dari 18 tanpa panah */
  var sec, btn, dimuat = false, siap = false;
  var D, adj, st, st0, hist = [], res, hlF = -1, anim = true, orig = false, vb, full, edgeEls = [], flowEls = [], swEls = [], selI = -1, lastFind = '';
  var svg, vp, tipEl;

  function q(s){ return sec.querySelector(s); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function el(t, a, p){ var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function lum(h){ var n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; }
  function pathD(p, t, rev){
    var a = []; for (var i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]);
    if (rev) a.reverse();
    if (t === 0) return 'M' + a[0] + 'L' + a[1];
    var d = 'M' + a[0]; for (i = 1; i + 2 < a.length; i += 3) d += 'C' + a[i] + ' ' + a[i + 1] + ' ' + a[i + 2]; return d;
  }
  function polyOf(p, t){ /* titik-titik ruas dari awal ke akhir (kurva disampel) */
    var a = []; for (var i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]);
    if (t === 0) return [a[0], a[1]];
    var out = [a[0]];
    for (i = 1; i + 2 < a.length; i += 3) { var P0 = out[out.length - 1], P1 = a[i], P2 = a[i + 1], P3 = a[i + 2];
      for (var k = 1; k <= 8; k++) { var u = k / 8, v = 1 - u; out.push([v*v*v*P0[0] + 3*v*v*u*P1[0] + 3*v*u*u*P2[0] + u*u*u*P3[0], v*v*v*P0[1] + 3*v*v*u*P1[1] + 3*v*u*u*P2[1] + u*u*u*P3[1]]); } }
    return out;
  }
  function arrowPos(p, t){ /* posisi dan sudut panah searah awal→akhir ruas */
    var q = polyOf(p, t), L = [0];
    for (var i = 1; i < q.length; i++) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    var tot = L[L.length - 1]; if (tot < ARR_MIN) return [];
    var n = Math.max(1, Math.floor(tot / ARR_STEP)), res = [];
    for (var j = 0; j < n; j++) { var d = tot * (j + .5) / n, s = 1; while (s < L.length - 1 && L[s] < d) s++;
      var A = q[s - 1], B = q[s], f = (d - L[s - 1]) / ((L[s] - L[s - 1]) || 1);
      res.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI]); }
    return res;
  }
  function label(s){ return (s.lb || KN[s.k] || s.k) + (s.bx ? ' · ' + s.bx : ''); }
  function fname(i){ return D.f[i].nm; }
  function uniq(a){ return a.filter(function(x, i){ return a.indexOf(x) === i; }); }
  function pemasok(s){ return uniq(s.n.map(function(n){ return res.lab[n]; }).filter(function(x){ return x >= 0; })).map(fname); }

  function kerangka(){
    sec.innerHTML =
      '<div class="sldw-head"><div><h2>Simulasi manuver SLD ' + esc(SISTEM.nama) + '</h2>' +
      '<p>Klik CB, LBS, PMCB, recloser atau FCO untuk membuka atau menutupnya. Garis berwarna menunjukkan penyulang GI yang memasok, abu-abu berarti padam, dan garis putus yang bergerak serta panah pada garis menunjukkan arah aliran daya dari GI.</p></div></div>' +
      '<div class="sldw-bar"><div class="sldw-stats"></div><div class="sldw-tools">' +
      '<button type="button" data-a="undo" title="Batalkan langkah terakhir">Undo</button>' +
      '<button type="button" data-a="reset" title="Kembali ke kondisi normal sesuai SLD">Reset normal</button>' +
      '<button type="button" data-a="anim" class="on" aria-pressed="true">Animasi</button>' +
      '<button type="button" data-a="arr" class="on" aria-pressed="true" title="Panah arah aliran daya">Panah arah</button>' +
      '<button type="button" data-a="orig" aria-pressed="false" title="Tampilkan warna asli gambar">Warna asli</button></div></div>' +
      '<div class="sldw-main"><div class="sldw-mapw"><svg class="sldw-map" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagram satu garis ' + esc(SISTEM.nama) + '"><g></g></svg>' +
      '<div class="sldw-zoom"><button type="button" data-z="in" aria-label="Perbesar">+</button><button type="button" data-z="out" aria-label="Perkecil">−</button><button type="button" data-z="fit" aria-label="Tampilkan semua" style="font-size:12px">Fit</button></div>' +
      '<div class="sldw-load">Memuat diagram…</div></div>' +
      '<div class="sldw-side">' +
      '<div><input class="sldw-find" list="sldw-names" placeholder="Cari saklar, mis. LBS Hati Kudus" autocomplete="off" aria-label="Cari saklar"><datalist id="sldw-names"></datalist></div>' +
      '<div class="sldw-alerts"></div><div class="sldw-sel"></div>' +
      '<div><h3>Penyulang per GI</h3><ul class="sldw-feeders"></ul><p class="sldw-note">Klik penyulang untuk menyorot daerah yang dipasoknya. Angka = jumlah GH yang dipasok.</p></div>' +
      '<div><h3>Gardu hubung</h3><ul class="sldw-ghs"></ul></div>' +
      '<div><h3>Trafo di gardu hubung</h3><ul class="sldw-trs"></ul><p class="sldw-note">Trafo yang dipasok langsung dari CB outgoing (OG) di dalam GH. Trafo padam bila CB OG-nya dibuka atau GH-nya tidak bertegangan.</p></div>' +
      '<div><div class="sldw-row" style="justify-content:space-between"><h3 style="margin:0">Log manuver</h3><button type="button" data-a="copy" style="min-height:30px;font-size:12.5px">Salin log</button></div><ol class="sldw-log" style="margin-top:8px"></ol></div>' +
      '<p class="sldw-note">Sumber: ' + esc(SISTEM.sumber) + '. Topologi dibaca otomatis dari garis vektor, simbol dan status NC/NO pada gambar. Garis putus-putus dianggap tersambung. Nama saklar diambil dari teks terdekat sehingga sebagian bisa kurang tepat. Simulasi hanya menelusuri keterhubungan dan arah aliran dari GI, tanpa hitungan beban atau jatuh tegangan.</p>' +
      '</div></div>';
    svg = q('.sldw-map'); vp = svg.querySelector('g');
    tipEl = document.createElement('div'); tipEl.className = 'sldw-tip'; document.body.appendChild(tipEl);
    ikat();
  }

  function muat(){
    if (dimuat) return; dimuat = true;
    kerangka();
    fetch(SISTEM.net).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(init).catch(function(e){ var l = q('.sldw-load'); if (l) l.textContent = 'Gagal memuat data SLD: ' + e.message; });
  }

  function init(d){
    D = d; full = {x:0, y:0, w:D.W, h:D.H};
    st0 = D.s.map(function(s){ return s.st; }); st = st0.slice();
    adj = []; for (var i = 0; i < D.nn; i++) adj.push([]);
    D.e.forEach(function(e, k){ adj[e[0]].push([e[1], k]); adj[e[1]].push([e[0], k]); });
    D.gs = new Set(D.g);
    el('image', {href:SISTEM.bg, x:0, y:0, width:D.W, height:D.H}, vp);
    var gl = el('g', {'stroke-linecap':'round', 'stroke-linejoin':'round', fill:'none'}, vp);
    var gh = el('g', {'stroke-linecap':'round', fill:'none'}, vp); /* area sentuh konduktor untuk keterangan */
    var gf = el('g', {}, vp);
    D.e.forEach(function(e, k){
      var p = el('path', {d:pathD(e[3], e[2]), 'stroke-width':e[5] & 4 ? 3.4 : 3.2}, gl);
      if (e[5] & 2) p.setAttribute('stroke-dasharray', '4 3');
      edgeEls.push(p);
      el('path', {'class':'eh', d:p.getAttribute('d'), 'stroke-width':9, 'data-e':k}, gh);
      flowEls.push(el('path', {'class':'fl', 'stroke-width':1.3}, gf));
    });
    var gar = el('g', {'class':'arr'}, vp);
    D.e.forEach(function(e){
      var pos = arrowPos(e[3], e[2]), g = el('g', {}, gar);
      g.style.display = 'none';
      pos.forEach(function(a){ el('path', {d:'M-3.4,-3L3.4,0L-3.4,3Z', transform:'translate(' + a[0].toFixed(1) + ',' + a[1].toFixed(1) + ') rotate(' + a[2].toFixed(1) + ')'}, g); });
      arrEls.push({g:g, pos:pos, rev:null});
    });
    var gs = el('g', {}, vp);
    D.s.forEach(function(s, i){ swEls.push(drawSw(s, i, gs)); });
    D.t = D.t || [];
    var gt = el('g', {}, vp);
    D.t.forEach(function(t, i){
      var r = t.r, cx = (r[0] + r[2]) / 2, w = r[2] - r[0], h = r[3] - r[1], rr = Math.min(w, h) / 2, G = el('g', {'class':'sw tr', 'data-t':i}, gt);
      var dy = h > w ? (h - w) / 2 : 0, dx = w > h ? (w - h) / 2 : 0, cy = (r[1] + r[3]) / 2;
      var o = {c1:el('circle', {cx:cx - dx, cy:cy - dy, r:rr - 0.3, fill:'none', 'stroke-width':2.6}, G), c2:el('circle', {cx:cx + dx, cy:cy + dy, r:rr - 0.3, fill:'none', 'stroke-width':2.6}, G)};
      el('rect', {'class':'hit', x:r[0] - 4, y:r[1] - 4, width:w + 8, height:h + 8}, G);
      trEls.push(o);
    });
    D.hl = el('g', {}, vp);
    q('#sldw-names').innerHTML = D.s.filter(function(s){ return s.par == null; }).map(function(s){ return '<option value="' + esc(label(s)) + '">'; }).join('') + D.t.map(function(t){ return '<option value="' + esc(t.nm) + '">'; }).join('');
    siap = true;
    var l = q('.sldw-load'); if (l) l.remove();
    run(null);
    requestAnimationFrame(fit);
  }

  function drawSw(s, i, g){
    var x0 = s.r[0], y0 = s.r[1], x1 = s.r[2], y1 = s.r[3], w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var G = el('g', {'class':'sw', 'data-i':i}, g), o = {g:G};
    if (s.sh === 'leg') {
      o.body = el('rect', {x:x0, y:y0, width:w, height:h, 'stroke-width':1.3}, G);
      o.hit = el('rect', {'class':'hit', x:x0 - 3, y:y0 - 3, width:w + 6, height:h + 6}, G);
    } else if (s.sh === 'r') {
      o.body = el('rect', {x:x0, y:y0, width:w, height:h, 'stroke-width':1.4}, G);
      if (s.inc) { o.x1 = el('line', {x1:x0, y1:y0, x2:x1, y2:y1, 'stroke-width':1}, G); o.x2 = el('line', {x1:x1, y1:y0, x2:x0, y2:y1, 'stroke-width':1}, G); }
      if (s.k === 'CO') { var vert = h > w; o.wave = el('path', {d:vert ? 'M' + cx + ',' + (y0 + 3) + 'c-3,' + h / 4 + ' 3,' + h / 4 + ' 0,' + h / 2 + 's3,' + h / 4 + ' 0,' + (h / 2 - 6) : 'M' + (x0 + 3) + ',' + cy + 'c' + w / 4 + ',-3 ' + w / 4 + ',3 ' + w / 2 + ',0s' + w / 4 + ',3 ' + (w / 2 - 6) + ',0', fill:'none', 'stroke-width':1.2}, G); }
      o.hit = el('rect', {'class':'hit', x:x0 - 4, y:y0 - 4, width:w + 8, height:h + 8}, G);
    } else {
      var r = w / 2;
      o.body = el('circle', {cx:cx, cy:cy, r:r - 0.6, 'stroke-width':2.4}, G);
      if (s.k === 'LBSMAN') o.tri = el('path', {d:'M' + (cx - r * .55) + ',' + (cy - r * .45) + 'L' + cx + ',' + cy + 'L' + (cx - r * .55) + ',' + (cy + r * .45) + 'ZM' + (cx + r * .55) + ',' + (cy - r * .45) + 'L' + cx + ',' + cy + 'L' + (cx + r * .55) + ',' + (cy + r * .45) + 'Z', 'stroke-width':1}, G);
      else { o.txt = el('text', {x:cx, y:cy + r * .36, 'text-anchor':'middle', 'font-size':r * 1.05, 'font-weight':700, 'font-family':'Arial,sans-serif'}, G); o.txt.textContent = {LBS:'M', LBS3:'M', PMCB:'P', REC:'R'}[s.k] || 'S'; }
      o.hit = el('circle', {'class':'hit', cx:cx, cy:cy, r:r + 4}, G);
    }
    return o;
  }

  /* ---------- simulasi ---------- */
  function simulate(){
    var nn = D.nn, lab = new Int16Array(nn).fill(-1), dist = new Int32Array(nn).fill(-1), sadj = new Map();
    D.s.forEach(function(s, i){ if (st[i] && s.f < 0) s.n.forEach(function(a){ s.n.forEach(function(b){ if (a !== b) { if (!sadj.has(a)) sadj.set(a, []); sadj.get(a).push(b); } }); }); });
    var qq = [];
    D.f.forEach(function(f, fi){ if (st[f.s]) f.o.forEach(function(n){ lab[n] = fi; dist[n] = 0; qq.push(n); }); });
    var conf = new Map();
    for (var h = 0; h < qq.length; h++) {
      var n = qq[h], nb = adj[n].map(function(x){ return x[0]; }).concat(sadj.get(n) || []);
      for (var j = 0; j < nb.length; j++) {
        var m = nb[j];
        if (D.gs.has(m)) continue;
        if (lab[m] < 0) { lab[m] = lab[n]; dist[m] = dist[n] + 1; qq.push(m); }
        else if (lab[m] !== lab[n]) { var a = Math.min(lab[m], lab[n]), b = Math.max(lab[m], lab[n]), k = a + '-' + b; if (!conf.has(k)) conf.set(k, {a:a, b:b, n:m}); }
      }
    }
    return {lab:lab, dist:dist, conf:Array.from(conf.values())};
  }
  function ghSupply(r){ return D.b.map(function(b){ var s = new Set(); b.n.forEach(function(n){ if (r.lab[n] >= 0) s.add(r.lab[n]); }); return Array.from(s); }); }
  function hitung(){ res = simulate(); res.gh = ghSupply(res); res.tr = D.t.map(function(t){ return res.lab[t.n]; }); }
  function run(action){
    var prev = res; hitung(); paint(); panel();
    if (action) { action.fx = diff(prev, res); hist.push(action); renderLog(); }
  }
  function diff(a, b){
    var out = [];
    D.b.forEach(function(g, i){
      var x = a.gh[i].map(fname).sort().join('+'), y = b.gh[i].map(fname).sort().join('+');
      if (x !== y) out.push(g.nm + ': ' + (x || 'padam') + ' → ' + (y || 'padam'));
    });
    D.t.forEach(function(t, i){ var x = a.tr[i], y = b.tr[i]; if (x !== y) out.push(t.nm + ': ' + (x >= 0 ? fname(x) : 'padam') + ' → ' + (y >= 0 ? fname(y) : 'padam')); });
    var na = new Set(a.conf.map(function(c){ return c.a + '-' + c.b; }));
    b.conf.forEach(function(c){ if (!na.has(c.a + '-' + c.b)) out.push('⚠ paralel ' + fname(c.a) + ' ↔ ' + fname(c.b)); });
    return out;
  }

  /* ---------- gambar ---------- */
  function paint(){
    var lab = res.lab, dist = res.dist;
    D.e.forEach(function(e, k){
      var a = e[0], b = e[1], p = edgeEls[k], f = flowEls[k];
      var ga = D.gs.has(a) || D.gs.has(b), la = lab[a], lb = lab[b], fi = la >= 0 ? la : lb, c;
      var loop = la >= 0 && lb >= 0 && la !== lb;
      if (orig) c = D.col[e[4]]; else if (loop) c = LOOP; else if (fi >= 0) c = D.f[fi].c; else if (ga) c = GI; else c = DEAD;
      p.setAttribute('stroke', c);
      p.setAttribute('opacity', hlF >= 0 && fi !== hlF && !ga ? .18 : 1);
      if (fi >= 0 && !loop && !orig && (hlF < 0 || fi === hlF)) {
        f.setAttribute('d', pathD(e[3], e[2], dist[a] > dist[b]));
        f.setAttribute('stroke', lum(D.f[fi].c) > .55 ? '#111' : '#fff');
        f.style.display = '';
        var ar = arrEls[k], rv = dist[a] > dist[b];
        if (ar.pos.length) {
          if (ar.rev !== rv) { var ch = ar.g.childNodes; ar.pos.forEach(function(x, m){ ch[m].setAttribute('transform', 'translate(' + x[0].toFixed(1) + ',' + x[1].toFixed(1) + ') rotate(' + (x[2] + (rv ? 180 : 0)).toFixed(1) + ')'); }); ar.rev = rv; }
          ar.g.setAttribute('fill', D.f[fi].c); ar.g.setAttribute('stroke', lum(D.f[fi].c) > .55 ? '#111' : '#132C42'); ar.g.style.display = '';
        }
      } else { f.style.display = 'none'; arrEls[k].g.style.display = 'none'; }
    });
    D.s.forEach(function(s, i){
      var o = swEls[i], on = st[i], fi = -1;
      for (var j = 0; j < s.n.length; j++) if (lab[s.n[j]] >= 0) { fi = lab[s.n[j]]; break; }
      var sc = fi >= 0 ? D.f[fi].c : (s.f >= 0 ? D.f[s.f].c : '#111'), changed = on !== st0[i];
      if (s.sh === 'leg') {
        o.body.setAttribute('fill', on ? '#111' : '#fff'); o.body.setAttribute('stroke', changed ? '#e0a800' : '#111'); o.body.setAttribute('stroke-width', changed ? 2.4 : 1.3);
      } else if (s.grp) {
        var gf = -1; s.grp.forEach(function(x){ var n = D.s[x].n[1]; if (gf < 0 && lab[n] >= 0) gf = lab[n]; });
        var anyOn = s.grp.some(function(x){ return st[x]; }), ch = s.grp.some(function(x){ return st[x] !== st0[x]; });
        o.body.setAttribute('fill', anyOn ? '#111' : '#fff'); o.body.setAttribute('stroke', ch ? '#e0a800' : gf >= 0 ? D.f[gf].c : '#888'); o.body.setAttribute('stroke-width', ch ? 3.4 : 2.4);
        if (o.txt) o.txt.setAttribute('fill', anyOn ? '#fff' : '#111');
      } else if (s.sh === 'r') {
        o.body.setAttribute('fill', on ? '#111' : '#fff'); o.body.setAttribute('stroke', changed ? '#e0a800' : sc === '#000000' ? '#111' : sc); o.body.setAttribute('stroke-width', changed ? 2.6 : 1.4);
        if (o.x1) { var xc = on ? '#fff' : '#111'; o.x1.setAttribute('stroke', xc); o.x2.setAttribute('stroke', xc); }
        if (o.wave) o.wave.setAttribute('stroke', on ? '#fff' : '#111');
      } else {
        o.body.setAttribute('fill', s.k === 'LBSMAN' ? '#fff' : on ? '#111' : '#fff');
        o.body.setAttribute('stroke', changed ? '#e0a800' : sc); o.body.setAttribute('stroke-width', changed ? 3.4 : 2.4);
        if (o.tri) { o.tri.setAttribute('fill', on ? '#111' : '#fff'); o.tri.setAttribute('stroke', '#111'); }
        if (o.txt) o.txt.setAttribute('fill', on ? '#fff' : '#111');
      }
    });
    D.t.forEach(function(t, i){ var fi = res.tr[i], c = orig ? '#000' : fi >= 0 ? D.f[fi].c : DEAD; trEls[i].c1.setAttribute('stroke', c); trEls[i].c2.setAttribute('stroke', c); trEls[i].c1.setAttribute('opacity', hlF >= 0 && fi !== hlF ? .25 : 1); trEls[i].c2.setAttribute('opacity', hlF >= 0 && fi !== hlF ? .25 : 1); });
    while (D.hl.firstChild) D.hl.removeChild(D.hl.firstChild);
    res.conf.forEach(function(c){ var p = nodePos(c.n); if (p) el('circle', {'class':'ring', cx:p[0], cy:p[1], r:12}, D.hl); });
    svg.classList.toggle('noanim', !anim);
  }
  var nodeXY = new Map();
  function nodePos(n){
    if (nodeXY.has(n)) return nodeXY.get(n);
    var a = adj[n] || [];
    if (a.length) { var e = D.e[a[0][1]], p = e[3], v = e[0] === n ? [p[0], p[1]] : [p[p.length - 2], p[p.length - 1]]; nodeXY.set(n, v); return v; }
    for (var i = 0; i < D.s.length; i++) { var s = D.s[i]; if (s.n.indexOf(n) >= 0) { var w = [(s.r[0] + s.r[2]) / 2, (s.r[1] + s.r[3]) / 2]; nodeXY.set(n, w); return w; } }
    return null;
  }

  /* ---------- panel samping ---------- */
  function panel(){
    var nF = D.f.filter(function(f){ return st[f.s]; }).length, dead = res.gh.filter(function(x){ return !x.length; }).length;
    q('.sldw-stats').innerHTML = '<div class="sldw-st"><b>' + nF + '/' + D.f.length + '</b>CB penyulang masuk</div><div class="sldw-st ' + (dead ? 'sldw-warn' : '') + '"><b>' + dead + '</b>GH padam</div>' + '<div class="sldw-st ' + (res.conf.length ? 'sldw-warn' : '') + '"><b>' + res.conf.length + '</b>titik paralel</div>';
    q('.sldw-alerts').innerHTML = res.conf.length ? res.conf.map(function(c){ return '<div class="sldw-al"><b>Paralel antar penyulang:</b> ' + esc(fname(c.a)) + ' ↔ ' + esc(fname(c.b)) + '. Dua sumber bertemu tanpa titik buka.<br><button type="button" data-go="' + c.n + '">Lihat lokasi</button></div>'; }).join('') : '<div class="sldw-al ok">Tidak ada paralel antar penyulang (radial).</div>';
    var cnt = D.f.map(function(){ return 0; }); res.gh.forEach(function(s){ s.forEach(function(f){ cnt[f]++; }); });
    var gis = []; D.f.forEach(function(f){ if (gis.indexOf(f.gi) < 0) gis.push(f.gi); }); gis.sort();
    var openGI = sec.__giOpen || (sec.__giOpen = {});
    q('.sldw-feeders').innerHTML = gis.map(function(g){ var idx = []; D.f.forEach(function(f, i){ if (f.gi === g) idx.push(i); }); idx.sort(function(a, b){ return D.f[a].nm.localeCompare(D.f[b].nm, "id", {numeric:true}); }); var nIn = idx.filter(function(i){ return st[D.f[i].s]; }).length;
      return '<li class="sldw-gi"><details data-gi="' + esc(g) + '"' + (openGI[g] === false ? '' : ' open') + '><summary>' + esc(g) + ' <span>' + nIn + '/' + idx.length + ' CB masuk</span></summary><ul>' + idx.map(function(i){ var f = D.f[i]; return '<li class="sldw-fd ' + (st[f.s] ? '' : 'off') + ' ' + (hlF === i ? 'hl' : '') + '" data-f="' + i + '"><span class="sldw-sq" style="background:' + f.c + '"></span><span>' + esc(f.nm) + '<small>CB ' + (st[f.s] ? 'masuk' : 'lepas') + '</small></span><span class="n">' + cnt[i] + ' GH</span></li>'; }).join('') + '</ul></details></li>'; }).join('');
    var trl = q('.sldw-trs'); if (trl) trl.innerHTML = D.t.map(function(t, i){ var f = res.tr[i]; return '<li class="sldw-gh" data-t="' + i + '"><span>' + esc(t.nm) + (t.og ? ' <small style="color:var(--mut)">(' + esc(t.og) + ')</small>' : '') + '</span><span class="c">' + (f >= 0 ? '<span class="sldw-chip" style="background:' + D.f[f].c + ';color:' + (lum(D.f[f].c) > .55 ? '#111' : '#fff') + '">' + esc(fname(f)) + '</span>' : '<span class="sldw-dead">Padam</span>') + '</span></li>'; }).join('');
    q('.sldw-ghs').innerHTML = D.b.map(function(b, i){ var s = res.gh[i]; return '<li class="sldw-gh" data-b="' + i + '"><span>' + esc(b.nm) + '</span><span class="c">' + (s.length ? s.map(function(f){ return '<span class="sldw-chip" style="background:' + D.f[f].c + ';color:' + (lum(D.f[f].c) > .55 ? '#111' : '#fff') + '">' + esc(fname(f)) + '</span>'; }).join('') : '<span class="sldw-dead">Padam</span>') + '</span></li>'; }).join('');
  }
  function renderLog(){
    q('.sldw-log').innerHTML = hist.map(function(h){ return '<li><b>' + esc(h.lb) + '</b> ' + (h.to ? 'DITUTUP' : 'DIBUKA') + (h.fx.length ? h.fx.map(function(t){ return '<span class="fx">' + esc(t) + '</span>'; }).join('') : '<span class="fx">Tidak ada perubahan pasokan GH.</span>') + '</li>'; }).join('');
  }
  function showGrp(i){
    var s = D.s[i]; selI = i;
    var box = q('.sldw-sel');
    box.innerHTML = '<div class="t">' + esc(s.lb) + '</div><div class="m">LBS 3-way · 2 input, 1 output. Tiap kaki punya saklar sendiri. Penanda kecil di tepi simbol = status kaki (hitam tutup, putih buka).</div>' +
      s.grp.map(function(j){ var g = D.s[j], sup = pemasok(g);
        return '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><b>' + (g.role === 'in' ? 'Input' : 'Output') + '</b> · ' + esc(g.lb.split(' – ')[1] || '') + '<br><span class="m">' + (st[j] ? 'Tertutup' : 'Terbuka') + (st[j] !== st0[j] ? ' · berbeda dari normal' : '') + ' · ' + (sup.length ? esc(sup.join(', ')) : 'tidak bertegangan') + '</span><br><button type="button" data-leg="' + j + '">' + (st[j] ? 'Buka' : 'Tutup') + '</button></div>'; }).join('') +
      '<div class="sldw-row"><button type="button" data-zoomsw="' + i + '">Perbesar</button></div>';
  }
  function showSel(i){
    var s = D.s[i];
    if (s.grp) return showGrp(i);
    if (s.par != null) return showGrp(s.par);
    var sides = pemasok(s);
    q('.sldw-sel').innerHTML = '<div class="t">' + esc(s.lb || KN[s.k]) + '</div><div class="m">' + esc(KN[s.k] || s.k) + (s.inc ? ' incoming' : '') + (s.bx ? ' · ' + esc(s.bx) : '') + (s.f >= 0 ? ' · CB penyulang ' + esc(D.f[s.f].nm) : '') + D.t.filter(function(t){ return t.sw === i; }).map(function(t){ return ' · ke ' + esc(t.nm) + (t.og ? ' (' + esc(t.og) + ')' : ''); }).join('') + '</div>' +
      '<div style="margin-top:6px">Status: <b>' + (st[i] ? 'Tertutup (NC)' : 'Terbuka (NO)') + '</b>' + (st[i] !== st0[i] ? ' · <span class="sldw-dead" style="color:#b58a00">berbeda dari normal</span>' : '') + '<br>Dipasok: ' + (sides.length ? esc(sides.join(', ')) : 'tidak bertegangan') + '</div>' +
      '<div class="sldw-row"><button type="button" data-leg="' + i + '">' + (st[i] ? 'Buka' : 'Tutup') + '</button><button type="button" data-zoomsw="' + i + '">Perbesar</button></div>';
  }
  function toggle(i){
    if (D.s[i].grp) { showGrp(i); return; }
    st[i] = st[i] ? 0 : 1; selI = i;
    run({i:i, to:st[i], lb:label(D.s[i])}); showSel(i);
  }

  /* ---------- tampilan ---------- */
  function fitW(){ var R = rect(); if (!R.width || !R.height) return full.w; var ar = R.width / R.height; return full.w / full.h > ar ? full.w : full.h * ar; }
  function clampVB(){ // diagram tidak boleh digeser keluar layar
    if (vb.w >= full.w) vb.x = (full.w - vb.w) / 2; else vb.x = Math.min(Math.max(vb.x, 0), full.w - vb.w);
    if (vb.h >= full.h) vb.y = (full.h - vb.h) / 2; else vb.y = Math.min(Math.max(vb.y, 0), full.h - vb.h);
  }
  function setVB(){ clampVB(); svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h); }
  function rect(){ return svg.getBoundingClientRect(); }
  function fit(){ var R = rect(); if (!R.width || !R.height) return; var ar = R.width / R.height, w = full.w, h = full.h; if (w / h > ar) h = w / ar; else w = h * ar; vb = {x:(full.w - w) / 2, y:(full.h - h) / 2, w:w, h:h}; setVB(); }
  function zoomAt(f, cx, cy){ var nw = Math.min(Math.max(vb.w * f, 60), fitW()) /* perkecil paling jauh = pas layar */, k = nw / vb.w; vb.x = cx - (cx - vb.x) * k; vb.y = cy - (cy - vb.y) * k; vb.h *= k; vb.w = nw; setVB(); }
  function toUser(ex, ey){ var R = rect(); return [vb.x + (ex - R.left) / R.width * vb.w, vb.y + (ey - R.top) / R.height * vb.h]; }
  function zoomTo(r, pad){ var R = rect(), ar = R.width / R.height, w = r[2] - r[0] + pad * 2, h = r[3] - r[1] + pad * 2; if (w / h > ar) h = w / ar; else w = h * ar; vb = {x:(r[0] + r[2]) / 2 - w / 2, y:(r[1] + r[3]) / 2 - h / 2, w:w, h:h}; setVB(); }
  function flash(r){ var f = el('rect', {'class':'flash', x:r[0] - 5, y:r[1] - 5, width:r[2] - r[0] + 10, height:r[3] - r[1] + 10}, D.hl); setTimeout(function(){ f.remove(); }, 1800); }
  function tipMove(e, drag, moved){
    var g = e.target.closest && e.target.closest('.sw');
    if (siap && !g && e.target.hasAttribute && e.target.hasAttribute('data-e') && !(drag && moved > 4)) { tipEl.innerHTML = tipKonduktor(+e.target.getAttribute('data-e')); tipEl.style.display = 'block'; tipEl.style.left = Math.min(e.clientX + 14, innerWidth - 310) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px'; return; }
    if (!siap || !g || (drag && moved > 4)) { tipEl.style.display = 'none'; return; }
    if (g.hasAttribute('data-t')) { var tt = D.t[+g.getAttribute('data-t')], tf = res.tr[+g.getAttribute('data-t')];
      tipEl.innerHTML = '<b>' + esc(tt.nm) + '</b>' + (tt.og ? ' · ' + esc(tt.og) : '') + '<br>Dipasok CB OG ' + (st[tt.sw] ? 'close' : 'open') + ' · ' + (tf >= 0 ? esc(fname(tf)) : 'padam') + '<br><span style="opacity:.75">klik untuk memilih CB OG-nya</span>';
      tipEl.style.display = 'block'; tipEl.style.left = Math.min(e.clientX + 14, innerWidth - 310) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px'; return; }
    var i = +g.getAttribute('data-i'), s = D.s[i], h;
    if (s.grp) h = '<b>' + esc(s.lb) + '</b><br>LBS 3-way · 2 input, 1 output<br>' + s.grp.map(function(j){ return (D.s[j].role === 'in' ? 'Input' : 'Output') + ': ' + (st[j] ? 'close' : 'open'); }).join(' · ') + '<br><span style="opacity:.75">klik untuk mengatur tiap kaki</span>';
    else { var sides = pemasok(s); h = '<b>' + esc(s.lb || KN[s.k]) + '</b><br>' + esc(KN[s.k] || s.k) + (s.bx ? ' · ' + esc(s.bx) : '') + '<br>' + (st[i] ? 'Close' : 'Open') + ' · ' + (sides.length ? esc(sides.join(', ')) : 'tidak bertegangan') + '<br><span style="opacity:.75">klik untuk ' + (st[i] ? 'open' : 'close') + '</span>'; }
    tipEl.innerHTML = h; tipEl.style.display = 'block';
    tipEl.style.left = Math.min(e.clientX + 14, innerWidth - 310) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px';
  }
  function tipKonduktor(k){
    var e = D.e[k], la = res.lab[e[0]], lb = res.lab[e[1]], ga = D.gs.has(e[0]) || D.gs.has(e[1]);
    if (la >= 0 && lb >= 0 && la !== lb) return '<b style="color:#ff8a80">Paralel</b><br>' + esc(fname(la)) + ' ↔ ' + esc(fname(lb)) + '<br><span style="opacity:.75">dua penyulang bertemu tanpa titik buka</span>';
    var fi = la >= 0 ? la : lb;
    if (fi >= 0) { var f = D.f[fi]; return '<b>Penyulang ' + esc(f.nm) + '</b><br>' + esc(f.gi); }
    if (ga) return '<b>Rel atau sisi GI</b>';
    return '<b>Padam</b><br><span style="opacity:.75">tidak tersambung ke penyulang GI mana pun</span>';
  }
  function salin(b){
    var txt = 'Simulasi manuver ' + SISTEM.nama + '\n' + (hist.map(function(h, k){ return (k + 1) + '. ' + h.lb + ' ' + (h.to ? 'DITUTUP' : 'DIBUKA') + (h.fx.length ? '\n   ' + h.fx.join('\n   ') : ''); }).join('\n') || 'Belum ada manuver.');
    var ok = function(){ b.textContent = 'Tersalin'; }, gagal = function(){ b.textContent = 'Gagal menyalin'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, gagal); else gagal();
    setTimeout(function(){ b.textContent = 'Salin log'; }, 1500);
  }

  function ikat(){
    svg.addEventListener('wheel', function(e){ if (!vb) return; e.preventDefault(); var u = toUser(e.clientX, e.clientY); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, u[0], u[1]); }, {passive:false});
    var ptr = new Map(), drag = null, moved = 0, pinch = null;
    svg.addEventListener('pointerdown', function(e){
      if (!vb) return;
      svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0;
      if (ptr.size === 1) drag = {x:e.clientX, y:e.clientY, vb:Object.assign({}, vb), t:e.target};
      if (ptr.size === 2) { var p = Array.from(ptr.values()); pinch = {d:Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), vb:Object.assign({}, vb)}; drag = null; }
    });
    svg.addEventListener('pointermove', function(e){
      if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && ptr.size === 2) { var p = Array.from(ptr.values()), d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2; vb = Object.assign({}, pinch.vb); var u = toUser(mx, my); zoomAt(pinch.d / d, u[0], u[1]); moved = 99; return; }
      if (drag) { var R = rect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 4) { svg.classList.add('drag'); vb.x = drag.vb.x - dx / R.width * vb.w; vb.y = drag.vb.y - dy / R.height * vb.h; setVB(); } }
      tipMove(e, drag, moved);
    });
    var end = function(e){
      ptr.delete(e.pointerId); svg.classList.remove('drag');
      if (drag && moved <= 4 && siap) { var g = drag.t.closest && drag.t.closest('.sw'); if (g) { if (g.hasAttribute('data-t')) { var ti = D.t[+g.getAttribute('data-t')]; selI = ti.sw; showSel(ti.sw); } else toggle(+g.getAttribute('data-i')); } }
      drag = null; if (ptr.size < 2) pinch = null;
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', function(){ tipEl.style.display = 'none'; });
    if (window.ResizeObserver) new ResizeObserver(function(){ if (!vb) { if (siap) fit(); return; } var R = rect(); if (R.width && R.height) { vb.h = vb.w * R.height / R.width; var m = fitW(); if (vb.w > m) { vb.h *= m / vb.w; vb.w = m; } setVB(); } }).observe(svg);

    sec.addEventListener('click', function(e){
      if (!siap) return;
      var t = e.target.closest('button,[data-f],[data-b],[data-t]'); if (!t || !sec.contains(t)) return;
      var a = t.getAttribute('data-a'), z = t.getAttribute('data-z');
      if (z === 'in') zoomAt(1 / 1.4, vb.x + vb.w / 2, vb.y + vb.h / 2);
      else if (z === 'out') zoomAt(1.4, vb.x + vb.w / 2, vb.y + vb.h / 2);
      else if (z === 'fit') fit();
      else if (a === 'undo') { var h = hist.pop(); if (!h) return; st[h.i] = h.to ? 0 : 1; hitung(); paint(); panel(); renderLog(); if (selI >= 0) showSel(selI); }
      else if (a === 'reset') { st = st0.slice(); hist = []; hlF = -1; selI = -1; hitung(); paint(); panel(); renderLog(); q('.sldw-sel').innerHTML = ''; }
      else if (a === 'anim') { anim = !anim; t.classList.toggle('on', anim); t.setAttribute('aria-pressed', String(anim)); paint(); }
      else if (a === 'arr') { var on = svg.classList.toggle('noarr'); t.classList.toggle('on', !on); t.setAttribute('aria-pressed', String(!on)); }
      else if (a === 'orig') { orig = !orig; t.classList.toggle('on', orig); t.setAttribute('aria-pressed', String(orig)); paint(); }
      else if (a === 'copy') salin(t);
      else if (t.hasAttribute('data-leg')) toggle(+t.getAttribute('data-leg'));
      else if (t.hasAttribute('data-zoomsw')) zoomTo(D.s[+t.getAttribute('data-zoomsw')].r, 90);
      else if (t.hasAttribute('data-go')) { var p = nodePos(+t.getAttribute('data-go')); if (p) zoomTo([p[0] - 10, p[1] - 10, p[0] + 10, p[1] + 10], 110); }
      else if (t.hasAttribute('data-f')) {
        var i = +t.getAttribute('data-f'); hlF = hlF === i ? -1 : i; paint(); panel();
        if (hlF >= 0) { var r = [1e9, 1e9, -1e9, -1e9]; D.e.forEach(function(ed){ if (res.lab[ed[0]] === i) { var pp = ed[3]; for (var j = 0; j < pp.length; j += 2) { r[0] = Math.min(r[0], pp[j]); r[1] = Math.min(r[1], pp[j + 1]); r[2] = Math.max(r[2], pp[j]); r[3] = Math.max(r[3], pp[j + 1]); } } }); if (r[0] < 1e9) zoomTo(r, 30); }
      }
      else if (t.hasAttribute('data-t')) { var tr = D.t[+t.getAttribute('data-t')]; zoomTo(tr.r, 70); flash(tr.r); selI = tr.sw; showSel(tr.sw); }
      else if (t.hasAttribute('data-b')) { var b = D.b[+t.getAttribute('data-b')]; zoomTo(b.r, 60); flash(b.r); }
    });
    sec.addEventListener('toggle', function(e){ var d = e.target; if (d.matches && d.matches('details[data-gi]')) (sec.__giOpen || (sec.__giOpen = {}))[d.getAttribute('data-gi')] = d.open; }, true);
    q('.sldw-find').addEventListener('change', function(e){
      if (!siap) return;
      var v = e.target.value.trim().toLowerCase(); if (!v || v === lastFind) return; lastFind = v;
      var i = -1; D.s.forEach(function(s, k){ if (i < 0 && label(s).toLowerCase() === v) i = k; });
      if (i < 0) D.s.forEach(function(s, k){ if (i < 0 && label(s).toLowerCase().indexOf(v) >= 0) i = k; });
      if (i < 0) { var tk = -1; D.t.forEach(function(t, k){ if (tk < 0 && t.nm.toLowerCase().indexOf(v) >= 0) tk = k; }); if (tk >= 0) { var tr = D.t[tk]; zoomTo(tr.r, 70); flash(tr.r); selI = tr.sw; showSel(tr.sw); return; } }
      if (i >= 0) { zoomTo(D.s[i].r, 80); flash(D.s[i].r); selI = i; showSel(i); }
    });
  }

  // ---------- halaman dan menu ----------
  function halNow(){ var p = (window.dash && dash.params()) || {}; return p.hal || (location.hash || '').slice(1); }
  function segarkan(){
    var on = halNow() === 'sld';
    document.body.classList.toggle('sldw-aktif', on);
    if (sec) sec.hidden = !on;
    if (btn) {
      if (on) { document.querySelectorAll('#sb-side .sb-i[aria-current]').forEach(function(e){ if (e !== btn) e.removeAttribute('aria-current'); }); btn.setAttribute('aria-current', 'page'); }
      else btn.removeAttribute('aria-current');
    }
    if (on) {
      var sm = document.querySelector('.sb-toptx small'); if (sm) sm.textContent = 'Aset · Simulasi Manuver SLD';
      muat();
      if (siap && !vb) requestAnimationFrame(fit);
    } else if (tipEl) tipEl.style.display = 'none';
  }
  function pasang(){
    var td = document.querySelector('#dash-root .td'), nav = document.querySelector('#sb-side .sb-nav');
    if (!td || !nav || !window.dash) { if ((pasang.n = (pasang.n || 0) + 1) < 60) setTimeout(pasang, 150); return; }
    sec = document.createElement('section'); sec.id = 'sld-web'; sec.hidden = true; td.appendChild(sec);
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sb-i'; btn.setAttribute('data-hal', 'sld');
    btn.innerHTML = IK + '<span class="sb-t">Simulasi Manuver SLD</span>';
    btn.addEventListener('click', function(){
      dash.setParams({hal:'sld'}); dash.setLink('sld');
      if (window.matchMedia('(max-width: 900px)').matches) { document.body.classList.remove('sb-laci'); var m = document.querySelector('.sb-menu'); if (m) m.setAttribute('aria-expanded', 'false'); }
      window.scrollTo({top:0, behavior:'smooth'}); segarkan();
    });
    var aset = nav.querySelector('.sb-i[data-hal="aset"]');
    if (aset && aset.nextSibling) nav.insertBefore(btn, aset.nextSibling); else if (aset) nav.appendChild(btn);
    else { var g = document.createElement('div'); g.className = 'sb-g'; g.textContent = 'Aset'; nav.appendChild(g); nav.appendChild(btn); }
    dash.onData(segarkan);
    if ((location.hash || '').slice(1) === 'sld' && dash.params().hal !== 'sld') dash.setParams({hal:'sld'});
    segarkan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
