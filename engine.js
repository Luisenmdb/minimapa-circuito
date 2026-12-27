// Motor: geometría del trazado, detección de curvas, seguimiento GPS y simulador.
(function(){
const R=111195,rad=Math.PI/180,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const STEP=4; // metros entre puntos del modelo

function resample(p,step){ // polilínea cerrada -> puntos equidistantes
  const n=p.length,c=[0];
  for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];c.push(c[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
  const L=c[n],N=Math.max(20,Math.round(L/step)),out=[];let j=0;
  for(let i=0;i<N;i++){const s=i*L/N;while(j<n-1&&c[j+1]<=s)j++;
    const a=p[j],b=p[(j+1)%n],t=(s-c[j])/((c[j+1]-c[j])||1);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}
  return {pts:out,L,ds:L/N};
}
function gauss(v,sig){
  const n=v.length,h=Math.ceil(sig*3),w=[];let t=0;
  for(let i=-h;i<=h;i++){const g=Math.exp(-i*i/2/sig/sig);w.push(g);t+=g}
  return v.map((_,i)=>{let s=0;for(let k=-h;k<=h;k++)s+=v[(i+k+n*4)%n]*w[k+h];return s/t});
}
function spline(p){ // Catmull-Rom cerrada, para vueltas grabadas a 1 Hz
  const n=p.length,o=[];
  for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n];
    for(let k=0;k<8;k++){const t=k/8,t2=t*t,t3=t2*t;
      o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}
  return o;
}
const SEV=[[28,1],[48,2],[78,3],[120,4],[180,5],[1e9,6]];
const NAME={1:'muy cerrada',2:'cerrada',3:'media',4:'abierta',5:'rápida',6:'muy rápida'};

function build(track,rev){
  const o=track.pts[0],cs=Math.cos(o[0]*rad);
  let p=track.pts.map(q=>[(q[1]-o[1])*cs*R,(q[0]-o[0])*R]);
  if(rev)p=[p[0],...p.slice(1).reverse()];
  if(track.rec)p=spline(p);
  let r=resample(p,STEP);
  const X=gauss(r.pts.map(q=>q[0]),2),Y=gauss(r.pts.map(q=>q[1]),2);
  r=resample(X.map((x,i)=>[x,Y[i]]),STEP);
  const P=r.pts,N=P.length,ds=r.ds;
  const th=P.map((_,i)=>{const a=P[(i-1+N)%N],b=P[(i+1)%N];return Math.atan2(b[0]-a[0],b[1]-a[1])}); // desde el norte, horario
  const k=gauss(th.map((_,i)=>wrap(th[(i+1)%N]-th[(i-1+N)%N])/(2*ds)),2); // >0 = derecha
  const m={id:track.id,o,cs,P,N,ds,L:r.L,th,k,rev:!!rev};
  // Con numeración publicada se usan esos tramos; si no, se detectan solas
  m.corners=track.turns?track.turns.map(([n,a,b])=>{if(rev)[a,b]=[r.L-b,r.L-a];return stat(m,{a:Math.round(a/ds),b:Math.round(b/ds)},n)}).sort((a,b)=>a.apex-b.apex):corners(m);
  return m;
}
function corners(m){
  const {k,N,ds}=m,sg=k.map(v=>Math.abs(v)>1/230?Math.sign(v):0);
  let z=sg.indexOf(0);if(z<0)return[];
  const runs=[];let cur=null;
  for(let q=0;q<N;q++){const i=z+q,s=sg[i%N];
    if(cur&&s===cur.d){cur.b=i;continue}
    if(cur){runs.push(cur);cur=null}
    if(s)cur={d:s,a:i,b:i}}
  if(cur)runs.push(cur);
  const g=[];
  for(const r of runs){const l=g[g.length-1];if(l&&l.d===r.d&&(r.a-l.b)*ds<28)l.b=r.b;else g.push({...r})}
  return g.map(r=>stat(m,r)).filter(c=>c.deg>15).sort((a,b)=>a.apex-b.apex).map((c,i)=>({...c,n:String(i+1)}));
}
function stat(m,r,n){
  const {k,N,ds}=m;let ang=0,mx=0,ap=r.a;
    for(let i=r.a;i<=r.b;i++){const v=k[i%N];ang+=v*ds;if(Math.abs(v)>mx){mx=Math.abs(v);ap=i}}
    const rd=1/mx,deg=Math.abs(ang)/rad;
    const sev=SEV.find(s=>rd<s[0])[1];
    return{n,dir:Math.sign(ang),s0:(r.a%N)*ds,len:(r.b-r.a)*ds,apex:(ap%N)*ds,deg,r:rd,sev,name:deg>140&&sev<=3?'horquilla':NAME[sev]};
}
const mod=(a,L)=>((a%L)+L)%L, fwd=(a,b,L)=>mod(b-a,L), cdiff=(a,b,L)=>{const d=mod(b-a,L);return d>L/2?d-L:d};
function at(m,s){const f=mod(s,m.L)/m.ds,i=Math.floor(f)%m.N,j=(i+1)%m.N,t=f-Math.floor(f),a=m.P[i],b=m.P[j];
  return{x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,th:m.th[i]+wrap(m.th[j]-m.th[i])*t}}
const toXY=(m,la,lo)=>[(lo-m.o[1])*m.cs*R,(la-m.o[0])*R];
const toLL=(m,x,y)=>[m.o[0]+y/R,m.o[1]+x/R/m.cs];
function project(m,x,y,hd,sp){ // hd y sp opcionales
  let best=1e18,s=0,dist=0;
  for(let i=0;i<m.N;i++){const a=m.P[i],b=m.P[(i+1)%m.N],ux=b[0]-a[0],uy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*ux+(y-a[1])*uy)/(ux*ux+uy*uy)));
    const d2=(x-a[0]-ux*t)**2+(y-a[1]-uy*t)**2,si=(i+t)*m.ds;let c=d2;
    if(hd!=null)c+=(30*(1-Math.cos(hd-m.th[i])))**2;
    if(sp!=null)c+=(cdiff(sp,si,m.L)/5)**2;
    if(c<best){best=c;s=si;dist=Math.sqrt(d2)}}
  return{s:mod(s,m.L),dist};
}
// Próximas curvas desde s. dist<=0 si ya estás dentro; pasado el vértice se anuncia la siguiente.
function next(m,s,n=3){
  return m.corners.map(c=>{const inD=fwd(c.s0,s,m.L);return{c,dist:inD<fwd(c.s0,c.apex,m.L)?-inD:fwd(s,c.s0,m.L)}})
    .sort((a,b)=>a.dist-b.dist).slice(0,n);
}

class Tracker{
  constructor(track,rev,best){this.track=track;this.m=build(track,rev);this.best=best||null;this.last=null;this.laps=0;this.reset();this.vote=0}
  reset(){this.on=false;this.fix=null;this.s=0;this.v=0;this.a=0;this.off=0;this.lapT=null;this.run=0;this.bad=0}
  // f: {t(ms), lat, lon, speed(m/s)|null, heading(rad)|null}
  update(f){
    const m=this.m,[x,y]=toXY(m,f.lat,f.lon),p=this.fix;
    if(p&&f.t<=p.t)return;
    const dt=p?(f.t-p.t)/1000:0;
    let v=f.speed,hd=f.heading;
    if(p&&dt<5){const dx=x-p.x,dy=y-p.y,D=Math.hypot(dx,dy);if(v==null)v=D/dt;if(hd==null&&D>6)hd=Math.atan2(dx,dy)}
    v=v||0;if(v<4)hd=null;
    // Sentido de marcha: si vas claramente al revés del modelo, se invierte
    if(hd!=null&&v>7){const q=project(m,x,y);
      if(q.dist<25){const c=Math.cos(hd-at(m,q.s).th);if(c<-.6)this.vote++;else if(c>.6)this.vote=0}
      if(this.vote>=5){const f2=f;this.m=build(this.track,!m.rev);this.reset();this.vote=0;this.flipped=true;return this.update(f2)}}
    const pred=this.on&&dt<5?this.sAt(f.t,true):null;
    let q=project(m,x,y,hd,pred);
    if(q.dist>35){this.bad++;if(this.bad>2||!this.on)q=project(m,x,y,hd)}else this.bad=0;
    this.dist=q.dist;
    const was=this.on;this.on=q.dist<60;
    if(this.on&&was&&p&&dt<5){
      const adv=cdiff(this.fix.s,q.s,m.L);
      if(adv>0&&this.fix.s+adv>=m.L){ // cruza meta
        const tc=p.t+(f.t-p.t)*(m.L-this.fix.s)/adv;
        if(this.lapT&&this.run+adv>m.L*.9){this.last=tc-this.lapT;this.laps++;if(!this.best||this.last<this.best){this.best=this.last;this.newBest=true}}
        this.lapT=tc;this.run=0;
      }else this.run+=adv;
      this.a=Math.max(-11,Math.min(8,(v-this.fix.v)/dt));
      this.off=cdiff(q.s,this.sAt(f.t),m.L);if(Math.abs(this.off)>60)this.off=0;
    }else{this.a=0;this.off=0;this.lapT=null;this.run=0}
    this.fix={t:f.t,x,y,s:q.s,v,hd};
  }
  // Posición estimada en t: avanza desde el último GPS y absorbe el salto poco a poco
  sAt(t,raw){const f=this.fix,d=Math.max(0,Math.min(2.5,(t-f.t)/1000)),h=Math.min(d,1);
    const adv=Math.max(0,f.v*d+.35*this.a*h*h);
    return mod(f.s+adv+(raw?0:this.off*Math.exp(-d/.35)),this.m.L)}
  state(t){if(!this.fix)return null;const age=(t-this.fix.t)/1000,s=this.sAt(t);
    return{s,age,on:this.on,lost:age>4,v:Math.max(0,this.fix.v+.7*this.a*Math.min(Math.max(age,0),1)),lap:this.lapT?t-this.lapT:null,x:this.fix.x,y:this.fix.y,hd:this.fix.hd}}
}

// Simulador: perfil de velocidad verosímil según el radio, y GPS a 1 Hz con ruido
class Sim{
  constructor(track,rev,noise=3){const m=this.m=build(track,rev),n=m.N,v=m.k.map(k=>Math.min(62,Math.sqrt(8.5/Math.max(Math.abs(k),1e-4))));
    for(let q=0;q<2*n;q++){const i=q%n,j=(i+1)%n;v[j]=Math.min(v[j],Math.sqrt(v[i]**2+2*4.5*m.ds))}
    for(let q=2*n;q>0;q--){const i=q%n,j=(q-1)%n;v[j]=Math.min(v[j],Math.sqrt(v[i]**2+2*7.5*m.ds))}
    this.prof=v;this.s=m.L-250;this.noise=noise;this.e=[0,0]}
  step(dt){const m=this.m;this.v=this.prof[Math.floor(this.s/m.ds)%m.N];this.s=mod(this.s+this.v*dt,m.L)}
  fix(t){const m=this.m,p=at(m,this.s),r=()=>(Math.random()+Math.random()+Math.random()-1.5)*2*this.noise;
    this.e=this.e.map(e=>e*.85+r()*.5); // error que deriva, como el GPS real
    const[la,lo]=toLL(m,p.x+this.e[0],p.y+this.e[1]);return{t,lat:la,lon:lo,speed:this.v,heading:p.th}}
}
window.E={build,at,next,project,toXY,toLL,Tracker,Sim,mod,fwd,cdiff,wrap,rad,R};
})();
