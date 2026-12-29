const CACHE="james-v111";
const SHELL=["./","./index.html","./james.css?v=10.7","./james.js?v=10.8","./james-world.css?v=10.0","./james-hologram.css?v=2.0","./james-reactor-3d.css?v=1.1","./james-energy-orb.css?v=4.0","./james-command-deck.css?v=1.0","./james-suite.css?v=10.0","./james-desktop.css?v=10.0","./james-world.js?v=11.0" ,"./james-desktop.js?v=11.0","./manifest.webmanifest","./icons/james-icon.svg","./james-experience.css?v=1.0","./james-city-monitor.css?v=1.0","./james-city-monitor.js?v=1.0"];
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
