/* TRACE V10.1 — deterministic traffic dynamics, metres and seconds. */
'use strict';
const TraceTraffic=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const profiles={car:[16.5,2.2,4.0,4.3,1.3,3.8],car2:[19,2.5,4.4,4.5,1.15,4.1],truck:[12.5,1.1,2.8,6.1,1.8,2.8],moto:[21,3.0,5.0,2.1,1.05,4.5],cycle:[9.3,.85,2.6,1.8,.65,2.5]};
 const profile=a=>profiles[a.type]||profiles.car;
 const offset=(r,x)=>r.closed?(x%r.length+r.length)%r.length:clamp(x,0,r.length);
 function gap(r,a,b,dir){let x=(b-a)*dir;return r.closed?(x%r.length+r.length)%r.length:x}
 function pose(a,sample){
   let p=sample(a.route,offset(a.route,a.offset)),q=sample(a.route,offset(a.route,a.offset+a.dir*3)),z=sample(a.route,offset(a.route,a.offset-a.dir*3));
   let heading=Math.hypot(q.x-z.x,q.d-z.d)>.01?Math.atan2(q.x-z.x,q.d-z.d):angle(p.heading+(a.dir<0?Math.PI:0));
   return {x:p.x+Math.cos(heading)*a.lane,d:p.d-Math.sin(heading)*a.lane,heading};
 }
 function target(a,actors,player,wet,sample){
   const [base,acc,brake,len,headway,lateral]=profile(a),grip=1-.30*wet;
   let speed=base*(a.temper||1)*(1-.18*wet),look=Math.max(16,a.speed*2.7),curve=0;
   // Brake in advance, not after entering the curve. Curvature is in radians/metre.
   for(let dist=5;dist<=look+5;dist+=5){
     let p=sample(a.route,offset(a.route,a.offset+a.dir*(dist-5))),q=sample(a.route,offset(a.route,a.offset+a.dir*(dist+5)));
     let k=Math.abs(angle(q.heading-p.heading))/10;curve=Math.max(curve,k);
     if(k>.001){let limit=Math.sqrt(lateral*grip/k);speed=Math.min(speed,Math.sqrt(limit*limit+2*brake*.65*grip*Math.max(0,dist-4)))}
   }
   if(!a.route.closed){let end=a.dir>0?a.route.length-a.offset:a.offset;speed=Math.min(speed,Math.sqrt(2*brake*.70*grip*Math.max(0,end-1)))}
   let leader=null,min=Infinity;
   for(const b of actors){
     if(b===a||b.route!==a.route||b.dir!==a.dir||Math.abs(b.lane-a.lane)>(a.type==='cycle'&&b.type==='cycle'?.48:1.55))continue;
     let center=gap(a.route,a.offset,b.offset,a.dir),g=center-(len+profile(b)[3])*.5;
     if(center>0&&g<min){min=g;leader=b}
   }
   if(player&&!player.airborne){
     let dx=player.x-a.x, dd=player.d-a.d,forward=dx*Math.sin(a.heading)+dd*Math.cos(a.heading),side=Math.abs(dx*Math.cos(a.heading)-dd*Math.sin(a.heading));
     let g=forward-len*.5-1.0;
     if(forward>0&&forward<Math.max(28,a.speed*3.4)&&side<(a.type==='cycle'?.85:1.65)&&g<min){min=g;leader={speed:Math.max(0,player.speed*Math.cos(player.heading-a.heading))}}
   }
   if(leader){
     const space=(a.type==='cycle'?1.0:2.5)+a.speed*headway*(1+.45*wet);
     const follow=Math.max(0,leader.speed+(min-space)*.55);
     speed=Math.min(speed,follow,Math.sqrt(Math.max(0,leader.speed**2+2*brake*grip*Math.max(0,min-1))));
     if(min<.6)speed=0;
   }
   return {speed:Math.max(0,speed),acc,brake:brake*grip,curve};
 }
 function step(a,decision,dt,sample){
   const last=a.speed,desired=clamp((decision.speed-last)*1.3,-decision.brake,decision.acc);
   a.acceleration=(a.acceleration||0)+(desired-(a.acceleration||0))*Math.min(1,dt*5);
   a.speed=Math.max(0,last+a.acceleration*dt);
   if(decision.speed<.1&&a.speed<.25){a.speed=0;a.acceleration=0}
   const move=(last+a.speed)*.5*dt,old=a.offset;
   a.offset=offset(a.route,old+a.dir*move);
   a.distance=(a.distance||0)+(a.route.closed?move:Math.abs(a.offset-old));
   const p=pose(a,sample),turn=angle(p.heading-a.heading),oldHeading=a.heading;
   a.heading=angle(oldHeading+turn*Math.min(1,dt*8));a.x=p.x;a.d=p.d;
   let lean=clamp(-Math.atan2(turn/Math.max(dt,.01)*a.speed,9.81),-.47,.47);
   a.lean=(a.lean||0)+(lean-(a.lean||0))*Math.min(1,dt*5);
   a.braking=a.acceleration<-.6;a.spin=((a.spin||0)+move/.33)%(Math.PI*2);
   return a;
 }
 return {profile,offset,gap,pose,target,step,angle};
})();
