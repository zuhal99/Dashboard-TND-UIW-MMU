/* Menu Simulasi PSS SINCAL (permintaan Zuhal, 15 Des 2026; sejak 18 Des 2026 satu menu dengan sub-tab Sistem Ambon dan Sistem Namlea–Mako).
   Sumber: file PSS SINCAL 22.5 "SINCAL NAMLEA_V7" (database jaringan + hasil aliran daya 25 Nov 2026).
   Dua panel yang saling terhubung: kiri tampilan geografis (koordinat gambar SINCAL), kanan SLD skematik ringkas
   (dibangkitkan otomatis, tanpa simbol trafo) dengan format menu Simulasi Manuver SLD.
   Klik saklar untuk membuka/menutup; peta dasar ubin Esri di bawah jaringan.
   Setiap manuver menghitung ulang tegangan dan arus saluran (sincal-pf.js, metode injeksi arus).
   Data dimuat hanya saat menu dibuka pertama kali. */
(function(){
  'use strict';
  if (window.__sincalWeb) return; window.__sincalWeb = true;
  var HAL = 'sincal';
  /* sub-tab sistem; konfigurasi per sistem diisi di pilihSistem() */
  var SYS = [
    {id:'ambon', tab:'Sistem Ambon', nama:'Sistem Ambon 20 kV', net:'data/sld/sincal_ambon_net.json?v=20261218h', ghc:'auto', sld:false, dd:true, ana:true, anaJ:'per GI', anaN:'Penyulang = keluaran GI.', nama_sw:{'OG LATUHALAT':'INC LATUHALAT', 'INC SALOBAR':'OG AIR SALOBAR', 'SW19877':'INC TRAFO 1', 'SW19876':'INC TRAFO 2', 'SW19878':'INC TRAFO 1', 'SW19879':'INC TRAFO 2', 'SW19880':'INC TRAFO 1', 'SW19881':'INC TRAFO 2'}, zona:[],
      dmp:{'GI Passo Trafo 1':{sw:'SW19877'}, 'GI Passo Trafo 2':{sw:'SW19876'}, 'GI Sirimau Trafo 1':{sw:'SW19878'}, 'GI Sirimau Trafo 2':{sw:'SW19879'}, 'GI Hative Besar Trafo 1':{sw:'SW19880'}, 'GI Hative Besar Trafo 2':{sw:'SW19881'}}},
    {id:'namlea', tab:'Sistem Namlea–Mako', nama:'Sistem Namlea–Mako 20 kV', net:'data/sld/namlea_net.json?v=20261222c', ghc:'namlea', sld:true, dd:true, ana:true, gen:true,
      /* penyulang = keluaran GH PLTD Sewa (Sistem Namlea) dan GH PLTD Mako (Sistem Mako); keluaran GH lain disebut OG (arahan pengguna 20 Des 2026) */
      /* pola operasi normal hasil manuver pengguna 21 Des 2026 (menimpa status saklar di file SINCAL) */
      normal:{'SW36047':0, 'SW36034':1, 'SW36031':1, 'PMCB KOTA BAWAH':0, 'RECLOSER WAILIANG':1},
      pgh:{'GH PLTD Sewa':'Sistem Namlea', 'GH PLTD Mako':'Sistem Mako'}, ket:{'Express 1':'Sistem Namlea hanya sampai Recloser Jamilu; setelahnya wilayah Savana (Sistem Mako)'}, anaJ:'per GH pembangkit', anaN:'Penyulang = keluaran GH PLTD Sewa (Sistem Namlea) dan GH PLTD Mako (Sistem Mako); keluaran GH Kota dan GH PLTD Namlea disebut OG.',
      nama_sw:{'SW35940':'EXPRESS PLTD'},
      dmp:{'PLTD Mako':{dmp:3.656, sw:'INC MESIN PLTD MAKO'}, 'PLTD Sewa':{sw:'SW36112'}},
      zona:[{f:'Savana', dari:'SW36077', batas:['SW36077', 'RECLOSER JAMILU', 'LBS WABLOY'], rel:3909}]}
  ];
  var SISTEM = SYS[0];
  var IK = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 3v6m-3 0h6M5 9v5l7 0v7m0-7h7v-4m-3 0h6M12 21h-3m3 0h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var NS = 'http://www.w3.org/2000/svg';
  var KN = {CB:'CB / Kopel', LBS:'LBS', REC:'Recloser', PMCB:'PMCB', SW:'Saklar (tanpa nama di SINCAL)'};
  var DEAD = '#c4c4c0', LOOP = '#e0281b', SRCC = '#1f2a37';
  var ARR_STEP = 90, ARR_MIN = 24, GPX = 13; /* ukuran simbol saklar di peta geografis (px layar) */
  var VCOL = [[90, '#dc2626', '< 18 kV (di bawah batas)'], [95, '#f59e0b', '18–19 kV (mendekati batas)'], [105, '#16a34a', '19–21 kV (baik)'], [999, '#7c3aed', '> 21 kV (di atas batas)']];
  var LCOL = [[50, '#16a34a', '< 50%'], [80, '#eab308', '50–80%'], [100, '#f97316', '80–100%'], [1e9, '#dc2626', '> 100% (lebih beban)']];
  var sec, btn, dimuat = false, siap = false;
  var D, st, st0, hist = [], res, pf, pf0, hlF = -1, anim = true, mode = 'f', selI = -1, lastFind = '';
  var PN = [], tipEl; /* PN[0] = panel geografis (satu-satunya panel sejak 15 Des 2026) */

  function q(s){ return sec.querySelector(s); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function el(t, a, p){ var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function lum(h){ var n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; }
  /* tegangan ditampilkan dalam kV: 100% = 20 kV (arahan pengguna 21 Des 2026) */
  function kv(v, d){ return isNaN(v) || v == null || !isFinite(v) ? '–' : fx(v * 0.2, d == null ? 2 : d) + ' kV'; }
  function fx(v, d){ return isNaN(v) || v == null ? '–' : v.toLocaleString('id-ID', {minimumFractionDigits:d, maximumFractionDigits:d}); }
  function pathD(p, rev){ var a = []; for (var i = 0; i < p.length; i += 2) a.push(p[i] + ',' + p[i + 1]); if (rev) a.reverse(); return 'M' + a.join('L'); }
  function arrowPos(p){
    var Q = []; for (var i = 0; i < p.length; i += 2) Q.push([p[i], p[i + 1]]);
    var L = [0]; for (i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
    var tot = L[L.length - 1]; if (tot < ARR_MIN) return [];
    var n = Math.max(1, Math.floor(tot / ARR_STEP)), out = [];
    for (var j = 0; j < n; j++) { var d = tot * (j + .5) / n, s = 1; while (s < L.length - 1 && L[s] < d) s++;
      var A = Q[s - 1], B = Q[s], f = (d - L[s - 1]) / ((L[s] - L[s - 1]) || 1);
      out.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI]); }
    return out;
  }
  var ARRG = 6; /* langkah dasar panah geografis (satuan gambar, ±150 m) */
  function arrowGeo(p){
    var Q = []; for (var i = 0; i < p.length; i += 2) Q.push([p[i], p[i + 1]]);
    var L = [0]; for (i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
    var tot = L[L.length - 1], out = []; if (tot < 1) return out;
    var at = function(d, lv){ var s = 1; while (s < L.length - 1 && L[s] < d) s++;
      var A = Q[s - 1], B = Q[s], f = (d - L[s - 1]) / ((L[s] - L[s - 1]) || 1);
      out.push({x:+(A[0] + (B[0] - A[0]) * f).toFixed(1), y:+(A[1] + (B[1] - A[1]) * f).toFixed(1), a:Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI, lv:lv}); };
    at(tot / 2, Math.max(0, Math.floor(Math.log2(tot * 2.2 / ARRG)))); /* panah tengah tampil bila saluran ≥ ±40 px di layar */
    for (var k = 1; k * ARRG < tot - ARRG / 2; k++) { if (Math.abs(k * ARRG - tot / 2) < ARRG / 2) continue; var t = 0, kk = k; while (!(kk & 1)) { kk >>= 1; t++; } at(k * ARRG, t); }
    return out;
  }
  function bbox(p, r){ r = r || [1e9, 1e9, -1e9, -1e9]; for (var j = 0; j < p.length; j += 2) { r[0] = Math.min(r[0], p[j]); r[1] = Math.min(r[1], p[j + 1]); r[2] = Math.max(r[2], p[j]); r[3] = Math.max(r[3], p[j + 1]); } return r; }
  function nF(){ return D.f.length; }
  function lname(l){ return l >= nF() ? D.src[l - nF()].nm : D.f[l].nm; }
  function lcol(l){ return l >= nF() ? SRCC : D.f[l].c; }
  /* nama kubikel dari pengguna untuk saklar yang di SINCAL hanya bernama kode (16 Des 2026) */
  var NAMA = {};
  function nmSw(s){ return NAMA[s.lb] ? NAMA[s.lb] + ' (' + s.lb + ')' : s.lb; }
  /* batas daya mampu pembangkit (DMP) dari pengguna 16 Des 2026 (PLTD Mako 3,656 MW sejak 22 Des 2026); sw = saklar inkomer untuk membaca keluaran */
  var DMP = {};
  function genOut(){ return D.src.map(function(s){ var c = DMP[s.nm], j = c ? swIdx(c.sw) : -1;
    if (j < 0 || res.lab[s.o[0]] < 0) return NaN; var v = st[j] ? SincalPF.swP(D, st, pf, j) : 0; return isNaN(v) ? NaN : Math.abs(v); }); }
  function label(s){ return nmSw(s) + (s.z ? ' · ' + s.z : ''); }
  function uniq(a){ return a.filter(function(x, i){ return a.indexOf(x) === i; }); }
  function pemasok(s){ return uniq(s.n.map(function(n){ return res.lab[n]; }).filter(function(x){ return x >= 0; })).map(lname); }
  function vcol(v){ for (var i = 0; i < VCOL.length; i++) if (v < VCOL[i][0]) return VCOL[i][1]; return VCOL[3][1]; }
  function lcolr(v){ for (var i = 0; i < LCOL.length; i++) if (v < LCOL[i][0]) return LCOL[i][1]; return LCOL[3][1]; }
  function txt(g, x, y, s, a){ var t = el('text', Object.assign({x:x, y:y}, a || {}), g); t.textContent = s; return t; }

  function paneHTML(k, judul){
    return '<div class="scw-mapw" data-p="' + k + '"><div class="scw-bm"></div><div class="scw-pt">' + judul + '</div><svg class="scw-map" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + judul + ' ' + esc(SISTEM.nama) + '"><g></g></svg>' +
      '<div class="scw-leg"></div><div class="scw-atr"></div>' +
      '<div class="scw-zoom"><button type="button" data-z="in" aria-label="Perbesar">+</button><button type="button" data-z="out" aria-label="Perkecil">−</button><button type="button" data-z="fit" aria-label="Tampilkan semua" style="font-size:12px">Fit</button></div>' +
      '<div class="scw-load">Memuat…</div></div>';
  }
  function kerangka(){
    sec.innerHTML =
      '<div class="scw-sys" role="tablist" aria-label="Sistem">' + SYS.map(function(x){ var on = x === SISTEM; return '<button type="button" role="tab" data-sys="' + x.id + '" aria-selected="' + on + '"' + (on ? ' class="on"' : '') + '>' + esc(x.tab) + '</button>'; }).join('') + '</div>' +
      '<div class="scw-head"><div><h2>Simulasi PSS SINCAL ' + esc(SISTEM.nama) + '</h2>' +
      '<p>Peta jaringan 20 kV sesuai koordinat di file SINCAL, di atas peta dasar. Klik saklar untuk membuka atau menutupnya; setiap manuver menghitung ulang tegangan dan arus saluran. Arahkan kursor ke saluran atau saklar untuk melihat rinciannya. Klik persegi panjang GH untuk membuka rel busbar dan kubikelnya.' + (SISTEM.sld ? ' Pilihan Gambar > SLD skematik menampilkan seluruh jaringan dalam satu gambar (GH, kubikel, PMCB, LBS, recloser) yang juga bisa dimanuver.' : '') + '</p></div></div>' +
      '<div class="scw-bar"><div class="scw-stats"></div><div class="scw-tools">' + (SISTEM.dd ? alatDD() : (
      '<div class="scw-mode" role="group" aria-label="Tampilan"' + (SISTEM.sld ? '' : ' hidden') + '><button type="button" data-v="geo" class="on" aria-pressed="true">Peta geografis</button><button type="button" data-v="sld" aria-pressed="false">SLD skematik</button></div>' +
      '<div class="scw-mode" role="group" aria-label="Warna garis"><button type="button" data-m="f" class="on" aria-pressed="true">Penyulang</button><button type="button" data-m="v" aria-pressed="false">Tegangan</button><button type="button" data-m="l" aria-pressed="false">Pembebanan</button></div>' +
      '<button type="button" data-a="undo" title="Batalkan langkah terakhir">Undo</button>' +
      '<button type="button" data-a="reset" title="Kembali ke kondisi normal sesuai file SINCAL">Reset normal</button>' +
      '<button type="button" data-a="anim" class="on" aria-pressed="true">Animasi</button>' +
      '<button type="button" data-a="arr" class="on scw-geo-only" aria-pressed="true" title="Panah arah aliran daya">Panah arah</button>' +
      '<div class="scw-mode scw-geo-only" role="group" aria-label="Peta dasar"><button type="button" data-bm="sat" class="on" aria-pressed="true">Satelit</button><button type="button" data-bm="jalan" aria-pressed="false">Jalan</button><button type="button" data-bm="polos" aria-pressed="false">Polos</button></div>')) + '</div></div>' +
      '<div class="scw-maps scw-satu">' + paneHTML(0, 'Geografis') + '<div class="scw-sldw' + (SISTEM.sld === 'data' ? ' scw-sldz' : '') + '" hidden><svg class="scw-sld" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 930" role="img" aria-label="SLD skematik ' + esc(SISTEM.nama) + '"><g></g></svg></div>' +
      (SISTEM.sld === 'data' ? '<div class="scw-zoom scw-sldzb" hidden><button type="button" data-sz="in" aria-label="Perbesar SLD">+</button><button type="button" data-sz="out" aria-label="Perkecil SLD">−</button><button type="button" data-sz="fit" aria-label="Tampilkan seluruh SLD" style="font-size:12px">Fit</button></div>' : '') + '</div>' +
      (SISTEM.ana ? sisiAkordion() : (
      '<div class="scw-side">' +
      '<div class="scw-c1"><input class="scw-find" list="scw-names" placeholder="Cari saklar atau trafo, mis. PMCB Waimiting" autocomplete="off" aria-label="Cari saklar atau trafo"><datalist id="scw-names"></datalist>' +
      '<div class="scw-sel" style="margin-top:10px"></div><div class="scw-alerts" style="margin-top:10px"></div><div class="scw-cmp" style="margin-top:10px"></div></div>' +
      (SISTEM.ana ? '<div class="scw-ana"><h3>Analisis penyulang per GI</h3><div class="scw-feeders"></div><p class="scw-note">Penyulang = keluaran GI. Panjang = jumlah panjang saluran 20 kV yang dipasok penyulang itu (termasuk lewat OG GH), beban = jumlah beban trafo distribusinya, tegangan = tegangan terendah di penyulang itu. Angka ikut berubah setiap manuver. Klik baris untuk menyorot penyulang di peta.</p></div>' :
      '<div><h3>Penyulang per sumber dan GH</h3><ul class="scw-feeders"></ul><p class="scw-note">Klik penyulang untuk menyorot daerah yang dipasoknya di peta. Angka = jumlah trafo distribusi yang dipasok.</p></div>') +
      '<div>' + (SISTEM.ana ? '<ul class="scw-gens" hidden></ul>' : '<h3>Pembangkit</h3><ul class="scw-gens"></ul>') +
      '<details class="scw-trd" style="margin-top:12px"><summary>Trafo padam <span class="scw-trn"></span></summary><ul class="scw-trs" style="margin-top:6px"></ul></details>' +
      '<details class="scw-tvd" style="margin-top:8px"><summary>Trafo bertegangan &lt; 18 kV <span class="scw-tvn"></span></summary><ul class="scw-tvs" style="margin-top:6px"></ul></details></div>' +
      '<div><div class="scw-row" style="justify-content:space-between"><h3 style="margin:0">Log manuver</h3><button type="button" data-a="copy" style="min-height:30px;font-size:12.5px">Salin log</button></div><ol class="scw-log" style="margin-top:8px"></ol>' +
      '<p class="scw-note scw-src" style="margin-top:12px"></p></div>' +
      '</div>')) + '';
    PN = [0].map(function(k){ var w = sec.querySelector('.scw-mapw[data-p="' + k + '"]'), s = w.querySelector('svg');
      return {k:k, wrap:w, svg:s, vp:s.querySelector('g'), vb:null, full:null, E:null, edgeEls:[], flowEls:[], arrEls:[], swEls:[], scl:[], byK:{}, hl:null, arrG:[], bmEl:w.querySelector('.scw-bm')}; });
    tipEl = document.createElement('div'); tipEl.className = 'scw-tip'; document.body.appendChild(tipEl);
    PN.forEach(ikatPane); ikat(); if (SISTEM.dd) ddSync(); if (SISTEM.ana) accSet('log', 'belum ada manuver');
  }
  function pilihSistem(id){
    SISTEM = SYS.filter(function(x){ return x.id === id; })[0] || SYS[0];
    NAMA = SISTEM.nama_sw; DMP = SISTEM.dmp; ZONA = SISTEM.zona; zonaN = null;
    GHC = SISTEM.ghc === 'namlea' ? GHC_NAMLEA : [];
  }
  function gantiSistem(id){
    if (SISTEM.id === id && dimuat) return;
    try { localStorage.setItem('scw-sistem', id); } catch (e) {}
    if (bmMap) { bmMap.remove(); bmMap = null; bmLay = []; bmSz = ''; }
    if (tipEl) { tipEl.remove(); tipEl = null; }
    D = null; st = st0 = null; hist = []; res = pf = pf0 = null; hlF = -1; selI = -1; lastFind = ''; SLD = null; view = 'geo'; siap = false; dimuat = false; PN = []; sldZ = 0;
    pilihSistem(id); muat();
  }
  function muat(){
    if (dimuat) return; dimuat = true;
    if (!muat.awal) { muat.awal = 1; var id0 = null; try { id0 = localStorage.getItem('scw-sistem'); } catch (e) {} pilihSistem(id0 || SYS[0].id); }
    kerangka();
    var S0 = SISTEM;
    fetch(SISTEM.net).then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(d){ if (S0 === SISTEM && dimuat && !D) init(d); }).catch(function(e){ PN.forEach(function(P){ var l = P.wrap.querySelector('.scw-load'); if (l) l.textContent = 'Gagal memuat data SINCAL: ' + e.message; }); });
  }

  /* ---------- gambar ---------- */
  function drawEdges(P, nonScale){
    var gl = el('g', {'stroke-linecap':'round', 'stroke-linejoin':'round', fill:'none'}, P.vp);
    var gh = el('g', {'stroke-linecap':'round', fill:'none'}, P.vp), gf = el('g', {}, P.vp);
    P.E.forEach(function(e, k){
      var a = {d:pathD(e[2]), 'stroke-width':nonScale ? 2.4 : e[4] & 1 ? 5 : 2.4};
      if (nonScale) a['vector-effect'] = 'non-scaling-stroke';
      var p = el('path', a, gl);
      if (e[4] & 2) p.setAttribute('stroke-dasharray', '6 4');
      P.edgeEls.push(p);
      var h = el('path', {'class':'eh', d:a.d, 'stroke-width':nonScale ? 12 : 10, 'data-e':k}, gh); if (nonScale) h.setAttribute('vector-effect', 'non-scaling-stroke');
      var f = el('path', {'class':'fl', 'stroke-width':1.2}, gf); if (nonScale) f.setAttribute('vector-effect', 'non-scaling-stroke');
      P.flowEls.push(f);
      if (e[4] & 4) { p.style.display = h.style.display = f.style.display = 'none'; }
      if (e[3] >= 0) (P.byK[e[3]] = P.byK[e[3]] || []).push(k);
    });
    var gar = el('g', {'class':'arr'}, P.vp);
    P.E.forEach(function(e){
      var g = el('g', {}, gar); g.style.display = 'none';
      if (nonScale) { /* geografis: panah berukuran tetap di layar, rapat-renggang mengikuti perbesaran */
        var it = e[3] >= 0 ? arrowGeo(e[2]) : [];
        it.forEach(function(a){ a.g = scaler(P, a.x, a.y, g); a.p = el('path', {d:'M-5,-4.2L5,0L-5,4.2Z', transform:'rotate(' + a.a.toFixed(1) + ')'}, a.g); P.arrG.push(a); });
        P.arrEls.push({g:g, pos:it, geo:1, rev:null}); return;
      }
      var pos = e[3] >= 0 && !(e[4] & 4) ? arrowPos(e[2]) : [];
      pos.forEach(function(a){ el('path', {d:'M-3.6,-3.2L3.6,0L-3.6,3.2Z', transform:'translate(' + a[0].toFixed(1) + ',' + a[1].toFixed(1) + ') rotate(' + a[2].toFixed(1) + ')'}, g); });
      P.arrEls.push({g:g, pos:pos, rev:null});
    });
  }
  function drawSw(s, i, g, r){
    var x0 = r[0], y0 = r[1], x1 = r[2], y1 = r[3], w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    var G = el('g', {'class':'sw', 'data-i':i}, g), o = {g:G};
    if (s.sh === 'r') {
      o.body = el('rect', {x:x0, y:y0, width:w, height:h, 'stroke-width':1.4}, G);
      if (s.inc) { o.x1 = el('line', {x1:x0, y1:y0, x2:x1, y2:y1, 'stroke-width':1}, G); o.x2 = el('line', {x1:x1, y1:y0, x2:x0, y2:y1, 'stroke-width':1}, G); }
      if (s.k === 'SW') { o.txt = el('text', {x:cx, y:cy + 2.5, 'text-anchor':'middle', 'font-size':7, 'font-weight':700}, G); o.txt.textContent = 'S'; }
      o.hit = el('rect', {'class':'hit', x:x0 - 4, y:y0 - 4, width:w + 8, height:h + 8}, G);
    } else {
      var rr = w / 2 + 1.5;
      o.body = el('circle', {cx:cx, cy:cy, r:rr, 'stroke-width':2.2}, G);
      o.txt = el('text', {x:cx, y:cy + rr * .38, 'text-anchor':'middle', 'font-size':rr * 1.1, 'font-weight':700}, G); o.txt.textContent = {LBS:'M', PMCB:'P', REC:'R'}[s.k] || 'S';
      o.hit = el('circle', {'class':'hit', cx:cx, cy:cy, r:rr + 4}, G);
    }
    return o;
  }
  /* ---------- LBS 3-way: satu simbol + penanda kaki, seperti tab Simulasi Manuver SLD (arahan pengguna 18 Des 2026) ----------
     Di SINCAL tiap kaki bersaklar dimodelkan sebagai saklar terpisah 'LBS 3 WAY <nama> SW n' yang berbagi satu simpul tengah;
     kaki ketiga tersambung langsung (tanpa saklar). */
  var L3 = [], L3I = {};
  function siapL3(){
    L3 = []; L3I = {}; var by = {};
    D.s.forEach(function(s, i){ var m = /^LBS 3 WAY (.+?) SW ?(\d+)$/i.exec(s.lb || ''); if (!m) return;
      var k = m[1].toUpperCase(); if (!by[k]) { by[k] = {nm:'LBS 3 Way ' + m[1].toLowerCase().replace(/\b\w/g, function(c){ return c.toUpperCase(); }), leg:[]}; L3.push(by[k]); }
      by[k].leg.push(i); });
    L3 = L3.filter(function(g){ if (g.leg.length < 2) return false;
      var e0 = D.s[g.leg[0]].el, c = e0.filter(function(x){ return g.leg.every(function(j){ return D.s[j].el.indexOf(x) >= 0; }); })[0];
      if (c == null) return false; g.c = c; g.cn = elDraw(c); if (g.cn < 0) return false;
      g.leg.sort(function(a, b){ return D.s[a].lb.localeCompare(D.s[b].lb); }); return true; });
    L3.forEach(function(g, k){ g.leg.forEach(function(j){ L3I[j] = k; }); });
  }
  var L3POS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; /* kaki SW 1 atas, SW 2 kanan, kaki tanpa saklar bawah */
  function drawL3(P, gs){
    P.l3 = [];
    L3.forEach(function(g, k){
      var p = D.geo.xy[g.cn], root = scaler(P, p[0], p[1], gs), G3 = el('g', {'class':'sw3', 'data-l3':k}, root), o = {legs:[]};
      o.body = el('circle', {cx:0, cy:0, r:7.2, 'stroke-width':2.4}, G3);
      o.txt = el('text', {x:0, y:2.8, 'text-anchor':'middle', 'font-size':8, 'font-weight':700}, G3); o.txt.textContent = 'M';
      el('circle', {'class':'hit', cx:0, cy:0, r:10}, G3);
      g.leg.forEach(function(j, m){ var d = L3POS[m] || L3POS[3], cx = d[0] * 9.6, cy = d[1] * 9.6;
        P.swEls[j] = drawSw(D.s[j], j, root, [cx - 2.6, cy - 2.6, cx + 2.6, cy + 2.6]); P.swEls[j].leg = 1; });
      var d3 = L3POS[g.leg.length] || L3POS[3]; o.out = el('rect', {x:d3[0] * 9.6 - 2.6, y:d3[1] * 9.6 - 2.6, width:5.2, height:5.2, fill:'#111', stroke:'#111', 'stroke-width':1.2}, root);
      P.l3.push(o);
    });
  }
  function paintL3(P){
    (P.l3 || []).forEach(function(o, k){ var g = L3[k], on = g.leg.some(function(j){ return st[j]; }), ch = g.leg.some(function(j){ return st[j] !== st0[j]; }), fi = res.lab[g.cn];
      o.body.setAttribute('fill', on ? '#111' : '#fff'); o.txt.setAttribute('fill', on ? '#fff' : '#111');
      o.body.setAttribute('stroke', ch ? '#e0a800' : fi >= 0 ? (mode === 'f' ? lcol(fi) : '#132C42') : '#888'); o.body.setAttribute('stroke-width', ch ? 3.2 : 2.4);
      o.out.setAttribute('fill', fi >= 0 ? '#111' : '#9aa5b1'); });
  }
  function showGrp(k){
    var g = L3[k], cs = res.lab[g.cn];
    q('.scw-sel').innerHTML = '<div class="t">' + esc(g.nm) + '</div><div class="m">LBS 3-way · ' + (g.leg.length + 1) + ' kaki. Tiap kaki bersaklar punya saklar sendiri; penanda kecil di tepi simbol = status kaki (hitam tutup, putih buka).</div>' +
      g.leg.map(function(j, m){ var s = D.s[j], sup = uniq(s.n.filter(function(n){ return D.el[n] !== g.c; }).map(function(n){ return res.lab[n]; }).filter(function(x){ return x >= 0; })).map(lname);
        return '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><b>Kaki SW ' + (m + 1) + '</b> · ' + ['atas', 'kanan', 'bawah', 'kiri'][m] + (s.z ? ' · arah ' + esc(s.z) : '') + '<br><span class="m">' + (st[j] ? 'Tertutup' : 'Terbuka') + (st[j] !== st0[j] ? ' · berbeda dari normal' : '') + ' · sisi luar ' + (sup.length ? 'dipasok ' + esc(sup.join(', ')) : 'tidak bertegangan') + '</span><br><button type="button" data-leg="' + j + '">' + (st[j] ? 'Buka' : 'Tutup') + '</button></div>'; }).join('') +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><b>Kaki tanpa saklar</b> · ' + ['atas', 'kanan', 'bawah', 'kiri'][Math.min(g.leg.length, 3)] + '<br><span class="m">Tersambung langsung di SINCAL (selalu tertutup) · ' + (cs >= 0 ? 'dipasok ' + esc(lname(cs)) : 'tidak bertegangan') + '</span></div>' +
      '<div class="scw-row"><button type="button" data-zoomsw="' + g.leg[0] + '">Perbesar</button></div>';
  }
  function scaler(P, x, y, parent){ var g = el('g', {}, parent); P.scl.push({g:g, x:x, y:y}); return g; }
  /* ---------- kotak GH: rel busbar + kubikel tertata (arahan pengguna 16 Des 2026) ---------- */
  var GHC = [], GHC_NAMLEA = [
    {nm:'GH PLTD Sewa', n:3794, kiri:1, off:[34, -150], secs:[{n:3794, up:['SW36112'], down:['SW36057', 'SW36055', 'SW36058', 'OG WAPREA (GI NAMLEA)', 'SW35940']}],
      gen:{n:3958, via:'SW36112', sw:['SW36722', 'SW36723'], unit:1, swU:{'SW36722':'G36118', 'SW36723':'G36720'}}}, /* 13 unit: 11 langsung ke rel lewat trafo step-up, 2 lewat saklar (pertanyaan pengguna 21 Des 2026) */
    {nm:'GH Kota', n:3834, off:[40, -120], secs:[{n:3834, up:['INC EXPRESS 2'], down:['SW36047', 'SW36070']}, {n:3835, up:['INC EXPRESS 1'], down:['SW36064', 'SW36072']}], kop:'SW36030'},
    {nm:'GH PLTD Namlea', n:3837, off:[40, 26], secs:[{n:3837, up:[], down:['SW36031', 'SW36033', 'SW36034', 'SW36035', 'SW36039']}]},
    /* GH PLTD Mako (permintaan pengguna 16 Des 2026): rel A dipasok mesin; rel B (Kayeli) dipasok dari Savana lewat SW36077; kopel SW36566 terbuka */
    {nm:'GH PLTD Mako', n:4248, kiri:1, off:[40, 26], secs:[{n:4248, w:3, up:['INC MESIN PLTD MAKO'], down:['SW36456']}, {n:3909, up:[], down:['SW36077', 'OG KAYELI']}], kop:'SW36566',
      gen:{n:4333, via:'INC MESIN PLTD MAKO', sw:[], unit:1, lbl:'Rel PLTD Mako'}}
  ];
  /* kotak GH otomatis dari data (Sistem Ambon): rel per stasiun, kopel = saklar COUPL di antara dua rel, incomer = INC* atau saklar dari sisi sumber */
  /* simpul SINCAL yang tersambung ke simpul e lewat penghubung nol atau kabel ≤ 30 m (rel yang digambar terpecah di SINCAL, mis. GH Aston) */
  function grpEl(e){
    var c = D.__grp || (D.__grp = {}); if (c[e]) return c[e];
    var adj = {}; D.e.forEach(function(x){ if (x[3] >= 0 && !(D.ln[x[3]].km <= 0.03)) return; var a = D.el[x[0]], b = D.el[x[1]]; if (a === b) return; (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
    var g = {}, q0 = [e]; g[e] = 1;
    while (q0.length) { var u = q0.pop(); (adj[u] || []).forEach(function(v){ if (!g[v]) { g[v] = 1; q0.push(v); } }); }
    return (c[e] = g);
  }
  function autoGHC(){
    var out = [], srcEl = {}; D.src.forEach(function(s){ s.o.forEach(function(o){ srcEl[D.el[o]] = 1; }); });
    D.b.forEach(function(b){
      var buses = []; b.n.forEach(function(n){ var e = D.el[n]; if (buses.indexOf(e) < 0) buses.push(e); });
      var swOf = function(e){ var g = grpEl(e), r = []; D.s.forEach(function(s, i){ if (s.el.indexOf(e) >= 0 || (s.k === 'CB' && (g[s.el[0]] || g[s.el[1]]))) r.push(i); }); return r; };
      var kops = [], ord = [buses[0]], sisa = buses.slice(1);
      while (sisa.length) { var maju = false;
        for (var j = 0; j < sisa.length && !maju; j++) { var e = sisa[j], last = ord[ord.length - 1];
          var k = D.s.filter(function(s){ return s.el.indexOf(e) >= 0 && s.el.indexOf(last) >= 0; })[0];
          if (k) { kops.push(D.s.indexOf(k)); ord.push(e); sisa.splice(j, 1); maju = true; } }
        if (!maju) { kops.push(null); ord.push(sisa.shift()); } }
      var secs = ord.map(function(e){ var up = [], down = [];
        var ge = grpEl(e);
        swOf(e).forEach(function(i){ var s = D.s[i], o = ge[s.el[0]] ? s.el[1] : s.el[0]; if (kops.indexOf(i) >= 0) return;
          if (/^INC/i.test(NAMA[s.lb] || s.lb) || srcEl[o]) up.push(i); else down.push(i); });
        return {n:e, up:up, down:down}; });
      out.push({nm:b.nm, n:buses[0], off:[40, 26], secs:secs, kop:kops, cu:84});
    });
    return out;
  }
  function ghLbl(lb){ return NAMA[lb] || lb.replace(' (GI NAMLEA)', '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); }
  function swIdx(lb){ if (typeof lb === 'number') return lb; for (var i = 0; i < D.s.length; i++) if (D.s[i].lb === lb) return i; return -1; }
  function elDraw(n){ for (var i = 0; i < D.el.length; i++) if (D.el[i] === n) return i; return -1; }
  /* ---------- Sistem Ambon: analisis penyulang keluaran GI (arahan pengguna 18 Des 2026) ---------- */
  function anaPenyulang(gis){
    var F = nF(), km = [], mw = [], vmin = [], vat = [], nt = [], seen = {};
    for (var l = 0; l < F; l++) { km.push(0); mw.push(0); vmin.push(Infinity); vat.push(-1); nt.push(0); }
    D.e.forEach(function(e){ var k = e[3]; if (k < 0 || seen[k]) return; var l = res.lab[e[0]]; if (l < 0 || l >= F || res.lab[e[1]] !== l) return; seen[k] = 1; km[l] += D.ln[k].km; });
    D.t.forEach(function(t, i){ var l = res.tr[i]; if (l < 0 || l >= F) return; nt[l]++; var v = pf.v[t.n]; if (v < vmin[l]) { vmin[l] = v; vat[l] = i; } });
    /* beban = daya terbaca di kubikel (arahan pengguna 22 Des 2026): aliran masuk bersih lewat saklar batas wilayah penyulang
       (kubikel kepala dikurangi aliran keluar ke wilayah lain, mis. Express 1 di Recloser Jamilu); sudah termasuk susut saluran */
    D.s.forEach(function(s, j){ if (!st[j]) return; var a = res.lab[s.n[0]], b = res.lab[s.n[1]]; if (a === b) return;
      var P = SincalPF.swP(D, st, pf, j); if (!isFinite(P)) return;
      if (b >= 0 && b < F) mw[b] += P; if (a >= 0 && a < F) mw[a] -= P; });
    var vc = function(v){ return !isFinite(v) ? 'var(--mut)' : v < 90 ? '#b42318' : v < 95 ? '#B7791F' : '#1E7B4F'; };
    var sk = 0, sm = 0, sn = 0; for (var l2 = 0; l2 < F; l2++) { sk += km[l2]; sm += mw[l2]; if (st[D.f[l2].s]) sn++; }
    accSet('ana', sn + '/' + F + ' penyulang masuk · ' + fx(sk, 1) + ' kms · ' + fx(sm, 2) + ' MW');
    return gis.map(function(g){ var idx = []; D.f.forEach(function(f, i){ if (f.gi === g) idx.push(i); });
      var tk = 0, tm = 0, tv = Infinity; idx.forEach(function(i){ tk += km[i]; tm += mw[i]; if (vmin[i] < tv) tv = vmin[i]; });
      return '<details class="scw-gi" data-gi="' + esc(g) + '"' + ((sec.__giOpen || {})[g] === false ? '' : ' open') + '><summary>' + esc(g) + (SISTEM.pgh && SISTEM.pgh[g] ? ' · ' + esc(SISTEM.pgh[g]) : '') + ' <span>' + idx.length + ' penyulang · ' + fx(tk, 1) + ' kms · ' + fx(tm, 2) + ' MW</span></summary>' +
        '<table class="scw-tab"><thead><tr><th>Penyulang</th><th>Panjang (kms)</th><th title="Daya terbaca di kubikel, sudah termasuk susut saluran">Beban kubikel (MW)</th><th>Tegangan min</th></tr></thead><tbody>' +
        idx.map(function(i){ var f = D.f[i], on = st[f.s];
          return '<tr class="scw-fd2 ' + (on ? '' : 'off') + (hlF === i ? ' hl' : '') + '" data-f="' + i + '"><td><span class="scw-sq" style="background:' + f.c + '"></span>' + esc(f.nm) + (on ? '' : ' <small>lepas</small>') + (SISTEM.ket && SISTEM.ket[f.nm] ? '<small style="display:block;color:var(--mut);font-size:11.5px;font-weight:400;margin-left:18px">' + esc(SISTEM.ket[f.nm]) + '</small>' : '') + '</td>' +
            '<td>' + fx(km[i], 2) + '</td><td>' + fx(mw[i], 2) + '</td><td style="color:' + vc(vmin[i]) + ';font-weight:700" title="' + (vat[i] >= 0 ? esc(D.t[vat[i]].nm) + ', ' + nt[i] + ' trafo' : '') + '">' + (isFinite(vmin[i]) ? kv(vmin[i]) : '–') + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td>Jumlah</td><td>' + fx(tk, 2) + '</td><td>' + fx(tm, 2) + '</td><td>' + (isFinite(tv) ? kv(tv) : '–') + '</td></tr></tfoot></table></details>'; }).join('');
  }
  /* bagian bawah peta Sistem Ambon: Konsep 3 akordion tersusun ke bawah (pilihan pengguna 18 Des 2026) */
  function sisiAkordion(){
    var acc = function(k, judul, isi, buka){ return '<details class="scw-acc" data-acc="' + k + '"' + (buka ? ' open' : '') + '><summary><b>' + judul + '</b><span class="scw-accs"></span></summary><div class="scw-accb">' + isi + '</div></details>'; };
    return '<div class="scw-side scw-side-acc">' +
      '<div class="scw-c1"><input class="scw-find" list="scw-names" placeholder="Cari saklar atau trafo, mis. ' + (SISTEM.id === 'ambon' ? 'LBS Hati Kudus' : 'PMCB Waimiting') + '" autocomplete="off" aria-label="Cari saklar atau trafo"><datalist id="scw-names"></datalist>' +
      '<div class="scw-sel" style="margin-top:10px"></div><div class="scw-alerts" style="margin-top:10px"></div></div>' +
      acc('ana', 'Analisis penyulang ' + SISTEM.anaJ, '<div class="scw-feeders"></div><p class="scw-note">' + SISTEM.anaN + ' Panjang = jumlah panjang saluran 20 kV yang dipasok penyulang itu (termasuk lewat OG GH), beban = jumlah beban trafo distribusinya, tegangan = tegangan terendah di penyulang itu. Angka ikut berubah setiap manuver. Klik baris untuk menyorot penyulang di peta.</p>', true) +
      acc('cmp', 'Hasil hitung vs SINCAL', '<div class="scw-cmp"></div>') +
      (SISTEM.gen ? acc('gen', 'Pembangkit', '<ul class="scw-gens"></ul>') : '') +
      acc('tr', 'Trafo padam dan tegangan &lt; 18 kV', (SISTEM.gen ? '' : '<ul class="scw-gens" hidden></ul>') + '<details class="scw-trd" open><summary>Trafo padam <span class="scw-trn"></span></summary><ul class="scw-trs" style="margin-top:6px"></ul></details>' +
        '<details class="scw-tvd" open style="margin-top:8px"><summary>Trafo bertegangan &lt; 18 kV <span class="scw-tvn"></span></summary><ul class="scw-tvs" style="margin-top:6px"></ul></details>') +
      acc('log', 'Log manuver', '<div class="scw-row" style="justify-content:flex-end"><button type="button" data-a="copy" style="min-height:30px;font-size:12.5px">Salin log</button></div><ol class="scw-log" style="margin-top:8px"></ol><p class="scw-src" hidden></p>') +
      '</div>';
  }
  function accSet(k, t){ var e = sec.querySelector('.scw-acc[data-acc="' + k + '"] .scw-accs'); if (e) e.textContent = t; }
  /* tombol kontrol sebagai dropdown per kategori (Sistem Ambon, arahan pengguna 18 Des 2026) */
  function alatDD(){
    var dd = function(k, judul, isi){ return '<details class="scw-dd" data-dd="' + k + '"><summary><span>' + judul + '</span> <b></b></summary><div class="scw-ddm">' + isi + '</div></details>'; };
    return (SISTEM.sld ? dd('v', 'Gambar', '<button type="button" data-v="geo" class="on" aria-pressed="true">Peta geografis</button><button type="button" data-v="sld" aria-pressed="false">SLD skematik</button>') : '') +
      dd('m', 'Warna garis', '<button type="button" data-m="f" class="on" aria-pressed="true">Penyulang</button><button type="button" data-m="v" aria-pressed="false">Tegangan</button><button type="button" data-m="l" aria-pressed="false">Pembebanan</button>') +
      dd('a', 'Manuver', '<button type="button" data-a="undo">Undo langkah terakhir</button><button type="button" data-a="reset">Reset ke kondisi normal</button>') +
      dd('t', 'Tampilan', '<button type="button" data-a="anim" class="on" aria-pressed="true">Animasi aliran</button><button type="button" data-a="arr" class="on" aria-pressed="true">Panah arah</button>') +
      dd('b', 'Peta dasar', '<button type="button" data-bm="sat" class="on" aria-pressed="true">Satelit</button><button type="button" data-bm="jalan" aria-pressed="false">Jalan</button><button type="button" data-bm="polos" aria-pressed="false">Polos</button>');
  }
  function ddSync(){
    sec.querySelectorAll('.scw-dd').forEach(function(d){ var k = d.getAttribute('data-dd'), b = d.querySelector('summary b');
      if (k === 'm' || k === 'b' || k === 'v') { var on = d.querySelector('.scw-ddm button.on'); b.textContent = on ? on.textContent : ''; }
      else if (k === 't') b.textContent = [].map.call(d.querySelectorAll('.scw-ddm button.on'), function(x){ return x.textContent.split(' ')[0]; }).join(' + ') || 'Polos';
      else b.textContent = hist.length ? hist.length + ' langkah' : ''; });
  }
  /* ---------- daya MW per kubikel di rincian GH (Konsep 1 pilihan pengguna 16 Des 2026) ---------- */
  var C_OUT = '#0A6EB4', C_IN = '#1E8E3E', C_0 = '#7d8b99';
  function flowLbl(fr, body){ /* teks MW di bawah nama kubikel, diisi ulang tiap hitung */
    var y = fr.kop ? fr.sy + 32 : fr.via ? fr.sy + 15 : fr.dir > 0 ? fr.ly + 22 : fr.ly - 12, x = fr.via ? fr.cx + 12 : fr.cx;
    fr.t = txt(body, x, y, '', {'font-size':8.4, 'font-weight':700, 'text-anchor':fr.via ? 'start' : 'middle'});
  }
  function ghFlow(h){
    var tin = 0, tout = 0;
    h.fl.forEach(function(f){
      var s = D.s[f.i], v = st[f.i] ? SincalPF.swP(D, st, pf, f.i) : NaN;
      if (!isNaN(v) && D.el[s.n[0]] !== f.bus) v = -v; /* positif = keluar dari rel (kopel: dari rel kiri ke kanan) */
      var off = !st[f.i], nol = !off && (isNaN(v) || Math.abs(v) < 0.005), out = v > 0;
      if (!f.kop && !off && !nol) { if (out) tout += v; else tin -= v; }
      var down = f.dir > 0 ? out : !out; /* arah fisik di gambar */
      f.t.textContent = off ? (f.kop ? 'terbuka' : 'lepas') : nol ? '0 MW' : (f.kop ? (out ? '→ ' : '← ') : down ? '▼ ' : '▲ ') + fx(Math.abs(v), 2) + ' MW';
      f.t.setAttribute('fill', off || nol ? C_0 : f.kop ? '#216279' : out ? C_OUT : C_IN);
    });
    h.sumT.textContent = 'Masuk ' + fx(tin, 2) + ' MW · Keluar ' + fx(tout, 2) + ' MW';
  }
  function drawGH(P, gs){
    P.gh = []; var done = {}, lc = el('g', {}, gs), ld = el('g', {}, gs); /* rincian selalu di atas tanda GH */
    GHC.forEach(function(c){
      var d0 = elDraw(c.n), p = d0 >= 0 ? D.geo.xy[d0] : null; if (!p) return;
      var done0 = Object.assign({}, done), rootC = scaler(P, p[0], p[1], lc); if (SISTEM.id !== 'ambon') P.scl[P.scl.length - 1].gh = 1; /* Ambon: tanda GH berskala sama dengan LBS/PMCB */ var rootD = scaler(P, p[0], p[1], ld); P.scl[P.scl.length - 1].gh = 1;
      var det = el('g', {'class':'ghd'}, rootD), cmp = el('g', {'class':'ghc'}, rootC);
      var bx = el('g', {}), body = el('g', {}), CU = c.cu || 62, x = c.off[0] + 18, y0 = c.off[1], top = 1e9, bot = -1e9, right = x, by;
      var cubs = [], viaX = null, genR = 0, fl = [];
      var hasUp = c.secs.some(function(sc){ return sc.up.length; });
      by = y0 + (c.gen ? 150 : hasUp ? 92 : 40);
      var bus = [];
      var busEl = -1;
      function cub(name, cx, dir){
        var i = swIdx(name); if (i < 0) return; done[i] = 1;
        var s = D.s[i], sy = by + dir * 26, ln = [];
        ln.push(el('line', {x1:cx, y1:by, x2:cx, y2:sy - dir * 8, 'stroke-width':2}, body));
        ln.push(el('line', {x1:cx, y1:sy + dir * 8, x2:cx, y2:by + dir * 46, 'stroke-width':2}, body));
        var o = drawSw(s, i, body, [cx - 7, sy - 7, cx + 7, sy + 7]); o.stub = ln; o.busEl = busEl; P.swEls[i] = o;
        var ly = dir > 0 ? by + 58 : by - 72, nm2 = s.z || '';
        var fr = {i:i, cx:cx, sy:sy, dir:dir, ly:ly, bus:busEl, nm:ghLbl(s.lb), z:nm2}; fl.push(fr);
        if (c.gen && name === c.gen.via) { viaX = cx; fr.via = 1; txt(body, cx + 12, sy + 3, s.lb, {'font-size':8.4, 'font-weight':700, fill:'#132C42'}); flowLbl(fr, body); return; }
        txt(body, cx, ly, ghLbl(s.lb), {'font-size':8.6, 'font-weight':700, fill:'#132C42', 'text-anchor':'middle'});
        if (NAMA[s.lb] && /^SW\d/.test(s.lb)) nm2 = s.lb; /* kode SINCAL sebagai keterangan */
        if (nm2) txt(body, cx, ly + 11, (dir > 0 || NAMA[s.lb] ? '' : 'dari ') + nm2, {'font-size':8, fill:'#4b5b6b', 'text-anchor':'middle'});
        top = Math.min(top, ly - 12); bot = Math.max(bot, ly + 14);
        flowLbl(fr, body);
      }
      c.secs.forEach(function(sc, k){
        if (k > 0) { /* kopel rel */
          var kopN = Array.isArray(c.kop) ? c.kop[k - 1] : c.kop, ki = kopN != null ? swIdx(kopN) : -1, kx = x + CU * .55; if (ki >= 0) { done[ki] = 1;
            bus.push({n:-1, l:el('line', {x1:x - 4, y1:by, x2:kx - 9, y2:by, 'stroke-width':4.5}, body), a:sc.n});
            bus.push({n:-1, l:el('line', {x1:kx + 9, y1:by, x2:x + CU * 1.1 + 4, y2:by, 'stroke-width':4.5}, body), a:sc.n});
            var o = drawSw(D.s[ki], ki, body, [kx - 7, by - 7, kx + 7, by + 7]); P.swEls[ki] = o;
            var fk = {i:ki, cx:kx, sy:by, dir:0, ly:by + 22, kop:1, bus:c.secs[k - 1].n, nm:D.s[ki].lb, z:'Kopel'}; fl.push(fk); flowLbl(fk, body);
            txt(body, kx, by + 22, 'Kopel ' + D.s[ki].lb, {'font-size':8, fill:'#4b5b6b', 'text-anchor':'middle'}); }
          x += CU * 1.1;
        }
        var nd = Math.max(sc.down.length, sc.up.length, sc.w || 1), w = nd * CU, x0 = x;
        bus.push({n:elDraw(sc.n), l:el('line', {x1:x0 - 6, y1:by, x2:x0 + w + 6, y2:by, 'stroke-width':6}, body)});
        busEl = sc.n;
        sc.down.forEach(function(nm, j){ cub(nm, x0 + (j + .5) * w / sc.down.length, 1); });
        sc.up.forEach(function(nm, j){ cub(nm, x0 + (j + .5) * w / sc.up.length, -1); });
        x += w; right = x;
      });
      if (c.gen) { /* rel pembangkit di atas, unit G lewat saklar inkomer */
        var gy = by - 46, gx0 = c.off[0] + 18, srG = D.src.filter(function(o){ return o.o.indexOf(elDraw(c.gen.n)) >= 0; })[0], swU = c.gen.swU || {}, guAll = srG ? srG.gens : [], gu = guAll.filter(function(g){ return !Object.keys(swU).some(function(k){ return swU[k] === g.nm; }); }), SWW = c.gen.unit ? 34 : CU;
        var gw = Math.max(c.gen.unit && srG ? gu.length * 22 + c.gen.sw.length * SWW : c.gen.sw.length * CU, CU * 2);
        var gx1 = Math.max(gx0 + gw, viaX || 0) + 6;
        bus.push({n:elDraw(c.gen.n), l:el('line', {x1:gx0 - 6, y1:gy, x2:gx1, y2:gy, 'stroke-width':6}, body)});
        txt(body, gx1 + 8, gy + 3, c.gen.lbl || 'Rel PLTD Sewa', {'font-size':8.4, 'font-weight':700, fill:'#4b5b6b'});
        if (c.gen.unit) { /* unit mesin langsung ke rel (tanpa saklar di SINCAL) */
          var du = 22, nOp = guAll.filter(function(g){ return g.op; }).length;
          gu.forEach(function(g, j){ var cx = gx0 + (j + .5) * du;
            el('line', {x1:cx, y1:gy, x2:cx, y2:gy - 16, 'stroke-width':2, stroke:g.op ? '#1f2a37' : '#9aa5b1'}, body);
            el('circle', {cx:cx, cy:gy - 25, r:9, fill:'#fff', stroke:g.op ? '#1f2a37' : '#9aa5b1', 'stroke-width':1.6, 'stroke-dasharray':g.op ? 'none' : '3 2'}, body);
            txt(body, cx, gy - 21.5, 'G', {'font-size':9.5, 'font-weight':700, fill:g.op ? '#1f2a37' : '#9aa5b1', 'text-anchor':'middle'}); });
          txt(body, gx0 - 6, gy - (c.gen.sw.length ? 76 : 42), guAll.length + ' unit mesin, ' + nOp + ' beroperasi', {'font-size':8, fill:'#4b5b6b'});
        }
        c.gen.sw.forEach(function(nm, j){
          var i = swIdx(nm); if (i < 0) return; done[i] = 1;
          var cx = c.gen.unit ? gx0 + gu.length * 22 + (j + .5) * SWW : gx0 + (j + .5) * gw / c.gen.sw.length, sy = gy - 24, s = D.s[i], ln = [], gU = guAll.filter(function(g){ return g.nm === swU[nm]; })[0], gc = !gU || gU.op ? '#1f2a37' : '#9aa5b1';
          ln.push(el('line', {x1:cx, y1:gy, x2:cx, y2:sy + 8, 'stroke-width':2}, body));
          ln.push(el('line', {x1:cx, y1:sy - 8, x2:cx, y2:gy - 48, 'stroke-width':2}, body));
          var o = drawSw(s, i, body, [cx - 7, sy - 7, cx + 7, sy + 7]); o.stub = ln; P.swEls[i] = o;
          el('circle', {cx:cx, cy:gy - 58, r:10, fill:'#fff', stroke:gc, 'stroke-width':1.6}, body);
          txt(body, cx, gy - 54, 'G', {'font-size':10, 'font-weight':700, fill:gc, 'text-anchor':'middle'});
          if (c.gen.unit) txt(body, cx, gy - 71, nm, {'font-size':7, fill:'#4b5b6b', 'text-anchor':'middle'}); else txt(body, cx + 11, sy + 3, nm, {'font-size':7.6, fill:'#4b5b6b'});
        });
        top = Math.min(top, gy - (c.gen.unit && c.gen.sw.length ? 90 : 74)); genR = gx1 + 80;
      }
      top = Math.min(top, by - 20);
      bot += 10; if (hasUp && !c.gen) top -= 10; /* ruang teks MW */
      var bx0 = c.off[0], bw = Math.max(right, c.gen ? c.off[0] + 18 + 2 * CU + 70 : 0, genR) - bx0 + 18, bt = top - 22, bh = bot - bt + 10;
      /* garis penunjuk dari lokasi GH ke kotak */
      var ly = Math.max(bt + 24, Math.min(0, bt + bh - 10));
      var lead = el('line', {x1:0, y1:0, x2:bx0, y2:ly, stroke:'#216279', 'stroke-width':1.4, 'stroke-dasharray':'4 3'}, det);
      var flip = el('g', {}, det); flip.appendChild(bx); flip.appendChild(body);
      el('circle', {cx:0, cy:0, r:4.5, fill:'#216279', stroke:'#fff', 'stroke-width':1.5}, det);
      el('rect', {x:bx0, y:bt, width:bw, height:bh, rx:10, fill:'rgba(255,255,255,.95)', stroke:'#216279', 'stroke-width':1.6}, bx);
      el('rect', {x:bx0, y:bt, width:bw, height:20, rx:10, fill:'#216279'}, bx);
      el('rect', {x:bx0, y:bt + 10, width:bw, height:10, fill:'#216279'}, bx);
      txt(bx, bx0 + 10, bt + 14, c.nm, {'font-size':10.5, 'font-weight':700, fill:'#fff'});
      var sumT = txt(bx, bx0 + bw - 28, bt + 14, '', {'font-size':8.6, fill:'#dff3f6', 'text-anchor':'end'});
      var xb = el('g', {'class':'ghx', 'data-ghx':P.gh.length}, bx); /* tombol tutup */
      el('rect', {x:bx0 + bw - 22, y:bt + 2, width:18, height:16, rx:4, fill:'rgba(255,255,255,.18)'}, xb);
      txt(xb, bx0 + bw - 13, bt + 14, '×', {'font-size':14, 'font-weight':700, fill:'#fff', 'text-anchor':'middle'});
      /* tanda GH: persegi panjang di lokasi GH; klik untuk membuka rincian */
      /* ukuran sama dengan tanda PLTD Mako: kotak kecil + nama di sampingnya */
      var cg = el('g', {'class':'ghr', 'data-gh':P.gh.length}, cmp);
      /* Sistem Ambon: tanda GH seukuran simbol LBS/PMCB (11 px), arahan pengguna 18 Des 2026 */
      var kc = SISTEM.id === 'ambon', hw = kc ? 5.5 : 10, hh = kc ? 5.5 : 7;
      var cr = el('rect', {'class':'ghk', x:-hw, y:-hh, width:hw * 2, height:hh * 2, rx:kc ? 1.5 : 2, fill:'#216279', stroke:'#fff', 'stroke-width':kc ? 1.2 : 1.4}, cg);
      el('line', {x1:kc ? -3.2 : -6, y1:0, x2:kc ? 3.2 : 6, y2:0, stroke:'#fff', 'stroke-width':kc ? 1.4 : 1.8}, cg);
      var fs = kc ? 8.6 : 10.5, tw = c.nm.length * fs * 0.61, kiri = !!c.kiri, gx = hw + 3;
      el('rect', {x:kiri ? -gx - 1 - tw : -hw - 2, y:-hh - 3, width:tw + gx + hw + 3, height:hh * 2 + 6, fill:'transparent'}, cg); /* bidang klik */
      var lbl = txt(cg, kiri ? -gx : gx, fs * 0.36, c.nm, {'font-size':fs, 'font-weight':700, fill:'#1f2a37', stroke:'#fff', 'stroke-width':3, 'paint-order':'stroke', 'text-anchor':kiri ? 'end' : 'start'});
      det.style.display = 'none';
      P.gh.push({det:det, cmp:cmp, cr:cr, lbl:lbl, lx0:kiri ? -gx - tw : gx, lx1:kiri ? -gx : gx + tw, lh:fs * 0.62, y:p[1], bus:bus, x:p[0], flip:flip, lead:lead, bx0:bx0, bw:bw, ly:ly, f:0, open:false, fl:fl, sumT:sumT, sw:Object.keys(done).filter(function(k){ return !(k in done0); })});
    });
    return done;
  }
  function drawGeo(P){
    var G = D.geo, vp = P.vp; P.E = G.e; P.full = {x:0, y:0, w:G.W, h:G.H};
    drawEdges(P, true);
    var gs = el('g', {}, vp);
    var ghS = D.ghS = {}, ghA = function(x){ var j = swIdx(x); if (j >= 0) ghS[j] = 1; }; GHC.forEach(function(c){ c.secs.forEach(function(sc){ sc.up.concat(sc.down).forEach(ghA); }); [].concat(c.kop == null ? [] : c.kop).forEach(function(k){ if (k != null) ghA(k); }); if (c.gen) c.gen.sw.forEach(ghA); });
    D.s.forEach(function(s, i){ if (ghS[i]) { P.swEls.push(null); return; } if (L3I[i] != null) { P.swEls.push(null); return; } var p = G.s[i], g = scaler(P, p[0], p[1], gs); P.swEls.push(drawSw(s, i, g, [-5.5, -5.5, 5.5, 5.5])); });
    drawL3(P, gs);
    P.srcEls = [];
    var srcNm = {};
    D.src.forEach(function(s, i){ var p = G.src[i], g = scaler(P, p[0], p[1], vp); P.srcEls.push(g);
      var gi = /^GI /.test(s.nm), nm0 = s.nm.replace(/ Trafo \d+$/, ''); if (srcNm[nm0] || (SISTEM.id === 'ambon' && GHC.some(function(c){ return c.nm === nm0; }))) return; srcNm[nm0] = 1; /* Ambon: GI sudah bertanda kotak GH */
      el('rect', {x:-8, y:-8, width:16, height:16, rx:3, fill:'#1f2a37'}, g); txt(g, 0, 3.5, gi ? 'GI' : 'G', {'font-size':gi ? 8 : 10, 'font-weight':700, fill:'#fff', 'text-anchor':'middle'});
      txt(g, 11, 4, nm0, {'font-size':10.5, 'font-weight':700, fill:'#1f2a37', stroke:'#fff', 'stroke-width':3, 'paint-order':'stroke'}); });
    (G.ann || []).forEach(function(a){ var g = scaler(P, a[1][0], a[1][1], vp);
      el('rect', {x:-5, y:-5, width:10, height:10, rx:2, fill:'#fff6d6', stroke:'#c08a00', 'stroke-width':1.2}, g);
      txt(g, 8, 3, a[2], {'font-size':9, 'font-weight':700, fill:'#8a5a00', stroke:'#fff', 'stroke-width':3, 'paint-order':'stroke'}); });
    drawGH(P, el('g', {'class':'ghs'}, vp));
    P.hl = el('g', {}, vp);
  }
  /* ---------- peta dasar: Leaflet + ubin Esri seperti Peta Aset (koordinat SINCAL = Web Mercator) ---------- */
  var ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  var LATAR = {
    sat:{dasar:['World_Imagery', 18], label:[['Reference/World_Transportation', 18], ['Reference/World_Boundaries_and_Places', 18]], atr:'Citra &copy; Esri, Maxar, Earthstar Geographics', bg:'#16304A'},
    jalan:{dasar:['World_Street_Map', 18], label:[], atr:'Peta &copy; Esri, HERE, Garmin, kontributor OpenStreetMap', bg:'#F2EFE9'},
    polos:{dasar:['Canvas/World_Light_Gray_Base', 16], label:[['Canvas/World_Light_Gray_Reference', 16]], atr:'Peta &copy; Esri, HERE, Garmin', bg:'#E8EBEE'}
  };
  var bm = 'sat', bmMap = null, bmLay = [], bmSz = '';
  function petaDasar(P){
    if (bmMap || !window.L || !P.bmEl) return;
    bmMap = L.map(P.bmEl, {zoomControl:false, attributionControl:false, dragging:false, touchZoom:false, scrollWheelZoom:false, doubleClickZoom:false, boxZoom:false, keyboard:false, tap:false,
      zoomSnap:0, zoomAnimation:false, fadeAnimation:true, markerZoomAnimation:false, inertia:false, minZoom:2, maxZoom:21, center:[-3.3, 127.1], zoom:10});
    bmMap.createPane('scwlabel').style.zIndex = 350;
    gantiDasar();
  }
  function gantiDasar(){
    if (!bmMap) return;
    bmLay.forEach(function(l){ bmMap.removeLayer(l); }); bmLay = [];
    var o = LATAR[bm], T = function(sv, pane, atr){ return L.tileLayer(ESRI + sv[0] + '/MapServer/tile/{z}/{y}/{x}', {maxNativeZoom:sv[1], maxZoom:21, pane:pane, attribution:atr || '', keepBuffer:3}); };
    bmLay.push(T(o.dasar, 'tilePane', o.atr));
    o.label.forEach(function(sv){ bmLay.push(T(sv, 'scwlabel')); });
    bmLay.forEach(function(l){ l.addTo(bmMap); });
    PN[0].wrap.style.background = o.bg; var at = PN[0].wrap.querySelector('.scw-atr'); if (at) at.innerHTML = o.atr;
    PN[0].svg.classList.toggle('sat', bm === 'sat');
  }
  function ubin(P){ /* samakan pusat dan skala peta dasar dengan tampilan SVG */
    if (!bmMap || !P.vb || !D || !D.geo.m) return;
    var R = rect(P); if (!R.width || !R.height) return;
    var sz = R.width + 'x' + R.height; if (sz !== bmSz) { bmSz = sz; bmMap.invalidateSize(false); }
    var m = D.geo.m, gs = m[2], pad = m[3];
    var mx = (P.vb.x + P.vb.w / 2 - pad) / gs + m[0], my = m[1] - (P.vb.y + P.vb.h / 2 - pad) / gs;
    var z = Math.log2(R.width * gs / P.vb.w * 2 * Math.PI * 6378137 / 256);
    bmMap.setView(L.Projection.SphericalMercator.unproject(L.point(mx, my)), z, {animate:false});
  }
  function init(d){
    D = d;
    if (SISTEM.pgh) { /* hanya keluaran GH pembangkit yang disebut penyulang */
      var keep = [], mp = {}; D.f.forEach(function(f, k){ if (SISTEM.pgh[f.gi]) { mp[k] = keep.length; keep.push(f); } });
      D.f = keep; D.s.forEach(function(s){ s.f = s.f >= 0 && mp[s.f] != null ? mp[s.f] : -1; }); }
    D.stSincal = D.s.map(function(s){ return s.st; });
    if (SISTEM.normal) D.s.forEach(function(s){ if (s.lb in SISTEM.normal) s.st = SISTEM.normal[s.lb]; });
    st0 = D.s.map(function(s){ return s.st; }); st = st0.slice();
    D.gs = new Set(D.g);
    if (SISTEM.ghc === 'auto') GHC = autoGHC();
    siapL3();
    drawGeo(PN[0]); petaDasar(PN[0]);
    q('#scw-names').innerHTML = D.s.map(function(s){ return '<option value="' + esc(label(s)) + '">'; }).join('') + D.t.map(function(t){ return '<option value="' + esc(t.nm) + '">'; }).join('');
    var m = D.meta;
    if (SISTEM.id === 'ambon') q('.scw-src').innerHTML = 'Sumber: ' + esc(m.sumber) + ' (' + m.simpul + ' simpul 20 kV, ' + m.saluran + ' segmen saluran, ' + m.saklar + ' saklar, ' + m.trafo + ' trafo distribusi). Hanya jaringan yang tersambung ke GI Passo, GI Sirimau, dan GI Hative Besar yang dimuat; PLTD pulau lain di file yang sama tidak tersambung ke jaringan ini. ' +
      (m.lf ? 'Beban (P dan Q) memakai hasil aliran daya SINCAL tanggal ' + esc(m.lf) + ', yang juga dipakai sebagai pembanding; sisi 20 kV tiap trafo GI 150/20 kV (6 trafo, 60 MVA) dianggap sumber bertegangan tetap sesuai hasil SINCAL. Kapasitansi saluran dan impedansi trafo tidak dihitung sehingga hasil bisa berbeda sedikit dari SINCAL. '
        : 'File SINCAL ini belum berisi hasil aliran daya, sehingga tidak ada pembanding: beban = beban nominal di SINCAL (cos φ 1), sisi 20 kV tiap trafo GI 150/20 kV (6 trafo, 60 MVA) dianggap sumber bertegangan tetap 20 kV (100%). Kapasitansi saluran dan impedansi trafo tidak dihitung. ') +
      (m.gabung.length ? m.gabung.length + ' celah gambar di SINCAL disambungkan otomatis. ' : '') +
      'Penyulang adalah keluaran GI (20 penyulang); keluaran GH disebut OG dan tetap diwarnai sesuai penyulang GI yang memasoknya. Nama GH diambil dari nama kubikel di SINCAL (kopel/OG) dan dicocokkan dengan lokasi GH di data aset. Klik persegi panjang GH untuk membuka rincian rel busbar dan kubikelnya.';
    else q('.scw-src').innerHTML = 'Sumber: ' + esc(m.sumber) + ' (' + m.simpul + ' simpul 20 kV, ' + m.saluran + ' segmen saluran, ' + m.saklar + ' saklar, ' + m.trafo + ' trafo distribusi, ' + m.gen + ' unit pembangkit). Panel geografis memakai koordinat gambar SINCAL. Hasil aliran daya SINCAL tanggal ' + esc(m.lf) + ' dipakai sebagai pembanding. ' +
      'Beban memakai skenario SINCAL (cos φ 1)' + (m.skala ? ', kecuali beban trafo feeder Waegeren, Kayeli, dan Savana (PLTD Mako s.d. Recloser Jamilu) yang dinaikkan proporsional sesuai data beban 16 Des 2026 (2,65 / 1,70 / 1,10 MW), sehingga pembanding hasil SINCAL untuk sistem Mako tidak lagi setara' : '') + '; tegangan rel pembangkit dibuat tetap. Kapasitansi saluran dan impedansi trafo tidak dihitung sehingga hasil bisa berbeda sedikit dari SINCAL. ' +
      (m.gabung.length ? m.gabung.length + ' celah gambar di SINCAL (ujung saklar yang belum menempel ke rel) disambungkan otomatis. ' : '') +
      (m.off.length ? 'Tidak beroperasi di file SINCAL: ' + esc(m.off.join(', ')) + ' (ditampilkan terbuka). ' : '') +
      'Penamaan GH mengikuti arahan pengguna (15–16 Des 2026): GH PLTD Sewa (kubikel Express 1, Express 2, Lala, Waprea, Express PLTD), GH Kota (di dalam kota), GH PLTD Namlea (SW36031, SW36033, dan saklar di sekitarnya), GH PLTD Mako (rel A dari mesin, rel B Kayeli dan Savana, kopel SW36566). PLTD Mako mengikuti SINCAL (nama PLTD Mako dan PLTD Batu Jungku di data aset tertukar). GH ditandai persegi panjang di lokasinya; klik persegi panjang untuk membuka rincian rel busbar dan kubikelnya.';
    siap = true;
    PN.forEach(function(P){ var l = P.wrap.querySelector('.scw-load'); if (l) l.remove(); });
    run(null); pf0 = pf;
    panel();
    requestAnimationFrame(function(){ PN.forEach(fit); });
  }

  /* ---------- simulasi ---------- */
  /* nama/warna penyulang tetap per wilayah (arahan pengguna 16 Des 2026): Savana = PLTD Mako (SW36077) s.d. RECLOSER JAMILU,
     apa pun arah pasokannya. Simpul bertegangan di wilayah ini diberi label penyulang Savana. */
  var ZONA = [], zonaN = null;
  function zonaTetap(){
    if (!zonaN) { zonaN = [];
      ZONA.forEach(function(z){ var fi = -1; D.f.forEach(function(f, k){ if (f.nm === z.f && f.sw === z.dari) fi = k; }); var j = swIdx(z.dari); if (fi < 0 || j < 0) return;
        var stop = z.batas.map(swIdx), rel = elDraw(z.rel), adj = []; for (var i = 0; i < D.nn; i++) adj.push([]);
        D.e.forEach(function(e){ adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
        D.s.forEach(function(s, k){ if (stop.indexOf(k) < 0) { adj[s.n[0]].push(s.n[1]); adj[s.n[1]].push(s.n[0]); } });
        var st0n = D.s[j].n.filter(function(n){ return n !== rel; })[0], S = {}, q = [st0n]; S[st0n] = 1;
        while (q.length) { var u = q.pop(); adj[u].forEach(function(v){ if (!S[v]) { S[v] = 1; q.push(v); } }); }
        if (S[rel]) return; /* batas tidak menutup wilayah: abaikan */
        zonaN.push({fi:fi, n:Object.keys(S).map(Number)}); }); }
    zonaN.forEach(function(z){ z.n.forEach(function(n){ if (res.lab[n] >= 0) res.lab[n] = z.fi; }); });
  }
  function hitung(){
    res = SincalPF.label(D, st);
    zonaTetap();
    var live = new Uint8Array(D.nn); for (var i = 0; i < D.nn; i++) live[i] = res.lab[i] >= 0 ? 1 : 0;
    pf = SincalPF.hitung(D, st, live);
    res.tr = D.t.map(function(t){ return res.lab[t.n]; });
    res.gh = D.b.map(function(b){ var s = new Set(); b.n.forEach(function(n){ if (res.lab[n] >= 0) s.add(res.lab[n]); }); return Array.from(s); });
    var vmin = Infinity, vat = -1, lmax = 0, lat = -1, ptr = 0, pdead = 0, ndead = 0;
    D.t.forEach(function(t, k){ if (res.tr[k] >= 0) { ptr += t.P; var v = pf.v[t.n]; if (v < vmin) { vmin = v; vat = k; } } else { pdead += t.P; ndead++; } });
    D.e.forEach(function(e, k){ if (e[3] < 0) return; var I = pf.I[e[3]]; if (isNaN(I)) return; var L = I / D.ln[e[3]].ith * 100; if (L > lmax) { lmax = L; lat = k; } });
    pf.gen = genOut();
    pf.vmin = vmin; pf.vat = vat; pf.lmax = lmax; pf.lat = lat; pf.ptr = ptr; pf.pdead = pdead; pf.ndead = ndead;
  }
  function run(action){
    var prev = res, prevPf = pf; hitung(); paint(); panel();
    if (action) { action.fx = diff(prev, res, prevPf, pf); hist.push(action); renderLog(); }
  }
  function diff(a, b, pa, pb){
    var out = [];
    D.b.forEach(function(g, i){
      var x = a.gh[i].map(lname).sort().join('+'), y = b.gh[i].map(lname).sort().join('+');
      if (x !== y) out.push(g.nm + ': ' + (x || 'padam') + ' → ' + (y || 'padam'));
    });
    var mati = 0, hidup = 0, pind = 0;
    D.t.forEach(function(t, i){ var x = a.tr[i], y = b.tr[i]; if (x >= 0 && y < 0) mati++; else if (x < 0 && y >= 0) hidup++; else if (x !== y) pind++; });
    if (mati) out.push(mati + ' trafo distribusi padam');
    if (hidup) out.push(hidup + ' trafo distribusi kembali bertegangan');
    if (pind) out.push(pind + ' trafo pindah pasokan');
    var na = new Set(a.conf.map(function(c){ return c.a + '-' + c.b; }));
    b.conf.forEach(function(c){ if (!na.has(c.a + '-' + c.b)) out.push('⚠ paralel ' + lname(c.a) + ' ↔ ' + lname(c.b)); });
    D.src.forEach(function(sr, i){ var c = DMP[sr.nm]; if (!c || !pa.gen || !pb.gen) return; var x = pa.gen[i] || 0, y = pb.gen[i] || 0;
      if (Math.abs(y - x) > .05) out.push((c.dmp && y > c.dmp ? '⚠ ' : '') + 'Beban ' + sr.nm + ' ' + fx(x, 2) + ' → ' + fx(y, 2) + ' MW' + (c.dmp && y > c.dmp ? ' (melebihi DMP ' + fx(c.dmp, 3) + ' MW)' : '')); });
    if (isFinite(pb.vmin) && Math.abs(pb.vmin - pa.vmin) > .05) out.push('Tegangan terendah ' + kv(pa.vmin) + ' → ' + kv(pb.vmin));
    if (Math.abs(pb.lmax - pa.lmax) > .5) out.push('Pembebanan saluran tertinggi ' + fx(pa.lmax, 0) + '% → ' + fx(pb.lmax, 0) + '%');
    return out;
  }

  /* ---------- gambar ---------- */

  /* ---------- pewarnaan ---------- */
  function edgeColor(e, fi, loop){
    if (loop) return LOOP;
    if (fi < 0) return D.gs.has(e[0]) || D.gs.has(e[1]) ? '#555' : DEAD;
    if (mode === 'v') { var v = Math.min(pf.v[e[0]], pf.v[e[1]]); return isNaN(v) ? DEAD : vcol(v); }
    if (mode === 'l') { if (e[3] < 0) return e[4] & 1 ? '#555' : '#8a96a3'; var I = pf.I[e[3]]; return isNaN(I) ? DEAD : lcolr(I / D.ln[e[3]].ith * 100); }
    return lcol(fi);
  }
  function edgeLab(e){ var la = res.lab[e[0]], lb = res.lab[e[1]]; return {fi:la >= 0 ? la : lb, loop:la >= 0 && lb >= 0 && la !== lb && !(e[3] < 0 && (D.gs.has(e[0]) || D.gs.has(e[1])))}; }
  function paintPane(P){
    var dist = res.dist;
    P.E.forEach(function(e, k){ if (e[4] & 4) return;
      var a = e[0], b = e[1], p = P.edgeEls[k], f = P.flowEls[k], L = edgeLab(e), fi = L.fi;
      var c = edgeColor(e, fi, L.loop);
      p.setAttribute('stroke', c);
      p.setAttribute('opacity', hlF >= 0 && fi !== hlF ? .16 : 1);
      if (fi >= 0 && !L.loop && (hlF < 0 || fi === hlF)) {
        var rv = dist[a] > dist[b];
        f.setAttribute('d', pathD(e[2], rv));
        f.setAttribute('stroke', lum(c) > .55 ? '#111' : '#fff');
        f.style.display = '';
        var ar = P.arrEls[k];
        if (ar.pos.length) {
          if (ar.geo) { if (ar.rev !== rv) { ar.pos.forEach(function(x){ x.p.setAttribute('transform', 'rotate(' + (x.a + (rv ? 180 : 0)).toFixed(1) + ')'); }); ar.rev = rv; } }
          else if (ar.rev !== rv) { var ch = ar.g.childNodes; ar.pos.forEach(function(x, m){ ch[m].setAttribute('transform', 'translate(' + x[0].toFixed(1) + ',' + x[1].toFixed(1) + ') rotate(' + (x[2] + (rv ? 180 : 0)).toFixed(1) + ')'); }); ar.rev = rv; }
          ar.g.setAttribute('fill', c); ar.g.setAttribute('stroke', lum(c) > .55 ? '#111' : '#132C42'); ar.g.style.display = '';
        }
      } else { f.style.display = 'none'; P.arrEls[k].g.style.display = 'none'; }
    });
    D.s.forEach(function(s, i){
      var o = P.swEls[i], on = st[i], fi = -1;
      for (var j = 0; j < s.n.length; j++) if (res.lab[s.n[j]] >= 0) { fi = res.lab[s.n[j]]; break; }
      var sc = fi >= 0 ? (mode === 'f' ? lcol(fi) : '#132C42') : '#888', changed = on !== st0[i];
      o.body.setAttribute('fill', on ? '#111' : '#fff');
      o.body.setAttribute('stroke', changed ? '#e0a800' : sc);
      o.body.setAttribute('stroke-width', o.leg ? (changed ? 2 : 1.2) : s.sh === 'r' ? (changed ? 2.8 : 1.6) : (changed ? 3.2 : 2.2));
      if (o.leg && !changed) o.body.setAttribute('stroke', '#111');
      if (o.x1) { var xc = on ? '#fff' : '#111'; o.x1.setAttribute('stroke', xc); o.x2.setAttribute('stroke', xc); }
      if (o.txt) o.txt.setAttribute('fill', on ? '#fff' : '#111');
      if (o.stub) { var fo = fi; if (o.busEl != null) { fo = -1; for (j = 0; j < s.n.length; j++) if (D.el[s.n[j]] !== o.busEl && res.lab[s.n[j]] >= 0) { fo = res.lab[s.n[j]]; break; } if (!on && fo < 0) fo = -1; }
        var stc = fo < 0 ? '#9aa5b1' : mode === 'f' ? lcol(fo) : '#132C42'; o.stub.forEach(function(l){ l.setAttribute('stroke', stc); });
        if (o.busEl != null) { var bl = -1; for (j = 0; j < s.n.length; j++) if (D.el[s.n[j]] === o.busEl) bl = res.lab[s.n[j]]; o.stub[0].setAttribute('stroke', bl >= 0 ? (mode === 'f' ? lcol(bl) : '#132C42') : '#9aa5b1'); } }
    });
    paintL3(P);
    (P.gh || []).forEach(function(h){ ghFlow(h); h.bus.forEach(function(b){ var n = b.n >= 0 ? b.n : elDraw(b.a); b.l.setAttribute('stroke', n >= 0 && res.lab[n] >= 0 ? '#132C42' : '#9aa5b1'); }); });
    while (P.hl.firstChild) P.hl.removeChild(P.hl.firstChild);
    res.conf.forEach(function(c){ var p = confPos(P, c.n); if (p) { var g = P.k === 0 ? scaler(P, p[0], p[1], P.hl) : P.hl; el('circle', {'class':'ring', cx:P.k === 0 ? 0 : p[0], cy:P.k === 0 ? 0 : p[1], r:14}, g); } });
    if (P.k === 0) skala(P);
    P.svg.classList.toggle('noanim', !anim);
  }
  function confPos(P, n){ return P.k === 1 ? D.xy[n] : D.geo.xy[n]; }
  function paint(){ PN.forEach(paintPane); if (SLD || view === 'sld') paintSLD(); legenda(); }
  /* ---------- SLD skematik jaringan utuh (Konsep 1 pilihan pengguna 16 Des 2026) ----------
     Tata letak tetap (koordinat skematik), warna dan angka dari hasil simulasi yang sama dengan peta geografis.
     Segmen = simpul yang tersambung saluran/penghubung nol; saklar = pemisah antarsegmen.
     Spesifikasi segmen: 'b:<el>' segmen rel, 's:A|B' segmen yang dipakai bersama saklar A dan B, 'a:A|X' sisi saklar A yang bukan sisi X. */
  var SLD = null, view = 'geo';
  var SL_B = [[3794, 60, 520, 150, 'GH PLTD Sewa', 60, 138], [3834, 590, 780, 360, 'GH Kota', 590, 404], [3835, 815, 1010, 360, '', 0, 0],
    [3837, 170, 540, 560, 'GH PLTD Namlea', 440, 584], [4248, 600, 820, 760, '', 0, 0], [3909, 860, 1100, 760, 'GH PLTD Mako', 1030, 748]];
  var SL_L = [
    ['a:SW36112|b:3794', [[250, 84], [250, 112]]], ['b:3794', [[250, 112], [250, 150]]],
    ['b:3794', [[90, 150], [90, 176]]], ['s:OG WAPREA (GI NAMLEA)|PMCB WAIMITING', [[90, 176], [90, 280]]], ['s:PMCB WAIMITING|SW36082', [[90, 280], [90, 380]]],
    ['s:SW36082|RECLOSER WAILIANG', [[90, 380], [90, 480]]], ['s:RECLOSER WAILIANG|RECLOSER WAPLAU', [[90, 480], [90, 580]]], ['a:RECLOSER WAPLAU|RECLOSER WAILIANG', [[90, 580], [90, 690]]],
    ['b:3794', [[190, 150], [190, 176]]], ['s:SW35940|SW36031', [[190, 176], [190, 530]]], ['b:3837', [[190, 530], [190, 560]]],
    ['b:3794', [[290, 150], [290, 176]]], ['s:SW36058|SW36047', [[290, 176], [290, 270], [610, 270], [610, 330]]], ['b:3834', [[610, 330], [610, 360]]],
    ['b:3794', [[390, 150], [390, 176]]], ['s:SW36055|INC EXPRESS 2', [[390, 176], [390, 245], [680, 245], [680, 330]]], ['b:3834', [[680, 330], [680, 360]]],
    ['b:3794', [[490, 150], [490, 176]]], ['s:SW36057|INC EXPRESS 1', [[490, 176], [490, 220], [920, 220], [920, 330]]], ['b:3835', [[920, 330], [920, 360]]],
    ['b:3834', [[780, 360], [800, 360]]], ['b:3835', [[800, 360], [815, 360]]],
    ['b:3834', [[730, 360], [730, 392]]], ['s:SW36070|SW36033', [[730, 392], [730, 440], [460, 440], [460, 530]]], ['b:3837', [[460, 530], [460, 560]]],
    ['b:3835', [[835, 360], [835, 392]]], ['s:SW36064|PMCB KOTA BAWAH', [[835, 392], [835, 480], [700, 480]]], ['s:PMCB KOTA BAWAH|SW36035', [[700, 480], [500, 480], [500, 530]]], ['b:3837', [[500, 530], [500, 560]]],
    ['b:3835', [[880, 360], [880, 392]]], ['s:SW36072|RECLOSER JAMILU', [[880, 392], [880, 500]]], ['s:RECLOSER JAMILU|SW36348', [[880, 500], [880, 565]]],
    ['s:SW36348|SW36077', [[880, 565], [880, 730]]], ['b:3909', [[880, 730], [880, 760]]],
    ['s:SW36348|SW36077', [[880, 600], [920, 600]]], ['a:SW36651|SW36348', [[920, 600], [1000, 600]]], ['s:SW36348|SW36077', [[1000, 600], [1040, 600], [1040, 640], [880, 640]]],
    ['s:SW36348|SW36077', [[880, 662], [780, 662]]], ['s:PMCB Unit 2|PMCB Unit 6', [[780, 662], [470, 662], [470, 840]]],
    ['a:INC MESIN PLTD MAKO|b:4248', [[740, 712], [740, 736]]], ['b:4248', [[740, 736], [740, 760]]], ['b:4248', [[820, 760], [840, 760]]], ['b:3909', [[840, 760], [860, 760]]],
    ['b:4248', [[640, 760], [640, 790]]], ['s:SW36456|PMCB Unit 2', [[640, 790], [640, 840], [540, 840]]], ['s:PMCB Unit 2|PMCB Unit 6', [[540, 840], [380, 840]]],
    ['s:PMCB Unit 6|LBS Unit 11', [[380, 840], [260, 840]]], ['a:LBS Unit 11|PMCB Unit 6', [[260, 840], [180, 840]]],
    ['b:3909', [[1000, 760], [1000, 790]]], ['s:OG KAYELI|PMCB Unit 18', [[1000, 790], [1000, 840], [1100, 840]]], ['s:OG KAYELI|PMCB Unit 17', [[1040, 840], [1040, 890], [1110, 890]]],
    ['s:PMCB Unit 18|SW36647', [[1100, 840], [1220, 840]]], ['a:SW36647|PMCB Unit 18', [[1220, 840], [1330, 840]]], ['a:PMCB Unit 17|OG KAYELI', [[1110, 890], [1250, 890]]],
    ['b:3837', [[300, 560], [300, 610]]], ['a:SW36039|b:3837', [[300, 610], [300, 650]]], ['b:3837', [[400, 560], [400, 610]]], ['a:SW36034|b:3837', [[400, 610], [400, 650]]]
  ];
  /* saklar: label, x, y, sisi teks (r kanan, l kiri, c atas-bawah) */
  var SL_S = [['SW36112', 250, 112, 'r'], ['OG WAPREA (GI NAMLEA)', 90, 176, 'r'], ['PMCB WAIMITING', 90, 280, 'r'], ['SW36082', 90, 380, 'r'], ['RECLOSER WAILIANG', 90, 480, 'r'], ['RECLOSER WAPLAU', 90, 580, 'r'],
    ['SW35940', 190, 176, 'r'], ['SW36058', 290, 176, 'r'], ['SW36055', 390, 176, 'r'], ['SW36057', 490, 176, 'r'],
    ['SW36047', 610, 330, 'l'], ['INC EXPRESS 2', 680, 330, 'r'], ['INC EXPRESS 1', 920, 330, 'r'], ['SW36030', 800, 360, 'k'],
    ['SW36070', 730, 392, 'l'], ['SW36072', 880, 392, 'r'], ['SW36064', 835, 392, 'l'], ['PMCB KOTA BAWAH', 700, 480, 'c'], ['SW36035', 500, 530, 'r'],
    ['LBS BTN', 880, 445, 'r'], ['RECLOSER JAMILU', 880, 500, 'l'], ['SW36348', 880, 565, 'l'], ['SW36651', 920, 600, 'c'], ['LBS WAEBABI', 1000, 600, 'c'],
    ['LBS WABLOY', 780, 662, 'c'], ['SW36077', 880, 730, 'r'], ['INC MESIN PLTD MAKO', 740, 736, 'r'], ['SW36566', 840, 760, 'kb'],
    ['SW36456', 640, 790, 'r'], ['PMCB Unit 2', 540, 840, 'c'], ['PMCB Unit 6', 380, 840, 'c'], ['LBS Unit 11', 260, 840, 'c'],
    ['OG KAYELI', 1000, 790, 'r'], ['PMCB Unit 18', 1100, 840, 'c'], ['SW36647', 1220, 840, 'c'], ['PMCB Unit 17', 1110, 890, 'c'],
    ['SW36031', 190, 530, 'r'], ['SW36033', 460, 530, 'l'], ['SW36039', 300, 610, 'r'], ['SW36034', 400, 610, 'r']];
  var SL_T = [['s:OG WAPREA (GI NAMLEA)|PMCB WAIMITING', 90, 230], ['s:PMCB WAIMITING|SW36082', 90, 330], ['s:SW36082|RECLOSER WAILIANG', 90, 430], ['s:RECLOSER WAILIANG|RECLOSER WAPLAU', 90, 530],
    ['a:RECLOSER WAPLAU|RECLOSER WAILIANG', 90, 630], ['s:SW36058|SW36047', 450, 270], ['s:SW36070|SW36033', 620, 440], ['s:SW36064|PMCB KOTA BAWAH', 770, 480], ['s:PMCB KOTA BAWAH|SW36035', 600, 480],
    ['s:SW36072|RECLOSER JAMILU', 880, 418], ['s:RECLOSER JAMILU|SW36348', 880, 532], ['s:SW36348|SW36077', 880, 690],
    ['s:SW36456|PMCB Unit 2', 595, 840], ['s:PMCB Unit 2|PMCB Unit 6', 425, 840], ['s:PMCB Unit 6|LBS Unit 11', 320, 840], ['a:LBS Unit 11|PMCB Unit 6', 215, 840],
    ['s:OG KAYELI|PMCB Unit 18', 1070, 840], ['s:PMCB Unit 18|SW36647', 1160, 840], ['a:SW36647|PMCB Unit 18', 1280, 840], ['a:PMCB Unit 17|OG KAYELI', 1180, 890],
    ['b:3837', 250, 582], ['a:SW36039|b:3837', 300, 646], ['a:SW36034|b:3837', 400, 646]];
  /* nama penyulang di gambar: teks, x, y, segmen pewarna, perataan */
  var SL_F = [['Waprea', 90, 708, 'a:RECLOSER WAPLAU|RECLOSER WAILIANG', 'middle'], ['Express PLTD', 198, 250, 's:SW35940|SW36031', 'start'], ['Lala', 560, 264, 's:SW36058|SW36047', 'start'],
    ['Express 2', 560, 239, 's:SW36055|INC EXPRESS 2', 'start'], ['Express 1', 560, 214, 's:SW36057|INC EXPRESS 1', 'start'], ['Kota Atas', 480, 432, 's:SW36070|SW36033', 'start'],
    ['Kota Bawah', 520, 472, 's:PMCB KOTA BAWAH|SW36035', 'start'], ['Siahoni', 892, 476, 's:SW36072|RECLOSER JAMILU', 'start'], ['Savana', 892, 712, 's:SW36348|SW36077', 'start'],
    ['Waegeren', 470, 872, 's:PMCB Unit 2|PMCB Unit 6', 'middle'], ['Kayeli', 1300, 870, 'a:SW36647|PMCB Unit 18', 'middle']];
  var SL_N = [];
  var SL_G = [['PLTD Sewa', 250, 72, 'start', 268], ['PLTD Mako', 740, 700, 'end', 722]];
  function slNm(lb){ return NAMA[lb] || lb.replace(' (GI NAMLEA)', '').replace('RECLOSER ', 'REC ').replace('INC MESIN PLTD MAKO', 'INC MESIN'); }
  function sldSeg(){ /* akar segmen per simpul gambar */
    var p = new Int32Array(D.nn); for (var i = 0; i < D.nn; i++) p[i] = i;
    var f = function(a){ while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; };
    D.e.forEach(function(e){ var a = f(e[0]), b = f(e[1]); if (a !== b) p[b] = a; });
    var R = new Int32Array(D.nn); for (i = 0; i < D.nn; i++) R[i] = f(i); return R;
  }
  function sides(R, x){ if (x.indexOf('n:') === 0) return [R[+x.slice(2)]]; if (x.indexOf('b:') === 0) { var d = elDraw(+x.slice(2)); return d >= 0 ? [R[d]] : []; } var j = swIdx(x); return j < 0 ? [] : D.s[j].n.map(function(n){ return R[n]; }); }
  function specSeg(R, sp){
    if (sp.indexOf('b:') === 0 || sp.indexOf('n:') === 0) return sides(R, sp)[0];
    var ab = sp.slice(2).split('|'), A = sides(R, ab[0]), B = sides(R, ab[1]);
    var c = A.filter(function(r){ return sp[0] === 's' ? B.indexOf(r) >= 0 : B.indexOf(r) < 0; });
    if (c.length !== 1 && window.console) console.warn('SLD: segmen tidak tunggal', sp, c);
    return c.length ? c[0] : -1;
  }
  function buildSLD(){
    var R = sldSeg(), segN = {}, segE = {}, segT = {};
    for (var i = 0; i < D.nn; i++) (segN[R[i]] = segN[R[i]] || []).push(i);
    D.e.forEach(function(e){ if (e[3] >= 0) (segE[R[e[0]]] = segE[R[e[0]]] || []).push(e[3]); });
    D.t.forEach(function(t, k){ (segT[R[t.n]] = segT[R[t.n]] || []).push(k); });
    var svg = q('.scw-sld'), g = svg.querySelector('g'); while (g.firstChild) g.removeChild(g.firstChild);
    var TB = SISTEM.sld === 'data' ? D.sld : {B:SL_B, L:SL_L, S:SL_S, T:SL_T, F:SL_F, G:SL_G, N:SL_N};
    if (SISTEM.sld === 'data') { svg.setAttribute('viewBox', '0 0 ' + TB.W + ' ' + TB.H); sldZoom(); }
    var S = {R:R, segN:segN, segE:segE, segT:segT, lines:[], bus:[], sw:[], tr:[], fl:[], gen:[]};
    txt(g, 20, 26, 'SLD skematik ' + SISTEM.nama, {'font-size':15, 'font-weight':700, fill:'#132C42'});
    txt(g, 20, 44, '■ kubikel/saklar · ● P PMCB, L LBS, R recloser · isi hitam = tertutup, putih tepi merah = terbuka, tepi kuning = berbeda dari normal · putus-putus abu = padam · klik simbol untuk manuver', {'font-size':10.5, fill:'#4b5b6b'});
    var gx = el('g', {}, g);
    (TB.X || []).forEach(function(b){ el('rect', {x:b[0], y:b[1], width:b[2], height:b[3], rx:4, fill:'#e9ecef', stroke:'#8a96a3', 'stroke-width':1.4}, gx);
      var tt = txt(gx, b[0] + b[2] / 2, b[1] - 8, b[4], {'font-size':13, 'font-weight':700, 'text-anchor':'middle', fill:'#C00000'}); tt.setAttribute('text-decoration', 'underline'); });
    var gl = el('g', {fill:'none', 'stroke-linejoin':'round', 'stroke-linecap':'round'}, g), gb = el('g', {}, g), gt = el('g', {}, g), gs = el('g', {}, g);
    TB.L.forEach(function(L){ var r = specSeg(R, L[0]); S.lines.push({r:r, bus:L[0].indexOf('b:') === 0, el:el('polyline', {points:L[1].map(function(p){ return p.join(','); }).join(' '), 'stroke-width':3.2}, gl)}); });
    TB.B.forEach(function(b){ var d = typeof b[0] === 'string' ? +b[0].slice(2) : elDraw(b[0]); S.bus.push({r:d >= 0 ? R[d] : -1, el:el('line', {x1:b[1], y1:b[3], x2:b[2], y2:b[3], 'stroke-width':7, 'stroke-linecap':'round'}, gb)});
      if (b[4]) txt(gb, b[5], b[6], b[4], {'font-size':12, 'font-weight':700, fill:'#216279', 'text-anchor':SISTEM.sld === 'data' ? 'end' : 'start'}); });
    TB.F.forEach(function(f){ var o = {'font-size':10.5, 'font-weight':700, 'text-anchor':f[4]}; if (f[5]) o.transform = 'rotate(' + f[5] + ' ' + f[1] + ' ' + f[2] + ')'; S.fl.push({r:specSeg(R, f[3]), el:txt(gt, f[1], f[2], f[0], o)}); });
    TB.N.forEach(function(n){ txt(gt, n[1], n[2], n[0], {'font-size':8.8, fill:'#6b7a8a', 'text-anchor':'middle'}); });
    TB.T.forEach(function(t){ var r = specSeg(R, t[0]), tg = el('g', {}, gt);
      var bg = el('rect', {x:t[1] - 23, y:t[2] - 7.5, width:46, height:15, rx:7.5, stroke:'#fff', 'stroke-width':1.5}, tg);
      S.tr.push({r:r, bg:bg, t:txt(tg, t[1], t[2] + 3.5, '', {'font-size':8.6, 'text-anchor':'middle'})}); });
    TB.G.forEach(function(G){ var gg = el('g', {}, gt);
      el('circle', {cx:G[1], cy:G[2], r:12, fill:'#fff', stroke:'#1f2a37', 'stroke-width':2}, gg);
      txt(gg, G[1], G[2] + 4, 'G', {'font-size':11, 'font-weight':700, 'text-anchor':'middle'});
      var src = -1; D.src.forEach(function(s, k){ if (s.nm === G[0]) src = k; });
      S.gen.push({src:src, t1:txt(gg, G[4], G[2] - 3, '', {'font-size':10, 'font-weight':700, 'text-anchor':G[3], fill:'#132C42'}), t2:txt(gg, G[4], G[2] + 10, '', {'font-size':9.5, 'font-weight':700, 'text-anchor':G[3]})}); });
    TB.S.forEach(function(w){ var i = swIdx(w[0]); if (i < 0) return; var s = D.s[i], x = w[1], y = w[2], sd = w[3], bul = s.k === 'PMCB' || s.k === 'LBS' || s.k === 'REC';
      var G = el('g', {'class':'ssw', 'data-si':i, tabindex:0, role:'button', 'aria-label':label(s)}, gs);
      el('title', {}, G).textContent = label(s) + ' · klik untuk buka/tutup';
      var o = {i:i, g:G};
      o.ring = el('circle', {cx:x, cy:y, r:14, fill:'none', 'stroke-width':3}, G);
      o.body = bul ? el('circle', {cx:x, cy:y, r:8.5, 'stroke-width':2}, G) : el('rect', {x:x - 7, y:y - 7, width:14, height:14, 'stroke-width':2}, G);
      if (bul) o.ch = txt(G, x, y + 3.6, {PMCB:'P', LBS:'L', REC:'R'}[s.k], {'font-size':9.5, 'font-weight':700, 'text-anchor':'middle'});
      el('rect', {'class':'hit', x:x - 13, y:y - 13, width:26, height:26}, G);
      if (sd === 'vd' || sd === 'vu') { var nmV = (TB.lbl && TB.lbl[i]) || slNm(s.lb), yv = sd === 'vd' ? y + 12 : y - 12, an = sd === 'vd' ? 'start' : 'end';
        txt(G, x - 13, yv, nmV, {'font-size':8.6, 'font-weight':700, 'text-anchor':an, fill:'#132C42', transform:'rotate(90 ' + (x - 13) + ' ' + yv + ')'});
        o.mw = txt(G, x + 12, y + 3, '', {'font-size':8.2, 'font-weight':700, 'text-anchor':'start'});
        S.sw.push(o); return; }
      var a = sd === 'l' ? 'end' : sd === 'r' ? 'start' : 'middle', dx = sd === 'l' ? -12 : sd === 'r' ? 12 : 0;
      var y1 = sd === 'cb' ? y + 24 : sd === 'c' ? y - 13 : sd === 'k' ? y - 14 : sd === 'kb' ? y + 22 : y - 2, y2 = sd === 'cb' ? y + 35 : sd === 'c' ? y + 22 : sd === 'k' ? y - 25 : sd === 'kb' ? y + 33 : y + 10;
      if (sd === 'k') { var tmp = y1; y1 = y2; y2 = tmp; }
      txt(G, x + dx, y1, (TB.lbl && TB.lbl[i]) || ((sd === 'k' || sd === 'kb' ? 'Kopel ' : '') + slNm(s.lb)), {'font-size':9.5, 'font-weight':700, 'text-anchor':a, fill:'#132C42'});
      o.mw = txt(G, x + dx, y2, '', {'font-size':9, 'font-weight':700, 'text-anchor':a});
      S.sw.push(o); });
    SLD = S;
  }
  function segInfo(r){ /* label pemasok, loop, tegangan terendah, pembebanan tertinggi */
    var S = SLD, fi = -1, loop = false, vmin = Infinity, lmax = 0;
    (S.segN[r] || []).forEach(function(n){ var l = res.lab[n]; if (l >= 0) { if (fi < 0) fi = l; else if (l !== fi) loop = true; var v = pf.v[n]; if (v < vmin) vmin = v; } });
    (S.segE[r] || []).forEach(function(k){ var I = pf.I[k]; if (!isNaN(I)) lmax = Math.max(lmax, I / D.ln[k].ith * 100); });
    return {fi:fi, loop:loop, vmin:vmin, lmax:lmax};
  }
  function segCol(r, bus){
    if (r < 0) return DEAD; var s = segInfo(r); if (s.fi < 0) return DEAD; if (s.loop && !bus) return LOOP;
    if (mode === 'v') return isFinite(s.vmin) ? vcol(s.vmin) : '#132C42';
    if (mode === 'l') return bus || !(SLD.segE[r] || []).length ? '#132C42' : lcolr(s.lmax);
    return bus ? '#132C42' : lcol(s.fi);
  }
  function paintSLD(){
    if (!SLD) buildSLD(); var S = SLD, info = {};
    var live = function(r){ if (!(r in info)) info[r] = r >= 0 ? segInfo(r).fi >= 0 : false; return info[r]; };
    S.lines.forEach(function(L){ var on = live(L.r); L.el.setAttribute('stroke', segCol(L.r, L.bus)); L.el.setAttribute('stroke-dasharray', on ? '' : '7 5');
      L.el.setAttribute('opacity', hlF >= 0 && segInfo(L.r).fi !== hlF ? .25 : 1); });
    S.bus.forEach(function(b){ b.el.setAttribute('stroke', live(b.r) ? '#132C42' : '#9aa5b1'); });
    S.fl.forEach(function(f){ f.el.setAttribute('fill', live(f.r) ? segCol(f.r) : '#9aa5b1'); });
    S.tr.forEach(function(t){ var ks = S.segT[t.r] || [], on = live(t.r);
      t.t.textContent = ks.length + ' trafo'; t.t.setAttribute('fill', on ? '#132C42' : '#9aa5b1'); t.bg.setAttribute('fill', on ? '#e3edf3' : '#f1f3f5'); });
    S.gen.forEach(function(G){ var sr = D.src[G.src]; if (!sr) return; var c = DMP[sr.nm] || {}, gv = pf.gen[G.src], op = sr.gens.filter(function(x){ return x.op; }).length, lebih = c.dmp && gv > c.dmp;
      G.t1.textContent = /^GI /.test(sr.nm) ? sr.nm.replace(/^GI [A-Za-z ]+ (Trafo \d)$/, '$1') + ' · ' + fx(sr.gens[0].sn, 0) + ' MVA' : sr.nm + ' (' + op + '/' + sr.gens.length + ' unit)';
      G.t2.textContent = isNaN(gv) ? 'tidak memasok' : fx(gv, 2) + ' MW' + (c.dmp ? ' · DMP ' + fx(c.dmp, 3) + ' MW' + (lebih ? ' ⚠' : '') : '');
      G.t2.setAttribute('fill', lebih ? '#b42318' : '#0A6EB4'); });
    S.sw.forEach(function(o){ var i = o.i, s = D.s[i], on = !!st[i], ch = st[i] !== st0[i], ada = s.n.some(function(n){ return res.lab[n] >= 0; });
      o.body.setAttribute('fill', on ? '#111' : '#fff'); o.body.setAttribute('stroke', on ? '#111' : '#b42318');
      if (o.ch) o.ch.setAttribute('fill', on ? '#fff' : '#b42318');
      o.ring.setAttribute('stroke', i === selI ? '#0C9CB4' : ch ? '#FFC000' : 'none');
      var v = on && ada ? SincalPF.swP(D, st, pf, i) : NaN;
      o.mw.textContent = !on ? 'terbuka' : !ada ? 'padam' : isNaN(v) ? 'loop' : fx(Math.abs(v), 2) + ' MW';
      o.mw.setAttribute('fill', !on ? '#b42318' : !ada ? '#9aa5b1' : '#0A6EB4'); });
  }
  /* SLD besar (tata letak dari data): lebar svg = skala x lebar gambar; geser dengan seret, roda + Ctrl untuk zoom */
  var sldZ = 0;
  function sldZoom(k, cx, cy){
    var w = q('.scw-sldw'), svg = q('.scw-sld'); if (!w || !D || !D.sld) return;
    var fit = Math.max(.2, (w.clientWidth || 900) / D.sld.W);
    if (!sldZ || k === 'fit') sldZ = fit;
    var old = sldZ;
    if (k === 'in') sldZ = Math.min(1.6, sldZ * 1.4); else if (k === 'out') sldZ = Math.max(fit, sldZ / 1.4);
    if (cx === undefined) { cx = w.clientWidth / 2; cy = w.clientHeight / 2; }
    var sx = (w.scrollLeft + cx) / old, sy = (w.scrollTop + cy) / old;
    svg.style.width = Math.round(D.sld.W * sldZ) + 'px'; svg.style.minWidth = '0';
    w.scrollLeft = sx * sldZ - cx; w.scrollTop = sy * sldZ - cy;
  }
  function gantiView(v){
    view = v; sec.querySelectorAll('[data-v]').forEach(function(b){ var on = b.getAttribute('data-v') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    q('.scw-mapw[data-p="0"]').hidden = v !== 'geo'; q('.scw-sldw').hidden = v !== 'sld'; var zb = q('.scw-sldzb'); if (zb) zb.hidden = v !== 'sld';
    sec.querySelectorAll('.scw-geo-only').forEach(function(b){ b.hidden = v !== 'geo'; });
    if (v === 'sld') paintSLD(); else requestAnimationFrame(function(){ PN.forEach(function(P){ if (P.vb) setVB(P); else fit(P); }); });
  }

  /* ---------- panel ---------- */
  function legenda(){
    var L = q('.scw-leg');
    if (mode === 'v') L.innerHTML = '<b>Tegangan simpul 20 kV (hasil hitung)</b>' + VCOL.map(function(x){ return '<div><i style="background:' + x[1] + '"></i>' + x[2] + '</div>'; }).join('') + '<div><i style="background:' + DEAD + '"></i>padam</div>';
    else if (mode === 'l') L.innerHTML = '<b>Arus saluran terhadap KHA</b>' + LCOL.map(function(x){ return '<div><i style="background:' + x[1] + '"></i>' + x[2] + '</div>'; }).join('') + '<div><i style="background:' + DEAD + '"></i>padam</div>';
    else L.innerHTML = '';
  }

  /* ---------- panel samping ---------- */
  function panel(){
    if (!pf) return;
    var nFi = D.f.filter(function(f){ return st[f.s]; }).length, tot = D.t.length;
    q('.scw-stats').innerHTML =
      '<div class="scw-st"><b>' + fx(pf.ptr, 2) + ' MW</b>Beban terlayani<small>' + fx(pf.pdead, 2) + ' MW padam</small></div>' +
      '<div class="scw-st ' + (pf.ndead ? 'scw-warn' : '') + '"><b>' + pf.ndead + '</b>Trafo padam<small>dari ' + tot + ' trafo</small></div>' +
      '<div class="scw-st ' + (pf.vmin < 90 ? 'scw-warn' : '') + '"><b>' + kv(pf.vmin) + '</b>Tegangan terendah<small>' + (pf.vat >= 0 ? esc(D.t[pf.vat].nm) : '–') + '</small></div>' +
      '<div class="scw-st ' + (pf.lmax > 100 ? 'scw-warn' : '') + '"><b>' + fx(pf.lmax, 0) + '%</b>Beban saluran maks<small>terhadap KHA</small></div>' +
      '<div class="scw-st"><b>' + fx(pf.loss * 1000, 0) + ' kW</b>Susut saluran<small>' + fx(pf.loss / (pf.ptr + pf.loss) * 100, 1) + '% dari kirim</small></div>' +
      '<div class="scw-st ' + (res.conf.length ? 'scw-warn' : '') + '"><b>' + res.conf.length + '</b>Titik paralel</div>';
    q('.scw-alerts').innerHTML = (res.conf.length ? res.conf.map(function(c){ return '<div class="scw-al"><b>Paralel atau loop:</b> ' + esc(lname(c.a)) + ' ↔ ' + esc(lname(c.b)) + '. Dua pasokan bertemu tanpa titik buka.<br><button type="button" data-go="' + c.n + '">Lihat lokasi</button></div>'; }).join('') : '<div class="scw-al ok">Tidak ada paralel antar penyulang (radial).</div>') +
      (pf.ok ? '' : '<div class="scw-al">Perhitungan aliran daya tidak konvergen. Periksa konfigurasi.</div>') +
      D.src.map(function(sr, i){ var c = DMP[sr.nm], g = pf.gen[i]; if (!c || !c.dmp || !(g > c.dmp)) return '';
        return '<div class="scw-al"><b>Beban ' + esc(sr.nm) + ' melebihi DMP:</b> ' + fx(g, 2) + ' MW dari DMP ' + fx(c.dmp, 3) + ' MW (lebih ' + fx(g - c.dmp, 2) + ' MW). Pada kondisi nyata pembangkit tidak mampu memikul beban ini.</div>'; }).join('');
    /* pembanding SINCAL */
    var b0 = pf0 || pf, diffV = 0, n = 0, mx = 0;
    for (var k in D.nu) { var v = (pf0 || pf).v[+k]; if (!isNaN(v)) { var dd = Math.abs(v - D.nu[k]); diffV += dd; n++; if (dd > mx) mx = dd; } }
    var sv = Infinity; for (var k2 in D.nu) if (D.nu[k2] > 1 && D.nu[k2] < sv) sv = D.nu[k2];
    var ubah = st.some(function(x, i){ return x !== st0[i]; });
    if (!D.meta.lf) q('.scw-cmp').innerHTML = '<b>Hasil hitung kondisi normal</b><table>' +
      '<tr><td>Tegangan terendah</td><td>' + kv(b0.vmin, 3) + (b0.vat >= 0 ? ' · ' + esc(D.t[b0.vat].nm) : '') + '</td></tr>' +
      '<tr><td>Beban total</td><td>' + fx(b0.ptr, 2) + ' MW</td></tr>' +
      '<tr><td>Susut saluran</td><td>' + fx(b0.loss * 1000, 0) + ' kW</td></tr></table>' +
      '<div style="margin-top:6px;color:var(--mut)">File SINCAL ini tanpa hasil aliran daya, jadi tidak ada pembanding SINCAL.' + (ubah ? ' Kartu di atas peta menunjukkan hasil setelah manuver.' : '') + '</div>';
    else q('.scw-cmp').innerHTML = '<b>Hasil hitung vs SINCAL (kondisi normal)</b><table>' +
      '<tr><td>Tegangan terendah</td><td>' + kv(b0.vmin, 3) + ' · SINCAL ' + kv(sv, 3) + '</td></tr>' +
      '<tr><td>Selisih tegangan rata-rata</td><td>' + kv(diffV / (n || 1), 3) + '</td></tr>' +
      '<tr><td>Selisih tegangan terbesar</td><td>' + kv(mx, 3) + '</td></tr>' +
      '<tr><td>' + (SISTEM.id === 'ambon' ? 'Pasokan trafo GI SINCAL' : 'Pembangkitan SINCAL') + '</td><td>' + fx(D.meta.sincal.pgen, 2) + ' MW</td></tr></table>' +
      (SISTEM.normal ? '<div style="margin-top:6px;color:var(--mut)">Kondisi normal web memakai pola operasi normal yang ditetapkan pengguna (' + Object.keys(SISTEM.normal).map(function(k){ return k + (SISTEM.normal[k] ? ' tutup' : ' buka'); }).join(', ') + '), berbeda dari status saklar di file SINCAL; selisih terhadap SINCAL ikut terpengaruh.</div>' : '') +
      (ubah ? '<div style="margin-top:6px;color:var(--mut)">Kartu di atas peta menunjukkan hasil setelah manuver.</div>' : '');
    var cnt = D.f.map(function(){ return 0; }).concat(D.src.map(function(){ return 0; }));
    res.tr.forEach(function(l){ if (l >= 0) cnt[l]++; });
    var ORD = ['GH PLTD Sewa', 'GH Kota', 'GH PLTD Namlea', 'GH PLTD Mako']; var gis = []; D.f.forEach(function(f){ if (gis.indexOf(f.gi) < 0) gis.push(f.gi); }); gis.sort(function(a, b){ return (ORD.indexOf(a) + 99) % 99 - (ORD.indexOf(b) + 99) % 99; });
    var openGI = sec.__giOpen || (sec.__giOpen = {});
    if (SISTEM.ana) q('.scw-feeders').innerHTML = anaPenyulang(gis);
    else q('.scw-feeders').innerHTML = gis.map(function(g){ var idx = []; D.f.forEach(function(f, i){ if (f.gi === g) idx.push(i); }); var nIn = idx.filter(function(i){ return st[D.f[i].s]; }).length;
      return '<li class="scw-gi"><details data-gi="' + esc(g) + '"' + (openGI[g] === false ? '' : ' open') + '><summary>' + esc(g) + ' <span>' + nIn + '/' + idx.length + ' masuk</span></summary><ul>' + idx.map(function(i){ var f = D.f[i]; return '<li class="scw-fd ' + (st[f.s] ? '' : 'off') + ' ' + (hlF === i ? 'hl' : '') + '" data-f="' + i + '"><span class="scw-sq" style="background:' + f.c + '"></span><span>' + esc(f.nm) + '<small>' + esc(NAMA[f.sw] ? NAMA[f.sw] + ' (' + f.sw + ')' : f.sw) + ' ' + (st[f.s] ? 'masuk' : 'lepas') + '</small></span><span class="n">' + cnt[i] + ' trafo</span></li>'; }).join('') + '</ul></details></li>'; }).join('');
    q('.scw-gens').innerHTML = D.src.map(function(s, i){ var op = s.gens.filter(function(g){ return g.op; }), cap = op.reduce(function(a, g){ return a + g.sn; }, 0), p = s.gens.reduce(function(a, g){ return a + g.P; }, 0);
      var on = res.lab[s.o[0]] >= 0, c = DMP[s.nm] || {}, g = pf.gen[i], lebih = c.dmp && g > c.dmp;
      var bb = isNaN(g) ? '' : '<small style="display:block;font-size:11.5px;font-weight:700;color:' + (lebih ? '#b42318' : '#0A6EB4') + '">Beban ' + fx(g, 2) + ' MW' + (c.dmp ? ' · DMP ' + fx(c.dmp, 3) + ' MW (' + fx(g / c.dmp * 100, 0) + '%)' + (lebih ? ' ⚠' : '') : '') + '</small>';
      return '<li class="scw-gh"><span>' + esc(s.nm) + bb + '<small style="display:block;color:var(--mut);font-size:11.5px">' + (/^GI /.test(s.nm) ? 'Trafo 150/20 kV ' + fx(cap, 0) + ' MVA' + (isNaN(g) ? '' : ' (' + fx(g / cap * 100, 0) + '%)') + (D.meta.lf ? ' · SINCAL ' + fx(p, 2) + ' MW' : '') : op.length + '/' + s.gens.length + ' unit · ' + fx(cap, 1) + ' MVA' + (D.meta.lf ? ' · SINCAL ' + fx(p, 2) + ' MW' : '')) + '</small></span><span class="c">' + cnt[nF() + i] + ' trafo langsung</span></li>'; }).join('');
    if (SISTEM.gen && SISTEM.ana) accSet('gen', D.src.map(function(s, i){ var g = pf.gen[i], c = DMP[s.nm] || {}; return s.nm + ' ' + (isNaN(g) ? '–' : fx(g, 2) + ' MW') + (c.dmp && g > c.dmp ? ' ⚠' : ''); }).join(' · '));
    var mati = []; D.t.forEach(function(t, i){ if (res.tr[i] < 0) mati.push(i); });
    q('.scw-trn').textContent = '(' + mati.length + ')';
    q('.scw-trs').innerHTML = mati.length ? mati.map(function(i){ var t = D.t[i]; return '<li class="scw-tr" data-t="' + i + '"><span>' + esc(t.nm) + ' · ' + t.kva + ' kVA</span><span class="scw-dead">' + esc(t.z) + '</span></li>'; }).join('') : '<li class="scw-note">Tidak ada.</li>';
    var low = []; D.t.forEach(function(t, i){ var v = pf.v[t.n]; if (res.tr[i] >= 0 && v < 90) low.push([i, v]); }); low.sort(function(a, b){ return a[1] - b[1]; });
    q('.scw-tvn').textContent = '(' + low.length + ')';
    if (SISTEM.ana) { accSet('tr', mati.length + ' padam · ' + low.length + ' di bawah 18 kV'); accSet('cmp', 'selisih tegangan rata-rata ' + kv(diffV / (n || 1), 3) + ' · terbesar ' + kv(mx, 3)); }
    q('.scw-tvs').innerHTML = low.length ? low.map(function(x){ var t = D.t[x[0]]; return '<li class="scw-tr" data-t="' + x[0] + '"><span>' + esc(t.nm) + ' · ' + esc(t.z) + '</span><span class="scw-dead">' + kv(x[1]) + '</span></li>'; }).join('') : '<li class="scw-note">Tidak ada.</li>';
  }
  function renderLog(){
    q('.scw-log').innerHTML = hist.map(function(h){ return '<li><b>' + esc(h.lb) + '</b> ' + (h.to ? 'DITUTUP' : 'DIBUKA') + (h.fx.length ? h.fx.map(function(t){ return '<span class="fx">' + esc(t) + '</span>'; }).join('') : '<span class="fx">Tidak ada perubahan pasokan.</span>') + '</li>'; }).join('');
    if (SISTEM.dd) ddSync();
    if (SISTEM.ana) accSet('log', hist.length ? hist.length + ' langkah manuver' : 'belum ada manuver');
  }
  function showSel(i){
    if (L3I[i] != null && view === 'geo') return showGrp(L3I[i]);
    var s = D.s[i], sides = pemasok(s);
    var fh = s.f >= 0 ? ' · kepala penyulang ' + esc(D.f[s.f].nm) + ' (' + esc(D.f[s.f].gi) + ')' : '';
    var v = Math.max(pf.v[s.n[0]] || 0, pf.v[s.n[1]] || 0);
    q('.scw-sel').innerHTML = '<div class="t">' + esc(nmSw(s)) + '</div><div class="m">' + esc(KN[s.k] || s.k) + (s.inc ? ' incoming' : '') + (s.z ? ' · zona ' + esc(s.z) : '') + fh + '</div>' +
      '<div style="margin-top:6px">Status: <b>' + (st[i] ? 'Tertutup' : 'Terbuka') + '</b>' + (st[i] !== st0[i] ? ' · <span class="scw-dead" style="color:#b58a00">berbeda dari normal</span>' : '') + '<br>Dipasok: ' + (sides.length ? esc(sides.join(', ')) : 'tidak bertegangan') + (v ? '<br>Tegangan: ' + kv(v, 3) : '') + '</div>' +
      '<div class="scw-row"><button type="button" data-leg="' + i + '">' + (st[i] ? 'Buka' : 'Tutup') + '</button><button type="button" data-zoomsw="' + i + '">Perbesar</button></div>';
  }
  function showTr(i){
    var t = D.t[i], f = res.tr[i], v = pf.v[t.n], v0 = D.nu[t.n];
    q('.scw-sel').innerHTML = '<div class="t">Trafo ' + esc(t.nm) + '</div><div class="m">' + t.kva + ' kVA · zona ' + esc(t.z) + ' · beban skenario ' + fx(t.P * 1000, 1) + ' kW</div>' +
      '<div style="margin-top:6px">Dipasok: <b>' + (f >= 0 ? esc(lname(f)) : 'padam') + '</b><br>Tegangan sisi 20 kV: ' + (f >= 0 ? kv(v, 3) : '–') + (v0 != null ? ' · SINCAL normal ' + kv(v0, 3) : '') + (t.lfL != null ? '<br>Pembebanan trafo (SINCAL): ' + fx(t.lfL, 1) + '%' : '') + '</div>';
  }
  function toggle(i){
    st[i] = st[i] ? 0 : 1; selI = i;
    run({i:i, to:st[i], lb:label(D.s[i])}); showSel(i);
  }

  /* ---------- tampilan ---------- */

  /* ---------- tampilan per panel ---------- */
  function rect(P){ return P.svg.getBoundingClientRect(); }
  function fitW(P){ var R = rect(P); if (!R.width || !R.height) return P.full.w; var ar = R.width / R.height; return P.full.w / P.full.h > ar ? P.full.w : P.full.h * ar; }
  function clampVB(P){ var vb = P.vb, full = P.full;
    if (vb.w >= full.w) vb.x = (full.w - vb.w) / 2; else vb.x = Math.min(Math.max(vb.x, 0), full.w - vb.w);
    if (vb.h >= full.h) vb.y = (full.h - vb.h) / 2; else vb.y = Math.min(Math.max(vb.y, 0), full.h - vb.h); }
  function skala(P){ /* simbol di peta geografis tetap berukuran sama di layar */
    if (!P.vb) return; var R = rect(P); if (!R.width) return;
    var s = P.vb.w / R.width * GPX / 11;
    var ghK = Math.min(1, (R.width - 80) / 420); /* kotak GH diperkecil di layar sempit */
    P.scl.forEach(function(o){ o.g.setAttribute('transform', 'translate(' + o.x + ',' + o.y + ') scale(' + (o.gh ? s * ghK : s).toFixed(4) + ')'); });
    /* panah: jarak antarpanah minimal ±90 px di layar; panah tengah tampil bila salurannya cukup panjang di layar */
    var lv = Math.max(0, Math.ceil(Math.log2(90 * P.vb.w / R.width / ARRG)));
    P.arrG.forEach(function(a){ a.g.style.display = a.lv >= lv ? '' : 'none'; });
    if (SISTEM.id === 'ambon' && P.gh) { /* nama GH seperti simbol LBS/PMCB: tampil bila tidak bertumpuk di layar (makin diperbesar makin banyak) */
      var kk = GPX / 11, kotak = [], sp = P.gh.map(function(h){ var px = (h.x - P.vb.x) / P.vb.w * R.width, py = (h.y - P.vb.y) / P.vb.h * R.height; kotak.push([px - 7, py - 7, px + 7, py + 7]); return [px, py]; });
      P.gh.forEach(function(h, j){
        var px = sp[j][0], py = sp[j][1], r = [px + h.lx0 * kk - 2, py - h.lh * kk - 2, px + h.lx1 * kk + 2, py + h.lh * kk + 2];
        var ok = h.open || !kotak.some(function(o, m){ return m !== j && r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]; });
        h.lbl.style.display = ok ? '' : 'none'; if (ok) kotak.push(r); });
    }
    var srcOff = false;
    (P.gh || []).forEach(function(h, j){ h.det.style.display = h.open ? '' : 'none'; h.cr.setAttribute('stroke', h.open ? '#FFC000' : '#fff'); h.cr.setAttribute('stroke-width', h.open ? 2.6 : 1.4);
      if (!h.open) return; if (j === 0) srcOff = true; /* kotak dipindah/ digeser bila terpotong tepi layar */
      var px = (h.x - P.vb.x) / P.vb.w * R.width, k = GPX / 11 * ghK, wl = (h.bx0 + h.bw) * k, f;
      if (px + wl <= R.width - 64) f = 0;                       /* muat di kanan */
      else if (px - wl >= 8) f = -2 * h.bx0 - h.bw;             /* pindah ke kiri */
      else f = Math.round(Math.max(8 - px - h.bx0 * k, R.width - 64 - px - wl) / k); /* geser agar tetap di layar */
      if (f !== h.f) { h.f = f; h.flip.setAttribute('transform', f ? 'translate(' + f + ',0)' : '');
        var e0 = h.bx0 + f, e1 = e0 + h.bw; h.lead.setAttribute('x2', e0 > 0 ? e0 : e1 < 0 ? e1 : 0); } });
    if (P.srcEls && P.srcEls[0]) P.srcEls[0].style.display = srcOff ? 'none' : '';
  }
  function setVB(P){ clampVB(P); P.svg.setAttribute('viewBox', P.vb.x + ' ' + P.vb.y + ' ' + P.vb.w + ' ' + P.vb.h); if (P.k === 0) { skala(P); ubin(P); } }
  function fit(P){ var R = rect(P); if (!R.width || !R.height || !P.full) return; var ar = R.width / R.height, w = P.full.w, h = P.full.h; if (w / h > ar) h = w / ar; else w = h * ar; P.vb = {x:(P.full.w - w) / 2, y:(P.full.h - h) / 2, w:w, h:h}; setVB(P); }
  function minW(P){ return P.k === 0 ? 10 : 160; }
  function zoomAt(P, f, cx, cy){ var vb = P.vb, nw = Math.min(Math.max(vb.w * f, minW(P)), fitW(P)), k = nw / vb.w; vb.x = cx - (cx - vb.x) * k; vb.y = cy - (cy - vb.y) * k; vb.h *= k; vb.w = nw; setVB(P); }
  function toUser(P, ex, ey){ var R = rect(P), vb = P.vb; return [vb.x + (ex - R.left) / R.width * vb.w, vb.y + (ey - R.top) / R.height * vb.h]; }
  function zoomTo(P, r, pad){ var R = rect(P); if (!R.width) return; var ar = R.width / R.height, w = Math.max(r[2] - r[0] + pad * 2, minW(P)), h = r[3] - r[1] + pad * 2; if (w / h > ar) h = w / ar; else w = h * ar; P.vb = {x:(r[0] + r[2]) / 2 - w / 2, y:(r[1] + r[3]) / 2 - h / 2, w:w, h:h}; setVB(P); }
  function padOf(P, base){ return P.k === 0 ? base * 4 : base; }
  function flash(P, r){
    var pad = P.vb ? P.vb.w / 120 : 5, f = el('rect', {'class':'flash', x:r[0] - pad, y:r[1] - pad, width:r[2] - r[0] + 2 * pad, height:r[3] - r[1] + 2 * pad, 'vector-effect':'non-scaling-stroke'}, P.hl);
    setTimeout(function(){ f.remove(); }, 1800);
  }
  function swRect(P, i){ if (P.k === 1) return D.s[i].r; var p = D.geo.s[i]; return [p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1]; }
  function nodeRect(P, n){ var p = confPos(P, n); return p ? [p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1] : null; }
  function lnRect(P, k){ var r = null; (P.byK[k] || []).forEach(function(i){ r = bbox(P.E[i][2], r); }); return r; }
  function fokusSw(i, both){ PN.forEach(function(P){ (P.gh || []).forEach(function(h){ if (h.sw.indexOf(String(i)) >= 0) h.open = true; }); zoomTo(P, swRect(P, i), D.ghS && D.ghS[i] ? 110 : padOf(P, 170)); flash(P, swRect(P, i)); }); }
  function fokusNode(n){ if (view !== 'geo') { gantiView('geo'); return requestAnimationFrame(function(){ fokusNode(n); }); } PN.forEach(function(P){ var r = nodeRect(P, n); if (r) { zoomTo(P, r, padOf(P, 140)); flash(P, r); } }); }
  function center(P, r){ /* geser panel ke kotak r tanpa mengubah skala, kecuali sedang tampil penuh */
    if (!P.vb || P.vb.w >= fitW(P) * .9) return zoomTo(P, r, padOf(P, 160));
    P.vb.x = (r[0] + r[2]) / 2 - P.vb.w / 2; P.vb.y = (r[1] + r[3]) / 2 - P.vb.h / 2; setVB(P);
  }
  var lnkOn = [];
  function sorot(k){ /* sorot saluran k (indeks cabang) di kedua panel */
    lnkOn.forEach(function(x){ x.classList.remove('lnk'); }); lnkOn = [];
    if (k == null || k < 0) return;
    PN.forEach(function(P){ (P.byK[k] || []).forEach(function(i){ var p = P.edgeEls[i]; p.classList.add('lnk'); lnkOn.push(p); }); });
  }
  function showTip(e, h){ tipEl.innerHTML = h; tipEl.style.display = 'block'; tipEl.style.left = Math.min(e.clientX + 14, innerWidth - 310) + 'px'; tipEl.style.top = (e.clientY + 14) + 'px'; }
  function tipMove(P, e, drag, moved){
    if (!siap || (drag && moved > 4)) { tipEl.style.display = 'none'; sorot(null); return; }
    var g = e.target.closest && e.target.closest('.sw');
    if (!g && e.target.hasAttribute && e.target.hasAttribute('data-e')) { var ek = +e.target.getAttribute('data-e'); sorot(P.E[ek][3]); return showTip(e, tipKonduktor(P.E[ek])); }
    sorot(null);
    var g3 = !g && e.target.closest && e.target.closest('[data-l3]');
    if (g3) { var L = L3[+g3.getAttribute('data-l3')]; return showTip(e, '<b>' + esc(L.nm) + '</b><br>LBS 3-way · ' + (L.leg.length + 1) + ' kaki<br>' + L.leg.map(function(j, m){ return 'SW ' + (m + 1) + ': ' + (st[j] ? 'close' : 'open'); }).join(' · ') + ' · kaki ketiga tanpa saklar<br><span style="opacity:.75">klik untuk mengatur tiap kaki</span>'); }
    if (!g) { tipEl.style.display = 'none'; return; }
    var i = +g.getAttribute('data-i'), s = D.s[i], sides = pemasok(s);
    showTip(e, '<b>' + esc(nmSw(s)) + '</b><br>' + esc(KN[s.k] || s.k) + (s.z ? ' · ' + esc(s.z) : '') + '<br>' + (st[i] ? 'Close' : 'Open') + ' · ' + (sides.length ? esc(sides.join(', ')) : 'tidak bertegangan') + '<br><span style="opacity:.75">klik untuk ' + (st[i] ? 'open' : 'close') + '</span>');
  }
  function tipKonduktor(e){
    var L0 = edgeLab(e), fi = L0.fi, h;
    if (L0.loop) return '<b style="color:#ff8a80">Paralel</b><br>' + esc(lname(res.lab[e[0]])) + ' ↔ ' + esc(lname(res.lab[e[1]]));
    if (fi < 0) h = '<b>Padam</b>';
    else h = '<b>' + (fi >= nF() ? esc(lname(fi)) : 'Penyulang ' + esc(lname(fi))) + '</b>' + (fi < nF() ? '<br>' + esc(D.f[fi].gi) : '');
    if (e[3] >= 0) { var L = D.ln[e[3]], I = pf.I[e[3]];
      h += '<br>' + esc(L.typ) + ' · ' + fx(L.km, 2) + ' km' + (L.n > 1 ? ' (' + L.n + ' segmen)' : '') + ' · KHA ' + L.ith + ' A';
      if (fi >= 0 && !isNaN(I)) h += '<br>Arus ' + fx(I, 1) + ' A (' + fx(I / L.ith * 100, 0) + '%)' + (L.lfI != null ? ' · SINCAL ' + fx(L.lfI, 1) + ' A' : '');
      var v = Math.min(pf.v[e[0]], pf.v[e[1]]); if (fi >= 0 && !isNaN(v)) h += '<br>Tegangan ' + kv(v, 3);
      }
    return h;
  }
  function ikatPane(P){
    var svg = P.svg;
    svg.addEventListener('wheel', function(e){ if (!P.vb) return; e.preventDefault(); var u = toUser(P, e.clientX, e.clientY); zoomAt(P, e.deltaY > 0 ? 1.15 : 1 / 1.15, u[0], u[1]); }, {passive:false});
    var ptr = new Map(), drag = null, moved = 0, pinch = null;
    svg.addEventListener('pointerdown', function(e){
      if (!P.vb) return;
      svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0;
      if (ptr.size === 1) drag = {x:e.clientX, y:e.clientY, vb:Object.assign({}, P.vb), t:e.target};
      if (ptr.size === 2) { var p = Array.from(ptr.values()); pinch = {d:Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), vb:Object.assign({}, P.vb)}; drag = null; }
    });
    svg.addEventListener('pointermove', function(e){
      if (ptr.has(e.pointerId)) ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && ptr.size === 2) { var p = Array.from(ptr.values()), d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2; P.vb = Object.assign({}, pinch.vb); var u = toUser(P, mx, my); zoomAt(P, pinch.d / d, u[0], u[1]); moved = 99; return; }
      if (drag) { var R = rect(P), dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy)); if (moved > 4) { svg.classList.add('drag'); P.vb.x = drag.vb.x - dx / R.width * P.vb.w; P.vb.y = drag.vb.y - dy / R.height * P.vb.h; setVB(P); } }
      // elemen di bawah kursor (bukan target capture)
      var t = drag || ptr.size ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
      tipMove(P, {target:t || e.target, clientX:e.clientX, clientY:e.clientY}, drag, moved);
    });
    var end = function(e){
      ptr.delete(e.pointerId); svg.classList.remove('drag');
      if (drag && moved <= 4 && siap) {
        var g = drag.t.closest && drag.t.closest('.sw');
        var gh = drag.t.closest && drag.t.closest('[data-gh],[data-ghx]');
        var g3 = drag.t.closest && drag.t.closest('[data-l3]');
        if (g) { var i = +g.getAttribute('data-i'); toggle(i); }
        else if (g3) showGrp(+g3.getAttribute('data-l3'));
        else if (gh) { var h = P.gh[+(gh.getAttribute('data-gh') || gh.getAttribute('data-ghx'))]; h.open = gh.hasAttribute('data-gh') ? !h.open : false; skala(P); }
              }
      drag = null; if (ptr.size < 2) pinch = null;
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', function(){ tipEl.style.display = 'none'; sorot(null); });
    if (window.ResizeObserver) new ResizeObserver(function(){ if (!P.vb) { if (siap) fit(P); return; } var R = rect(P); if (R.width && R.height) { P.vb.h = P.vb.w * R.height / R.width; var m = fitW(P); if (P.vb.w > m) { P.vb.h *= m / P.vb.w; P.vb.w = m; } setVB(P); } }).observe(svg);
    P.wrap.addEventListener('click', function(e){
      var b = e.target.closest('[data-z]'); if (!b || !P.vb) return;
      var z = b.getAttribute('data-z');
      if (z === 'in') zoomAt(P, 1 / 1.4, P.vb.x + P.vb.w / 2, P.vb.y + P.vb.h / 2);
      else if (z === 'out') zoomAt(P, 1.4, P.vb.x + P.vb.w / 2, P.vb.y + P.vb.h / 2);
      else fit(P);
    });
  }
  function ikat(){
    if (!sec.__ikat) { sec.__ikat = true; ikatSec(); }
    var sldSw = function(e){ if (!siap) return; var g = e.target.closest && e.target.closest('.ssw'); if (!g) return; e.preventDefault(); toggle(+g.getAttribute('data-si')); };
    q('.scw-sld').addEventListener('click', sldSw);
    q('.scw-sld').addEventListener('keydown', function(e){ if (e.key === 'Enter' || e.key === ' ') sldSw(e); });
    var zb = q('.scw-sldzb'); if (zb) zb.addEventListener('click', function(e){ var b = e.target.closest('[data-sz]'); if (b) sldZoom(b.getAttribute('data-sz')); });
    var sw = q('.scw-sldw.scw-sldz');
    if (sw) { /* seret untuk menggeser, Ctrl/⌘ + roda untuk zoom */
      var drag = null;
      sw.addEventListener('pointerdown', function(e){ if (e.button !== 0 || e.pointerType === 'touch') return; drag = {x:e.clientX, y:e.clientY, l:sw.scrollLeft, t:sw.scrollTop, m:false}; });
      window.addEventListener('pointermove', function(e){ if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) { drag.m = true; sw.classList.add('drag'); } if (drag.m) { sw.scrollLeft = drag.l - dx; sw.scrollTop = drag.t - dy; } });
      window.addEventListener('pointerup', function(){ if (drag && drag.m) { sw.__seret = Date.now(); } drag = null; sw.classList.remove('drag'); });
      sw.addEventListener('click', function(e){ if (sw.__seret && Date.now() - sw.__seret < 250) { e.stopPropagation(); e.preventDefault(); } }, true);
      sw.addEventListener('wheel', function(e){ if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); var r = sw.getBoundingClientRect(); sldZoom(e.deltaY < 0 ? 'in' : 'out', e.clientX - r.left, e.clientY - r.top); }, {passive:false});
    }
    ikatCari();
  }
  function ikatSec(){
    sec.addEventListener('click', function(e){
      var sb = e.target.closest && e.target.closest('[data-sys]'); if (sb && sec.contains(sb)) { gantiSistem(sb.getAttribute('data-sys')); return; }
      if (!siap) return;
      var t = e.target.closest('button,[data-f],[data-t]'); if (!t || !sec.contains(t) || t.hasAttribute('data-z')) return;
      var a = t.getAttribute('data-a'), m = t.getAttribute('data-m');
      if (m) { mode = m; sec.querySelectorAll('[data-m]').forEach(function(b){ var on = b.getAttribute('data-m') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); paint(); }
      else if (a === 'undo') { var h = hist.pop(); if (!h) return; st[h.i] = h.to ? 0 : 1; hitung(); paint(); panel(); renderLog(); if (selI >= 0) showSel(selI); }
      else if (a === 'reset') { st = st0.slice(); hist = []; hlF = -1; selI = -1; hitung(); paint(); panel(); renderLog(); q('.scw-sel').innerHTML = ''; }
      else if (a === 'anim') { anim = !anim; t.classList.toggle('on', anim); t.setAttribute('aria-pressed', String(anim)); paint(); }
      else if (t.hasAttribute('data-bm')) { bm = t.getAttribute('data-bm'); sec.querySelectorAll('[data-bm]').forEach(function(b){ var on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); gantiDasar(); }
      else if (a === 'arr') { var on = PN[0].svg.classList.toggle('noarr'); t.classList.toggle('on', !on); t.setAttribute('aria-pressed', String(!on)); }
      else if (a === 'copy') salin(t);
      else if (t.hasAttribute('data-leg')) toggle(+t.getAttribute('data-leg'));
      else if (t.hasAttribute('data-v')) gantiView(t.getAttribute('data-v'));
      else if (t.hasAttribute('data-zoomsw')) { if (view !== 'geo') gantiView('geo'); var zi = +t.getAttribute('data-zoomsw'); requestAnimationFrame(function(){ fokusSw(zi); }); }
      else if (t.hasAttribute('data-go')) fokusNode(+t.getAttribute('data-go'));
      else if (t.hasAttribute('data-f')) {
        var i = +t.getAttribute('data-f'); hlF = hlF === i ? -1 : i; paint(); panel();
        if (hlF >= 0) PN.forEach(function(P){ var r = null; P.E.forEach(function(ed){ if (res.lab[ed[0]] === i) r = bbox(ed[2], r); }); if (r) zoomTo(P, r, padOf(P, 30)); });
      }
      else if (t.hasAttribute('data-t')) { var ti = +t.getAttribute('data-t'); fokusNode(D.t[ti].n); showTr(ti); }
      var dd = t.closest('.scw-dd'); if (dd && t.tagName === 'BUTTON') { dd.open = false; ddSync(); }
    });
    document.addEventListener('click', function(e){ if (!sec.querySelector('.scw-dd[open]')) return; sec.querySelectorAll('.scw-dd[open]').forEach(function(d){ if (!d.contains(e.target)) d.open = false; }); });
    sec.addEventListener('toggle', function(e){ var d = e.target; if (d.matches && d.matches('.scw-dd') && d.open) sec.querySelectorAll('.scw-dd[open]').forEach(function(x){ if (x !== d) x.open = false; }); }, true);
    sec.addEventListener('toggle', function(e){ var d = e.target; if (d.matches && d.matches('details[data-gi]')) (sec.__giOpen || (sec.__giOpen = {}))[d.getAttribute('data-gi')] = d.open; }, true);
  }
  function ikatCari(){
    q('.scw-find').addEventListener('change', function(e){
      if (!siap) return;
      var v = e.target.value.trim().toLowerCase(); if (!v || v === lastFind) return; lastFind = v;
      var i = -1; D.s.forEach(function(s, k){ if (i < 0 && label(s).toLowerCase() === v) i = k; });
      if (i < 0) D.s.forEach(function(s, k){ if (i < 0 && label(s).toLowerCase().indexOf(v) >= 0) i = k; });
      if (i < 0) { var tk = -1; D.t.forEach(function(t, k){ if (tk < 0 && t.nm.toLowerCase().indexOf(v) >= 0) tk = k; }); if (tk >= 0) { fokusNode(D.t[tk].n); showTr(tk); return; } }
      if (i >= 0) { if (view === 'geo') fokusSw(i); selI = i; showSel(i); if (SLD) paintSLD(); }
    });
  }
  function salin(b){
    var txt0 = 'Simulasi PSS SINCAL ' + SISTEM.nama + '\n' + (hist.map(function(h, k){ return (k + 1) + '. ' + h.lb + ' ' + (h.to ? 'DITUTUP' : 'DIBUKA') + (h.fx.length ? '\n   ' + h.fx.join('\n   ') : ''); }).join('\n') || 'Belum ada manuver.');
    var ok = function(){ b.textContent = 'Tersalin'; }, gagal = function(){ b.textContent = 'Gagal menyalin'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt0).then(ok, gagal); else gagal();
    setTimeout(function(){ b.textContent = 'Salin log'; }, 1500);
  }


  // ---------- halaman dan menu ----------
  function halNow(){ var p = (window.dash && dash.params()) || {}; return p.hal || (location.hash || '').slice(1); }
  function segarkan(){
    var on = halNow() === HAL;
    document.body.classList.toggle('scw-aktif', on);
    if (sec) sec.hidden = !on;
    if (btn) {
      if (on) { document.querySelectorAll('#sb-side .sb-i[aria-current]').forEach(function(e){ if (e !== btn) e.removeAttribute('aria-current'); }); btn.setAttribute('aria-current', 'page'); }
      else btn.removeAttribute('aria-current');
    }
    if (on) {
      var sm = document.querySelector('.sb-toptx small'); if (sm) sm.textContent = 'Aset · Simulasi PSS SINCAL';
      muat();
      if (siap) requestAnimationFrame(function(){ PN.forEach(function(P){ if (!P.vb) fit(P); }); });
    } else if (tipEl) tipEl.style.display = 'none';
  }
  function pasang(){
    var td = document.querySelector('#dash-root .td'), nav = document.querySelector('#sb-side .sb-nav');
    if (!td || !nav || !window.dash || !window.SincalPF) { if ((pasang.n = (pasang.n || 0) + 1) < 60) setTimeout(pasang, 150); return; }
    sec = document.createElement('section'); sec.id = 'sincal-web'; sec.hidden = true; td.appendChild(sec);
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sb-i'; btn.setAttribute('data-hal', HAL);
    btn.innerHTML = IK + '<span class="sb-t">Simulasi PSS SINCAL</span>';
    btn.addEventListener('click', function(){
      dash.setParams({hal:HAL}); dash.setLink(HAL);
      if (window.matchMedia('(max-width: 900px)').matches) { document.body.classList.remove('sb-laci'); var m = document.querySelector('.sb-menu'); if (m) m.setAttribute('aria-expanded', 'false'); }
      window.scrollTo({top:0, behavior:'smooth'}); segarkan();
    });
    var after = nav.querySelector('.sb-i[data-hal="sld"]') || nav.querySelector('.sb-i[data-hal="aset"]');
    if (after && after.nextSibling) nav.insertBefore(btn, after.nextSibling); else if (after) nav.appendChild(btn);
    else { var g = document.createElement('div'); g.className = 'sb-g'; g.textContent = 'Aset'; nav.appendChild(g); nav.appendChild(btn); }
    dash.onData(segarkan);
    window.addEventListener('hashchange', segarkan);
    if ((location.hash || '').slice(1) === HAL && dash.params().hal !== HAL) dash.setParams({hal:HAL});
    segarkan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(pasang, 50); }); else setTimeout(pasang, 50);
})();
