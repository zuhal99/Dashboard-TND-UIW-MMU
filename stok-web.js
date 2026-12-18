/* Sub-tab Stok Material di Rensisdist, permintaan Zuhal 18 Des 2026: tabel per kategori, klik kategori = rincian material.
   MDU: angka = saldo SAP, titik kuning = SAP lebih banyak dari fisik, titik ungu = fisik lebih banyak dari SAP, klik angka = pop up SAP/fisik/selisih (rencana penggunaan tidak ditampilkan, arahan Zuhal 18 Des 2026).
   Data window.__STOK (rensisdist/stok-material/skrip/stok_extract.py) dari sheet Fisik MDU UP3 dan RESUME PB - TD UIW.
   Section #stok tampil bila html punya kelas rs-v-stok (RS_SUB di mdu-web.js). */
(function () {
  'use strict';
  var D = window.__STOK, ref = document.getElementById('slo') || document.getElementById('kinerja');
  if (!D || !ref) return;
  var U = ['Ambon', 'Masohi', 'Saumlaki', 'Tual', 'Ternate', 'Tobelo', 'Sofifi'];
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var st = { mode: 'mdu', buka: {} };
  function E(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(v) { return (+v).toLocaleString('id-ID', { maximumFractionDigits: 1 }); }
  function tgl(s) { var p = s.split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; }
  function nm(s) { return esc(s.replace(/;+/g, ' · ').replace(/\s·\s$/, '')); }
  function grup(list) { var g = [], m = {}; list.forEach(function (i) { if (!m[i.kel]) { m[i.kel] = { k: i.kel, it: [] }; g.push(m[i.kel]); } m[i.kel].it.push(i); }); return g; }
  var GM = grup(D.mdu), GP = grup(D.pb);
  function val(i, u) { return st.mode === 'pb' ? i.u[u] : i.u[u].sap; }
  function catat(i, u) { if (st.mode === 'pb') return ''; var d = i.u[u].sel; return d > 0 ? 'sap' : d < 0 ? 'fis' : ''; }
  function card(l, v, n, c) { return '<div class="stk-card" style="--c:' + c + '"><div class="l">' + l + '</div><div class="v">' + v + '</div><div class="n">' + n + '</div></div>'; }

  var sec = E('section', 'td-panel stk'); sec.id = 'stok'; sec.setAttribute('data-hal', 'Rensisdist'); sec.hidden = true;
  ref.parentNode.insertBefore(sec, ref.nextSibling);
  sec.innerHTML = '<div class="kp-intro"><h2 class="kp-title">Monitoring Stok Material</h2>' +
    '<p class="td-note">Saldo material di gudang UP3 (termasuk ULP). Posisi <b>' + tgl(D.posisi) + '</b>. Sumber: Stock Count Saldo Material UIW MMU (zm_lap_pers_log). Klik baris kategori untuk melihat rincian material.</p></div>' +
    '<div class="td-filterbar stk-fbar"><div class="kp-seg" role="group" aria-label="Jenis material">' +
    '<button type="button" class="kp-segbtn" data-m="mdu" aria-pressed="true">Material MDU</button><button type="button" class="kp-segbtn" data-m="pb" aria-pressed="false">Fast moving PB-TD</button></div>' +
    '<button type="button" class="stk-all" id="stk-all">Buka semua</button></div><div id="stk-isi"></div>';
  var isi = sec.querySelector('#stk-isi'), allb = sec.querySelector('#stk-all');
  sec.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { st.mode = b.getAttribute('data-m'); st.buka = {}; sec.querySelectorAll('[data-m]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); render(); }); });
  allb.addEventListener('click', function () { var G = st.mode === 'pb' ? GP : GM, semua = G.every(function (g) { return st.buka[g.k]; }); G.forEach(function (g) { st.buka[g.k] = !semua; }); render(); });
  function btn(t, k, u, txt) { return st.mode === 'mdu' ? '<button type="button" class="stk-nb" data-t="' + t + '" data-id="' + esc(k) + '" data-u="' + u + '">' + txt + '</button>' : txt; }
  var pop = E('div', 'stk-pop'); pop.hidden = true; document.body.append(pop);
  function tutupPop() { pop.hidden = true; }
  document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.stk-nb')) tutupPop(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tutupPop(); });
  window.addEventListener('scroll', tutupPop, true);
  function bukaPop(b) {
    var t = b.getAttribute('data-t'), id = b.getAttribute('data-id'), u = b.getAttribute('data-u'), it, judul, sat;
    if (t === 'i') { it = D.mdu.filter(function (i) { return i.no === id; }); judul = nm(it[0].nama); }
    else { it = D.mdu.filter(function (i) { return i.kel === id; }); judul = esc(id) + ' <span>(' + it.length + ' material)</span>'; }
    sat = esc(it[0].sat);
    var o = { sap: 0, fis: 0, sel: 0 };
    it.forEach(function (i) { var x = i.u[u]; o.sap += x.sap; o.fis += x.fis; o.sel += x.sel; });
    var ket = o.fis < 0 ? '<p class="w neg">Stok fisik negatif, perlu dicek ulang Log UP3.</p>' : o.sel > 0 ? '<p class="w">Fisik lebih kecil dari SAP sebanyak ' + N(o.sel) + ' ' + sat + '.</p>' : o.sel < 0 ? '<p class="w fis">Fisik lebih besar dari SAP sebanyak ' + N(-o.sel) + ' ' + sat + '.</p>' : '<p class="w ok">SAP dan fisik sama.</p>';
    pop.innerHTML = '<div class="h"><b>UP3 ' + u + '</b><button type="button" class="x" aria-label="Tutup">×</button></div><div class="j">' + judul + (t === 'i' ? '<span>' + esc(id) + '</span>' : '') + '</div>' +
      '<table><tr><td>Stok fisik</td><td class="num"><b>' + N(o.fis) + '</b> ' + sat + '</td></tr><tr><td>Saldo SAP</td><td class="num">' + N(o.sap) + ' ' + sat + '</td></tr><tr class="' + (o.sel ? 'd' : '') + '"><td>Selisih (SAP − fisik)</td><td class="num">' + N(o.sel) + ' ' + sat + '</td></tr>' +
      '</table>' + ket;
    pop.querySelector('.x').addEventListener('click', tutupPop);
    pop.hidden = false;
    var r = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var x = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w)), y = r.bottom + 6; if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
    pop.style.left = x + 'px'; pop.style.top = y + 'px';
  }
  isi.addEventListener('click', function (e) { var nb = e.target.closest('.stk-nb'); if (nb) { e.stopPropagation(); bukaPop(nb); return; } var tr = e.target.closest('tr[data-k]'); if (!tr) return; var k = tr.getAttribute('data-k'); st.buka[k] = !st.buka[k]; render(); });
  isi.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-k]')) { e.preventDefault(); e.target.click(); } });

  function kartu() {
    if (st.mode === 'pb') {
      var s = function (k) { var g = GP.filter(function (x) { return x.k === k; })[0]; return g ? g.it.reduce(function (a, i) { return a + i.tot; }, 0) : 0; };
      return '<div class="stk-cards c4">' + card('kWh meter', N(s('Kwh Meter')) + ' <small>bh</small>', 'semua jenis, 7 UP3', '#2E75B6') +
        card('MCB 1 phasa', N(s('MCB 1 Phasa')) + ' <small>bh</small>', 'semua rating', '#0C9CB4') + card('MCB 3 phasa', N(s('MCB 3 Phasa')) + ' <small>bh</small>', 'semua rating', '#B740DC') +
        card('Kabel tenaga (SR)', N(s('Kabel Tenaga')) + ' <small>m</small>', 'NFA2X 2×10, 2×16, 4×16', '#20507A') + '</div>';
    }
    var sap = 0, fis = 0, ada = 0; D.mdu.forEach(function (i) { U.forEach(function (u) { var d = i.u[u].sel; if (d > 0) sap++; else if (d < 0) fis++; }); if (U.some(function (u) { return i.u[u].sap > 0; })) ada++; });
    return '<div class="stk-cards c4">' + card('Kategori', N(GM.length), 'tiang, konduktor, isolator, trafo, LVSB, kubikel, dll.', '#20507A') +
      card('Jenis material', N(D.mdu.length), N(ada) + ' jenis ada saldo SAP di minimal satu UP3', '#3E9B4F') +
      card('SAP lebih banyak', N(sap), 'material × UP3 dengan SAP > fisik', '#E0A100') + card('Fisik lebih banyak', N(fis), 'material × UP3 dengan fisik > SAP', '#7B3FA0') + '</div>';
  }

  function render() {
    var G = st.mode === 'pb' ? GP : GM;
    allb.textContent = G.every(function (g) { return st.buka[g.k]; }) ? 'Tutup semua' : 'Buka semua';
    var judul = st.mode === 'pb' ? 'Saldo material fast moving Pasang Baru / Tambah Daya per UP3' : 'Saldo SAP material MDU per UP3';
    var h = kartu() + '<div class="td-card stk-box"><div class="stk-hd"><h3>' + judul + '</h3>' +
      (st.mode === 'mdu' ? '<div class="stk-leg2"><span class="dt sap"></span>SAP lebih banyak dari fisik<span class="dt fis"></span>fisik lebih banyak dari SAP</div>' : '') + '</div>' +
      '<div class="stk-tw"><table class="stk2"><thead><tr><th class="stk-stk">Kategori / material</th><th class="c">Sat</th>' + U.map(function (u) { return '<th class="num">' + u + '</th>'; }).join('') + '<th class="num stk-tc">Total UIW</th></tr></thead><tbody>';
    G.forEach(function (g) {
      var sat = g.it[0].sat, sum = {}, tot = 0, nc = { sap: 0, fis: 0 };
      U.forEach(function (u) { sum[u] = 0; g.it.forEach(function (i) { sum[u] += val(i, u); var c = catat(i, u); if (c) nc[c]++; }); tot += sum[u]; });
      var b = !!st.buka[g.k];
      h += '<tr class="kat' + (b ? ' on' : '') + '" data-k="' + esc(g.k) + '" tabindex="0" aria-expanded="' + b + '"><td class="stk-stk"><span class="car">' + (b ? '−' : '+') + '</span>' + esc(g.k) +
        '<span class="jm">' + g.it.length + ' material</span>' + (nc.sap ? '<span class="bd sap" title="SAP lebih banyak dari fisik">' + nc.sap + ' SAP lebih</span>' : '') + (nc.fis ? '<span class="bd fis" title="Fisik lebih banyak dari SAP">' + nc.fis + ' fisik lebih</span>' : '') + '</td><td class="c sat">' + esc(sat) + '</td>' +
        U.map(function (u) { return '<td class="num' + (sum[u] ? '' : ' z') + '">' + btn('g', g.k, u, N(sum[u])) + '</td>'; }).join('') + '<td class="num stk-tc">' + N(tot) + '</td></tr>';
      if (b) g.it.forEach(function (i, ix) {
        var t = 0;
        h += '<tr class="mat' + (ix === g.it.length - 1 ? ' last' : '') + '"><td class="stk-stk"><span class="mn">' + nm(i.nama) + '</span><span class="no">' + i.no + '</span></td><td class="c sat">' + esc(i.sat) + '</td>' + U.map(function (u) {
          var v = val(i, u), c = catat(i, u); t += v;
          return '<td class="num' + (v ? '' : ' z') + '">' + btn('i', i.no, u, (v ? N(v) : '–') + (c ? '<span class="dt ' + c + '"></span>' : '')) + '</td>'; }).join('') + '<td class="num stk-tc">' + (t ? N(t) : '–') + '</td></tr>';
      });
    });
    isi.innerHTML = h + '</tbody></table></div><p class="td-note stk-ft">' + (st.mode === 'mdu' ? 'Angka = saldo SAP. Jumlah kategori dihitung dari material dengan satuan yang sama. Klik angka untuk melihat saldo SAP, stok fisik, dan selisih.' : 'Jumlah sudah termasuk saldo ULP.') + '</p></div>';
  }
  render();
})();
