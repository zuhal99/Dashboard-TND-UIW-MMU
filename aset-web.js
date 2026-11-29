/* Tab Peta Aset: tampilan "Ringkas lalu Rincian" (Konsep 4 pilihan Zuhal, 29 Nov 2026).
   Empat kartu indikator (JTM, gardu dan switching, beban, health index) di atas peta lebar.
   Rincian (profil aset, health index, rekap penyulang) baru muncul di bawah peta setelah kartu diklik.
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

/* baris tabel profil: per UP3 bila Semua UP3, per ULP bila satu UP3 dipilih */
function profil(){var out=[];A.querySelectorAll('#profil-ulp .pw-prof tbody tr').forEach(function(tr){var td=tr.querySelectorAll('td');if(td.length<6)return;
  var v=function(i){var b=td[i].querySelector('b');return b?b.textContent:'';};var n=td[0].querySelector('b');if(!n)return;
  out.push({nama:n.textContent,jtm:v(1),gardu:v(2),mw:v(4),sw:v(5)});});return out;}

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

function donut(h,size){var c2=size/2,r=c2-9,c=2*Math.PI*r,o=0;
  var s='<svg class="aw-donut" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle cx="'+c2+'" cy="'+c2+'" r="'+r+'" fill="none" stroke="#EEF2F6" stroke-width="14"/>';
  if(h&&h.n)ST.forEach(function(st){var f=h[st.k]/h.n;if(!f)return;s+='<circle cx="'+c2+'" cy="'+c2+'" r="'+r+'" fill="none" stroke="'+st.c+'" stroke-width="14" stroke-dasharray="'+Math.max(f*c-2,0.5)+' '+c+'" stroke-dashoffset="'+(-o*c)+'" transform="rotate(-90 '+c2+' '+c2+')"/>';o+=f;});
  return s+'<text x="50%" y="47%" text-anchor="middle" class="aw-dn1">'+(h?h.Kronis:'—')+'</text><text x="50%" y="64%" text-anchor="middle" class="aw-dn2">kronis</text></svg>';}

function bars(P,key){
  var L=P.filter(function(x){return x[key]!=='';}).sort(function(a,b){return num(b[key])-num(a[key]);});
  var lebih=L.length>5?L.length-5:0;L=L.slice(0,5);if(!L.length)return '<div class="aw-bars aw-kosong">Belum ada data lapisan ini</div>';
  var mx=Math.max.apply(null,L.map(function(x){return num(x[key]);}))||1;
  return '<div class="aw-bars" aria-hidden="true">'+L.map(function(x){return '<div><span title="'+esc(x.nama)+'">'+esc(x.nama)+'</span><i style="width:'+Math.max(num(x[key])/mx*100,2)+'%"></i></div>';}).join('')+(lebih?'<em>+'+lebih+' lainnya</em>':'')+'</div>';}

/* batang per kelompok dari dataset: per UP3 (Semua UP3), per ULP (satu UP3), per penyulang (satu ULP) */
function f1(n){return n.toFixed(1).replace('.',',');}
function kelompok(){
  if(!window.dash)return null;var g=dash.data('gis_rekap');if(!g||g.status!=='ok'||!g.data)return null;
  var u=val('up3-aset'),l=val('ulp-aset');var lv=(!u||u==='Semua')?'up3':(!l||l==='Semua')?'ulp':'penyulang';
  var by={};function o(k){return by[k]||(by[k]={nama:k,j:0,gd:0,gdAda:false,mw:0,mwAda:false});}
  g.data.forEach(function(d){if(lv!=='up3'&&d.up3!==u)return;if(lv==='penyulang'&&d.ulp!==l)return;var x=o(d[lv]);x.j+=+d.jtm_km||0;if(d.gardu_distribusi!==''&&d.gardu_distribusi!=null){x.gd+=+d.gardu_distribusi||0;x.gdAda=true;}});
  var b=dash.data('beban_penyulang');
  if(b&&b.status==='ok'&&b.data&&b.data.length){var per='';b.data.forEach(function(d){if(d.jenis_beban==='puncak'&&d.periode>per)per=d.periode;});
    b.data.forEach(function(d){if(d.periode!==per||d.jenis_beban!=='puncak')return;if(lv!=='up3'&&d.up3!==u)return;if(lv==='penyulang'&&d.ulp!==l)return;
      var a=+d.arus_a,kv=+d.tegangan_kv||20,pf=+d.faktor_daya||0.95;if(!isFinite(a))return;var x=o(lv==='penyulang'?(d.penyulang||d.penyulang_sumber):d[lv]);x.mw+=a*kv*Math.sqrt(3)*pf/1000;x.mwAda=true;});}
  return Object.keys(by).map(function(k){var x=by[k];return {nama:x.nama,jtm:x.j?f1(x.j):'',gardu:x.gdAda?String(x.gd):'',mw:x.mwAda?f1(x.mw):''};});
}
function render(){
  if(!row)return;var P=kelompok()||profil(),h=hiData();
  var tiang=txt('[data-draw="pa-tiang"]'),sw=txt('[data-draw="pa-sw"]'),gh=txt('[data-draw="pa-gh"]');
  cards.jtm.innerHTML='<div class="aw-txt"><div class="aw-lbl">Panjang JTM</div><div class="aw-num">'+esc(txt('[data-draw="pa-jtm"]'))+'<small>km</small></div><div class="aw-sub">'+esc(tiang)+' tiang TM</div><div class="aw-cta">Rincian per penyulang ›</div></div>'+bars(P,'jtm');
  cards.gd.innerHTML='<div class="aw-txt"><div class="aw-lbl">Gardu dan switching</div><div class="aw-num">'+esc(txt('[data-draw="pa-gardu"]'))+'<small>gardu</small></div><div class="aw-sub">'+esc(sw)+' switching · '+esc(gh)+' gardu hubung</div><div class="aw-cta">Profil aset ›</div></div>'+bars(P,'gardu');
  var bsub=txt('[data-draw="pa-beban-sub"]').split(';')[0];
  cards.mw.innerHTML='<div class="aw-txt"><div class="aw-lbl">Beban puncak penyulang</div><div class="aw-num">'+esc(txt('[data-draw="pa-beban"]'))+'<small>MW</small></div><div class="aw-sub">'+esc(bsub)+'</div><div class="aw-cta">Warna per penyulang ›</div></div>'+bars(P,'mw');
  cards.hi.innerHTML='<div class="aw-txt"><div class="aw-lbl">Health index'+(h?' '+BS[h.bln-1]+' '+(h.th||''):'')+'</div><div class="aw-leg">'+ST.map(function(s){return '<span style="--c:'+s.c+'">'+s.k+' '+(h?fmt(h[s.k]):'—')+'</span>';}).join('')+'</div><div class="aw-cta">Penyulang perlu perhatian ›</div></div>'+donut(h,104);
  cards.hi.setAttribute('aria-label','Health index penyulang'+(h?' '+BLN[h.bln-1]+': '+ST.map(function(s){return s.k+' '+h[s.k];}).join(', '):'')+'. Buka rincian.');
}

var KARTU=[
  {id:'jtm',det:'rekap',w:'ulp'},
  {id:'gd',det:'profil',w:'ulp',tab:'profil'},
  {id:'mw',det:'profil',w:'penyulang',tab:'profil'},
  {id:'hi',det:'profil',w:'hi',tab:'hi'}];

function warna(w){var b=A.querySelector('.pa-warna[data-warna="'+w+'"]');if(b&&b.getAttribute('aria-pressed')!=='true')b.click();}
function tandai(id){Object.keys(cards).forEach(function(k){cards[k].setAttribute('aria-pressed',String(k===id));});}
function buka(id,opsi){
  var k=KARTU.filter(function(x){return x.id===id;})[0];aktif=id;tandai(id);
  A.classList.remove('aw-p','aw-r');A.classList.add(k.det==='rekap'?'aw-r':'aw-p');
  if(!(opsi&&opsi.tanpaWarna))warna(k.w);
  if(k.tab){var t=A.querySelector('.hi-tab[data-tab="'+k.tab+'"]');if(t&&t.getAttribute('aria-selected')!=='true')t.click();}
  if(!(opsi&&opsi.diam)){var tj=document.getElementById(k.det==='rekap'?'daftar-aset':'profil-ulp');if(tj&&tj.scrollIntoView)setTimeout(function(){tj.scrollIntoView({behavior:'smooth',block:'start'});},60);}
}
function tutup(){aktif=null;tandai(null);A.classList.remove('aw-p','aw-r');warna('ulp');}

function pasangKartu(){
  var tl=A.querySelector('.pa-tiles');if(!tl)return;
  row=el('div','aw-row');row.setAttribute('role','group');row.setAttribute('aria-label','Ringkasan aset');tl.parentNode.insertBefore(row,tl);
  KARTU.forEach(function(k){var b=el('button','aw-card');b.type='button';b.setAttribute('aria-pressed','false');b.dataset.id=k.id;
    b.onclick=function(){if(aktif===k.id)tutup();else buka(k.id);};cards[k.id]=b;row.appendChild(b);});
  ['profil-ulp','daftar-aset'].forEach(function(id){var p=document.getElementById(id);if(!p)return;
    var x=el('button','aw-x','×');x.type='button';x.setAttribute('aria-label','Tutup rincian');x.onclick=tutup;p.appendChild(x);});
  render();
}

/* legenda ringkas satu baris */
function isiLegenda(){if(!lgbar)return;
  var hi=A.querySelector('.pa-warna[data-warna="hi"][aria-pressed="true"]'),pyl=A.querySelector('.pa-warna[data-warna="penyulang"][aria-pressed="true"]');
  var buka=lg.classList.contains('aw-lgbuka');
  lgbar.innerHTML=(hi?ST.map(function(s){return '<span><i style="background:'+s.c+'"></i>'+s.k+'</span>';}).join(''):'<span>Warna jaringan per '+(pyl?'penyulang':'ULP')+'</span>')
    +'<button type="button" aria-expanded="'+buka+'">'+(buka?'Tutup legenda ▴':'Legenda lengkap ▾')+'</button>';
  lgbar.querySelector('button').onclick=function(){lg.classList.toggle('aw-lgbuka');isiLegenda();};}
function pasangLegenda(){
  lg=A.querySelector('.pa-legend-in');if(!lg)return;lg.classList.add('aw-lg');
  lgbar=el('div','aw-lgbar');lg.insertBefore(lgbar,lg.firstChild);isiLegenda();
  new MutationObserver(function(){if(lg.firstChild!==lgbar)lg.insertBefore(lgbar,lg.firstChild);}).observe(lg,{childList:true});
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
  var n=0,t=setInterval(function(){n++;render();if((hiData()&&kelompok())||n>40)clearInterval(t);},1000);
  return true;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mulai);else mulai();
})();
