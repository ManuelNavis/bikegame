/* TRACE : mise à jour des fichiers publiés, sans effacer les sauvegardes. */
const PREFIX='trace700-';
const BUILD='v102-vehicle-collision-20261230';
const INITIAL=PREFIX+BUILD;
const META=PREFIX+'update-meta-v1';
const SCOPE=self.registration.scope;
const url=p=>new URL(p,SCOPE).href;
const POINTER=url('__trace_cache_pointer__');
const PENDING=url('__trace_worker_pending__');
let activeName;
let applying=null;
const inScope=value=>{try{const u=new URL(value,SCOPE);return u.origin===self.location.origin&&u.href.startsWith(SCOPE)&&!u.search&&!u.hash;}catch{return false;}};
const sameStamp=(a,b)=>{
  const ea=a.headers.get('etag'),eb=b.headers.get('etag');
  if(ea&&eb)return ea===eb;
  const la=a.headers.get('last-modified'),lb=b.headers.get('last-modified');
  if(la&&lb)return la===lb;
  return null;
};
async function currentName(){
  if(activeName)return activeName;
  const meta=await caches.open(META), stored=await meta.match(POINTER);
  if(stored){activeName=(await stored.json()).cache;return activeName;}
  return INITIAL;
}
async function setCurrent(name){
  const meta=await caches.open(META);
  await meta.put(POINTER,new Response(JSON.stringify({cache:name,installedAt:new Date().toISOString()}),{headers:{'Content-Type':'application/json'}}));
  activeName=name;
}
async function discardPrevious(previous,keep){
  if(previous&&previous!==keep&&previous!==META&&previous.startsWith(PREFIX))await caches.delete(previous).catch(()=>{});
}
async function head(path){return fetch(path,{method:'HEAD',cache:'no-store',credentials:'same-origin'});}
async function fresh(path){
  const r=await fetch(path,{cache:'reload',credentials:'same-origin'});
  if(!r.ok)throw Error('Fichier indisponible : '+new URL(path).pathname.split('/').pop());
  return r;
}
function refs(html){
  const paths=new Set([url('index.html')]);
  for(const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)){
    const m=tag[0].match(/\b(?:src|href)\s*=\s*["']([^"']+)["']/i);
    if(m){const p=url(m[1]);if(inScope(p))paths.add(p);}
  }
  return paths;
}
async function populate(name,old){
  const candidate=await caches.open(name);
  try{
    const index=await fresh(url('index.html'));
    const paths=refs(await index.clone().text());
    await candidate.put(url('index.html'),index.clone());
    await candidate.put(SCOPE,index.clone());
    const manifest=url('manifest.webmanifest');
    if(paths.has(manifest)){
      const mr=await fresh(manifest);
      const data=await mr.clone().json();
      for(const icon of data.icons||[]){const p=new URL(icon.src,manifest).href;if(inScope(p))paths.add(p);}
      await candidate.put(manifest,mr);
      paths.delete(manifest);
    }
    // Texture chargée dynamiquement par le moteur de jeu.
    paths.add(url('ducati-texture.jpg'));
    paths.delete(url('index.html'));
    const pending=[...paths];
    // Limiter les téléchargements simultanés et réutiliser les fichiers inchangés.
    const results=await Promise.allSettled(Array.from({length:Math.min(3,pending.length)},async()=>{
      while(pending.length){
        const p=pending.shift();
        let response=old?await old.match(p):null;
        if(response){
          try{const h=await head(p);if(!h.ok||sameStamp(response,h)!==true)response=null;}catch{response=null;}
        }
        if(!response)response=await fresh(p);
        await candidate.put(p,response);
      }
    }));
    const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
    const verify=await head(url('index.html'));
    if(!verify.ok||sameStamp(index,verify)===false)throw Error('Une publication est en cours. Réessaie dans un instant.');
  }catch(e){await caches.delete(name);throw e;}
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // Migration unique depuis la version antérieure, qui ne disposait pas d'interface de mise à jour.
  const legacy=(await caches.keys()).includes('trace700-v977-pilot-cycles-logo-20261229');
  const previous=await currentName();
  const old=previous!==INITIAL&&(await caches.has(previous))?await caches.open(previous):null;
  const name=INITIAL+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  await populate(name,old);
  const meta=await caches.open(META);
  const pending=await meta.match(PENDING);
  const oldPending=pending?(await pending.json()).cache:null;
  await meta.put(PENDING,new Response(JSON.stringify({cache:name})));
  if(oldPending!==previous)await discardPrevious(oldPending,name);
  if(legacy)await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const meta=await caches.open(META);
  const pending=await meta.match(PENDING);
  if(!pending)throw Error('Version installée introuvable.');
  const name=(await pending.json()).cache;
  const previous=await currentName();
  await setCurrent(name);
  await meta.delete(PENDING);
  await discardPrevious(previous,name);
  await discardPrevious('trace700-v977-pilot-cycles-logo-20261229',name);
  await self.clients.claim();
})()));
async function check(){
  const cache=await caches.open(await currentName());
  const keys=(await cache.keys()).map(r=>r.url).filter(p=>p!==SCOPE&&inScope(p));
  if(!keys.length)throw Error('Cache indisponible.');
  let changed=false,unknown=false;
  await Promise.all(keys.map(async p=>{
    const old=await cache.match(p);
    const h=await head(p);
    if(h.status===404||h.status===410){changed=true;return;}
    if(!h.ok)throw Error('Publication non joignable.');
    const compared=sameStamp(old,h);
    if(compared===false)changed=true;
    if(compared===null)unknown=true;
  }));
  return {changed,unknown};
}
async function apply(){
  if(applying)return applying;
  applying=(async()=>{
    const previous=await currentName();
    const old=await caches.open(previous);
    const name=PREFIX+'release-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
    await populate(name,old);
    await setCurrent(name);
    await discardPrevious(previous,name);
    return {updated:true};
  })();
  try{return await applying;}finally{applying=null;}
}
self.addEventListener('message',event=>{
  const type=event.data?.type,port=event.ports?.[0];
  if(type==='TRACE_ACTIVATE'){event.waitUntil(self.skipWaiting());return;}
  if(!port||!['TRACE_CHECK','TRACE_APPLY'].includes(type))return;
  event.waitUntil((async()=>{
    try{port.postMessage({ok:true,...await(type==='TRACE_CHECK'?check():apply())});}
    catch(e){port.postMessage({ok:false,error:String(e.message||e)});}
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!inScope(request.url)||request.headers.has('range'))return;
  event.respondWith((async()=>{
    const cache=await caches.open(await currentName());
    const hit=await cache.match(request);
    if(hit)return hit;
    const r=await fetch(request);
    // Garder les nouvelles ressources locales chargées à la demande disponibles hors connexion.
    if(r.ok&&r.type==='basic'&&request.destination!=='document'){
      try{await cache.put(request,r.clone());}catch{}
    }
    return r;
  })());
});
