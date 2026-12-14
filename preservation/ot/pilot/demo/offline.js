(async()=>{
 const status=document.querySelector('#offline-status');
 if(!status||!('serviceWorker' in navigator))return;
 try{
  status.textContent='Preparing offline reader…';
  const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
  const render=()=>{status.textContent=navigator.onLine?'Offline Scripture ready':'Offline · cached Scripture'};
  await navigator.serviceWorker.ready;
  render();window.addEventListener('online',render);window.addEventListener('offline',render);
 }catch{status.textContent='Offline setup unavailable';}
})();
