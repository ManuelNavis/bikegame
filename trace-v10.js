/* TRACE V10 - simulation helpers, local settings and activity scoring. */
'use strict';
const TraceV10=(()=>{
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const palettes=['original','db3535','2869d5','f38b22','e5e9e9','27373a','67b45e'];
  const defaults={paint:0,suspension:1,tyre:0,pressure:1,exhaust:0,helmet:0};
  const key='trace_v10_tuning',settingsKey='trace_v10_settings';
  const safe=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  const stored=safe(key,{}),tuning=stored&&typeof stored==='object'&&!Array.isArray(stored)?stored:{},settings={weather:'auto',traffic:true,ghost:true,light:'auto',...safe(settingsKey,{})};
  function tune(i){const v=tuning[i]||{},r={...defaults};for(const k of Object.keys(defaults))if(Number.isInteger(v[k]))r[k]=clamp(v[k],0,k==='paint'?palettes.length-1:k==='helmet'?3:k==='suspension'||k==='pressure'||k==='tyre'?2:1);return r;}
  function change(i,k,n){if(!(k in defaults))return;const t=tune(i);t[k]=n;tuning[i]=tuneFrom(t);save(key,tuning);return tune(i)}
  function tuneFrom(t){const r={};for(const k of Object.keys(defaults))r[k]=t[k];return r}
  const set=(k,v)=>{settings[k]=v;save(settingsKey,settings)};
  function climate(hour,wet){const sun=clamp((Math.sin((hour-6)*Math.PI/12)+.08)*1.25,0,1);const daylight=.24+.76*sun;return {day:daylight,wet:clamp(wet,0,1),hour}}
  function grip(t,road,wet,wear=0){const tyre=t.tyre===1?(road?1.06:.86):t.tyre===2?(road?.91:1.10):1;const pressure=t.pressure===0?(road?.97:1.035):t.pressure===2?(road?1.015:.94):1;return tyre*pressure*(1-wet*(road?.25:.14))*(1-clamp(wear,0,1)*.18)}
  function power(t,fuel=1,draft=0,mtb=false){return (fuel<=0?0:1)*(mtb?1+clamp(draft,0,1)*.12:t.exhaust?1.035:1)}
  function suspension(t){return t.suspension===0?{spring:.82,damping:.90}:t.suspension===2?{spring:1.22,damping:1.13}:{spring:1,damping:1}}
  function newRun(kind='free'){return {kind,time:0,started:false,fuel:1,wear:0,score:0,combo:0,comboClock:0,chain:0,peak:0,lastTrick:'',trick:'',finished:false}}
  function step(run,s,dt,gas,mtb){
    if(run.finished)return;
    if(s.speed>.5||gas)run.started=true;if(!run.started)return;run.time+=dt;
    if(run.kind==='stunt'){
      const trick=s.airborne?'Saut':s.stoppieAngle>.12?'Stoppie':s.wheelAngle>.15?'Wheeling':'';
      if(trick){if(trick!==run.lastTrick){run.chain++;run.lastTrick=trick}run.trick=trick;run.combo+=dt*(trick==='Saut'?65:trick==='Stoppie'?55:40)*(1+Math.min(run.chain-1,4)*.25);run.comboClock=1.5;run.peak=Math.max(run.peak,run.combo);}
      else{run.trick='';run.lastTrick='';run.comboClock-=dt;if(run.comboClock<=0){run.score+=Math.round(run.combo);run.combo=0;run.chain=0;}}
    }
    if(run.kind==='endurance'){run.fuel=clamp(run.fuel-dt*(mtb?(gas?.0011:.00012)*(1+s.speed/18):(gas?.0025:.00035)*(1+s.speed/35)),0,1);run.wear=clamp(run.wear+dt*(.00012+s.slip*.008+(s.speed/40)*.0004),0,1)}
  }
  function fall(run){if(run.kind==='stunt'){run.combo=0;run.chain=0;run.comboClock=0;run.lastTrick=''}}
  function bank(run){run.score+=Math.round(run.combo);run.combo=0;return run.score}
  function ghostKey(course,bike){return 'trace_v121_ghost_'+course+'_'+bike}
  function ghostRead(course,bike){const g=safe(ghostKey(course,bike),null);return g&&Number.isFinite(g.time)&&Array.isArray(g.frames)&&g.frames.every(f=>Array.isArray(f)&&f.length===4&&f.every(Number.isFinite))?g:null}
  function ghostSave(course,bike,time,frames){const best=ghostRead(course,bike);if(time>0&&frames.length>3&&(!best||time<best.time))save(ghostKey(course,bike),{time,frames})}
  function ghostAt(g,t){if(!g||!g.frames.length||t<0||t>g.time+1)return null;const a=g.frames;let lo=0,hi=a.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(a[mid][0]<=t)lo=mid;else hi=mid-1}const f=a[lo],n=a[Math.min(lo+1,a.length-1)],p=clamp((t-f[0])/(n[0]-f[0]||1),0,1);return {x:f[1]+(n[1]-f[1])*p,d:f[2]+(n[2]-f[2])*p,heading:f[3]+Math.atan2(Math.sin(n[3]-f[3]),Math.cos(n[3]-f[3]))*p}}
  function recordActivity(kind,value,lower=false){const k='trace_v10_record_'+kind,old=safe(k,null);if(!Number.isFinite(old)||(lower?value<old:value>old))save(k,value);return safe(k,value)}
  return {palettes,settings,tune,change,set,climate,grip,power,suspension,newRun,step,fall,bank,ghostRead,ghostSave,ghostAt,recordActivity};
})();
