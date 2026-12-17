/* Jarak JTM (kms) di Peta Aset (17 Des 2026, Konsep 1 Kartu melayang).
   Pilih dua titik (GH, LBS, PMCB); jarak dihitung sepanjang JTM yang tersambung di data GIS.
   Data: data/jtm_graf.json (skrip aset/ukur-jtm/skrip/jtm_graf.py). Panjang = shape_Length (EPSG:3857).
   Aturan: celah di GIS tidak disambung; titik alat ditempel ke JTM terdekat bila <= 50 m. */
(function(){
'use strict';
var DATA_URL='data/jtm_graf.json?v=cc396da1c7';
var WARNA=['#216279','#0C9CB4','#FFC000','#B740DC','#F4625E','#2E75B6','#7A4A2A','#5BA35B'];
var S={on:false,map:null,D:null,muat:null,A:null,B:null,lyr:null,ring:null,card:null,btn:null};
function f(x,d){d=d==null?2:d;return x.toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function ikon(j){return '<i class="pa-sw '+(j==='GH'?'gh':j==='PMCB'?'pmcb':'lbs')+' uj-ic"></i>';}
function peta(){var m=document.querySelector('#peta .pw-map')||document.querySelector('.pw-map');return m&&m._pwmap||null;}

/* ---------- data ---------- */
function olah(J){
  var N=J.n.length,adj=new Array(N),deg=new Uint16Array(N),i;
  for(i=0;i<N;i++)adj[i]=[];
  J.e.forEach(function(e,k){adj[e[0]].push([e[1],e[2],k]);adj[e[1]].push([e[0],e[2],k]);deg[e[0]]++;deg[e[1]]++;});
  var T=J.t.map(function(t,k){return {id:k,nama:t[0],jenis:t[1],ll:[t[2],t[3]],simpul:t[4],jarak:t[5],pyl:t[6],ulp:t[7]};});
  var diSimpul={};T.forEach(function(t){t.simpul.forEach(function(s){(diSimpul[s]=diSimpul[s]||[]).push(t);});});
  return {J:J,adj:adj,deg:deg,T:T,diSimpul:diSimpul,cache:{}};
}
function garis(D,k){var c=D.cache[k];if(c)return c;var a=D.J.e[k][4],o=[],x=0,y=0;for(var i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push([x/1e5,y/1e5]);}D.cache[k]=o;return o;}
function muat(){if(!S.muat)S.muat=fetch(DATA_URL).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(J){S.D=olah(J);return S.D;});return S.muat;}

/* ---------- Dijkstra (banyak sumber -> banyak tujuan) ---------- */
function rute(D,A,B){
  var N=D.J.n.length,dist=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),pe=new Int32Array(N).fill(-1),tuju={},h=[];
  B.simpul.forEach(function(s){tuju[s]=1;});
  function push(d,n){h.push([d,n]);var i=h.length-1;while(i>0){var p=(i-1)>>1;if(h[p][0]<=h[i][0])break;var t=h[p];h[p]=h[i];h[i]=t;i=p;}}
  function pop(){var top=h[0],last=h.pop();if(h.length){h[0]=last;var i=0;for(;;){var l=2*i+1,r=l+1,m=i;if(l<h.length&&h[l][0]<h[m][0])m=l;if(r<h.length&&h[r][0]<h[m][0])m=r;if(m===i)break;var t=h[m];h[m]=h[i];h[i]=t;i=m;}}return top;}
  A.simpul.forEach(function(s){dist[s]=0;push(0,s);});
  var akhir=-1;
  while(h.length){var q=pop(),d=q[0],u=q[1];if(d>dist[u])continue;if(tuju[u]){akhir=u;break;}
    var a=D.adj[u];for(var i=0;i<a.length;i++){var v=a[i][0],nd=d+a[i][1];if(nd<dist[v]){dist[v]=nd;prev[v]=u;pe[v]=a[i][2];push(nd,v);}}}
  if(akhir<0)return null;
  var simpul=[akhir],sisi=[];for(var u=akhir;prev[u]>=0;u=prev[u]){simpul.push(prev[u]);sisi.push(pe[u]);}
  simpul.reverse();sisi.reverse();
  var pts=[],per={},urut=[],km=[0];
  sisi.forEach(function(k,i){var e=D.J.e[k],g=garis(D,k);if(e[0]!==simpul[i])g=g.slice().reverse();pts=pts.concat(pts.length?g.slice(1):g);
    var nm=D.J.p[e[3]];if(e[2]>0&&!(nm in per)){per[nm]=0;urut.push(nm);}if(e[2]>0)per[nm]+=e[2];km.push(km[i]+e[2]);});
  if(!pts.length)pts=[D.J.n[simpul[0]]];
  var lewat=[],sudah={};sudah[A.id]=sudah[B.id]=1;
  simpul.forEach(function(s,i){(D.diSimpul[s]||[]).forEach(function(t){if(sudah[t.id])return;sudah[t.id]=1;lewat.push({t:t,m:km[i]});});});
  return {m:dist[akhir],pts:pts,per:urut.map(function(n){return [n,per[n]];}),lewat:lewat,ruas:sisi.length};
}
/* celah terdekat antara jaringan A dan B (hanya untuk keterangan, tidak disambung) */
function celah(D,A,B){
  var J=D.J,kA={},kB={};A.simpul.forEach(function(s){kA[J.k[s]]=1;});B.simpul.forEach(function(s){kB[J.k[s]]=1;});
  var C=0.002,grid={},key=function(p){return Math.floor(p[0]/C)+','+Math.floor(p[1]/C);};
  function mtr(p,q){var la=(p[0]+q[0])/2*Math.PI/180,dx=(p[1]-q[1])*111320*Math.cos(la),dy=(p[0]-q[0])*110574;return Math.sqrt(dx*dx+dy*dy);}
  function kumpul(kk){var v=[];J.e.forEach(function(e,k){if(kk[J.k[e[0]]])garis(D,k).forEach(function(p){v.push(p);});});return v;}
  var vB=kumpul(kB);vB.forEach(function(p){var g=key(p);(grid[g]=grid[g]||[]).push(p);});
  var best=null;
  function cari(p){var gx=Math.floor(p[0]/C),gy=Math.floor(p[1]/C);for(var a=-2;a<=2;a++)for(var b=-2;b<=2;b++){var L=grid[(gx+a)+','+(gy+b)];if(!L)continue;for(var i=0;i<L.length;i++){var d=mtr(p,L[i]);if(!best||d<best.m)best={m:d,a:p,b:L[i]};}}}
  J.n.forEach(function(p,i){if(kA[J.k[i]]&&D.deg[i]===1)cari(p);});
  if(!best){kumpul(kA).forEach(cari);}
  return best;
}

/* ---------- tampilan ---------- */
function bersihPeta(){if(S.lyr){S.lyr.remove();S.lyr=null;}}
function pin(t,h){return L.marker(t.ll,{icon:L.divIcon({className:'uj-pin',html:'<b>'+h+'</b>',iconSize:[26,26],iconAnchor:[13,13]}),keyboard:false,interactive:false});}
function ringkasAB(){
  var row=function(t,h,ph){return '<div><i class="uj-pa">'+h+'</i>'+(t?ikon(t.jenis)+'<span>'+esc(t.nama)+'</span>':'<span class="uj-ph">'+ph+'</span>')+'</div>';};
  return '<div class="uj-ab">'+row(S.A,'A','Klik GH, LBS, atau PMCB di peta')+row(S.B,'B',S.A?'Klik titik kedua di peta':'—')+(S.A&&S.B?'<button type="button" class="uj-swap" data-uj="tukar" title="Tukar A dan B" aria-label="Tukar A dan B">⇅</button>':'')+'</div>';
}
function kartu(isi){
  if(!S.card){var st=document.querySelector('#peta .pa-stage')||document.querySelector('.pa-stage');S.card=document.createElement('section');S.card.className='uj-card';S.card.setAttribute('aria-live','polite');st.appendChild(S.card);
    S.card.addEventListener('click',function(e){var b=e.target.closest('[data-uj]');if(!b)return;var a=b.getAttribute('data-uj');
      if(a==='tutup')matikan();else if(a==='ulang'){S.A=S.B=null;bersihPeta();tampil();}else if(a==='tukar'){var t=S.A;S.A=S.B;S.B=t;hitung();}else if(a==='salin')salin(b);else if(a==='celah'&&S.gap)S.map.setView(S.gap.a,18);});
    ['mousedown','dblclick','wheel','touchstart','pointerdown'].forEach(function(ev){S.card.addEventListener(ev,function(e){e.stopPropagation();},{passive:true});});}
  S.card.innerHTML='<header><h3>Jarak JTM (kms)</h3><button type="button" class="uj-x" data-uj="tutup" aria-label="Tutup">×</button></header>'+isi;
}
function tampil(pesan){
  var z=S.map?S.map.getZoom():0;
  var info=pesan||(!S.D?'<p class="uj-note">Memuat data JTM…</p>':z<11?'<p class="uj-note">Perbesar peta sampai GH, LBS, dan PMCB terlihat, lalu klik titik A dan B. Titik yang dapat dipilih ditandai lingkaran putih.</p>':'<p class="uj-note">Titik yang dapat dipilih ditandai lingkaran putih.</p>');
  kartu(ringkasAB()+info+(S.A?'<footer><button type="button" class="uj-b" data-uj="ulang">Ulangi</button></footer>':''));
}
function hitung(){
  bersihPeta();if(!S.A||!S.B)return tampil();
  var D=S.D,r=rute(D,S.A,S.B),g=S.lyr=L.layerGroup().addTo(S.map);S.gap=null;S.hasil=null;
  if(!r){
    var c=celah(D,S.A,S.B);S.gap=c&&c.m<=500?c:null;
    pin(S.A,'A').addTo(g);pin(S.B,'B').addTo(g);
    var bb=[S.A.ll,S.B.ll];
    if(S.gap){L.circleMarker(S.gap.a,{pane:'ujrute',radius:14,color:'#D7263D',weight:3,fill:false,dashArray:'4 3',interactive:false}).addTo(g);
      L.marker(S.gap.a,{icon:L.divIcon({className:'uj-celah',html:'Putus '+f(S.gap.m,1)+' m',iconSize:[96,22],iconAnchor:[-14,11]}),interactive:false}).addTo(g);bb.push(S.gap.a);}
    pas(L.latLngBounds(bb).pad(.4));
    kartu(ringkasAB()+'<div class="uj-no"><b>Tidak tersambung di data GIS</b><p>Kedua titik berada di jaringan JTM yang terpisah. '+(S.gap?'Celah terdekat '+f(S.gap.m,1)+' m (lingkaran merah di peta).':'Tidak ada celah di bawah 500 m antara kedua jaringan.')+' Jarak (kms) tidak dihitung; perbaiki konektivitas di GIS.</p></div>'
      +'<footer><button type="button" class="uj-b" data-uj="ulang">Ulangi</button>'+(S.gap?'<button type="button" class="uj-b uj-p" data-uj="celah">Lihat lokasi celah</button>':'')+'</footer>');
    return;
  }
  L.polyline(r.pts,{pane:'ujrute',color:'#0B2236',weight:10,opacity:.7,interactive:false}).addTo(g);
  L.polyline(r.pts,{pane:'ujrute',color:'#00E5FF',weight:5,opacity:1,interactive:false}).addTo(g);
  pin(S.A,'A').addTo(g);pin(S.B,'B').addTo(g);
  pas(L.latLngBounds(r.pts).pad(.2));
  var tot=r.m/1000;S.hasil=r;
  var per=r.per.map(function(p,i){return '<div class="uj-bar"><span class="uj-bn" title="'+esc(p[0])+'"><i style="background:'+WARNA[i%WARNA.length]+'"></i>'+esc(p[0])+'</span><span class="uj-bt"><span style="width:'+(tot>0?p[1]/r.m*100:0)+'%;background:'+WARNA[i%WARNA.length]+'"></span></span><b>'+f(p[1]/1000)+'</b></div>';}).join('');
  var li=function(t,m,a){return '<li'+(a?' class="uj-a"':'')+'>'+ikon(t.jenis)+'<span>'+esc(t.nama)+'</span><b>'+f(m/1000)+'</b></li>';};
  var lw=li(S.A,0,1)+r.lewat.map(function(x){return li(x.t,x.m);}).join('')+li(S.B,r.m,1);
  kartu(ringkasAB()+'<div class="uj-big"><span>'+f(tot)+'</span> kms</div><p class="uj-sub">Jarak JTM A–B · '+r.per.length+' penyulang · '+r.ruas+' ruas</p>'
    +'<h4>Jarak per penyulang (kms)</h4>'+per+'<h4>Alat yang dilewati (kms dari A)</h4><ol class="uj-tl">'+lw+'</ol>'
    +'<footer><button type="button" class="uj-b" data-uj="ulang">Ulangi</button><button type="button" class="uj-b uj-p" data-uj="salin">Salin hasil</button></footer>');
}
function pas(b){var hp=innerWidth<700;S.map.fitBounds(b,{paddingTopLeft:[20,20],paddingBottomRight:hp?[20,Math.round(S.map.getSize().y*.55)]:[370,20],maxZoom:17});}
function salin(btn){var r=S.hasil;if(!r)return;
  var t='Jarak JTM (kms) '+S.A.nama+' – '+S.B.nama+': '+f(r.m/1000)+' kms\n'+r.per.map(function(p){return '- '+p[0]+': '+f(p[1]/1000)+' kms';}).join('\n')
    +'\nAlat yang dilewati (kms dari A): '+r.lewat.map(function(x){return x.t.nama+' '+f(x.m/1000);}).join('; ');
  var ok=function(){btn.textContent='Tersalin';setTimeout(function(){btn.textContent='Salin hasil';},1500);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,function(){});}
function cincin(){
  if(S.ring){S.ring.remove();S.ring=null;}
  if(!S.on||!S.D||S.map.getZoom()<11)return;
  var b=S.map.getBounds().pad(.1),g=S.ring=L.layerGroup().addTo(S.map);
  S.D.T.forEach(function(t){if(!t.simpul.length||!b.contains(t.ll))return;L.circleMarker(t.ll,{pane:'ujrute',radius:9,color:'#fff',weight:2,fill:false,opacity:.95,interactive:false}).addTo(g);});
}
function klik(e){
  if(!S.on||!S.D)return;
  setTimeout(function(){S.map.closePopup();},0);
  var p=e.containerPoint,best=null;
  S.D.T.forEach(function(t){var q=S.map.latLngToContainerPoint(t.ll),d=Math.hypot(q.x-p.x,q.y-p.y);if(d<=16&&(!best||d<best.d))best={d:d,t:t};});
  if(!best)return;
  var t=best.t;
  if(!t.simpul.length){tampil('<div class="uj-no"><b>'+esc(t.nama)+' tidak dapat dipilih</b><p>Titik ini berjarak '+(t.jarak!=null?f(t.jarak,0)+' m':'lebih dari 50 m')+' dari garis JTM terdekat (batas 50 m).</p></div>');return;}
  if(!S.A||S.B){S.A=t;S.B=null;bersihPeta();pin(t,'A').addTo(S.lyr=L.layerGroup().addTo(S.map));tampil();}
  else if(t.id!==S.A.id){S.B=t;hitung();}
}
function nyalakan(){
  S.map=peta();if(!S.map)return;
  S.on=true;S.btn.classList.add('uj-on');S.btn.setAttribute('aria-pressed','true');
  if(!S.map.getPane('ujrute'))S.map.createPane('ujrute').style.zIndex=460;
  if(!S.ikat){S.ikat=1;S.map.on('click',klik);S.map.on('zoomend moveend',function(){if(S.on){cincin();if(!S.A&&!S.B&&S.card)tampil();}});}
  S.map.getContainer().classList.add('uj-mode');
  tampil();
  muat().then(function(){if(S.on){tampil();cincin();}}).catch(function(){tampil('<div class="uj-no"><b>Data JTM gagal dimuat</b><p>Muat ulang halaman lalu coba lagi.</p></div>');});
}
function matikan(){
  S.on=false;S.A=S.B=null;bersihPeta();if(S.ring){S.ring.remove();S.ring=null;}
  if(S.card){S.card.remove();S.card=null;}
  if(S.btn){S.btn.classList.remove('uj-on');S.btn.setAttribute('aria-pressed','false');}
  if(S.map)S.map.getContainer().classList.remove('uj-mode');
}
function pasang(){
  var z=document.querySelector('#peta .pa-zoom')||document.querySelector('.pa-zoom');
  if(!z){return setTimeout(pasang,500);}
  if(z.querySelector('.uj-btn'))return;
  var b=S.btn=document.createElement('button');b.type='button';b.className='uj-btn';b.title='Jarak JTM (kms)';b.setAttribute('aria-label','Jarak JTM (kms)');b.setAttribute('aria-pressed','false');
  b.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg>';
  b.addEventListener('click',function(){if(S.on)matikan();else nyalakan();});
  z.appendChild(b);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',pasang);else pasang();
window.UkurJTM={nyalakan:nyalakan,matikan:matikan,_S:S,_pilih:function(a,b){var T=S.D.T,c=function(n){return T.filter(function(t){return t.nama===n;})[0];};S.A=c(a);S.B=c(b);hitung();}};
})();
