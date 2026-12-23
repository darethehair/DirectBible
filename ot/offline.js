(async()=>{
 const status=document.querySelector('#offline-status');
 if(!status||!('serviceWorker' in navigator))return;
 if((()=>{try{return parent!==window&&parent.location.origin===location.origin&&parent.directBibleUnifiedOffline}catch{return false}})()){status.textContent='Offline readiness is managed by DirectBible';return;}
 status.textContent='Full offline Scripture setup starts after the first passage';
 const sw=navigator.serviceWorker;
 let started=false,verified=false,sequence=0;
 function render(){
  status.textContent=verified?(navigator.onLine?'Offline Scripture ready':'Offline · cached Scripture'):
    (started?'Preparing full offline Scripture…':'Full offline Scripture setup starts after the first passage');
 }
 function confirm(){
  const worker=sw.controller, ticket=++sequence;
  verified=false;render();
  if(!worker)return;
  const channel=new MessageChannel();
  const timeout=setTimeout(()=>channel.port1.close(),3000);
  channel.port1.onmessage=e=>{
   clearTimeout(timeout);channel.port1.close();
   if(ticket===sequence&&worker===sw.controller){verified=e.data===true;render();}
  };
  worker.postMessage('DGT_OT_CACHE_STATUS',[channel.port2]);
 }
 async function prepare(){
  if(started)return;
  started=true;render();
  try{
   const reg=await sw.register('./sw.js',{updateViaCache:'none'});
   confirm();
   const watch=worker=>{
    if(worker)worker.addEventListener('statechange',()=>{
     if(worker.state==='redundant'&&!sw.controller)status.textContent='Offline setup unavailable; Scripture is still available online';
    });
   };
   watch(reg.installing);reg.addEventListener('updatefound',()=>watch(reg.installing));
  }catch{status.textContent='Offline setup unavailable';}
 }
 function afterPaint(){requestAnimationFrame(()=>requestAnimationFrame(prepare));}
 sw.addEventListener('controllerchange',confirm);
 window.addEventListener('online',render);window.addEventListener('offline',render);
 if(window.directBibleFirstScripture)afterPaint();
 else window.addEventListener('directbible:first-scripture',afterPaint,{once:true});
})();
