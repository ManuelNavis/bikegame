/* TRACE — interface PWA, indépendante du moteur de jeu. */
(()=>{
  const panel=document.getElementById('traceUpdate');
  const status=document.getElementById('traceUpdateStatus');
  const button=document.getElementById('traceUpdateButton');
  if(!panel||!status||!button||!('serviceWorker' in navigator)||location.protocol!=='https:')return;
  panel.hidden=false;
  let registration,available=false,busy=false,reloading=false,lastCheck=0;
  let activationAttempt=false;
  function show(message,label='Vérifier',disabled=false){
    status.textContent=message;
    button.textContent=label;
    button.disabled=disabled;
    panel.classList.toggle('has-update',available);
  }
  function rpc(type,timeout=30000){
    return new Promise((resolve,reject)=>{
      const worker=navigator.serviceWorker.controller;
      if(!worker){reject(Error('Application en cours d’installation.'));return;}
      const channel=new MessageChannel();
      const timer=setTimeout(()=>{channel.port1.close();reject(Error('Délai dépassé.'));},timeout);
      channel.port1.onmessage=e=>{
        clearTimeout(timer);channel.port1.close();
        e.data?.ok?resolve(e.data):reject(Error(e.data?.error||'Mise à jour indisponible.'));
      };
      worker.postMessage({type},[channel.port2]);
    });
  }
  function offer(){
    available=true;
    show('Mise à jour disponible','Mettre à jour et relancer');
  }
  async function check(manual=false){
    if(busy||!registration||(!manual&&Date.now()-lastCheck<300000))return;
    if(!navigator.onLine){if(!available)show('Hors connexion');return;}
    if(registration.waiting){offer();return;}
    busy=true;lastCheck=Date.now();
    show('Recherche de mise à jour…','Vérification…',true);
    try{
      await registration.update();
      if(registration.waiting){offer();return;}
      if(!navigator.serviceWorker.controller){available=false;show('Installation en cours…');return;}
      const result=await rpc('TRACE_CHECK');
      if(result.changed||registration.waiting){offer();}
      else if(result.unknown){available=false;show('Vérification partielle','Actualiser les fichiers');}
      else{available=false;show('Jeu à jour');}
    }catch(e){
      if(registration.waiting)offer();
      else if(available)offer();
      else show('Vérification indisponible');
    }finally{busy=false;}
  }
  function lock(value){
    const actions=document.querySelectorAll('#menu .home-actions,#menu .vehicle-card,#menu .home-settings');
    for(const element of actions)element.inert=value;
  }
  function reload(){if(!reloading){reloading=true;location.reload();}}
  async function update(){
    if(busy)return;
    if(!navigator.onLine){show('Connexion nécessaire','Réessayer');return;}
    busy=true;lock(true);
    show('Téléchargement de la mise à jour…','Patiente…',true);
    try{
      if(registration.waiting){
        activationAttempt=true;
        const waiting=registration.waiting;
        waiting.postMessage({type:'TRACE_ACTIVATE'});
        setTimeout(()=>{if(!reloading){activationAttempt=false;busy=false;lock(false);offer();}},30000);
        return;
      }
      await rpc('TRACE_APPLY',300000);
      reload();
    }catch(e){busy=false;lock(false);available=true;show('Mise à jour non appliquée. Réessaie.','Réessayer');}
  }
  button.addEventListener('click',()=>available||button.textContent==='Actualiser les fichiers'?update():check(true));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(activationAttempt)reload();
    else if(!busy){lastCheck=0;check();}
  });
  function track(worker){
    if(!worker)return;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='installed'&&navigator.serviceWorker.controller&&!busy)offer();
    });
  }
  async function init(){
    try{
      registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      registration.addEventListener('updatefound',()=>track(registration.installing));
      track(registration.installing);
      if(registration.waiting)offer();else await check(true);
      window.addEventListener('focus',()=>check());
      window.addEventListener('online',()=>{lastCheck=0;check();});
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastCheck=0;check();}});
      setInterval(()=>{if(!document.hidden)check();},300000);
    }catch(e){show('Mode hors connexion indisponible');}
  }
  if(document.readyState==='complete')init();else window.addEventListener('load',init,{once:true});
})();
