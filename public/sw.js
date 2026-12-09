const cacheName='kampact-shell-'+'BUILD_VERSION'
const shell=['/','/offline.html','/mono-document.css','/mono-document.js','/mono-fonts.css','/fonts/manrope-latin.woff2','/fonts/manrope-cyrillic.woff2','/fonts/manrope-cyrillic-ext.woff2','/manifest.webmanifest','/favicon.svg','/icon-180.png','/icon-192.png','/icon-512.png','/demo-materials/library-220.jpg','/demo-materials/library-820.jpg','/demo-materials/desk-220.jpg','/demo-materials/desk-820.jpg','/demo-materials/workroom-220.jpg','/demo-materials/workroom-820.jpg','/demo-materials/courtyard.svg',/* BUILD_ASSETS */]
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(shell.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('kampact-') && key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(url.origin!==self.location.origin || event.request.method!=='GET')return
  if(event.request.mode==='navigate' && !url.pathname.startsWith('/__/')){
    const fallback=()=>caches.match(url.pathname==='/' && !url.search?'/':'/offline.html')
    event.respondWith(self.navigator.onLine ? fetch(event.request,{cache:'no-store'}).catch(fallback) : fallback())
  }else if(!url.search && shell.includes(url.pathname) && url.pathname!=='/'){
    event.respondWith(caches.match(url.pathname).then(hit=>hit||fetch(event.request)))
  }
})
