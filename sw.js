// Primero red (para recibir mejoras); sin cobertura, copia guardada.
const C='minimapa-v5',F=['./','index.html','style.css?v=4','tracks.js?v=5','engine.js?v=4','app.js?v=4','manifest.webmanifest','icon-180.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('minimapa-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const net=fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r});
  e.respondWith(Promise.race([net,new Promise((_,n)=>setTimeout(n,2500))]).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||net)))});
