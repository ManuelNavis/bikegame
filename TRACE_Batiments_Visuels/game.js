"use strict";
(() => {
const $=id=>document.getElementById(id);
const canvas=$("world"), gl=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:"high-performance"});
const status=$("status");
function fail(msg){status.classList.remove("hidden");status.innerHTML="<strong>Impossible de lancer le secteur</strong><span></span>";status.querySelector("span").textContent=msg;}
if(!gl){fail("Ce navigateur ne prend pas en charge WebGL 2. Essaie Safari, Chrome ou Firefox à jour.");return;}
if(location.protocol==="file:"){fail("Ouvre le jeu via un serveur local ou GitHub Pages (voir le fichier LIRE-MOI.txt).");return;}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
const norm=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const ID=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){let r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r}
function perspective(fov,aspect,n,f){let s=1/Math.tan(fov/2);return new Float32Array([s/aspect,0,0,0,0,s,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function lookAt(eye,target){let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function model(x,y,z,a,lean,pitch=0){let c=Math.cos(a),s=Math.sin(a),l=Math.cos(lean),m=Math.sin(lean),p=Math.cos(pitch),q=Math.sin(pitch);return mul(new Float32Array([c,0,s,0,0,1,0,0,-s,0,c,0,x,y,z,1]),mul(new Float32Array([1,0,0,0,0,p,q,0,0,-q,p,0,0,0,0,1]),new Float32Array([l,m,0,0,-m,l,0,0,0,0,1,0,0,0,0,1])))}
function program(v,f){let shaders=[v,f].map((src,i)=>{let sh=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh});let p=gl.createProgram();shaders.forEach(sh=>gl.attachShader(p,sh));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));shaders.forEach(sh=>gl.deleteShader(sh));return p}
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aColor;
layout(location=2) in vec2 aUV;
layout(location=3) in float aKind;
layout(location=4) in vec4 aInstance;
layout(location=5) in float aVariation;
uniform mat4 uVP,uModel;uniform int uInstanced;
out vec3 vWorld,vColor;out vec2 vUV;flat out int vKind;
void main(){
 vec3 p=aPos; vec3 c=aColor;
 if(uInstanced==1){float a=aVariation*6.283185; mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));p.xz=rot*p.xz;p=p*aInstance.w+aInstance.xyz;c*=.83+aVariation*.26;}
 vec4 w=uModel*vec4(p,1.);vWorld=w.xyz;vColor=c;vUV=aUV;vKind=int(aKind+.5);gl_Position=uVP*w;
}`;
const fs=`#version 300 es
precision highp float;
in vec3 vWorld,vColor;in vec2 vUV;flat in int vKind;
uniform sampler2D uTex,uHeight,uShadow;uniform vec3 uEye;
uniform mat4 uShadowVP;uniform int uHasShadow;uniform float uTime,uFog,uShadowSize;
out vec4 outColor;
float hash(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .57*noise(p)+.28*noise(p*2.13)+.15*noise(p*4.29);}
float shadow(vec3 p,vec3 n,vec3 light){
 if(uHasShadow==0)return 1.;
 vec4 pos=uShadowVP*vec4(p+n*.07,1.);vec3 q=pos.xyz/pos.w*.5+.5;
 if(q.x<.012||q.x>.988||q.y<.012||q.y>.988||q.z<0.||q.z>1.)return 1.;
 float bias=max(.00034,.0008*(1.-max(dot(n,light),0.)));float val=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float dep=texture(uShadow,q.xy+vec2(float(i),float(j))/uShadowSize).r;val+=q.z-bias>dep?.46:1.;}
 return mix(val/9.,1.,smoothstep(.42,.49,max(abs(q.x-.5),abs(q.y-.5))));
}
void main(){
 vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));if(n.y<-.01)n=-n;
 vec3 light=normalize(vec3(-.48,.88,-.36));float lam=max(dot(n,light),0.);
 float shade=.68+.32*lam;float dist=length(vWorld-uEye);
 vec3 c=vColor;vec2 xz=vWorld.xz;float detail=1.-smoothstep(18.,125.,dist);
 if(vKind==0){
   vec3 aerial=texture(uTex,vUV).rgb;
   c=pow(max(aerial,vec3(.001)),vec3(.92));
   float green=smoothstep(.00,.09,aerial.g-(aerial.r+aerial.b)*.5);
   float small=fbm(xz*4.7);float grains=noise(xz*19.);
   float blades=fbm(vec2(xz.x*11.,xz.y*2.5));
   vec3 turf=mix(vec3(.20,.29,.12),vec3(.39,.46,.20),blades);
   vec3 soil=mix(vec3(.31,.27,.19),vec3(.57,.51,.38),small);
   float mixAmt=detail*.38; c=mix(c,mix(soil,turf,green),mixAmt);
   c*=1.+detail*(small-.5)*.24+detail*(grains-.5)*.15;
   shade=.77+.23*lam;
 }
 if(vKind==1){float gravel=fbm(xz*13.);float fine=noise(xz*42.);float patches=fbm(xz*.4);c*=.79+gravel*.28*detail+patches*.20+fine*.12*detail;shade=.81+.19*lam;}
 if(vKind==2){c*=.91+noise(xz*23.)*.09*detail;shade=.86+.14*lam;}
 if(vKind==3){
    float floorY=mod(vUV.y,2.85),x=mod(vUV.x,3.35);
    float win=step(.73,x)*step(x,2.61)*step(.72,floorY)*step(floorY,2.20);
    float glass=step(1.13,x)*step(x,2.21)*step(.80,floorY)*step(floorY,2.12);
    float frame=win*(1.-glass);float shutter=abs(sin(vUV.y*45.));
    vec3 pane=mix(vec3(.095,.16,.17),vec3(.30,.43,.45),clamp((floorY-.72)/1.6,0.,1.));
    c=mix(c,vec3(.18,.36,.33)*( .78+.22*shutter),frame*.85);
    c=mix(c,pane,glass*.92);
    float mullion=glass*max(1.-smoothstep(.028,.06,abs(x-1.67)),1.-smoothstep(.023,.055,abs(floorY-1.50)));
    c=mix(c,vec3(.78,.78,.70),mullion*.75);
    if(vUV.y<.18)c*=.65;
    c*=.93+noise(vec2(vUV.x,vUV.y)*15.)*.10*detail;
    shade=.58+.42*lam;
 }
 // Building styles use original mesh UVs: no extra geometry or texture fetch.
 if(vKind>=9 && vKind<=14){
   float fy=mod(max(vUV.y,0.),2.85);
   float wx=mod(vUV.x,2.65);
   float windowMask=step(.62,wx)*step(wx,2.04)*step(.76,fy)*step(fy,2.14);
   float pane=step(.92,wx)*step(wx,1.74)*step(.86,fy)*step(fy,2.04);
   vec3 facade=c;
   if(vKind==9){
     vec3 shutter=mix(vec3(.20,.36,.33),vec3(.35,.47,.40),noise(floor(xz*.15)));
     float slats=.83+.17*abs(sin(vUV.y*45.));
     facade=mix(c,shutter*slats,windowMask*.92);
     facade=mix(facade,vec3(.16,.27,.29),pane*.87);
     facade=mix(facade,vec3(.88,.85,.77),pane*(1.-smoothstep(.028,.075,abs(wx-1.33)))*.85);
     if(vUV.y<.28)facade*=.68;
   } else if(vKind==10){
     float band=step(2.62,fy);
     facade=mix(c,vec3(.72,.74,.72),band*.8);
     facade=mix(facade,vec3(.15,.23,.27),windowMask*.88);
     facade=mix(facade,vec3(.80,.81,.76),pane*(1.-smoothstep(.025,.075,abs(wx-1.33)))*.9);
   } else if(vKind==11){
     float shopX=mod(vUV.x,3.8);
     float shop=step(.22,shopX)*step(shopX,3.54)*step(.30,vUV.y)*step(vUV.y,2.48);
     float frame=shop*max(step(3.0,shopX),1.-smoothstep(.025,.09,abs(shopX-1.90)));
     vec3 glass=mix(vec3(.13,.21,.23),vec3(.38,.49,.48),clamp(vUV.y/2.5,0.,1.));
     facade=mix(c,glass,shop*.93);
     facade=mix(facade,vec3(.78,.78,.72),frame*.8);
     float fascia=step(2.5,vUV.y)*step(vUV.y,2.82);
     facade=mix(facade,vec3(.32,.43,.42),fascia*.85);
     if(vUV.y>=2.85)facade=mix(c,vec3(.17,.27,.30),windowMask*.8);
   } else if(vKind==12){
     float ribs=.91+.09*sin(vUV.x*32.);
     facade=c*ribs;
     float bay=mod(vUV.x,9.);
     float door=step(1.0,bay)*step(bay,5.5)*step(.15,vUV.y)*step(vUV.y,3.2);
     facade=mix(facade,vec3(.40,.44,.44)*(.89+.11*sin(vUV.y*37.)),door*.88);
   } else if(vKind==13){
     float tall=step(.80,wx)*step(wx,1.86)*step(.65,fy)*step(fy,2.43);
     facade=mix(c,vec3(.19,.28,.30),tall*.82);
     facade=mix(facade,vec3(.79,.77,.71),step(2.65,fy)*.7);
   } else {
     // Unknown usage: neutral walls with restrained windows.
     facade=mix(c,vec3(.22,.31,.32),windowMask*.72);
   }
   c=mix(c,facade,1.-smoothstep(80.,225.,dist));
   shade=.66+.34*lam;
 }
 if(vKind==4){float corr=sin((abs(n.x)>abs(n.z)?xz.y:xz.x)*31.4);c*=.90+.10*fbm(xz*1.1)+corr*.065*detail;shade=.60+.40*lam;}
 if(vKind==5){float leaf=fbm(xz*5.+vWorld.y*.5);c*=.81+leaf*.30;shade=.53+.47*lam;}
 if(vKind==6){
   bool inside=all(greaterThanEqual(xz,vec2(0)))&&all(lessThanEqual(xz,vec2(90000.,80000.)));
   float depth=inside?max(0.,-texture(uHeight,clamp(xz/vec2(90000.,80000.),0.,1.)).r):10.;
   float waves=fbm(xz*.16+vec2(uTime*.15,-uTime*.08));
   float ripples=sin(xz.x*2.4+xz.y*.9+uTime*1.9+waves*3.);
   vec3 shallow=vec3(.10,.51,.49),deep=vec3(.045,.23,.34);c=mix(shallow,deep,smoothstep(.3,5.,depth));
   c+=vec3(.045,.075,.07)*(waves-.25)+vec3(.06)*max(0.,ripples)*detail;
   float foam=(1.-smoothstep(.05,.46,depth))*smoothstep(.52,.75,waves);
   c=mix(c,vec3(.75,.87,.82),foam*.53);shade=1.;
 }
 if(vKind==7){shade=.61+.39*lam;}
 if(vKind==8){c*=.84+.24*fbm(xz*6.);shade=.76+.24*lam;}
 float occ=vKind==6?1.:shadow(vWorld,n,light);float fog=1.-exp(-dist*dist/(uFog*uFog));vec3 haze=vec3(.65,.77,.81);
 outColor=vec4(mix(c*shade*occ,haze,clamp(fog,0.,.95)),1.);
}`;
const depthVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=4) in vec4 aInstance;layout(location=5) in float aVariation;
uniform mat4 uVP,uModel;uniform int uInstanced;
void main(){vec3 p=aPos;if(uInstanced==1){float a=aVariation*6.283185; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;p=p*aInstance.w+aInstance.xyz;}gl_Position=uVP*uModel*vec4(p,1.);}`;
const depthFS=`#version 300 es
precision mediump float;
void main(){}`;
const skyVS=`#version 300 es
out vec2 v;void main(){vec2 p=vec2((gl_VertexID==1?3.:-1.),(gl_VertexID==2?3.:-1.));v=p;gl_Position=vec4(p,0.,1.);}`;
const skyFS=`#version 300 es
precision mediump float;in vec2 v;out vec4 c;
uniform vec3 right,up,forward;uniform float aspect,time;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 ray=normalize(forward+right*v.x*aspect*.63+up*v.y*.63);float y=max(ray.y,0.);vec3 col=mix(vec3(.67,.79,.84),vec3(.20,.47,.69),pow(y,.46));if(ray.y>.02){vec2 p=ray.xz/(ray.y+.23)*2.5+vec2(time*.013,0);float clouds=n(p)*.58+n(p*2.1)*.27+n(p*5.)*.15;float cl=smoothstep(.57,.76,clouds)*smoothstep(.01,.17,ray.y);col=mix(col,vec3(.92,.94,.94),cl*.77);}c=vec4(col,1.);}
`;
let pr,sky,depthPr;
try{pr=program(vs,fs);sky=program(skyVS,skyFS);depthPr=program(depthVS,depthFS)}catch(e){fail(e.message);return}
const U={};for(const k of ["uVP","uModel","uEye","uTex","uTime","uFog","uInstanced","uShadowVP","uShadow","uShadowSize","uHasShadow","uHeight"])U[k]=gl.getUniformLocation(pr,k);
const DU={};for(const k of ['uVP','uModel','uInstanced'])DU[k]=gl.getUniformLocation(depthPr,k);
const SU={};for(const k of ["right","up","forward","aspect","time"])SU[k]=gl.getUniformLocation(sky,k);
const dummyVAO=gl.createVertexArray();
const buf=(target,data,usage=gl.STATIC_DRAW)=>{let b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,usage);return b};
function mesh(data,idx){
 let vao=gl.createVertexArray();gl.bindVertexArray(vao);let b=buf(gl.ARRAY_BUFFER,data);
 for(let [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,1,32]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,offset)}
 let index=idx?buf(gl.ELEMENT_ARRAY_BUFFER,idx):null;gl.bindVertexArray(null);return{vao,b,index,count:idx?idx.length:data.length/9}
}
// Spatial batches: avoid drawing the entire 4 km² at street level.
function batches(data){
 const step=250,groups=new Map();
 function key(i){let x=(data[i]+data[i+9]+data[i+18])/3,z=(data[i+2]+data[i+11]+data[i+20])/3;return Math.floor(x/step)+','+Math.floor(z/step)}
 for(let i=0;i+26<data.length;i+=27){let k=key(i);let g=groups.get(k);if(g)g.n+=27;else groups.set(k,{n:27,offset:0})}
 for(let g of groups.values())g.data=new Float32Array(g.n);
 for(let i=0;i+26<data.length;i+=27){let g=groups.get(key(i));g.data.set(data.subarray(i,i+27),g.offset);g.offset+=27;}
 return [...groups].map(([k,g])=>{let [x,z]=k.split(',').map(Number);return {x:(x+.5)*step,z:(z+.5)*step,mesh:mesh(g.data)}});
}
function nearBatches(list,r){return list.filter(g=>Math.hypot(g.x-bike.x,g.z-bike.z)<r+180)}
function free(m){if(!m)return;gl.deleteBuffer(m.b);if(m.index)gl.deleteBuffer(m.index);gl.deleteVertexArray(m.vao)}
function draw(m,mat=ID,texture=null,instances=0){gl.bindVertexArray(m.vao);gl.uniformMatrix4fv(U.uModel,false,mat);gl.uniform1i(U.uInstanced,instances?1:0);gl.bindTexture(gl.TEXTURE_2D,texture||white);
 if(instances)gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,instances);else if(m.index)gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);else gl.drawArrays(gl.TRIANGLES,0,m.count)}
const white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
const anis=gl.getExtension("EXT_texture_filter_anisotropic");
function loadImage(url){return new Promise((ok,bad)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=()=>bad(Error("Image manquante : "+url));i.src=url})}
function makeTexture(img,reduce=false){let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 if(reduce){let c=document.createElement("canvas");c.width=c.height=1024;c.getContext("2d").drawImage(img,0,0,1024,1024);img=c}
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(anis)gl.texParameterf(gl.TEXTURE_2D,anis.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(anis.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));gl.generateMipmap(gl.TEXTURE_2D);return tex}
function pushTri(a,p,q,r,c,k){for(let v of [p,q,r])a.push(...v,...c,0,0,k)}
function pushQuad(a,p,q,r,s,c,k){pushTri(a,p,q,r,c,k);pushTri(a,p,r,s,c,k)}
function ellipsoid(a,c,rx,ry,rz,col,k=7,segs=12,rings=8){function pt(i,j){let t=i/rings*Math.PI,p=j/segs*Math.PI*2;return[c[0]+Math.sin(t)*Math.cos(p)*rx,c[1]+Math.cos(t)*ry,c[2]+Math.sin(t)*Math.sin(p)*rz]}
 for(let i=0;i<rings;i++)for(let j=0;j<segs;j++)pushQuad(a,pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),col,k)}
function tube(a,p,q,r1,r2,col,k=7,n=10){let dir=norm(sub(q,p));let u=norm(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])),v=cross(dir,u);let at=(c,r,i)=>c.map((x,j)=>x+r*(u[j]*Math.cos(i/n*2*Math.PI)+v[j]*Math.sin(i/n*2*Math.PI)));
 for(let i=0;i<n;i++){let p0=at(p,r1,i),p1=at(p,r1,i+1),q0=at(q,r2,i),q1=at(q,r2,i+1);pushQuad(a,p0,p1,q1,q0,col,k);pushTri(a,p,p1,p0,col,k);pushTri(a,q,q0,q1,col,k)}}
function torus(a,c,R,r,col){function pt(i,j){let t=i/28*2*Math.PI,s=j/10*2*Math.PI;return[c[0]+r*Math.sin(s),c[1]+(R+r*Math.cos(s))*Math.cos(t),c[2]+(R+r*Math.cos(s))*Math.sin(t)]}
 for(let i=0;i<28;i++)for(let j=0;j<10;j++)pushQuad(a,pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),col,7)}
function box(a,c,dx,dy,dz,col,k=7){let p=[];for(let i=0;i<8;i++)p.push([c[0]+(i&1?dx:-dx),c[1]+(i&2?dy:-dy),c[2]+(i&4?dz:-dz)]);for(let face of [[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[2,3,7,6],[0,4,5,1]])pushQuad(a,...face.map(i=>p[i]),col,k)}
function buildBike(){let a=[];let black=[.035,.04,.045],metal=[.36,.40,.41],red=[.78,.13,.09],dark=[.09,.12,.13],tire=[.035,.038,.042],rim=[.55,.59,.60];
 for(let z of [-.79,.79]){
   torus(a,[0,.36,z],.285,.074,tire);torus(a,[0,.36,z],.245,.024,rim);
   tube(a,[-.10,.36,z],[.10,.36,z],.095,.095,metal);
   for(let j=0;j<8;j++){let t=j/8*2*Math.PI;tube(a,[0,.36,z],[.015,.36+Math.cos(t)*.24,z+Math.sin(t)*.24],.012,.013,metal,7,5)}
 }
 for(let x of [-.135,.135]){tube(a,[x,.36,-.79],[x,.99,-.48],.035,.044,metal);tube(a,[x,.36,.79],[x,.60,.13],.038,.052,metal);tube(a,[x,.55,.12],[x,.97,-.24],.036,.036,dark)}
 ellipsoid(a,[0,.60,.04],.22,.21,.33,metal);box(a,[0,.59,.12],.19,.12,.24,dark);
 ellipsoid(a,[0,.89,-.21],.255,.165,.34,red);ellipsoid(a,[0,.88,.12],.18,.08,.23,black);
 ellipsoid(a,[0,.87,.49],.19,.075,.34,dark);ellipsoid(a,[0,.79,.70],.17,.085,.20,red);
 ellipsoid(a,[0,.84,-.72],.18,.14,.12,[.15,.18,.19]);ellipsoid(a,[0,.84,-.82],.135,.075,.04,[.82,.85,.82]);
 tube(a,[-.32,1.10,-.41],[.32,1.10,-.41],.022,.022,metal);tube(a,[.17,.56,.05],[.20,.60,.73],.045,.055,[.20,.24,.25]);
 // front mudguard and rear light
 ellipsoid(a,[0,.72,-.78],.15,.045,.30,red);box(a,[0,.84,.85],.115,.034,.022,[.85,.055,.03]);
 // rider in a textile jacket and full-face helmet
 let jacket=[.15,.18,.20],pants=[.10,.12,.14],boot=[.045,.05,.052],helmet=[.88,.89,.82];
 ellipsoid(a,[0,1.22,.08],.20,.29,.15,jacket);ellipsoid(a,[0,1.46,-.05],.17,.16,.15,jacket);
 ellipsoid(a,[0,1.64,-.11],.125,.145,.145,helmet);ellipsoid(a,[0,1.65,-.22],.119,.061,.045,[.045,.08,.10]);
 for(let s of [-1,1]){tube(a,[s*.14,1.38,.05],[s*.27,1.19,-.18],.075,.064,jacket);tube(a,[s*.27,1.19,-.18],[s*.30,1.10,-.41],.058,.050,jacket);ellipsoid(a,[s*.30,1.1,-.41],.06,.045,.06,boot);tube(a,[s*.13,1.03,.22],[s*.25,.74,-.08],.095,.075,pants);tube(a,[s*.25,.74,-.08],[s*.24,.50,.23],.065,.055,pants);ellipsoid(a,[s*.24,.49,.18],.06,.06,.15,boot)}
 return mesh(new Float32Array(a));
}
function buildTree(detail=true){
 let a=[];tube(a,[0,0,0],[.012,.62,0],.025,.009,[.32,.25,.16],5,detail?8:5);
 if(detail){
 for(let i=0;i<5;i++){let t=i*2.4,xx=Math.cos(t)*.12,zz=Math.sin(t)*.12;
 tube(a,[0,.36,0],[xx,.70,zz],.013,.005,[.29,.24,.15],5,5);
 ellipsoid(a,[xx,.70+Math.sin(i*1.7)*.07,zz],.16,.19,.16,[.17+i*.016,.33+i*.016,.13+i*.009],5,8,5);}
 ellipsoid(a,[0,.87,0],.16,.15,.17,[.24,.42,.18],5,8,5);
 }else{ellipsoid(a,[0,.70,0],.23,.29,.24,[.19,.36,.14],5,6,3);ellipsoid(a,[.08,.83,.03],.15,.17,.16,[.24,.42,.16],5,6,3);}
 return mesh(new Float32Array(a));
}
function buildPalm(){
 let a=[];for(let i=0;i<6;i++)tube(a,[i*.008,i*.13,0],[(i+1)*.008,(i+1)*.13,0],.024-i*.002,.024-(i+1)*.002,[.43,.37,.25],5,7);
 for(let i=0;i<9;i++){
 let ang=i*6.283/9,dx=Math.cos(ang),dz=Math.sin(ang),wx=-dz,wz=dx;
 let start=[.048,.78,0];for(let j=0;j<7;j++){
 let t0=j/7,t1=(j+1)/7;
 let point=t=>[start[0]+dx*t*.43,.78+.24*Math.sin(t*Math.PI)-.10*t, dz*t*.43];
 let p=point(t0),q=point(t1),w=.034*Math.sin(t1*Math.PI)+.01;
 let col=[.18+i%3*.025,.37+i%3*.025,.12];
 pushQuad(a,[p[0]+wx*w,p[1],p[2]+wz*w],[p[0]-wx*w,p[1],p[2]-wz*w],[q[0]-wx*w,q[1],q[2]-wz*w],[q[0]+wx*w,q[1],q[2]+wz*w],col,5);
 for(let sign of [-1,1]){let tip=[q[0]+wx*sign*w*2.7+dx*.045,q[1]-.035,q[2]+wz*sign*w*2.7+dz*.045];pushTri(a,p,q,tip,col,5)}
 }}
 return mesh(new Float32Array(a));
}
function buildFern(){let a=[];for(let i=0;i<9;i++){let t=i*6.283/9,dx=Math.cos(t),dz=Math.sin(t),wx=-dz,wz=dx;
 for(let j=0;j<6;j++){let v=j/6,u=(j+1)/6,p=[dx*v*.48,Math.sin(v*Math.PI*.85)*.45,dz*v*.48],q=[dx*u*.48,Math.sin(u*Math.PI*.85)*.45,dz*u*.48];let w=.13*Math.sin(u*Math.PI);let c=[.16,.35+i%2*.055,.09];pushTri(a,p,q,[q[0]+wx*w,q[1]-.03,q[2]+wz*w],c,5);pushTri(a,p,q,[q[0]-wx*w,q[1]-.03,q[2]-wz*w],c,5)}
 }return mesh(new Float32Array(a))}
const bikeMesh=buildBike();
function instanceGroup(m){let b=gl.createBuffer();gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,4,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,20,0);gl.vertexAttribDivisor(4,1);gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,1,gl.FLOAT,false,20,16);gl.vertexAttribDivisor(5,1);gl.bindVertexArray(null);return {mesh:m,buffer:b,count:0,arr:[]}}
const groups=[instanceGroup(buildTree(true)),instanceGroup(buildTree(false)),instanceGroup(buildPalm()),instanceGroup(buildFern())];
let seaVertices=[];pushQuad(seaVertices,[-20000,.015,-20000],[110000,.015,-20000],[110000,.015,100000],[-20000,.015,100000],[.13,.37,.45],6);const sea=mesh(new Float32Array(seaVertices));
const shadowSize=1024,shadowTex=gl.createTexture(),shadowFbo=gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,shadowSize,shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowTex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
const shadowOK=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
let shadowVP=ID,shadowAge=-1000;
function ortho(r,b,n,f){return new Float32Array([1/r,0,0,0,0,1/b,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1])}
function shadowDraw(m,mat=ID,instances=0){gl.bindVertexArray(m.vao);gl.uniformMatrix4fv(DU.uModel,false,mat);gl.uniform1i(DU.uInstanced,instances?1:0);if(instances)gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,instances);else if(m.index)gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);else gl.drawArrays(gl.TRIANGLES,0,m.count)}
function renderShadow(now,bm){if(!shadowOK||now-shadowAge<(high?95:220))return;shadowAge=now;let center=[Math.round(bike.x/5)*5,bike.y,Math.round(bike.z/5)*5];let eye=[center[0]-96,center[1]+176,center[2]-72];shadowVP=mul(ortho(high?95:70,high?95:70,10,430),lookAt(eye,center));
 gl.bindFramebuffer(gl.FRAMEBUFFER,shadowFbo);gl.viewport(0,0,shadowSize,shadowSize);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(depthPr);gl.uniformMatrix4fv(DU.uVP,false,shadowVP);for(let tile of state.loaded.values())for(let g of nearBatches(tile.buildings,140))shadowDraw(g.mesh);for(let g of nearBatches(state.bridges||[],180))shadowDraw(g.mesh);for(let [i,g] of groups.entries())if(i!==1&&g.count)shadowDraw(g.mesh,ID,g.count);shadowDraw(bikeMesh,bm);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height)}
function heightTexture(data){let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,901,801,0,gl.RED,gl.FLOAT,data);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
const names={"lamentin":"Lamentin","traversee":"La Traversée","petit-canal":"Petit-Canal"};
const WORLD_W=90000,WORLD_Z=80000,S=1000;
let state=null,loading=false,loadId=0,mode=0,high=!matchMedia("(pointer:coarse)").matches;let controls={left:false,right:false,throttle:false,brake:false};let bike={x:0,z:0,y:0,yaw:0,v:0,steer:0,distance:0,lean:0};let cameraEye=null,lastTime=0,notice="",noticeUntil=0,treeUpdate=0,treeVisible=0,treeX=0,treeZ=0,frameCount=0,streamTick=-1000,home=null;
const tileKey=(x,z)=>Math.floor(x/S)+"_"+Math.floor(z/S);
function sample(grid,n,x,z,step){
 x=clamp(x,0,(n-1)*step-.001);let rows=grid.length/n;
 z=clamp(z,0,(rows-1)*step-.001);let ix=Math.floor(x/step),iz=Math.floor(z/step),u=x/step-ix,v=z/step-iz,i=iz*n+ix,a=grid[i],b=grid[i+1],c=grid[i+n],d=grid[i+n+1];return u>=v?a+(b-a)*u+(d-b)*v:a+(c-a)*v+(d-c)*u;
}
function height(x,z){
 if(!state)return 0;let tile=state.loaded.get(tileKey(x,z));
 if(tile)return sample(tile.h,201,x-tile.meta.x,z-tile.meta.z,5);
 if(x<0||x>=WORLD_W||z<0||z>=WORLD_Z)return -3.5;
 return sample(state.overview,901,x,z,100);
}
function terrainTile(tx,tz,grid,coarse=false){
 let steps=coarse?10:200,step=1000/steps,d=[],iarr=[];
 for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){let x=tx+i*step,z=tz+j*step;
 let alt=coarse?grid[(z/100)*901+x/100]:grid[j*201+i];
 d.push(x,alt-(coarse?.12:0),z,1,1,1,coarse?x/WORLD_W:i/steps,coarse?z/WORLD_Z:j/steps,0);}
 const n=steps+1;for(let j=0;j<steps;j++)for(let i=0;i<steps;i++){let a=j*n+i,b=a+1,c=a+n,d=a+n+1;iarr.push(a,b,d,a,d,c)}return mesh(new Float32Array(d),new Uint32Array(iarr))
}
function mapByte(x,z){
 if(!state||x<0||x>=WORLD_W||z<0||z>=WORLD_Z)return 9;
 let tile=state.loaded.get(tileKey(x,z));if(!tile)return 9;
 return tile.occ[Math.floor(z-tile.meta.z)*1000+Math.floor(x-tile.meta.x)]
}
// TRACE bridge overlay v1: independent from the original terrain tiles.
function bridgeIndex(segments){
 let bins=new Map(),cell=100;
 for(let a of segments){
  let [x,z,y,X,Z,Y,w]=a;
  for(let i=Math.floor((Math.min(x,X)-w)/cell);i<=Math.floor((Math.max(x,X)+w)/cell);i++)
   for(let j=Math.floor((Math.min(z,Z)-w)/cell);j<=Math.floor((Math.max(z,Z)+w)/cell);j++){
    let k=i+","+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(a);
   }
 }return bins;
}
function bridgeAt(x,z,ref=bike.y){
 let best=null,score=Infinity;if(!state?.bridgeBins)return null;
 for(let a of state.bridgeBins.get(Math.floor(x/100)+","+Math.floor(z/100))||[]){
  let [ax,az,ay,bx,bz,by,w,id]=a,dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz;
  if(l<.0001)continue;
  let t=((x-ax)*dx+(z-az)*dz)/l;
  if(t<-.08||t>1.08)continue;t=clamp(t,0,1);
  let d=Math.hypot(x-ax-dx*t,z-az-dz*t),y=lerp(ay,by,t);
  if(d>Math.max(.35,w-.25)||Math.abs(y-ref)>1.65)continue;
  let q=Math.abs(y-ref)+d*.08;if(q<score){score=q;best={y,id}}
 }return best;
}
function groundSurface(x,z){let k=mapByte(x,z);return height(x,z)+(k===1||k===2?.20:0)}
function surfaceHeight(x,z,ref=bike.y){return bridgeAt(x,z,ref)?.y??groundSurface(x,z)}
async function loadBridgePatch(){
 let r=await fetch("world/bridge_patch/surface.json",{cache:"no-store"});
 if(!r.ok)throw Error("Correctif ponts absent ou inaccessible : "+r.status);
 let p=await r.json(),raw=await get("world/bridge_patch/mesh.f32?v="+encodeURIComponent(p.revision));
 if(p.format!=="TRACE-BRIDGES-1"||!Array.isArray(p.segments)||raw.byteLength!==p.vertices*36||raw.byteLength%108)throw Error("Correctif ponts incompatible");
 state.bridgeBins=bridgeIndex(p.segments);state.bridges=batches(new Float32Array(raw));
 console.info("TRACE ponts :",p.stats);
}
function reset(){if(!home||!state)return;teleport(home,false)}
async function get(url,kind){let r=await fetch(url);if(!r.ok)throw Error("Fichier inaccessible : "+url);return kind==="json"?r.json():r.arrayBuffer()}
function disposeTile(tile){free(tile.terrain);gl.deleteTexture(tile.tex);for(let g of [...tile.road,...tile.buildings])free(g.mesh)}
function moveGeometry(data,x,z){for(let i=0;i<data.length;i+=9){data[i]+=x;data[i+2]+=z}return data}
function applyBuildingStyle(data,raw){
 let a=new Uint8Array(raw),dv=new DataView(raw);
 if(a.length<8||a[0]!==84||a[1]!==66||a[2]!==83||a[3]!==49)return false;
 let n=dv.getUint32(4,true);
 if(n!==data.length/27||a.length!==8+n*4)return false;
 for(let i=0;i<n;i++){
   let p=8+i*4,k=a[p+3],j=i*27,old=data[j+8];
   if(!((old===4&&k===4)||(old===3&&k>=9&&k<=14)))continue;
   for(let v=0;v<3;v++){let o=j+v*9;data[o+3]=a[p]/255;data[o+4]=a[p+1]/255;data[o+5]=a[p+2]/255;data[o+8]=k;}
 }return true
}
async function loadBuildingStyle(key,data){
 if(!state.buildingStyle?.tiles.has(key))return [];
 const path="world/building_style/tiles/"+key+"/",rev="?v="+encodeURIComponent(state.buildingStyle.revision);
 try{
  let [raw,names]=await Promise.all([get(path+"style.bin"+rev),get(path+"lieux.json"+rev,"json")]);
  if(!applyBuildingStyle(data,raw))throw Error("Styles incompatibles : "+key);
  return Array.isArray(names)?names.filter(a=>Array.isArray(a)&&a.length===4&&Number.isFinite(a[0])&&Number.isFinite(a[1])&&typeof a[2]==="string"):[];
 }catch(e){console.warn("TRACE styles bâtiments : rendu original utilisé",e);return []}
}
async function loadTile(key){
 if(state.loaded.has(key))return state.loaded.get(key);if(state.pending.has(key))return state.pending.get(key);
 const meta=state.index.get(key);if(!meta)return null;
 const job=(async()=>{
   let base="world/tiles/"+key+"/",roadBase=state.roadPatch?.tiles.has(key)?"world/road_patch/tiles/"+key+"/":base;
   let rev=roadBase!==base?"?v="+encodeURIComponent(state.roadPatch.revision):"";
   let [h,r,b,t,o,img]=await Promise.all([get(base+"height.f32"),get(roadBase+"roads.f32"+rev),get(base+"buildings.f32"),get(base+"trees.f32"),get(roadBase+"occupancy.bin"+rev),loadImage(base+"ortho.jpg")]);
   let grid=new Float32Array(h),occ=new Uint8Array(o),trees=new Float32Array(t);
   if(grid.length!==201*201||occ.length!==1000*1000||r.byteLength%36||b.byteLength%36||trees.length%5)throw Error("Secteur incomplet : "+key);
   for(let i=0;i<trees.length;i+=5){trees[i]+=meta.x;trees[i+2]+=meta.z}
   let buildingData=new Float32Array(b),places=await loadBuildingStyle(key,buildingData);
   gl.activeTexture(gl.TEXTURE0);
   let tile={meta,h:grid,occ,trees,image:img,tex:makeTexture(img,!high&&img.width>1024),terrain:terrainTile(meta.x,meta.z,grid),road:batches(moveGeometry(new Float32Array(r),meta.x,meta.z)),buildings:batches(moveGeometry(buildingData,meta.x,meta.z)),places};
   state.loaded.set(key,tile);treeUpdate=0;shadowAge=-1000;return tile;
 })();
 state.pending.set(key,job);
 try{return await job}catch(e){state.errors.set(key,performance.now());console.error(e);return null}finally{state.pending.delete(key)}
}
function scheduleStreaming(now){
 if(!state||now-streamTick<180)return;streamTick=now;let ix=Math.floor(bike.x/S),iz=Math.floor(bike.z/S);
 let desired=[];
 for(let j=iz-1;j<=iz+1;j++)for(let i=ix-1;i<=ix+1;i++){let id=i+"_"+j;if(state.index.has(id))desired.push({id,d:Math.hypot((i+.5)*S-bike.x,(j+.5)*S-bike.z)})}
 desired.sort((a,b)=>a.d-b.d);let keep=new Set(desired.map(d=>d.id));
 for(let [key,t] of state.loaded)if(!keep.has(key)){disposeTile(t);state.loaded.delete(key);treeUpdate=0}
 for(let d of desired){if(state.pending.size>=2)break;if(!state.loaded.has(d.id)&&!state.pending.has(d.id)&&now-(state.errors.get(d.id)||-20000)>5000)loadTile(d.id)}
 let current=tileKey(bike.x,bike.z),label=$("locationName"),nearest=null,best=55;
 for(let tile of state.loaded.values())for(let p of tile.places||[]){
  let d=Math.hypot(p[0]-bike.x,p[1]-bike.z);if(d<best){best=d;nearest=p}
 }
 label.textContent=nearest?nearest[2].slice(0,40):"Secteur "+current.replace("_"," / ");
 label.title=nearest?nearest[3]+" à proximité : "+nearest[2]:"";
}
function coarseTerrain(){
 let ix=Math.floor(bike.x/1000),iz=Math.floor(bike.z/1000),radius=high?6:4,keep=new Set();
 for(let j=Math.max(0,iz-radius);j<=Math.min(79,iz+radius);j++)for(let i=Math.max(0,ix-radius);i<=Math.min(89,ix+radius);i++){
  let key=i+"_"+j;if(!state.coverage.has(key)||state.loaded.has(key))continue;
  keep.add(key);if(!state.coarse.has(key))state.coarse.set(key,terrainTile(i*1000,j*1000,state.overview,true));
 }
 for(let [key,m] of state.coarse)if(!keep.has(key)){free(m);state.coarse.delete(key)}
 for(let m of state.coarse.values())draw(m,ID,state.overviewTex)
}
function nearestSpawn(x,z){
 let best=null,dist=Infinity;if(!state)return null;
 for(let t of state.index.values())if(t.spawn){let d=Math.hypot(t.spawn[0]-x,t.spawn[1]-z);if(d<dist){dist=d;best=t.spawn}}
 return best;
}
async function teleport(spawn,changeHome=true){
 if(!state||!spawn)return;const token=++loadId;loading=true;for(let k in controls)controls[k]=false;status.classList.remove("hidden");status.innerHTML='<div class="loader"></div><strong>Chargement du secteur</strong><span>Relief 5 m et réseau IGN</span>';
 let [x,z,yaw]=spawn,key=tileKey(x,z);let tile=await loadTile(key);
 if(token!==loadId)return;
 if(!tile){loading=false;fail("Secteur non disponible. Vérifie la génération des données.");return}
 if(changeHome)home=spawn.slice();bike={x,z,y:surfaceHeight(x,z,groundSurface(x,z)),yaw,v:0,steer:0,distance:0,lean:0};cameraEye=null;treeUpdate=0;shadowAge=-1000;streamTick=-1000;loading=false;status.classList.add("hidden");scheduleStreaming(performance.now());
 window.__trace={zone:key,position:()=>({x:bike.x,z:bike.z,y:bike.y,speed:bike.v,distance:bike.distance}),height,loaded:()=>[...state.loaded.keys()],ready:true};
}
async function loadZone(name){
 if(!state)return;let spawn=state.manifest.destinations[name];if(!spawn){notice="Secteur pas encore généré";noticeUntil=performance.now()+2200;return}
 await teleport(spawn)
}
async function initWorld(){
 loading=true;try{
  let [manifest,raw,overviewImage]=await Promise.all([get("world/manifest.json","json"),get("world/overview.f32"),loadImage("world/overview.jpg")]);
  if(manifest.format!=="TRACE-WORLD-1"||raw.byteLength!==901*801*4)throw Error("Format monde incompatible");
  if(!manifest.tiles.length)throw Error("Aucun secteur exporté. Termine au moins une partie de la génération.");
  let overview=new Float32Array(raw);state={manifest,index:new Map(manifest.tiles.map(t=>[t.id,t])),coverage:new Set(manifest.coverage),overview,overviewImage,overviewTex:makeTexture(overviewImage),heightTex:heightTexture(overview),loaded:new Map(),pending:new Map(),errors:new Map(),coarse:new Map()};
  await loadBridgePatch();
  let rp=await fetch("world/road_patch/index.json",{cache:"no-store"});
  if(rp.ok){let p=await rp.json();if(p.format!=="TRACE-ROADS-1"||!Array.isArray(p.tiles))throw Error("Correctif routes incompatible");state.roadPatch={tiles:new Set(p.tiles),revision:p.revision};console.info("TRACE routes corrigées :",p.tiles.length);}
  else if(rp.status!==404)throw Error("Index correctif routes inaccessible");
  try{
   let br=await fetch("world/building_style/index.json",{cache:"no-store"});
   if(br.ok){let p=await br.json();if(p.format!=="TRACE-BUILDING-STYLE-1"||!p.tiles||typeof p.revision!=="string")throw Error("Index styles incompatible");state.buildingStyle={tiles:new Set(Object.keys(p.tiles)),revision:p.revision};console.info("TRACE bâtiments enrichis :",state.buildingStyle.tiles.size);}
  }catch(e){console.warn("TRACE bâtiments : styles indisponibles, rendu original conservé",e)}
  let spawn=manifest.destinations.lamentin||manifest.tiles.find(t=>t.spawn)?.spawn;
  if(!spawn)throw Error("Aucun départ routier dans les secteurs disponibles.");
  $("worldCount").textContent=manifest.tiles.length+" / "+manifest.coverage.length+" secteurs";
  await teleport(spawn);
 }catch(e){loading=false;fail(e.message);console.error(e)}
}
function openWorldMap(){
 if(!state)return;let panel=$("worldMapPanel"),c=$("worldMapCanvas"),ctx=c.getContext("2d");ctx.drawImage(state.overviewImage,0,0,c.width,c.height);
 ctx.fillStyle="rgba(169,232,91,.25)";for(let t of state.index.values())ctx.fillRect(t.x/WORLD_W*c.width,t.z/WORLD_Z*c.height,1000/WORLD_W*c.width,1000/WORLD_Z*c.height);
 ctx.fillStyle="#b9ff54";ctx.beginPath();ctx.arc(bike.x/WORLD_W*c.width,bike.z/WORLD_Z*c.height,5,0,Math.PI*2);ctx.fill();
 panel.hidden=false;for(let k in controls)controls[k]=false;bike.v=0
}
$("openMap").onclick=openWorldMap;$("closeMap").onclick=()=>$("worldMapPanel").hidden=true;
$("worldMapCanvas").addEventListener("pointerdown",e=>{if(!state)return;let r=e.currentTarget.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*WORLD_W,z=(e.clientY-r.top)/r.height*WORLD_Z;let spawn=nearestSpawn(x,z);if(spawn){$("worldMapPanel").hidden=true;teleport(spawn)}});
const keys={ArrowUp:"throttle",w:"throttle",z:"throttle",ArrowDown:"brake",s:"brake",ArrowLeft:"left",a:"left",q:"left",ArrowRight:"right",d:"right"};
window.addEventListener("keydown",e=>{if(e.target.tagName==="SELECT")return;let k=keys[e.key]||keys[e.key.toLowerCase()];if(k){e.preventDefault();controls[k]=true;}if(!e.repeat&&e.key.toLowerCase()==="c")cycle();if(!e.repeat&&e.key.toLowerCase()==="r")reset()});
window.addEventListener("keyup",e=>{let k=keys[e.key]||keys[e.key.toLowerCase()];if(k){e.preventDefault();controls[k]=false}});
window.addEventListener("blur",()=>{for(let k in controls)controls[k]=false;document.querySelectorAll(".pressed").forEach(e=>e.classList.remove("pressed"))});
for(let el of document.querySelectorAll("[data-control]")){let key=el.dataset.control;el.addEventListener("pointerdown",e=>{e.preventDefault();el.setPointerCapture(e.pointerId);controls[key]=true;el.classList.add("pressed")});for(let event of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(event,e=>{controls[key]=false;el.classList.remove("pressed")})}
$("zone").addEventListener("change",e=>{e.target.blur();loadZone(e.target.value)});
$("reset").onclick=reset;function cycle(){mode=(mode+1)%3;cameraEye=null;$("camera").innerHTML="Caméra <b>"+["3e","1re","Vue"][mode]+"</b>"}
$("camera").onclick=cycle;$("quality").textContent=high?"HD":"ECO";$("quality").onclick=()=>{high=!high;$("quality").textContent=high?"HD":"ECO";treeUpdate=0;shadowAge=-1000;};
function crash(msg){bike.v*= -.13;notice=msg;noticeUntil=performance.now()+1200}
function simulate(dt){
 let currentBridge=bridgeAt(bike.x,bike.z),surf=currentBridge?2:mapByte(bike.x,bike.z),road=surf===2;let max=road?35:surf===1?22:14;let b=bike;
 if(controls.throttle){b.v+=dt*(road?7.2:4.7)*(1-Math.max(0,b.v)/(max*1.18));}
 else if(controls.brake){b.v-=dt*(b.v>.5?15:3.3);}
 else {b.v*=Math.exp(-dt*(road?.52:.76));if(Math.abs(b.v)<.07)b.v=0}
 b.v=clamp(b.v,-5,max);let target=(controls.right?1:0)-(controls.left?1:0);b.steer=lerp(b.steer,target,1-Math.exp(-dt*9));b.yaw+=b.steer*b.v*dt/(4.8+Math.abs(b.v)*.7);
 b.lean=lerp(b.lean,-b.steer*clamp(Math.abs(b.v)/23,0,.49),1-Math.exp(-dt*9));
 let nx=b.x+Math.sin(b.yaw)*b.v*dt,nz=b.z-Math.cos(b.yaw)*b.v*dt;
 let points=[[nx,nz],[nx+.55,nz],[nx-.55,nz],[nx,nz+.55],[nx,nz-.55]];
 if(nx<2||nx>WORLD_W-2||nz<2||nz>WORLD_Z-2){crash("Limite de la carte");return}
 let nextBridge=bridgeAt(nx,nz,b.y);
 if(currentBridge&&!nextBridge&&Math.abs(currentBridge.y-groundSurface(nx,nz))>1.05){crash("Bord du pont");return}
 if(!nextBridge&&!state.loaded.has(tileKey(nx,nz))){bike.v=0;notice=state.index.has(tileKey(nx,nz))?"Chargement secteur…" :"Littoral / secteur non généré";noticeUntil=performance.now()+1000;scheduleStreaming(performance.now());return}
 if(!nextBridge&&points.some(p=>mapByte(...p)===3)){crash("Obstacle");return}
 let ny=nextBridge?.y??height(nx,nz);if(!nextBridge&&ny<-.55&&mapByte(nx,nz)===0){crash("Littoral");return}
 if(!nextBridge&&!road&&Math.abs(ny-height(b.x,b.z))>Math.max(.5,Math.abs(b.v)*dt*.95)){crash("Pente trop forte");return}
 b.distance+=Math.hypot(nx-b.x,nz-b.z);b.x=nx;b.z=nz;b.y=lerp(b.y,nextBridge?.y??groundSurface(nx,nz),1-Math.exp(-dt*18));
}
function updateTrees(now){
 if(now-treeUpdate<240&&Math.hypot(bike.x-treeX,bike.z-treeZ)<7)return;
 treeUpdate=now;treeX=bike.x;treeZ=bike.z;let r=high?460:270;for(let g of groups)g.arr=[];
 for(let tile of state.loaded.values()){let t=tile.trees;for(let i=0;i<t.length;i+=5){
   let x=t[i],z=t[i+2],dx=x-bike.x,dz=z-bike.z,d2=dx*dx+dz*dz,rand=t[i+4];
   if(d2>=r*r)continue;
   let near=d2<(high?115*115:65*65);
   let palm=near&&!tile.meta.mountain&&rand>.77;
   let g=palm?groups[2]:near?groups[0]:groups[1];g.arr.push(x,t[i+1],z,t[i+3],rand);
   if(d2<(high?70*70:42*42)){
     let off=1.6+rand*1.8,px=x+Math.sin(rand*44)*off,pz=z+Math.cos(rand*44)*off;
     if(mapByte(px,pz)===0&&height(px,pz)>.25)groups[3].arr.push(px,height(px,pz),pz,1.0+rand*.9,rand);
   }
 }}
 for(let g of groups){g.count=g.arr.length/5;gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.arr),gl.DYNAMIC_DRAW)}
}
function resize(){let dpr=Math.min(window.devicePixelRatio||1,high?1.6:1.15),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h)}
function hud(now){let b=bike;let sp=Math.round(Math.abs(b.v)*3.6);$("speed").textContent=sp;$("gear").textContent=b.v<-.2?"R":sp<1?"N":String(clamp(1+Math.floor(sp/22),1,6));$("speedbar").style.width=Math.min(100,sp/126*100)+"%";$("elevation").textContent=Math.round(b.y)+" m";$("distance").textContent=(b.distance/1000).toFixed(2).replace(".",",")+" km";$("surface").textContent=bridgeAt(b.x,b.z)?"Pont":mapByte(b.x,b.z)===2?"Asphalte":mapByte(b.x,b.z)===1?"Chemin":"Hors route";$("rideStatus").textContent=now<noticeUntil?notice:sp>0?"En route":"À l’arrêt";
 let c=$("map"),ctx=c.getContext("2d"),scale=c.width/2000;
 ctx.fillStyle="#2a6274";ctx.fillRect(0,0,c.width,c.height);
 let sx=b.x-1000,sz=b.z-1000;
 for(let t of state.loaded.values())ctx.drawImage(t.image,(t.meta.x-sx)*scale,(t.meta.z-sz)*scale,1000*scale,1000*scale);
 ctx.save();ctx.translate(c.width/2,c.height/2);ctx.rotate(b.yaw);ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6,7);ctx.lineTo(0,4);ctx.lineTo(-6,7);ctx.closePath();ctx.fillStyle="#b9ff54";ctx.strokeStyle="#102525";ctx.lineWidth=2;ctx.stroke();ctx.fill();ctx.restore();}
function frame(now){
 requestAnimationFrame(frame);let dt=Math.min(.045,(now-lastTime)/1000||.016);lastTime=now;resize();
 if(!state||loading)return;
 if(!$('worldMapPanel').hidden)return; scheduleStreaming(now);simulate(dt);let b=bike,s=Math.sin(b.yaw),c=Math.cos(b.yaw);let camTarget,desired;
 if(mode===0){desired=[b.x-s*6.5,b.y+2.55,b.z+c*6.5];desired[1]=Math.max(desired[1],height(desired[0],desired[2])+1.15);camTarget=[b.x+s*6,b.y+1.15,b.z-c*6];}
 else if(mode===1){desired=[b.x+s*.14,b.y+1.64,b.z-c*.14];camTarget=[b.x+s*25,lerp(b.y,surfaceHeight(b.x+s*25,b.z-c*25),.65)+1.65,b.z-c*25];}
 else{desired=[b.x-s*67,b.y+105,b.z+c*67];camTarget=[b.x+s*8,b.y,b.z-c*8];}
 if(!cameraEye)cameraEye=desired.slice();else cameraEye=cameraEye.map((v,i)=>lerp(v,desired[i],1-Math.exp(-dt*(mode===1?25:8))));
 let eye=cameraEye,fwd=norm(sub(camTarget,eye)),right=norm(cross(fwd,[0,1,0])),up=cross(right,fwd),aspect=canvas.width/canvas.height;
 let fh=surfaceHeight(b.x+s*.78,b.z-c*.78),rh=surfaceHeight(b.x-s*.78,b.z+c*.78);let pitch=clamp(Math.atan2(fh-rh,1.56),-.6,.6);let bm=model(b.x,b.y+.02,b.z,b.yaw,b.lean,pitch);
 updateTrees(now);renderShadow(now,bm);
 let vp=mul(perspective(Math.PI*66/180,aspect,.11,6500),lookAt(eye,camTarget));
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.bindVertexArray(dummyVAO);gl.useProgram(sky);gl.uniform3fv(SU.forward,fwd);gl.uniform3fv(SU.right,right);gl.uniform3fv(SU.up,up);gl.uniform1f(SU.aspect,aspect);gl.uniform1f(SU.time,now/1000);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(pr);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);gl.uniform1i(U.uTex,0);gl.uniform1f(U.uTime,now/1000);gl.uniform1f(U.uFog,mode===2?1500:1150);gl.uniformMatrix4fv(U.uShadowVP,false,shadowVP);gl.uniform1i(U.uHasShadow,shadowOK?1:0);gl.uniform1f(U.uShadowSize,shadowSize);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.uniform1i(U.uShadow,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,state.heightTex);gl.uniform1i(U.uHeight,2);gl.activeTexture(gl.TEXTURE0);
 draw(sea);coarseTerrain();for(let t of state.loaded.values()){draw(t.terrain,ID,t.tex);for(let g of nearBatches(t.road,mode===2?1250:high?850:520))draw(g.mesh);for(let g of nearBatches(t.buildings,mode===2?1050:high?650:400))draw(g.mesh);}
 for(let g of nearBatches(state.bridges||[],mode===2?1800:high?1100:680))draw(g.mesh);
 for(let g of groups)if(g.count)draw(g.mesh,ID,null,g.count);
 if(mode!==1)draw(bikeMesh,bm);
 if(frameCount++%4===0)hud(now);
}
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();fail("Le contexte graphique a été perdu. Recharge la page ou essaie le mode ECO.")});
gl.clearColor(.67,.78,.82,1);gl.clear(gl.COLOR_BUFFER_BIT);initWorld();requestAnimationFrame(frame);
})();
