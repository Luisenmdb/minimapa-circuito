(function(){
const $=i=>document.getElementById(i),A=window.APP={};
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const COL={1:'#ff4b3e',2:'#ff7a2f',3:'#ffb020',4:'#f4e04d',5:'#8fe36b',6:'#4fd3c4'};
let mine=get('mine',[]),hist=get('hist',[]),dists=null;
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const fmt=ms=>{if(ms==null)return'–';const s=Math.round(ms/100)/10,m=Math.floor(s/60);return m+':'+(s-m*60).toFixed(1).padStart(4,'0')};
function fit(cv){const d=Math.min(2,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;
  if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
  const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);return[c,w,h]}
function box(P){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const[x,y]of P){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return[a,b,c,d]}
function outline(c,P,x,y,w,h,col,lw,closed=true){const[a,b,e,d]=box(P),k=Math.min(w/((e-a)||1),h/((d-b)||1)),f=q=>[x+w/2+(q[0]-(a+e)/2)*k,y+h/2-(q[1]-(b+d)/2)*k];
  c.beginPath();P.forEach((q,i)=>{const r=f(q);i?c.lineTo(...r):c.moveTo(...r)});if(closed)c.closePath();c.strokeStyle=col;c.lineWidth=lw;c.lineJoin='round';c.stroke();return f}

// Sentido elegido, y clave de la mejor vuelta: cada sentido lleva la suya
const revOf=t=>!!(t.both&&get('dir:'+t.id,false)),bkey=(t,rev)=>'best:'+t.id+(rev?'-r':'');
// Ritmo de la simulación
const pace=()=>{const p=get('ritmo',0);return E.PACE[p]?p:0};
E.PACE.forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.name;b.onclick=()=>{set('ritmo',i);paces()};$('pace').append(b)});
function paces(){[...$('pace').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===pace())));$('pinfo').textContent='Hasta '+E.PACE[pace()].lean+'° de inclinación. Solo afecta a Simular.'}
paces();
// ---------- Inicio ----------
function list(){
  const ul=$('list');ul.textContent='';
  let T=[...mine,...TRACKS];if(dists)T=T.slice().sort((a,b)=>dists(a)-dists(b));
  for(const t of T){const m=E.build(t,revOf(t)),li=document.createElement('li'),cv=document.createElement('canvas'),h=document.createElement('h3'),p=document.createElement('p'),ac=document.createElement('div');
    h.textContent=t.name;p.textContent=[t.place,(m.L/1000).toFixed(2).replace('.',',')+' km',(t.turns?t.turns[t.turns.length-1][0].split('-').pop():m.corners.length)+' curvas',dists?Math.round(dists(t)/1000)+' km de ti':''].filter(Boolean).join(' · ');
    ac.className='acts';const b=(x,cl,f)=>{const e=document.createElement('button');e.textContent=x;e.className=cl;e.setAttribute('aria-label',x+' '+t.name);e.onclick=f;ac.append(e)};
    b('Rodar','go',()=>start(t,false));b('Simular','',()=>start(t,true));
    if(t.rec)b('Borrar','',()=>{if(confirm('¿Borrar «'+t.name+'»?')){mine=mine.filter(q=>q.id!==t.id);set('mine',mine);list()}});
    li.append(cv,h,p,ac);
    if(t.both){const g=document.createElement('div');g.className='dirs';g.setAttribute('role','group');g.setAttribute('aria-label','Sentido en '+t.name);
      for(const r of[false,true]){const e=document.createElement('button'),n=E.build(t,r).dir;e.textContent=n[0].toUpperCase()+n.slice(1);e.setAttribute('aria-pressed',String(revOf(t)===r));e.onclick=()=>{set('dir:'+t.id,r);const y=scrollY;list();scrollTo(0,y)};g.append(e)}
      li.append(g)}ul.append(li);const[c,w,H]=fit(cv);outline(c,m.P,4,4,w-8,H-8,'#fff',2.5)}
}
const GEO={enableHighAccuracy:true,maximumAge:0,timeout:15000};
const gerr=e=>e.code===1?'Sin permiso de ubicación. Actívalo en Ajustes › Privacidad › Localización.':'Sin señal GPS';
$('near').onclick=()=>{$('msg').textContent='Buscando tu posición…';navigator.geolocation.getCurrentPosition(p=>{const c=p.coords;
  dists=t=>Math.hypot((t.pts[0][0]-c.latitude)*E.R,(t.pts[0][1]-c.longitude)*E.R*Math.cos(c.latitude*E.rad));$('msg').textContent='Elige circuito.';list()},e=>$('msg').textContent=gerr(e),GEO)};
$('voice').checked=get('voice',false);$('voice').onchange=e=>{set('voice',e.target.checked);if(e.target.checked)say('Avisos activados')};
function say(t){if(!$('voice').checked||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='es-ES';u.rate=1.15;speechSynthesis.cancel();speechSynthesis.speak(u)}

// ---------- Pantalla encendida ----------
let lock=null,active=false;
async function wake(){try{lock=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(active&&document.visibilityState==='visible')wake()});
function clean(p){const c=p.coords,n=Date.now(),age=n-p.timestamp; // timestamp raro -> se supone 200 ms
  return{t:age>=0&&age<2500?p.timestamp:n-200,lat:c.latitude,lon:c.longitude,acc:c.accuracy,speed:c.speed!=null&&c.speed>=0?c.speed:null,heading:c.heading!=null&&!isNaN(c.heading)&&c.heading>=0?c.heading*E.rad:null}}

// ---------- En pista ----------
let dirSeen,dirT; // aviso breve del sentido
let full=false,ses,lapV,lastOn; // tanda en curso, máxima de la vuelta y último momento en pista
let tr,lastP; // recorrido de la vuelta en curso y último punto
let tk,sim,watch,timer,raf,view,said,gpsErr,acc;
function start(t,simulate){
  active=true;wake();$('home').hidden=true;$('ride').hidden=false;$('simtag').textContent='';view=null;said=null;gpsErr='';acc=0;
  tr=lastP=null;ses=null;lapV=0;lastOn=0;tk=A.tk=new E.Tracker(t,revOf(t),simulate?null:get(bkey(t,revOf(t)),null));dirSeen=null;dirT=0;sim=A.sim=null;
  if(simulate){// En los circuitos grabados solo hay tu recorrido, no la calzada: sin anchura ni trazada
    const ln=t.rec?null:E.raceLine(tk.m,t,pace());sim=A.sim=new E.Sim(t,revOf(t),ln?0:3,ln);sim.t=Date.now();let last=sim.t,nf=0;
    if(ln){const a=Math.round(Math.min(...ln.w)),b=Math.round(Math.max(...ln.w));$('simtag').textContent='Ancho '+(ln.est?'estimado ':'')+(a===b?a:a+'–'+b)+' m · ritmo '+ln.pace.name.toLowerCase()+' · orientativo'}
    timer=setInterval(()=>{const n=Date.now();sim.step(Math.min(1,(n-last)/1000));last=sim.t=n;if(n>=nf){nf=n+1000;tk.update(sim.fix(n))}},20)}
  else{say('Buscando GPS');watch=navigator.geolocation?navigator.geolocation.watchPosition(p=>{gpsErr='';const f=clean(p);acc=f.acc;if(f.acc<60)A.onFix(f)},e=>gpsErr=gerr(e),GEO):null;if(watch==null)gpsErr='Este navegador no da ubicación'}
  cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
}
// Cada GPS real pasa por aquí. La tanda se guarda vuelta a vuelta, por si la app se cierra de golpe
// Recorrido de cada vuelta, en clave aparte: enteros [centésimas, lat, lon (1e-6°), v (0,1 km/h)…], en diferencias salvo v
const enc=(P,t0)=>{const o=[];let a=[0,0,0];for(const p of P){const b=[Math.round((p[0]-t0)/10),Math.round(p[1]*1e6),Math.round(p[2]*1e6)];o.push(b[0]-a[0],b[1]-a[1],b[2]-a[2],Math.round(p[3]*36));a=b}return o};
const dec=o=>{const P=[];let a=[0,0,0];for(let i=0;i<o.length;i+=4){a=[a[0]+o[i],a[1]+o[i+1],a[2]+o[i+2]];P.push([a[0]*10,a[1]/1e6,a[2]/1e6,o[i+3]/36])}return P};
const gkey=(id,n)=>'gps:'+id+':'+n;
function keep(k,g){ // el recorrido nunca debe quitar sitio a los tiempos: se guarda solo si aún sobra espacio
  if(!save(k,g))return false;const r=save('hueco','x'.repeat(5e4));localStorage.removeItem('hueco');if(!r)localStorage.removeItem(k);return r}
A.onFix=f=>{const n=tk.laps,r=tk.m.rev,lt=tk.lapT,pf=tk.fix;tk.update(f);let done=null;
  if(tk.fix!==pf){const P=[f.t,f.lat,f.lon,tk.fix.v];
    if(!tk.on||!tk.lapT)tr=null;
    else if(tk.lapT!==lt){if(tr&&tk.laps>n)done=enc([...tr,P],lt);tr=[lastP,P]}
    else if(tr&&tr.length<5000)tr.push(P);
    lastP=P}
  if(tk.m.rev!==r){tk.best=get(bkey(tk.track,tk.m.rev),null);tk.last=null;lapV=0} // ha detectado el otro sentido
  if(!tk.on)return;
  if(ses&&f.t-lastOn>3e5)ses=null; // más de 5 min fuera de pista: tanda nueva
  lastOn=f.t;lapV=Math.max(lapV,tk.fix.v*3.6);
  if(tk.laps>n){if(!ses||ses.rev!==tk.m.rev){ses={id:'s'+Math.round(f.t-tk.last)+'-'+Math.random().toString(36).slice(2,7),start:Math.round(f.t-tk.last),track:tk.track.id,name:tk.track.name,rev:tk.m.rev,laps:[]};if(tk.track.both)ses.dir=tk.m.dir;hist.push(ses)}
    ses.laps.push({t:Math.round(tk.last),v:Math.round(lapV)});lapV=0;if(!save('hist',hist))full=true;else if(done&&!keep(gkey(ses.id,ses.laps.length-1),done))full=true;
    if(tk.newBest){tk.newBest=false;set(bkey(tk.track,tk.m.rev),tk.best)}}
  else if(!tk.lapT)lapV=0};
function stop(){active=false;clearInterval(timer);if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;cancelAnimationFrame(raf);if(lock)lock.release().catch(()=>{});lock=null;$('ride').hidden=true;$('home').hidden=false;list()}
let hold;const ex=$('exit');
ex.addEventListener('pointerdown',()=>{ex.textContent='Suelta para seguir…';hold=setTimeout(stop,800)});
for(const e of['pointerup','pointerleave','pointercancel'])ex.addEventListener(e,()=>{clearTimeout(hold);ex.textContent='Mantén para salir'});
ex.addEventListener('keydown',e=>{if(e.key==='Enter')stop()});
ex.addEventListener('contextmenu',e=>e.preventDefault());

function arrowPath(c){ // flecha cuyo giro refleja el ángulo real de la curva
  const g=Math.min(170,Math.max(30,c.deg))*E.rad,d=c.dir,r=27;let p=[[0,46],[0,12]];
  for(let i=1;i<=12;i++){const a=g*i/12;p.push([d*r*(1-Math.cos(a)),12-r*Math.sin(a)])}
  const e=p[p.length-1],ux=d*Math.sin(g),uy=-Math.cos(g),q=[e[0]+ux*24,e[1]+uy*24];p.push(q);
  const h=s=>[q[0]-ux*13+s*uy*14,q[1]-uy*13-s*ux*14];
  const all=[...p,h(1),h(-1)],xs=all.map(v=>v[0]),ys=all.map(v=>v[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2,k=Math.min(1,82/(Math.max(...ys)-Math.min(...ys)));
  const f=v=>((v[0]-cx)*k+50).toFixed(1)+' '+((v[1]-cy)*k+50).toFixed(1);
  return'M'+p.map(f).join('L')+'M'+f(h(1))+'L'+f(q)+'L'+f(h(-1));
}
const txt=(i,v)=>{const e=$(i);if(e.textContent!==v)e.textContent=v};
function frame(){
  raf=requestAnimationFrame(frame);
  const now=Date.now(),st=tk.state(now),m=tk.m,ln=sim&&sim.line;
  if(ln&&st&&sim.v){st.v=sim.v;st.s=E.mod(sim.s+sim.v*Math.min(.1,(now-sim.t)/1000),m.L)} // en simulación la posición es exacta
  if(tk.track.both&&st&&st.on&&dirSeen!==m.rev){dirSeen=m.rev;dirT=now+4000}
  const w=(full&&'Memoria llena: descarga tus datos')||gpsErr||(!st?'Buscando GPS…':st.lost?'GPS perdido':!st.on?'Fuera del trazado':acc>25?'GPS poco preciso':now<dirT?'Sentido '+m.dir:'');
  $('warn').hidden=!w;txt('warn',w);
  const live=st&&st.on&&!st.lost;
  txt('spd',st&&!st.lost?String(Math.round(st.v*3.6)):'–');txt('lap',live?fmt(st.lap):'–');txt('lst',fmt(tk.last));txt('bst',fmt(tk.best));
  const nx=live?E.next(m,st.s,3):[];
  $('turn').style.visibility=nx.length?'visible':'hidden';
  if(nx.length){const{c,dist}=nx[0];$('turn').style.setProperty('--c',COL[c.sev]);
    const key=m.rev+':'+c.n;if($('arrow').dataset.k!==key){$('arrow').dataset.k=key;$('arrow').firstElementChild.setAttribute('d',arrowPath(c))}
    txt('tdist',dist<=0?'Ahora':(dist<100?Math.round(dist/5)*5:Math.round(dist/10)*10)+' m');
    txt('tname','Curva '+c.n+' · '+c.name);
    const af=$('after'),k2=nx.slice(1).map(q=>q.c.n).join()+m.rev;if(af.dataset.k!==k2){af.dataset.k=k2;af.textContent='';for(const q of nx.slice(1)){const e=document.createElement('span');e.style.color=COL[q.c.sev];e.textContent=(q.c.dir>0?'↱ ':'↰ ')+q.c.n.split('-')[0];af.append(e)}}
    // Voz: unos 4 s antes de la entrada
    const up=nx.find(q=>q.dist>0);
    if(up&&st.v>5&&up.dist<Math.max(50,st.v*4)&&said!==up.c.n){said=up.c.n;say((up.c.dir>0?'Derecha ':'Izquierda ')+up.c.name)}}
  {const e=$('brk');let x='';if(ln&&live&&ln.zones.length){ // próxima frenada y velocidad al soltar el freno
      const z=ln.zones.map(o=>{const d=E.mod(st.s-o.s0,m.L);return{o,d:d<o.len?0:m.L-d}}).sort((a,b)=>a.d-b.d)[0],km=Math.round(z.o.vout*3.6/5)*5+' km/h';
      x=z.d?(z.d<400?'Frena en '+Math.round(z.d/10)*10+' m → '+km:'Sin frenar'):'Frenando → '+km;e.className=z.d?'':'on';e.style.background=z.d?'':heat(E.urge(m,z.o,st.s,st.v))}
    e.hidden=!x;txt('brk',x)}
  draw(st,m,nx,live,ln);
}
const heat=x=>{const a=x<.5?[46,204,113]:[255,208,32],b=x<.5?[255,208,32]:[255,48,40],k=x<.5?x*2:x*2-1;return'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*k))+')'}; // verde → amarillo → rojo
function draw(st,m,nx,live,ln){
  const[c,W,H]=fit($('map'));c.fillStyle='#0b0d10';c.fillRect(0,0,W,H);
  if(!st){outline(c,m.P,30,70,W-60,H-150,'#59616d',8);return}
  const p=live?(ln?E.onLine(m,ln,st.s):E.at(m,st.s)):{x:st.x,y:st.y,th:st.hd??(view?view.th:0)};
  const look=live?E.at(m,st.s+15+st.v*.5).th:p.th,far=(live?115+Math.min(60,st.v)*1.3:190)*Math.max(1,Math.min(1.6,H/W*1.1))*(ln?.45:1); // distancia de la cámara a la moto (m)
  const now=performance.now();
  if(!view)view={x:p.x,y:p.y,th:look,far,t:now};
  const dt=Math.min(.1,(now-view.t)/1000);view.t=now;
  view.th+=E.wrap(look-view.th)*(1-Math.exp(-dt*5));view.far+=(far-view.far)*(1-Math.exp(-dt*1.5));view.x=p.x;view.y=p.y;
  // Cámara detrás y por encima de la moto, inclinada hacia delante (como la navegación de Google Maps)
  const F=H*1.1,tilt=27*E.rad,MY=.74,al=Math.atan((MY-.5)/1.1),hC=view.far*Math.sin(tilt+al),back=view.far*Math.cos(tilt+al);
  const co=Math.cos(view.th),si=Math.sin(view.th),ct=Math.cos(tilt),sn=Math.sin(tilt),NEAR=view.far*.3;
  const cam=(x,y)=>{x-=view.x;y-=view.y;const u=x*co-y*si,w=x*si+y*co+back;return[u,w*sn-hC*ct,w*ct+hC*sn]}; // derecha, arriba, profundidad
  const scr=q=>[W/2+F*q[0]/q[2],H/2-F*q[1]/q[2]];
  const poly=v=>{ // recorta lo que queda tras la cámara y añade el polígono
    const o=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],A=a[2]>=NEAR,B=b[2]>=NEAR;if(A)o.push(a);if(A!==B){const t=(NEAR-a[2])/(b[2]-a[2]);o.push(a.map((n,j)=>n+(b[j]-n)*t))}}
    if(o.length<3)return;o.forEach((q,i)=>{const r=scr(q);i?c.lineTo(...r):c.moveTo(...r)});c.closePath()};
  // En marcha la calzada va ensanchada para que se lea bien; en simulación, a su anchura
  const half=(j,e)=>ln?ln.w[j]/2-(e?0:.35):e?9.5:7.8;
  // Une los bordes en tiras, sin lo que cae fuera de pantalla y con menos puntos a lo lejos: rellenar miles de piezas sueltas va lentísimo
  const strip=(a,b,col,edge)=>{
    c.beginPath();let A=[],B=[];
    const flush=()=>{if(A.length>1){A.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));for(let i=B.length-1;i>=0;i--)c.lineTo(B[i][0],B[i][1]);c.closePath()}A=[];B=[]};
    const out=(p,q)=>p.every((v,i)=>v[0]<-20&&q[i][0]<-20)||p.every((v,i)=>v[0]>W+20&&q[i][0]>W+20)||p.every((v,i)=>v[1]>H+20&&q[i][1]>H+20);
    let l=null,i=a;
    while(true){const e=edge(((i%m.N)+m.N)%m.N),z=Math.min(e[0][2],e[1][2]);
      if(l){const zl=Math.min(l[0][2],l[1][2]);
        if(z>NEAR&&zl>NEAR){const p=l.map(scr),q=e.map(scr);if(out(p,q))flush();else{if(!A.length){A.push(p[0]);B.push(p[1])}A.push(q[0]);B.push(q[1])}}
        else{flush();if(Math.max(l[0][2],l[1][2],e[0][2],e[1][2])>NEAR)poly([l[0],e[0],e[1],l[1]])}}
      l=e;if(i>=b)break;i=Math.min(b,i+(z>view.far*9?4:z>view.far*4?2:1))}
    flush();c.fillStyle=col;c.fill()};
  const road=(a,b,col,e)=>strip(a,b,col,j=>{const q=m.P[j],hw=half(j,e),nx=Math.cos(m.th[j])*hw,ny=-Math.sin(m.th[j])*hw;return[cam(q[0]-nx,q[1]-ny),cam(q[0]+nx,q[1]+ny)]});
  road(0,m.N,'#e8ebef',1);road(0,m.N,'#39414c',0);
  const near=live?E.next(m,st.s,5):[];
  for(const{c:q}of near.slice().reverse()){const a=Math.round(q.s0/m.ds);road(a,a+Math.round(q.len/m.ds),COL[q.sev]+(ln?'59':''),0)} // en simulación, tenue para no confundirse con la trazada
  road(-1,1,'#fff',1); // meta
  if(ln){ // trazada: línea azul con borde oscuro
    const line=(a,b,col,k)=>strip(a,b,col,j=>{const q=ln.X[j],z=cam(q[0],q[1])[2],h=z>0?Math.max(1.6,Math.min(6,F*.7/z))*k*z/F/2:.3,nx=Math.cos(ln.th[j])*h,ny=-Math.sin(ln.th[j])*h;return[cam(q[0]-nx,q[1]-ny),cam(q[0]+nx,q[1]+ny)]});
    line(0,m.N,'#0b0d10',1.9);line(0,m.N,heat(0),1.1);
    if(live)for(const z of ln.zones){const u=E.urge(m,z,st.s,st.v);if(u<.04)continue;
      const lead=Math.round(Math.min(60,z.len*.5)/m.ds); // el color entra poco a poco antes del punto de frenada
      for(let i=-lead;i<0;i+=2)line(z.a+i,z.a+Math.min(0,i+2),heat(u*(i+lead+1)/(lead+1)),1.15);
      line(z.a,z.b,heat(u),1.15)}}
  // Lejanía difuminada
  const fog=c.createLinearGradient(0,0,0,H*.22);fog.addColorStop(0,'#0b0d10');fog.addColorStop(1,'#0b0d1000');c.fillStyle=fog;c.fillRect(0,0,W,H*.22);
  // Números de curva: la más cercana manda si se pisan
  c.textAlign='center';c.textBaseline='middle';const put=[];
  for(const{c:q}of near){const a=E.at(m,q.apex),hw=half(Math.round(q.apex/m.ds)%m.N,1),g=cam(a.x-q.dir*Math.cos(a.th)*hw,a.y+q.dir*Math.sin(a.th)*hw);if(g[2]<NEAR)continue;
    const e=scr(g),z=Math.max(17,Math.min(28,26*view.far/g[2]*1.3)),r=[e[0]-Math.sign(Math.cos(a.th-view.th)*q.dir||1)*z*.8,e[1]-z*.5];
    if(r[0]<z||r[0]>W-z||r[1]<z||r[1]>H-z||put.some(o=>Math.hypot(o[0]-r[0],o[1]-r[1])<(o[2]+z)*.75))continue;put.push([...r,z]);
    c.font='800 '+z+'px system-ui';c.lineJoin='round';c.lineWidth=z*.4;c.strokeStyle='#0b0d10';c.strokeText(q.n,r[0],r[1]+1);c.fillStyle=COL[q.sev];c.fillText(q.n,r[0],r[1]+1)}
  // Moto: flecha tumbada sobre el suelo, tamaño constante en pantalla
  {const k=view.far*Math.cos(al)/F*(ln?.55:1),sa=Math.sin(p.th),ca=Math.cos(p.th),V=[[0,40],[24,-26],[0,-12],[-24,-26]].map(([u,w])=>scr(cam(p.x+(u*ca+w*sa)*k,p.y+(-u*sa+w*ca)*k)));
   c.beginPath();V.forEach((r,i)=>i?c.lineTo(...r):c.moveTo(...r));c.closePath();c.lineJoin='round';c.strokeStyle='#0b0d10';c.lineWidth=ln?5:7;c.stroke();c.fillStyle='#fff';c.fill()}
  // Vista general
  const s=Math.min(120,W*.3);c.fillStyle='#0b0d10d9';c.beginPath();c.roundRect(W-s-12,H-s-12,s,s,12);c.fill();
  const g=outline(c,m.P,W-s,H-s,s-24,s-24,'#aab2bd',3),r=g([p.x,p.y]);c.beginPath();c.arc(r[0],r[1],6,0,7);c.fillStyle='#ffd21f';c.fill();
}

// ---------- Grabar ----------
let rw,rp;
A.recAdd=f=>{ // devuelve true al cerrar la vuelta
  const o=rp[0],cs=Math.cos(f.lat*E.rad),D=q=>Math.hypot((f.lat-q.lat)*E.R,(f.lon-q.lon)*E.R*cs);
  if(!o){if(f.acc<20&&(f.speed==null||f.speed>4)){f.len=0;rp.push(f)}return false}
  const l=rp[rp.length-1],d=D(l);if(d<8||f.acc>25)return false;f.len=l.len+d;
  const near=Math.max(15,d*.6);
  if(f.len>500&&D(o)<near){const a=rp[1],h1=Math.atan2((a.lon-o.lon)*cs,a.lat-o.lat),h2=Math.atan2((f.lon-l.lon)*cs,f.lat-l.lat);if(Math.cos(h1-h2)>.5)return true}
  rp.push(f);return false};
A.recBegin=()=>rp=[];
A.recSave=name=>{const t={id:'m'+Date.now(),name,place:'Grabado por ti',rec:1,pts:rp.map(q=>[q.lat,q.lon])};mine.unshift(t);set('mine',mine);return t};
$('rec').onclick=()=>{A.recBegin();active=true;wake();$('home').hidden=true;$('recv').hidden=false;$('rinfo').textContent='Buscando GPS…';
  rw=navigator.geolocation.watchPosition(p=>{const f=clean(p);
    if(A.recAdd(f)){endRec();const n=prompt('Vuelta completa. Nombre del circuito:','Mi circuito');if(n!==null)A.recSave(n||'Mi circuito');list();return}
    $('rinfo').textContent=rp.length?(rp[rp.length-1].len/1000).toFixed(2).replace('.',',')+' km · precisión ±'+Math.round(f.acc)+' m':'Listo: arranca para empezar (±'+Math.round(f.acc)+' m)';
    if(rp.length>2){const[c,w,h]=fit($('rmap'));c.clearRect(0,0,w,h);const cs=Math.cos(f.lat*E.rad);outline(c,rp.map(q=>[q.lon*cs*E.R,q.lat*E.R]),20,20,w-40,h-40,'#ffd21f',4,false)}
  },e=>$('rinfo').textContent=gerr(e),GEO)};
function endRec(){active=false;navigator.geolocation.clearWatch(rw);if(lock)lock.release().catch(()=>{});$('recv').hidden=true;$('home').hidden=false}
$('rstop').onclick=()=>{endRec();list()};
// ---------- Historial, descarga e importación ----------
const day=(t,o)=>new Date(t).toLocaleString('es-ES',o);
function history(){
  const el=$('sess');el.textContent='';
  if(!hist.length){const p=document.createElement('p');p.textContent='Aún no hay tandas. Se guardan solas al completar tu primera vuelta con «Rodar»; las simulaciones no cuentan.';el.append(p);return}
  for(const s of hist.slice().sort((a,b)=>b.start-a.start)){
    const b=Math.min(...s.laps.map(l=>l.t)),d=document.createElement('details'),u=document.createElement('summary'),i=document.createElement('span'),t=document.createElement('table');
    u.textContent=s.name+(s.dir?' · '+s.dir:'');i.textContent=day(s.start,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+s.laps.length+(s.laps.length===1?' vuelta':' vueltas')+' · mejor '+fmt(b)+' · máx. '+Math.max(...s.laps.map(l=>l.v))+' km/h';u.append(i);
    const row=(c,tag,cl)=>{const r=document.createElement('tr');if(cl)r.className=cl;for(const x of c){const e=document.createElement(tag);e.textContent=x;r.append(e)}t.append(r)};
    row(['Vuelta','Tiempo','Dif.','Máx. km/h'],'th');s.laps.forEach((l,n)=>row([n+1,fmt(l.t),l.t===b?'mejor':'+'+((l.t-b)/1000).toFixed(1),l.v],'td',l.t===b?'best':''));
    d.append(u,t);
    if(s.laps.some((l,n)=>localStorage.getItem(gkey(s.id,n)))){const e=document.createElement('button');e.className='wide';e.textContent='Ver mapa de velocidad';e.onclick=()=>speedMap(s);d.append(e)}
    else{const e=document.createElement('p');e.className='note';e.textContent='Sin mapa de velocidad: no hay recorrido guardado de esta tanda.';d.append(e)}
    el.append(d)}
}
// ---------- Mapa de velocidad ----------
// De lento a rápido: azul, verde, amarillo, naranja y rojo
const RAMP=[[38,120,255],[40,200,100],[255,221,45],[255,140,26],[240,40,36]];
const ramp=x=>{const f=Math.max(0,Math.min(1,x))*(RAMP.length-1),i=Math.min(RAMP.length-2,Math.floor(f));return'rgb('+RAMP[i].map((v,j)=>Math.round(v+(RAMP[i+1][j]-v)*(f-i)))+')'};
let hs,hdraw,hy;
function speedMap(s){
  hy=scrollY;const tk0=TRACKS.find(t=>t.id===s.track)||mine.find(t=>t.id===s.track),m=tk0&&E.build(tk0,!!s.rev),laps=[];
  s.laps.forEach((l,n)=>{const g=get(gkey(s.id,n),null);if(g){const P=dec(g);laps.push({n,t:l.t,P,pr:m?E.profile(m,P):P.map(p=>p[3])})}});
  if(!laps.length)return;
  const best=laps.reduce((a,b)=>b.t<a.t?b:a),sel=$('hsel');sel.textContent='';
  const med=m&&laps.length>2?{all:1,pr:best.pr.map((_,i)=>{const a=laps.map(l=>l.pr[i]).filter(v=>!isNaN(v)).sort((x,y)=>x-y),h=a.length>>1;return a.length?(a.length%2?a[h]:(a[h-1]+a[h])/2):NaN})}:null;
  hs=[...laps,...(med?[med]:[])];
  for(const l of hs){const o=document.createElement('option');o.textContent=l.all?'Lo habitual en '+laps.length+' vueltas':'Vuelta '+(l.n+1)+' · '+fmt(l.t)+(l===best?' · mejor':'');sel.append(o)}
  sel.selectedIndex=hs.indexOf(best);
  // Misma escala en todas las vueltas de la tanda, para poder compararlas
  let lo=1e9,hi=0;for(const l of laps)for(const v of l.pr)if(!isNaN(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  $('hname').textContent=s.name+(s.dir?' · '+s.dir:'');$('hlo').textContent=Math.round(lo*3.6)+' km/h';$('hhi').textContent=Math.round(hi*3.6)+' km/h';
  $('hbar').style.background='linear-gradient(90deg,'+RAMP.map(c=>'rgb('+c+')')+')';
  let pick=null,XY=[];
  hdraw=()=>{const l=hs[sel.selectedIndex],[c,w,h]=fit($('hmap'));c.clearRect(0,0,w,h);
    let P=m?m.P:l.P.map(p=>[(p[2]-l.P[0][2])*E.R*Math.cos(p[1]*E.rad),(p[1]-l.P[0][1])*E.R]);
    const f=outline(c,P,26,26,w-52,h-52,'#39414c',11,!!m),n=P.length;XY=P.map(f);
    c.lineWidth=8;c.lineCap='round';for(let i=0;i<(m?n:n-1);i++){const v=l.pr[i];if(isNaN(v))continue;c.strokeStyle=ramp((v-lo)/((hi-lo)||1));c.beginPath();c.moveTo(...XY[i]);c.lineTo(...XY[(i+1)%n]);c.stroke()}
    c.textAlign='center';c.textBaseline='middle';c.font='700 13px system-ui';c.lineJoin='round';
    const tag=(t,x,y)=>{const q=c.measureText(t).width/2+3;x=Math.max(q,Math.min(w-q,x));c.lineWidth=4;c.strokeStyle='#0b0d10';c.strokeText(t,x,y);c.fillStyle='#fff';c.fillText(t,x,y)};
    if(m){const put=[];for(const q of m.corners){const i=Math.round(q.apex/m.ds)%n,a=m.th[i]; // si el número pisa a otro, prueba otro sitio
        const at=[17,-17,27,-27].map(k=>[XY[i][0]-q.dir*Math.cos(a)*k,XY[i][1]-q.dir*Math.sin(a)*k]),z=at.find(p=>put.every(o=>Math.abs(o[0]-p[0])>22||Math.abs(o[1]-p[1])>14))||at[0];put.push(z);tag(q.n,...z)}
      const a=m.th[0],x=Math.cos(a)*9,y=Math.sin(a)*9;c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(XY[0][0]-x,XY[0][1]-y);c.lineTo(XY[0][0]+x,XY[0][1]+y);c.stroke()}
    if(pick!=null&&pick<n){c.beginPath();c.arc(...XY[pick],8,0,7);c.fillStyle='#ffd21f';c.fill();c.lineWidth=3;c.strokeStyle='#0b0d10';c.stroke();
      const v=l.pr[pick],q=m&&m.corners.find(q=>E.mod(pick*m.ds-q.s0,m.L)<=q.len);$('hpick').textContent=(isNaN(v)?'Sin señal':Math.round(v*3.6)+' km/h')+(q?' · curva '+q.n:'')}
    else $('hpick').textContent='Toca el trazado para ver la velocidad en ese punto.';
    const t=$('htab');t.textContent='';if(!m)return;
    const row=(c,g)=>{const r=document.createElement('tr');for(const x of c){const e=document.createElement(g);e.textContent=x;r.append(e)}t.append(r)},a=E.minis(m,l.pr),b=l===best?null:E.minis(m,best.pr),K=v=>v==null?'–':String(Math.round(v*3.6));
    row(['Curva',l.all?'Habitual':'Mín. km/h',...(b?['Mejor vuelta','Dif.']:[])],'th');
    m.corners.forEach((q,i)=>{const d=b&&a[i]!=null&&b[i]!=null?Math.round(a[i]*3.6)-Math.round(b[i]*3.6):null;row([q.n+(q.dir>0?' · dcha.':' · izda.'),K(a[i]),...(b?[K(b[i]),d==null?'–':d>0?'+'+d:d<0?'−'+-d:'0']:[])],'td')})};
  sel.onchange=()=>hdraw();
  $('hmap').onpointerdown=$('hmap').onpointermove=e=>{if(e.type==='pointermove'&&!e.buttons&&e.pointerType!=='mouse')return;const r=$('hmap').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let d=60*60,k=null;XY.forEach((q,i)=>{const z=(q[0]-x)**2+(q[1]-y)**2;if(z<d){d=z;k=i}});if(k!==pick){pick=k;hdraw()}};
  $('hview').hidden=true;$('heatv').hidden=false;scrollTo(0,0);hdraw()}
$('heatb').onclick=()=>{$('heatv').hidden=true;$('hview').hidden=false;scrollTo(0,hy)};
addEventListener('resize',()=>{if(!$('heatv').hidden)hdraw()});
const bests=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('best:')){const v=get(k,null);if(v>0)o[k.slice(5)]=v}}return o};
const traces=()=>{const o={};for(const s of hist)s.laps.forEach((l,n)=>{const g=get(gkey(s.id,n),null);if(g)o[s.id+':'+n]=g});return o};
A.dump=()=>({app:'minimapa',version:1,exported:new Date().toISOString(),sessions:hist,best:bests(),tracks:mine,gps:traces()});
const ok=(v,a,b)=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b,okId=v=>typeof v==='string'&&/^[\w-]{1,40}$/.test(v),okName=v=>typeof v==='string'&&v.length>0&&v.length<=80;
// Comprueba todo el archivo antes de tocar nada; si algo no cuadra, lanza un error
A.merge=d=>{
  if(!d||d.app!=='minimapa')throw Error('Ese archivo no es de Minimapa.');
  if(d.version!==1)throw Error('El archivo es de una versión más nueva. Actualiza la app.');
  const bad=()=>{throw Error('El archivo está dañado. No se ha cambiado nada.')};
  if(!Array.isArray(d.sessions)||!Array.isArray(d.tracks)||!d.best||typeof d.best!=='object')bad();
  const S=d.sessions.map(s=>{if(!s||!okId(s.id)||!okId(s.track)||!okName(s.name)||!ok(s.start,0,4e12)||!Array.isArray(s.laps)||!s.laps.length||!s.laps.every(l=>l&&ok(l.t,1,36e5)&&ok(l.v,0,500))||![undefined,true,false].includes(s.rev)||![undefined,'horario','antihorario'].includes(s.dir))bad();return{id:s.id,start:s.start,track:s.track,name:s.name,...(s.rev===undefined?{}:{rev:s.rev}),...(s.dir?{dir:s.dir}:{}),laps:s.laps.map(l=>({t:l.t,v:l.v}))}});
  const T=d.tracks.map(t=>{if(!t||!okId(t.id)||!okName(t.name)||!Array.isArray(t.pts)||t.pts.length<8||t.pts.length>2e4||!t.pts.every(p=>Array.isArray(p)&&ok(p[0],-90,90)&&ok(p[1],-180,180)))bad();return{id:t.id,name:t.name,place:'Grabado por ti',rec:1,pts:t.pts.map(p=>[p[0],p[1]])}});
  const B=Object.entries(d.best);if(!B.every(([k,v])=>okId(k)&&ok(v,1,36e5)))bad();
  // Recorridos (los archivos antiguos no los llevan)
  const G=Object.entries(d.gps||{});if(!G.every(([k,g])=>/^[\w-]{1,40}:\d{1,4}$/.test(k)&&Array.isArray(g)&&g.length>=8&&g.length<=20020&&g.length%4===0&&g.every(Number.isInteger)&&dec(g).every(p=>ok(p[0],-1e6,37e5)&&ok(p[1],-90,90)&&ok(p[2],-180,180)&&ok(p[3],0,140))))bad();
  const h=new Map(hist.map(s=>[s.id,s]));let ns=0,nt=0;
  for(const s of S){const o=h.get(s.id);if(!o)ns++;if(!o||s.laps.length>o.laps.length)h.set(s.id,s)}
  const m=new Map(mine.map(t=>[t.id,t]));for(const t of T)if(!m.has(t.id)){m.set(t.id,t);nt++}
  const H=[...h.values()],M=[...m.values()],old=[hist,mine],put=[];let fits=true;
  for(const[k,g]of G){const[id,n]=k.split(':'),s=h.get(id),K=gkey(id,n);if(!s||+n>=s.laps.length||localStorage.getItem(K))continue;if(!save(K,g)){fits=false;break}put.push(K)}
  if(!fits||!save('hist',H)||!save('mine',M)){put.forEach(k=>localStorage.removeItem(k));save('hist',old[0]);save('mine',old[1]);throw Error('No cabe en la memoria. No se ha cambiado nada.')}
  hist=H;mine=M;for(const[k,v]of B){const c=get('best:'+k,null);if(!c||v<c)set('best:'+k,v)}
  return{ns,nt,ng:put.length}};
const hm=t=>$('hmsg').textContent=t;
$('hist').onclick=()=>{hm('');history();$('home').hidden=true;$('hview').hidden=false;scrollTo(0,0)};
$('hback').onclick=()=>{$('hview').hidden=true;$('home').hidden=false;list()};
$('exp').onclick=async()=>{
  const n=new Date(),name='minimapa-'+n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0')+'.json';
  const f=new File([JSON.stringify(A.dump())],name,{type:'application/json'});
  // En el iPhone, el menú Compartir permite «Guardar en Archivos»; en el resto, descarga normal
  if(navigator.maxTouchPoints>0&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});hm('Datos exportados.');return}catch(e){if(e.name==='AbortError'){hm('Descarga cancelada.');return}}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);hm('Descargado: '+name)};
$('imp').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{if(f.size>2e7)throw Error('El archivo es demasiado grande.');let d;try{d=JSON.parse(await f.text())}catch{throw Error('Ese archivo no se puede leer.')}
    const r=A.merge(d);history();hm(!r.ns&&!r.nt&&r.ng?'Importado: el recorrido de '+r.ng+(r.ng===1?' vuelta.':' vueltas.'):r.ns||r.nt?'Importado: '+r.ns+(r.ns===1?' tanda nueva':' tandas nuevas')+(r.nt?' y '+r.nt+(r.nt===1?' circuito':' circuitos'):'')+'.':'Ya lo tenías todo: no había tandas nuevas.')}catch(x){hm(x.message)}};
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
A.start=start;A.stop=stop;list();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
})();
