const CACHE_VERSION="cabinet-offline-v6";
const CDN_LIBS=[
 "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
 "https://esm.sh/@supabase/supabase-js@2"
];
const SHELL=[
 "./","./index.html","./checklists/index.html","./checklists/instruction.html",
 "./checklists/manifest.json","./checklists/examples.json","./checklists/oborudovanie.json",
 "./checklists/zona_riska.xlsx","./checklists/icon-192.png","./checklists/icon-512.png",
 "./checklists/icon-maskable-192.png","./checklists/icon-maskable-512.png",
 "./checklists/img/manufacturer_pcp.jpg","./checklists/img/manufacturer_nika.jpg"
];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_VERSION);
  await cache.addAll(SHELL);
  await Promise.all(CDN_LIBS.map(async url=>{
   try{const response=await fetch(url,{mode:"cors"});if(response&&response.ok)await cache.put(url,response);}
   catch(error){}
  }));
 })());
 self.skipWaiting();
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("cabinet-offline-")&&key!==CACHE_VERSION).map(key=>caches.delete(key)))));
 self.clients.claim();
});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);
 if(url.origin===self.location.origin){
  const key=new Request(url.origin+url.pathname);
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_VERSION),cached=await cache.match(key);
   if(cached){
    event.waitUntil(fetch(req,{cache:"no-cache"}).then(response=>{if(response&&response.ok)return cache.put(key,response.clone());}).catch(()=>{}));
    return cached;
   }
   const response=await fetch(req);
   if(response&&response.ok)event.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
   return response;
  })());
  return;
 }
 if(url.hostname==="cdn.jsdelivr.net"||url.hostname==="esm.sh"){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_VERSION);
   try{const response=await fetch(req);if(response&&response.ok)event.waitUntil(cache.put(req,response.clone()).catch(()=>{}));return response;}
   catch(error){const cached=await cache.match(req);if(cached)return cached;throw error;}
  })());
 }
});
