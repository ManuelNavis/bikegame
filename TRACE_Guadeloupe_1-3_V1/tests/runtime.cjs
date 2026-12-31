const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const els={}, events={}, pending=[];
let keyCounter=0;const constants={};
const gl=new Proxy({
 getShaderParameter:()=>true,getProgramParameter:()=>true,getExtension:()=>null,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',getParameter:()=>8,
}, {get(o,k){if(k in o)return o[k];if(typeof k==='string'&&k.toUpperCase()===k)return constants[k]??(constants[k]=++keyCounter);return (...args)=>({})}});
const ctx=new Proxy({}, {get:()=>()=>{}});
function element(id){return els[id]??(els[id]={id,hidden:true,tagName:'DIV',value:'lamentin',clientWidth:1280,clientHeight:800,width:id==='map'?220:1280,height:id==='map'?220:800,style:{},classList:{add(){},remove(){}},addEventListener(e,fn){this[e]=fn},querySelector(){return {textContent:''}},getContext:kind=>kind==='webgl2'?gl:ctx,blur(){}})}
global.document={getElementById:element,querySelectorAll:()=>[],createElement:()=>element('temp')};
global.window={devicePixelRatio:1,addEventListener(e,fn){events[e]=fn}};
global.location={protocol:'http:'};
global.matchMedia=()=>({matches:false});
const root=process.argv[2];if(!root)throw Error("Give path to generated site");
global.Image=class {set src(p){fs.accessSync(path.join(root,p.split('?')[0]));this.width=512;queueMicrotask(()=>this.onload())}};
global.fetch=async p=>{let b=fs.readFileSync(path.join(root,p.split('?')[0]));return{ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}};
global.requestAnimationFrame=fn=>pending.push(fn);
const code=fs.readFileSync(path.join(root,'game.js'),'utf8').replace('initWorld();requestAnimationFrame(frame);','window.__test={mapByte,bridgeAt,tileKey,simulate,decodeQ16,place:(x,z,y,yaw,v)=>{bike.x=x;bike.z=z;bike.y=y;bike.yaw=yaw;bike.v=v;bike.distance=0;bike.steer=0;},get:()=>({...bike}),controls,manifest:()=>state.manifest};initWorld();requestAnimationFrame(frame);');
vm.runInThisContext(code,{filename:'game.js'});
function waitReady(){return new Promise((resolve,reject)=>{let n=0,id=setInterval(()=>{if(window.__trace?.ready){clearInterval(id);resolve()}else if(++n>300){clearInterval(id);reject(Error('Load Timeout'))}},10)})}
function press(k){events.keydown({key:k,target:{tagName:'BODY'},repeat:false,preventDefault(){}})}
function release(k){events.keyup({key:k,preventDefault(){}})}
let now=performance.now();
function step(frames){for(let i=0;i<frames;i++){let f=pending.shift();assert(f);f(now+=16.666)}}
const delay=()=>new Promise(r=>setTimeout(r,10));
(async()=>{
 await waitReady();step(3);
 for(let i=0;i<15;i++){await delay();step(12)}
 let t=window.__test,p=window.__trace.position(),tiles=window.__trace.loaded();
 assert(tiles.length===4);assert(t.manifest().scale===3);assert(t.manifest().width===30000);
 console.log('Spawn:',p,'loaded',tiles);
 press('ArrowUp');step(120);release('ArrowUp');assert(window.__trace.position().distance>1);
 console.log('Driving distance:',window.__trace.position().distance);
 // Verify exactly the actual seam for neighboring loaded raster cells.
 const S=1000/3,seam=21*S;
 let z0=null;
 for(let z=30*S+4;z<31*S-4;z+=.4){
   let good=true;
   for(let dx=-3;dx<=3;dx++)for(let dz of [-.55,0,.55])if(t.mapByte(seam+dx,z+dz)!==2)good=false;
   if(good&&Math.abs(window.__trace.height(seam-2,z)-window.__trace.height(seam+2,z))<1){z0=z;break}
 }
 assert(z0!==null,'road seam sample');
 t.place(seam-2,z0,window.__trace.height(seam-2,z0)+.2,Math.PI/2,4);
 t.controls.throttle=true;
 for(let i=0;i<60;i++)t.simulate(1/60);
 t.controls.throttle=false;assert(t.get().x>seam,'cross seam');console.log('Seam:',t.get().x,seam);
 const s=JSON.parse(fs.readFileSync(path.join(root,'world/bridge_patch/surface.json'))).segments[0];
 let [x,z,y,X,Z,Y,w]=s;
 assert(t.bridgeAt((x+X)/2,(z+Z)/2,(y+Y)/2),'bridge deck absent');
 t.place((x+X)/2,(z+Z)/2,(y+Y)/2,Math.atan2(X-x,-(Z-z)),2);
 t.controls.throttle=true;for(let i=0;i<15;i++)t.simulate(1/60);t.controls.throttle=false;
 assert(t.get().distance>.1,'bridge movement');console.log('Bridge:',t.get().distance);
 // Check actual building raster and verify collision blocks travel into its footprint.
 let b=null;
 for(let z=30*S+3;z<31*S-3&&!b;z+=.6)for(let x=20*S+3;x<21*S-3;x+=.6)
  if(t.mapByte(x,z)===3&&t.mapByte(x-1.6,z)!==3&&window.__trace.height(x,z)>=0){b=[x,z];break}
 assert(b,'building obstacle exists');t.place(b[0]-1.5,b[1],window.__trace.height(b[0]-1.5,b[1]),Math.PI/2,12);
 t.controls.throttle=true;for(let i=0;i<20;i++)t.simulate(1/60);t.controls.throttle=false;
 assert(t.get().x<b[0]+.2,'building collision');console.log('Obstacle collision verified');
 press('c');step(2);release('c');console.log('PASS mocked WebGL runtime, movement, seam, deck and collision');
})().catch(err=>{console.error(err);process.exit(1)});
