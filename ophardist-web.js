/* Tab Kinerja Ophardist versi web. 28 Nov 2026 (pilihan Zuhal): 5 gauge kinerja di atas, matriks ringkasan per unit di bawahnya;
   klik satu gauge membuka bagian rincian KPI itu (klik lagi atau Tutup = kembali ke matriks). Param oph_kpi menyimpan pilihan.
   Konsep: /mnt/project-files/kinerja/ophardist/konsep/ (rpt-ratneg/klik-kinerja). Dipasang build_web.py.
   RPT dan Rating Negatif dari rpt-ratneg-data.js (window.__RPTRN, rpt_ratneg_extract.py).
   Menambah <section id="ophardist" data-hal="Ophardist"> dan melepas Ophardist dari section #kinerja (pola sama dengan transmisi-web.js).
   Angka dari dataset kinerja (OP01 SAIDI, OP02 SAIFI, OP05 penurunan gangguan penyulang; capaian sama dengan tabel kinerja)
   dan penurunan_gangguan (jumlah gangguan per jenis per bulan, target UIW). Filter unit grafik memakai param up3_oph. */
(function () {
  'use strict';
  var kin = document.getElementById('kinerja');
  if (!kin || !window.dash) return;
  kin.setAttribute('data-hal', (kin.getAttribute('data-hal') || '').split(' ').filter(function (h) { return h !== 'Ophardist'; }).join(' '));
  var sec = document.createElement('section'); sec.className = 'td-panel'; sec.id = 'ophardist'; sec.setAttribute('data-hal', 'Ophardist'); sec.hidden = true;
  kin.parentNode.insertBefore(sec, kin.nextSibling);
  var root = document.createElement('div'); root.className = 'kb o3'; sec.appendChild(root);
  var SAIDI = 'https://docs.google.com/spreadsheets/d/17_MtAtqcKHfNLopKtUFaxWnqSHwUdM-o-fsfp08ZhmM/edit#gid=1970518530';
  var APKT = 'https://docs.google.com/spreadsheets/d/1rzEIhx2K2B3JArbKAz4K7GpCdYYBlkwqAtHXSMYgvuc/edit';
  var RPTRN = 'https://docs.google.com/spreadsheets/d/1LhWublac-_Pcz8lGAcx7OcP6D6ce6K-qCcL7A9nvalo/edit';
  var UNIT = ['Ambon', 'Masohi', 'Saumlaki', 'Sofifi', 'Ternate', 'Tobelo', 'Tual', 'UIW'], JNS = ['Permanen', 'Sementara', 'Cleansing', 'Logsheet'];
  function raw(id) { var r = dash.data(id); return r && r.status === 'ok' ? r.data : null; }

  /* susun data seperti konsep (skrip/prep.py): per KPI x unit kum, tgt, bul, tbul, cap (indeks bulan 0..11) */
  var cache = null;
  function susun() {
    var kr = raw('kinerja'), pr = raw('penurunan_gangguan'); if (!kr || !pr) return null; if (cache && cache.kr === kr && cache.pr === pr) return cache.D;
    var KK = { OP01: 'saidi', OP02: 'saifi', OP05: 'gg' }, D = { unit: UNIT, bln: 0, jenis: {}, r25: [] }, i, m;
    for (i = 0; i < 12; i++) D.r25[i] = null;
    function kos() { var a = []; for (var j = 0; j < 12; j++) a[j] = null; return a; }
    ['saidi', 'saifi', 'gg'].forEach(function (k) { D[k] = {}; UNIT.forEach(function (u) { D[k][u] = { kum: kos(), tgt: kos(), bul: kos(), tbul: kos(), cap: kos(), pct: kos() }; }); });
    kr.forEach(function (r) { var k = KK[r.kode_kpi]; if (!k || r.sub_bidang !== 'Ophardist' || !D[k][r.up3] || !/^2026-\d\d$/.test(r.periode) || r.realisasi === '' || r.target === '') return;
      var m = +r.periode.slice(5) - 1, d = D[k][r.up3]; d.kum[m] = +r.realisasi; d.tgt[m] = +r.target; if (k === 'gg' && r.up3 === 'UIW') d.pct[m] = +r.realisasi; if (m + 1 > D.bln) D.bln = m + 1; });
    if (!D.bln) return null;
    var M = D.bln;
    UNIT.forEach(function (u) { D.jenis[u] = {}; JNS.forEach(function (j) { D.jenis[u][j] = kos(); }); });
    pr.forEach(function (r) { if (!/^2026-\d\d$/.test(r.periode)) return; var m = +r.periode.slice(5) - 1, v = +r.jumlah;
      if (r.up3 === 'UIW') { if (r.jenis === 'Realisasi 2025 kumulatif') D.r25[m] = v; return; }
      if (m >= M || !D.jenis[r.up3] || !D.jenis[r.up3][r.jenis]) return;
      [r.up3, 'UIW'].forEach(function (u) { var a = D.jenis[u][r.jenis]; a[m] = (a[m] || 0) + v; }); });
    /* UIW penurunan gangguan: realisasi = jumlah gangguan ketujuh UP3 (kali), target = jumlah target UP3; capaian tetap dari sheet (penurunan % / 5%) */
    var g = D.gg.UIW, s = 0;
    for (m = 0; m < M; m++) { s += JNS.reduce(function (a, j) { return a + (D.jenis.UIW[j][m] || 0); }, 0); g.kum[m] = s;
      g.tgt[m] = UNIT.slice(0, 7).reduce(function (a, u) { return a + (D.gg[u].tgt[m] || 0); }, 0); }
    ['saidi', 'saifi', 'gg'].forEach(function (k) { UNIT.forEach(function (u) { var d = D[k][u];
      for (var m = 0; m < M; m++) { if (d.kum[m] == null || !d.tgt[m]) continue; var p = m ? d.kum[m - 1] : 0, pt = m ? d.tgt[m - 1] : 0;
        d.bul[m] = d.kum[m] - (p || 0); d.tbul[m] = d.tgt[m] - (pt || 0);
        d.cap[m] = Math.round(((k === 'gg' && u === 'UIW') ? (d.pct[m] == null ? null : d.pct[m] / 5) : 2 - d.kum[m] / d.tgt[m]) * 1000) / 10; } }); });
    tambahRptRn(D);
    cache = { kr: kr, pr: pr, D: D, B: null }; return D; }

  /* RPT: kum = RPT kumulatif sheet, bul = RPT bulanan, target 30 menit, capaian 2 − R/T.
     Rating negatif UP3: jumlah kumulatif vs kuota target kumulatif (sheet versi UP3), capaian 2 − R/T; UIW: rasio vs 0,03 (baris % sheet). */
  function tambahRptRn(D) {
    var X = window.__RPTRN; if (!X || !X.rpt || !X.rn) return;
    function kos() { var a = []; for (var j = 0; j < 12; j++) a[j] = null; return a; }
    var T = X.target_rpt || 30; D.rpt = {}; D.rn = {}; D.wo = {};
    UNIT.forEach(function (u) { var r = X.rpt[u], n = X.rn[u]; if (!r || !n) return;
      var a = { kum: kos(), tgt: kos(), bul: kos(), tbul: kos(), cap: kos(), pct: kos() }, c = { kum: kos(), tgt: kos(), bul: kos(), tbul: kos(), cap: kos(), pct: kos(), txt: kos() };
      for (var m = 0; m < X.bln; m++) {
        if (r.k[m] != null) { a.kum[m] = r.k[m]; a.tgt[m] = T; a.tbul[m] = T; a.bul[m] = r.b[m]; a.cap[m] = Math.round((2 - r.k[m] / T) * 1000) / 10; }
        c.kum[m] = n.k[m]; c.bul[m] = n.b[m]; c.tgt[m] = n.t[m]; c.tbul[m] = n.t[m] - (m ? n.t[m - 1] : 0);
        if (u === 'UIW' && n.pct) { c.cap[m] = n.pct[m]; c.txt[m] = n.k[m] + ' kali · rasio ' + (+n.rasio[m]).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 4 }) + ' · target ' + (X.target_rasio || 0.03).toLocaleString('id-ID', { minimumFractionDigits: 3 }); }
        else c.cap[m] = n.t[m] ? Math.round((2 - n.k[m] / n.t[m]) * 1000) / 10 : null; }
      D.rpt[u] = a; D.rn[u] = c; D.wo[u] = r.wo; });
    if (!D.rpt.UIW || !D.rn.UIW) { delete D.rpt; delete D.rn; } }

  function mkB(D) {
  var BL = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var BLN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var C = { biru: '#2E75B6', tosca: '#0C9CB4', petrol: '#216279', kuning: '#FFC000', salmon: '#F4625E', muda: '#9CD3E2', abu: '#E6EDF3', hijau: '#2E9D5B', ungu: '#B740DC' };
  var K = {
    saidi: { n: 'SAIDI', s: 'menit/plg', w: C.biru, d: 2, ket: 'Lama padam rata-rata per pelanggan' },
    saifi: { n: 'SAIFI', s: 'kali/plg', w: C.tosca, d: 3, ket: 'Frekuensi padam rata-rata per pelanggan' },
    gg: { n: 'Penurunan gangguan', s: 'kali', w: C.petrol, d: 0, ket: 'Gangguan penyulang (kumulatif)' } };
  if (D.rpt) { K.rpt = { n: 'RPT', s: 'menit', w: C.ungu, d: 2, ket: 'Response time gangguan di luar clear tamper' }; K.rn = { n: 'Rating negatif', s: 'kali', w: C.salmon, d: 0, ket: 'Feedback rating negatif PLN Mobile' }; }
  var ORD = D.rpt ? ['saidi', 'saifi', 'gg', 'rpt', 'rn'] : ['saidi', 'saifi', 'gg'], JN = ['Permanen', 'Sementara', 'Cleansing', 'Logsheet'], JW = [C.salmon, C.kuning, C.tosca, C.ungu];
  function fx(v, d) { return v == null ? '—' : (+v).toLocaleString('id-ID', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function val(k, v) { return fx(v, K[k].d) + ' ' + K[k].s; }
  function pc(v) { return v == null ? '—' : fx(v, 1) + '%'; }
  var S = { hijau: '#1E9E5A', kuning: '#E0A100', merah: '#D62E24' }; /* warna status kinerja baku, sama dengan --color-ok/warn/bad */
  function st(v) { return v == null ? C.abu : v >= 100 ? S.hijau : v >= 95 ? S.kuning : S.merah; }
  function nama(u) { return u === 'UIW' ? 'UIW MMU' : 'UP3 ' + u; }
  var M = D.bln - 1, UP = D.unit.filter(function (u) { return u !== 'UIW'; });
  function g(k, u) { return D[k][u]; }
  /* bulan terakhir yang terisi per KPI (s.d. M): RPT dan Rating Negatif bisa tertinggal dari SAIDI/SAIFI */
  var MK = {}; function mk(k) { if (MK[k] != null) return MK[k]; var d = D[k] && D[k].UIW, m = M; while (m > 0 && d && (d.cap[m] == null || d.kum[m] == null)) m--; return (MK[k] = m); }
  function capNow(k, u) { return g(k, u).cap[mk(k)]; }
  /* teks realisasi vs target; UIW penurunan gangguan mengikuti sheet (% turun terhadap 2025) */
  function rt(k, u, m) { m = m == null ? mk(k) : m; var d = g(k, u);
    if (d.txt && d.txt[m]) return d.txt[m];
    if (k === 'gg' && u === 'UIW') return 'turun ' + fx(d.pct[m], 2) + '% dari 2025 · target turun 5%';
    return val(k, d.kum[m]) + ' · target ' + val(k, d.tgt[m]); }

  function gauge(v, col, sz) {
    var R = 80, L = Math.PI * R, f = Math.max(0, Math.min(v || 0, 100)) / 100 * L;
    return '<svg viewBox="0 0 200 118" class="kb-gauge"' + (sz ? ' style="max-width:' + sz + 'px"' : '') + '><path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="' + C.abu + '" stroke-width="20" stroke-linecap="round"/>' +
      '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="' + col + '" stroke-width="20" stroke-linecap="round" class="kb-arc" style="--l:' + L.toFixed(1) + ';--f:' + f.toFixed(1) + '" stroke-dasharray="0 ' + L.toFixed(1) + '"/>' +
      '<text x="100" y="96" text-anchor="middle" font-size="31" font-weight="700" fill="#132C42" class="kb-num" data-n="' + (v || 0) + '">' + pc(v) + '</text></svg>'; }
  function ring(v, col, sz, fs) {
    var R = 34, L = 2 * Math.PI * R, f = Math.max(0, Math.min(v || 0, 100)) / 100 * L;
    return '<svg viewBox="0 0 88 88" width="' + sz + '" height="' + sz + '" class="kb-ring"><circle cx="44" cy="44" r="' + R + '" fill="none" stroke="' + C.abu + '" stroke-width="10"/>' +
      '<circle cx="44" cy="44" r="' + R + '" fill="none" stroke="' + col + '" stroke-width="10" stroke-linecap="round" transform="rotate(-90 44 44)" class="kb-arc" style="--l:' + L.toFixed(1) + ';--f:' + f.toFixed(1) + '" stroke-dasharray="0 ' + L.toFixed(1) + '"/>' +
      '<text x="44" y="' + (44 + (fs || 16) * .35) + '" text-anchor="middle" font-size="' + (fs || 16) + '" font-weight="700" fill="#132C42" class="kb-num" data-n="' + (v || 0) + '">' + pc(v) + '</text></svg>'; }
  /* skala sumbu Y: langkah 1/2/2,5/5 x 10^n untuk sekitar 4 garis, puncak = kelipatan langkah terdekat di atas nilai tertinggi */
  function nice(mx) { if (!(mx > 0)) return { mx: 1, n: 4 }; var rs = mx / 4, e = Math.pow(10, Math.floor(Math.log10(rs))), q = rs / e, st = (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * e, n = Math.ceil(mx / st - 1e-9); return { mx: n * st, n: n }; }
  function ylab(k, v) { return k === 'saifi' ? fx(v, v < 1 && v ? 2 : 1) : fx(v, v % 1 ? 1 : 0); }

  /* grafik: o.mode 'kum' = garis kumulatif + target; 'bul' = kolom per bulan + target bulanan; 'jenis' = kolom bertumpuk per jenis gangguan */
  function chart(k, u, o) {
    o = o || {}; var mode = o.mode || 'kum', hp = window.innerWidth < 700, d = g(k, u), W = hp ? 380 : 640, H = hp ? 250 : (o.h || 280), P = { l: hp ? 40 : 46, r: 10, t: 26, b: 30 }, w = W - P.l - P.r, h = H - P.t - P.b, bw = w / 12;
    var ys = mode === 'kum' ? d.kum : d.bul, tg = mode === 'kum' ? d.tgt : d.tbul;
    if (k === 'gg' && u === 'UIW' && mode !== 'kum') tg = D.r25.map(function (x, i) { return x == null ? null : x - (i ? D.r25[i - 1] : 0); });
    var mx = 0; ys.concat(tg).forEach(function (x) { if (x != null && x > mx) mx = x; }); var sk = nice(mx * 1.06); mx = sk.mx;
    var Y = function (v) { return P.t + h - v / mx * h; }, s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="kb-chart">';
    for (var i = 0; i <= sk.n; i++) { var gv = mx * i / sk.n; s += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + Y(gv) + '" y2="' + Y(gv) + '" stroke="#EEF2F6"/><text x="' + (P.l - 8) + '" y="' + (Y(gv) + 4) + '" text-anchor="end" font-size="12" fill="#7D8FA0">' + ylab(k, gv) + '</text>'; }
    if (mode === 'jenis') { var J = D.jenis[u];
      for (var m = 0; m <= M; m++) { var y0 = P.t + h, x = P.l + m * bw + bw * .18;
        JN.forEach(function (j, ji) { var v = J[j][m] || 0; if (!v) return; var hh = v / mx * h; y0 -= hh;
          s += '<rect class="kb-col" data-m="' + m + '" x="' + x + '" y="' + y0 + '" width="' + bw * .64 + '" height="' + hh + '" fill="' + JW[ji] + '" style="--d:' + m * 40 + 'ms"/>'; }); }
      /* area klik satu bulan penuh (kolom + label bulan): membuka rincian per UP3 per jenis gangguan */
      for (m = 0; m <= M; m++) s += '<rect class="kb-click opw-hit" data-m="' + m + '" data-jenis="1" x="' + (P.l + m * bw) + '" y="' + P.t + '" width="' + bw + '" height="' + (h + P.b) + '" rx="6"><title>' + BLN[m] + ': rincian per UP3</title></rect>'; }
    else if (mode === 'bul') ys.forEach(function (v, i) { if (v == null) return; var x = P.l + i * bw + bw * .18, y = Y(v);
      s += '<rect class="kb-col kb-click" data-m="' + i + '" x="' + x + '" y="' + y + '" width="' + bw * .64 + '" height="' + (P.t + h - y) + '" rx="5" fill="' + (tg[i] != null && v > tg[i] ? S.merah : K[k].w) + '" style="--d:' + i * 40 + 'ms"/>'; });
    else { var pt = []; ys.forEach(function (v, i) { if (v != null) pt.push([P.l + i * bw + bw / 2, Y(v), i]); });
      s += '<path class="kb-line" d="M' + pt.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L') + '" fill="none" stroke="' + K[k].w + '" stroke-width="4" stroke-linejoin="round" pathLength="1"/>';
      pt.forEach(function (p) { s += '<circle class="kb-dot kb-click" data-m="' + p[2] + '" cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="#fff" stroke="' + K[k].w + '" stroke-width="3"/>'; }); }
    var tp = tg.map(function (v, i) { return v == null ? null : (P.l + i * bw + bw / 2).toFixed(1) + ' ' + Y(v).toFixed(1); }).filter(Boolean);
    s += '<path d="M' + tp.join(' L') + '" fill="none" stroke="' + C.kuning + '" stroke-width="3" stroke-dasharray="7 6"/>';
    BL.forEach(function (b, i) { s += '<text x="' + (P.l + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="' + (hp ? 11 : 12.5) + '" fill="' + (i <= M ? '#4A5F73' : '#B4C1CD') + '">' + b + '</text>'; });
    var lv = mode === 'jenis' ? d.bul[M] : ys[M]; if (lv != null) s += '<text x="' + (P.l + M * bw + bw / 2) + '" y="' + (Y(lv) - 12) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#132C42">' + fx(lv, mode === 'kum' || k === 'gg' ? K[k].d : K[k].d) + '</text>';
    return s + '</svg>'; }
  function legend(k, mode, u) {
    if (mode === 'jenis') return '<div class="kb-lg">' + JN.map(function (j, i) { return '<span><b style="background:' + JW[i] + '"></b>' + j + '</span>'; }).join('') + '<span><b class="t"></b>' + 'Target' + '</span></div>';
    return '<div class="kb-lg"><span><b style="background:' + K[k].w + '"></b>' + (mode === 'bul' ? 'Realisasi per bulan' : 'Realisasi kumulatif') + '</span>' + (mode === 'bul' ? '<span><b style="background:' + C.salmon + '"></b>Melebihi target bulan itu</span>' : '') + '<span><b class="t"></b>' + 'Target' + '</span></div>'; }

  function laci(judul, sub, html, pop) {
    var o = document.getElementById('kb-laci'); if (!o) { o = document.createElement('div'); o.id = 'kb-laci'; document.body.appendChild(o);
      o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('.kb-x')) o.classList.remove('on'); }); }
    o.classList.toggle('opg-pop', !!pop);
    o.innerHTML = '<div class="kb-lc"><div class="kb-lh"><div><h3>' + judul + '</h3><p>' + sub + '</p></div><button class="kb-x" type="button" aria-label="Tutup">×</button></div><div class="kb-lb">' + html + '</div></div>';
    requestAnimationFrame(function () { o.classList.add('on'); animasi(o); }); }
  function komposisi(u) { var J = D.jenis[u], t = JN.map(function (j) { var s = 0; for (var i = 0; i <= M; i++) s += J[j][i] || 0; return s; }), tot = t.reduce(function (a, b) { return a + b; }, 0);
    return '<p class="kb-sm">Jenis gangguan Januari s.d. ' + BLN[M] + ' (' + fx(tot) + ' kali)</p><div class="kb-split">' + t.map(function (v, i) { return v ? '<span style="flex:' + v + ';background:' + JW[i] + '"></span>' : ''; }).join('') + '</div><div class="kb-lg">' +
      t.map(function (v, i) { return '<span><b style="background:' + JW[i] + '"></b>' + JN[i] + ' ' + fx(v) + '</span>'; }).join('') + '</div>'; }
  function tabelUnit(k, u) { var d = g(k, u), dd = K[k].d, ui = k === 'gg' && u === 'UIW';
    var r = '<table class="kb-t"><thead><tr><th>Bulan</th><th>Per bulan</th><th>Kumulatif</th><th>' + (ui ? 'Turun dari 2025' : 'Target') + '</th><th>Capaian</th></tr></thead><tbody>';
    for (var i = 0; i <= M; i++) r += '<tr><td>' + BLN[i] + '</td><td>' + fx(d.bul[i], dd) + '</td><td>' + fx(d.kum[i], dd) + '</td><td>' + (ui ? fx(d.pct[i], 2) + '%' : fx(d.tgt[i], dd)) + '</td><td><i class="kb-pil" style="background:' + st(d.cap[i]) + '">' + pc(d.cap[i]) + '</i></td></tr>';
    return r + '</tbody></table>'; }
  function tabelBulan(k, m) { var dd = K[k].d;
    var r = '<table class="kb-t"><thead><tr><th>Unit</th><th>Per bulan</th><th>Kumulatif</th><th>Target</th><th>Capaian</th></tr></thead><tbody>';
    D.unit.forEach(function (u) { var d = g(k, u); r += '<tr' + (u === 'UIW' ? ' class="kb-tot"' : '') + '><td>' + nama(u) + '</td><td>' + fx(d.bul[m], dd) + '</td><td>' + fx(d.kum[m], dd) + '</td><td>' + (k === 'gg' && u === 'UIW' ? 'turun 5%' : fx(d.tgt[m], dd)) + '</td><td><i class="kb-pil" style="background:' + st(d.cap[m]) + '">' + pc(d.cap[m]) + '</i></td></tr>'; });
    return r + '</tbody></table>'; }
  function bukaUnit(k, u) { var d = g(k, u); laci(K[k].n + ' · ' + nama(u), rt(k, u) + ' · capaian ' + pc(d.cap[M]),
    (k === 'gg' ? komposisi(u) : '') + '<div class="kb-lchart">' + chart(k, u, { h: 220, mode: 'bul' }) + '</div>' + legend(k, 'bul', u) + tabelUnit(k, u)); }
  /* rincian satu bulan: gangguan per UP3 per jenis, dibanding target bulan itu (UIW: target UIW bulan itu) */
  function bukaJenis(m) { var J = D.jenis, r25 = D.r25[m] - (m ? D.r25[m - 1] : 0);
    var r = '<div class="opw-sc"><table class="kb-t opw-jt"><thead><tr><th>Unit</th>' + JN.map(function (j, i) { return '<th><i class="opw-dt" style="background:' + JW[i] + '"></i><span class="opw-pj">' + j + '</span><span class="opw-pk">' + ['Perm', 'Smtr', 'Clns', 'Logs'][i] + '</span></th>'; }).join('') + '<th>Total</th><th>Target</th></tr></thead><tbody>';
    var rows = UP.map(function (u) { var t = JN.reduce(function (a, j) { return a + (J[u][j][m] || 0); }, 0); return { u: u, t: t, tg: D.gg[u].tbul[m] }; }).sort(function (a, b) { return b.t - a.t; });
    rows.push({ u: 'UIW', t: JN.reduce(function (a, j) { return a + (J.UIW[j][m] || 0); }, 0), tg: r25 });
    rows.forEach(function (x) { var lebih = x.tg != null && x.t > x.tg;
      r += '<tr' + (x.u === 'UIW' ? ' class="kb-tot"' : '') + '><td>' + (x.u === 'UIW' ? 'UIW MMU' : x.u) + '<span class="opw-mb">' + JN.map(function (j, i) { var v = J[x.u][j][m] || 0; return v ? '<i style="flex:' + v + ';background:' + JW[i] + '"></i>' : ''; }).join('') + '</span></td>' +
        JN.map(function (j) { var v = J[x.u][j][m] || 0; return '<td' + (v ? '' : ' class="opw-0"') + '>' + fx(v) + '</td>'; }).join('') +
        '<td><b' + (lebih ? ' class="opw-up"' : '') + '>' + fx(x.t) + '</b></td><td class="opw-tg">' + (x.tg == null ? '—' : fx(x.tg)) + '' + '</td></tr>'; });
    r += '</tbody></table></div>';
    var nav = '<div class="opw-nav">' + (m > 0 ? '<button type="button" class="opw-jm" data-jm="' + (m - 1) + '">‹ ' + BLN[m - 1] + '</button>' : '<span></span>') + (m < M ? '<button type="button" class="opw-jm" data-jm="' + (m + 1) + '">' + BLN[m + 1] + ' ›</button>' : '<span></span>') + '</div>';
    laci('Gangguan penyulang · ' + BLN[m] + ' 2026', '', nav + r); }
  function bukaBulan(k, m) { laci(K[k].n + ' · ' + BLN[m] + ' 2026', 'Nilai per unit pada bulan ini', tabelBulan(k, m)); }

  function animasi(root) {
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      root.querySelectorAll('.kb-arc').forEach(function (a) { a.setAttribute('stroke-dasharray', a.style.getPropertyValue('--f') + ' ' + a.style.getPropertyValue('--l')); });
      root.querySelectorAll('[data-w]').forEach(function (b) { b.style.width = b.getAttribute('data-w'); });
      root.classList.add('kb-go');
      root.querySelectorAll('.kb-num').forEach(function (t) { var n = +t.getAttribute('data-n'), t0 = performance.now(), dur = 900;
        (function f(now) { var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); t.textContent = pc(n * e); if (p < 1) requestAnimationFrame(f); })(t0); });
    }); }); }
  function chips(sel) { return '<div class="kb-chips" role="group" aria-label="Pilih unit">' + ['UIW'].concat(UP).map(function (u) { return '<button type="button" class="kb-chip' + (u === sel ? ' on' : '') + '" data-u="' + u + '" aria-pressed="' + (u === sel) + '">' + (u === 'UIW' ? 'Semua UP3' : u) + '</button>'; }).join('') + '</div>'; }
      return { D: D, K: K, C: C, ORD: ORD, JN: JN, JW: JW, BL: BL, BLN: BLN, M: M, UP: UP, fx: fx, val: val, pc: pc, st: st, nama: nama, g: g, capNow: capNow, mk: mk, rt: rt, gauge: gauge, ring: ring, chart: chart, legend: legend, laci: laci, bukaUnit: bukaUnit, bukaBulan: bukaBulan, bukaJenis: bukaJenis, animasi: animasi, chips: chips, komposisi: komposisi, nice: nice };
  }
  function kepala(sub) { return '<div class="kb-head"><div><h2>Kinerja Ophardist 2026</h2><p>' + sub + '</p></div><div class="kb-ups"><a class="kp-upbtn" href="' + SAIDI + '" target="_blank" rel="noopener noreferrer">SAIDI SAIFI <span aria-hidden="true">↗</span></a><a class="kp-upbtn" href="' + APKT + '" target="_blank" rel="noopener noreferrer">Gangguan APKT <span aria-hidden="true">↗</span></a>' + (B && B.K.rpt ? '<a class="kp-upbtn" href="' + RPTRN + '" target="_blank" rel="noopener noreferrer">RPT &amp; Rating Negatif <span aria-hidden="true">↗</span></a>' : '') + '</div></div>'; }

  var B = null, s = { u: 'UIW', k: '', sd: null }, jejak = '';
  var PENDEK = { saidi: 'SAIDI', saifi: 'SAIFI', gg: 'Penurunan gangguan', rpt: 'RPT', rn: 'Rating negatif' };
  var SKALA = '<div class="kb-lg"><span><b style="background:#1E9E5A"></b>≥ 100%</span><span><b style="background:#E0A100"></b>95 s.d. &lt; 100%</span><span><b style="background:#D62E24"></b>&lt; 95%</span></div>';
  function matriks() {
    return '<div class="opk-sc"><table class="o3-m"><thead><tr><th>Unit</th>' + B.ORD.map(function (k) { var m = B.mk(k); return '<th>' + PENDEK[k] + (m < B.M ? '<small> s.d. ' + B.BL[m] + '</small>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      B.D.unit.map(function (x) { return '<tr' + (x === 'UIW' ? ' class="kb-tot"' : '') + '><td>' + (x === 'UIW' ? 'UIW MMU' : x) + '</td>' + B.ORD.map(function (k) { var c = B.capNow(k, x);
        return '<td><button type="button" class="o3-cell kb-click" data-unit="' + x + '" data-kk="' + k + '" style="--c:' + B.st(c) + '">' + B.pc(c) + '</button></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
  /* capaian per UP3, diurutkan dari terendah; batang penuh = 200%, garis tegak = 100% */
  function peringkat(k) { return '<div class="opk-rk">' + B.UP.map(function (x) { return { u: x, c: B.capNow(k, x) }; }).sort(function (a, b) { return (a.c == null ? 1e9 : a.c) - (b.c == null ? 1e9 : b.c); }).map(function (r) {
      return '<div class="opk-rr kb-click" data-unit="' + r.u + '" data-kk="' + k + '"><span>' + r.u + '</span><small>' + B.rt(k, r.u) + '</small><div class="opk-tr"><i data-w="' + Math.max(0, Math.min(100, (r.c || 0) / 2)).toFixed(1) + '%" style="background:' + B.st(r.c) + '"></i><em></em></div><b>' + B.pc(r.c) + '</b></div>'; }).join('') + '</div>'; }
  function rptUP3() { var M = B.mk('rpt'), r = B.UP.map(function (u) { var d = B.g('rpt', u), w = (B.D.wo[u] || []).slice(0, M + 1).reduce(function (a, b) { return a + (b || 0); }, 0); return { u: u, v: d.kum[M], wo: w }; }).sort(function (a, b) { return (b.v || 0) - (a.v || 0); });
    var mx = Math.max(36, r[0].v || 0) * 1.0;
    return '<div class="opk-bars">' + r.map(function (x) { var c = B.capNow('rpt', x.u);
      return '<div class="opk-bar kb-click" data-unit="' + x.u + '" data-kk="rpt"><span>' + x.u + '</span><div class="opk-tr"><i data-w="' + ((x.v || 0) / mx * 100).toFixed(1) + '%" style="background:' + B.st(c) + '"></i><em style="left:' + (30 / mx * 100).toFixed(1) + '%;border-left-style:dashed;border-color:#FFC000;opacity:1"></em></div><b>' + B.fx(x.v, 2) + '</b><small>' + B.fx(x.wo) + ' WO</small></div>'; }).join('') +
      '</div><div class="kb-lg"><span><b style="background:#1E9E5A"></b>RPT kumulatif (menit)</span><span><b class="t"></b>Target 30 menit</span></div>'; }
  function rnUP3() { var M = B.mk('rn'), r = B.UP.map(function (u) { var d = B.g('rn', u); return { u: u, v: d.kum[M] || 0, t: d.tgt[M] || 0 }; }).sort(function (a, b) { return b.v / (b.t || 1) - a.v / (a.t || 1); });
    return '<div class="opk-rn">' + r.map(function (x) { var c = B.capNow('rn', x.u), s = '';
      for (var i = 0; i < Math.max(x.v, x.t); i++) s += '<i' + (i < x.v ? ' style="background:' + (x.v >= x.t ? '#C2410C' : '#F4625E') + '"' : '') + '></i>';
      return '<div class="opk-rnr kb-click" data-unit="' + x.u + '" data-kk="rn"><span>' + x.u + '</span><div class="opk-dots">' + s + '</div><b>' + x.v + ' / ' + x.t + '</b><i class="kb-pil" style="background:' + B.st(c) + '">' + B.pc(c) + '</i></div>'; }).join('') +
      '</div><div class="kb-lg"><span><b style="background:#F4625E"></b>Rating negatif terjadi</span><span><b style="background:#E6EDF3"></b>Sisa kuota target s.d. ' + B.BLN[M] + '</span></div>'; }
  /* 6 Des 2026 (permintaan Zuhal): rincian Penurunan gangguan disusun ulang menjadi dua card terpisah.
     1) Gangguan per bulan: kolom total per bulan (sumbu kiri), garis kumulatif dan Target kumulatif = realisasi 2025 (sumbu kanan), dropdown unit.
        Target UIW = baris Realisasi 2025 kumulatif; target UP3 = baris Target (kumulatif) sheet PENURUNAN GANGGUAN.
     2) Analisis jenis gangguan kumulatif per UP3 s.d. bulan pilihan (dropdown); klik unit = pop up jenis gangguan per bulan unit itu (6 Des, Zuhal: pop up saja). */
  function tgtKum(u) { return u === 'UIW' ? B.D.r25 : B.g('gg', u).tgt; }
  function selUnit(u) { return '<label class="opg-sel"><span>Unit</span><select data-opg="u">' + ['UIW'].concat(B.UP).map(function (x) { return '<option value="' + x + '"' + (x === u ? ' selected' : '') + '>' + (x === 'UIW' ? 'UIW MMU (semua UP3)' : 'UP3 ' + x) + '</option>'; }).join('') + '</select></label>'; }
  function selBulan(m) { var r = ''; for (var i = 0; i <= B.M; i++) r += '<option value="' + i + '"' + (i === m ? ' selected' : '') + '>s.d. ' + B.BLN[i] + '</option>'; return '<label class="opg-sel"><span>Periode</span><select data-opg="sd">' + r + '</select></label>'; }
  function chartBulan(u) {
    var M = B.M, C = B.C, d = B.g('gg', u), tk = tgtKum(u), hp = window.innerWidth < 700, W = hp ? 380 : 900, H = hp ? 270 : 330, P = { l: hp ? 40 : 44, r: hp ? 40 : 52, t: 26, b: 30 }, w = W - P.l - P.r, h = H - P.t - P.b, bw = w / 12;
    var mb = 0, mk = 0, i; for (i = 0; i < 12; i++) { if (d.bul[i] > mb) mb = d.bul[i]; if (d.kum[i] > mk) mk = d.kum[i]; if (tk[i] > mk) mk = tk[i]; }
    var sb = B.nice(mb * 1.1), sk = B.nice(mk * 1.06), n = Math.max(sb.n, sk.n); sb = { mx: sb.mx / sb.n * n, n: n }; sk = { mx: sk.mx / sk.n * n, n: n };
    var YB = function (v) { return P.t + h - v / sb.mx * h; }, YK = function (v) { return P.t + h - v / sk.mx * h; }, X = function (i) { return P.l + i * bw + bw / 2; }, s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="kb-chart">';
    for (i = 0; i <= n; i++) { var y = P.t + h - h * i / n; s += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y + '" y2="' + y + '" stroke="#EEF2F6"/><text x="' + (P.l - 7) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11.5" fill="' + C.petrol + '">' + B.fx(sb.mx * i / n) + '</text><text x="' + (W - P.r + 7) + '" y="' + (y + 4) + '" font-size="11.5" fill="#7D8FA0">' + B.fx(sk.mx * i / n) + '</text>'; }
    for (i = 0; i <= M; i++) { var v = d.bul[i]; if (v == null) continue; var yy = YB(v);
      s += '<rect class="kb-col" x="' + (P.l + i * bw + bw * .2) + '" y="' + yy + '" width="' + bw * .6 + '" height="' + (P.t + h - yy) + '" rx="4" fill="#9CD3E2" style="--d:' + i * 40 + 'ms"/>';
      }
    var tp = []; for (i = 0; i < 12; i++) if (tk[i] != null) tp.push(X(i).toFixed(1) + ' ' + YK(tk[i]).toFixed(1));
    if (tp.length) s += '<path d="M' + tp.join(' L') + '" fill="none" stroke="' + C.kuning + '" stroke-width="3" stroke-dasharray="7 6"/>';
    var kp = []; for (i = 0; i <= M; i++) if (d.kum[i] != null) kp.push([X(i), YK(d.kum[i])]);
    s += '<path class="kb-line" d="M' + kp.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L') + '" fill="none" stroke="' + C.petrol + '" stroke-width="3.5" stroke-linejoin="round" pathLength="1"/>';
    kp.forEach(function (p) { s += '<circle class="kb-dot" cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="#fff" stroke="' + C.petrol + '" stroke-width="2.5"/>'; });
    if (!hp) for (i = 0; i <= M; i++) if (d.bul[i] != null) s += '<text x="' + X(i) + '" y="' + (YB(d.bul[i]) + 16) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="' + C.petrol + '" stroke="#9CD3E2" stroke-width="5" stroke-linejoin="round" paint-order="stroke">' + B.fx(d.bul[i]) + '</text>';
    var L = kp[kp.length - 1], xl = X(M) + bw * .36, yk = L ? L[1] : 0, yt = tk[M] != null ? YK(tk[M]) : null;
    if (yt != null && Math.abs(yt - yk) < 16) { if (yt < yk) yt = yk - 16; else yt = yk + 16; }
    if (L) s += '<text x="' + xl + '" y="' + (yk + 4) + '" font-size="13" font-weight="700" fill="#132C42" stroke="#fff" stroke-width="4" paint-order="stroke">' + B.fx(d.kum[M]) + '</text>';
    if (yt != null) s += '<text x="' + xl + '" y="' + (yt + 4) + '" font-size="12.5" font-weight="600" fill="#B58500" stroke="#fff" stroke-width="4" paint-order="stroke">' + B.fx(tk[M]) + '</text>';
    for (i = 0; i <= M; i++) s += '<rect class="kb-click opw-hit" data-m="' + i + '" data-jenis="1" x="' + (P.l + i * bw) + '" y="' + P.t + '" width="' + bw + '" height="' + (h + P.b) + '" rx="6"><title>' + B.BLN[i] + ': ' + B.fx(d.bul[i]) + ' kali, kumulatif ' + B.fx(d.kum[i]) + (tk[i] != null ? ', target ' + B.fx(tk[i]) : '') + '. Klik untuk rincian per UP3.</title></rect>';
    B.BL.forEach(function (b, j) { s += '<text x="' + X(j) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="' + (hp ? 11 : 12.5) + '" fill="' + (j <= M ? '#4A5F73' : '#B4C1CD') + '">' + b + '</text>'; });
    return s + '</svg>'; }
  function subBulan(u) { var M = B.M, d = B.g('gg', u), tk = tgtKum(u), kum = d.kum[M], t = tk[M], sel = t != null ? kum - t : null;
    var ket = sel == null ? '' : sel <= 0 ? 'lebih rendah ' + B.fx(-sel) + ' kali (' + B.fx(-sel / t * 100, 1) + '%)' : 'lebih tinggi ' + B.fx(sel) + ' kali (' + B.fx(sel / t * 100, 1) + '%)';
    return '<div class="opg-bar">' + selUnit(u) + '<div class="opg-ks"><div><small>Gangguan ' + B.BLN[M] + '</small><b>' + B.fx(d.bul[M]) + '</b></div><div><small>Kumulatif s.d. ' + B.BLN[M] + '</small><b>' + B.fx(kum) + '</b></div><div><small>Target (realisasi 2025)</small><b>' + B.fx(t) + '</b></div><div class="opg-cap" style="--c:' + B.st(d.cap[M]) + '"><small>Capaian</small><b>' + B.pc(d.cap[M]) + '</b>' + (u === 'UIW' ? '<em>turun ' + B.fx(d.pct[M], 2) + '% · target turun 5%</em>' : '<em>2 − realisasi ÷ target</em>') + '</div>' + '<div class="' + (sel != null && sel > 0 ? 'opg-up' : 'opg-dn') + '"><small>Dibanding target</small><b>' + (sel == null ? '—' : (sel > 0 ? '▲ ' : '▼ ') + B.fx(Math.abs(sel))) + '</b><em>' + ket + '</em></div></div></div>' +
      chartBulan(u) + '<div class="kb-lg"><span><b style="background:#9CD3E2"></b>Gangguan per bulan (sumbu kiri)</span><span><b style="background:' + B.C.petrol + ';height:4px;vertical-align:3px;width:16px"></b>Kumulatif (sumbu kanan)</span><span><b class="t"></b>Target kumulatif = realisasi 2025 (sumbu kanan)</span></div>'; }
  function totJ(u, sd) { return B.JN.map(function (j) { var a = 0; for (var i = 0; i <= sd; i++) a += B.D.jenis[u][j][i] || 0; return a; }); }
  function chartJenisUnit(u, sd) {
    var J = B.D.jenis[u], hp = window.innerWidth < 700, W = hp ? 380 : 520, H = hp ? 250 : 280, P = { l: 40, r: 8, t: 22, b: 28 }, w = W - P.l - P.r, h = H - P.t - P.b, n = sd + 1, bw = w / Math.max(n, 6), mx = 0, i;
    for (i = 0; i <= sd; i++) { var t = B.JN.reduce(function (a, j) { return a + (J[j][i] || 0); }, 0); if (t > mx) mx = t; }
    var sk = B.nice(mx * 1.1), s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="kb-chart">';
    for (i = 0; i <= sk.n; i++) { var y = P.t + h - h * i / sk.n; s += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y + '" y2="' + y + '" stroke="#EEF2F6"/><text x="' + (P.l - 7) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11.5" fill="#7D8FA0">' + B.fx(sk.mx * i / sk.n) + '</text>'; }
    for (i = 0; i <= sd; i++) { var y0 = P.t + h, x = P.l + i * bw + bw * .17, tot = 0;
      B.JN.forEach(function (j, ji) { var v = J[j][i] || 0; if (!v) return; tot += v; var hh = v / sk.mx * h; y0 -= hh; s += '<rect class="kb-col" x="' + x + '" y="' + y0 + '" width="' + bw * .66 + '" height="' + hh + '" fill="' + B.JW[ji] + '" style="--d:' + i * 40 + 'ms"><title>' + B.BLN[i] + ' · ' + j + ': ' + B.fx(v) + '</title></rect>'; });
      s += '<text x="' + (x + bw * .33) + '" y="' + (y0 - 6) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#132C42">' + B.fx(tot) + '</text>';
      s += '<text x="' + (x + bw * .33) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="#4A5F73">' + B.BL[i] + '</text>'; }
    return s + '</svg>'; }
  function tabelJenisUnit(u, sd) { var J = B.D.jenis[u];
    var r = '<div class="opw-sc"><table class="kb-t opg-t"><thead><tr><th>Bulan</th>' + B.JN.map(function (j, i) { return '<th><i class="opw-dt" style="background:' + B.JW[i] + '"></i>' + j + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>';
    for (var i = 0; i <= sd; i++) { var t = 0; r += '<tr><td>' + B.BL[i] + '</td>' + B.JN.map(function (j) { var v = J[j][i] || 0; t += v; return '<td' + (v ? '' : ' class="opw-0"') + '>' + B.fx(v) + '</td>'; }).join('') + '<td><b>' + B.fx(t) + '</b></td></tr>'; }
    var tt = totJ(u, sd); return r + '<tr class="kb-tot"><td>Jumlah</td>' + tt.map(function (v) { return '<td>' + B.fx(v) + '</td>'; }).join('') + '<td><b>' + B.fx(tt.reduce(function (a, b) { return a + b; }, 0)) + '</b></td></tr></tbody></table></div>'; }
  function subJenis(sd) {
    var rows = B.UP.map(function (x) { var t = totJ(x, sd); return { u: x, t: t, n: t.reduce(function (a, b) { return a + b; }, 0) }; }).sort(function (a, b) { return b.n - a.n; }), mxn = rows[0].n || 1;
    var ut = totJ('UIW', sd), un = ut.reduce(function (a, b) { return a + b; }, 0);
    function pr(v, n) { return n ? B.fx(v / n * 100) + '%' : '—'; }
    var head = '<div class="opg-row opg-hd"><span>Unit</span><span>Komposisi jenis gangguan</span>' + B.JN.map(function (j, i) { return '<span class="opg-n"><i class="opw-dt" style="background:' + B.JW[i] + '"></i>' + j + '</span>'; }).join('') + '<b class="opg-n" style="color:inherit;font-weight:600">Total</b></div>';
    function baris(u, t, n, w, uiw) { return '<div class="opg-row' + (uiw ? ' opg-uiw' : '') + '" data-ju="' + u + '" role="button" tabindex="0" title="Klik untuk jenis gangguan per bulan"><span>' + (uiw ? 'UIW MMU' : u) + '</span><div class="opg-tr"><div class="opg-st" style="width:' + w + '%">' + t.map(function (v, i) { return v ? '<i style="flex:' + v + ';background:' + B.JW[i] + '"></i>' : ''; }).join('') + '</div></div>' +
      t.map(function (v) { return '<span class="opg-n' + (v ? '' : ' opw-0') + '">' + B.fx(v) + '<small>' + pr(v, n) + '</small></span>'; }).join('') + '<b class="opg-n">' + B.fx(n) + ' ›</b></div>'; }
    return '<div class="opg-bar">' + selBulan(sd) + '<p class="kb-q opg-h">Klik unit untuk melihat jenis gangguan per bulan.</p></div><div class="opw-sc"><div class="opg-tb">' + head + baris('UIW', ut, un, 100, true) +
      rows.map(function (r) { return baris(r.u, r.t, r.n, (r.n / mxn * 100).toFixed(1)); }).join('') + '</div></div>' +
      '<div class="kb-lg">' + B.JN.map(function (j, i) { return '<span><b style="background:' + B.JW[i] + '"></b>' + j + '</span>'; }).join('') + '</div>'; }
  function popJenis(u) { var sd = s.sd == null || s.sd > B.M ? B.M : s.sd, jt = totJ(u, sd), jn = jt.reduce(function (a, b) { return a + b; }, 0);
    B.laci('Jenis gangguan per bulan · ' + B.nama(u), 'Januari s.d. ' + B.BLN[sd] + ' 2026: ' + B.fx(jn) + ' kali (' + B.JN.map(function (j, i) { return j.toLowerCase() + ' ' + B.fx(jt[i]); }).join(', ') + ')',
      chartJenisUnit(u, sd) + '<div class="kb-lg">' + B.JN.map(function (j, i) { return '<span><b style="background:' + B.JW[i] + '"></b>' + j + '</span>'; }).join('') + '</div>' + tabelJenisUnit(u, sd), true); }
  function kartuJenis() { return '<h3>Analisis jenis gangguan kumulatif</h3>' + subJenis(s.sd == null || s.sd > B.M ? B.M : s.sd); }
  function bagianGangguan(u) {
    return '<div class="kb-card opg-c" data-k="gg"><h3>Pencapaian kumulatif gangguan penyulang</h3>' + subBulan(u) + '</div>' +
      '<div class="kb-card opg-c" id="opg-j">' + kartuJenis() + '</div>'; }
  function gambarGangguan() { var el = document.getElementById('opg-j'); if (!el) return; el.innerHTML = kartuJenis(); el.classList.remove('kb-go'); B.animasi(el); }
  function bagianKpi(k, u) { var M = B.mk(k), nm = u === 'UIW' ? 'UIW MMU' : 'UP3 ' + u, mode = k === 'rn' ? 'kum' : 'bul';
    var kanan = k === 'rpt' ? '<div class="kb-card"><h3>RPT per UP3</h3><p class="kb-q">Kumulatif s.d. ' + B.BLN[M] + ', makin pendek makin baik.</p>' + rptUP3() + '</div>'
      : k === 'rn' ? '<div class="kb-card"><h3>Rating negatif per UP3</h3><p class="kb-q">Jumlah s.d. ' + B.BLN[M] + ' dibanding kuota target.</p>' + rnUP3() + '</div>'
      : '<div class="kb-card" data-k="' + k + '"><h3>' + B.K[k].n + ' kumulatif · ' + nm + '</h3><p class="kb-q">Garis putus = target kumulatif.</p>' + B.chart(k, u, { h: 260, mode: 'kum' }) + B.legend(k, 'kum', u) + '</div>';
    return '<div class="o3-row opk-r"><div class="kb-card" data-k="' + k + '"><h3>' + B.K[k].n + (mode === 'kum' ? ' kumulatif' : ' per bulan') + ' · ' + nm + '</h3><p class="kb-q">' + B.K[k].ket + '. Garis putus = target.</p>' + B.chips(u) + B.chart(k, u, { h: 260, mode: mode }) + B.legend(k, mode, u) + '</div>' + kanan + '</div>' +
      (k === 'rpt' || k === 'rn' ? '' : '<div class="kb-card"><h3>Capaian ' + B.K[k].n + ' per UP3</h3><p class="kb-q">Diurutkan dari capaian terendah. Batang penuh = 200%, garis tegak = 100%. Klik baris untuk rincian bulanan.</p>' + peringkat(k) + '</div>'); }
  function render() {
    var M = B.M, u = s.u, kk = s.k, J = B.D.jenis; if (!J[u]) u = s.u = 'UIW';
    root.dataset.k = kk || 'gg';
    var tiles = '<div class="o3-ts opk-ts' + (B.ORD.length === 5 ? ' opk-5' : '') + '">' + B.ORD.map(function (k) { var c = B.capNow(k, 'UIW');
      return '<button type="button" class="kb-card o3-t opk-t' + (k === kk ? ' on' : '') + (kk && k !== kk ? ' off' : '') + '" data-ok="' + k + '" aria-expanded="' + (k === kk) + '" aria-label="' + B.K[k].n + ' UIW, capaian ' + B.pc(c) + '. ' + (k === kk ? 'Tutup rincian' : 'Lihat rincian') + '">' + B.gauge(c, B.st(c), 200) + '<b>' + B.K[k].n + '</b><span>' + B.rt(k, 'UIW') + (B.mk(k) < M ? ' · <b>s.d. ' + B.BLN[B.mk(k)] + '</b>' : '') + '</span><i class="opk-c" aria-hidden="true">' + (k === kk ? 'Tutup rincian ▴' : 'Lihat rincian ▾') + '</i></button>'; }).join('') + '</div>';
    var isi = !kk ? '<div class="kb-card"><h3>Ringkasan per unit</h3><p class="kb-q">Klik salah satu kinerja di atas untuk membuka rinciannya. Klik sel untuk rincian bulanan.</p>' + matriks() + SKALA + '</div>'
      : '<div class="opk-jd"><b>Rincian ' + B.K[kk].n + '</b><button type="button" class="opk-x" data-ok="' + kk + '">Tutup ×</button></div>' + (kk === 'gg' ? bagianGangguan(u) : bagianKpi(kk, u));
    root.innerHTML = kepala('Data s.d. ' + B.BLN[M] + ' 2026 · klik kinerja untuk melihat rinciannya') + tiles + '<div class="opk-isi' + (kk ? ' buka' : '') + '">' + isi + '</div>';
    B.animasi(root);
  }

  function gambar() {
    if (sec.hidden) return; var D = susun(); if (!D) return; if (!cache.B) cache.B = mkB(D); B = cache.B;
    var pr = dash.params(), u = pr.up3_oph || 'UIW'; s.u = UNIT.indexOf(u) >= 0 ? u : 'UIW';
    s.k = B.K[pr.oph_kpi] ? pr.oph_kpi : '';
    var kunci = s.k + '|' + s.u + '|' + cache.kr.length + '|' + cache.pr.length + '|' + (window.innerWidth < 700); if (kunci === jejak && root.firstChild) return; jejak = kunci;
    render(); }
  root.addEventListener('click', function (e) {
    if (!B) return;
    var ju = e.target.closest('[data-ju]'); if (ju) { popJenis(ju.getAttribute('data-ju')); return; }
    var c = e.target.closest('.kb-chip'); if (c) { dash.setParams({ up3_oph: c.getAttribute('data-u') }); return; }
    var t = e.target.closest('[data-ok]'); if (t) { var ok = t.getAttribute('data-ok'); dash.setParams({ oph_kpi: s.k === ok ? '' : ok }); return; }
    var k = e.target.closest('.kb-click'); if (!k) return;
    if (k.dataset.jenis) { B.bukaJenis(+k.dataset.m); return; }
    if (k.dataset.m != null && k.closest('[data-k]')) B.bukaBulan(k.closest('[data-k]').dataset.k, +k.dataset.m);
    else if (k.dataset.unit) B.bukaUnit(k.dataset.kk || 'gg', k.dataset.unit); });
  root.addEventListener('change', function (e) { var sl = e.target.closest('[data-opg]'); if (!sl || !B) return;
    if (sl.getAttribute('data-opg') === 'u') dash.setParams({ up3_oph: sl.value }); else { s.sd = +sl.value; gambarGangguan(); } });
  root.addEventListener('keydown', function (e) { var r = e.target.closest('[data-ju]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
  document.addEventListener('click', function (e) { var b = e.target.closest('.opw-jm'); if (b && B) B.bukaJenis(+b.getAttribute('data-jm')); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = document.getElementById('kb-laci'); if (o) o.classList.remove('on'); } });
  window.addEventListener('resize', function () { gambar(); });
  dash.onData(function () { try { gambar(); } catch (e) { console.error('ophardist-web: ' + (e.stack || e)); } });
  new MutationObserver(function () { if (!sec.hidden) { jejak = ''; gambar(); } }).observe(sec, { attributes: true, attributeFilter: ['hidden'] });
})();
