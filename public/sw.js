// Push only: this worker never caches or intercepts requests, so the app is always the latest deploy.
self.addEventListener('install',()=>self.skipWaiting());
// Older versions cached the app shell; drop those caches so nobody is stuck on an old build.
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('eoulleong-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('push',event=>{
 let data={};try{data=event.data?event.data.json():{}}catch{data={title:event.data?.text()||'어울렁더울렁'}}
 event.waitUntil(self.registration.showNotification(data.title||'어울렁더울렁',{body:data.body||'',icon:'/icon-192.png',badge:'/icon-192.png',tag:data.tag,data:{link:data.link||''}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const url=new URL('/'+(event.notification.data?.link||''),self.location.origin).href;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  const open=list.find(c=>c.url.startsWith(self.location.origin));
  if(open){open.navigate(url);return open.focus()}
  return self.clients.openWindow(url);
 }));
});
