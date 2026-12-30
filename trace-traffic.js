/* TRACE V10.2 — deterministic traffic dynamics, metres and seconds. */
'use strict';
const TraceTraffic=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const profiles={car:[16.5,2.2,4.0,4.3,1.3,3.8],car2:[19,2.5,4.4,4.5,1.15,4.1],truck:[12.5,1.1,2.8,6.1,1.8,2.8],moto:[21,3.0,5.0,2.1,1.05,4.5],cycle:[9.3,.85,2.6,1.8,.65,2.5]};
 const profile=a=>profiles[a.type]||profiles.car;
 // Physical footprints, including mirrors and wheels. SAT on both vehicle axes.
 const size=a=>a.type==='truck'?[2.48,5.95]:a.type==='car'?[2.18,4.36]:a.type==='car2'?[2.26,4.52]:a.type==='moto'?[Math.max(.88,a.vehicleWidth||0),2.42]:a.type==='cycle'?[.75,1.90]:[.86,2.14];
 function overlaps(a,b,pad=.05){
   const [aw,al]=size(a),[bw,bl]=size(b),dx=b.x-a.x,dd=b.d-a.d;
   if(dx*dx+dd*dd>((Math.hypot(aw,al)+Math.hypot(bw,bl))*.5+pad*2)**2)return false;
   const fa=[Math.sin(a.heading),Math.cos(a.heading)],ra=[fa[1],-fa[0]],fb=[Math.sin(b.heading),Math.cos(b.heading)],rb=[fb[1],-fb[0]];
   const dot=(u,v)=>u[0]*v[0]+u[1]*v[1];
   for(const axis of [fa,ra,fb,rb]){
     const sep=Math.abs(dx*axis[0]+dd*axis[1]),extent=(al*.5+pad)*Math.abs(dot(fa,axis))+(aw*.5+pad)*Math.abs(dot(ra,axis))+(bl*.5+pad)*Math.abs(dot(fb,axis))+(bw*.5+pad)*Math.abs(dot(rb,axis));
     if(sep>=extent)return false;
   }
   return true;
 }
 function sweptClear(a,next,actors,player){
   // Sampling at most 18 cm or 4 degrees, including rotation during a junction.
   const turn=angle(next.heading-a.heading),n=Math.max(1,Math.ceil(Math.hypot(next.x-a.x,next.d-a.d)/.18),Math.ceil(Math.abs(turn)/.07));
   for(let i=1;i<=n;i++){const t=i/n,p={...a,x:a.x+(next.x-a.x)*t,d:a.d+(next.d-a.d)*t,heading:angle(a.heading+turn*t)};
     if(actors.some(b=>b!==a&&overlaps(p,b))||player&&!player.airborne&&overlaps(p,player,.03))return false;
   }
   return true;
 }
 function predict(a,t,sample){if(a.connector){const c=a.connector,k=clamp(c.progress+Math.max(a.speed,1.3)*t/c.length,0,1);return {...a,x:c.x0+(c.x1-c.x0)*k,d:c.d0+(c.d1-c.d0)*k,heading:angle(c.h0+angle(c.h1-c.h0)*k)}}return {...a,...pose({...a,offset:offset(a.route,a.offset+a.dir*a.speed*t)},sample)}}
 function crossingLimit(a,actors,wet,sample){
   let limit=Infinity;
   for(const b of actors){
     if(b===a||Math.hypot(b.x-a.x,b.d-a.d)>Math.max(28,(a.speed+b.speed)*3+9))continue;
     // Same-flow car-following is already computed along the route.
     if(a.route===b.route&&a.dir===b.dir&&!a.connector&&!b.connector)continue;
     const own=a.priority??0,other=b.priority??0;
     for(let t=.35;t<=3;t+=.35){
       const pa=predict(a,t,sample),pb=predict(b,t,sample);
       if(!overlaps(pa,pb,.36))continue;
       // An occupied crossing always wins; otherwise the stable arrival priority breaks ties.
       const occupied=overlaps(pa,b,.20),giveWay=occupied||own>other||(own===other&&a.speed<b.speed);
       if(giveWay)limit=Math.min(limit,Math.sqrt(Math.max(0,2*profile(a)[2]*(1-.30*wet)*(a.speed*t-3.5))));
       break;
     }
   }
   return limit;
 }
 function safeStep(a,decision,dt,sample,actors,player,advance=step){
   let time=dt;const sub=Math.min(.025,dt);
   while(time>1e-6){
     const d=Math.min(time,sub),next={...a};
     advance(next,decision,d,sample);
     if(!sweptClear(a,next,actors,player)){a.speed=0;a.acceleration=0;a.braking=true;return false;}
     Object.assign(a,next);time-=d;
   }
   return true;
 }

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
   const crossSpeed=crossingLimit(a,actors,wet,sample);speed=Math.min(speed,crossSpeed);
   return {speed:Math.max(0,speed),acc,brake:brake*grip,curve,crossSpeed};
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
 return {profile,offset,gap,pose,target,step,angle,size,overlaps,sweptClear,safeStep,crossingLimit};
})();
