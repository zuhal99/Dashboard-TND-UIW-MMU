/* Menu Tugas Harian Bidang T&D UIW (Konsep 1 Daftar Harian, pilihan Zuhal 9 Des 2026).
   Sumber: Google Sheet "TUGAS HARIAN BIDANG T&D UIW MMU 2026", tab TUGAS, diisi PIC.
   Web membaca sheet langsung (gviz JSONP) bila sheet dapat dilihat siapa saja dengan tautan;
   bila gagal, memakai salinan window.TUGAS_DATA (tugas-data.js).
   Aturan tampil untuk tanggal D: baris tampil bila Tanggal <= D dan (belum close atau Tanggal close >= D).
   Status pada D = CLOSE bila Tanggal close <= D, selain itu OPEN.
   Input langsung (10 Des 2026): bila API (URL Aplikasi web Apps Script di sheet, berkas
   tindak-lanjut/apps-script/Code.gs) diisi, data dibaca lewat API dan pengguna dapat menambah tugas
   serta menandai CLOSE / membuka lagi dari dashboard, dengan PIN. */
(function(){
  'use strict';
  if (window.__tugasWeb) return; window.__tugasWeb = true;
  var SSID = '1zj-t1iUJB3IO2b8phlCEH9QzSzR9tmc8iUDmVCCdzys';
  var URL_SHEET = 'https://docs.google.com/spreadsheets/d/' + SSID + '/edit#gid=0';
  var API = window.TUGAS_API || 'https://script.google.com/macros/s/AKfycbyP98aFehCt6pNYvkxhqMAPFeYPTHLWhBEO4w6Jh-F05Haoudli6OnrDO1U-8rIV6owQg/exec'; // Aplikasi web Apps Script, dipasang Zuhal 11 Des 2026
  var BID = {Rensisdist:'#0C9CB4', EPM:'#E0A800', Ophardist:'#F4625E', Transmisi:'#B740DC'};
  var BIDS = Object.keys(BID);
  var JN = {'Laporan harian':'#2E75B6', 'Laporan mingguan':'#216279', 'Laporan bulanan':'#153A5E', 'Pending item':'#B86E00'};
  var HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  var BLN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var BLS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var IK = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  var terakhir = 0, sedang = false, rows = null, sumber = '', galat = '', D = hariIni(), F = {bid:'Semua', st:'Semua', pic:'Semua'};
  var sec, btn;

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function hariIni(){ var t = new Date(Date.now() + 9 * 3600e3); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); } // WIT
  function tgl(v){ // -> ms UTC tengah malam, atau null
    if (v == null || v === '') return null;
    var m = String(v).match(/^Date\((\d+),(\d+),(\d+)/); if (m) return Date.UTC(+m[1], +m[2], +m[3]);
    m = String(v).match(/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/); // waktu ISO lengkap: ambil tanggal WIT
    if (m) { var w = new Date(new Date(String(v)).getTime() + 9 * 3600e3); if (!isNaN(w)) return Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()); }
    m = String(v).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
    // tanggal yang dikirim Apps Script sebagai teks Date JavaScript, mis. "Fri Dec 11 2026 00:00:00 GMT+0900 (...)"
    m = String(v).match(/^[A-Za-z]{3},? +([A-Za-z]{3}) +(\d{1,2}),? +(\d{4})/);
    if (m) { var b = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(m[1]); if (b >= 0) return Date.UTC(+m[3], b, +m[2]); }
    return null;
  }
  function fTgl(ms, panjang){ var d = new Date(ms); return panjang ? HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : d.getUTCDate() + ' ' + BLS[d.getUTCMonth()]; }
  function norm(r){
    var o = {tgl:tgl(r[0]), bid:String(r[1] || '').trim(), jn:String(r[2] || '').trim(), ur:String(r[3] || '').trim(), pic:String(r[4] || '').trim(),
      tgt:tgl(r[5]), jam:String(r[6] == null ? '' : r[6]).trim(), st:String(r[7] || '').trim().toUpperCase(), cl:tgl(r[8]), cat:String(r[9] || '').trim(), id:String(r[10] || '')};
    if (!o.ur || o.tgl == null) return null;
    if (o.st === 'CLOSE' && o.cl == null) o.cl = o.tgl;
    if (o.st !== 'CLOSE') o.cl = null;
    return o;
  }

  // ---------- data ----------
  function jsonp(url, ok, gagal){
    var cb = '__tugasCb' + Date.now() + Math.floor(Math.random() * 1e4), s = document.createElement('script'), selesai = false;
    var t = setTimeout(function(){ if (!selesai) { selesai = true; delete window[cb]; gagal('waktu habis'); } }, 12000);
    window[cb] = function(res){ if (selesai) return; selesai = true; clearTimeout(t); delete window[cb]; s.remove(); ok(res); };
    s.onerror = function(){ if (!selesai) { selesai = true; clearTimeout(t); gagal('tidak dapat dibuka'); } };
    s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + cb + '&_=' + Date.now();
    document.head.appendChild(s);
  }
  function jamStr(t){ return new Date(t).toLocaleTimeString('id-ID', {hour:'2-digit', minute:'2-digit'}); }
  function terima(res){
    rows = res.rows.map(norm).filter(Boolean); galat = ''; terakhir = Date.now();
    sumber = 'langsung dari spreadsheet, dibaca pukul ' + jamStr(terakhir); gambar();
    try { localStorage.setItem('tgw_cache', JSON.stringify({t:terakhir, rows:res.rows})); } catch (e) {}
  }
  // Data terakhir yang tersimpan di browser: halaman langsung terisi tanpa menunggu Apps Script.
  function dariCache(){
    try { var c = JSON.parse(localStorage.getItem('tgw_cache') || 'null'); if (!c || !c.rows) return false;
      rows = c.rows.map(norm).filter(Boolean); sumber = 'data tersimpan pukul ' + jamStr(c.t) + ', sedang diperbarui'; return true; } catch (e) { return false; }
  }
  // Pembacaan latar belakang saat halaman dibuka: hanya fetch, tanpa tag script, setelah dashboard selesai dimuat.
  function muatLatar(){
    if (!API) return;
    sedang = true;
    fetch(API + '?aksi=daftar&_=' + Date.now(), {credentials:'omit', cache:'no-store'})
      .then(function(r){ return r.json(); })
      .then(function(res){ sedang = false; if (res && res.ok) terima(res); })
      .catch(function(){ sedang = false; });
  }
  function muat(){
    sedang = true;
    if (!API) { muatLangsung(); return; }
    // fetch tanpa cookie lebih andal daripada JSONP bila browser masuk ke beberapa akun Google
    fetch(API + '?aksi=daftar&_=' + Date.now(), {credentials:'omit', cache:'no-store'})
      .then(function(r){ return r.json(); })
      .then(function(res){ if (!res || !res.ok) throw new Error((res && res.galat) || 'jawaban kosong'); sedang = false; terima(res); })
      .catch(function(e1){
        jsonp(API + '?aksi=daftar', function(res){ sedang = false; if (res && res.ok) terima(res); else { galat = (res && res.galat) || e1.message; muatLangsung(); } },
          function(e2){ galat = e1.message + '; ' + e2; muatLangsung(); });
      });
  }
  function muatLangsung(){
    var cb = '__tugasCb' + Date.now(), s = document.createElement('script'), selesai = false;
    var t = setTimeout(function(){ if (!selesai) { selesai = true; cadangan('waktu habis'); } }, 8000);
    window[cb] = function(res){
      selesai = true; clearTimeout(t); delete window[cb];
      try {
        if (res.status !== 'ok') throw new Error((res.errors && res.errors[0] && res.errors[0].detailed_message) || res.status);
        rows = res.table.rows.map(function(rw){ return norm((rw.c || []).map(function(c){ return c ? (c.v != null ? c.v : '') : ''; })); }).filter(Boolean);
        sumber = 'langsung dari spreadsheet'; gambar();
      } catch (e) { cadangan(e.message); }
    };
    s.onerror = function(){ if (!selesai) { selesai = true; clearTimeout(t); cadangan('tidak dapat dibuka'); } };
    s.src = 'https://docs.google.com/spreadsheets/d/' + SSID + '/gviz/tq?sheet=TUGAS&headers=1&tqx=responseHandler:' + cb + '&_=' + Date.now();
    document.head.appendChild(s);
  }
  function cadangan(alasan){
    sedang = false;
    galat = galat ? galat + '; ' + alasan : alasan;
    if (terakhir || dariCache()) { if (!terakhir) sumber = sumber.replace(', sedang diperbarui', ''); gambar(); return; }
    var T = window.TUGAS_DATA;
    if (T && T.rows) { rows = T.rows.map(norm).filter(Boolean); sumber = 'salinan per ' + T.posisi; }
    else { rows = []; sumber = 'data belum tersedia'; }
    gambar();
  }

  // ---------- hitung ----------
  function pada(x, d){ return x.tgl <= d && (x.cl == null || x.cl >= d); }
  function stPada(x, d){ return x.cl != null && x.cl <= d ? 'CLOSE' : 'OPEN'; }
  function umur(x, d){ return Math.round((d - x.tgl) / 864e5); }
  function lewat(x, d){ return stPada(x, d) === 'OPEN' && x.tgt != null && x.tgt < d; }
  function hariItu(d){ return (rows || []).filter(function(x){ return pada(x, d); }); }

  // ---------- tampilan ----------
  function stB(s){ return '<span class="tgw-st ' + (s === 'OPEN' ? 'o' : 'c') + '">' + s + '</span>'; }
  function jn(j){ var c = JN[j] || '#5d6f84'; return '<span class="tgw-jn" style="color:' + c + ';background:' + c + '14">' + esc(j) + '</span>'; }
  function dot(c){ return '<i class="tgw-dot" style="background:' + c + '"></i>'; }
  function baris(x){
    var s = stPada(x, D), op = s === 'OPEN', m = [];
    if (x.jn && x.jn !== 'Pending item') m.push(jn(x.jn));
    if (x.pic) m.push('<span>' + esc(x.pic) + '</span>');
    if (!op) m.push('<span class="tgw-ok">close ' + fTgl(x.cl) + '</span>');
    else if (x.tgt != null) m.push(lewat(x, D) ? '<span class="tgw-late">lewat tenggat ' + fTgl(x.tgt) + (x.jam ? ' ' + esc(x.jam) : '') + '</span>' : '<span>tenggat ' + fTgl(x.tgt) + (x.jam ? ' ' + esc(x.jam) : '') + '</span>');
    if (op && umur(x, D) > 0) m.push('<span class="tgw-age">open ' + umur(x, D) + ' hari</span>');
    var chk = API && x.id ? '<button type="button" class="tgw-chk' + (op ? '' : ' on') + '" data-ubah="' + esc(x.id) + '" title="' + (op ? 'Tandai CLOSE' : 'Buka lagi') + '" aria-label="' + (op ? 'Tandai CLOSE: ' : 'Buka lagi: ') + esc(x.ur) + '">' + (op ? '' : '✓') + '</button>'
      : '<span class="tgw-chk' + (op ? '' : ' on') + '">' + (op ? '' : '✓') + '</span>';
    return '<div class="tgw-it' + (op ? '' : ' c') + '">' + chk + '<div class="t"><b>' + esc(x.ur) + '</b><div class="m">' + m.join('<span class="sep">·</span>') + '</div>' +
      (x.cat ? '<div class="cat">' + esc(x.cat) + '</div>' : '') + '</div>' + stB(s) + '</div>';
  }
  function urut(a, b){ var sa = stPada(a, D), sb = stPada(b, D); if (sa !== sb) return sa === 'OPEN' ? -1 : 1; return (a.tgt || 9e15) - (b.tgt || 9e15); }
  function sel(id, val, opsi){ return '<select class="tgw-sel" id="' + id + '">' + opsi.map(function(o){ var v = o[0], t = o[1]; return '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>'; }

  function gambar(){
    if (!sec) return;
    if (rows == null) { sec.innerHTML = '<p class="tgw-note">Memuat tugas harian…</p>'; return; }
    var semua = hariItu(D);
    var picL = []; semua.forEach(function(x){ if (x.pic && picL.indexOf(x.pic) < 0) picL.push(x.pic); }); picL.sort();
    if (F.pic !== 'Semua' && picL.indexOf(F.pic) < 0) F.pic = 'Semua';
    var it = semua.filter(function(x){ return (F.bid === 'Semua' || x.bid === F.bid) && (F.pic === 'Semua' || x.pic === F.pic) && (F.st === 'Semua' || stPada(x, D) === F.st); });
    var op = it.filter(function(x){ return stPada(x, D) === 'OPEN'; }), bawa = op.filter(function(x){ return umur(x, D) > 0; });
    var iso = new Date(D).toISOString().slice(0, 10), hi = D === hariIni();
    var h = '<div class="tgw-head"><div><h2>Tugas harian per bidang UIW</h2><p>Centang hijau = close · pending item yang masih open terbawa ke hari berikutnya</p></div>' +
      '<div class="tgw-date"><button type="button" data-geser="-1" aria-label="Hari sebelumnya">‹</button><label class="tgw-dlabel"><b>' + fTgl(D, true) + '</b><input type="date" id="tgw-tgl" value="' + iso + '" aria-label="Pilih tanggal"></label><button type="button" data-geser="1" aria-label="Hari berikutnya">›</button>' +
      (hi ? '<em>Hari ini</em>' : '<button type="button" class="tgw-hi" data-hariini="1">Hari ini</button>') + '</div></div>';
    h += '<div class="tgw-sum"><div class="tgw-k"><b>' + it.length + '</b><span>tugas pada tanggal ini</span></div><div class="tgw-k"><b class="tgw-ok">' + (it.length - op.length) + '</b><span>sudah close</span></div>' +
      '<div class="tgw-k"><b class="tgw-late">' + op.length + '</b><span>masih open</span></div><div class="tgw-k"><b style="color:#9a5b00">' + bawa.length + '</b><span>open dari hari sebelumnya</span></div></div>';
    h += '<div class="tgw-bar"><label for="tgw-bid">Bidang</label>' + sel('tgw-bid', F.bid, [['Semua', 'Semua bidang']].concat(BIDS.map(function(b){ return [b, b]; }))) +
      '<label for="tgw-st">Status</label>' + sel('tgw-st', F.st, [['Semua', 'Semua'], ['OPEN', 'Open'], ['CLOSE', 'Close']]) +
      '<label for="tgw-pic">PIC</label>' + sel('tgw-pic', F.pic, [['Semua', 'Semua PIC']].concat(picL.map(function(p){ return [p, p]; }))) +
      (API ? '<button type="button" class="tgw-btn" data-tambah="">+ Tambah tugas</button><a class="tgw-btn2" href="' + URL_SHEET + '" target="_blank" rel="noopener">Spreadsheet ↗</a>' : '<a class="tgw-btn" href="' + URL_SHEET + '" target="_blank" rel="noopener">Update di spreadsheet ↗</a>') + '</div>';
    var kartu = BIDS.filter(function(b){ return F.bid === 'Semua' || F.bid === b; }).map(function(b){
      var xs = it.filter(function(x){ return x.bid === b; }).sort(urut);
      var c = xs.filter(function(x){ return stPada(x, D) === 'CLOSE'; }).length;
      var lap = xs.filter(function(x){ return x.jn !== 'Pending item'; }), pen = xs.filter(function(x){ return x.jn === 'Pending item'; });
      var isi = xs.length ? (lap.length ? '<div class="tgw-sec">Laporan dan tugas rutin</div>' + lap.map(baris).join('') : '') + (pen.length ? '<div class="tgw-sec">Pending item</div>' + pen.map(baris).join('') : '')
        : '<p class="tgw-kosong">Tidak ada tugas pada tanggal ini.</p>';
      return '<section class="tgw-b" style="--c:' + BID[b] + '"><div class="tgw-bh"><h3>' + dot(BID[b]) + b + '</h3><small><b>' + c + '/' + xs.length + '</b> close</small></div>' +
        '<div class="tgw-prog"><i style="width:' + (xs.length ? c / xs.length * 100 : 0) + '%"></i></div>' + isi +
        (API ? '<button type="button" class="tgw-add" data-tambah="' + b + '">+ Tambah tugas ' + b + '</button>' : '<a class="tgw-add" href="' + URL_SHEET + '" target="_blank" rel="noopener">+ Tambah tugas di spreadsheet</a>') + '</section>';
    }).join('');
    var lain = semua.filter(function(x){ return BIDS.indexOf(x.bid) < 0; });
    h += '<div class="tgw-grid">' + kartu + '</div>';
    if (lain.length) h += '<p class="tgw-note">' + lain.length + ' baris di spreadsheet memakai nama bidang yang tidak dikenal dan tidak ditampilkan.</p>';
    if (API && galat && sumber.indexOf('langsung') < 0) h += '<p class="tgw-warn">Data terbaru dari spreadsheet belum dapat dibaca (' + esc(galat) + '). Yang tampil adalah ' + esc(sumber) + '. <button type="button" data-muat="1">Coba lagi</button></p>';
    if (API) h += '<p class="tgw-note">Klik lingkaran di kiri tugas untuk menandai CLOSE atau membuka lagi. Perubahan memerlukan PIN.</p>';
    h += '<p class="tgw-note">Sumber: spreadsheet TUGAS HARIAN BIDANG T&amp;D UIW MMU 2026 (tab TUGAS), ' + esc(sumber) + '.</p>';
    sec.innerHTML = h;
    if (btn) { var tg = btn.querySelector('.sb-tag'), n = hariItu(hariIni()).filter(function(x){ return stPada(x, hariIni()) === 'OPEN'; }).length; tg.textContent = n; tg.hidden = !n; }
  }
  function ikat(){
    sec.addEventListener('click', function(e){
      var g = e.target.closest('[data-geser]'); if (g) { D += (+g.getAttribute('data-geser')) * 864e5; gambar(); return; }
      if (e.target.closest('[data-hariini]')) { D = hariIni(); gambar(); return; }
      if (e.target.closest('[data-muat]')) { galat = ''; muat(); return; }
      var a = e.target.closest('[data-tambah]'); if (a) { formTambah(a.getAttribute('data-tambah')); return; }
      var u = e.target.closest('[data-ubah]'); if (u) { formUbah(u.getAttribute('data-ubah')); }
    });
    sec.addEventListener('change', function(e){
      var t = e.target;
      if (t.id === 'tgw-tgl') { var v = tgl(t.value); if (v != null) { D = v; gambar(); } }
      else if (t.id === 'tgw-bid') { F.bid = t.value; gambar(); }
      else if (t.id === 'tgw-st') { F.st = t.value; gambar(); }
      else if (t.id === 'tgw-pic') { F.pic = t.value; gambar(); }
    });
  }

  // ---------- input langsung ----------
  var dlg;
  function simpanan(k, v){ try { if (v === undefined) return localStorage.getItem('tgw_' + k) || ''; if (v === null) localStorage.removeItem('tgw_' + k); else localStorage.setItem('tgw_' + k, v); } catch (e) { return ''; } }
  function isoD(ms){ return new Date(ms).toISOString().slice(0, 10); }
  function bukaDlg(judul, isi, aksi){
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'tgw-dlg'; document.body.appendChild(dlg); }
    var pin = simpanan('pin'), oleh = simpanan('oleh');
    dlg.innerHTML = '<form method="dialog" class="tgw-f"><h3>' + judul + '</h3>' + isi +
      '<div class="tgw-fr2"><label>Nama Anda<input name="oleh" value="' + esc(oleh) + '" maxlength="60" required placeholder="mis. Staf EPM"></label>' +
      '<label>PIN<input name="pin" type="password" inputmode="numeric" value="' + esc(pin) + '" required autocomplete="off"></label></div>' +
      '<p class="tgw-ferr" hidden></p><div class="tgw-fbtn"><button type="button" class="tgw-batal">Batal</button><button type="submit" class="tgw-ok-btn">Simpan</button></div></form>';
    var f = dlg.querySelector('form'), err = dlg.querySelector('.tgw-ferr'), ok = dlg.querySelector('.tgw-ok-btn');
    dlg.querySelector('.tgw-batal').onclick = function(){ dlg.close(); };
    f.onsubmit = function(ev){
      ev.preventDefault(); var d = {}; new FormData(f).forEach(function(v, k){ d[k] = String(v).trim(); });
      ok.disabled = true; ok.textContent = 'Menyimpan…'; err.hidden = true;
      var data = aksi(d);
      kirim(data, function(res){
        simpanan('oleh', d.oleh); simpanan('pin', d.pin); dlg.close();
        terapkanLokal(data, res); gambar(); muat();
      }, function(pesan){
        if (/PIN/.test(pesan)) simpanan('pin', null);
        err.textContent = 'Gagal menyimpan: ' + pesan; err.hidden = false; ok.disabled = false; ok.textContent = 'Simpan';
      });
      return false;
    };
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var p = dlg.querySelector('input:not([type=hidden]),select,textarea'); if (p) p.focus();
  }
  function terapkanLokal(p, res){
    if (!rows) rows = [];
    if (p.aksi === 'tambah') { var x = norm([p.tanggal, p.bidang, p.jenis, p.pekerjaan, p.pic, p.tenggat, p.jam, 'OPEN', '', p.catatan, res.id]); if (x) rows.push(x); return; }
    rows.forEach(function(x){ if (x.id === p.id) { if (p.aksi === 'close') { x.st = 'CLOSE'; x.cl = tgl(p.tanggal_close) || hariIni(); } else { x.st = 'OPEN'; x.cl = null; } if (p.catatan) x.cat = p.catatan; } });
  }
  function kirim(data, ok, gagal){
    fetch(API, {method:'POST', body:JSON.stringify(data)}).then(function(r){ return r.json(); })
      .then(function(res){ if (res && res.ok) ok(res); else gagal((res && res.galat) || 'tidak diketahui'); })
      .catch(function(e){ gagal('koneksi ke spreadsheet gagal (' + e.message + ')'); });
  }
  function opsi(list, pilih){ return list.map(function(v){ return '<option' + (v === pilih ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join(''); }
  function formTambah(bid){
    var picL = []; (rows || []).forEach(function(x){ if (x.pic && picL.indexOf(x.pic) < 0) picL.push(x.pic); });
    var isi = '<div class="tgw-fr2"><label>Bidang<select name="bidang" required>' + opsi(BIDS, bid || (F.bid !== 'Semua' ? F.bid : BIDS[0])) + '</select></label>' +
      '<label>Jenis<select name="jenis" required>' + opsi(Object.keys(JN), 'Pending item') + '</select></label></div>' +
      '<label>Pekerjaan<textarea name="pekerjaan" rows="2" maxlength="300" required placeholder="Uraian singkat pekerjaan"></textarea></label>' +
      '<label>PIC<input name="pic" list="tgw-pics" maxlength="80" required placeholder="Nama atau jabatan di UIW"></label><datalist id="tgw-pics">' + picL.map(function(p){ return '<option value="' + esc(p) + '">'; }).join('') + '</datalist>' +
      '<div class="tgw-fr3"><label>Tanggal<input type="date" name="tanggal" value="' + isoD(D) + '" required></label><label>Tenggat<input type="date" name="tenggat" value="' + isoD(D) + '" required></label><label>Jam tenggat<input name="jam" placeholder="15.00" maxlength="5"></label></div>' +
      '<label>Catatan<input name="catatan" maxlength="300" placeholder="Opsional"></label>';
    bukaDlg('Tambah tugas', isi, function(d){ d.aksi = 'tambah'; return d; });
  }
  function formUbah(id){
    var x = (rows || []).filter(function(r){ return r.id === id; })[0]; if (!x) return;
    var op = stPada(x, D) === 'OPEN';
    var isi = '<p class="tgw-fdesk"><b>' + esc(x.ur) + '</b><br>' + esc(x.bid) + ' · ' + esc(x.pic) + '</p>' +
      (op ? '<label>Tanggal close<input type="date" name="tanggal_close" value="' + isoD(Math.min(D, hariIni())) + '" required></label>' : '<p class="tgw-fdesk">Status akan dikembalikan menjadi OPEN.</p>') +
      '<label>Catatan tindak lanjut<input name="catatan" maxlength="300" value="' + esc(x.cat) + '" placeholder="Opsional"></label>';
    bukaDlg(op ? 'Tandai CLOSE' : 'Buka lagi', isi, function(d){ d.aksi = op ? 'close' : 'buka'; d.id = id; return d; });
  }

  // ---------- halaman dan menu ----------
  function halNow(){ var p = (window.dash && dash.params()) || {}; return p.hal || (location.hash || '').slice(1); }
  function segarkan(){
    var on = halNow() === 'tugas';
    document.body.classList.toggle('tgw-aktif', on);
    if (sec) sec.hidden = !on;
    if (btn) {
      if (on) { document.querySelectorAll('#sb-side .sb-i[aria-current]').forEach(function(e){ if (e !== btn) e.removeAttribute('aria-current'); }); btn.setAttribute('aria-current', 'page'); }
      else btn.removeAttribute('aria-current');
    }
    if (on) { var sm = document.querySelector('.sb-toptx small'); if (sm) sm.textContent = 'Tindak lanjut · Tugas Harian'; }
    if (on && !sedang && Date.now() - terakhir > 60e3) muat();
  }
  function pasang(){
    var td = document.querySelector('#dash-root .td'), nav = document.querySelector('#sb-side .sb-nav');
    if (!td || !nav || !window.dash) { if ((pasang.n = (pasang.n || 0) + 1) < 60) setTimeout(pasang, 150); return; }
    sec = document.createElement('section'); sec.id = 'tugas-web'; sec.hidden = true; td.appendChild(sec);
    var g = document.createElement('div'); g.className = 'sb-g'; g.textContent = 'Tindak lanjut'; nav.appendChild(g);
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'sb-i'; btn.setAttribute('data-hal', 'tugas');
    btn.innerHTML = IK + '<span class="sb-t">Tugas Harian</span><span class="sb-tag tgw-badge" hidden></span>';
    btn.addEventListener('click', function(){
      dash.setParams({hal:'tugas'}); dash.setLink('tugas');
      if (window.matchMedia('(max-width: 900px)').matches) { document.body.classList.remove('sb-laci'); var m = document.querySelector('.sb-menu'); if (m) m.setAttribute('aria-expanded', 'false'); }
      window.scrollTo({top:0, behavior:'smooth'}); segarkan();
    });
    nav.appendChild(btn);
    ikat(); dash.onData(segarkan);
    if ((location.hash || '').slice(1) === 'tugas' && dash.params().hal !== 'tugas') dash.setParams({hal:'tugas'});
    if (!dariCache()) { var T = window.TUGAS_DATA; if (T && T.rows) { rows = T.rows.map(norm).filter(Boolean); sumber = 'salinan per ' + T.posisi + ', sedang diperbarui'; } }
    segarkan(); gambar();
    // tunda pembacaan sheet sampai dashboard selesai dimuat agar tidak berebut dengan data dashboard
    var mulaiLatar = function(){ setTimeout(function(){ if (!sedang && !terakhir) muatLatar(); }, 2500); };
    if (document.readyState === 'complete') mulaiLatar(); else window.addEventListener('load', mulaiLatar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();
