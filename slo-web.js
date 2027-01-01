/* Sub-tab SLO di tab Rensisdist (versi web), permintaan Zuhal 9 Des 2026, Konsep 1 (rekap tahunan); filter dropdown ceklis (bisa pilih lebih dari satu) sejak 9 Des 2026;
   tabel berkelompok (judul dua tingkat SLO | volume per jenis, baris total biru) sejak 15 Des 2026;
   tabel bergaris (border penuh), label Gardu Distribusi/JTM/JTR/PHB-TM, kolom PHB-TM sejajar dengan kelompok lain sejak 1 Jan 2027.
   Data: window.__SLO dari slo-data.js (dibuat rensisdist/slo/skrip/slo_extract.py dari file SLO Terbit 2024-2025 dan 2026).
   Sub-tab dipilih lewat RS_SUB di mdu-web.js; section #slo tampil bila html punya kelas rs-v-slo (lihat slo-web.css). */
(function () {
  'use strict';
  var D = window.__SLO, ref = document.getElementById('mdu') || document.getElementById('kinerja');
  if (!D || !ref) return;
  var K = D.kolom, R = D.baris.map(function (b) { var o = {}; K.forEach(function (k, i) { o[k] = b[i]; }); o.y = +o.t.slice(0, 4); o.m = +o.t.slice(5, 7) - 1; return o; });

  var UP3 = ['Ambon', 'Masohi', 'Saumlaki', 'Tual', 'Ternate', 'Tobelo', 'Sofifi'];
  var BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var J = { G: ['Gardu Distribusi', '#2E75B6', 'Gardu'], TM: ['JTM', '#0C9CB4', 'JTM'], TR: ['JTR', '#E0A100', 'JTR'], PHB: ['PHB-TM', '#B740DC', 'PHB-TM'] };
  var KAT = { PLN: 'Instalasi PLN', APLN: 'Lisdes APLN', ABT: 'Lisdes ABT' };
  var KC = { PLN: '#1F4C73', APLN: '#0C9CB4', ABT: '#F4625E' };
  var TH = []; R.forEach(function (r) { if (TH.indexOf(r.y) < 0) TH.push(r.y); }); TH.sort();
  var tahunPos = +D.posisi.slice(0, 4);
  var OPS = { y: TH.map(String), k: Object.keys(KAT), u: UP3 };
  var NAMA = { y: 'tahun', k: 'kategori', u: 'UP3' };
  var st = { y: [String(tahunPos)], k: OPS.k.slice(), u: UP3.slice() };
  try { var sv = JSON.parse(localStorage.getItem('slo-f2') || '{}');
    ['y', 'k', 'u'].forEach(function (f) { if (Array.isArray(sv[f])) { var v = sv[f].filter(function (x) { return OPS[f].indexOf(x) >= 0; }); if (v.length) st[f] = v; } }); } catch (e) {}
  function semua(f) { return st[f].length === OPS[f].length; }
  function lbl(f, v) { return f === 'k' ? KAT[v] : v; }
  function ringkas(f) { return semua(f) ? 'Semua ' + NAMA[f] : st[f].length <= 2 ? st[f].map(function (v) { return lbl(f, v); }).join(', ') : st[f].length + ' ' + NAMA[f] + ' dipilih'; }

  function E(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fx(v, d) { return v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function N(v) { return v.toLocaleString('id-ID'); }
  function tgl(s) { var p = s.split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; }
  function hari(r) { return Math.round((new Date(r.t) - new Date(r.p)) / 864e5); }
  function med(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
  function cnt(a, j) { return a.filter(function (r) { return r.j === j; }).length; }
  function vol(a, j) { var s = 0; a.forEach(function (r) { if (r.j === j) s += r.v; }); return s; }
  function pos() { return tgl(D.posisi); }

  var sec = E('section', 'td-panel slo'); sec.id = 'slo'; sec.setAttribute('data-hal', 'Rensisdist'); sec.hidden = true;
  ref.parentNode.insertBefore(sec, ref.nextSibling);
  function dd(f, judul) {
    return '<span class="td-flabel" id="slo-l' + f + '">' + judul + '</span><div class="slo-dd" data-f="' + f + '"><button type="button" class="dash-select slo-ddb" aria-haspopup="true" aria-expanded="false" aria-labelledby="slo-l' + f + '"></button>' +
      '<div class="slo-ddm" hidden role="group" aria-label="Pilih ' + NAMA[f] + '"><label class="slo-all"><input type="checkbox" data-v="*"> Semua ' + NAMA[f] + '</label>' +
      OPS[f].map(function (v) { return '<label><input type="checkbox" data-v="' + esc(v) + '"> ' + esc(lbl(f, v)) + '</label>'; }).join('') + '</div></div>';
  }
  sec.innerHTML = '<div class="kp-intro"><h2 class="kp-title">SLO terbit · Instalasi distribusi UIW MMU</h2>' +
    '<p class="td-note">Sertifikat Laik Operasi (SLO) yang sudah terbit untuk gardu distribusi, JTM, JTR, dan PHB-TM. Posisi data <b>' + pos() + '</b> (tanggal terbit terakhir). Sumber: file SLO Terbit 2024–2025 dan SLO Terbit UIW MMU 2026 (sheet Daftar SLO), tanpa SLO pembangkit dan bay trafo.</p></div>' +
    '<div class="td-filterbar slo-fbar">' +
    dd('y', 'Tahun') + dd('k', 'Kategori') + dd('u', 'UP3') + '</div>' +
    '<div id="slo-isi"></div>';
  var isi = sec.querySelector('#slo-isi');
  function syncDd() {
    sec.querySelectorAll('.slo-dd').forEach(function (d) { var f = d.getAttribute('data-f');
      d.querySelector('.slo-ddb').textContent = ringkas(f);
      d.querySelectorAll('input').forEach(function (c) { var v = c.getAttribute('data-v');
        if (v === '*') { c.checked = semua(f); c.indeterminate = !semua(f) && st[f].length > 0; } else c.checked = st[f].indexOf(v) >= 0; }); });
  }
  function tutup(kecuali) { sec.querySelectorAll('.slo-dd').forEach(function (d) { if (d === kecuali) return; d.querySelector('.slo-ddm').hidden = true; d.querySelector('.slo-ddb').setAttribute('aria-expanded', 'false'); }); }
  sec.querySelectorAll('.slo-dd').forEach(function (d) {
    var f = d.getAttribute('data-f'), b = d.querySelector('.slo-ddb'), m = d.querySelector('.slo-ddm');
    b.addEventListener('click', function () { tutup(d); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); });
    m.addEventListener('change', function (e) {
      var v = e.target.getAttribute('data-v');
      if (v === '*') st[f] = e.target.checked ? OPS[f].slice() : [];
      else st[f] = OPS[f].filter(function (x) { return x === v ? e.target.checked : st[f].indexOf(x) >= 0; });
      try { localStorage.setItem('slo-f2', JSON.stringify(st)); } catch (x) {}
      syncDd(); render();
    });
  });
  document.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.slo-dd')) tutup(null); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tutup(null); });
  syncDd();

  function legJ() { return '<div class="slo-leg">' + ['G', 'TM', 'TR', 'PHB'].map(function (j) { return '<span style="--c:' + J[j][1] + '">' + J[j][0] + '</span>'; }).join('') + '</div>'; }
  function heat(v, m) { var t = m ? v / m : 0; return v ? 'background:rgba(31,76,115,' + (0.1 + 0.8 * t).toFixed(2) + ');color:' + (t > 0.45 ? '#fff' : 'var(--color-fg)') : ''; }
  function card(l, v, u, n, c) { return '<div class="slo-card" style="--c:' + c + '"><div class="l">' + l + '</div><div class="v">' + v + ' <small>' + u + '</small></div><div class="n">' + n + '</div></div>'; }

  var A = [], kol = [];
  function render() {
    var semuaY = st.y.length > 1, YS = st.y.map(Number).sort();
    A = R.filter(function (r) { return st.y.indexOf(String(r.y)) >= 0 && st.k.indexOf(r.k) >= 0 && st.u.indexOf(r.u) >= 0; });
    if (!A.length) { isi.innerHTML = '<div class="td-card slo-kosong">' + (st.y.length && st.k.length && st.u.length ? 'Tidak ada SLO terbit untuk saringan ini.' : 'Centang minimal satu tahun, satu kategori, dan satu UP3.') + '</div>'; return; }
    var grp = semuaY ? YS.map(function (y) { return { l: String(y), L: String(y) + (y === tahunPos ? ' (s.d. ' + pos().replace(/ \d{4}$/, '') + ')' : ''), f: function (r) { return r.y === y; } }; })
                     : BL.map(function (b, i) { return { l: b, L: BLN[i], f: function (r) { return r.m === i; } }; });
    grp.forEach(function (g) { g.a = A.filter(g.f); });
    kol = grp;
    var gMax = grp.reduce(function (m, g) { return g.a.length > m.a.length ? g : m; }, grp[0]);
    var katTxt = semua('k') ? 'semua kategori' : st.k.map(function (k) { return KAT[k]; }).join(', ');
    var thTxt = semua('y') ? TH[0] + ' s.d. ' + TH[TH.length - 1] : 'Tahun ' + YS.join(', ');
    var h = '<div class="slo-cards">' +
      card('Total SLO terbit', N(A.length), 'SLO', thTxt + ' · ' + katTxt + (semua('u') ? '' : ' · ' + (st.u.length <= 2 ? 'UP3 ' + st.u.join(', ') : st.u.length + ' UP3')) + '<br>tertinggi ' + gMax.L + ' (' + gMax.a.length + ' SLO)', 'var(--pln-blue-dark,#1F4C73)') +
      card('Gardu Distribusi', N(vol(A, 'G')), 'kVA', cnt(A, 'G') + ' SLO gardu', J.G[1]) +
      card('JTM', fx(vol(A, 'TM'), 1), 'kms', cnt(A, 'TM') + ' SLO JTM', J.TM[1]) +
      card('JTR', fx(vol(A, 'TR'), 1), 'kms', cnt(A, 'TR') + ' SLO JTR', '#B07D00') +
      card('Lama proses (median)', med(A.map(hari)), 'hari', 'dari tanggal permohonan s.d. tanggal terbit', '#5B6C7D') + '</div>';

    // Tabel berkelompok gaya Excel (Konsep 1 desain ulang tabel, dipilih Zuhal 15 Des 2026)
    var ups = UP3.filter(function (u) { return st.u.indexOf(u) >= 0; });
    var perUp = ups.map(function (u) { return { u: u, a: A.filter(function (r) { return r.u === u; }) }; }).sort(function (x, y) { return y.a.length - x.a.length; });
    var totL = semua('u') ? 'UIW MMU' : 'Total';
    var JJ = ['G', 'TM', 'TR', 'PHB'];
    var VU = { G: 'kVA', TM: 'kms', TR: 'kms', PHB: 'unit' };
    function fv(j, v) { return j === 'G' ? N(v) : j === 'PHB' ? N(v) : fx(v, 1); }
    function z(v, s) { return v ? s : '<span class="st-0">–</span>'; }
    var last = semuaY ? grp.length - 1 : Math.max.apply(null, A.map(function (r) { return r.m; }));
    var G2 = grp.slice(0, last + 1);
    var kat2 = '';
    if (st.k.length > 1) {
      var ks = Object.keys(KAT).map(function (k) { return [k, A.filter(function (r) { return r.k === k; }).length]; }).filter(function (x) { return x[1]; });
      kat2 = '<div class="st-kat"><span class="st-kat-l">Komposisi kategori</span><div class="slo-kbar">' + ks.map(function (x) { return '<i style="width:' + (x[1] / A.length * 100) + '%;background:' + KC[x[0]] + '" title="' + KAT[x[0]] + ': ' + x[1] + ' SLO"></i>'; }).join('') + '</div><div class="slo-leg">' + ks.map(function (x) { return '<span style="--c:' + KC[x[0]] + '">' + KAT[x[0]] + ' · ' + N(x[1]) + ' (' + fx(x[1] / A.length * 100, 0) + '%)</span>'; }).join('') + '</div></div>';
    }
    var mx = Math.max.apply(null, grp.map(function (g) { return g.a.length; })) || 1;
    var chartB = legJ() + '<div class="slo-cols' + (semuaY ? ' th' : '') + '">' + grp.map(function (g) {
        return '<div class="slo-col" title="' + esc(g.L) + ': ' + g.a.length + ' SLO">' + (g.a.length ? '<b>' + g.a.length + '</b>' : '') + ['PHB', 'TR', 'TM', 'G'].map(function (j) { var c = cnt(g.a, j); return c ? '<i style="height:' + (c / mx * 100) + '%;background:' + J[j][1] + '"></i>' : ''; }).join('') + '</div>'; }).join('') + '</div>' +
      '<div class="slo-xl' + (semuaY ? ' th' : '') + '">' + grp.map(function (g) { return '<span>' + g.l + '</span>'; }).join('') + '</div>';
    var gl = semuaY ? 'Tahun' : 'Bulan';

    {
      var head2 = function (c1) { return '<thead><tr><th rowspan="2" class="st-stk">' + c1 + '</th>' +
        ['G', 'TM', 'TR'].map(function (j) { return '<th colspan="2" class="st-gh" style="--c:' + J[j][1] + '">' + J[j][0] + '</th>'; }).join('') +
        '<th class="st-gh" style="--c:' + J.PHB[1] + '">PHB-TM</th><th colspan="2" class="st-gh st-ght">Total</th></tr><tr>' +
        ['G', 'TM', 'TR'].map(function (j) { return '<th class="num st-sub">SLO</th><th class="num st-sub st-v">' + VU[j] + '</th>'; }).join('') + '<th class="num st-sub">SLO</th><th class="num st-sub">SLO</th><th class="num st-sub">Porsi</th></tr></thead>'; };
      var row1 = function (n, a, cls, tot) { return '<tr class="' + (cls || '') + '"><td class="st-stk">' + n + '</td>' +
        ['G', 'TM', 'TR'].map(function (j) { var c = cnt(a, j); return '<td class="num">' + z(c, N(c)) + '</td><td class="num st-v">' + z(c, fv(j, vol(a, j))) + '</td>'; }).join('') +
        '<td class="num">' + z(cnt(a, 'PHB'), N(cnt(a, 'PHB'))) + '</td><td class="num st-t"><b>' + z(a.length, N(a.length)) + '</b></td><td class="num st-t st-p"><span class="st-bar"><i style="width:' + (tot ? a.length / tot * 100 : 0) + '%"></i></span>' + (tot ? fx(a.length / tot * 100, 1) + '%' : '') + '</td></tr>'; };
      h += '<div class="td-card slo-box"><div class="st-hd"><h3>A. Rekap per UP3 dan jenis instalasi</h3><span class="st-pill">' + N(A.length) + ' SLO</span></div><p class="td-note slo-sub">Setiap jenis instalasi punya dua kolom: jumlah SLO dan volumenya. Urut dari SLO terbanyak.</p>' +
        '<div class="slo-scroll st-wrap"><table class="st st1">' + head2('UP3') + '<tbody>' + perUp.map(function (x) { return row1(x.u, x.a, '', A.length); }).join('') + '</tbody>' +
        (ups.length > 1 ? '<tfoot>' + row1(totL, A, 'st-tot', A.length) + '</tfoot>' : '') + '</table></div>' + kat2 + '</div>';
      h += '<div class="td-card slo-box"><div class="st-hd"><h3>B. SLO terbit per ' + gl.toLowerCase() + '</h3></div><p class="td-note slo-sub">Grafik ditumpuk menurut jenis instalasi; tabel di bawahnya memuat jumlah dan volume per ' + gl.toLowerCase() + '.</p>' + chartB +
        '<div class="slo-scroll st-wrap st-mt"><table class="st st1">' + head2(gl) + '<tbody>' + G2.map(function (g) { return row1(g.L, g.a, '', A.length); }).join('') + '</tbody><tfoot>' + row1('Jumlah', A, 'st-tot', A.length) + '</tfoot></table></div></div>';
      var hm = ups.map(function (u) { return grp.map(function (g) { return g.a.filter(function (r) { return r.u === u; }).length; }); });
      var hmx = Math.max.apply(null, [].concat.apply([], hm)) || 1;
      h += '<div class="td-card slo-box"><div class="st-hd"><h3>C. Sebaran ' + gl.toLowerCase() + ' × UP3</h3></div><p class="td-note slo-sub">Jumlah SLO terbit. Warna makin gelap makin banyak. Klik angka untuk melihat daftar SLO-nya.</p>' +
        '<div class="slo-scroll st-wrap"><table class="st st1 st-heat"><thead><tr><th class="st-stk">UP3</th>' + grp.map(function (g) { return '<th class="c">' + g.l + '</th>'; }).join('') + '<th class="num st-ght">Total</th></tr></thead><tbody>' +
        ups.map(function (u, k) { var t = 0; hm[k].forEach(function (v) { t += v; });
          return '<tr><td class="st-stk">' + u + '</td>' + hm[k].map(function (v, i) { return '<td class="c" style="' + heat(v, hmx) + '">' + (v ? '<button type="button" data-u="' + u + '" data-g="' + i + '">' + v + '</button>' : '<span class="st-0">–</span>') + '</td>'; }).join('') +
            '<td class="num st-t"><button type="button" data-u="' + u + '" data-g="-1"><b>' + t + '</b></button></td></tr>'; }).join('') + '</tbody>' +
        (ups.length > 1 ? '<tfoot><tr class="st-tot"><td class="st-stk">' + totL + '</td>' + grp.map(function (g) { return '<td class="c">' + z(g.a.length, g.a.length) + '</td>'; }).join('') + '<td class="num st-t">' + A.length + '</td></tr></tfoot>' : '') + '</table></div></div>';
    }

    h += '<details class="slo-cat"><summary>Definisi SLO</summary><ol>' +
      '<li>Data dari sheet Daftar SLO kedua file (status SLO Terbit). SLO pembangkit (PLTD, PLTMG) dan bay trafo tidak dihitung.</li>' +
      '<li>JTM = SUTM + SKTM, JTR = SUTR, dalam kms. Gardu dalam kVA. PHB-TM dihitung jumlah unit, karena volume di file berisi kV/kA.</li>' +
      '<li>UP3 dari kolom Unit Pelaksana (Final). Kategori dari kolom Kategori Program (Instalasi PLN, Lisdes APLN, Lisdes ABT).</li>' +
      '<li>Lama proses = tanggal terbit dikurangi tanggal permohonan, nilai tengah (median).</li></ol></details>';
    isi.innerHTML = h;
    isi.querySelectorAll('button[data-u]').forEach(function (b) { b.addEventListener('click', function () { daftar(b.getAttribute('data-u'), +b.getAttribute('data-g')); }); });
  }

  // daftar SLO (pop up)
  var dlg = E('div', 'slo-dlg'); dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); document.body.append(dlg);
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.slo-x')) dlg.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') dlg.hidden = true; });
  function daftar(u, gi) {
    var a = A.filter(function (r) { return r.u === u && (gi < 0 || kol[gi].f(r)); });
    var jud = 'UP3 ' + u + ' · ' + (gi < 0 ? (st.y.length > 1 ? 'tahun ' + st.y.slice().sort().join(', ') : st.y[0]) : kol[gi].L + (st.y.length > 1 ? '' : ' ' + st.y[0]));
    dlg.innerHTML = '<div class="slo-pop"><div class="slo-pop-h"><div><h3>' + esc(jud) + '</h3><p class="td-note">' + a.length + ' SLO terbit · ' + (semua('k') ? 'semua kategori' : st.k.map(function (k) { return KAT[k]; }).join(', ')) + '</p></div><button type="button" class="slo-x" aria-label="Tutup">×</button></div>' +
      '<div class="slo-pop-b"><table class="slo-t"><thead><tr><th>Terbit</th><th>Instalasi</th><th>ULP</th><th class="num">Volume</th><th class="num">Proses</th><th>No. sertifikat</th></tr></thead><tbody>' +
      a.map(function (r) { var t = r.t.split('-');
        return '<tr><td class="nw">' + +t[2] + ' ' + BL[+t[1] - 1] + ' ' + t[0] + '</td><td><span class="slo-tag" style="--c:' + J[r.j][1] + '">' + J[r.j][2] + '</span> ' + esc(r.n) + '<div class="sm">' + KAT[r.k] + '</div></td><td>' + esc(r.ulp) + '</td><td class="num">' +
          (r.j === 'G' ? N(r.v) + ' kVA' : r.j === 'PHB' ? '1 unit' : fx(r.v, 2) + ' kms') + '</td><td class="num">' + hari(r) + ' hari</td><td class="sm nw">' + esc(r.s) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
    dlg.hidden = false; dlg.querySelector('.slo-x').focus();
  }

  render();
})();
