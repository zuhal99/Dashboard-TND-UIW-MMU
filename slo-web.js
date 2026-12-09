/* Sub-tab SLO di tab Rensisdist (versi web), permintaan Zuhal 9 Des 2026, Konsep 1 (rekap tahunan, filter dropdown).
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
  var J = { G: ['Gardu distribusi', '#2E75B6', 'Gardu'], TM: ['JTM (SUTM + SKTM)', '#0C9CB4', 'JTM'], TR: ['JTR (SUTR)', '#E0A100', 'JTR'], PHB: ['PHB-TM', '#B740DC', 'PHB-TM'] };
  var KAT = { PLN: 'Instalasi PLN', APLN: 'Lisdes APLN', ABT: 'Lisdes ABT' };
  var KC = { PLN: '#1F4C73', APLN: '#0C9CB4', ABT: '#F4625E' };
  var TH = []; R.forEach(function (r) { if (TH.indexOf(r.y) < 0) TH.push(r.y); }); TH.sort();
  var tahunPos = +D.posisi.slice(0, 4);
  var st = { y: String(tahunPos), k: 'Semua', u: 'Semua' };
  try { var sv = JSON.parse(localStorage.getItem('slo-f') || '{}'); if (sv.y) st.y = sv.y; if (sv.k) st.k = sv.k; } catch (e) {}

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
  var opt = function (v, t, on) { return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  sec.innerHTML = '<div class="kp-intro"><h2 class="kp-title">SLO terbit · Instalasi distribusi UIW MMU</h2>' +
    '<p class="td-note">Sertifikat Laik Operasi (SLO) yang sudah terbit untuk gardu distribusi, JTM, JTR, dan PHB-TM. Posisi data <b>' + pos() + '</b> (tanggal terbit terakhir). Sumber: file SLO Terbit 2024–2025 dan SLO Terbit UIW MMU 2026 (sheet Daftar SLO), tanpa SLO pembangkit dan bay trafo.</p></div>' +
    '<div class="td-filterbar slo-fbar">' +
    '<label class="td-flabel" for="slo-y">Tahun</label><select class="dash-select" id="slo-y">' + opt('Semua', 'Semua tahun', st.y === 'Semua') + TH.map(function (y) { return opt(String(y), String(y), String(y) === st.y); }).join('') + '</select>' +
    '<label class="td-flabel" for="slo-k">Kategori</label><select class="dash-select" id="slo-k">' + opt('Semua', 'Semua kategori', st.k === 'Semua') + Object.keys(KAT).map(function (k) { return opt(k, KAT[k], k === st.k); }).join('') + '</select>' +
    '<label class="td-flabel" for="slo-u">UP3</label><select class="dash-select" id="slo-u">' + opt('Semua', 'Semua UP3', true) + UP3.map(function (u) { return opt(u, u, false); }).join('') + '</select></div>' +
    '<div id="slo-isi"></div>';
  var isi = sec.querySelector('#slo-isi');
  ['y', 'k', 'u'].forEach(function (k) {
    sec.querySelector('#slo-' + k).addEventListener('change', function (e) {
      st[k] = e.target.value; try { localStorage.setItem('slo-f', JSON.stringify({ y: st.y, k: st.k })); } catch (x) {} render(); });
  });

  function legJ() { return '<div class="slo-leg">' + ['G', 'TM', 'TR', 'PHB'].map(function (j) { return '<span style="--c:' + J[j][1] + '">' + J[j][0] + '</span>'; }).join('') + '</div>'; }
  function heat(v, m) { var t = m ? v / m : 0; return v ? 'background:rgba(31,76,115,' + (0.1 + 0.8 * t).toFixed(2) + ');color:' + (t > 0.45 ? '#fff' : 'var(--color-fg)') : ''; }
  function card(l, v, u, n, c) { return '<div class="slo-card" style="--c:' + c + '"><div class="l">' + l + '</div><div class="v">' + v + ' <small>' + u + '</small></div><div class="n">' + n + '</div></div>'; }

  var A = [], kol = [];
  function render() {
    var semuaY = st.y === 'Semua';
    A = R.filter(function (r) { return (semuaY || r.y === +st.y) && (st.k === 'Semua' || r.k === st.k) && (st.u === 'Semua' || r.u === st.u); });
    if (!A.length) { isi.innerHTML = '<div class="td-card slo-kosong">Tidak ada SLO terbit untuk saringan ini.</div>'; return; }
    var grp = semuaY ? TH.map(function (y) { return { l: String(y), L: String(y) + (y === tahunPos ? ' (s.d. ' + pos().replace(/ \d{4}$/, '') + ')' : ''), f: function (r) { return r.y === y; } }; })
                     : BL.map(function (b, i) { return { l: b, L: BLN[i], f: function (r) { return r.m === i; } }; });
    grp.forEach(function (g) { g.a = A.filter(g.f); });
    kol = grp;
    var gMax = grp.reduce(function (m, g) { return g.a.length > m.a.length ? g : m; }, grp[0]);
    var katTxt = st.k === 'Semua' ? 'semua kategori' : KAT[st.k];
    var h = '<div class="slo-cards">' +
      card('Total SLO terbit', N(A.length), 'SLO', (semuaY ? TH[0] + ' s.d. ' + TH[TH.length - 1] : 'Tahun ' + st.y) + ' · ' + katTxt + '<br>tertinggi ' + gMax.L + ' (' + gMax.a.length + ' SLO)', 'var(--pln-blue-dark,#1F4C73)') +
      card('Gardu distribusi', N(vol(A, 'G')), 'kVA', cnt(A, 'G') + ' SLO gardu', J.G[1]) +
      card('Jaringan TM', fx(vol(A, 'TM'), 1), 'kms', cnt(A, 'TM') + ' SLO SUTM/SKTM', J.TM[1]) +
      card('Jaringan TR', fx(vol(A, 'TR'), 1), 'kms', cnt(A, 'TR') + ' SLO SUTR', '#B07D00') +
      card('Lama proses (median)', med(A.map(hari)), 'hari', 'dari tanggal permohonan s.d. tanggal terbit', '#5B6C7D') + '</div>';

    // A. per UP3
    var perUp = UP3.filter(function (u) { return st.u === 'Semua' || u === st.u; }).map(function (u) { return { u: u, a: A.filter(function (r) { return r.u === u; }) }; })
      .sort(function (x, y) { return y.a.length - x.a.length; });
    var row = function (n, a, cls) { return '<tr class="' + (cls || '') + '"><td>' + n + '</td><td class="num">' + cnt(a, 'G') + '<div class="sm">' + N(vol(a, 'G')) + ' kVA</div></td><td class="num">' + cnt(a, 'TM') + '<div class="sm">' + fx(vol(a, 'TM'), 1) + ' kms</div></td><td class="num">' + cnt(a, 'TR') + '<div class="sm">' + fx(vol(a, 'TR'), 1) + ' kms</div></td><td class="num slo-hp-x">' + cnt(a, 'PHB') + '</td><td class="num"><b>' + a.length + '</b><div class="sm">' + fx(a.length / A.length * 100, 1) + '%</div></td></tr>'; };
    var katBar = '';
    if (st.k === 'Semua') {
      var ks = Object.keys(KAT).map(function (k) { return [k, A.filter(function (r) { return r.k === k; }).length]; }).filter(function (x) { return x[1]; });
      katBar = '<h3 class="slo-h3b">Komposisi kategori</h3><div class="slo-leg">' + ks.map(function (x) { return '<span style="--c:' + KC[x[0]] + '">' + KAT[x[0]] + ' · ' + N(x[1]) + '</span>'; }).join('') + '</div>' +
        '<div class="slo-kbar">' + ks.map(function (x) { return '<i style="width:' + (x[1] / A.length * 100) + '%;background:' + KC[x[0]] + '" title="' + KAT[x[0]] + ': ' + x[1] + ' SLO"></i>'; }).join('') + '</div>';
    }
    h += '<div class="slo-row"><div class="td-card slo-box"><h3>A. Rekap per UP3 dan jenis instalasi</h3><p class="td-note slo-sub">Jumlah SLO, dengan volume di bawahnya. Urut dari SLO terbanyak.</p>' +
      '<div class="slo-scroll"><table class="slo-t"><thead><tr><th>UP3</th><th class="num">Gardu</th><th class="num">JTM</th><th class="num">JTR</th><th class="num slo-hp-x">PHB-TM</th><th class="num">Total</th></tr></thead><tbody>' +
      perUp.map(function (x) { return row(x.u, x.a); }).join('') + (st.u === 'Semua' ? row('UIW', A, 'tot') : '') + '</tbody></table></div>' + katBar + '</div>';

    // B. per bulan / tahun
    var mx = Math.max.apply(null, grp.map(function (g) { return g.a.length; })) || 1;
    var last = semuaY ? grp.length - 1 : Math.max.apply(null, A.map(function (r) { return r.m; }));
    h += '<div class="td-card slo-box"><h3>B. SLO terbit per ' + (semuaY ? 'tahun' : 'bulan') + '</h3><p class="td-note slo-sub">Jumlah SLO per ' + (semuaY ? 'tahun' : 'bulan') + ' terbit, ditumpuk menurut jenis instalasi.' + (semuaY ? ' Tahun ' + tahunPos + ' s.d. ' + pos() + '.' : '') + '</p>' + legJ() +
      '<div class="slo-cols' + (semuaY ? ' th' : '') + '">' + grp.map(function (g) {
        return '<div class="slo-col" title="' + esc(g.L) + ': ' + g.a.length + ' SLO">' + (g.a.length ? '<b>' + g.a.length + '</b>' : '') + ['PHB', 'TR', 'TM', 'G'].map(function (j) { var c = cnt(g.a, j); return c ? '<i style="height:' + (c / mx * 100) + '%;background:' + J[j][1] + '"></i>' : ''; }).join('') + '</div>'; }).join('') + '</div>' +
      '<div class="slo-xl' + (semuaY ? ' th' : '') + '">' + grp.map(function (g) { return '<span>' + g.l + '</span>'; }).join('') + '</div>' +
      '<div class="slo-scroll"><table class="slo-t slo-tb"><thead><tr><th>' + (semuaY ? 'Tahun' : 'Bulan') + '</th><th class="num">SLO</th><th class="num">Gardu</th><th class="num">JTM</th><th class="num">JTR</th></tr></thead><tbody>' +
      grp.slice(0, last + 1).map(function (g) { return '<tr><td>' + g.L + '</td><td class="num">' + g.a.length + '</td><td class="num">' + N(vol(g.a, 'G')) + ' kVA</td><td class="num">' + fx(vol(g.a, 'TM'), 1) + ' kms</td><td class="num">' + fx(vol(g.a, 'TR'), 1) + ' kms</td></tr>'; }).join('') +
      '</tbody></table></div></div></div>';

    // C. sebaran
    var ups = UP3.filter(function (u) { return st.u === 'Semua' || u === st.u; });
    var hm = ups.map(function (u) { return grp.map(function (g) { return g.a.filter(function (r) { return r.u === u; }).length; }); });
    var hmx = Math.max.apply(null, [].concat.apply([], hm)) || 1;
    h += '<div class="td-card slo-box"><h3>C. Sebaran ' + (semuaY ? 'tahun' : 'bulan') + ' × UP3</h3><p class="td-note slo-sub">Makin gelap makin banyak SLO terbit. Klik angka untuk melihat daftar SLO-nya.</p>' +
      '<div class="slo-scroll"><table class="slo-t slo-heat"><thead><tr><th>UP3</th>' + grp.map(function (g) { return '<th class="c">' + g.l + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody>' +
      ups.map(function (u, k) { var t = 0; hm[k].forEach(function (v) { t += v; });
        return '<tr><td>' + u + '</td>' + hm[k].map(function (v, i) { return '<td class="c">' + (v ? '<button type="button" data-u="' + u + '" data-g="' + i + '" style="' + heat(v, hmx) + '" aria-label="' + v + ' SLO ' + u + ' ' + esc(grp[i].L) + '">' + v + '</button>' : '<span>·</span>') + '</td>'; }).join('') +
          '<td class="num">' + (t ? '<button type="button" class="slo-tot" data-u="' + u + '" data-g="-1">' + t + '</button>' : '0') + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
    h += '<details class="slo-cat"><summary>Definisi SLO</summary><ol>' +
      '<li>Data dari sheet Daftar SLO kedua file (status SLO Terbit). SLO pembangkit (PLTD, PLTMG) dan bay trafo tidak dihitung.</li>' +
      '<li>JTM = SUTM + SKTM, JTR = SUTR, dalam kms. Gardu dalam kVA. PHB-TM dihitung jumlah unit, karena volume di file berisi kV/kA.</li>' +
      '<li>UP3 dari kolom Unit Pelaksana (Final). Kategori dari kolom Kategori Program (Instalasi PLN, Lisdes APLN, Lisdes ABT).</li>' +
      '<li>Lama proses = tanggal terbit dikurangi tanggal permohonan, nilai tengah (median).</li></ol></details>';
    isi.innerHTML = h;
    isi.querySelectorAll('.slo-heat button').forEach(function (b) { b.addEventListener('click', function () { daftar(b.getAttribute('data-u'), +b.getAttribute('data-g')); }); });
  }

  // daftar SLO (pop up)
  var dlg = E('div', 'slo-dlg'); dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); document.body.append(dlg);
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.slo-x')) dlg.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') dlg.hidden = true; });
  function daftar(u, gi) {
    var a = A.filter(function (r) { return r.u === u && (gi < 0 || kol[gi].f(r)); });
    var jud = 'UP3 ' + u + ' · ' + (gi < 0 ? (st.y === 'Semua' ? 'semua tahun' : st.y) : kol[gi].L + (st.y === 'Semua' ? '' : ' ' + st.y));
    dlg.innerHTML = '<div class="slo-pop"><div class="slo-pop-h"><div><h3>' + esc(jud) + '</h3><p class="td-note">' + a.length + ' SLO terbit · ' + (st.k === 'Semua' ? 'semua kategori' : KAT[st.k]) + '</p></div><button type="button" class="slo-x" aria-label="Tutup">×</button></div>' +
      '<div class="slo-pop-b"><table class="slo-t"><thead><tr><th>Terbit</th><th>Instalasi</th><th>ULP</th><th class="num">Volume</th><th class="num">Proses</th><th>No. sertifikat</th></tr></thead><tbody>' +
      a.map(function (r) { var t = r.t.split('-');
        return '<tr><td class="nw">' + +t[2] + ' ' + BL[+t[1] - 1] + ' ' + t[0] + '</td><td><span class="slo-tag" style="--c:' + J[r.j][1] + '">' + J[r.j][2] + '</span> ' + esc(r.n) + '<div class="sm">' + KAT[r.k] + '</div></td><td>' + esc(r.ulp) + '</td><td class="num">' +
          (r.j === 'G' ? N(r.v) + ' kVA' : r.j === 'PHB' ? '1 unit' : fx(r.v, 2) + ' kms') + '</td><td class="num">' + hari(r) + ' hari</td><td class="sm nw">' + esc(r.s) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
    dlg.hidden = false; dlg.querySelector('.slo-x').focus();
  }

  render();
})();
