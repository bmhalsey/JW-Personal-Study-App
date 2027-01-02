/* Keeps the app available offline. Asks the server for the newest app files first, so updates show
   up the next time the app opens. The saved copy is used when the server cannot be reached, answers
   with an error, or takes too long: a weak signal must never leave you with an empty screen. */
/* V is also in index.html (app.js?v=…), so a page only ever runs with its own scripts. */
const V='19',CACHE='study-log-v'+V;
const SHELL=['./','index.html',...['app','adapters','intros','scenes','recaps','verses','together'].map(f=>f+'.js?v='+V),'fonts/figtree.woff2','fonts/figtree-ext.woff2','fonts/source-serif-4.woff2','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>keepLibrary(k).catch(()=>{}).then(()=>caches.delete(k))))).then(()=>self.clients.claim()));
});
/* the sign-in and sync library has its own version number: carry it over, or the first time the app
   opens without internet after an update your synced notes could not be shown */
async function keepLibrary(old){
  const from=await caches.open(old),to=await caches.open(CACHE);
  for(const req of await from.keys()) if(isLibrary(new URL(req.url))) await to.put(req,await from.match(req));
}
const isLibrary=url=>url.hostname==='www.gstatic.com'&&url.pathname.indexOf('/firebasejs/')===0;
const WAIT=4000;
let weakUntil=0;   /* the signal was just found to be bad: use the saved files straight away */
const saved=req=>caches.open(CACHE).then(c=>c.match(req).then(r=>r||(req.mode==='navigate'?c.match('index.html'):undefined)));
async function appFile(req){
  const fresh=fetch(req.url,{cache:'no-cache',credentials:'same-origin'}).then(async res=>{
    const copy=res.clone();
    await res.clone().arrayBuffer();   /* all of it, not only the start */
    /* the page itself is only saved together with its scripts (at install), so they always match */
    if(res.ok&&req.mode!=='navigate') caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
    return res;
  });
  fresh.catch(()=>{});
  const mine=await saved(req).catch(()=>undefined);
  if(!mine) return fresh;
  let timer;
  const late=new Promise(r=>{timer=setTimeout(r,Date.now()<weakUntil?0:WAIT);});
  const res=await Promise.race([fresh.catch(()=>null),late]);
  clearTimeout(timer);
  if(res&&res.ok) return res;
  weakUntil=Date.now()+20000;
  return mine;
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  const same=url.origin===self.location.origin;
  const lib=isLibrary(url);
  if(same){
    e.respondWith(appFile(req));
  }else if(lib){
    e.respondWith(
      caches.match(req).then(r=>r||fetch(req).then(res=>{
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put(req,copy));
        return res;
      }))
    );
  }
});

/* Notifications from the app's server (Firebase Cloud Messaging). Each one is shown, then a tap
   opens the app at the right place: a group's comments, today's daily text, and so on. */
self.addEventListener('push',e=>{
  let j={};
  try{j=e.data?e.data.json():{};}catch(err){j={data:{body:e.data?e.data.text():''}};}
  const d=Object.assign({},j.notification||{},j.data||{},(!j.data&&!j.notification)?j:{});
  const title=d.title||'Study Log';
  e.waitUntil(self.registration.showNotification(title,{
    body:d.body||'',tag:d.tag||undefined,renotify:!!d.tag,
    icon:'icon-192.png',badge:'icon-192.png',
    data:{link:d.link||'./'}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const link=new URL((e.notification.data&&e.notification.data.link)||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    const open=list.find(c=>c.url.indexOf(self.registration.scope)===0);
    if(open){open.postMessage({open:link});return open.focus();}
    return self.clients.openWindow(link);
  }));
});
