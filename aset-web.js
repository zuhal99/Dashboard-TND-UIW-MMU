/* Tab Peta Aset: tampilan "Ringkas lalu Rincian" (Konsep 4 pilihan Zuhal, 29 Nov 2026).
   Tiga kotak (arahan Zuhal 29 Nov 2026): 1 JTM, JTR, trafo distribusi (jumlah dan kapasitas; sejak 15 Des 2026 data GIS korporat tanpa gardu distribusi);
   2 gardu hubung dan switching motorized; 3 health index. Rincian muncul di bawah peta setelah kotak diklik:
   1 = profil aset + rekap penyulang (kolom jaringan/gardu), 2 = tabel gardu hubung dan switching + peta hanya lapisan itu,
   3 = panel health index.
   Legenda peta diringkas jadi satu baris; pilihan warna dan latar peta jadi dropdown.
   Angka dibaca dari elemen asli halaman (kartu lama dan tabel profil) dan dataset health_index,
   sehingga ikut berubah saat filter UP3/ULP/penyulang diganti. */
(function(){
'use strict';
if(window.__asetWeb)return;window.__asetWeb=true;
var ST=[{k:'Sempurna',c:'#1B8A3A'},{k:'Sehat',c:'#7DC243'},{k:'Sakit',c:'#F59E0B'},{k:'Kronis',c:'#DC2626'}];
var BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
var BS=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
var A,row,cards={},aktif=null,lg,lgbar;

function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function txt(sel){var e=A.querySelector(sel);return e?e.textContent.trim():'—';}
function num(s){return parseFloat(String(s).replace(/\./g,'').replace(',','.'))||0;}
function fmt(n){return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
function val(id){var s=document.getElementById(id);return s?s.value:'Semua';}

/* health index: sama dengan hi-web.js (bulan lengkap terakhir, status 0 / 1-3 / 4-9 / >=10) */
function hiData(){
  if(!window.dash)return null;var r=dash.data('health_index');if(!r||r.status!=='ok'||!r.data)return null;
  var rows=r.data.map(function(d){var v=[];for(var m=1;m<=12;m++){var x=d['b'+(m<10?'0':'')+m];v.push(x===''||x==null?null:+x);}return {up3:d.up3,ulp:d.peta_ulp||d.ulp,pyl:d.peta_penyulang||'',v:v,th:+d.tahun||null};});
  var ak=rows.filter(function(x){return x.v.some(function(n){return n!=null;});});
  var last=0;for(var m=1;m<=12;m++){if(ak.length&&ak.every(function(x){return x.v[m-1]!=null;}))last=m;}
  var th=rows.length?rows[0].th:null,now=new Date(Date.now()+9*3600e3);
  var b=(th===now.getUTCFullYear()&&last===now.getUTCMonth()+1&&last>1)?last-1:last;
  var sel=A.querySelector('.hi-bln');if(sel&&+sel.value&&+sel.value<=last)b=+sel.value;
  if(!b)return null;
  var u=val('up3-aset'),l=val('ulp-aset'),p=val('pyl-aset');
  var h={Sempurna:0,Sehat:0,Sakit:0,Kronis:0,n:0,bln:b,th:th};
  rows.forEach(function(x){if(u&&u!=='Semua'&&x.up3!==u)return;if(l&&l!=='Semua'&&x.ulp!==l)return;if(p&&p!=='Semua'&&x.pyl!==p)return;
    var n=x.v[b-1];if(n==null)return;var s=n===0?'Sempurna':n<=3?'Sehat':n<=9?'Sakit':'Kronis';h[s]++;h.n++;});
  return h;}

var IK={
 jar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 7 22M12 2l5 20M8.5 9h7M7.5 14h9M4 6h16"/><path d="M4 6v2M20 6v2"/></svg>',
 sw:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="7" width="16" height="13" rx="1.5"/><path d="M8 7V4h8v3M13 10l-3 4h4l-3 4"/></svg>',
 hi:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>'};

/* kapasitas trafo (kVA): jumlah per ULP dari window.__KAPASITAS; untuk satu penyulang dari tabel profil */
function kva(){
  var u=val('up3-aset'),l=val('ulp-aset'),p=val('pyl-aset');
  if(p&&p!=='Semua'){var r=A.querySelectorAll('#profil-ulp .pw-prof tbody tr');if(r.length===1){var b=r[0].querySelectorAll('td')[3];return b?b.textContent.trim():'—';}return '—';}
  var KU=((window.__KAPASITAS||{}).ulp)||{},t=0,ada=false;
  Object.keys(KU).forEach(function(k){var o=KU[k];if(u&&u!=='Semua'&&o.up3!==u)return;if(l&&l!=='Semua'&&k!==l)return;if(o.kva!=null){t+=+o.kva;ada=true;}});
  return ada?fmt(Math.round(t)):'—';}
/* JTR dari window.__JTR (jtr-data.js, aset/skrip/jtr/jtr.py): per ULP, baru UP3 Tual dan Masohi */
function f1(n){var p=n.toFixed(1).split('.');return fmt(p[0])+','+p[1];}
function jtrStat(){
  var J=(window.__JTR||{}).ulp||{},u=val('up3-aset'),l=val('ulp-aset'),p=val('pyl-aset');
  if(p&&p!=='Semua')return stat('JTR','—','','Belum tersedia per penyulang',true);
  var km=0,ruas=0,up={};Object.keys(J).forEach(function(k){var o=J[k];if(u&&u!=='Semua'&&o.up3!==u)return;if(l&&l!=='Semua'&&k!==l)return;km+=o.km;ruas+=o.ruas;up[o.up3]=1;});
  if(!ruas)return stat('JTR','—','','Belum ada di data GIS',true);
  var daf=Object.keys(up).sort();
  return stat('JTR',f1(km),'km',(!u||u==='Semua')?'Baru UP3 '+daf.join(' dan '):fmt(ruas)+' ruas');
}
/* switching motorized = LBS + PMCB + recloser (FCO tidak dihitung) */
function swAngka(){var s=txt('[data-draw="pa-sw-sub"]');function n(re){var m=s.match(re);return m?+m[1].replace(/\./g,''):0;}
  var o={lbs:n(/LBS ([\d.]+)/),pmcb:n(/PMCB ([\d.]+)/),rec:n(/Recloser ([\d.]+)/)};o.mot=o.lbs+o.pmcb+o.rec;return o;}

function stat(lbl,num,unit,sub,na){na=na||num==='—';return '<div><div class="aw-lbl">'+lbl+'</div><div class="aw-num'+(na?' aw-na':'')+'">'+esc(num)+(unit&&!na?'<small>'+unit+'</small>':'')+'</div><div class="aw-sub">'+sub+'</div></div>';}
function render(){
  if(!row)return;var h=hiData(),S=swAngka(),kv=kva();
  cards.jar.innerHTML='<div class="aw-hd">'+IK.jar+'Jaringan dan trafo distribusi<em>Profil aset ›</em></div><div class="aw-grid">'
    +stat('JTM',txt('[data-draw="pa-jtm"]'),'km',esc(txt('[data-draw="pa-jtm-sub"]')))
    +jtrStat()
    +(function(){var g=txt('[data-draw="pa-trafo"]');return stat('Trafo distribusi',g,'unit',g==='—'?'Belum ada di data GIS':kv==='—'?'Kapasitas belum ada di data GIS':'Kapasitas '+esc(kv)+' kVA');})()+'</div>';
  cards.sw.innerHTML='<div class="aw-hd">'+IK.sw+'Gardu hubung dan switching<em>Rekap ›</em></div><div class="aw-grid">'
    +stat('Gardu hubung',txt('[data-draw="pa-gh"]'),'unit','Titik manuver jaringan')
    +stat('Switching motorized',fmt(S.mot),'unit','LBS '+fmt(S.lbs)+' · PMCB '+fmt(S.pmcb)+' · Recloser '+fmt(S.rec))+'</div>';
  var bar=h?'<div class="aw-st" aria-hidden="true">'+ST.map(function(s){return h[s.k]?'<i style="flex:'+h[s.k]+';background:'+s.c+'"></i>':'';}).join('')+'</div><div class="aw-leg">'+ST.map(function(s){return '<span style="--c:'+s.c+'">'+s.k+' '+fmt(h[s.k])+'</span>';}).join('')+'</div>':'';
  cards.hi.innerHTML='<div class="aw-hd">'+IK.hi+'Health index penyulang'+(h?' · '+BS[h.bln-1]+' '+(h.th||''):'')+'<em>Rincian ›</em></div>'
    +'<div class="aw-num aw-kronis">'+(h?fmt(h.Kronis):'—')+'<small>penyulang kronis dari '+(h?fmt(h.n):'—')+'</small></div>'+bar;
  cards.hi.setAttribute('aria-label','Health index penyulang'+(h?' '+BLN[h.bln-1]+': '+ST.map(function(s){return s.k+' '+h[s.k];}).join(', '):'')+'. Buka rincian.');
  if(aktif==='sw')swPanel();
}

/* panel kotak 2: gardu hubung dan switching motorized per unit dan per penyulang, dari dataset gis_rekap */
var swSemua=false;
function swPanel(){
  var p=document.getElementById('aw-swpanel');if(!p||!window.dash)return;var g=dash.data('gis_rekap');
  if(!g||g.status!=='ok'||!g.data){p.querySelector('.aw-swisi').innerHTML='<p class="td-note">Memuat data…</p>';return;}
  var u=val('up3-aset'),l=val('ulp-aset'),py=val('pyl-aset');var lv=(!u||u==='Semua')?'up3':(!l||l==='Semua')?'ulp':'penyulang';
  var rows=g.data.filter(function(d){return (lv==='up3'||d.up3===u)&&(lv!=='penyulang'||d.ulp===l)&&(!py||py==='Semua'||d.penyulang===py);});
  function v(x){return x===''||x==null?null:+x;}
  function tambah(o,d){['gardu_hubung','lbs','pmcb','recloser'].forEach(function(k){var x=v(d[k]);if(x!=null){o[k]=(o[k]||0)+x;}});}
  var by={},tot={};rows.forEach(function(d){var k=d[lv];by[k]=by[k]||{nama:k};tambah(by[k],d);tambah(tot,d);});
  function sel(o,k){return o[k]==null?'<td class="aw-na">—</td>':'<td>'+fmt(o[k])+'</td>';}
  function mot(o){var a=['lbs','pmcb','recloser'].filter(function(k){return o[k]!=null;});return a.length?a.reduce(function(s,k){return s+o[k];},0):null;}
  var U=Object.keys(by).map(function(k){return by[k];}).sort(function(a,b){return (mot(b)||0)-(mot(a)||0);});
  var judul={up3:'UP3',ulp:'ULP',penyulang:'Penyulang'}[lv];
  var t1='<table class="td-table aw-swt"><thead><tr><th>'+judul+'</th><th>Gardu hubung</th><th>LBS</th><th>PMCB</th><th>Recloser</th><th>Motorized</th></tr></thead><tbody>'
    +U.map(function(o){var m=mot(o);return '<tr><td>'+esc(o.nama)+'</td>'+sel(o,'gardu_hubung')+sel(o,'lbs')+sel(o,'pmcb')+sel(o,'recloser')+(m==null?'<td class="aw-na">—</td>':'<td><b>'+fmt(m)+'</b></td>')+'</tr>';}).join('')
    +(U.length>1?'<tr class="aw-tot"><td>Total</td>'+sel(tot,'gardu_hubung')+sel(tot,'lbs')+sel(tot,'pmcb')+sel(tot,'recloser')+'<td><b>'+fmt(mot(tot)||0)+'</b></td></tr>':'')+'</tbody></table>';
  var t2='';
  if(lv!=='penyulang'){
    var P=rows.map(function(d){var o={nama:d.penyulang,ulp:d.ulp,up3:d.up3};tambah(o,d);return o;}).filter(function(o){return o.nama&&o.nama.charAt(0)!=='(';})
      .sort(function(a,b){return (mot(b)||0)-(mot(a)||0)||(b.gardu_hubung||0)-(a.gardu_hubung||0);});
    var nol=P.filter(function(o){return mot(o)===0;}).length;
    var tampil=swSemua?P:P.slice(0,12);
    t2='<h3 class="aw-h3">Per penyulang</h3><p class="td-note">Urut dari switching motorized terbanyak. '+(nol?fmt(nol)+' penyulang belum punya switching motorized di data GIS.':'')+' Klik baris untuk memfilter penyulang.</p>'
      +'<div class="td-scroll"><table class="td-table aw-swt aw-swp"><thead><tr><th>Penyulang</th><th>ULP</th><th>Gardu hubung</th><th>LBS</th><th>PMCB</th><th>Recloser</th><th>Motorized</th></tr></thead><tbody>'
      +tampil.map(function(o){var m=mot(o);return '<tr tabindex="0" data-pyl="'+esc(o.nama)+'" data-ulp="'+esc(o.ulp)+'" data-up3="'+esc(o.up3)+'"'+(m===0?' class="aw-nol"':'')+'><td>'+esc(o.nama)+'</td><td>'+esc(o.ulp)+'</td>'+sel(o,'gardu_hubung')+sel(o,'lbs')+sel(o,'pmcb')+sel(o,'recloser')+(m==null?'<td class="aw-na">—</td>':'<td><b>'+fmt(m)+'</b></td>')+'</tr>';}).join('')
      +'</tbody></table></div>'+(P.length>12?'<button type="button" class="aw-more">'+(swSemua?'Tampilkan lebih sedikit':'Tampilkan semua ('+fmt(P.length)+' penyulang)')+'</button>':'');
  }
  var isi=p.querySelector('.aw-swisi');isi.innerHTML='<p class="td-note">Switching motorized = LBS + PMCB + recloser (FCO tidak dihitung). Tanda — berarti lapisan itu belum ada di data GIS UP3 tersebut. Di data UP3 Sofifi, LBS juga mencakup LBS manual.</p>'+t1+t2;
  var mb=isi.querySelector('.aw-more');if(mb)mb.onclick=function(){swSemua=!swSemua;swPanel();};
  isi.querySelectorAll('tr[data-pyl]').forEach(function(tr){function pilih(){setSel('up3-aset',tr.dataset.up3);setTimeout(function(){setSel('ulp-aset',tr.dataset.ulp);setTimeout(function(){setSel('pyl-aset',tr.dataset.pyl);},150);},150);}
    tr.onclick=pilih;tr.onkeydown=function(e){if(e.key==='Enter')pilih();};});
}
function setSel(id,v){var s=document.getElementById(id);if(!s||s.value===v)return;if(![].some.call(s.options,function(o){return o.value===v;}))return;s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));}

/* lapisan peta untuk kotak 2: hanya gardu hubung dan switching motorized */
var LAPIS_SW={gh:true,lbs:true,pmcb:true,rec:true,fco:false,gardu:false,trafo:false,phb:false,tiang:false,kit20:false,kittr:false};
var lapisLama=null;
function setLapis(map){Object.keys(map).forEach(function(k){var c=A.querySelector('input[data-lapis="'+k+'"]');if(c&&c.checked!==map[k]){c.checked=map[k];c.dispatchEvent(new Event('change',{bubbles:true}));}});}
function lapisSw(on){
  if(on&&!lapisLama){lapisLama={};Object.keys(LAPIS_SW).forEach(function(k){var c=A.querySelector('input[data-lapis="'+k+'"]');if(c)lapisLama[k]=c.checked;});setLapis(LAPIS_SW);}
  else if(!on&&lapisLama){var l=lapisLama;lapisLama=null;setLapis(l);}
}

/* kolom tabel yang tampil per kotak (dicocokkan dengan judul kolom) */
var KOLOM={jar:{rekap:['Penyulang','ULP','JTM','Ruas','Trafo'],profil:['UP3','ULP','Penyulang','Panjang JTM','Trafo distribusi','Kapasitas trafo']}};
var gaya=null;
function kolom(id){
  if(!gaya){gaya=document.createElement('style');document.head.appendChild(gaya);}
  var K=KOLOM[id],css='';
  if(K){[['#tabel-aset',K.rekap],['#profil-ulp .pw-prof',K.profil]].forEach(function(x){var th=A.querySelectorAll(x[0]+' thead th');
    th.forEach(function(t,i){var s=t.textContent.trim();if(!x[1].some(function(k){return s.indexOf(k)===0;}))css+=x[0]+' tr>*:nth-child('+(i+1)+'){display:none}';});});}
  gaya.textContent=css;
}

var KARTU=[
  {id:'jar',det:'jar',w:'ulp',tab:'profil'},
  {id:'sw',det:'sw',w:'ulp'},
  {id:'hi',det:'hi',w:'hi',tab:'hi'}];
var KELAS=['aw-p','aw-r','aw-s'];
function warna(w){var b=A.querySelector('.pa-warna[data-warna="'+w+'"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click();}
function tandai(id){Object.keys(cards).forEach(function(k){cards[k].setAttribute('aria-pressed',String(k===id));});}
function buka(id,opsi){
  var k=KARTU.filter(function(x){return x.id===id;})[0];aktif=id;tandai(id);
  KELAS.forEach(function(c){A.classList.remove(c);});
  if(k.det==='jar'){A.classList.add('aw-p','aw-r');}else if(k.det==='sw'){A.classList.add('aw-s');}else A.classList.add('aw-p');
  if(!(opsi&&opsi.tanpaWarna))warna(k.w);
  lapisSw(k.det==='sw');
  if(k.tab){var t=A.querySelector('.hi-tab[data-tab="'+k.tab+'"]');if(t&&t.getAttribute('aria-selected')!=='true')t.click();}
  kolom(k.det);if(k.det==='sw')swPanel();
  if(!(opsi&&opsi.diam)){var tj=document.getElementById(k.det==='sw'?'aw-swpanel':'profil-ulp');if(tj&&tj.scrollIntoView)setTimeout(function(){tj.scrollIntoView({behavior:'smooth',block:'start'});},60);}
}
function tutup(){aktif=null;tandai(null);KELAS.forEach(function(c){A.classList.remove(c);});lapisSw(false);kolom(null);warna('ulp');}

function pasangKartu(){
  var tl=A.querySelector('.pa-tiles');if(!tl)return;
  row=el('div','aw-row');row.setAttribute('role','group');row.setAttribute('aria-label','Ringkasan aset');tl.parentNode.insertBefore(row,tl);
  KARTU.forEach(function(k){var b=el('button','aw-card');b.type='button';b.setAttribute('aria-pressed','false');b.dataset.id=k.id;
    b.onclick=function(){if(aktif===k.id)tutup();else buka(k.id);};cards[k.id]=b;row.appendChild(b);});
  var duo=A.querySelector('.pa-duo');
  if(duo){var sp=el('div','aw-swpanel','<div class="aw-swhd"><h2 class="pa-bh2">Gardu hubung dan switching motorized</h2></div><div class="aw-swisi"></div>');sp.id='aw-swpanel';duo.parentNode.insertBefore(sp,duo.nextSibling);}
  ['profil-ulp','daftar-aset','aw-swpanel'].forEach(function(id){var p=document.getElementById(id);if(!p)return;
    var x=el('button','aw-x','×');x.type='button';x.setAttribute('aria-label','Tutup rincian');x.onclick=tutup;p.appendChild(x);});
  render();
}

/* legenda ringkas satu baris */
/* legenda: kartu kecil di kiri bawah peta (pilihan Zuhal 15 Des 2026, opsi 1 versi kecil).
   Isi: garis JTM sesuai warna aktif + simbol aset yang tampil beserta jumlahnya; dua kolom; bisa dikecilkan.
   Dibaca dari legenda asli (.pa-legend-in, disembunyikan) agar selalu sama dengan peta. Di HP mulai dalam keadaan kecil. */
var LG_NAMA={gardu:'Gardu distribusi',trafo:'Trafo distribusi',phb:'PHB TR',fco:'FCO',lbs:'LBS',pmcb:'PMCB',rec:'Recloser',gh:'Gardu hubung',kittr:'Gardu KIT TR',kit20:'KIT 20 kV',tiang:'Tiang TM'};
var lgKecil=window.matchMedia&&matchMedia('(max-width:900px)').matches;
function lgJumlah(){var sw=txt('[data-draw="pa-sw-sub"]');function m(re){var x=sw.match(re);return x?x[1]:'';}
  function t(sel){var v=txt(sel);return v==='—'?'':v;}
  return {lbs:m(/LBS ([\d.]+)/),pmcb:m(/PMCB ([\d.]+)/),rec:m(/Recloser ([\d.]+)/),gh:t('[data-draw="pa-gh"]'),kit20:t('[data-draw="pa-kit20"]'),trafo:t('[data-draw="pa-trafo"]'),gardu:t('[data-draw="pa-gardu"]')};}
function isiLegenda(){if(!lgbar||!lg)return;
  var u=lg.querySelector('.pa-lgu'),hi=A.querySelector('.pa-warna[data-warna="hi"][aria-pressed="true"]'),pyl=A.querySelector('.pa-warna[data-warna="penyulang"][aria-pressed="true"]');
  var judul=hi?'JTM per status':pyl?'JTM per penyulang':'JTM per ULP',key=[],cat='';
  if(hi)key=ST.map(function(s){return {t:s.k,c:s.c};});
  else if(u){key=[].map.call(u.querySelectorAll('.pa-lgrow>span'),function(s){var i=s.querySelector('i');return {t:s.textContent.trim(),c:i?i.style.background:'#999'};});
    if(!key.length){var r=u.querySelector('.pa-lgrow');cat=r?r.textContent.trim():'';}
    else if(key.length>10){cat=key.length+' ULP. Pilih UP3 untuk melihat daftar warnanya.';key=[];}}
  var J=lgJumlah(),aset=[];
  lg.querySelectorAll('.pw-lgsym .pa-sw').forEach(function(i){var k=[].filter.call(i.classList,function(c){return c!=='pa-sw';})[0];if(k&&LG_NAMA[k])aset.push({k:k,t:LG_NAMA[k],n:J[k]||''});});
  var sk=lg.querySelector('[data-skel-mark]');
  lgbar.classList.toggle('aw-lgk-kecil',lgKecil);
  lgbar.innerHTML='<div class="aw-lgk-hd"><span>Legenda</span><button type="button" aria-expanded="'+!lgKecil+'" aria-label="'+(lgKecil?'Buka':'Kecilkan')+' legenda">'+(lgKecil?'+':'–')+'</button></div>'
    +(lgKecil?'':'<div class="aw-lgk-sec"><div class="aw-lgk-h">'+judul+'</div>'+(key.length?key.map(function(x){return '<div class="aw-lgk-r"><i class="aw-lgk-ln" style="background:'+x.c+'"></i><span>'+esc(x.t)+'</span></div>';}).join(''):'<div class="aw-lgk-cat">'+esc(cat)+'</div>')+'</div>'
      +(aset.length||(sk&&!sk.hidden)?'<div class="aw-lgk-sec"><div class="aw-lgk-h">Aset</div>'+aset.map(function(x){return '<div class="aw-lgk-r"><i class="pa-sw '+x.k+'"></i><span>'+x.t+'</span>'+(x.n?'<b>'+esc(x.n)+'</b>':'')+'</div>';}).join('')
        +(sk&&!sk.hidden?'<div class="aw-lgk-cat"><i class="pa-sw skel"></i> '+esc(sk.textContent.trim())+'</div>':'')+'</div>':''));
  lgbar.querySelector('button').onclick=function(){lgKecil=!lgKecil;isiLegenda();};}
function pasangLegenda(){
  lg=A.querySelector('.pa-legend-in');if(!lg)return;lg.classList.add('aw-lg');
  lgbar=el('div','aw-lgk');lgbar.setAttribute('aria-label','Legenda peta');lg.parentNode.insertBefore(lgbar,lg.nextSibling);isiLegenda();
  var t;function nanti2(){clearTimeout(t);t=setTimeout(isiLegenda,80);}
  new MutationObserver(nanti2).observe(lg,{subtree:true,childList:true,attributes:true,characterData:true});
  ['kartu-aset-2'].forEach(function(id){var e=document.getElementById(id);if(e)new MutationObserver(nanti2).observe(e,{subtree:true,childList:true,characterData:true});});
}

/* dropdown Warna dan Latar menggantikan tombol segmen (tombol asli tetap ada, disembunyikan) */
function pasangDropdown(){
  var segs=A.querySelector('.pa-segs');if(!segs||segs.querySelector('.aw-dd'))return;
  [['.pa-warna','data-warna','Warna','Warna jaringan'],['.pa-latar','data-latar','Latar','Latar peta']].forEach(function(x){
    var w=el('label','aw-dd');w.appendChild(document.createTextNode(x[2]));var s=document.createElement('select');s.setAttribute('aria-label',x[3]);w.appendChild(s);
    function isi(){s.innerHTML='';A.querySelectorAll(x[0]).forEach(function(b){var o=document.createElement('option');o.value=b.getAttribute(x[1]);
      o.textContent=b.textContent.replace(/^Warna /,'').replace(/^./,function(c){return c.toUpperCase();});s.appendChild(o);if(b.getAttribute('aria-pressed')==='true')s.value=o.value;});}
    isi();s.onchange=function(){var b=A.querySelector(x[0]+'['+x[1]+'="'+s.value+'"]');if(b)b.click();};
    new MutationObserver(function(){var n=A.querySelectorAll(x[0]).length;if(n!==s.options.length)isi();else A.querySelectorAll(x[0]).forEach(function(b){if(b.getAttribute('aria-pressed')==='true')s.value=b.getAttribute(x[1]);});})
      .observe(segs,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']});
    segs.appendChild(w);});
}

/* sinkron: warna health index dipilih dari tempat lain (mis. Tanya Data) membuka rinciannya */
function pantauWarna(){
  var segs=A.querySelector('.pa-segs');if(!segs)return;
  new MutationObserver(function(){isiLegenda();
    var hi=A.querySelector('.pa-warna[data-warna="hi"][aria-pressed="true"]');
    if(hi&&aktif!=='hi')buka('hi',{tanpaWarna:true,diam:true});
    else if(!hi&&aktif==='hi'){aktif=null;tandai(null);A.classList.remove('aw-p');}
  }).observe(segs,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  /* tab panel diganti langsung (mis. lewat Tanya Data) */
  A.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('.hi-tab');if(t&&!aktif){A.classList.add('aw-p');}},true);
}

var jadwal=0;function nanti(){clearTimeout(jadwal);jadwal=setTimeout(render,120);}
function pantauAngka(){
  var o=new MutationObserver(nanti);
  ['kartu-aset-2','profil-ulp'].forEach(function(id){var e=document.getElementById(id);if(e)o.observe(e,{subtree:true,childList:true,characterData:true});});
  ['up3-aset','ulp-aset','pyl-aset'].forEach(function(id){var e=document.getElementById(id);if(e)e.addEventListener('change',nanti);});
  A.addEventListener('change',function(e){if(e.target&&e.target.classList&&e.target.classList.contains('hi-bln'))nanti();});
}

function mulai(){
  A=document.getElementById('aset');if(!A||!A.querySelector('.pa-tiles'))return false;
  document.body.classList.add('aw-on');
  pasangKartu();pasangLegenda();pasangDropdown();pantauWarna();pantauAngka();
  setTimeout(function(){window.dispatchEvent(new Event('resize'));},300);
  /* tombol Health index ditambahkan hi-web.js; dropdown ikut menyesuaikan lewat pemantau */
  var n=0,t=setInterval(function(){n++;render();if(hiData()||n>40)clearInterval(t);},1000);
  return true;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mulai);else mulai();
})();
