const CACHE="james-v92";
const SHELL=["./","./index.html","./james.css?v=6.1","./james.js?v=8.2","./james-world.css?v=6.1","./james-world.js?v=6.1","./james-suite.css?v=7.1","./james-desktop.css?v=9.2","./james-desktop.js?v=9.2","./manifest.webmanifest","./icons/james-icon.svg"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("james-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{
    if(response.ok&&url.pathname.match(/\.(?:css|js|webmanifest|svg)$/)){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy))}
    return response;
  }).catch(()=>caches.match("./index.html"))));
});
