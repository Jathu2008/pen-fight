// Public asset cache. Bump BUILD and the HTML marker together on each release.
const BUILD='beta-3.9.4-r13', PREFIX='pf-game-assets-', CACHE=PREFIX+BUILD, MAX=240;
const allowed=url=>url.origin===self.location.origin&&(/^\/src\/[\w./-]+\.js$/.test(url.pathname)||/^\/styles\/[\w./-]+\.css$/.test(url.pathname)||/^\/assets\/[\w./-]+\.(?:woff2?|png|svg|webp|jpg|jpeg|gif|ogg|mp3|wav|avif)$/i.test(url.pathname));
const versions=new Map(),warmed=new Set();
let warming=Promise.resolve(),cacheIndex;
// Enumerate once per worker lifetime, reserve slots before concurrent puts.
function index(cache){return cacheIndex??=(cache.keys().then(keys=>new Set(keys.map(r=>r.url))).catch(e=>{cacheIndex=null;throw e;}));}
async function store(cache,request,response){const href=typeof request==='string'?request:request.url,keys=await index(cache);if(keys.has(href)||keys.size>=MAX)return;keys.add(href);try{await cache.put(request,response.clone());}catch{keys.delete(href);}}
function remember(id,version){if(versions.size>=128&&!versions.has(id))versions.delete(versions.keys().next().value);versions.set(id,version);}
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE)));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
// HTML is always network-first; only a matching build can use cached static resources.
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   const response=await fetch(request,{cache:'no-cache'});
   if(event.resultingClientId&&response.ok&&response.headers.get('Content-Type')?.includes('text/html')){
    try{const html=await response.clone().text();const marker=html.match(/<meta name="pf-build" content="([^"]+)"/)?.[1];remember(event.resultingClientId,marker||'');}catch{}
   }
   return response;
  })());return;
 }
 if(!allowed(url)||versions.get(event.clientId)!==BUILD)return;
 event.respondWith((async()=>{
  let cache;try{cache=await caches.open(CACHE);const cached=await cache.match(request);if(cached)return cached;}catch{}
  const response=await fetch(request);
  if(cache&&response.ok&&response.type==='basic')try{await store(cache,request,response);}catch{}
  return response;
 })());
});
async function warm(urls){
 const cache=await caches.open(CACHE),seen=new Set(),queue=[];
 function add(raw,base=self.location.href){try{const u=new URL(raw,base);if(allowed(u)&&!seen.has(u.href)&&!warmed.has(u.href)&&seen.size<MAX){seen.add(u.href);queue.push(u.href);}}catch{}}
 for(const raw of urls.slice(0,MAX))if(typeof raw==='string')add(raw);
 if(!queue.length)return;
 while(queue.length){
  const batch=queue.splice(0,4);
  await Promise.all(batch.map(async href=>{
   try{
    let response=await cache.match(href);
    if(!response){
     response=await fetch(href,{cache:'no-cache',credentials:'same-origin'});
     if(!response.ok||response.type!=='basic')return;
     try{await store(cache,href,response);}catch{}
    }
    // Follow static relative module dependencies, including the lazy CPU worker.
    if(new URL(href).pathname.endsWith('.js')){
     const source=await response.text();
     for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g))add(match[1],href);
    }
    if(warmed.size<MAX)warmed.add(href);
   }catch{}
  }));
 }
}
self.addEventListener('message',event=>{
 const data=event.data;
 if(data?.type!=='warm-assets'||data.version!==BUILD||!event.source?.id||!Array.isArray(data.urls))return;
 remember(event.source.id,BUILD);
 event.waitUntil(warming=warming.catch(()=>{}).then(()=>warm(data.urls)).catch(()=>{}));
});
