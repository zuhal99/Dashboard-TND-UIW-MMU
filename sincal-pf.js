/* Aliran daya sederhana untuk menu Simulasi SINCAL (sincal-web.js).
   Metode injeksi arus dengan matriks admitansi jarang (eliminasi Gauss, urutan derajat minimum).
   Satuan per unit: Sbase 1 MVA, Vbase 20 kV (Zbase 400 ohm). Beban daya tetap (P dari skenario SINCAL; Q bila tersedia di data (t.Q), selain itu cos phi 1).
   Sumber (rel PLTD) dianggap tegangan tetap sesuai hasil SINCAL. Kapasitansi saluran dan impedansi trafo diabaikan. */
(function(root){
  'use strict';
  var ZB = 400, IB = 1e6 / (Math.sqrt(3) * 20e3); /* A */
  function UF(n){ var p = new Int32Array(n); for (var i = 0; i < n; i++) p[i] = i; return p; }
  function find(p, a){ while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; }
  function uni(p, a, b){ a = find(p, a); b = find(p, b); if (a !== b) p[b] = a; }

  /* D: data jaringan; st: status saklar (1 tutup); live: Uint8Array simpul gambar bertegangan (hasil pelabelan) */
  function hitung(D, st, live){
    var nn = D.nn, p = UF(nn), i, k;
    D.e.forEach(function(e){ if (e[3] < 0) uni(p, e[0], e[1]); });
    D.s.forEach(function(s, j){ if (st[j]) uni(p, s.n[0], s.n[1]); });
    /* simpul listrik (rel) yang bertegangan */
    var bid = new Int32Array(nn).fill(-1), nb = 0, rep = [];
    for (i = 0; i < nn; i++) { if (!live[i]) continue; var r = find(p, i); if (bid[r] < 0) { bid[r] = nb++; rep.push(r); } bid[i] = bid[r]; }
    var isSrc = new Uint8Array(nb), Vs = new Float64Array(nb);
    D.src.forEach(function(s){ s.o.forEach(function(o){ if (bid[o] >= 0) { isSrc[bid[o]] = 1; Vs[bid[o]] = s.u; } }); });
    var Pl = new Float64Array(nb), Ql = new Float64Array(nb);
    D.t.forEach(function(t){ var b = bid[t.n]; if (b >= 0) { Pl[b] += t.P; if (t.Q) Ql[b] += t.Q; } });
    (D.ml || []).forEach(function(m){ var b = bid[m[0]]; if (b >= 0) { Pl[b] += m[1]; if (m[2]) Ql[b] += m[2]; } });
    /* cabang saluran */
    var br = [];
    D.e.forEach(function(e, ei){ if (e[3] < 0) return; var a = bid[e[0]], b = bid[e[1]]; if (a < 0 || b < 0 || a === b) return;
      var L = D.ln[e[3]], R = L.R / ZB, X = Math.max(L.X, 1e-6) / ZB, d = R * R + X * X; br.push({a:a, b:b, g:R / d, s:-X / d, ln:e[3], ei:ei}); });
    /* indeks simpul bukan sumber */
    var idx = new Int32Array(nb).fill(-1), m = 0;
    for (i = 0; i < nb; i++) if (!isSrc[i]) idx[i] = m++;
    /* matriks Y_LL (baris jarang: Map kolom -> [re, im]) dan Y_LS*Vs */
    var rows = []; for (i = 0; i < m; i++) rows.push(new Map());
    var bS = new Float64Array(2 * m); /* -Y_LS Vs */
    function addY(r, c, g, s){ var o = rows[r].get(c); if (o) { o[0] += g; o[1] += s; } else rows[r].set(c, [g, s]); }
    br.forEach(function(x){
      var ia = idx[x.a], ib = idx[x.b];
      if (ia >= 0) addY(ia, ia, x.g, x.s);
      if (ib >= 0) addY(ib, ib, x.g, x.s);
      if (ia >= 0 && ib >= 0) { addY(ia, ib, -x.g, -x.s); addY(ib, ia, -x.g, -x.s); }
      else if (ia >= 0 && ib < 0) { bS[2 * ia] += x.g * Vs[x.b]; bS[2 * ia + 1] += x.s * Vs[x.b]; }
      else if (ib >= 0 && ia < 0) { bS[2 * ib] += x.g * Vs[x.a]; bS[2 * ib + 1] += x.s * Vs[x.a]; }
    });
    /* simpul tanpa sumber (pulau) tidak ikut: hanya pulau yang tersambung ke sumber yang diberi label hidup, jadi aman */
    for (i = 0; i < m; i++) if (!rows[i].has(i)) addY(i, i, 1e-9, 0);
    /* faktorisasi: eliminasi dengan urutan derajat minimum (pola simetris) */
    var ord = [], done = new Uint8Array(m), L = [], piv = [];
    var deg = function(r){ var c = 0; rows[r].forEach(function(v, j){ if (!done[j] && j !== r) c++; }); return c; };
    var A = rows.map(function(r){ return new Map(r); });
    for (k = 0; k < m; k++) {
      var best = -1, bd = 1e9;
      for (i = 0; i < m; i++) if (!done[i]) { var d0 = 0; A[i].forEach(function(v, j){ if (!done[j] && j !== i) d0++; }); if (d0 < bd) { bd = d0; best = i; if (d0 <= 1) break; } }
      var pr = best; done[pr] = 1; ord.push(pr);
      var pv = A[pr].get(pr), pd = pv[0] * pv[0] + pv[1] * pv[1], inv = [pv[0] / pd, -pv[1] / pd];
      piv[pr] = inv;
      var nbrs = []; A[pr].forEach(function(v, j){ if (!done[j]) nbrs.push(j); });
      var lr = [];
      nbrs.forEach(function(j){
        var aj = A[j].get(pr); /* elemen (j, pr) */
        var f = [aj[0] * inv[0] - aj[1] * inv[1], aj[0] * inv[1] + aj[1] * inv[0]];
        lr.push([j, f]);
        nbrs.forEach(function(c){ var u = A[pr].get(c); var dr = f[0] * u[0] - f[1] * u[1], di = f[0] * u[1] + f[1] * u[0]; var o = A[j].get(c); if (o) { o[0] -= dr; o[1] -= di; } else A[j].set(c, [-dr, -di]); });
      });
      L[pr] = lr;
    }
    /* substitusi balik memakai posisi urutan */
    var posO = new Int32Array(m); ord.forEach(function(r, k2){ posO[r] = k2; });
    function solve2(b){
      var x = Float64Array.from(b), kk;
      for (kk = 0; kk < m; kk++) { var pr = ord[kk], br0 = x[2 * pr], bi0 = x[2 * pr + 1];
        for (var t = 0; t < L[pr].length; t++) { var jj = L[pr][t][0], f = L[pr][t][1]; x[2 * jj] -= f[0] * br0 - f[1] * bi0; x[2 * jj + 1] -= f[0] * bi0 + f[1] * br0; } }
      for (kk = m - 1; kk >= 0; kk--) { var r = ord[kk], sr = x[2 * r], si = x[2 * r + 1];
        A[r].forEach(function(u, c){ if (c !== r && posO[c] > kk) { var xr = x[2 * c], xi = x[2 * c + 1]; sr -= u[0] * xr - u[1] * xi; si -= u[0] * xi + u[1] * xr; } });
        var iv = piv[r]; x[2 * r] = sr * iv[0] - si * iv[1]; x[2 * r + 1] = sr * iv[1] + si * iv[0]; }
      return x;
    }
    /* iterasi injeksi arus */
    var V = new Float64Array(2 * nb);
    for (i = 0; i < nb; i++) { V[2 * i] = isSrc[i] ? Vs[i] : 1; V[2 * i + 1] = 0; }
    var it, conv = false;
    for (it = 0; it < 40; it++) {
      var b = Float64Array.from(bS);
      for (i = 0; i < nb; i++) { var ii = idx[i]; if (ii < 0) continue; var vr = V[2 * i], vi = V[2 * i + 1], vm = vr * vr + vi * vi;
        /* I = conj(S / V) = (P - jQ) / conj(V) ; beban menyerap -> injeksi negatif */
        var ir = (Pl[i] * vr + Ql[i] * vi) / vm, ij = (Pl[i] * vi - Ql[i] * vr) / vm; b[2 * ii] -= ir; b[2 * ii + 1] -= ij; }
      var x = solve2(b), dmax = 0;
      for (i = 0; i < nb; i++) { var i2 = idx[i]; if (i2 < 0) continue; dmax = Math.max(dmax, Math.abs(x[2 * i2] - V[2 * i]), Math.abs(x[2 * i2 + 1] - V[2 * i + 1])); V[2 * i] = x[2 * i2]; V[2 * i + 1] = x[2 * i2 + 1]; }
      if (dmax < 1e-7) { conv = true; break; }
    }
    /* hasil */
    var vmag = new Float64Array(nn).fill(NaN);
    for (i = 0; i < nn; i++) if (bid[i] >= 0) { var q = bid[i]; vmag[i] = Math.hypot(V[2 * q], V[2 * q + 1]) * 100; }
    var lnI = new Float64Array(D.ln.length).fill(NaN), loss = 0, eP = {};
    br.forEach(function(x){ var dr = V[2 * x.a] - V[2 * x.b], di = V[2 * x.a + 1] - V[2 * x.b + 1];
      var ir = x.g * dr - x.s * di, ii = x.g * di + x.s * dr, I = Math.hypot(ir, ii);
      /* daya aktif (MW) yang keluar dari ujung a dan ujung b ke saluran: P = Re(V conj(I)) */
      eP[x.ei] = [V[2 * x.a] * ir + V[2 * x.a + 1] * ii, -(V[2 * x.b] * ir + V[2 * x.b + 1] * ii)];
      lnI[x.ln] = Math.max(isNaN(lnI[x.ln]) ? 0 : lnI[x.ln], I * IB);
      loss += I * I * D.ln[x.ln].R / ZB; });
    var pload = 0; for (i = 0; i < nb; i++) pload += Pl[i];
    return {ok:conv, it:it + 1, v:vmag, I:lnI, loss:loss, pload:pload, bus:nb, eP:eP};
  }

  /* Pelabelan pasokan: BFS dari rel PLTD; melewati saklar kepala penyulang dari sisi rel mengganti label ke penyulang itu.
     Label 0..F-1 = penyulang, F+i = sumber i. conf = titik bertemunya dua label berbeda (paralel/loop). */
  function adjOf(D){
    if (D.__adj) return D.__adj;
    var adj = []; for (var i = 0; i < D.nn; i++) adj.push([]);
    D.e.forEach(function(e){ adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    return (D.__adj = adj);
  }
  /* daya aktif (MW) lewat saklar j dari ujung n[0] ke n[1]: jumlah beban + aliran keluar dari himpunan simpul sisi n[1]
     (dihubungkan sambungan nol dan saklar tertutup lain, tanpa saklar j); positif = mengalir dari n[0] ke n[1] */
  function swP(D, st, R, j){
    if (!st[j] || !R || !R.eP) return NaN;
    var s0 = D.s[j], adj = D.__z;
    if (!adj) { adj = D.__z = {}; var ad = function(u, v, t){ (adj[u] = adj[u] || []).push([v, t]); (adj[v] = adj[v] || []).push([u, t]); };
      D.e.forEach(function(e){ if (e[3] < 0) ad(e[0], e[1], -1); }); D.s.forEach(function(s, k){ ad(s.n[0], s.n[1], k); }); }
    var src = {}; D.src.forEach(function(sr){ sr.o.forEach(function(o){ src[o] = 1; }); });
    function side(st0, ot){ var S = {}, q = [st0], hs = 0; S[st0] = 1; if (src[st0]) hs = 1;
      while (q.length) { var u = q.pop(); (adj[u] || []).forEach(function(x){ var v = x[0], t = x[1]; if (t === j || S[v]) return; if (t >= 0 && !st[t]) return; S[v] = 1; if (src[v]) hs = 1; q.push(v); }); }
      return S[ot] ? null : {S:S, src:hs}; }
    function out(S){ var P = 0;
      D.t.forEach(function(t){ if (S[t.n] && !isNaN(R.v[t.n])) P += t.P; });
      (D.ml || []).forEach(function(m){ if (S[m[0]] && !isNaN(R.v[m[0]])) P += m[1]; });
      D.e.forEach(function(e, ei){ var f = R.eP[ei]; if (!f) return; var ia = S[e[0]], ib = S[e[1]]; if (ia && !ib) P += f[0]; else if (ib && !ia) P += f[1]; });
      return P; }
    var B = side(s0.n[1], s0.n[0]); if (!B) return NaN; /* loop rel: tidak terdefinisi */
    if (!B.src) return out(B.S);
    var A = side(s0.n[0], s0.n[1]); if (!A || A.src) return NaN;
    return -out(A.S);
  }
  function label(D, st){
    var nn = D.nn, F = D.f.length, adj = adjOf(D), lab = new Int16Array(nn).fill(-1), dist = new Int32Array(nn).fill(-1), qq = [], conf = new Map();
    var sw = new Map();
    D.s.forEach(function(s, j){ if (!st[j]) return; var a = s.n[0], b = s.n[1];
      (sw.get(a) || sw.set(a, []).get(a)).push([b, j]); (sw.get(b) || sw.set(b, []).get(b)).push([a, j]); });
    D.src.forEach(function(s, i){ s.o.forEach(function(o){ lab[o] = F + i; dist[o] = 0; qq.push(o); }); });
    for (var h = 0; h < qq.length; h++) {
      var n = qq[h], nb = adj[n].map(function(x){ return [x, -1]; }).concat(sw.get(n) || []);
      for (var k = 0; k < nb.length; k++) {
        var mm = nb[k][0], j = nb[k][1], L = lab[n];
        if (j >= 0) { var s = D.s[j]; if (s.f >= 0 && D.f[s.f].o.indexOf(mm) >= 0) L = s.f; }
        if (lab[mm] < 0) { lab[mm] = L; dist[mm] = dist[n] + 1; qq.push(mm); }
        else if (lab[mm] !== L && !(j >= 0 && D.s[j].f >= 0 && (lab[mm] === lab[n] || lab[mm] === D.s[j].f || lab[n] === D.s[j].f))) {
          var a = Math.min(lab[mm], L), b = Math.max(lab[mm], L), key = a + '-' + b; if (!conf.has(key)) conf.set(key, {a:a, b:b, n:mm});
        }
      }
    }
    return {lab:lab, dist:dist, conf:Array.from(conf.values())};
  }
  var api = {swP:swP, hitung:hitung, label:label};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SincalPF = api;
})(this);
