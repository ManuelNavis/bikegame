
'use strict';
const $=id=>document.getElementById(id),canvas=$('scene'),gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!gl){$('error').hidden=false;throw Error('WebGL indisponible')}
const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},v=(x,y,z)=>[x,y,z],add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,n)=>a.map(x=>x*n),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),rgb=(r,g,b)=>[r,g,b],hex=s=>[parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255];
let seed=8023;function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}function rand(a,b){return lerp(a,b,random())}const hash=(x,z)=>{let f=Math.sin(x*127.1+z*311.7)*43758.5453;return f-Math.floor(f)};function noise(x,z){let a=Math.floor(x),b=Math.floor(z),u=smooth(0,1,x-a),w=smooth(0,1,z-b);return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),w)}
function identity(){return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}function matmul(a,b){let o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}function trans(x,y,z){let m=identity();m[12]=x;m[13]=y;m[14]=z;return m}function rotX(a){let c=Math.cos(a),s=Math.sin(a);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1]}function rotY(a){let c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]}function rotZ(a){let c=Math.cos(a),s=Math.sin(a);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1]}function persp(fov,aspect,n,f){let q=1/Math.tan(fov/2);return [q/aspect,0,0,0,0,q,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]}function view(eye,target){let z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function makeProgram(vs,fs){function shader(t,src){let s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}let p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
const program=makeProgram(`attribute vec3 aPos,aNormal,aColor;attribute float aMat;uniform mat4 uModel,uVP;uniform vec3 uEye;varying vec3 c,n,p;varying float m,d;void main(){vec4 w=uModel*vec4(aPos,1.);p=w.xyz;n=mat3(uModel)*aNormal;c=aColor;m=aMat;d=length(w.xyz-uEye);gl_Position=uVP*w;}`,`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 c,n,p;varying float m,d;uniform vec3 uFog,uEye;uniform float uTime,uStudio;uniform vec3 uSun;uniform vec2 uWeather;uniform vec4 uPaint;uniform vec3 uHeadOrigin,uHeadDir;uniform float uHead;uniform sampler2D uGrassTex,uAsphaltTex,uDirtTex,uMaterialTex,uDetailTex;uniform float uDetailRange;vec2 atlasUV(vec2 uv,vec2 cell,vec2 grid){return (cell+(vec2(2.5)+fract(uv)*251.)/256.)/grid;}vec3 surfaceTex(vec2 uv,float idx){return texture2D(uMaterialTex,atlasUV(uv,vec2(mod(idx,4.),floor(idx/4.)),vec2(4.,2.))).rgb;}vec3 detailTex(vec2 uv,float idx){return texture2D(uDetailTex,atlasUV(uv,vec2(mod(idx,2.),floor(idx/2.)),vec2(2.))).rgb;}float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 normal=normalize(n);vec3 sun=normalize(mix(uSun,vec3(-.6,.85,.4),uStudio));float diffuse=.43+.57*max(dot(normal,sun),0.);float grain=hash(floor(p.xz*17.)+floor(p.y*11.))-.5;vec3 col=c*diffuse;
 if(m>21.5&&m<27.5){
  vec2 q=p.xz;float lit=.49+.51*max(dot(normalize(vec3(normal.x,abs(normal.y),normal.z)),sun),0.);
  float nearDetail=1.-smoothstep(uDetailRange*.45,uDetailRange,d);
  float weathering=texture2D(uDirtTex,q/41.).r;
  if(m<22.5){ // Ground: blades, varied meadows and the separate coastal sand.
   float beach=smoothstep(.04,.19,c.r-c.g);vec3 grass=texture2D(uGrassTex,q/3.15).rgb,grassB=texture2D(uGrassTex,vec2(q.x*.62+q.y*.78,q.y*.62-q.x*.78)/8.5).rgb;
   vec3 g=grass*.78+grassB*.22;vec3 tint=clamp(c/vec3(.30,.43,.22),vec3(.78),vec3(1.46));
   vec3 sand=surfaceTex(q/2.65,4.);float breakup=.93+.15*weathering;
   if(nearDetail>.001&&beach<.8){vec2 bump=detailTex(q/3.15,0.).rg-.5;normal=normalize(normal+vec3(bump.x,0.,bump.y)*nearDetail*.90*(1.-beach));lit=.48+.52*max(dot(normal,sun),0.);}
   col=mix(g*tint*breakup,sand*mix(vec3(.94),c/vec3(.70,.63,.40),.28),beach)*lit;
  }else if(m<23.5){ // Asphalt: mineral chips, diffuse patching and actual packed surface normal.
   vec3 fine=texture2D(uAsphaltTex,q/3.2).rgb,coarse=texture2D(uAsphaltTex,vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)/12.).rgb;
   float wear=texture2D(uAsphaltTex,q/28.).r;
   if(nearDetail>.001){vec2 bump=detailTex(q/3.2,1.).rg-.5;normal=normalize(normal+vec3(bump.x,0.,bump.y)*nearDetail*mix(.95,.42,uWeather.y));lit=.49+.51*max(dot(normal,sun),0.);}
   col=(fine*.82+coarse*.18)*lit*clamp(c/vec3(.33,.36,.36),vec3(.68),vec3(1.32))*(.79+.41*wear+.12*weathering);
   // Sparse worn hairline cracks, continuous in world coordinates, faded before aliasing.
   if(nearDetail>.01){vec2 patch=q/2.7;float wav=sin(patch.y*4.3+sin(patch.x*7.7)*.14)*.07;vec2 cell=floor(patch);float k=hash(cell);float lineDistance=abs(fract(patch.x+wav)-(.12+.68*hash(cell+vec2(4.,17.))));float crack=(1.-smoothstep(.007,.017,lineDistance))*smoothstep(.81,.98,k)*smoothstep(.08,.20,fract(patch.y))*(1.-smoothstep(.72,.93,fract(patch.y)));col*=1.-crack*.27*nearDetail;}
  }else if(m<24.5){ // Compacted volcanic earth with scattered fine stones and roughness.
   vec3 fine=texture2D(uDirtTex,q/3.5).rgb,coarse=texture2D(uDirtTex,vec2(q.x*.6-q.y*.8,q.x*.8+q.y*.6)/13.).rgb;
   if(nearDetail>.001){vec2 bump=detailTex(q/3.5,2.).rg-.5;normal=normalize(normal+vec3(bump.x,0.,bump.y)*nearDetail*.95);lit=.49+.51*max(dot(normal,sun),0.);}
   col=(fine*.80+coarse*.20)*lit*clamp(c/vec3(.55,.40,.25),vec3(.72),vec3(1.35))*(.94+.14*weathering);
   col*=1.-uWeather.y*.24;
  }else if(m<25.5){vec3 a=surfaceTex(q/2.1,7.);if(nearDetail>.001){vec2 bump=detailTex(q/2.1,3.).rg-.5;normal=normalize(normal+vec3(bump.x,0.,bump.y)*nearDetail*.82);lit=.49+.51*max(dot(normal,sun),0.);}col=a*lit*(.92+.13*weathering);} // gravel shoulder
  else {vec3 a=texture2D(uAsphaltTex,q/2.).rgb;col=c*lit*(.77+.60*a.r);} // weathered road paint
 }else if(m>28.5&&m<36.5){
  // Separate architectural and natural materials, projected from world coordinates.
  float id=floor(m+.5)-29.;vec3 an=abs(normal);vec2 uv=an.y>.63?p.xz:(an.x>an.z?p.zy:p.xy);
  float scale=2.1;vec3 baseline=vec3(.72);
  if(id<.5){scale=2.5;baseline=vec3(.75,.745,.72);} // plaster
  else if(id<1.5){uv=p.xz;scale=2.4;baseline=vec3(.60,.60,.59);} // corrugated roof
  else if(id<2.5){scale=.95;baseline=vec3(.53,.51,.47);} // bark
  else if(id<3.5){scale=.72;baseline=vec3(.58,.57,.54);} // volcanic rock
  else if(id<4.5){scale=2.8;baseline=vec3(.75,.71,.61);}
  else if(id<5.5){scale=.75;baseline=vec3(.60,.68,.54);}
  else if(id<6.5){scale=1.5;baseline=vec3(.60,.57,.49);} // palm rings
  else {scale=2.1;baseline=vec3(.55,.51,.43);}
  vec3 material=surfaceTex(uv/scale,id);float detailFade=1.-smoothstep(70.,170.,d);
  col=c*diffuse*mix(vec3(1.),clamp(material/baseline,vec3(.53),vec3(1.42)),detailFade);
  if(id>.5&&id<1.5){float v=sin(p.z/2.4*75.398);vec3 roofN=normalize(normal+vec3(0.,0.,v*.18));col*=.91+.20*max(dot(roofN,sun),0.);col+=vec3(.09)*pow(max(dot(roofN,normalize(sun+normalize(uEye-p))),0.),30.)*(.25+.75*uWeather.y);}
  if(id>1.5&&id<3.5)col*=1.-uWeather.y*.13;
 }else if(m>.5&&m<1.5)col*=1.+grain*.11*(1.-smoothstep(20.,100.,d));else if(m>1.5&&m<2.5)col*=1.+grain*.19*(1.-smoothstep(22.,105.,d));else if(m>2.5&&m<3.5){vec3 halfVector=normalize(sun+normalize(uEye-p));float spec=pow(max(dot(normal,halfVector),0.),27.);float sheen=pow(max(dot(normal,vec3(0.,1.,0.)),0.),4.);col+=vec3(.22,.23,.22)*spec+vec3(.045)*sheen;}else if(m>3.5&&m<8.5)col=c;if(m>6.5&&m<7.5){float rip=.55*sin(p.x*1.8+p.z*.7+uTime*1.2)+.32*sin(p.z*2.7-p.x*.8+uTime*.8);float f=clamp(.45+rip*.32,0.,1.);col=mix(vec3(.045,.31,.39),vec3(.16,.58,.61),f);col+=vec3(.24,.25,.19)*pow(max(0.,rip),7.);}else if(m>8.5&&m<9.5){vec3 leaves=surfaceTex(vec2(p.x+p.z*.73,p.y+p.z*.19)/.85,5.);float fade=1.-smoothstep(35.,90.,d);col=c*diffuse*mix(1.,clamp(dot(leaves,vec3(.2,.65,.15))/.65,.61,1.30),fade);}
 else if(m>9.5&&m<21.5){
 vec3 V=normalize(uEye-p),R=reflect(-V,normal);float nv=max(dot(normal,V),0.),fres=pow(1.-nv,4.);
 vec3 key=normalize(vec3(-.72,.94,.46)),fill=normalize(vec3(.83,.56,-.44));float kd=max(dot(normal,key),0.),fd=max(dot(normal,fill),0.);
 float studioLight=.36+.48*kd+.37*fd+.17*max(normal.y,0.);
 vec3 ambient=mix(vec3(.21,.25,.24),vec3(.69,.78,.85),smoothstep(-.40,.56,R.y));
 vec3 room=mix(vec3(.10,.13,.14),vec3(.65,.72,.76),smoothstep(-.45,.75,R.y));
 float stripA=pow(max(0.,dot(R,normalize(vec3(-.48,.9,.20)))),20.);
 float stripB=pow(max(0.,dot(R,normalize(vec3(.69,.74,-.45)))),15.);
 float window=pow(max(0.,dot(R,normalize(vec3(.17,.61,.77)))),12.);
 ambient=mix(ambient,room+vec3(.62,.67,.67)*stripA+vec3(.36,.43,.45)*stripB+vec3(.22,.24,.25)*window,uStudio);
 float gloss=pow(max(0.,dot(normal,normalize(V+key))),78.);float broad=pow(max(0.,dot(normal,normalize(V+key))),14.);
 float g2=pow(max(0.,dot(normal,normalize(V+fill))),40.);
 float micro=hash(floor(p.xz*430.)+floor(p.y*277.))-.5;
 float atten=1.-smoothstep(3.,16.,d);
 if(m<10.5){ // layered enamel: colored base, clear coat and grazing reflections
 col=c*(mix(.53+.47*max(dot(normal,sun),0.),studioLight,uStudio))*(1.+micro*.095*atten);col+=ambient*(.055+.16*fres)+vec3(.70,.77,.82)*(.31*gloss+.07*g2)+vec3(.032)*broad;
 }else if(m<11.5){ // rubber
 col=c*(.48+.38*kd+.14*fd)*(1.+micro*.24*atten)+ambient*.017*fres;
 }else if(m<12.5){ // brushed alloy
 float brush=sin(p.z*470.+p.y*90.)*.035*atten;
 col=c*(.35+.40*kd+.21*fd+brush)*.72+ambient*(.34+.20*fres)+vec3(.40,.42,.43)*(.26*gloss+.15*broad);
 }else if(m<13.5){ // polished steel / chrome
 col=c*.18+ambient*(.69+.20*fres)+vec3(.58,.65,.68)*(gloss+.45*g2);
 }else if(m<14.5){ // saddle grain
 col=c*(.66+.36*kd+.14*fd)*(1.+micro*.29*atten)+ambient*.045*fres;
 }else if(m<15.5){ // glass and projector reflector
 col=c*.24+ambient*(.54+.35*fres)+vec3(.8,.87,.94)*(.47*gloss+.15*g2)+c*.14;
 }else if(m<16.5){col=c*(.62+.50*kd+.15*fd)*(1.+micro*.17*atten)+ambient*(.016+.04*fres)+.06*gloss;
 }else if(m<17.5){col=mix(c*.58,ambient,.40+fres*.48)+vec3(.45,.55,.62)*gloss;
 }else if(m<18.5){col=c*(.45+.50*kd+.16*fd)+ambient*(.09+.13*fres)+.11*broad;
 }else if(m<19.5){col=c*(.72+.28*kd)+ambient*.11*fres+vec3(.22,.08,.07)*gloss;}else col=c;
 }if(m>9.5&&m<10.5&&uPaint.a>.5){float lum=dot(col,vec3(.30,.59,.11));col=mix(col,uPaint.rgb*(.35+lum*1.25),.80);}
 if(m>22.5&&m<23.5){float puddle=smoothstep(.25,.68,texture2D(uAsphaltTex,p.xz/24.).r);vec3 V=normalize(uEye-p);float fres=pow(1.-clamp(abs(dot(V,normal)),0.,1.),3.);float shine=pow(max(dot(V,reflect(-sun,normal)),0.),16.);vec3 reflected=mix(vec3(.12,.17,.20),uFog,.45);col=mix(col,col*.54+reflected*fres*(.22+.56*puddle)+vec3(.25,.26,.23)*shine*(.3+puddle),uWeather.y*.85);if(uWeather.y>.25&&d<22.){vec2 q=p.xz*4.;vec2 id=floor(q);float h0=hash(id),phase=fract(uTime*1.35+h0);vec2 center=vec2(.35+.30*hash(id+vec2(17.,8.)),.35+.30*hash(id+vec2(5.,29.)));float dist=length(fract(q)-center),radius=.045+phase*.40;float ripple=(1.-smoothstep(.012,.065,abs(dist-radius)))*(1.-phase)*smoothstep(.12,.28,h0);col+=vec3(.08,.10,.12)*ripple*uWeather.y*(.3+.7*puddle)*(1.-smoothstep(8.,22.,d));}}
 float sunLevel=mix(uWeather.x,1.,uStudio);col*=mix(vec3(.62,.75,1.),vec3(1.),sunLevel)*sunLevel*(1.-uWeather.y*.18*(1.-uStudio));
 if(uHead>.5&&uStudio<.5){vec3 ray=p-uHeadOrigin;float len=length(ray);float cone=smoothstep(.81,.985,dot(normalize(ray),uHeadDir));col+=vec3(.64,.59,.42)*cone*(1.-smoothstep(4.,56.,len))*(.85+.2*uWeather.y);}
 if(m>27.5&&m<28.5)col=c*(.85+.35*(1.-uWeather.x));else if(uStudio<.5)col=mix(col,col*vec3(1.09,.99,.87),clamp((1.-uSun.y)*uWeather.x*.43,0.,.45));float fogDistance=d*(.00097+uWeather.y*.0015);float fog=1.-exp(-fogDistance*fogDistance);col=mix(col,uFog,clamp(fog,0.,.99));gl_FragColor=vec4(col,m>5.5&&m<6.5?.24:m>4.5&&m<5.5?.48:m>16.5&&m<17.5?.30:m>19.5&&m<21.5?clamp(21.-m,0.,.54):1.);}`);
const skyProgram=makeProgram(`attribute vec2 a;varying vec2 uv;void main(){uv=a;gl_Position=vec4(a,0.,1.);}`,`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform vec3 uSkyForward,uSkyRight,uSkyUp,uSkyEye,uSkySun,uSkyFog;
uniform vec2 uSkyFov,uWeather;
uniform float uSkyTime;
uniform sampler2D uCloudNoise;
float cloudDensity(vec2 p,float height,float wet){
 vec4 n=texture2D(uCloudNoise,p);
 float detail=texture2D(uCloudNoise,p*2.7+vec2(.132,.319)).g;
 float shape=n.r*.78+n.g*.16+detail*.06;
 float threshold=mix(.535,.295,wet);
 float edge=smoothstep(threshold,threshold+.135,shape);
 float layer=smoothstep(0.,.19,height)*(1.-smoothstep(.72,1.,height));
 return edge*layer;
}
void main(){
 vec3 ray=normalize(uSkyForward+uSkyRight*uv.x*uSkyFov.x+uSkyUp*uv.y*uSkyFov.y);
 float elevation=max(ray.y,0.);
 float daylight=smoothstep(-.12,.15,uSkySun.y);
 float dusk=(1.-smoothstep(.035,.43,abs(uSkySun.y)))*smoothstep(-.20,.015,uSkySun.y);
 float sunDot=max(0.,dot(ray,uSkySun));
 vec3 horizon=mix(vec3(.045,.065,.115),vec3(.69,.80,.89),daylight);
 vec3 zenith=mix(vec3(.007,.016,.047),vec3(.12,.38,.69),daylight);
 vec3 sky=mix(horizon,zenith,pow(elevation,.43));
 sky=mix(sky,vec3(.96,.57,.30),dusk*exp(-elevation*5.0)*pow(sunDot,4.)*.66);
 sky+=vec3(.96,.71,.40)*pow(sunDot,34.)*(.055+.16*dusk)*daylight;
 float disc=smoothstep(.99989,.999966,sunDot)*smoothstep(-.02,.04,uSkySun.y);
 sky+=vec3(1.,.85,.61)*disc*(1.-uWeather.y)*.65;
 vec3 overcast=mix(vec3(.035,.05,.08),mix(vec3(.50,.57,.64),vec3(.33,.40,.48),pow(elevation,.55)),daylight);
 sky=mix(sky,overcast,uWeather.y*.64);
 // World-aligned cloud layers. Analytic light and shadow from the density gradient
 // avoid visible ray-march stripes even on the lowest mobile quality.
 if(ray.y>.018){
  float elev=max(.055,ray.y),haze=smoothstep(.024,.135,ray.y);
  vec2 wind=vec2(8.,3.5)*uSkyTime;
  vec2 p=(uSkyEye.xz+ray.xz*(1850.-uSkyEye.y)/elev+wind)/13200.;
  vec4 n=texture2D(uCloudNoise,p);
  float small=texture2D(uCloudNoise,p*2.7+vec2(.132,.319)).g;
  float fine=texture2D(uCloudNoise,p*6.2+vec2(.41,.19)).r;
  float field=n.r*.74+n.g*.12+small*.10+fine*.04;
  float threshold=mix(.475,.315,uWeather.y);
  float cover=smoothstep(threshold-.025,threshold+.11,field);
  float core=smoothstep(threshold+.01,threshold+.27,field);
  // Sunlit edge of the cloud and a darker, denser base.
  vec2 lightStep=normalize(uSkySun.xz+vec2(.001))*.022;
  float side=texture2D(uCloudNoise,p+lightStep).r;
  float shading=clamp(.65+(field-side)*2.5-core*.26,0.,1.);
  vec3 cloudClear=mix(vec3(.57,.64,.73),vec3(.99,.99,.96),shading);
  vec3 cloudStorm=mix(vec3(.23,.28,.35),vec3(.65,.70,.75),shading*.72);
  vec3 cloud=mix(cloudClear,cloudStorm,uWeather.y)*mix(.19,1.,daylight);
  cloud=mix(cloud,cloud*vec3(1.16,.94,.77),dusk*.55);
  // Wispy high cirrus, drifting independently above the lower cumulus.
  vec2 p2=(uSkyEye.xz+ray.xz*(5200.-uSkyEye.y)/max(.09,elev)+wind*.6)/28500.;
  vec2 wispy=vec2(p2.x*1.35+p2.y*.38,p2.y*.64);
  float veil=smoothstep(.56,.76,texture2D(uCloudNoise,wispy).g)*.26*(1.-uWeather.y);
  sky=mix(sky,mix(vec3(.14,.16,.22),vec3(.92,.94,.96),daylight),veil*haze);
  sky=mix(sky,cloud,cover*haze);
 }
 // Seamless horizon: distant terrain and atmosphere share the same haze colour.
 sky=mix(uSkyFog,sky,smoothstep(-.035,.13,ray.y));
 gl_FragColor=vec4(clamp(sky,0.,1.),1.);
}`);
const skyBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const sa=gl.getAttribLocation(skyProgram,'a');const loc={pos:gl.getAttribLocation(program,'aPos'),normal:gl.getAttribLocation(program,'aNormal'),color:gl.getAttribLocation(program,'aColor'),mat:gl.getAttribLocation(program,'aMat'),model:gl.getUniformLocation(program,'uModel'),vp:gl.getUniformLocation(program,'uVP'),eye:gl.getUniformLocation(program,'uEye'),fog:gl.getUniformLocation(program,'uFog'),time:gl.getUniformLocation(program,'uTime'),studio:gl.getUniformLocation(program,'uStudio'),grass:gl.getUniformLocation(program,'uGrassTex'),asphalt:gl.getUniformLocation(program,'uAsphaltTex'),dirt:gl.getUniformLocation(program,'uDirtTex')};
loc.weather=gl.getUniformLocation(program,'uWeather');loc.sun=gl.getUniformLocation(program,'uSun');loc.paint=gl.getUniformLocation(program,'uPaint');loc.headOrigin=gl.getUniformLocation(program,'uHeadOrigin');loc.headDir=gl.getUniformLocation(program,'uHeadDir');loc.head=gl.getUniformLocation(program,'uHead');const skyU=Object.fromEntries(['uSkyForward','uSkyRight','uSkyUp','uSkyEye','uSkySun','uSkyFog','uSkyFov','uWeather','uSkyTime','uCloudNoise'].map(n=>[n,gl.getUniformLocation(skyProgram,n)]));
// Tileable multi-scale density field: no screen-space texture, no seams at camera rotation.
function v103CloudPixels(N=256){
 const data=new Uint8Array(N*N*4);
 const rand=(x,y,n,salt)=>{x=(x%n+n)%n;y=(y%n+n)%n;let v=Math.imul(x+salt,374761393)^Math.imul(y+salt*13,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295};
 function tile(x,y,n,salt){x*=n;y*=n;const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(rand(i,j,n,salt),rand(i+1,j,n,salt),a),lerp(rand(i,j+1,n,salt),rand(i+1,j+1,n,salt),a),b)}
 function field(x,y,salt){return tile(x,y,5,salt)*.48+tile(x,y,11,salt+7)*.28+tile(x,y,23,salt+19)*.15+tile(x,y,47,salt+31)*.07+tile(x,y,97,salt+53)*.02}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4,u=x/N,v=y/N,warp=tile(u,v,8,7)*.055;data[k]=Math.round(field(u+warp,v-warp,20)*255);data[k+1]=Math.round(field(u,v,93)*255);data[k+2]=0;data[k+3]=255}
 return data;
}
const skyCloudTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skyCloudTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,v103CloudPixels());gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
function v103Sun(hour){const phase=(hour-6)*PI/12;return unit([-Math.cos(phase)*.93,Math.sin(phase),.28])}
function v103DrawSky(env,eye,look,fov,aspect){
 const forward=unit(sub(look,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward),tangent=Math.tan(fov*PI/360);
 gl.uniform3fv(skyU.uSkyForward,forward);gl.uniform3fv(skyU.uSkyRight,right);gl.uniform3fv(skyU.uSkyUp,up);gl.uniform3fv(skyU.uSkyEye,eye);gl.uniform3fv(skyU.uSkySun,env.sun);gl.uniform3fv(skyU.uSkyFog,v10.fog);
 gl.uniform2f(skyU.uSkyFov,tangent*aspect,tangent);gl.uniform2f(skyU.uWeather,env.day,env.wet);gl.uniform1f(skyU.uSkyTime,v10.weatherClock);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,skyCloudTexture);gl.uniform1i(skyU.uCloudNoise,0);
 gl.drawArrays(gl.TRIANGLES,0,3);
}
// World-space rainfall. The static GPU seed buffer generates all drop quads;
// no per-frame particle allocations, no CSS repeating pattern.
const rainProgram=makeProgram(`
attribute vec4 aRainSeed;attribute vec2 aRainCorner;
uniform mat4 uRainVP;uniform vec3 uRainEye,uRainRight,uRainUp;
uniform float uRainTime,uRainWet,uRainDay;
varying vec2 vRainUV;varying float vRainAlpha,vRainSize;
void main(){
 // A compact world-space rain volume keeps more drops near the rider.
 vec3 span=vec3(23.,15.,23.);
 float r=aRainSeed.w;
 vec3 vel=vec3(1.25+r*.8,-(5.2+3.8*r),.55+r*.5);
 vec3 shift=aRainSeed.xyz*span+vel*uRainTime;
 vec3 relative=mod(shift-uRainEye+span*.5,span)-span*.5;
 vec3 center=uRainEye+relative;
 float dist=length(relative);
 // Rounded water particles: no velocity-stretched tails and no line geometry.
 // A subtle visibility floor is used for sub-pixel drops on a phone display.
 float radius=max(.0045+.015*r*r,dist*.00235);
 float flatten=mix(.98,.77,r*r);
 vec3 p=center+uRainRight*aRainCorner.x*radius+uRainUp*aRainCorner.y*radius*flatten;
 float edge=(1.-smoothstep(8.,11.5,abs(relative.x)))*(1.-smoothstep(8.,11.5,abs(relative.z)))*(1.-smoothstep(5.,7.5,abs(relative.y)));
 float nearFade=smoothstep(.22,.58,dist),farFade=1.-smoothstep(8.,16.,dist);
 vRainAlpha=(.57+.27*r)*nearFade*farFade*edge*mix(.48,1.,uRainDay)*smoothstep(.055,.60,uRainWet);
 vRainSize=r;vRainUV=aRainCorner;gl_Position=uRainVP*vec4(p,1.);
}`,`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vRainUV;varying float vRainAlpha,vRainSize;uniform float uRainDay;
void main(){
 float r=length(vRainUV);
 // Soft liquid silhouette, darker optical boundary, transparent centre and tiny sky glint.
 float silhouette=1.-smoothstep(.77,1.02,r);
 float rim=smoothstep(.51,.91,r)*(1.-smoothstep(.88,1.02,r));
 float glint=exp(-dot(vRainUV-vec2(-.26,.36),vRainUV-vec2(-.26,.36))*18.);
 float lower=exp(-dot(vRainUV-vec2(.16,-.58),vRainUV-vec2(.16,-.58))*12.);
 float optical=clamp(.23+.42*rim+.46*glint+.16*lower,0.,1.);
 vec3 liquid=mix(vec3(.48,.56,.63),vec3(.69,.77,.82),uRainDay);
 liquid=mix(liquid,vec3(.35,.43,.50),rim*.50);
 liquid=mix(liquid,vec3(.91,.95,.98),clamp(glint*.95+lower*.45,0.,1.));
 gl_FragColor=vec4(liquid,vRainAlpha*silhouette*optical);
}`);
const rainU=Object.fromEntries(['uRainVP','uRainEye','uRainRight','uRainUp','uRainTime','uRainWet','uRainDay'].map(n=>[n,gl.getUniformLocation(rainProgram,n)]));
const rainSeedAttr=gl.getAttribLocation(rainProgram,'aRainSeed'),rainCornerAttr=gl.getAttribLocation(rainProgram,'aRainCorner'),rainMax=3200,rainBuffer=gl.createBuffer();
{
 const vertices=new Float32Array(rainMax*6*6),corners=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
 let rng=617352,next=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296},i=0;
 for(let k=0;k<rainMax;k++){const a=[next(),next(),next(),next()];for(const c of corners){vertices.set(a,i);vertices.set(c,i+4);i+=6}}
 gl.bindBuffer(gl.ARRAY_BUFFER,rainBuffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
}
function v103DrawRain(vp,cam,look,env,preview){
 if(preview||env.wet<.055)return;
 const count=Math.floor((quality===1?1500:quality===2?2350:rainMax)*smooth(.04,1,env.wet));if(count<2)return;
 const forward=unit(sub(look,cam)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 gl.useProgram(rainProgram);gl.uniformMatrix4fv(rainU.uRainVP,false,vp);gl.uniform3fv(rainU.uRainEye,cam);gl.uniform3fv(rainU.uRainRight,right);gl.uniform3fv(rainU.uRainUp,up);gl.uniform1f(rainU.uRainTime,v10.weatherClock);gl.uniform1f(rainU.uRainWet,env.wet);gl.uniform1f(rainU.uRainDay,env.day);
 for(const attr of [loc.pos,loc.normal,loc.color,loc.mat])if(attr>=0)gl.disableVertexAttribArray(attr);gl.bindBuffer(gl.ARRAY_BUFFER,rainBuffer);gl.enableVertexAttribArray(rainSeedAttr);gl.enableVertexAttribArray(rainCornerAttr);gl.vertexAttribPointer(rainSeedAttr,4,gl.FLOAT,false,24,0);gl.vertexAttribPointer(rainCornerAttr,2,gl.FLOAT,false,24,16);
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,count*6);gl.depthMask(true);gl.disable(gl.BLEND);
 gl.disableVertexAttribArray(rainSeedAttr);gl.disableVertexAttribArray(rainCornerAttr);gl.useProgram(program);
}
const surfaceAniso=gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
const terrainTextures=['grass','asphalt','dirt','materials','detail'].map((key,i)=>{
 const tex=gl.createTexture(),unit=gl.TEXTURE0+3+i;gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
 const pixels=[[68,96,42,255],[87,89,89,255],[132,96,63,255],[183,181,173,255],[128,128,220,255]];
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels[i]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 const img=new Image();img.onload=()=>{gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
 if(surfaceAniso)gl.texParameterf(gl.TEXTURE_2D,surfaceAniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(surfaceAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));gl.activeTexture(gl.TEXTURE0)};
 img.src=i<3?TERRAIN_DATA[key]:SURFACE_DATA[key];return tex;
});
gl.activeTexture(gl.TEXTURE0);
loc.materials=gl.getUniformLocation(program,'uMaterialTex');loc.detail=gl.getUniformLocation(program,'uDetailTex');loc.detailRange=gl.getUniformLocation(program,'uDetailRange');
function bindTerrain(){gl.uniform1i(loc.grass,3);gl.uniform1i(loc.asphalt,4);gl.uniform1i(loc.dirt,5);gl.uniform1i(loc.materials,6);gl.uniform1i(loc.detail,7);gl.uniform1f(loc.detailRange,quality===1?28:quality===2?52:82);for(let i=0;i<5;i++){gl.activeTexture(gl.TEXTURE0+3+i);gl.bindTexture(gl.TEXTURE_2D,terrainTextures[i])}gl.activeTexture(gl.TEXTURE0)}

class Mesh {constructor(){this.a=[]}vert(p,n,c,m){this.a.push(...p,...n,...c,m)}tri(a,b,c,col,m=0,na=null,nb=null,nc=null){let n=unit(cross(sub(b,a),sub(c,a)));this.vert(a,na||n,col,m);this.vert(b,nb||n,col,m);this.vert(c,nc||n,col,m)}quad(a,b,c,d,col,m=0){this.tri(a,b,c,col,m);this.tri(a,c,d,col,m)}box(x,y,z,w,h,l,col,m=0,angle=0){let a=[],co=Math.cos(angle),si=Math.sin(angle);for(let k=0;k<8;k++){let dx=(k&1?1:-1)*w/2,dz=(k&4?1:-1)*l/2;a.push([x+dx*co+dz*si,y+(k&2?1:-1)*h/2,z-dx*si+dz*co])}for(let f of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])this.quad(...f.map(i=>a[i]),col,m)}tube(a,b,r1,r2,col,m=0,segments=12){let dir=unit(sub(b,a)),u=unit(cross(dir,Math.abs(dir[1])>.9?[1,0,0]:[0,1,0])),w=cross(dir,u);for(let i=0;i<segments;i++){let t=i*TAU/segments,s=(i+1)*TAU/segments,n0=add(mul(u,Math.cos(t)),mul(w,Math.sin(t))),n1=add(mul(u,Math.cos(s)),mul(w,Math.sin(s))),p0=add(a,mul(n0,r1)),p1=add(a,mul(n1,r1)),p2=add(b,mul(n1,r2)),p3=add(b,mul(n0,r2));this.tri(p0,p1,p2,col,m,n0,n1,n1);this.tri(p0,p2,p3,col,m,n0,n1,n0);this.tri(a,p1,p0,col,m);this.tri(b,p3,p2,col,m)}}ellipsoid(x,y,z,rx,ry,rz,col,m=0,lon=14,lat=8){function pt(i,j){let t=i*TAU/lon,p=-PI/2+j*PI/lat;return [Math.cos(p)*Math.cos(t),Math.sin(p),Math.cos(p)*Math.sin(t)]}const p0=n=>[x+n[0]*rx,y+n[1]*ry,z+n[2]*rz],nm=n=>unit([n[0]/rx,n[1]/ry,n[2]/rz]);for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){let a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);this.tri(p0(a),p0(c),p0(b),col,m,nm(a),nm(c),nm(b));this.tri(p0(a),p0(d),p0(c),col,m,nm(a),nm(d),nm(c))}}upload(){let buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.a),gl.STATIC_DRAW);return {buffer,count:this.a.length/10}}}
function draw(mesh,model=identity()){gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);for(let [l,size,off] of [[loc.pos,3,0],[loc.normal,3,12],[loc.color,3,24],[loc.mat,1,36]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,40,off)}gl.uniformMatrix4fv(loc.model,false,model);gl.drawArrays(gl.TRIANGLES,0,mesh.count)}
// Honda CRF 450 (2022), Jacobdesigns, CC BY 4.0. Geometry adapted and textures resized for TRACE.
// The asset is packed into indexed buffers grouped by articulated rigid parts.
// No CDN, external runtime or network access required for the model.


const hondaDerivative=!!gl.getExtension('OES_standard_derivatives');
const hondaProgram=makeProgram(`attribute vec3 aPos,aNormal;attribute vec2 aUV;
uniform mat4 uModel,uVP;varying vec3 p,n,localPos;varying vec2 uv;
void main(){vec4 w=uModel*vec4(aPos,1.);p=w.xyz;n=mat3(uModel)*aNormal;uv=aUV;localPos=aPos;gl_Position=uVP*w;}`,
(hondaDerivative?'#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIVATIVES\n':'')+`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 p,n,localPos;varying vec2 uv;uniform vec3 uEye,uBase,uFog,uEmission;uniform vec4 uPaint;uniform vec2 uWeather;uniform float uMetal,uRough,uColorTex,uMRTex,uNormalTex,uStudio,uScan,uFinish,uAlphaCut,uOpacity,uDucatiPaint;uniform sampler2D sColor,sMR,sNormal;
const float PI=3.14159265;
vec3 linearize(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 srgb(vec3 c){c=max(c,vec3(0.));return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
vec3 fresnel(float nv,vec3 f0){return f0+(1.-f0)*pow(1.-clamp(nv,0.,1.),5.);}
vec3 lightPBR(vec3 N,vec3 V,vec3 L,vec3 base,vec3 f0,float metal,float rough,vec3 radiance){
 vec3 H=normalize(V+L);float nv=max(dot(N,V),.0001),nl=max(dot(N,L),0.),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
 float a=rough*rough,a2=a*a,den=nh*nh*(a2-1.)+1.,D=a2/max(PI*den*den,.00001);
 float k=(rough+1.)*(rough+1.)/8.,G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 F=fresnel(vh,f0),diff=(1.-F)*(1.-metal)*base/PI,spec=D*G*F/max(4.*nl*nv,.0001);
 return (diff+spec)*radiance*nl;
}
void main(){
 vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;
 #ifdef HAS_DERIVATIVES
 if(uNormalTex>.5){vec3 dp1=dFdx(p),dp2=dFdy(p),dp2perp=cross(dp2,N),dp1perp=cross(N,dp1);vec2 duv1=dFdx(uv),duv2=dFdy(uv);vec3 T=dp2perp*duv1.x+dp1perp*duv2.x,B=dp2perp*duv1.y+dp1perp*duv2.y;float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),.000001));vec3 map=texture2D(sNormal,uv).xyz*2.-1.;map.xy*=.50;N=normalize(mat3(T*inv,B*inv,N)*map);}
 #endif
 // Only the Ducati uses this paint calibration. The scanned diffuse image is magenta.
 // Soft hue/chroma mask keeps Ducati lettering, black trim, tyres and metals unchanged.
 float ducatiRed=0.;vec3 base=uBase;
 if(uColorTex>.5){vec4 texel=texture2D(sColor,uv);if(texel.a<uAlphaCut)discard;
  if(uDucatiPaint>.5){
   vec3 c=texel.rgb;
   ducatiRed=smoothstep(.075,.24,c.r-max(c.g,c.b))*smoothstep(.13,.36,c.r)*
     (1.-smoothstep(.38,.72,c.g/max(c.r,.02)));
   vec3 rosso=vec3(min(1.,c.r*1.10+.025),c.g*.58,min(c.b*.20,c.r*.11));
   texel.rgb=mix(c,rosso,ducatiRed);
  }
  base*=linearize(texel.rgb);
 }
 vec3 mr=texture2D(sMR,uv).rgb;
 float metal=clamp(uMetal*mix(1.,mr.b,uMRTex),0.,1.),rough=clamp(uRough*mix(1.,mr.g,uMRTex),.16,1.);
 rough=mix(rough,.36,ducatiRed);metal=mix(metal,.035,ducatiRed);
 vec3 V=normalize(uEye-p),f0=mix(vec3(.04),base,metal),R=reflect(-V,N);
 float nv=max(dot(N,V),.001),sky=smoothstep(-.4,.7,N.y),refl=smoothstep(-.35,.8,R.y);
 vec3 envD=mix(vec3(.13,.12,.105),vec3(.69,.78,.85),sky);
 vec3 envR=mix(vec3(.10,.10,.095),vec3(.83,.91,1.),refl);
 if(uStudio>.5){
   envD=mix(vec3(.16,.18,.19),vec3(.68,.75,.80),sky);
   float strip1=pow(max(dot(R,normalize(vec3(-.72,.88,.38))),0.),mix(45.,3.,rough));
   float strip2=pow(max(dot(R,normalize(vec3(.68,.67,-.48))),0.),mix(36.,2.,rough));
   float rim=pow(max(dot(R,normalize(vec3(.16,.45,.88))),0.),mix(26.,2.5,rough));
   envR=mix(vec3(.075,.085,.09),vec3(.49,.54,.60),refl)+vec3(1.35,1.4,1.45)*strip1+vec3(.85,.96,1.)*strip2+vec3(.5,.53,.58)*rim;
 }
 vec3 F=fresnel(nv,f0);vec3 light=base*(1.-metal)*envD*.78 + envR*F*mix(.83,.40,rough);
 light+=lightPBR(N,V,normalize(vec3(-.65,.88,.42)),base,f0,metal,rough,mix(vec3(2.6,2.4,2.0),vec3(2.7,2.72,2.65),uStudio));
 light+=lightPBR(N,V,normalize(vec3(.76,.55,-.48)),base,f0,metal,rough,vec3(1.02,1.13,1.25)*mix(.33,1.,uStudio));
 light+=lightPBR(N,V,normalize(vec3(.10,.4,.92)),base,f0,metal,rough,vec3(.65,.72,.80)*uStudio);
 // Soft highlight shoulder, preserving dark rubber and white graphics without clipping.
 light+=uEmission;vec3 col=srgb(light/(1.+light*.24)); if(uScan>.5){vec3 photo=texture2D(sColor,uv).rgb;float hi=max(max(photo.r,photo.g),photo.b),lo=min(min(photo.r,photo.g),photo.b);float shell=smoothstep(.64,.83,localPos.y)*(1.-smoothstep(.65,.97,localPos.z))*smoothstep(.045,.16,abs(localPos.x));float colorArea=smoothstep(.055,.18,hi-lo)*smoothstep(.14,.28,hi);photo=mix(photo,mix(photo,vec3(dot(photo,vec3(.24,.57,.19)))*vec3(.30,.37,.44),.76),shell*colorArea*uFinish); col=pow(photo,vec3(.90))*(.87+.16*max(dot(N,normalize(vec3(-.6,.9,.4))),0.));}
 col=mix(col,vec3(col.r,min(col.g,col.r*.76),min(col.b,col.g*.87+.008)),ducatiRed*.7);
 if(uPaint.a>.5){float hi=max(max(col.r,col.g),col.b),lo=min(min(col.r,col.g),col.b),mask=smoothstep(.08,.27,hi-lo)*smoothstep(.15,.37,hi)*(1.-smoothstep(.48,.82,uMetal));float lum=dot(col,vec3(.3,.59,.11));col=mix(col,uPaint.rgb*(.4+lum*1.2),mask*.88);}
 float daylight=mix(uWeather.x,1.,uStudio);col*=daylight*mix(vec3(.68,.80,1.),vec3(1.),daylight)*(1.-uWeather.y*.10*(1.-uStudio));float d=length(uEye-p),fog=1.-exp(-pow(d*(.00121+uWeather.y*.0011),2.));gl_FragColor=vec4(mix(col,uFog,clamp(fog,0.,.99)),uOpacity);
}`);
const hondaLoc=Object.fromEntries(['uModel','uVP','uEye','uFog','uBase','uMetal','uRough','uColorTex','uMRTex','uNormalTex','uStudio','uScan','uFinish','uAlphaCut','uEmission','uOpacity','uDucatiPaint','uPaint','uWeather','sColor','sMR','sNormal'].map(n=>[n,gl.getUniformLocation(hondaProgram,n)]));
const hondaAttrs=['aPos','aNormal','aUV'].map(n=>gl.getAttribLocation(hondaProgram,n));
let hondaGPU=null,hondaTexturesReady=false;const modelGPU=new Map();
function initHonda(id=bikeIndex){
 if(modelGPU.has(id))return modelGPU.get(id);
 // Keep the player model and at most one other detailed model resident.
 for(let [key,g] of modelGPU){if(key===bikeIndex||modelGPU.size<2)continue;g.disposed=true;gl.deleteBuffer(g.vertex);gl.deleteBuffer(g.index);if(gl.deleteTexture){for(let tex of g.textures)gl.deleteTexture(tex);gl.deleteTexture(g.whiteTex)}modelGPU.delete(key)}
 const data=MODEL_DATA[id],g={disposed:false,groups:data.parts,asset:data,ready:data.images.length===0};modelGPU.set(id,g);
 const whiteTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,whiteTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 let done=0;
 const textures=data.images.map((src,i)=>{
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   const defaultPixel=(id===4||id===10)?(i===8?[128,128,255,255]:i%2===1?[255,200,0,255]:[255,255,255,255]):[100,100,100,255];
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(defaultPixel));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   const im=new Image(); im.onload=()=>{
      if(g.disposed)return;
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);if(++done===data.images.length){g.ready=true;if(id===4)hondaTexturesReady=true}
   };im.onerror=()=>{console.warn('Texture non chargée',id,i);};im.src=src;return tex;
 });
 const str=atob(data.data),bytes=new Uint8Array(str.length);for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
 const vertex=gl.createBuffer(),index=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,vertex);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
 Object.assign(g,{vertex,index,textures,whiteTex});if(id===4)hondaGPU=g;return g;
}
function drawHonda(vp,eye,preview,matrices,id=bikeIndex,npc=false){
 const g=initHonda(id),U=hondaLoc;
 gl.useProgram(hondaProgram);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);gl.uniform3fv(U.uFog,v10.fog);gl.uniform2f(U.uWeather,v10.climate.day,v10.climate.wet);gl.uniform4fv(U.uPaint,!npc&&v10.tune.paint?[...hex(TraceV10.palettes[v10.tune.paint]),1]:[0,0,0,0]);gl.uniform1f(U.uStudio,preview?1:0);gl.uniform1f(U.uDucatiPaint,id===11?1:0);gl.uniform1f(U.uScan,g.asset.meta.scan?1:0);gl.uniform1f(U.uFinish,npc?0:equipment[id]?.finish||0);
 gl.uniform1i(U.sColor,0);gl.uniform1i(U.sMR,1);gl.uniform1i(U.sNormal,2);
 gl.bindBuffer(gl.ARRAY_BUFFER,g.vertex);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.index);
 for(let a of hondaAttrs)gl.enableVertexAttribArray(a);
 let prevMat=-1,prevGroup='',blending=false;
 for(let x of g.groups){
   if(prevGroup!==x.group){gl.uniformMatrix4fv(U.uModel,false,matrices[x.group]);prevGroup=x.group}
   if(prevMat!==x.mat){let m=g.asset.mats[x.mat];gl.uniform3fv(U.uBase,m.base);gl.uniform1f(U.uMetal,m.metal);gl.uniform1f(U.uRough,m.rough);gl.uniform1f(U.uAlphaCut,m.alphaCut||0);gl.uniform3fv(U.uEmission,id===9?m.emission||[0,0,0]:[0,0,0]);let opacity=id===9?(m.opacity??1):1;gl.uniform1f(U.uOpacity,opacity);
    if(opacity<1&&!blending){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);blending=true}else if(opacity>=1&&blending){gl.depthMask(true);gl.disable(gl.BLEND);blending=false;}
    let ids=[m.colorTex,m.mrTex,m.normTex];for(let j=0;j<3;j++){gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,ids[j]<0?g.whiteTex:g.textures[ids[j]])}
    gl.uniform1f(U.uColorTex,ids[0]>=0?1:0);gl.uniform1f(U.uMRTex,ids[1]>=0?1:0);gl.uniform1f(U.uNormalTex,ids[2]>=0?1:0);prevMat=x.mat;
   }
   gl.vertexAttribPointer(hondaAttrs[0],3,gl.FLOAT,false,32,x.v);gl.vertexAttribPointer(hondaAttrs[1],3,gl.FLOAT,false,32,x.v+12);gl.vertexAttribPointer(hondaAttrs[2],2,gl.FLOAT,false,32,x.v+24);
   gl.drawElements(gl.TRIANGLES,x.count,gl.UNSIGNED_SHORT,x.i);
 }
 if(blending){gl.depthMask(true);gl.disable(gl.BLEND)}for(let a of hondaAttrs)gl.disableVertexAttribArray(a);
 gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
}

// A fictional tropical island: continuous two-dimensional terrain, road loops, junctions and trails.
const WORLD={minX:-1920,maxX:1920,minD:-1680,maxD:1680,rx:1790,rd:1540},CH=240,SPAWN={x:180,d:-1120,heading:Math.atan2(-440,-10)};
const POIS=[
 {name:'Port Azur',type:'Garage',x:180,d:-1120,desc:'Garage, ponton et départ des balades.'},
 {name:'Anse des Cocotiers',type:'Plage',x:-850,d:-890,desc:'Route côtière, sable et palmeraie.'},
 {name:'Phare des Alizés',type:'Belvédère',x:-1430,d:80,desc:'Une vue dégagée sur la côte ouest.'},
 {name:'Jardin des Palmes',type:'Forêt',x:-200,d:1210,desc:'Halte au nord, au milieu des palmiers.'},
 {name:'Cap Est',type:'Côte',x:1370,d:140,desc:'Falaises et océan à l’est.'},
 {name:'Bourg du Morne',type:'Village',x:-120,d:-280,desc:'Maisons tropicales et croisement central.'},
 {name:'Belvédère des Nuages',type:'Montagne',x:-680,d:420,desc:'Un sommet accessible par la piste.'},
 {name:'Vallée Verte',type:'Piste',x:650,d:40,desc:'Chemins de terre et végétation dense.'},
 {name:'Crête du Vent',type:'Montagne',x:-350,d:340,desc:'Une piste vallonnée qui rejoint la route nord.'},
 {name:'Enduro des Palmes',type:'Circuit enduro',x:-450,d:920,desc:'Boucle forestière, bosses douces et virages relevés.'},
 {name:'Enduro des Ravines',type:'Circuit enduro',x:-800,d:150,desc:'Montées, ornières et passages sinueux.'},
 {name:'Enduro des Crêtes',type:'Circuit enduro',x:-240,d:720,desc:'Terrain rocheux, bosses et épingles techniques.'}

];
const roadDefs=[
 {name:'Route du Littoral',type:'road',closed:true,points:[[180,-1120],[-260,-1130],[-600,-1030],[-850,-890],[-1110,-650],[-1300,-370],[-1430,80],[-1330,420],[-1110,760],[-750,1050],[-200,1210],[270,1190],[680,1030],[1040,750],[1290,430],[1370,140],[1290,-240],[1110,-620],[820,-930],[510,-1090]]},
 {name:'Route du Morne',type:'road',points:[[180,-1120],[160,-950],[100,-730],[-30,-510],[-120,-280],[-20,0],[120,270],[220,560],[120,880],[-200,1210]]},
 {name:'Route des Vallées',type:'road',points:[[-1430,80],[-1190,15],[-950,-125],[-710,-245],[-430,-320],[-120,-280],[170,-350],[390,-390],[580,-340],[850,-250],[1080,-200],[1290,-240]]},
 {name:'Traversée du Vent',type:'road',points:[[220,560],[475,660],[740,590],[1010,490],[1290,430]]},
 {name:'Piste des Nuages',type:'dirt',points:[[-1110,760],[-990,610],[-850,520],[-680,420],[-560,510],[-480,710],[-450,920],[-200,1210]]},
 {name:'Chemin de la Canopée',type:'dirt',points:[[-850,-890],[-800,-700],[-630,-540],[-660,-345],[-815,-110],[-800,150],[-680,420]]},
 {name:'Piste de la Vallée',type:'dirt',points:[[100,-730],[280,-680],[390,-390],[440,-130],[650,40],[820,170],[960,350],[1010,490]]},
 {name:'Piste des Crêtes',type:'dirt',points:[[-120,-280],[-230,-80],[-390,130],[-350,340],[-230,510],[-240,720],[-450,920]]},
 {name:'Chemin des Sables',type:'dirt',points:[[820,-930],[1020,-800],[1170,-530],[1290,-240]]},
 {name:'Enduro des Palmes',type:'enduro',course:0,difficulty:1,width:2.35,closed:true,points:[[-450,920],[-518,966],[-580,1010],[-640,980],[-668,914],[-628,865],[-560,870],[-508,845],[-470,875]]},
 {name:'Enduro des Ravines',type:'enduro',course:1,difficulty:2,width:1.9,closed:true,points:[[-800,150],[-870,200],[-940,180],[-994,242],[-960,315],[-890,345],[-825,300],[-775,320],[-730,280],[-745,211]]},
 {name:'Enduro des Crêtes',type:'enduro',course:2,difficulty:3,width:1.65,closed:true,points:[[-240,720],[-314,745],[-365,800],[-325,862],[-250,897],[-180,856],[-150,800],[-205,775],[-185,733]]}

];
// V9.7: original dedicated courses, in separate areas of the same open world.
roadDefs.push(
 {name:'Grand Prix du Cap',type:'road',track:true,category:'moto-road',id:'gp_cap',width:6.0,closed:true,level:'Intermédiaire',desc:'Piste large · grandes courbes, freinages et lignes droites',spacing:45,points:[[590,-780],[765,-760],[890,-680],[930,-560],[860,-485],[720,-475],[610,-540],[500,-520],[465,-625],[495,-735]]},
 {name:'Motocross des Cocotiers',type:'enduro',category:'moto-dirt',id:'mx_cocotiers',difficulty:2,width:3.1,closed:true,profile:'mx',level:'Intermédiaire',desc:'Terrain large · 4 bosses de saut et virages relevés',spacing:22,points:[[-1120,-460],[-1020,-495],[-980,-445],[-1050,-395],[-975,-340],[-900,-380],[-875,-310],[-945,-250],[-1050,-280],[-1135,-340]]},
 {name:'Rallye des Alizés',type:'enduro',category:'moto-dirt',id:'rally_alizes',difficulty:1,width:3.7,closed:true,profile:'rally',level:'Intermédiaire',desc:'Piste roulante · grandes courbes de terre et dénivelé',spacing:38,points:[[390,950],[520,840],[675,825],[850,890],[850,980],[710,1020],[565,1090],[415,1060]]},
 {name:'Boucle des Cannes',type:'road',track:true,category:'velo-road',id:'cannes',width:2.6,closed:true,level:'Accessible',desc:'Asphalte · circuit roulant, courbes douces et petites relances',spacing:36,points:[[-485,-805],[-300,-835],[-170,-760],[-140,-640],[-225,-565],[-415,-580],[-510,-660],[-550,-740]]},
 {name:'Ascension du Morne',type:'road',track:true,category:'velo-road',id:'ascension',width:2.8,closed:false,level:'Difficile',desc:'Contre-la-montre en côte · lacets et gestion de l’effort',spacing:30,points:[[-1330,420],[-1210,400],[-1130,450],[-1200,515],[-1150,600],[-1050,615],[-1080,535],[-1010,485],[-930,515],[-935,610],[-880,650],[-810,610],[-760,495],[-680,420]]},
 {name:'Cross-country de la Canopée',type:'enduro',category:'velo-dirt',id:'xc_canopee',difficulty:1,width:1.55,profile:'xc',closed:true,level:'Intermédiaire',desc:'Singletrack · montées, descentes et petite bosse de saut',spacing:20,points:[[-910,870],[-845,840],[-790,860],[-770,920],[-825,960],[-880,940],[-940,967],[-970,910]]},
 {name:'DH des Nuages',type:'enduro',category:'velo-dirt',id:'dh_nuages',difficulty:2,width:1.75,profile:'dh',closed:false,level:'Difficile',desc:'Descente chronométrée · 3 bosses de saut et épingles',spacing:20,points:[[-680,420],[-615,350],[-655,290],[-580,215],[-610,155],[-530,110],[-565,35],[-485,-45],[-505,-145],[-430,-320]]}
);
// Short asphalt access roads connect the new paved courses to the island network.
roadDefs.push(
 {name:'Accès Grand Prix',type:'road',width:2.6,points:[[510,-1090],[540,-966],[590,-780]]},
 {name:'Accès des Cannes',type:'road',width:2.5,points:[[-600,-1030],[-560,-920],[-485,-805]]}
);
// V9.7.6: three original supermotard courses; asphalt and dirt are real per-edge surfaces.
roadDefs.push(
 {name:'Karting des Alizés',type:'road',track:true,category:'moto-supermot',id:'sm_karting',width:3.75,closed:true,level:'Accessible',desc:'100 % asphalte · épingles, chicanes et relances',spacing:22,points:[[280,-940],[370,-975],[449,-925],[440,-850],[385,-825],[350,-865],[300,-835],[275,-780],[230,-810],[225,-883]]},
 {name:'Supermotard de la Mangrove',type:'road',track:true,category:'moto-supermot',id:'sm_mangrove',width:3.6,closed:true,profile:'supermot',difficulty:1,level:'Intermédiaire',desc:'Asphalte et terre · petite bosse, transitions et virages serrés',spacing:25,dirtSegments:[3,4,5],jumpSegments:[4],points:[[-1050,-780],[-960,-825],[-920,-720],[-995,-675],[-1050,-712],[-1100,-680],[-1170,-730],[-1135,-790]]},
 {name:'Supermotard du Cap Est',type:'road',track:true,category:'moto-supermot',id:'sm_cap_est',width:4.15,closed:true,profile:'supermot',difficulty:1,level:'Difficile',desc:'Circuit mixte · ligne droite, épingles, terre et petite bosse',spacing:27,dirtSegments:[4,5,6],jumpSegments:[6],points:[[1040,30],[1160,5],[1220,70],[1190,155],[1100,185],[1050,140],[1115,90],[1045,78],[985,120],[970,50]]},
 {name:'Accès Karting',type:'road',access:true,width:2.6,points:[[160,-950],[220,-950],[280,-940]]},
 {name:'Accès Mangrove',type:'road',access:true,width:2.55,points:[[-850,-890],[-940,-850],[-1050,-780]]},
 {name:'Accès Supermotard du Cap Est',type:'road',access:true,width:2.7,points:[[1370,140],[1275,90],[1220,70]]}
);
roadDefs.push(
 {name:'Route des Plantations',type:'road',width:3.55,points:[[580,-340],[625,-145],[660,90],[570,315],[475,660]]},
 {name:'Route du Nord',type:'road',width:3.6,points:[[-750,1050],[-595,1140],[-365,1090],[-200,1210]]},
 {name:'Route du Port',type:'road',width:4.1,points:[[180,-1120],[340,-1160],[510,-1090]]},
 {name:'Accès du Motocross',type:'dirt',width:3.2,points:[[-1300,-370],[-1205,-420],[-1120,-460]]},
 {name:'Accès du Rallye',type:'road',access:true,width:3.35,points:[[270,1190],[350,1100],[390,950]]},
 {name:'Accès du Cross-country',type:'dirt',width:2.9,points:[[-1110,760],[-1000,800],[-910,870]]}
);
const courseCategories=[
 {id:'moto-road',label:'Route · Vitesse',color:'#f5cf77'},
 {id:'moto-dirt',label:'Motocross / Rallye',color:'#f09453'},
 {id:'moto-supermot',label:'Supermotard · Mixte',color:'#d2a2eb'},
 {id:'velo-road',label:'Route · Ascension',color:'#80d9ee'},
 {id:'velo-dirt',label:'Cross-country / DH',color:'#a9df8b'},
 {id:'mixte',label:'Enduro · Technique',color:'#eb8650'}
];
// Jump crests are route distances (metres), height, rise length and landing length.
// These are fictional game obstacles, not real-world riding instructions.
const jumpLayouts={
 'Motocross des Cocotiers':[[65,1.10,5.2,9],[205,1.25,5.8,11],[385,1.05,5,9],[695,1.20,5.4,11]],
 'DH des Nuages':[[105,.78,3.8,7.8],[315,.95,4.2,8.5],[465,.80,3.8,8]],
 'Enduro des Palmes':[[95,.56,4.2,7.5],[450,.62,4.8,8]],
 'Enduro des Ravines':[[685,.72,4.6,8]],
 'Enduro des Crêtes':[[105,.78,4.5,8]],
 'Cross-country de la Canopée':[[245,.76,3.0,6.4]]
};
for(let r of roadDefs)if(jumpLayouts[r.name])r.jumps=jumpLayouts[r.name];
POIS.push({name:'Village des Amandiers',type:'Village',x:580,d:-340,desc:'Cases colorées et terrasses créoles.'},{name:'Hameau de la Rivière',type:'Village',x:220,d:560,desc:'Maisons et départ de la montée panoramique.'},{name:'Zone de Stunt',type:'Zone sportive',x:345,d:-1040,desc:'Boucle d’entraînement et espace de figures.'});
roadDefs.push({name:'Route des Hauts',type:'road',width:3.1,points:[[220,560],[65,610],[-65,595],[-120,650],[-70,735],[-160,805],[-120,900],[-260,970],[-450,920]]},{name:'Accès Stunt',type:'road',width:3,points:[[180,-1120],[285,-1100],[345,-1040]]},{name:'Zone de Stunt',type:'road',track:true,width:5.4,closed:true,points:[[345,-1040],[390,-1070],[445,-1060],[470,-1025],[450,-985],[400,-985],[355,-1000]]});
const roadIndex=new Map(),routeEdges=[],routes=[],EDGE_CELL=96;let tileObstacles=[],obstacles=[];
const gridKey=(a,b)=>a+','+b, cell=(a,n)=>Math.floor(a/n),sq=a=>a*a;
function islandRadius(theta){return 1+.075*Math.sin(3*theta+.6)+.038*Math.cos(5*theta-1)+.025*Math.sin(8*theta)}
function islandEdge(x,d){let nx=x/WORLD.rx,nd=d/WORLD.rd,t=Math.atan2(nd,nx);return islandRadius(t)-Math.hypot(nx,nd)}
const gauss=(x,d,a,b,rx,rd)=>Math.exp(-sq((x-a)/rx)-sq((d-b)/rd));
function rawH(x,d){let edge=islandEdge(x,d),land=smooth(-.04,.105,edge),mount=gauss(x,d,-680,420,470,530)*156+gauss(x,d,-270,780,360,360)*77+gauss(x,d,-750,-170,470,400)*42+gauss(x,d,690,500,630,550)*28;let rolling=(noise(x/95,d/95)-.5)*3.2+(noise(x/310,d/310)-.45)*9;return lerp(-5.5,Math.max(3,8+mount+rolling),land)}
function cat(a,b,c,d,t){let t2=t*t,t3=t2*t;return [0,1].map(i=>.5*((2*b[i])+(-a[i]+c[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t2+(-a[i]+3*b[i]-3*c[i]+d[i])*t3))}
function prepareRoutes(){for(let def of roadDefs){let ps=def.points,n=ps.length,poly=[],sourceSegments=[],total=0;function get(i){return ps[def.closed?(i+n)%n:clamp(i,0,n-1)]}for(let i=0;i<(def.closed?n:n-1);i++){let a=get(i-1),b=get(i),c=get(i+1),d=get(i+2),isDirt=def.dirtSegments?.includes(i),steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/(def.type==='enduro'||isDirt?2.1:def.id?4.5:9));for(let j=0;j<steps;j++){poly.push(cat(a,b,c,d,j/steps));sourceSegments.push(i)}}poly.push(def.closed?poly[0]:ps[n-1]);let rr={...def,poly,length:0,edges:[]};routes.push(rr);for(let i=0;i<poly.length-1;i++){let a=poly[i],b=poly[i+1],dx=b[0]-a[0],dd=b[1]-a[1],len=Math.hypot(dx,dd);if(len<.1)continue;let prev=poly[Math.max(0,i-1)],next=poly[Math.min(poly.length-1,i+2)],aDx=b[0]-prev[0],aDd=b[1]-prev[1],bDx=next[0]-a[0],bDd=next[1]-a[1],an=Math.hypot(aDx,aDd)||1,bn=Math.hypot(bDx,bDd)||1;let e={a,b,dx,dd,len,len2:len*len,route:rr,type:def.dirtSegments?.includes(sourceSegments[i])?'enduro':def.type,sourceSegment:sourceSegments[i],width:def.width||(def.type==='road'?4.2:2.55),ya:rawH(...a),yb:rawH(...b),offset:total,n0:[aDd/an,-aDx/an],n1:[bDd/bn,-bDx/bn]};total+=len;routeEdges.push(e);rr.edges.push(e);for(let ix=cell(Math.min(a[0],b[0])-30,EDGE_CELL);ix<=cell(Math.max(a[0],b[0])+30,EDGE_CELL);ix++)for(let id=cell(Math.min(a[1],b[1])-30,EDGE_CELL);id<=cell(Math.max(a[1],b[1])+30,EDGE_CELL);id++){let k=gridKey(ix,id);if(!roadIndex.has(k))roadIndex.set(k,[]);roadIndex.get(k).push(e)}}rr.length=total;
 if(def.dirtSegments?.length){
  rr.dirtRanges=[];let current=null;
  for(let e of rr.edges){
   if(e.type==='enduro'){if(!current){current=[e.offset,e.offset+e.len];rr.dirtRanges.push(current)}else current[1]=e.offset+e.len;}
   else current=null;
  }
  // The ramp is set in the middle of a chosen dirt segment, far from transitions.
  rr.jumps=(def.jumpSegments||[]).flatMap(i=>{let seg=rr.edges.filter(e=>e.sourceSegment===i&&e.type==='enduro');if(!seg.length)return [];let a=seg[0].offset,b=seg.at(-1).offset+seg.at(-1).len;return b-a>35?[[(a+b)/2,.48,4.2,8.5]]:[]});
 }
}}
prepareRoutes();
function routeSample(r,offset){offset=clamp(offset,0,r.length);let ee=r.edges||routeEdges.filter(e=>e.route===r);let lo=0,hi=ee.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(ee[mid].offset+ee[mid].len>=offset-1e-6)hi=mid;else lo=mid+1}let e=ee[lo],t=clamp((offset-e.offset)/e.len,0,1);return {x:lerp(e.a[0],e.b[0],t),d:lerp(e.a[1],e.b[1],t),heading:Math.atan2(e.dx,e.dd),e,t,offset}}
const enduroCourses=routes.filter(r=>Number.isInteger(r.course)).map(r=>{
 r.edges=routeEdges.filter(e=>e.route===r);
 // Keep the timed start off the connecting route, and use frequent ordered gates.
 const startOffset=8,spacing=28,checkpoints=[];
 for(let a=startOffset+spacing;a<r.length+startOffset-8;a+=spacing){const p=routeSample(r,a%r.length);checkpoints.push({...p,name:'Passage '+(checkpoints.length+1),radius:r.width+2.2})}
 const start=routeSample(r,startOffset);checkpoints.push({...start,name:'Arrivée',radius:r.width+2.2});
 const info=[['Accessible','Forêt · bosses douces et courbes'],['Intermédiaire','Ravines · ornières, montées et lacets'],['Difficile','Crêtes · terrain cassant et épingles']][r.course];
 return {r,start,checkpoints,name:r.name,level:info[0],desc:info[1],length:r.length,category:'mixte',key:'enduro_'+r.course,legacy:true};
});
// The existing Route des Vallées becomes a new point-to-point road event;
// no duplicated overlapping asphalt geometry is needed.
function newCourse(r,def=r){
 const startOffset=8,finishOffset=r.closed?startOffset+r.length:r.length-8;
 const spacing=def.spacing,checkpoints=[],radius=r.edges[0].width+(r.type==='road'?3:1.7);
 const wrapOffset=a=>r.closed?a%r.length:a;
 for(let a=startOffset+spacing;a<finishOffset-10;a+=spacing){
  let g=routeSample(r,wrapOffset(a));checkpoints.push({...g,name:'Passage '+(checkpoints.length+1),radius});
 }
 const start=routeSample(r,startOffset),finish=routeSample(r,wrapOffset(finishOffset));
 checkpoints.push({...finish,name:'Arrivée',radius});
 let gain=0,loss=0,last=rawH(start.x,start.d);
 for(let a=startOffset+5;a<=finishOffset;a+=5){let g=routeSample(r,wrapOffset(a)),y=rawH(g.x,g.d);gain+=Math.max(0,y-last);loss+=Math.max(0,last-y);last=y}
 const dirtPct=def.category==='moto-supermot'?Math.round(100*r.edges.filter(e=>e.type!=='road').reduce((n,e)=>n+e.len,0)/r.length):null;
 return {r,start,checkpoints,name:def.name,level:def.level,desc:def.desc,length:finishOffset-startOffset,dirtPct,category:def.category,key:'course_'+def.id,gain:Math.round(gain),loss:Math.round(loss)};
}
enduroCourses.push(newCourse(routes.find(r=>r.name==='Route des Vallées'),{id:'sprint_vallees',name:'Sprint des Vallées',category:'moto-road',level:'Intermédiaire',desc:'Route ouverte · longues accélérations et virages enchaînés',spacing:45}));
for(let r of routes.filter(r=>r.id))enduroCourses.push(newCourse(r));
let enduroId=0,enduroIndex=0,courseFilter='all';
const courseAllowed=(course,b)=>!!course&&!!b;
const categoryFor=c=>courseCategories.find(x=>x.id===c.category);

function trailRise(e,t,side){
 const a=e.offset+e.len*t,L=e.route.length,q=a/L*TAU,k=e.route.difficulty||1,w=e.width,u=clamp(side/w,-1,1);
 // Integer periods keep closed-loop geometry continuous at the start / finish.
 const n=Math.max(1,Math.round(L/14)),m=Math.max(1,Math.round(L/31));
 let rollers=(.07+k*.055)*Math.pow(.5+.5*Math.sin(q*n+.7),2)*(.55+.45*Math.sin(q*m+1.5)**2);
 let bump=(.11+k*.10)*Math.pow(.5+.5*Math.sin(q*Math.round(L/22)-.9),7);
 let rib=(k*.016)*Math.sin(q*Math.round(L/5)+u*2.7);
 let rut=(.024+k*.016)*Math.exp(-((u/.23)**2))*(.6+.4*Math.sin(q*Math.round(L/17))**2);
 let berm=(.045+k*.028)*Math.pow(Math.abs(u),3.0);
 if(e.route.profile==='mx'){rollers*=1.45;bump*=1.35;berm*=1.5}
 else if(e.route.profile==='rally'){rollers*=.55;bump*=.38;rib*=.65;rut*=.55}
 else if(e.route.profile==='xc'){rollers*=.60;bump*=.58;rut*=.55}
 else if(e.route.profile==='dh'){rollers*=.80;bump*=.75;berm*=1.30}
 else if(e.route.profile==='supermot'){rollers*=.36;bump*=.29;rib*=.55;rut*=.35;berm*=.55}
 let ramp=0,rampMask=0;
 for(let j of e.route.jumps||[]){const [at,height,rise,down]=j,delta=a-at;
  if(delta>=-rise-.9&&delta<=down+.9){
   rampMask=Math.max(rampMask,smooth(-rise-.9,-rise+.4,delta)*(1-smooth(down-.4,down+.9,delta)));
   if(delta>=-rise&&delta<=down){
    const t=delta<0?1+delta/rise:1-delta/down;
    ramp=Math.max(ramp,height*(delta<0?clamp(t,0,1)**2:Math.pow(Math.sin(clamp(t,0,1)*PI/2),2)));
   }
  }
 }
 // The broad face is smooth under load; fine ruts/rollers fade into it.
 let rise=(.31+((rollers+bump+rib-rut)*(1-rampMask*.93))+berm+ramp*(1-smooth(.72,1.0,Math.abs(u))))*(1-smooth(.94,1.12,Math.abs(side)/w));
 if(e.route.dirtRanges){const range=e.route.dirtRanges.find(([b,z])=>a>=b-1e-5&&a<=z+1e-5);let blend=range?smooth(0,8,Math.min(a-range[0],range[1]-a)):0;rise=lerp(.28*(1-smooth(1,1.12,Math.abs(side)/w)),rise,blend);}
 return rise;
}
function signedSide(near,x,d){return ((x-near.x)*near.e.dd-(d-near.d)*near.e.dx)/near.e.len}

function edgeProject(e,x,d){let t=clamp(((x-e.a[0])*e.dx+(d-e.a[1])*e.dd)/e.len2,0,1),xx=e.a[0]+e.dx*t,dd=e.a[1]+e.dd*t;return {e,t,x:xx,d:dd,dist2:sq(x-xx)+sq(d-dd)}}
function nearestRoute(x,d,far=false){let list=far?routeEdges:(roadIndex.get(gridKey(cell(x,EDGE_CELL),cell(d,EDGE_CELL)))||[]),best=null,rank=Infinity;for(let e of list){let t=clamp(((x-e.a[0])*e.dx+(d-e.a[1])*e.dd)/e.len2,0,1),xx=e.a[0]+e.dx*t,dd=e.a[1]+e.dd*t,dist2=sq(x-xx)+sq(d-dd),r=dist2-(e.type==='road'&&!e.route.dirtRanges&&!e.route.access?1.0:0)-(e.route.category==='moto-supermot'?.25:0);if(r<rank){rank=r;best={e,t,x:xx,d:dd,dist2}}}if(best)best.dist=Math.sqrt(best.dist2);return best}
function h(x,d){let base=rawH(x,d),near=nearestRoute(x,d);if(!near||near.dist>17)return base;let y=lerp(near.e.ya,near.e.yb,near.t),w=near.e.width;return lerp(y,base,smooth(w+1,w+11,near.dist))}
function roadHeight(x,d){let near=nearestRoute(x,d);if(!near)return 0;let w=near.e.width;
 if(near.e.type==='enduro'&&near.dist<w*1.12)return trailRise(near.e,near.t,signedSide(near,x,d));
 if(near.dist<w)return near.e.type==='road'?.28:.30;if(near.dist<w+1.4)return .15*(1-smooth(w,w+1.4,near.dist));return 0}
function contactHeight(x,d){return h(x,d)+roadHeight(x,d)}
function surfaceAt(x,d){let near=nearestRoute(x,d);if(near&&near.dist<=near.e.width)return near.e.type==='road'?'ASPHALTE':'TERRE';let y=rawH(x,d);if(y<.15)return 'EAU';if(y<2.7)return 'SABLE';return 'HERBE'}
function groundColor(x,d){let y=rawH(x,d),edge=islandEdge(x,d);if(y<.2)return hex('356664');if(y<3.0||edge<.02)return lerpVec(hex('b6a378'),hex('e0cc9e'),noise(x/24,d/24));let a=noise(x/21,d/21),b=noise(x/65,d/65),forest=smooth(.2,.8,noise(x/210+4,d/210-4));let c=lerpVec(hex('365b37'),hex('78964e'),b);c=lerpVec(c,hex('345b32'),forest*.44);return mul(c,lerp(.90,1.10,a))}
function terrainNormal(x,d){return unit([h(x-1,d)-h(x+1,d),2,h(x,d+1)-h(x,d-1)])}
const pos=(x,d,y=0)=>[x,h(x,d)+y,-d],chunks=new Map(),coarse=new Map();const asphalt=hex('545c5c'),asphaltEdge=hex('a49f86'),dirt=hex('9e7447'),dry=hex('c5a475'),line=hex('e8e4c9');
// A route segment is a continuous strip; global samples follow the same road height as contact physics.
function roadRibbon(m,e,left,right,col,lift,mat=1,t0=0,t1=1){let nx=e.dd/e.len,nd=-e.dx/e.len;function p(t,side){let x=lerp(e.a[0],e.b[0],t)+lerp(e.n0[0],e.n1[0],t)*side,d=lerp(e.a[1],e.b[1],t)+lerp(e.n0[1],e.n1[1],t)*side;return [x,lerp(e.ya,e.yb,t)+lift,-d]}m.quad(p(t0,left),p(t0,right),p(t1,right),p(t1,left),col,mat)}
function lerpVec(a,b,t){return a.map((q,i)=>lerp(q,b[i],t))}
function palm(m,x,d,s){tileObstacles.push({x,d,r:.19*s});let base=pos(x,d),top=add(base,[rand(-.65,.65)*s,s*5.7,rand(-.7,.7)*s]),mid=lerpVec(base,top,.51),bark=hex('8f8268');mid[0]+=.16*s;m.tube(base,mid,.20*s,.14*s,bark,35,8);m.tube(mid,top,.14*s,.078*s,bark,35,8);for(let i=0;i<9;i++){let t=(i+1)/11,p=lerpVec(base,top,t);m.tube(p,add(p,[0,.025*s,0]),lerp(.19,.10,t)*s,lerp(.19,.10,t)*s,hex('766d54'),35,8)}for(let i=0;i<9;i++){let theta=i*TAU/9+rand(-.13,.13),len=rand(2.4,3.8)*s,dir=[Math.cos(theta),0,Math.sin(theta)],ort=[-dir[2],0,dir[0]],prev=top;for(let j=1;j<=6;j++){let t=j/6,cur=add(top,[dir[0]*len*t,s*(.88*Math.sin(PI*t)-1.0*t*t),dir[2]*len*t]),width=s*.54*Math.sin(PI*(t+.035));let cc=hex(i%2?'527b39':'648d43');m.quad(prev,add(prev,mul(ort,width*.70)),add(cur,mul(ort,width)),cur,cc,9);m.quad(prev,cur,add(cur,mul(ort,-width)),add(prev,mul(ort,-width*.7)),mul(cc,.82),9);for(let side of [-1,1]){let tip=add(cur,add(mul(ort,side*width*1.1),[0,-.17*s,0]));m.tri(prev,cur,tip,mul(cc,.93),9)}prev=cur}}}
function tree(m,x,d,s){tileObstacles.push({x,d,r:.27*s});let p=pos(x,d);m.tube(p,add(p,[.08*s,3.7*s,.12*s]),.22*s,.085*s,hex('75634a'),31,8);let shades=['254c34','356340','426b3e','527c46','648b47'];for(let i=0;i<5;i++){let off=i?rand(-1.45,1.45)*s:0,zz=i?rand(-1.38,1.38)*s:0,yy=(3.2+rand(-.3,1.3))*s;if(i<4)m.tube(add(p,[0,2.1*s,0]),add(p,[off,yy,zz]),.066*s,.025*s,hex('75634a'),31,6);m.ellipsoid(p[0]+off,p[1]+yy,p[2]+zz,rand(.85,1.55)*s,rand(.83,1.44)*s,rand(.86,1.5)*s,hex(shades[Math.floor(rand(0,shades.length))]),9,8,4)}}
function shrub(m,x,d,s){let p=pos(x,d);for(let i=0;i<3;i++){let c=hex(i%2?'6d8b42':'426d37');m.ellipsoid(p[0]+rand(-.32,.32)*s,p[1]+.36*s,p[2]+rand(-.32,.32)*s,.62*s,.54*s,.67*s,c,9,6,4)}}
function fern(m,x,d,s){let p=pos(x,d,.07);for(let j=0;j<7;j++){let t=j*TAU/7,dir=[Math.cos(t),0,Math.sin(t)],ort=[-dir[2],0,dir[0]],tip=add(p,[dir[0]*s,.32*s,dir[2]*s]),mid=add(p,[dir[0]*s*.48,.6*s,dir[2]*s*.48]),c=hex(j%2?'81a550':'54833f');m.tri(p,add(mid,mul(ort,.13*s)),tip,c,9);m.tri(p,tip,add(mid,mul(ort,-.13*s)),mul(c,.8),9)}}
function rock(m,x,d,s){let p=pos(x,d,.1),rx=rand(.38,1.4)*s,ry=rand(.28,.65)*s,rz=rand(.42,.95)*s;m.ellipsoid(p[0],p[1],p[2],rx,ry,rz,hex('828579'),32,8,5);tileObstacles.push({x,d,r:Math.max(rx,rz)*.85,height:ry+.1,rock:true})}
function house(m,x,d,w,l,color){let y=h(x,d),z=-d,ht=3.0; m.box(x,y+ht/2,z,w,ht,l,color,29);m.box(x,y+.13,z,w+.14,.26,l+.14,hex('b5b39a'),29);let roof=hex('6b7770');if(color[0]>.5)roof=hex('985e45');let a=[x-w/2-.23,y+ht,z-l/2-.25],b=[x+w/2+.23,y+ht,z-l/2-.25],c=[x+w/2+.23,y+ht,z+l/2+.25],e=[x-w/2-.23,y+ht,z+l/2+.25],r0=[x,y+ht+1.35,z-l/2-.25],r1=[x,y+ht+1.35,z+l/2+.25];m.quad(a,r0,r1,e,roof,30);m.quad(r0,b,c,r1,roof,30);m.tri(a,b,r0,color,29);m.tri(e,r1,c,color,29);m.box(x,y+1.08,z+l/2+.02,.78,2.1,.035,hex('405956'),3);for(let side of [-1,1]){m.box(x+side*w*.30,y+1.72,z+l/2+.035,.72,.92,.035,hex('31585a'),3);m.box(x+side*w*.30,y+1.72,z+l/2+.068,.025,.90,.02,hex('e8e2c6'));m.box(x+side*w*.30,y+1.72,z+l/2+.068,.72,.026,.02,hex('e8e2c6'));m.box(x+side*w*.30,y+2.25,z+l/2+.05,.86,.12,.28,roof)}for(let side of [-1,1]){const xx=x+side*w*.30;for(let j of [-1,1]){m.box(xx+j*.48,y+1.72,z+l/2+.065,.18,.98,.07,hex('6b9187'),1);for(let sl=0;sl<4;sl++)m.box(xx+j*.48,y+1.36+sl*.23,z+l/2+.108,.17,.024,.02,hex('d4d7b8'),1)}m.box(xx,y+1.18,z+l/2+.12,.93,.10,.26,hex('d5c9a9'),1)}m.box(x,y+.10,z+l/2+.48,1.30,.20,.88,hex('b5b39a'),29);m.box(x,y+2.55,z+l/2+.47,w*.68,.12,1.08,roof,30);for(let j of [-1,1])m.box(x+j*w*.29,y+1.29,z+l/2+.90,.08,2.52,.08,hex('e8dfc7'),1);tileObstacles.push({x,d,r:Math.hypot(w/2,l/2)*.80})}
function sign(m,x,d,col){let y=h(x,d),z=-d;m.tube([x,y,z],[x,y+2.9,z],.05,.05,hex('b0b6aa'),3,8);m.box(x,y+2.50,z,1.12,.60,.09,col,0);m.box(x,y+2.5,z+.053,.62,.06,.02,hex('e8efc9'),4)}
function pointLandmark(m,i,p){let x=p.x,d=p.d,y=h(x,d),z=-d;sign(m,x+7,d,hex('2e6550'));switch(i){case 0: // Port garage and parking, with an open bay facing the road.
  m.box(x+24,y+1.75,z,14,3.5,10,hex('d4d8c8'),29);m.box(x+24,y+3.68,z,15,.36,11,hex('405353'),30);m.box(x+17.0,y+1.4,z, .10,2.8,7.2,hex('283e40'),3);m.box(x+16.9,y+3.0,z, .20,.58,9.0,hex('72964d'),3);m.box(x+24,y+.13,z+9,16,.22,6,hex('9b9e8d'),1);for(let k=0;k<4;k++)house(m,x-30-k*9,d-13,6.6,5.4,hex(k%2?'b7c8b3':'d8c8a9'));tileObstacles.push({x:x+24,d,r:7});break;
 case 1:for(let k=0;k<8;k++)palm(m,x-18+k*5,d+13,1.10);for(let k=0;k<3;k++){let xx=x-25+k*8,zz=z+12;m.tube([xx,y,zz],[xx,y+2.2,zz],.05,.05,hex('b8a47f'),1,8);m.tube([xx,y+2.15,zz],[xx,y+2.8,zz],1.7,.12,hex('e6bd77'),1,18)}break;
 case 2: {let xx=x-16,yy=h(xx,d),zz=z;for(let k=0;k<8;k++)m.tube([xx,yy+k*2,zz],[xx,yy+(k+1)*2,zz],lerp(2.0,1.30,k/8),lerp(2.0,1.30,(k+1)/8),hex(k%2?'e2e1cf':'b74838'),1,24);m.tube([xx,yy+16,zz],[xx,yy+17,zz],1.75,1.75,hex('373d3c'),3,18);m.tube([xx,yy+17,zz],[xx,yy+19,zz],1.2,1.2,hex('9fccc2'),3,18);m.tube([xx,yy+19,zz],[xx,yy+20.4,zz],1.55,.1,hex('ae5548'),1,18);tileObstacles.push({x:xx,d,r:2.0});break}
 case 3:for(let k=0;k<8;k++)palm(m,x-20+k*6,d+20,rand(1.0,1.4));house(m,x+18,d-12,7,5,hex('d9d6b7'));break;
 case 4:m.box(x+18,y+.8,z,1.0,1.6,1.0,hex('c9ccae'),1);m.tube([x+18,y+1.6,z],[x+18,y+13,z],.12,.12,hex('d7d1b3'),3,10);m.box(x+19.2,y+11.5,z,2.2,1.4,.05,hex('d4ea9b'),4);break;
 case 5:for(let k=0;k<7;k++){let xx=x+(k%2?1:-1)*(20+Math.floor(k/2)*9),dd=d+rand(-28,28);house(m,xx,dd,rand(5.5,7.9),rand(5.8,8.0),hex(['e1ba91','c3d6c6','dca4a0','e0d9b7'][k%4]))}break;
 case 6:case 8: {let xx=x+13,yy=h(xx,d);m.box(xx,yy+.15,z,12,.3,7,hex('aa9a73'),1);for(let k=0;k<6;k++){let x1=xx-5+k*2;m.box(x1,yy+.9,z-3,.12,1.5,.12,hex('b5a078'),1)}m.box(xx,yy+1.45,z-3,11,.12,.12,hex('b5a078'),1);break}
 case 7:for(let k=0;k<5;k++)tree(m,x+15+k*5,d+8,1.3);house(m,x-16,d-13,5,5,hex('b2c3ad'));break;
 case 12:case 13:v10Village(m,i,p);break;case 14:v10StuntProps(m,p);break;
 }}
// Water plane; the shader gives it a separate animated material.
const waterMesh=(()=>{let m=new Mesh();m.quad([-2800,.05,2800],[2800,.05,2800],[2800,.05,-2800],[-2800,.05,-2800],hex('237b85'),7);return m.upload()})();
function tileEdges(x0,d0){let a=[];for(let e of routeEdges){let mx=(e.a[0]+e.b[0])*.5,md=(e.a[1]+e.b[1])*.5;if(mx>=x0&&mx<x0+CH&&md>=d0&&md<d0+CH)a.push(e)}return a}
function terrainTile(tx,td,step){let x0=tx*CH,d0=td*CH,m=new Mesh(),n=CH/step,grid=[];for(let j=0;j<=n;j++){let row=[];for(let i=0;i<=n;i++){let x=x0+i*step,d=d0+j*step;row.push([pos(x,d),terrainNormal(x,d),groundColor(x,d)])}grid.push(row)}for(let j=0;j<n;j++)for(let i=0;i<n;i++){let a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];for(let q of [a,b,c,a,c,d])m.vert(...q,22)}return m.upload()}
function enduroRibbon(mesh,e){
 const w=e.width,bands=[-1,-.84,-.48,-.30,-.14,0,.14,.30,.48,.84,1];
 for(let j=0;j<bands.length-1;j++){
  const u=bands[j],v=bands[j+1],m=(u+v)*.5;
  let tone=mul(dirt,Math.abs(m)>.82?.93:Math.abs(m)<.16?.84:Math.abs(m)<.49?.95:1.10);
  const p=(t,a)=>{let nx=lerp(e.n0[0],e.n1[0],t),nd=lerp(e.n0[1],e.n1[1],t),side=w*a;return [lerp(e.a[0],e.b[0],t)+nx*side,lerp(e.ya,e.yb,t)+trailRise(e,t,side)+.013,-(lerp(e.a[1],e.b[1],t)+nd*side)]}
  const finer=(e.route.jumps||[]).some(j=>e.offset+e.len>=j[0]-j[2]-1&&e.offset<=j[0]+j[3]+1);
  const steps=finer?Math.ceil(e.len/.40):1;
  for(let n=0;n<steps;n++){const a=n/steps,b=(n+1)/steps;mesh.quad(p(a,u),p(a,v),p(b,v),p(b,u),tone,24);}
 }
}
function coarseRoadTile(tx,td){let m=new Mesh();for(let e of tileEdges(tx*CH,td*CH)){
 if(e.type==='enduro')enduroRibbon(m,e);else roadRibbon(m,e,-e.width,e.width,e.type==='road'?asphalt:dirt,.34,e.type==='road'?23:24);
 }return m.upload()}
function grassTuft(m,x,d,s){
 const p=pos(x,d,.013),base=groundColor(x,d);
 for(let j=0;j<5;j++){const a=rand(0,TAU),r=rand(.03,.15)*s,dy=rand(.10,.29)*s,dx=Math.cos(a),dz=Math.sin(a),w=.016*s;
 const co=mul(base,rand(.87,1.48)),tip=[p[0]+dx*r,p[1]+dy,p[2]+dz*r];
 m.tri([p[0]-dz*w,p[1],p[2]+dx*w],[p[0]+dz*w,p[1],p[2]-dx*w],tip,co,9)}
}
function markerPost(m,g,side,finish=false,category='mixte'){
 const e=g.e,w=e.width+.43,x=g.x+Math.cos(g.heading)*side*w,d=g.d-Math.sin(g.heading)*side*w,y=h(x,d)+roadHeight(x,d),z=-d;
 const color=finish?hex('e8ebd3'):hex((courseCategories.find(c=>c.id===category)?.color||'#e9a43c').slice(1));
 m.box(x,y+.51,z,.10,1.02,.10,hex('343c35'),1);
 m.box(x,y+.70,z,.135,.39,.135,color,4);
 m.box(x,y+.95,z,.14,.12,.14,hex('e4e6d5'),4);
 // Little directional flag, visible from the path.
 m.box(x,y+1.08,z,.27,.15,.045,color,4,g.heading);
}
function createNear(tx,td){let key=gridKey(tx,td);if(chunks.has(key))return chunks.get(key);let x0=tx*CH,d0=td*CH,props=new Mesh(),roads=new Mesh();tileObstacles=[];let oldSeed=seed;seed=((tx+300)*19349663^(td+300)*83492791)>>>0;for(let e of tileEdges(x0,d0)){let w=e.width;if(e.type==='road'){roadRibbon(roads,e,-w-.65,w+.65,asphaltEdge,.18,25);roadRibbon(roads,e,-w,w,asphalt,.285,23);roadRibbon(roads,e,-w+.22,-w+.30,line,.31,26);roadRibbon(roads,e,w-.30,w-.22,line,.31,26);if(!e.route.track){for(let start=Math.floor(e.offset/10)*10;start<e.offset+e.len;start+=10){const a=Math.max(start,e.offset),b=Math.min(start+4,e.offset+e.len);if(b>a)roadRibbon(roads,e,-.055,.055,line,.31,26,(a-e.offset)/e.len,(b-e.offset)/e.len)}}if(e.route.id==='gp_cap'||e.route.category==='moto-supermot'){let curb=hex(Math.floor(e.offset/5)%2?'d7d9d2':'b74237');for(let side of [-1,1])roadRibbon(roads,e,side<0?-w-.32:w-.22,side<0?-w+.22:w+.32,curb,.32,26)}if(Math.floor(e.offset/25)!==Math.floor((e.offset+e.len)/25)){let xx=e.a[0]+e.dd/e.len*(w+1.3),dd=e.a[1]-e.dx/e.len*(w+1.3),yy=h(xx,dd);props.box(xx,yy+.38,-dd,.10,.76,.10,hex('e4e6d5'));props.box(xx,yy+.67,-dd,.115,.09,.115,hex('414946'))}}else if(e.type==='enduro'){enduroRibbon(roads,e)}else{
 roadRibbon(roads,e,-w,w,dirt,.30,24);roadRibbon(roads,e,-w,-w+.24,mul(dirt,.90),.306,24);roadRibbon(roads,e,w-.24,w,mul(dirt,.90),.306,24);
 roadRibbon(roads,e,-.99,-.48,mul(dirt,.87),.315,24);roadRibbon(roads,e,.48,.99,mul(dirt,.87),.315,24);
 }}
 // Dense roadside clusters and distributed tropical vegetation; deterministic per tile.
 for(let k=0;k<115;k++){let x=rand(x0,x0+CH),d=rand(d0,d0+CH),near=nearestRoute(x,d),y=rawH(x,d);if(y<1.6||(near&&near.dist<near.e.width+2.4)||POIS.some(p=>Math.hypot(x-p.x,d-p.d)<32))continue;let s=rand(.75,1.45),close=near&&near.dist<65,forest=noise(x/140,d/140);if(k<32&&(close||forest>.47)){if(y<8||random()<.34)palm(props,x,d,s);else tree(props,x,d,s)}else if(k<64)shrub(props,x,d,s);else if(k<101)fern(props,x,d,s);else if(random()<.36)rock(props,x,d,s)}
 for(let e of tileEdges(x0,d0)){if(e.type!=='road'||Math.floor(e.offset/41)===Math.floor((e.offset+e.len)/41))continue;for(let side of [-1,1]){let distance=rand(8,15),x=e.a[0]+e.dd/e.len*side*distance,d=e.a[1]-e.dx/e.len*side*distance;if(rawH(x,d)<2.5||POIS.some(p=>Math.hypot(x-p.x,d-p.d)<28))continue;let near=nearestRoute(x,d);if(near&&near.dist<near.e.width+3)continue;if(random()<.65)palm(props,x,d,rand(.75,1.35));else tree(props,x,d,rand(.75,1.35))}}
 // Small vegetation hugs verges, with larger grass clumps in nearby terrain.
 for(let e of tileEdges(x0,d0)){
  let interval=e.type==='enduro'?9:18;
  if(Math.floor(e.offset/interval)===Math.floor((e.offset+e.len)/interval))continue;
  for(let side of [-1,1])for(let q=0;q<4;q++){let dist=e.width+rand(.75,2.4),t=rand(0,1),x=lerp(e.a[0],e.b[0],t)+e.dd/e.len*dist*side,d=lerp(e.a[1],e.b[1],t)-e.dx/e.len*dist*side,near=nearestRoute(x,d);if(rawH(x,d)>3&&(!near||near.dist>near.e.width+.5))grassTuft(props,x,d,rand(.7,1.45))}
  if(e.type==='enduro'&&e.route.difficulty>1){let t=rand(0,1),side=(random()<.5?-1:1)*rand(e.width*.62,e.width*.88),x=lerp(e.a[0],e.b[0],t)+e.dd/e.len*side,d=lerp(e.a[1],e.b[1],t)-e.dx/e.len*side,y=contactHeight(x,d),r=rand(.055,.16)*e.route.difficulty/2;props.ellipsoid(x,y+.035,-d,r,.05+rand(0,.045),r*.75,hex('857c65'),1,6,3)}
 }
 for(let q=0;q<120;q++){let x=rand(x0,x0+CH),d=rand(d0,d0+CH),near=nearestRoute(x,d);if(rawH(x,d)>3&&(!near||near.dist>near.e.width+1))grassTuft(props,x,d,rand(.65,1.5))}
 for(let c of enduroCourses){let gates=[c.start,...c.checkpoints.slice(0,c.r.closed?-1:undefined)];for(let g of gates)if(g.x>=x0&&g.x<x0+CH&&g.d>=d0&&g.d<d0+CH){
  const lineGate=g===c.start||g.name==='Arrivée';for(let side of [-1,1])markerPost(props,g,side,lineGate,c.category);
  if(!c.legacy&&lineGate&&c.r.type==='road'){
   const w=g.e.width,nx=Math.cos(g.heading),nd=-Math.sin(g.heading),fx=Math.sin(g.heading),fd=Math.cos(g.heading);
   const p=(u,v)=>{let x=g.x+nx*u+fx*v,d=g.d+nd*u+fd*v;return [x,contactHeight(x,d)+.04,-d]};
   for(let j=0;j<12;j++)for(let row=0;row<2;row++){let a=-w+.25+(2*w-.5)*j/12,b=-w+.25+(2*w-.5)*(j+1)/12,v=-.5+row*.5;roads.quad(p(a,v),p(b,v),p(b,v+.5),p(a,v+.5),hex((j+row)%2?'303838':'e7e5d4'),26)}
  }
 }}
 for(let i=0;i<POIS.length;i++){let p=POIS[i];if(p.x>=x0&&p.x<x0+CH&&p.d>=d0&&p.d<d0+CH)pointLandmark(props,i,p)}
 seed=oldSeed;let tile={tx,td,x0,d0,ground:terrainTile(tx,td,8),roads:roads.upload(),props:props.upload(),obstacles:tileObstacles};chunks.set(key,tile);return tile}
function refreshObstacles(x,d){let ix=cell(x,CH),id=cell(d,CH);obstacles=[];for(let dx=-1;dx<=1;dx++)for(let dd=-1;dd<=1;dd++){let t=chunks.get(gridKey(ix+dx,id+dd));if(t)obstacles.push(...t.obstacles)}}
let streamCenter='';function streamWorld(x,d){let tx=cell(x,CH),td=cell(d,CH),key=gridKey(tx,td);if(!chunks.has(key)&&rawH(x,d)>.0)createNear(tx,td);let wanted=[];for(let dx=-2;dx<=2;dx++)for(let dd=-2;dd<=2;dd++){let xx=tx+dx,dt=td+dd,k=gridKey(xx,dt);if(Math.abs(xx*CH+CH/2)>WORLD.maxX+CH||Math.abs(dt*CH+CH/2)>WORLD.maxD+CH)continue;if(!chunks.has(k))wanted.push([xx,dt,dx*dx+dd*dd])}wanted.sort((a,b)=>a[2]-b[2]);if(wanted.length){createNear(wanted[0][0],wanted[0][1]);refreshObstacles(x,d)}if(streamCenter!==key){streamCenter=key;for(let [k,t] of chunks){if(Math.abs(t.tx-tx)>2||Math.abs(t.td-td)>2){for(let mesh of [t.ground,t.roads,t.props])gl.deleteBuffer(mesh.buffer);chunks.delete(k)}}refreshObstacles(x,d)}}
async function buildWorld(){// Low-detail background tiles are small, near tiles stream as the player travels.
 let total=0;for(let tx=cell(WORLD.minX,CH);tx<cell(WORLD.maxX,CH);tx++){for(let td=cell(WORLD.minD,CH);td<cell(WORLD.maxD,CH);td++){coarse.set(gridKey(tx,td),{tx,td,ground:terrainTile(tx,td,24),roads:coarseRoadTile(tx,td)});total++;if(total%28===0){$('loadState').textContent='Préparation de l’île… '+Math.round(total/224*78)+' %';await new Promise(r=>setTimeout(r,0))}}}let tx=cell(SPAWN.x,CH),td=cell(SPAWN.d,CH);for(let dx=-1;dx<=1;dx++)for(let dd=-1;dd<=1;dd++){createNear(tx+dx,td+dd);await new Promise(r=>setTimeout(r,0))}refreshObstacles(SPAWN.x,SPAWN.d)}
function drawWorld(x,d){draw(waterMesh);let r=quality===1?950:1420;for(let [k,t] of coarse){let dx=t.tx*CH+CH/2-x,dd=t.td*CH+CH/2-d;if(dx*dx+dd*dd>r*r)continue;let near=chunks.get(k);draw(near?near.ground:t.ground);draw(near?near.roads:t.roads)}for(let t of chunks.values()){let dx=t.tx*CH+CH/2-x,dd=t.td*CH+CH/2-d;if(dx*dx+dd*dd<540*540)draw(t.props)}}
const enduroTargetMesh=(()=>{let m=new Mesh();m.box(0,.55,0,.10,1.10,.10,hex('d8fd79'),4);m.box(0,1.05,0,.19,.15,.19,hex('eafa9b'),4);return m.upload()})();
const white=hex('e8e5d7'),black=hex('202824'),rubber=hex('1b201e'),metal=hex('b1b9b9'),darkMetal=hex('4b5656'),gold=hex('b9a16e'),glass=hex('97c1c3'),red=hex('cb443b'),orange=hex('f0a74c'),jacket=hex('354e47'),pants=hex('353d3c'),helmet=hex('e2ded1');
// Reference models identified in the user's photographs; specifications and physics are indicative.
MODEL_DATA[9]=TRACER10_DATA;
MODEL_DATA[11]=DUCATI_DATA;
const smMeta={...HONDA_DATA.meta,frontAxle:[0,HONDA_DATA.meta.rF,-.76],rearAxle:[0,HONDA_DATA.meta.rR,.76]};
MODEL_DATA[10]={...HONDA_DATA,meta:smMeta,parts:HONDA_DATA.parts.filter(p=>p.group!=='fw'&&p.group!=='rw'&&!(p.group==='body'&&HONDA_DATA.mats[p.mat]?.name==='FORK')).map(p=>p.group==='front'&&HONDA_DATA.mats[p.mat]?.name==='FENDERS'?{...p,group:'smFender'}:p)};
const smRearSag=.040,smRearAngle=-Math.atan2(smRearSag,.76-smMeta.pivot[2]),smRestRearY=smMeta.pivot[1]+(smMeta.rearAxle[1]-smMeta.pivot[1])*Math.cos(smRearAngle)-(smMeta.rearAxle[2]-smMeta.pivot[2])*Math.sin(smRearAngle),smFrontSag=.300-.306+smRestRearY-smMeta.frontAxle[1];
const BIKES=[
 {name:'TÉNÉRÉ',label:'Ténéré 700',num:'700',reference:'Yamaha Ténéré 700',cc:689,mass:208,travelF:210,travelR:200,width:.89,body:'1456c8',trim:'226fe1',accent:'d8e6e8',rim:'1857c4',fork:'343d42',desc:'Inspirée de la Yamaha Ténéré 700 bleue · trail polyvalent, roues à rayons et selle longue.',power:54,drive:6.5,top:48.6,grip:1.04,spring:105,damping:14,steer:1.06,lift:1.02,kind:0,rF:.351,rR:.333,rimF:.267,rimR:.229,tyreF:.090,tyreR:.145,seat:.875,peg:.405,barY:1.135,dashY:1.103,dashZ:-.416},
 {name:'790',label:'KTM 790 Adventure R Rally',num:'RALLY',reference:'KTM 790 Adventure R Rally (2020)',cc:799,mass:202,travelF:270,travelR:270,width:.94,body:'ed6814',trim:'e98630',accent:'e6e4da',rim:'343e43',fork:'b9c3c4',desc:'KTM 790 Adventure R Rally · carrosserie scannée, mécanique reconstruite.',power:70,drive:7.25,top:51,grip:1.13,spring:91,damping:13,steer:1.10,lift:1.15,kind:1,rF:MODEL_DATA[1].meta.rF,rR:MODEL_DATA[1].meta.rR,rimF:.267,rimR:.229,tyreF:.090,tyreR:.145,seat:.91,peg:.42,barY:1.18,dashY:1.12,dashZ:-.43,imported:true,scan:true,hybrid:true},
 {name:'R 1200',label:'BMW R 1200 GS',num:'GS',reference:'BMW R 1200 GS',cc:1170,mass:238,travelF:190,travelR:200,width:1.07,body:'303a43',trim:'c2c7cb',accent:'c5cbcd',rim:'344045',fork:'89989d',desc:'BMW R 1200 GS · carrosserie scannée, mécanique reconstruite.',power:92,drive:7.8,top:55,grip:.99,spring:125,damping:16,steer:.91,lift:.88,kind:2,rF:MODEL_DATA[2].meta.rF,rR:MODEL_DATA[2].meta.rR,rimF:.2413,rimR:.2159,tyreF:.12,tyreR:.17,seat:.89,peg:.385,barY:1.14,dashY:1.095,dashZ:-.43,imported:true,scan:true,hybrid:true},
 {name:'TRACER',label:'Yamaha Tracer 9',num:'9',reference:'Yamaha Tracer 9',cc:890,mass:213,travelF:130,travelR:130,width:.93,body:'304350',trim:'33434d',accent:'d7d9d7',rim:'242e32',fork:'30383c',desc:'Yamaha Tracer 9 · carrosserie scannée, mécanique reconstruite.',power:87.5,drive:7.9,top:57,grip:1.04,spring:148,damping:18,steer:.99,lift:.97,kind:4,rF:MODEL_DATA[3].meta.rF,rR:MODEL_DATA[3].meta.rR,rimF:.2159,rimR:.2159,tyreF:.12,tyreR:.18,seat:.86,peg:.355,barY:1.10,dashY:1.05,dashZ:-.43,imported:true,scan:true,hybrid:true},
 {name:'HONDA',label:'Honda CRF 450',num:'CRF 450',reference:'Honda CRF 450 (2022)',cc:449,mass:112,travelF:310,travelR:310,width:.87,body:'dc262e',trim:'e52d35',accent:'e8e9e6',rim:'293237',fork:'b69d58',desc:'CRF 450 (2022) · modèle 3D texturé, motocross. Réglages du jeu approximatifs.',power:40,drive:8.2,top:39,grip:1.16,spring:81,damping:12,steer:1.24,lift:1.28,kind:3,rF:HONDA_DATA.meta.rF,rR:HONDA_DATA.meta.rR,rimF:.267,rimR:.229,tyreF:.104,tyreR:.142,seat:.995,peg:.414,barY:1.265,dashY:1.173,dashZ:-.438,maxGear:5,imported:true},
 {name:'VTT',label:'VTT Tout-suspendu',num:'TRAIL',reference:'VTT · fichier fahrrad.obj',cc:0,mass:15.5,travelF:160,travelR:140,width:.81,body:'315d54',trim:'283839',accent:'b8d5be',rim:'3b4345',fork:'bfa264',desc:'VTT tout-suspendu · modèle détaillé fourni, pédalage, roue libre et pistes.',power:.47,drive:2.05,top:15.5,grip:1.04,spring:125,damping:15,steer:1.65,lift:1.13,kind:5,mtb:true,imported:true,rF:MODEL_DATA[5].meta.rF,rR:MODEL_DATA[5].meta.rR,wheelbase:MODEL_DATA[5].meta.wheelbase,rimF:.315,rimR:.315,tyreF:.060,tyreR:.060,seat:MODEL_DATA[5].meta.seat[1],peg:.34,barY:MODEL_DATA[5].meta.bar[1],dashY:1,dashZ:-.43,maxGear:12}
,
 {name:'SANTA CRUZ',label:'Santa Cruz V10',num:'V10 DH',reference:'Santa Cruz V10 · Downhill',cc:0,mass:16.8,travelF:203,travelR:208,width:.795,body:'8b9994',trim:'283839',accent:'ff8722',rim:'3b4345',fork:'bfa264',desc:'V10 DH · modélisation détaillée de descente, suspensions longue course et transmission 7 vitesses.',power:.44,drive:1.85,top:16.3,grip:1.10,spring:105,damping:15,steer:1.45,lift:1.03,kind:6,mtb:true,dh:true,imported:true,rF:MODEL_DATA[6].meta.rF,rR:MODEL_DATA[6].meta.rR,wheelbase:MODEL_DATA[6].meta.wheelbase,rimF:.315,rimR:.30,tyreF:.064,tyreR:.064,seat:MODEL_DATA[6].meta.seat[1],peg:.34,barY:MODEL_DATA[6].meta.bar[1],dashY:1,dashZ:-.43,maxGear:7}
,
 {name:'HONDA',label:'Honda CBR650R',num:'CBR650R',reference:'Honda CBR650R · sportive',cc:649,mass:211,travelF:120,travelR:128,width:.75,body:'c51e2d',trim:'232729',accent:'d8d9d4',rim:'25292b',fork:'bd9a57',desc:'CBR650R · quatre cylindres en ligne, carénage rouge et noir, sportive routière.',power:70,drive:7.45,top:61,grip:1.13,spring:170,damping:20,steer:1.02,lift:.88,kind:7,sport:true,imported:true,rF:MODEL_DATA[7].meta.rF,rR:MODEL_DATA[7].meta.rR,wheelbase:MODEL_DATA[7].meta.wheelbase,rimF:.216,rimR:.216,tyreF:.12,tyreR:.18,seat:MODEL_DATA[7].meta.seat[1],peg:MODEL_DATA[7].meta.peg[1],barY:MODEL_DATA[7].meta.bar[1],dashY:.99,dashZ:-.57},
 {name:'ENDURO',label:'Enduro DH',num:'DH',reference:'Enduro bicycle DH · Res1n',cc:0,mass:15.9,travelF:190,travelR:180,width:.80,body:'c6c8c0',trim:'29383b',accent:'e4a048',rim:'343e40',fork:'bca263',desc:'VTT Enduro DH · transmission 10 vitesses, fourche longue course, cadre articulé.',power:.48,drive:2.05,top:16,grip:1.09,spring:112,damping:15,steer:1.55,lift:1.09,kind:8,mtb:true,dh:true,imported:true,rF:MODEL_DATA[8].meta.rF,rR:MODEL_DATA[8].meta.rR,wheelbase:MODEL_DATA[8].meta.wheelbase,rimF:.28,rimR:.28,tyreF:.069,tyreR:.069,seat:MODEL_DATA[8].meta.seat[1],peg:MODEL_DATA[8].meta.crank[1],barY:MODEL_DATA[8].meta.bar[1],dashY:1,dashZ:-.43,maxGear:10},
 {name:'TRACER',label:'Yamaha Tracer 10 Black',num:'10',reference:'Tracer 10 Black · concept original',cc:998,mass:228,travelF:140,travelR:135,width:.99,body:'15191e',trim:'353a40',accent:'bc1f2c',rim:'14171a',fork:'bd9139',desc:'Tracer 10 Black · concept non officiel, quatre cylindres 998 cm³, bulle fumée, jantes à liseré rouge. Caractéristiques simulées.',power:119,drive:8.6,top:69.45,grip:1.10,spring:152,damping:18,steer:1.04,lift:1.08,kind:9,tracer:true,imported:true,rF:TRACER10_DATA.meta.rF,rR:TRACER10_DATA.meta.rR,wheelbase:TRACER10_DATA.meta.wheelbase,rimF:.222,rimR:.222,tyreF:.122,tyreR:.190,seat:TRACER10_DATA.meta.seat[1],peg:TRACER10_DATA.meta.peg[1],barY:TRACER10_DATA.meta.bar[1],dashY:1.218,dashZ:-.387},
 {name:'HONDA',label:'Honda CRF 450 SM',num:'CRF 450 SM',reference:'CRF 450 · préparation supermotard',cc:449,mass:115,travelF:240,travelR:230,width:.87,body:'dc262e',trim:'e52d35',accent:'e8e9e6',rim:'171c20',fork:'b69d58',desc:'Préparation supermotard non officielle · roues 17 pouces, pneus route 120/70 et 150/60, disque avant 320 mm, suspensions abaissées et raffermies. Caractéristiques simulées.',power:40,drive:8.2,top:44.45,grip:1.16,spring:136,damping:17,steer:1.35,lift:1.27,kind:10,supermoto:true,imported:true,rF:.300,rR:.306,rimF:.2159,rimR:.2159,tyreF:.120,tyreR:.150,wheelbase:smMeta.wheelbase||1.52,smFrontSag,smRearSag,seat:.995,peg:.414,barY:1.265,dashY:1.173,dashZ:-.438,maxGear:5},
 {name:'DUCATI',label:'Ducati Hypermotard 950',num:'HYPERMOTARD 950',reference:'Ducati Hypermotard 950 (2019)',cc:937,mass:200,travelF:170,travelR:150,width:.92,body:'c81c2d',trim:'23272b',accent:'bc262c',rim:'24292d',fork:'34383c',desc:'Hypermotard 950 (2019) · bicylindre Testastretta 11°, cadre treillis rouge, monobras et deux échappements sous la selle. Modèle 3D fourni, roues 17 pouces et six rapports.',power:84,drive:8.4,top:61.11,grip:1.14,spring:144,damping:18,steer:1.21,lift:1.19,kind:11,ducati:true,imported:true,rF:DUCATI_DATA.meta.rF,rR:DUCATI_DATA.meta.rR,wheelbase:DUCATI_DATA.meta.wheelbase,rimF:.2159,rimR:.2159,tyreF:.120,tyreR:.180,seat:DUCATI_DATA.meta.seat[1],peg:DUCATI_DATA.meta.peg[1],barY:DUCATI_DATA.meta.bar[1],dashY:1.075,dashZ:-.462}

,
 {name:'TRACE',label:'Trace Aero R',num:'AERO R',reference:'Concept original · carbone aéro',cc:0,mass:7.8,travelF:8,travelR:6,width:.40,body:'872dca',trim:'232529',accent:'e4caff',rim:'23262a',desc:'Vélo route aéro : cadre profilé, cintre intégré, roues carbone hautes et pneus 28 mm.',power:.43,drive:2.1,top:21,grip:1.13,spring:220,damping:20,steer:1.30,lift:.82,kind:12,mtb:true,roadbike:true,rF:.34,rR:.34,rimF:.311,rimR:.311,tyreF:.028,tyreR:.028,wheelbase:1.005,seat:.91,peg:.285,barY:.805,dashY:.81,dashZ:-.48},
 {name:'TRACE',label:'Trace Climb SL',num:'CLIMB SL',reference:'Concept original · grimpeur carbone',cc:0,mass:6.9,travelF:8,travelR:6,width:.40,body:'eae7dd',trim:'252a2d',accent:'ed6a36',rim:'282e31',desc:'Vélo de route léger : tubes fins, roues carbone basses, cassette de montagne et géométrie vive.',power:.44,drive:2.1,top:20,grip:1.12,spring:205,damping:19,steer:1.48,lift:.86,kind:13,mtb:true,roadbike:true,rF:.34,rR:.34,rimF:.311,rimR:.311,tyreF:.028,tyreR:.028,wheelbase:.985,seat:.925,peg:.285,barY:.83,dashY:.83,dashZ:-.48},
 {name:'TRACE',label:'Trace Endurance GT',num:'ENDURANCE GT',reference:'Concept original · endurance',cc:0,mass:8.7,travelF:12,travelR:9,width:.42,body:'326e68',trim:'273339',accent:'d2bd86',rim:'25292b',desc:'Vélo endurance : position relevée, empattement long, pneus 32 mm et bidons pour les sorties longues.',power:.40,drive:2.0,top:19,grip:1.14,spring:185,damping:18,steer:1.26,lift:.83,kind:14,mtb:true,roadbike:true,rF:.344,rR:.344,rimF:.311,rimR:.311,tyreF:.032,tyreR:.032,wheelbase:1.045,seat:.935,peg:.292,barY:.89,dashY:.89,dashZ:-.48}
];
// Transmission tuning. Internal motorcycle ratios follow published manuals;
// effective rolling radii, shift points, resistance and speed caps are tuned
// simulation values (not claims about the exact modeled machine).
const TRANSMISSIONS=[
 {gears:[37/13,34/16,31/19,26/20,24/22,27/28],reduction:77/40*46/15,radius:.331,idle:1250,redline:10000,shift:9100,peak:6500,torque:68,top:185},
 {gears:[37/13,34/17,31/20,28/22,26/24,22/23],reduction:75/39*45/16,radius:.331,idle:1400,redline:10000,shift:9000,peak:6600,torque:88,top:195},
 {gears:[2.438,1.714,1.296,1.059,.943,.848],reduction:1.650*1.061*2.91,radius:.334,idle:1150,redline:9000,shift:7900,peak:6500,torque:125,top:210},
 {gears:[36/14,37/19,34/21,29/21,25/21,28/27],reduction:79/47*45/16,radius:.309,idle:1150,redline:11000,shift:10300,peak:7000,torque:93,top:220},
 {gears:[2.133,1.706,1.421,1.211,1.043],reduction:2.357*3.769,radius:.334,idle:2000,redline:11000,shift:10000,peak:7000,torque:50,top:138},
 {ring:32,cassette:[51,45,39,33,28,24,21,18,16,14,12,10],radius:.347,crankTorque:67,drag:.0030,top:65},
 {ring:34,cassette:[25,22,19,17,15,13,11],radius:.351,crankTorque:78,drag:.00325,top:80},
 {gears:[3.071,2.352,1.888,1.560,1.370,1.214],reduction:1.690*2.800,radius:.309,idle:1250,redline:12500,shift:11750,peak:9500,torque:63,top:225},
 {ring:32,cassette:[42,36,32,28,24,21,18,15,13,11],radius:.351,crankTorque:72,drag:.00315,top:72},
 // Fictional gearing for the 998 cc concept, not specifications of a production motorcycle.
 {gears:[2.67,2.00,1.667,1.44,1.27,1.15],reduction:1.65*2.82,radius:.322,idle:1250,redline:12000,shift:11300,peak:8900,torque:112,top:250},
 // Fictional supermotard setup: CRF 5-speed box, longer final ratio for tarmac.
 {gears:[2.133,1.706,1.421,1.211,1.043],reduction:2.357*44/14,radius:.306,idle:2000,redline:11000,shift:10000,peak:7000,torque:50,top:160},
 // Hypermotard 950 MY2019: Ducati published ratios; RPM/rolling radius and top speed tuned for TRACE.
 {gears:[37/15,30/17,28/20,26/22,24/23,23/24],reduction:1.85*43/15,radius:.312,idle:1250,redline:10500,shift:9700,peak:7250,torque:96,top:220},
 {ring:50,cassette:[51,44,38,33,28,24,21,18,16,14,12,11],radius:.34,crankTorque:72,drag:.00152,top:86},
 {ring:48,cassette:[56,48,42,36,31,27,23,20,17,15,13,11],radius:.34,crankTorque:76,drag:.00184,top:82},
 {ring:46,cassette:[54,47,40,35,30,26,23,20,17,15,13,11],radius:.344,crankTorque:70,drag:.00205,top:78}
];
for(let i=0;i<BIKES.length;i++){let c=BIKES[i],tr=TRANSMISSIONS[i];c.trans=tr;c.top=tr.top/3.6;c.maxGear=(tr.gears||tr.cassette).length}
let bikeIndex=4,config=BIKES[4];
function coupledRPM(tr,speed,gear){return speed/(TAU*tr.radius)*60*tr.reduction*tr.gears[clamp(gear-1,0,tr.gears.length-1)]}
function bikeCadence(tr,speed,gear){return speed/(TAU*tr.radius)*60*tr.cassette[clamp(gear-1,0,tr.cassette.length-1)]/tr.ring}
function motorTorque(c,rpm){let tr=c.trans,rel=rpm/tr.peak,points=[[0,.35],[.35,c.sport?.52:.69],[.65,c.sport?.76:.89],[1,1],[tr.redline/tr.peak,.76]];let f=.76;for(let i=1;i<points.length;i++){if(rel<=points[i][0]){let a=points[i-1],b=points[i];f=lerp(a[1],b[1],clamp((rel-a[0])/(b[0]-a[0]),0,1));break}}return tr.torque*f}
function motorForce(c,rpm,gear,speed){let tr=c.trans,ratio=tr.reduction*tr.gears[gear-1];return Math.min(motorTorque(c,rpm)*ratio*.91/tr.radius,c.power*1000*.91/Math.max(3.2,speed))}
function driveResistance(c,speed,surface){
 let base=c.mtb?(surface==='ASPHALTE'?.075:surface==='TERRE'?.24:surface==='SABLE'?.78:.38):(surface==='ASPHALTE'?.21:surface==='TERRE'?.56:surface==='SABLE'?1.65:1.08);
 if(c.mtb)return base*(c.roadbike?(surface==='ASPHALTE'?.65:2.05):1)+c.trans.drag*speed*speed;
 let tr=c.trans,mass=c.mass+78,goalRPM=coupledRPM(tr,c.top,c.maxGear),limitDrive=motorForce(c,clamp(goalRPM,tr.idle,tr.redline),c.maxGear,c.top)/mass,drag=Math.max(.35,limitDrive*.96-.21)/(c.top*c.top);
 return base+drag*speed*speed
}
function shiftTransmission(s,c,to,delay){if(to===s.gear)return;s.gear=to;s.shiftTimer=delay;s.shiftCooldown=delay+(c.mtb?.16:.26)}
// Actual wheel speed determines the engaged engine/crank speed; a brief
// clutch/torque interruption accompanies each automatic shift.
function drivetrainStep(s,c,gas,brake,relaunch,dt,conditions={}){
 let tr=c.trans,mass=c.mass+78,drive=0;
 // A touch throttle is on/off: learn intent over recent seconds instead of
 // treating every brief press as full-sport. Load, gradient and cornering
 // modify the shift targets while preserving each vehicle's published ratios.
 const climb=smooth(.018,.15,Math.max(0,conditions.grade||0)),turn=smooth(.20,.80,Math.max(Math.abs(conditions.steerInput||0),Math.abs(s.lean||0)))*smooth(2,7,s.speed),wheelie=(s.wheelAngle||0)>.12;
 const demandTarget=gas?1:0;
 s.shiftDemand=lerp(s.shiftDemand??.28,demandTarget,1-Math.exp(-dt/(gas?1.45:.90)));
 s.shiftKick=Math.max(0,(s.shiftKick||0)-dt);
 if(gas&&!s.shiftGas&&s.speed>2.5)s.shiftKick=.80;
 s.shiftGas=!!gas;
 const intent=clamp(s.shiftDemand+climb*.20+turn*.12,0,1),sport=smooth(.30,.82,intent),holdGear=!!s.airborne||wheelie||(s.stoppieAngle||0)>.10;

 s.shiftTimer=Math.max(0,(s.shiftTimer||0)-dt);s.shiftCooldown=Math.max(0,(s.shiftCooldown||0)-dt);
 if(c.mtb){
  s.gear=clamp(s.gear||1,1,c.maxGear);
  if(s.speed<.45){s.gear=1;s.shiftTimer=s.shiftCooldown=0}
  let rpm=bikeCadence(tr,s.speed,s.gear);
  if(!s.shiftCooldown&&!holdGear){let up=relaunch?109:lerp(87,101,sport),down=relaunch?76:lerp(53,66,climb*.65+sport*.35);
   if(gas&&s.gear<c.maxGear&&rpm>up&&bikeCadence(tr,s.speed,s.gear+1)>down+6)shiftTransmission(s,c,s.gear+1,.085);
   else if(s.gear>1&&rpm<down&&bikeCadence(tr,s.speed,s.gear-1)<up-7)shiftTransmission(s,c,s.gear-1,.10)}
  let linked=bikeCadence(tr,s.speed,s.gear),goal=gas?Math.max(linked,s.speed<1.6?(relaunch?44:32):0):0;
  s.cadence=lerp(s.cadence,clamp(goal,0,155),1-Math.exp(-dt*11));if(gas)s.pedalAngle=wrap(s.pedalAngle-s.cadence*TAU/60*dt);s.rpm=s.cadence*60;
  if(gas){
   let ratio=tr.ring/tr.cassette[s.gear-1],power=c.power*1000*(relaunch?2.7:1),effort=tr.crankTorque*(relaunch?2.55:1),cadenceFactor=(1-.92*smooth(120,155,linked)),kick=(s.shiftTimer>0?.27:1);
   drive=Math.min(effort*.95/(ratio*tr.radius),power*.95/Math.max(1.4,s.speed))/mass*cadenceFactor*kick;
  }
 }else{
  if(s.speed<.16&&!gas){s.gear=0;s.shiftTimer=s.shiftCooldown=0}
  else if(!s.gear){s.gear=1;s.shiftTimer=s.shiftCooldown=0}
  if(s.gear){
   let linked=coupledRPM(tr,s.speed,s.gear);
   if(!s.shiftCooldown&&!s.airborne){
    // Normal riding shifts early; sustained throttle, climbs and corner exits
    // use the original full-load shift point. Hysteresis prevents gear hunting.
    let up=gas?lerp(tr.shift*.64,tr.shift,sport):tr.redline*.98;
    if(turn>.40&&gas)up=Math.max(up,lerp(tr.shift*.80,tr.shift,turn));
    if(wheelie)up=Math.max(up,tr.redline*.94);
    up=Math.min(up,tr.redline*.985);
    const down=tr.redline*(brake?lerp(.36,.44,sport):gas?lerp(.33,.51,sport):.30);
    const nextRPM=s.gear<c.maxGear?coupledRPM(tr,s.speed,s.gear+1):0,lowerRPM=s.gear>1?coupledRPM(tr,s.speed,s.gear-1):Infinity;
    // Kickdown only if a safe lower gear actually produces more available force.
    const kick=gas&&s.shiftKick>0&&!wheelie&&(intent>.43||climb>.4)&&linked<tr.peak*lerp(.72,.93,sport)&&lowerRPM<tr.redline*.87&&
     motorForce(c,clamp(lowerRPM,tr.idle,tr.redline),s.gear-1,s.speed)>motorForce(c,Math.max(tr.idle,linked),s.gear,s.speed)*1.12;
    const ordinaryDown=linked<down&&lowerRPM<up*.89;
    if((gas||!brake&&linked>tr.redline*.99)&&s.gear<c.maxGear&&linked>up&&nextRPM>down*1.08)shiftTransmission(s,c,s.gear+1,.15);
    else if(!wheelie&&s.gear>1&&(kick||ordinaryDown)&&lowerRPM<tr.redline*.91)shiftTransmission(s,c,s.gear-1,.13);
   }
   linked=coupledRPM(tr,s.speed,s.gear);let launch=gas?tr.idle+tr.redline*.12*(1-smooth(0,7,s.speed)):tr.idle,goal=clamp(Math.max(linked,launch),tr.idle,tr.redline);
   s.rpm=lerp(s.rpm||tr.idle,goal,1-Math.exp(-dt*(s.shiftTimer>0?16:12)));
   if(gas){let revLimit=1-smooth(tr.redline*.995,tr.redline*1.025,linked);drive=motorForce(c,goal,s.gear,s.speed)/mass*(s.shiftTimer>0?.16:1)*revLimit}
   else if(!brake&&s.speed>1)drive=-(.13+.48*smooth(tr.idle,tr.redline,linked))*smooth(1,5,s.speed)
  }else s.rpm=lerp(s.rpm||tr.idle,tr.idle,1-Math.exp(-dt*8));
 }
 return drive
}
// V4: smooth interpolated parametric sculpting, continuous surface graphics, rounded machined parts.
const MAT={paint:10,rubber:11,alloy:12,chrome:13,seat:14,lamp:15,plastic:16,screen:17,metalDark:18,tail:19};
function catValue(a,b,c,d,t){let t2=t*t,t3=t2*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)}
function sectionAt(sections,u){let n=sections.length-1,ii=Math.min(n-1,Math.floor(clamp(u,0,1)*n)),t=clamp(u*n-ii,0,1),get=i=>sections[clamp(i,0,n)];return [0,1,2,3].map(j=>j===0?lerp(get(ii)[j],get(ii+1)[j],t):catValue(get(ii-1)[j],get(ii)[j],get(ii+1)[j],get(ii+2)[j],t))}
function skinPt(sections,u,theta,lift=0){let [z,y,w,ht]=sectionAt(sections,clamp(u,0,1));return [(w*.5+lift)*Math.cos(theta),y+(ht*.5+lift)*Math.sin(theta),z]}
function skinNormal(sections,u,t){let a=sub(skinPt(sections,u,t+.002),skinPt(sections,u,t-.002)),b=sub(skinPt(sections,Math.min(1,u+.001),t),skinPt(sections,Math.max(0,u-.001),t));return unit(cross(a,b))}
function skinPatch(m,sections,u0,u1,t0,t1,col,mat,nu=12,nt=12,lift=.0018,slant=0){for(let i=0;i<nu;i++){let u=lerp(u0,u1,i/nu),v=lerp(u0,u1,(i+1)/nu);for(let j=0;j<nt;j++){let a=lerp(t0,t1,j/nt),b=lerp(t0,t1,(j+1)/nt),aa=a+slant*i/nu,bb=b+slant*i/nu,cc=b+slant*(i+1)/nu,dd=a+slant*(i+1)/nu;let A=skinPt(sections,u,aa,lift),B=skinPt(sections,u,bb,lift),C=skinPt(sections,v,cc,lift),D=skinPt(sections,v,dd,lift),na=skinNormal(sections,u,aa),nb=skinNormal(sections,u,bb),nc=skinNormal(sections,v,cc),nd=skinNormal(sections,v,dd);m.tri(A,B,C,col,mat,na,nb,nc);m.tri(A,C,D,col,mat,na,nc,nd)}}}
function loft(m,sections,c,mat=0,N=16){let nu=(sections.length-1)*3,nt=Math.max(24,N*2);skinPatch(m,sections,0,1,0,TAU,c,mat,nu,nt,0);for(let end of [0,1]){let s=sectionAt(sections,end),center=[0,s[1],s[0]];for(let i=0;i<nt;i++){let a=skinPt(sections,end,i*TAU/nt),b=skinPt(sections,end,(i+1)*TAU/nt),norm=[0,0,end?1:-1];m.tri(center,end?a:b,end?b:a,c,mat,norm,norm,norm)}}}
function curveTube(m,pts,r,col,mat=MAT.alloy,segments=12,steps=4){for(let i=0;i<pts.length-1;i++){let a=pts[Math.max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[Math.min(pts.length-1,i+2)];let p=b;for(let j=1;j<=steps;j++){let t=j/steps,q=[0,1,2].map(k=>catValue(a[k],b[k],c[k],d[k],t));if(Math.hypot(...sub(q,p))>.00001)m.tube(p,q,r,r,col,mat,segments);p=q}}}
function bolt(m,x,y,z,s,r=.008){m.tube([x-s*.004,y,z],[x+s*.004,y,z],r,r,hex('9b9d98'),MAT.alloy,6);m.tube([x+s*.004,y,z],[x+s*.0046,y,z],r*.39,r*.39,hex('3c3e3b'),MAT.metalDark,6)}
function radialBolts(m,x,y,z,r,s,count=8){for(let i=0;i<count;i++){let t=i*TAU/count;bolt(m,x,y+r*Math.cos(t),z+r*Math.sin(t),s,.008)}}
function roundedCase(m,x,y,z,w,h,l,col,mat=MAT.alloy,r=.035){r=Math.min(r,w*.45,h*.45,l*.45);let rings=[],nz=5;for(let j=0;j<nz;j++){let zz=z-l/2+[0,r,l/2,l-r,l][j],sc=j===0||j===4?.90:1,ring=[];for(let i=0;i<16;i++){let t=TAU*i/16,ct=Math.cos(t),st=Math.sin(t);ring.push([x+(w*.5-r)*Math.sign(ct)+r*ct*sc,y+(h*.5-r)*Math.sign(st)+r*st*sc,zz])}rings.push(ring)}for(let j=0;j<nz-1;j++)for(let i=0;i<16;i++)m.quad(rings[j][i],rings[j][(i+1)%16],rings[j+1][(i+1)%16],rings[j+1][i],col,mat);for(let j of [0,nz-1])for(let i=0;i<16;i++)m.tri([x,y,rings[j][0][2]],rings[j][i],rings[j][(i+1)%16],col,mat)}
function torus(m,r,tube,wide,col,mat=0,N=48,M=10){function pt(i,j){let t=i*TAU/N,p=j*TAU/M;return [wide*Math.sin(p),Math.cos(t)*(r+tube*Math.cos(p)),Math.sin(t)*(r+tube*Math.cos(p))]}function norm(i,j){let t=i*TAU/N,p=j*TAU/M;return unit([Math.sin(p)/wide,Math.cos(t)*Math.cos(p)/tube,Math.sin(t)*Math.cos(p)/tube])}for(let i=0;i<N;i++)for(let j=0;j<M;j++){let a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1),n0=norm(i,j),n1=norm(i+1,j),n2=norm(i+1,j+1),n3=norm(i,j+1);m.tri(a,b,c,col,mat,n0,n1,n2);m.tri(a,c,d,col,mat,n0,n2,n3)}}
function ringDisc(m,x,r0,r1,col,N=40){for(let i=0;i<N;i++){let a=i*TAU/N,b=(i+1)*TAU/N;let p=(r,t)=>[x,r*Math.cos(t),r*Math.sin(t)];m.quad(p(r0,a),p(r1,a),p(r1,b),p(r0,b),col,3)}}
function tread(m,theta,radius,x,width,length,height,col){let r=radius-.012,pts=[];for(let k=0;k<8;k++){let a=theta+(k&4?1:-1)*length/(2*radius),rr=r+(k&2?height:0);pts.push([x+(k&1?1:-1)*width/2,Math.cos(a)*rr,Math.sin(a)*rr])}for(let face of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3]])m.quad(...face.map(i=>pts[i]),col,MAT.rubber)}
// Helical spring, assembled from short round metal links.
function coil(m,a,b,radius,turns,col){let dir=unit(sub(b,a)),u=unit(cross(dir,[1,0,0])),w=cross(dir,u),prev=null;for(let i=0;i<=turns*9;i++){let f=i/(turns*9),t=f*turns*TAU,p=add(lerpVec(a,b,f),add(mul(u,Math.cos(t)*radius),mul(w,Math.sin(t)*radius)));if(prev)m.tube(prev,p,.009,.009,col,3,5);prev=p}}
// V5: original, separately sculpted adventure/sport-touring motorcycles.
// The user-provided reference photographs guide proportions and type-specific components.
// No photo texture, trademark logo or downloaded 3D asset is embedded.
const FAX=-.76,RAX=.76,PIVOT_Y=.485,PIVOT_Z=.13;
function angularHull(m,sections,c,mat=MAT.paint){let nu=(sections.length-1)*3,nt=28;function pt(u,t){let [z,y,w,h]=sectionAt(sections,clamp(u,0,1)),ct=Math.cos(t),st=Math.sin(t);return [Math.sign(ct)*Math.pow(Math.abs(ct),.66)*w*.5,y+Math.sign(st)*Math.pow(Math.abs(st),.74)*h*.5,z]}function norm(u,t){return unit(cross(sub(pt(u,t+.002),pt(u,t-.002)),sub(pt(Math.min(1,u+.002),t),pt(Math.max(0,u-.002),t))))}for(let j=0;j<nu;j++)for(let i=0;i<nt;i++){let u=j/nu,v=(j+1)/nu,a=i*TAU/nt,b=(i+1)*TAU/nt,A=pt(u,a),B=pt(u,b),C=pt(v,b),D=pt(v,a),na=norm(u,a),nb=norm(u,b),nc=norm(v,b),nd=norm(v,a);m.tri(A,B,C,c,mat,na,nb,nc);m.tri(A,C,D,c,mat,na,nc,nd)}for(let end of [0,1]){let [z,y]=sectionAt(sections,end),N=[0,0,end?1:-1];for(let i=0;i<nt;i++)m.tri([0,y,z],pt(end,(i+1)*TAU/nt),pt(end,i*TAU/nt),c,mat,N,N,N)}}
// Thick, bevelled angular body panels with a subtle ridge. Outline uses absolute lateral x.
function panel(m,s,pts,col,mat=MAT.paint,depth=.009,ridge=.008){let mean=pts.reduce((a,p)=>a.map((v,i)=>v+p[i]/pts.length),[0,0,0]);let outer=pts.map(p=>[p[0]*s,p[1],p[2]]),inside=pts.map(p=>[(p[0]+ridge*.5+(mean[0]-p[0])*.055)*s,lerp(p[1],mean[1],.055),lerp(p[2],mean[2],.055)]),back=outer.map(p=>[p[0]-s*depth,p[1],p[2]]),center=[s*(mean[0]+ridge),mean[1],mean[2]],edge=mul(col,.72);for(let i=0;i<outer.length;i++){let j=(i+1)%outer.length;let n=unit(cross(sub(inside[i],center),sub(inside[j],center)));if(n[0]*s<0){m.tri(center,inside[j],inside[i],col,mat);m.quad(inside[i],inside[j],outer[j],outer[i],mul(col,.90),mat);m.quad(outer[i],outer[j],back[j],back[i],edge,MAT.plastic)}else{m.tri(center,inside[i],inside[j],col,mat);m.quad(inside[j],inside[i],outer[i],outer[j],mul(col,.90),mat);m.quad(outer[j],outer[i],back[i],back[j],edge,MAT.plastic)}}}
function tubePath(m,pts,r,col,mat=MAT.alloy,segments=12){curveTube(m,pts,r,col,mat,segments,4)}
function flatBolt(m,s,x,y,z,r=.007){bolt(m,s*x,y,z,s,r)}
function roundBadge(m,s,x,y,z,r=.012,col=hex('c2c8c9')){m.tube([s*x,y,z],[s*(x+.004),y,z],r,r,col,MAT.alloy,16)}
// Curved windshield. No photographic surface. Windshields remain attached to the static fairing.
function advScreen(m,loY,hiY,loZ,hiZ,w0,w1,dark=false){let glassCol=hex(dark?'677d89':'b7cfda');for(let i=0;i<18;i++)for(let j=0;j<9;j++){let a=-1+i/9,b=-1+(i+1)/9,t=j/9,q=(j+1)/9;let p=(x,v)=>[x*lerp(w0,w1,v),lerp(loY,hiY,v)-.025*v*x*x,lerp(loZ,hiZ,v)+.055*x*x];m.quad(p(a,t),p(b,t),p(b,q),p(a,q),glassCol,MAT.screen)}}
// Modern LED lenses with a recessed gray reflector and an accent light guide.
function faceLens(m,pts,col,mat=MAT.lamp){let center=pts.reduce((a,p)=>a.map((v,i)=>v+p[i]/pts.length),[0,0,0]);let edge=pts.map(p=>[lerp(p[0],center[0],.10),lerp(p[1],center[1],.10),p[2]-.004]);for(let i=0;i<pts.length;i++){let j=(i+1)%pts.length;m.quad(pts[i],pts[j],edge[j],edge[i],hex('343e43'),MAT.plastic);let n=unit(cross(sub(edge[i],center),sub(edge[j],center)));if(n[2]>0)m.tri([center[0],center[1],center[2]-.006],edge[j],edge[i],col,mat);else m.tri([center[0],center[1],center[2]-.006],edge[i],edge[j],col,mat)}}
function lensPair(m,x,y,z,w,h,slant=.02){for(let s of [-1,1]){let pts=[[s*x-s*w/2,y+h/2,z],[s*x+s*w/2,y+h/2+slant,z+.025],[s*x+s*w*.42,y-h/2+slant,z+.03],[s*x-s*w*.42,y-h/2,z]];faceLens(m,pts,hex('dbeaf2'));tubePath(m,[pts[0].map((v,i)=>v+(i===2?-.006:0)),pts[1].map((v,i)=>v+(i===2?-.006:0))],.0035,hex('e6f4f9'),4,6)}}
function lensTower(m,y,z,type){let ww=type===1?.101:.099,ht=type===1?.205:.158;faceLens(m,[[-ww,y+ht*.5,z+.02],[ww,y+ht*.5,z+.02],[ww*.78,y-ht*.5,z],[-ww*.78,y-ht*.5,z]],hex('788990'),MAT.lamp);if(type===0){for(let s of [-1,1])for(let dy of [-.040,.041]){m.tube([s*.047,y+dy,z-.012],[s*.047,y+dy,z-.022],.031,.031,hex('1b272d'),MAT.metalDark,24);m.tube([s*.047,y+dy,z-.022],[s*.047,y+dy,z-.027],.023,.022,hex('d2e8ee'),MAT.lamp,22)}}else{for(let k of [-1,1]){let x=k*.045;m.tube([x,y+.033,z-.009],[x,y+.033,z-.017],.030,.029,hex('c3dbe7'),MAT.lamp,22);m.box(x,y-.046,z-.010,.060,.044,.009,hex('d4e5e9'),MAT.lamp)}m.box(0,y,z-.021,.009,.166,.008,hex('26353b'),MAT.plastic)}}
// Individual front/rear rim radius, tyre radius and tread. Cast wheels for sport touring.
function wheelV5(cfg,front){let m=new Mesh(),r=front?cfg.rF:cfg.rR,rr=front?cfg.rimF:cfg.rimR,width=front?cfg.tyreF:cfg.tyreR,sideH=r-rr,tire=hex('222629'),rim=hex(cfg.rim),dark=hex('303b40'),hubW=front?.150:.185,hub=cfg.kind===1?hex('c86620'):rim;
 torus(m,r-sideH*.5,sideH*.5,width*.50,tire,MAT.rubber,88,20);torus(m,rr+.002,.010,width*.395,rim,MAT.paint,84,10);torus(m,rr-.016,.008,width*.39,cfg.hybrid?hex('454b4d'):rim,MAT.alloy,84,8);
 for(let side of [-1,1])torus(m,rr+.023,.0020,width*.465,hex('393f40'),MAT.rubber,84,8);
 m.tube([-hubW/2,0,0],[hubW/2,0,0],.047,.047,hub,MAT.alloy,28);m.tube([-hubW*.55,0,0],[hubW*.55,0,0],.023,.023,hex('777d7c'),MAT.alloy,22);
 if(cfg.kind===4){for(let i=0;i<10;i++){let t=i*TAU/10;let a=[0,.052*Math.cos(t),.052*Math.sin(t)],b=[0,(rr-.010)*Math.cos(t+.18),(rr-.010)*Math.sin(t+.18)];m.tube(a,b,.024,.016,rim,MAT.metalDark,9);m.tube([0,.090*Math.cos(t),.090*Math.sin(t)],[0,(rr-.016)*Math.cos(t-.07),(rr-.016)*Math.sin(t-.07)],.014,.011,rim,MAT.metalDark,8)}}else{for(let i=0;i<36;i++){let t=i*TAU/36,s=i%2?1:-1,a=t+s*.24;let p0=[s*hubW*.35,.044*Math.cos(a),.044*Math.sin(a)],p1=[cfg.kind===2?s*width*.34:-s*width*.15,rr*Math.cos(t),rr*Math.sin(t)];m.tube(p0,p1,.0026,.0026,hex('a3b2b5'),MAT.alloy,5);m.tube(lerpVec(p0,p1,.94),p1,.0042,.0042,hex('939d9e'),MAT.alloy,5)}}
 let discR=front?(cfg.kind===3?.130:cfg.kind===1?.160:cfg.kind===2?.155:.141):(cfg.kind===3?.120:cfg.kind===2?.142:.126),discX=width*.51+.020;
 for(let side of front&&cfg.kind!==3?[-1,1]:[-1]){let x=side*discX;for(let i=0;i<8;i++){let t=i*TAU/8;m.tube([x,.049*Math.cos(t),.049*Math.sin(t)],[x,(discR-.035)*Math.cos(t+.16),(discR-.035)*Math.sin(t+.16)],.014,.010,dark,MAT.metalDark,7)}ringDisc(m,x,discR-.033,discR,hex('b5bbb9'),84);ringDisc(m,x+side*.002,discR-.030,discR-.028,hex('828986'),72);for(let i=0;i<30;i++){let t=i*TAU/30;for(let row of [0,1]){let rad=discR-.010-row*.015,a=t+row*.07;m.ellipsoid(x+side*.0026,rad*Math.cos(a),rad*Math.sin(a),.0014,.0038,.0038,black,MAT.plastic,6,3)}}for(let i=0;i<6;i++){let t=i*TAU/6;bolt(m,x+side*.005,(discR-.032)*Math.cos(t),(discR-.032)*Math.sin(t),side,.0058)}}
 if(!front&&cfg.kind!==2){let x=width*.50+.012;ringDisc(m,x,.050,.094,hex('808984'),48);for(let i=0;i<44;i++){let t=i*TAU/44;tread(m,t,.101,x,.013,.012,.007,metal)}}
 // Road tires: subtle diagonal grooving, off-road tires: separate raised blocks and shoulder lugs.
 const count=cfg.kind===3?40:cfg.kind===1?40:cfg.kind===4?66:50;let block=cfg.kind===3?.010:cfg.kind===1?.006:cfg.kind===4?0:.0035;
 for(let i=0;i<count;i++){let t=i*TAU/count;for(let side of [-1,1]){let pt=(a,v)=>[v*width*.5,Math.cos(a)*(r-sideH*.5+sideH*.5*Math.sqrt(Math.max(0,1-v*v))+block),Math.sin(a)*(r-sideH*.5+sideH*.5*Math.sqrt(Math.max(0,1-v*v))+block)];if(cfg.kind===4){m.quad(pt(t,.03*side),pt(t+.018,.03*side),pt(t+.075,.72*side),pt(t+.057,.72*side),hex('14191b'),MAT.rubber)}else{let v0=i%2?.13:0,v1=cfg.kind===1?.55:.47;let length=cfg.kind===1?.039:.028;m.quad(pt(t,side*v0),pt(t+length,side*v0),pt(t+length+.015,side*v1),pt(t+.015,side*v1),hex('33393a'),MAT.rubber);m.quad(pt(t+.04,side*.57),pt(t+.04+length*.8,side*.57),pt(t+.055+length*.8,side*.81),pt(t+.055,side*.81),hex('303637'),MAT.rubber)}}}
 if(cfg.hybrid){for(let side of [-1,1]){torus(m,r-sideH*.26,.0014,width*.445,hex('3a4143'),MAT.rubber,88,7);torus(m,r-sideH*.58,.0011,width*.487,hex('343a3b'),MAT.rubber,88,7);}if(cfg.kind===1)for(let i=0;i<44;i++){let a=i*TAU/44;for(let side of [-1,1])tread(m,a+(side>0?.015:0),r-.002,side*width*.19,width*.29,.034,.013,hex('303537'));}}if(cfg.kind===3)for(let i=0;i<40;i++){let t=i*TAU/40;tread(m,t,r,0,width*.41,.033,.018,hex('303536'));for(let s of [-1,1])tread(m,t+.036,r-.01,s*width*.32,width*.25,.026,.014,hex('353b3b'))}return m.upload()}
function engineV5(m,cfg){let gs=cfg.kind===2,k=cfg.kind===1,scale=k?1.12:1,caseCol=hex(gs?'545c60':'383f43'),cover=hex(gs?'7a8588':'525b60'),shadow=hex('272d30');
 if(gs){m.ellipsoid(0,.448,-.03,.236,.205,.211,caseCol,MAT.metalDark,32,14);for(let s of [-1,1]){m.tube([s*.085,.455,-.09],[s*.31,.455,-.09],.124,.126,hex('525b5e'),MAT.alloy,24);for(let j=0;j<5;j++){let x=s*(.25+j*.012);m.tube([x-s*.004,.455,-.09],[x+s*.004,.455,-.09],.138,.138,hex('646d6f'),MAT.alloy,28)}roundedCase(m,s*.363,.456,-.09,.125,.270,.277,hex('2e373c'),MAT.metalDark,.030);m.ellipsoid(s*.408,.456,-.09,.032,.123,.123,hex('666f72'),MAT.alloy,28,12);m.ellipsoid(s*.429,.456,-.09,.014,.101,.099,hex('303b40'),MAT.metalDark,24,12);radialBolts(m,s*.426,.456,-.09,.109,s,7);tubePath(m,[[s*.31,.36,-.18],[s*.26,.26,-.32],[s*.19,.22,-.18],[s*.13,.26,.12],[.18,.32,.38]],.029,hex('aaa59a'),MAT.alloy,14)}}
 else{let w=.309*scale;m.ellipsoid(0,.417,.05,w*.57,.150,.178,caseCol,MAT.metalDark,28,14);roundedCase(m,0,.532,-.072,w,.254,.215,shadow,MAT.metalDark,.023);for(let n of [-1,1]){roundedCase(m,n*w*.24,.654,-.105,w*.51,.081,.234,cover,MAT.metalDark,.023);for(let j=0;j<5;j++)m.box(n*w*.24,.570+j*.015,-.069,w*.52,.004,.230,hex('414a4e'),MAT.metalDark);m.tube([n*w*.23,.66,-.128],[n*w*.23,.675,-.128],.019,.019,black,MAT.plastic,12);tubePath(m,[[n*w*.23,.562,-.184],[n*w*.23,.481,-.275],[n*w*.19,.315,-.252],[n*.05,.229,-.11],[n*.035+.095,.240,.15],[.16,.283,.36]],.025*scale,hex('a6a69e'),MAT.alloy,14)}
 for(let s of [-1,1]){let x=s*(w*.55+.014);m.tube([x-s*.025,.417,.068],[x+s*.021,.417,.068],.127*scale,.113*scale,cover,MAT.metalDark,36);m.tube([x+s*.022,.417,.068],[x+s*.027,.417,.068],.083*scale,.083*scale,hex('454e50'),MAT.metalDark,32);radialBolts(m,x+s*.026,.417,.068,.103*scale,s,9);m.tube([s*(w*.5),.44,-.139],[s*(w*.54+.010),.44,-.139],.060,.056,caseCol,MAT.alloy,22);flatBolt(m,s,w*.55+.016,.44,-.139,.012)}
 // Radiator fins, frame guards, hoses and cast mounting ears.
 roundedCase(m,0,.65,-.322,w+.055,.262,.064,hex('282f32'),MAT.metalDark,.017);for(let i=0;i<23;i++)m.box(0,.536+i*.010,-.359,w+.015,.004,.010,hex('768184'),MAT.alloy);for(let s of [-1,1]){m.box(s*(w*.5+.020),.65,-.355,.018,.249,.012,hex('606b70'),MAT.alloy);tubePath(m,[[s*w*.49,.735,-.31],[s*(w*.5+.032),.64,-.21],[s*w*.50,.528,-.035],[s*w*.36,.50,.02]],.015,hex('293033'),MAT.rubber,8)}}
}
function skidV5(m,cfg){let k=cfg.kind,wide=k===1?.52:k===2?.46:k===4?.31:.37,bot=k===4?.17:.218;let c=hex(k===1?'a29a85':'b0babd');angularHull(m,[[-.36,bot+.08,wide*.78,.13],[-.23,bot+.035,wide,.068],[.16,bot+.028,wide*.83,.06],[.35,bot+.055,wide*.58,.078]],c,MAT.alloy);
 for(let s of [-1,1]){panel(m,s,[[wide*.39,bot+.045,-.32],[wide*.49,bot+.178,-.24],[wide*.48,bot+.148,.08],[wide*.29,bot+.055,.31]],c,MAT.alloy,.006,.003);for(let j=0;j<5;j++){m.box(s*wide*.485,bot+.107,-.19+j*.040,.005,.021,.022,hex('343d40'),MAT.plastic)}flatBolt(m,s,wide*.49,bot+.151,-.24,.006)}
}
function exhaustV5(m,cfg){const k=cfg.kind,side=1,x=k===2?.237:k===4?.171:.207;let a,b,r;
 if(k===4){tubePath(m,[[.16,.283,.36],[.12,.224,.30],[.17,.23,.44]],.031,hex('a0a9aa'),MAT.alloy,14);a=[x,.238,.37];b=[x+.027,.30,.61];r=.057}
 else{a=[x,k===1?.69:k===2?.49:.57,k===1?.53:.54];b=[x+.015,k===1?.86:k===2?.63:.76,1.00];r=k===2?.075:k===1?.072:.063;tubePath(m,[[.16,.283,.36],[x,.38,.43],a],.034,hex('a6a7a0'),MAT.alloy,14)}
 let dir=unit(sub(b,a)),q=t=>lerpVec(a,b,t);m.tube(a,q(.16),r*.62,r,hex('919b9b'),MAT.alloy,26);m.tube(q(.16),q(.84),r,r,hex(k===1?'b9c1c1':k===2?'738083':k===4?'a2acac':'5d686e'),MAT.alloy,36);m.tube(q(.84),b,r,r*.79,hex('4b565a'),MAT.metalDark,28);m.tube(b,add(b,mul(dir,.006)),r*.48,r*.48,hex('141c20'),MAT.plastic,24);for(let t of [.22,.77]){let p=q(t);m.tube(add(p,mul(dir,-.009)),add(p,mul(dir,.009)),r+.004,r+.004,hex('647277'),MAT.alloy,30)}
 // Heat shield and brackets (attached to the can rather than floating).
 let mid=q(.45);panel(m,1,[[mid[0]+r*.78,mid[1]+.045,mid[2]-.105],[mid[0]+r*.87,mid[1]+.07,mid[2]+.090],[mid[0]+r*.86,mid[1]-.023,mid[2]+.108],[mid[0]+r*.76,mid[1]-.051,mid[2]-.074]],hex('687477'),MAT.metalDark,.006,.004);flatBolt(m,1,mid[0]+r*.88,mid[1]+.022,mid[2],.006)
}
function seatV5(m,cfg){let y=cfg.seat,k=cfg.kind;let sec=k===0||k===1?[[-.215,y-.019,.20,.067],[.04,y-.026,.214,.075],[.35,y-.025,.225,.077],[.66,y+.002,.23,.075],[.92,y+.023,.188,.064],[1.00,y+.013,.142,.046]]:[[-.19,y-.03,.247,.067],[.09,y-.025,.255,.075],[.32,y-.022,.25,.08],[.48,y+.025,.30,.095],[.76,y+.045,.29,.089],[.95,y+.035,.21,.061]];const col=hex(k===1?'e66d18':k===0?'29394e':'272b2e');loft(m,sec,col,MAT.seat,14);for(let s of [-1,1]){let theta=s===1?.48:PI-.48,pts=[];for(let j=0;j<=32;j++)pts.push(skinPt(sec,.055+.89*j/32,theta,.002));tubePath(m,pts,.0017,hex(k===1?'b64e14':'657176'),MAT.seat,4)}if(k===2||k===4){for(let j=0;j<8;j++){let t=.50+j*.24;m.tube(skinPt(sec,.46,t,.002),skinPt(sec,.46,t+.13,.002),.0018,.0018,hex('637071'),MAT.seat,4)}}}
function tankAndPanels(m,cfg){let k=cfg.kind,y=cfg.seat,paint=hex(cfg.body),trim=hex(cfg.trim),accent=hex(cfg.accent),blackP=hex('20292e');
 let tank=k===0?[[-.55,.877,.226,.183],[-.42,.939,.348,.255],[-.24,.961,.402,.262],[-.02,.918,.336,.238],[.16,y-.078,.234,.133],[.26,y-.074,.205,.097]]:
 k===1?[[-.52,.864,.24,.15],[-.39,.909,.335,.20],[-.20,.935,.377,.206],[.01,.908,.328,.192],[.17,y-.072,.227,.12],[.27,y-.071,.20,.10]]:
 k===2?[[-.61,.876,.389,.24],[-.44,.942,.50,.294],[-.25,.956,.552,.301],[-.045,.918,.505,.262],[.15,y-.064,.316,.142],[.28,y-.071,.226,.10]]:
 [[-.58,.85,.348,.225],[-.43,.929,.454,.269],[-.24,.96,.485,.286],[-.025,.912,.382,.227],[.14,y-.066,.268,.147],[.25,y-.068,.215,.105]];
 angularHull(m,tank,paint,MAT.paint);
 let cap=tank[2];m.tube([0,cap[1]+cap[3]*.5,cap[0]],[0,cap[1]+cap[3]*.5+.009,cap[0]],.056,.056,hex('303b40'),MAT.plastic,28);m.tube([0,cap[1]+cap[3]*.5+.009,cap[0]],[0,cap[1]+cap[3]*.5+.013,cap[0]],.047,.047,hex('919b9d'),MAT.alloy,28);
 for(let s of [-1,1]){
  if(k===0){ // slim blue rally frame: side scoops extend down around the radiator, straight black rear panels.
   panel(m,s,[[.126,.95,-.55],[.199,.998,-.40],[.213,.918,-.12],[.164,.831,.02],[.13,.625,-.235],[.166,.651,-.405]],paint);
   panel(m,s,[[.202,.944,-.383],[.211,.900,-.16],[.159,.80,-.08],[.16,.674,-.26]],trim,MAT.paint,.007,.004);
   panel(m,s,[[.202,.944,-.38],[.213,.925,-.17],[.208,.902,-.157],[.19,.921,-.34]],accent,MAT.paint,.003,.001);
   panel(m,s,[[.146,y-.06,.04],[.15,y-.05,.42],[.115,y+.008,.88],[.136,y-.129,.58],[.127,y-.245,.24]],blackP,MAT.plastic);
   panel(m,s,[[.15,y-.05,.41],[.118,y+.007,.88],[.099,y+.013,.96],[.134,y-.064,.77]],trim);
  }else if(k===1){ // low-slung adventure fuel pods and angular cream/orange rally plastics.
   panel(m,s,[[.135,.91,-.56],[.196,.955,-.31],[.192,.845,.055],[.145,.755,.14],[.123,.632,-.19]],hex('e9e9df'));
   panel(m,s,[[.203,.922,-.32],[.199,.878,-.14],[.168,.80,.045],[.185,.854,-.145]],paint,MAT.paint,.004,.003);
   panel(m,s,[[.168,.774,-.24],[.248,.751,-.294],[.262,.475,-.155],[.216,.267,.02],[.156,.335,.16],[.15,.570,.10]],hex('435359'),MAT.paint,.020,.030);
   panel(m,s,[[.258,.475,-.15],[.217,.274,.02],[.178,.30,.13],[.193,.376,-.092]],hex('b2aa93'),MAT.alloy,.008,.004);
   panel(m,s,[[.135,y-.067,.04],[.161,y-.03,.42],[.124,y+.007,.94],[.143,y-.13,.68],[.116,y-.24,.27]],hex('e3e3d8'));
   panel(m,s,[[.143,y-.09,.37],[.127,y+.001,.85],[.115,y-.035,.94],[.14,y-.138,.62]],paint,MAT.paint,.004,.002);
  }else if(k===2){ // broad midnight-blue tank, contrasting satin side shields, compact beak.
   panel(m,s,[[.17,.942,-.59],[.244,.992,-.40],[.281,.933,-.17],[.241,.825,.035],[.174,.625,-.13],[.21,.68,-.46]],paint,MAT.paint,.010,.008);
   panel(m,s,[[.248,.888,-.48],[.284,.891,-.22],[.264,.815,-.018],[.23,.694,-.12],[.20,.732,-.36]],hex('c1c5c6'),MAT.paint,.009,.008);
   panel(m,s,[[.232,.721,-.40],[.235,.683,-.18],[.211,.631,-.14],[.183,.658,-.42]],blackP,MAT.plastic);
   panel(m,s,[[.181,y-.048,.12],[.161,y-.048,.46],[.133,y-.012,.89],[.146,y-.139,.60],[.134,y-.215,.29]],hex('333f47'),MAT.metalDark);
   panel(m,s,[[.165,y-.05,.40],[.135,y+.01,.89],[.105,y+.024,1.00],[.143,y-.092,.70]],hex('b3babc'),MAT.alloy);
  }else{ // road-going red shoulder and broad black side fairing.
   panel(m,s,[[.15,.936,-.62],[.234,.995,-.39],[.257,.933,-.15],[.207,.831,.10],[.169,.793,.24],[.141,.713,.015],[.155,.758,-.40]],paint);
   panel(m,s,[[.182,.859,-.62],[.253,.89,-.39],[.24,.829,-.11],[.181,.678,.07],[.156,.48,-.205],[.197,.57,-.44]],blackP,MAT.plastic,.010,.016);
   panel(m,s,[[.24,.83,-.35],[.238,.798,-.129],[.196,.728,-.05],[.212,.777,-.225]],trim,MAT.paint,.005,.004);
   panel(m,s,[[.153,y-.043,.08],[.157,y-.022,.41],[.132,y+.015,.86],[.134,y-.126,.61],[.123,y-.228,.30]],blackP,MAT.plastic);
   panel(m,s,[[.156,y-.041,.10],[.161,y-.031,.40],[.143,y-.05,.67],[.142,y-.10,.52],[.145,y-.103,.25]],paint,MAT.paint,.006,.004)
  }
  // Body panel fasteners are positioned on their respective side panels.
  if(k===2){flatBolt(m,s,.284,.878,-.235,.006);flatBolt(m,s,.241,.707,-.15,.006)}else if(k===1){flatBolt(m,s,.199,.89,-.316,.006);flatBolt(m,s,.259,.488,-.153,.006)}else{flatBolt(m,s,k===4?.24:.207,k===4?.83:.916,-.27,.006)}
 }
 angularHull(m,[[.23,y-.10,.25,.15],[.51,y-.098,.27,.15],[.89,y-.064,.245,.094],[1.045,y-.045,.175,.057]],hex(k===1?'eaebe5':k===2?'36434b':k===4?'272e32':cfg.body),MAT.paint)
 seatV5(m,cfg)
}
function fairingBridgeV5(m,cfg){let k=cfg.kind,paint=hex(cfg.body),trim=hex(cfg.trim),dark=hex('222c32');for(let s of [-1,1]){
 if(k===0){
  panel(m,s,[[.146,1.113,-.713],[.201,1.022,-.535],[.234,.958,-.314],[.211,.874,-.047],[.184,.694,-.238],[.176,.651,-.400],[.160,.932,-.591]],paint,MAT.paint,.014,.014);
  panel(m,s,[[.201,.997,-.486],[.236,.956,-.315],[.216,.908,-.137],[.200,.816,-.241]],trim,MAT.paint,.005,.009);
  panel(m,s,[[.233,.960,-.320],[.225,.932,-.189],[.217,.905,-.143],[.225,.936,-.298]],hex('e0e5e5'),MAT.paint,.003,.004);
  panel(m,s,[[.176,.693,-.412],[.191,.681,-.262],[.172,.622,-.222],[.153,.609,-.378]],dark,MAT.plastic,.007,.008);
  panel(m,s,[[.162,.818,.104],[.165,.821,.437],[.136,.873,.932],[.146,.741,.702],[.146,.661,.265]],hex('27323a'),MAT.plastic,.008,.008);
 }else if(k===1){
  panel(m,s,[[.153,1.077,-.718],[.214,.979,-.519],[.249,.968,-.309],[.243,.873,-.106],[.224,.757,-.148],[.198,.652,-.339],[.177,.826,-.569]],hex('eceee9'),MAT.paint,.014,.015);
  panel(m,s,[[.226,.967,-.461],[.255,.982,-.304],[.252,.936,-.204],[.239,.893,-.128],[.244,.932,-.308]],paint,MAT.paint,.004,.012);
  panel(m,s,[[.224,.878,-.398],[.253,.883,-.251],[.235,.808,-.155],[.218,.812,-.272]],hex('3a4950'),MAT.paint,.004,.008);
  panel(m,s,[[.223,.762,-.355],[.283,.703,-.257],[.284,.497,-.133],[.250,.303,-.047],[.198,.274,.093],[.202,.449,.162],[.191,.657,.045]],hex('455862'),MAT.paint,.019,.019);
  panel(m,s,[[.273,.501,-.149],[.258,.306,-.047],[.211,.278,.102],[.207,.357,.101]],hex('c2b9a2'),MAT.alloy,.008,.011);
  panel(m,s,[[.173,.822,.133],[.185,.854,.435],[.139,.893,.952],[.164,.773,.72],[.143,.671,.28]],hex('e7e9df'),MAT.paint,.011,.017);
  panel(m,s,[[.178,.848,.437],[.143,.892,.929],[.140,.861,.948],[.161,.812,.699]],paint,MAT.paint,.004,.006);
 }else if(k===2){
  panel(m,s,[[.169,1.100,-.742],[.267,1.029,-.475],[.3,.949,-.244],[.268,.867,.031],[.203,.741,-.088],[.184,.756,-.52]],paint,MAT.paint,.016,.018);
  panel(m,s,[[.258,.918,-.518],[.305,.934,-.243],[.293,.852,-.035],[.256,.710,-.120],[.214,.663,-.331],[.207,.762,-.463]],hex('cdd2d2'),MAT.paint,.013,.013);
  panel(m,s,[[.22,.756,-.484],[.246,.728,-.332],[.231,.656,-.138],[.193,.663,-.366]],dark,MAT.plastic,.005,.004);
  flatBolt(m,s,.314,.908,-.246,.006);flatBolt(m,s,.267,.720,-.151,.006);
 }else{
  panel(m,s,[[.151,1.108,-.845],[.2,1.108,-.665],[.239,1.035,-.476],[.271,.964,-.238],[.243,.858,.021],[.171,.785,.145],[.177,.921,-.444]],paint,MAT.paint,.012,.014);
  panel(m,s,[[.174,1.012,-.807],[.238,.987,-.619],[.257,.933,-.404],[.256,.826,-.150],[.212,.653,.062],[.176,.512,-.226],[.184,.699,-.459]],dark,MAT.plastic,.013,.017);
  panel(m,s,[[.266,.936,-.387],[.262,.898,-.279],[.255,.874,-.131],[.236,.837,-.181],[.245,.901,-.315]],trim,MAT.paint,.006,.008);
  panel(m,s,[[.169,.79,.095],[.169,.797,.378],[.142,.846,.80],[.148,.744,.612],[.147,.697,.234]],paint,MAT.paint,.011,.009);
 }
 }}
function cockpitV5(body,front,wind,cfg){let k=cfg.kind,barY=cfg.barY,barZ=-.37,round=hex('202a30'),dark=hex('222d33'),paint=hex(cfg.body),trim=hex(cfg.trim);
 if(k===0){angularHull(body,[[-.88,1.014,.184,.198],[-.79,1.066,.252,.289],[-.65,1.070,.283,.319],[-.48,1.005,.238,.245]],dark,MAT.plastic);lensTower(body,1.045,-.888,0);
 for(let s of [-1,1])panel(body,s,[[.103,1.118,-.812],[.146,1.084,-.66],[.167,.978,-.49],[.129,.894,-.62]],paint);
 advScreen(wind,1.12,1.435,-.795,-.608,.129,.113);
 }else if(k===1){angularHull(body,[[-.88,1.038,.183,.253],[-.77,1.085,.249,.325],[-.63,1.057,.260,.355],[-.48,.965,.245,.283]],hex('263239'),MAT.plastic);lensTower(body,1.063,-.888,1);
 for(let s of [-1,1]){panel(body,s,[[.101,1.161,-.80],[.143,1.112,-.67],[.15,.998,-.52],[.13,.92,-.61]],hex('303c44'),MAT.plastic);panel(body,s,[[.12,.975,-.70],[.151,.948,-.56],[.153,.884,-.49],[.113,.884,-.68]],hex('e0e1da'))}
 advScreen(wind,1.15,1.46,-.795,-.622,.130,.114);
 }else if(k===2){angularHull(body,[[-.985,.924,.117,.073],[-.85,.961,.325,.135],[-.70,1.015,.438,.194],[-.50,1.005,.439,.284]],paint);angularHull(body,[[-.902,1.055,.305,.133],[-.74,1.105,.368,.22],[-.51,1.058,.328,.224]],hex('19282f'),MAT.plastic);lensPair(body,.092,1.049,-.908,.159,.079,.014);
 for(let s of [-1,1])panel(body,s,[[.131,1.123,-.756],[.194,1.112,-.641],[.226,1.025,-.465],[.207,.955,-.70]],paint);
 advScreen(wind,1.13,1.44,-.754,-.558,.186,.155);
 }else{angularHull(body,[[-.94,.991,.126,.100],[-.855,1.048,.291,.205],[-.68,1.073,.432,.242],[-.49,1.021,.39,.256]],paint);angularHull(body,[[-.946,.984,.251,.077],[-.837,.966,.396,.137],[-.64,.925,.393,.185]],hex('1c252b'),MAT.plastic);lensPair(body,.100,.985,-.949,.167,.048,.025);
 for(let s of [-1,1]){panel(body,s,[[.13,1.096,-.847],[.172,1.125,-.672],[.212,1.038,-.482],[.158,.992,-.771]],paint);panel(body,s,[[.174,1.007,-.81],[.22,.961,-.60],[.197,.866,-.45],[.159,.89,-.67]],hex('242d33'),MAT.plastic)}
 advScreen(wind,1.105,1.385,-.791,-.568,.163,.146,true)}
 // Upper fairing stays still with the main chassis; only fork and handlebar steer.
 let dashY=cfg.dashY,dashZ=cfg.dashZ;body.box(0,dashY,dashZ,.244,.124,.050,hex('1e292e'),MAT.plastic);body.box(0,dashY+.002,dashZ+.027,.220,.103,.007,hex('a1c2bb'),4);body.box(0,dashY+.037,dashZ+.032,.202,.010,.005,hex('42646a'),4);body.box(0,dashY-.041,dashZ+.032,.200,.005,.005,hex('42646a'),4);
 for(let s of [-1,1]){let W=k===2?.465:k===4?.420:.426;let grip=[s*W,barY,barZ+.075];tubePath(front,[[s*.064,barY-.058,barZ],[s*.21,barY-.026,barZ+.013],[s*(W-.11),barY,barZ+.047],grip],.0135,hex('879194'),MAT.alloy,14);
 front.tube([s*(W-.105),barY,barZ+.048],grip,.025,.024,hex('282f31'),MAT.rubber,16);for(let i=0;i<7;i++){let q=.011*i;front.tube([s*(W-.093+q),barY,barZ+.052+.23*q],[s*(W-.088+q),barY,barZ+.053+.23*q],.026,.026,hex('3c4446'),MAT.rubber,8)}
 roundedCase(front,s*(W-.124),barY+.006,barZ+.045,.046,.048,.048,round,MAT.plastic,.011);tubePath(front,[[s*(W-.14),barY-.014,barZ-.014],[s*(W-.068),barY-.018,barZ-.007],[s*(W+.008),barY-.018,barZ+.034]],.007,hex('a0aaad'),MAT.alloy,8);
 // Hand guards are thin protective shells, not rectangular blocks.
 panel(front,s,[[W-.145,barY+.025,barZ-.037],[W+.008,barY+.05,barZ-.045],[W+.025,barY+.018,barZ+.060],[W-.014,barY-.021,barZ+.043]],hex(k===1?'d96616':k===0?'154eab':'29353a'),MAT.plastic,.012,.006);
 let mx=s*(W+.006),my=barY+.195,mz=barZ-.03;tubePath(front,[[s*(W-.11),barY+.04,barZ+.025],[s*(W-.065),barY+.15,barZ+.013],[mx,my,mz]],.008,round,MAT.metalDark,9);
 front.ellipsoid(mx,my,mz,.085,.045,.032,round,MAT.plastic,22,10);front.ellipsoid(mx,my,mz+.028,.075,.035,.007,hex('9cafb9'),MAT.chrome,22,9);
 body.ellipsoid(s*(k===2?.235:k===4?.204:.154),k===2?.996:1.00,-.685,.018,.012,.035,hex('e59b33'),MAT.tail,16,8)
 }
}
function forkV5(body,front,lower,cfg){const k=cfg.kind,F=FAX,y=cfg.rF,up=cfg.barY-.08,topZ=-.43,col=hex(k===3?'b49b60':k===1?'a9aeb1':k===0?'333d42':k===2?'727e83':'30383c'),steel=hex('c0cbd0');
 for(let s of [-1,1]){let x=s*(k===2?.128:.113);let lo=[x,y,F],mid=[x,y+.32,-.61],hi=[x,up,topZ];front.tube(mid,hi,k===1?.029:.028,k===1?.028:.026,col,MAT.alloy,22);front.tube([x,up-.024,topZ-.012],[x,up+.008,topZ+.005],.033,.032,steel,MAT.alloy,22);lower.tube(lo,[x,y+.49,-.55],.021,.021,steel,MAT.chrome,24);lower.tube(lo,[x,y+.17,-.692],.033,.031,hex(k===3?'bb242c':'3a454b'),k===3?MAT.paint:MAT.metalDark,18);if(k===3)panel(lower,s,[[.102,y+.037,-.761],[.136,y+.078,-.70],[.133,y+.285,-.62],[.1,y+.306,-.652]],hex('d82730'),MAT.paint,.009,.009);lower.tube([x,y+.17,-.692],[x,y+.20,-.68],.034,.034,hex('202a2d'),MAT.rubber,18);lower.tube([x,y+.005,F],[x+s*.022,y+.005,F],.027,.026,steel,MAT.alloy,16);bolt(lower,x+s*.025,y+.005,F,s,.0105);
 let cx=s*(cfg.tyreF*.51+.022);if(k!==3||s===-1){roundedCase(lower,cx,y+.085,F+.123,.047,.093,.069,hex('373e42'),MAT.metalDark,.012);for(let j=0;j<2;j++)bolt(lower,cx+s*.024,y+.060+j*.041,F+.123,s,.0055);}tubePath(lower,[[cx,y+.133,F+.10],[x,y+.256,F+.12],[x,y+.398,F+.17]],.0048,hex('232b2e'),MAT.rubber,7);
 if(k!==2)tubePath(front,[[x,y+.398,F+.17],[x+s*.012,y+.51,-.47],[s*.265,up+.07,-.39]],.0048,hex('262f32'),MAT.rubber,7);
 }
 front.box(0,up-.023,topZ,.266,.033,.091,hex('343f44'),MAT.metalDark);front.box(0,y+.34,-.60,.265,.032,.078,hex('34434a'),MAT.metalDark);
 if(k===2){ // visible front A-arm and central shock suggest the characteristic linkage; simplified physics.
  for(let s of [-1,1]){body.tube([s*.145,.696,-.177],[s*.105,.688,-.55],.022,.026,hex('6b777d'),MAT.alloy,14);body.tube([s*.105,.688,-.55],[0,.682,-.635],.028,.028,hex('65757a'),MAT.alloy,14)}
  body.tube([0,.641,-.519],[0,.902,-.334],.027,.025,hex('adb6b7'),MAT.alloy,16);coil(body,[0,.662,-.504],[0,.874,-.353],.041,6,hex('555c5e'));
 }
 // The KTM-style tall mudguard follows the steering; low fenders follow the unsprung slider.
 if(k===1||k===3){let off=k===3?.072:0;angularHull(front,[[-1.15,.814,.082,.026],[-1.02,.852,.155,.037],[-.78,.875,.185,.045],[-.55,.839,.160,.037],[-.462,.815,.117,.027]].map(q=>[q[0],q[1]+off,q[2],q[3]]),hex(cfg.body))}
 else {let r=cfg.rF,arc=[[-1.09,r+.065,.100,.023],[-1.015,r+.209,.164,.038],[-.87,r+.312,.185,.040],[-.74,r+.346,.194,.035],[-.58,r+.291,.174,.040],[-.48,r+.204,.135,.032]];loft(lower,arc.map(q=>[q[0],q[1]+.028,q[2],q[3]]),hex(k===0?'303c43':k===2?'233139':'222d32'),MAT.plastic,14)}
}
function frameV5(body,swing,shock,cfg){let k=cfg.kind,frame=hex(k===1?'c35b16':'323c42'),al=hex(k===2?'616f75':k===1?'404a4e':k===4?'3c494d':'4b5a61'),r=cfg.rR;
 for(let s of [-1,1]){let x=s*(k===2?.185:.155);if(k!==2){for(let [a,b,t] of [[[x,.865,-.41],[x,.48,.12],.027],[[x,.48,.12],[x,.80,.37],.027],[[x,.80,.37],[x,.865,-.41],.022],[[x,.45,.096],[x,.32,-.07],.023],[[x,.32,-.07],[x,.64,-.32],.023]])body.tube(a,b,t,t,frame,MAT.metalDark,12)}else if(s===1){angularHull(body,[[-.27,.66,.40,.19],[.04,.59,.395,.235],[.31,.66,.33,.15]],hex('333e45'),MAT.metalDark)}
 body.tube([x,.485,.13],[s*.105,cfg.seat-.12,.87],.014,.016,al,MAT.metalDark,10);body.tube([x,.79,.38],[s*.105,cfg.seat-.12,.87],.022,.019,frame,MAT.metalDark,10);
 let px=s*.205;body.box(px,cfg.peg,.15,.13,.025,.075,hex('828d90'),MAT.alloy);for(let i=0;i<5;i++)body.box(px,cfg.peg+.016,.125+i*.012,.127,.005,.005,hex('242c30'),MAT.plastic);body.tube([px,cfg.peg+.05,.145],[px+s*.029,cfg.peg+.018,-.003],.007,.007,hex('626f73'),MAT.alloy,9);
 if(k!==2){let sx=s*(cfg.tyreR*.48+.035);panel(swing,s,[[.135,PIVOT_Y,.13],[Math.abs(sx),r+.070,.67],[Math.abs(sx),r+.043,.80],[Math.abs(sx),r-.038,.78],[.14,PIVOT_Y-.066,.20]],hex(k===1?'414b4e':k===4?'333c42':'667278'),MAT.alloy,.024,.008);swing.tube([s*.14,.458,.19],[sx,r,.76],.028,.031,al,MAT.alloy,14);bolt(swing,sx+s*.030,r,.76,s,.018)}
 }
 if(k===2){let x=-.13;panel(swing,-1,[[.135,.517,.11],[.188,.407,.60],[.154,r+.10,.76],[.146,r-.093,.76],[.160,.397,.196]],hex('424f56'),MAT.alloy,.050,.019);swing.tube([x,.477,.12],[-.164,r,.76],.054,.058,hex('5f6e74'),MAT.alloy,24);swing.tube([-.144,r,.76],[-.205,r,.76],.116,.110,hex('455159'),MAT.metalDark,28);bolt(swing,-.210,r,.76,-1,.026)}
 else{let x=cfg.tyreR*.55+.019;for(let dy of [-.043,.056]){swing.tube([x,.455+dy,.15],[x,r+dy,.73],.008,.008,hex('7c8079'),MAT.alloy,8);for(let j=0;j<22;j++){let t=j/22;swing.box(x,lerp(.455+dy,r+dy,t),lerp(.16,.725,t),.017,.013,.013,hex('858b82'),MAT.alloy)}}}
 shock.tube([0,.486,.26],[0,cfg.seat-.075,.14],.023,.026,hex('bac4c6'),MAT.chrome,18);coil(shock,[0,.508,.254],[0,cfg.seat-.100,.15],.045,8,hex(k===1?'ddd8ca':k===2?'4a5254':'c2c9c7'));
}
function tailV5(m,cfg){let k=cfg.kind,y=cfg.seat;
 m.box(0,y-.045,1.041,.168,.040,.026,hex('711b21'),MAT.tail);m.box(0,y-.036,1.058,.137,.018,.005,hex('dd343d'),4);m.tube([0,y-.095,.99],[0,y-.22,1.07],.020,.015,hex('263036'),MAT.plastic,8);m.box(0,y-.22,1.075,.174,.10,.018,hex('242e34'),MAT.plastic);m.box(0,y-.218,1.086,.160,.085,.008,hex('b5b9b6'),1);
 for(let s of [-1,1]){m.tube([s*.08,y-.12,1.012],[s*.207,y-.13,1.035],.009,.009,hex('242e34'),MAT.plastic,8);m.ellipsoid(s*.208,y-.13,1.037,.036,.012,.018,hex('cb871d'),MAT.tail,14,7);
 let h=y+.010; if(k===2||k===4){tubePath(m,[[s*.13,h,.60],[s*.19,h+.055,.83],[s*.135,h+.054,.99]],.0125,hex('66747a'),MAT.alloy,9)}else{m.tube([s*.092,h+.020,.87],[s*.092,h+.025,1.008],.011,.011,hex('343e43'),MAT.metalDark,8)}}
 if(k===2)for(let z=.84;z<1.005;z+=.043)m.box(0,y+.061,z,.285,.019,.028,hex('30393e'),MAT.metalDark)
}
function riderV5(m,cfg,arms=true){let y=cfg.seat,by=cfg.barY,py=cfg.peg;let torso=hex('405b56'),cloth=hex('28393d');m.ellipsoid(0,y+.236,.152,.218,.268,.167,torso,1,22,13);m.tube([0,y+.078,.24],[0,y+.39,.105],.185,.206,torso,1,18);m.ellipsoid(0,y+.245,.311,.150,.164,.046,hex('233539'),1,18,10);m.box(0,y+.369,.353,.176,.024,.006,hex('d4dfcb'),1);
 m.ellipsoid(0,y+.602,-.025,.152,.178,.177,hex('e2e4e0'),MAT.paint,28,16);m.ellipsoid(0,y+.623,-.166,.130,.078,.049,hex('273b44'),MAT.lamp,24,12);m.box(0,y+.568,-.180,.195,.054,.072,hex('d1d6d3'),MAT.plastic);m.box(0,y+.747,-.071,.223,.022,.143,hex('303b42'),MAT.plastic);m.ellipsoid(0,y+.594,.135,.085,.050,.012,hex('283d45'),MAT.plastic,16,8);
 for(let s of [-1,1]){let shoulder=[s*.197,y+.384,.111],elbow=[s*.325,lerp(y+.384,by,.57),-.047],hand=cfg.ducati?[s*DUCATI_DATA.meta.bar[0],by,DUCATI_DATA.meta.bar[2]]:[s*(cfg.kind===2?.44:cfg.kind===4?.40:.407),by,cfg.imported&&!cfg.hybrid?-.20:-.296];m.ellipsoid(...shoulder,.094,.106,.088,cloth,1,16,9);if(arms){m.tube(shoulder,elbow,.078,.065,torso,1,14);m.ellipsoid(...elbow,.065,.069,.061,cloth,1,12,8);m.tube(elbow,hand,.061,.045,torso,1,14);m.ellipsoid(...hand,.050,.043,.063,hex('202a2c'),MAT.rubber,14,9);}
 let hip=[s*.135,y+.055,.23],knee=[s*.214,lerp(py,y,.56),-.095],ankle=[s*.216,py+.048,.17];m.tube(hip,knee,.103,.085,cloth,1,15);m.ellipsoid(...knee,.091,.100,.083,hex('253236'),1,15,8);m.tube(knee,ankle,.074,.060,cloth,1,14);roundedCase(m,s*.216,py+.032,.107,.116,.075,.235,hex('232c2e'),MAT.rubber,.014);m.box(s*.216,py+.001,.107,.122,.021,.235,hex('3c4548'),MAT.rubber)}
}
// Fifth motorcycle, an original road-legal-enduro interpretation of the supplied 2019 CRF450L reference.
function makeCRF(cfg){let body=new Mesh(),front=new Mesh(),lower=new Mesh(),swing=new Mesh(),shock=new Mesh(),wind=new Mesh(),rider=new Mesh(),paint=hex('d8272d'),whiteP=hex('e8e9e6'),al=hex('adb8bb'),dark=hex('303b40'),blackP=hex('242c2f'),y=cfg.seat;
 // Aluminium twin-spar frame, sculpted swingarm, compact single-cylinder engine and long shock.
 for(let s of [-1,1]){panel(body,s,[[.114,.950,-.385],[.154,.862,-.296],[.173,.535,.136],[.145,.456,.17],[.13,.505,.005],[.111,.744,-.35]],al,MAT.alloy,.039,.016);
 tubePath(body,[[s*.113,.785,-.35],[s*.131,.544,-.31],[s*.134,.296,-.16],[s*.131,.28,.19],[s*.144,.477,.13]],.022,al,MAT.alloy,12);body.tube([s*.14,.48,.12],[s*.095,.865,.91],.019,.018,hex('849095'),MAT.alloy,10);body.tube([s*.128,.83,.34],[s*.095,.865,.91],.016,.016,al,MAT.alloy,10);
 let x=s*.112;panel(swing,s,[[.126,.495,.13],[.138,.402,.58],[.124,cfg.rR+.036,.78],[.119,cfg.rR-.038,.78],[.125,.427,.185]],al,MAT.alloy,.027,.008);swing.tube([s*.13,.465,.17],[x,cfg.rR,.76],.026,.026,al,MAT.alloy,12);bolt(swing,x+s*.027,cfg.rR,.76,s,.016);
 body.box(s*.20,cfg.peg,.15,.123,.022,.069,hex('879195'),MAT.alloy);for(let z=.122;z<.183;z+=.012)body.box(s*.20,cfg.peg+.013,z,.12,.005,.006,blackP,MAT.plastic);body.tube([s*.185,cfg.peg+.048,.145],[s*.202,cfg.peg+.018,-.015],.007,.007,al,MAT.alloy,8)
 }
 body.ellipsoid(0,.438,.033,.162,.148,.158,dark,MAT.metalDark,31,16);roundedCase(body,0,.574,-.080,.219,.254,.192,hex('444c4f'),MAT.metalDark,.023);for(let q=0;q<7;q++)body.box(0,.513+q*.020,-.087,.232,.006,.207,hex('586569'),MAT.alloy);roundedCase(body,0,.712,-.10,.236,.070,.218,al,MAT.alloy,.018);body.tube([0,.739,-.115],[0,.764,-.115],.019,.019,blackP,MAT.plastic,12);
 for(let s of [-1,1]){let xx=s*.155;body.tube([xx-s*.011,.435,.048],[xx+s*.023,.435,.048],.114,.105,dark,MAT.metalDark,34);body.tube([xx+s*.023,.435,.048],[xx+s*.026,.435,.048],.079,.079,hex('515d61'),MAT.metalDark,28);radialBolts(body,xx+s*.025,.435,.048,.095,s,8);roundedCase(body,s*.105,.702,-.281,.114,.247,.067,hex('333e42'),MAT.metalDark,.011);for(let q=0;q<20;q++)body.box(s*.105,.590+q*.011,-.318,.102,.004,.012,hex('879397'),MAT.alloy);tubePath(body,[[s*.147,.778,-.274],[s*.148,.689,-.143],[s*.129,.606,.015]],.012,blackP,MAT.rubber,8)}
 tubePath(body,[[.034,.650,-.177],[.095,.546,-.260],[.135,.425,-.201],[.167,.469,.105],[.190,.662,.377],[.196,.774,.555]],.030,hex('a1a39c'),MAT.alloy,16);
 let a=[.196,.774,.555],b=[.20,.868,1.007],dir=unit(sub(b,a));body.tube(a,lerpVec(a,b,.12),.030,.058,al,MAT.alloy,24);body.tube(lerpVec(a,b,.12),lerpVec(a,b,.86),.058,.061,hex('a0aaac'),MAT.alloy,32);body.tube(lerpVec(a,b,.86),b,.061,.045,hex('414d52'),MAT.metalDark,26);body.tube(b,add(b,mul(dir,.006)),.034,.034,hex('151c20'),MAT.plastic,23);
 angularHull(body,[[-.24,.311,.244,.079],[-.10,.296,.285,.063],[.24,.311,.255,.063],[.32,.340,.181,.074]],hex('232b2e'),MAT.plastic);
 shock.tube([0,.495,.28],[0,.844,.174],.022,.025,hex('bdc7c9'),MAT.chrome,18);coil(shock,[0,.519,.272],[0,.817,.179],.047,9,hex('d7d9d4'));let xx=cfg.tyreR*.55+.014;for(let yy of [-.047,.063]){swing.tube([xx,.454+yy,.14],[xx,cfg.rR+yy,.737],.008,.008,hex('6f786f'),MAT.alloy,8);for(let i=0;i<23;i++){let t=i/22;swing.box(xx,lerp(.454+yy,cfg.rR+yy,t),lerp(.15,.73,t),.016,.012,.014,hex('89918c'),MAT.alloy)}}swing.box(xx,.443,.39,.024,.044,.355,blackP,MAT.plastic);
 // Narrow tank under a long, flat red MX-inspired saddle, white side-number panels.
 angularHull(body,[[-.49,.902,.186,.166],[-.31,.951,.273,.196],[-.08,.941,.264,.17],[.15,.896,.190,.104],[.33,.878,.165,.070]],paint);
 angularHull(body,[[.30,.865,.20,.108],[.55,.877,.21,.091],[.85,.900,.192,.076],[1.09,.919,.104,.037]],paint);
 loft(body,[[-.29,.952,.166,.077],[.04,.929,.181,.077],[.35,.928,.194,.073],[.65,.932,.181,.075],[.855,.944,.15,.069],[.98,.945,.105,.038]],hex('ce2529'),MAT.seat,16);
 body.tube([0,1.049,-.27],[0,1.062,-.27],.041,.039,blackP,MAT.plastic,20);
 for(let s of [-1,1]){panel(body,s,[[.111,.934,-.462],[.157,.954,-.23],[.148,.863,.055],[.136,.743,-.025],[.136,.629,-.27],[.101,.738,-.425]],paint,MAT.paint,.014,.018);
 panel(body,s,[[.158,.929,-.276],[.168,.901,-.139],[.158,.828,-.047],[.151,.818,-.241],[.145,.743,-.237]],whiteP,MAT.paint,.004,.013);
 panel(body,s,[[.149,.854,.135],[.149,.898,.422],[.113,.919,.948],[.151,.780,.62],[.144,.708,.319]],whiteP,MAT.paint,.013,.012);
 panel(body,s,[[.155,.88,.422],[.118,.919,.948],[.123,.905,1.025],[.155,.815,.697]],paint,MAT.paint,.005,.006);flatBolt(body,s,.171,.897,-.137,.005);flatBolt(body,s,.158,.847,.416,.005)}
 // The road-legal headlight mask is short and carries no touring screen.
 angularHull(front,[[-.758,1.078,.134,.119],[-.663,1.120,.205,.211],[-.520,1.103,.159,.178]],whiteP,MAT.paint);faceLens(front,[[-.057,1.152,-.767],[.057,1.152,-.767],[.053,1.061,-.777],[-.053,1.061,-.777]],hex('d8eaf0'),MAT.lamp);for(let s of [-1,1])panel(front,s,[[.07,1.203,-.663],[.103,1.147,-.574],[.085,1.039,-.630],[.066,1.040,-.75]],paint);
 body.box(0,cfg.dashY,cfg.dashZ,.214,.097,.045,blackP,MAT.plastic);body.box(0,cfg.dashY+.002,cfg.dashZ+.025,.194,.078,.007,hex('a6c3b9'),4);
 for(let s of [-1,1]){let W=.417,by=cfg.barY;let grip=[s*W,by,-.29];tubePath(front,[[s*.065,by-.050,-.39],[s*.22,by-.027,-.37],[s*(W-.11),by,-.32],grip],.0145,al,MAT.alloy,13);front.tube([s*(W-.106),by,-.32],grip,.024,.024,blackP,MAT.rubber,16);for(let j=0;j<6;j++){let v=.012*j;front.tube([s*(W-.096+v),by,-.318+v*.27],[s*(W-.092+v),by,-.317+v*.27],.026,.026,hex('40484a'),MAT.rubber,8)}
 roundedCase(front,s*(W-.122),by+.008,-.323,.045,.045,.047,dark,MAT.plastic,.010);tubePath(front,[[s*(W-.132),by-.015,-.383],[s*(W-.055),by-.025,-.38],[s*W,by-.022,-.326]],.007,al,MAT.alloy,8);tubePath(front,[[s*(W-.13),by+.024,-.334],[s*(W-.058),by+.146,-.324],[s*(W+.008),by+.193,-.326]],.0075,dark,MAT.metalDark,8);front.ellipsoid(s*(W+.011),by+.193,-.326,.075,.042,.029,blackP,MAT.plastic,20,10);front.ellipsoid(s*(W+.011),by+.193,-.301,.064,.035,.006,hex('a0b0b7'),MAT.chrome,18,8);front.ellipsoid(s*.127,1.061,-.673,.014,.012,.027,hex('d89735'),MAT.tail,16,8)}
 body.box(0,.916,1.067,.095,.028,.021,hex('b3222c'),MAT.tail);body.box(0,.808,1.065,.148,.083,.012,hex('c9cccb'),1);body.tube([0,.875,1.028],[0,.806,1.06],.010,.010,dark,MAT.plastic,8);
 forkV5(body,front,lower,cfg);riderV5(rider,cfg);return {body:body.upload(),rider:rider.upload(),front:front.upload(),lower:lower.upload(),swing:swing.upload(),shock:shock.upload(),wind:wind.upload(),fw:wheelV5(cfg,true),rw:wheelV5(cfg,false)}
}

// V8: rebuilt articulated assemblies on the cleaned photographed chassis.
// Components are separate meshes; only their mechanically associated pivots move.
function hybridScreen(wind,body,loY,hiY,loZ,hiZ,w0,w1,dark=false){
 let glass=hex(dark?'526e81':'9abfce');
 function pt(x,t){let neck=smooth(.82,1,t)*(.012+.011*x*x),width=lerp(w0,w1,t)-neck;return [x*width,lerp(loY,hiY,t)-.050*Math.pow(Math.abs(x),5)*smooth(.62,1,t),lerp(loZ,hiZ,t)+.065*x*x+.014*Math.sin(t*PI)]}
 for(let i=0;i<24;i++)for(let j=0;j<12;j++){let a=-1+i/12,b=-1+(i+1)/12,t=j/12,q=(j+1)/12;wind.quad(pt(a,t),pt(b,t),pt(b,q),pt(a,q),glass,MAT.screen)}
 for(let side of [-1,1]){let edge=Array.from({length:15},(_,j)=>pt(side,j/14));tubePath(body,edge,.002,hex('48595d'),MAT.metalDark,7);}
 let top=Array.from({length:20},(_,i)=>pt(-1+2*i/19,1));tubePath(body,top,.002,hex('677f86'),MAT.alloy,7);
}
function hybridMotorcycle(cfg){
 const body=new Mesh(),front=new Mesh(),lower=new Mesh(),swing=new Mesh(),shock=new Mesh(),wind=new Mesh(),rider=new Mesh(),mirrors=new Mesh(),luggage=new Mesh(),stand=new Mesh();
 const k=cfg.kind,barY=cfg.barY,barZ=-.37,W=k===2?.445:k===4?.414:.426;
 const dark=hex('222a2e'),metalGrey=hex('888e90'),alum=hex('b5bab9'),rubber=hex('202527');
 // Robust rebuilt suspension and drive from dedicated, category-specific geometry.
 forkV5(body,front,lower,cfg);
 // Frame/swing generator: discard static duplicated frame, keep drive/swing and rear shock.
 frameV5(new Mesh(),swing,shock,cfg);
 // Subframe joint caps and inner wheel wells close the cut surfaces.
 for(let sign of [-1,1]){
  const sx=sign*.132;
  body.tube([sx-.013,.482,.13],[sx+.013,.482,.13],.035,.035,alum,MAT.alloy,18);
  body.tube([sx,.486,.105],[sx,.607,.07],.019,.022,dark,MAT.metalDark,14);
  // Foot controls on separate support arms
  const px=sign*.197;
  body.tube([sign*.128,cfg.peg+.058,.13],[px,cfg.peg,.15],.018,.021,metalGrey,MAT.alloy,12);
  body.box(px,cfg.peg,.15,.116,.023,.066,metalGrey,MAT.alloy);
  for(let i=0;i<5;i++)body.box(px,cfg.peg+.014,.122+i*.013,.10,.005,.005,dark,MAT.rubber);
  // fixed brackets above rear axle, not attached to the rotating rim
  body.tube([sign*.10,cfg.seat-.12,.78],[sign*.125,cfg.seat-.20,.63],.014,.016,dark,MAT.metalDark,12);
 }
 // Covered rear inner fender creates a visual closure between original tail and wheel.
 const rr=cfg.rR;
 loft(body,[[.39,rr+.31,.096,.025],[.54,rr+.355,.196,.025],[.75,rr+.39,.218,.027],[.96,rr+.333,.15,.026]],dark,MAT.plastic,12);
 // rebuild steering: independent grips, controls, levers and mirrors
 for(let s of [-1,1]){
  let grip=[s*W,barY,barZ+.075];
  tubePath(front,[[s*.063,barY-.058,barZ],[s*.21,barY-.026,barZ+.013],[s*(W-.11),barY,barZ+.047],grip],.014,metalGrey,MAT.alloy,16);
  front.tube([s*(W-.107),barY,barZ+.048],grip,.025,.024,rubber,MAT.rubber,18);
  for(let j=0;j<9;j++){let q=.010*j;front.tube([s*(W-.099+q),barY,barZ+.050+.24*q],[s*(W-.095+q),barY,barZ+.051+.24*q],.026,.026,hex('343a3b'),MAT.rubber,12)}
  front.tube(grip,[s*(W+.009),barY,barZ+.078],.023,.022,metalGrey,MAT.alloy,18);
  roundedCase(front,s*(W-.123),barY+.006,barZ+.03,.045,.049,.048,dark,MAT.plastic,.012);
  tubePath(front,[[s*(W-.14),barY-.012,barZ-.018],[s*(W-.073),barY-.021,barZ-.016],[s*(W+.01),barY-.018,barZ+.031]],.007,alum,MAT.alloy,10);
  if(k===1||k===2)panel(front,s,[[W-.152,barY+.027,barZ-.04],[W+.006,barY+.05,barZ-.055],[W+.026,barY+.019,barZ+.061],[W-.014,barY-.021,barZ+.043]],hex(k===1?'e66d1d':'252b2d'),MAT.plastic,.012,.007);
  let mx=s*(W-.006),my=barY+.198,mz=barZ-.03;
  tubePath(mirrors,[[s*(W-.13),barY+.033,barZ+.024],[s*(W-.07),barY+.142,barZ+.007],[mx,my,mz]],.008,dark,MAT.metalDark,12);
  mirrors.ellipsoid(mx,my,mz,k===1?.070:.084,k===1?.059:.043,.027,dark,MAT.plastic,28,12);
  mirrors.ellipsoid(mx,my,mz+.024,k===1?.060:.074,k===1?.049:.035,.006,hex('8d9da6'),MAT.chrome,28,12);
 }
 front.box(0,barY-.060,barZ,.160,.034,.058,metalGrey,MAT.metalDark);
 // Main fairing stays on chassis. Use model-specific new windshield, mounting structure and lamps.
 // Retain original tank & body graphics, add only a compact rebuilt upper face.
 if(k===1){
  angularHull(body,[[-.802,1.055,.128,.187],[-.765,1.069,.192,.252],[-.68,1.056,.226,.255],[-.57,1.022,.244,.234],[-.44,.994,.257,.16]],hex('242e36'),MAT.plastic);
  lensTower(body,1.057,-.809,1);
  // short white and orange fairing flanks blend into the captured tank graphics
  for(let sg of [-1,1]){
   panel(body,sg,[[.064,1.143,-.773],[.109,1.138,-.648],[.139,1.052,-.476],[.139,.972,-.52],[.081,.972,-.760]],hex('d4d7d4'),MAT.paint,.009,.005);
   panel(body,sg,[[.096,1.123,-.71],[.133,1.104,-.556],[.143,1.079,-.484],[.134,1.049,-.535],[.110,1.082,-.706]],hex('db5c18'),MAT.paint,.005,.004);
   // lower fork protection guards and brake-hose anchoring
   let x=sg*.114, y=cfg.rF;
   panel(lower,sg,[[.094,y+.036,-.777],[.144,y+.078,-.714],[.142,y+.244,-.640],[.112,y+.274,-.656]],hex('414d54'),MAT.plastic,.011,.006);
   panel(lower,sg,[[.145,y+.085,-.715],[.146,y+.129,-.696],[.144,y+.220,-.654],[.139,y+.174,-.669]],hex('e46d23'),MAT.paint,.003,.004);
  }
  hybridScreen(wind,body,1.128,1.44,-.772,-.578,.104,.117);
 }else if(k===2){
  // Original asymmetric headlamp and beak retained; replace only screen.
  body.box(0,1.083,-.51,.19,.09,.10,dark,MAT.plastic);
  hybridScreen(wind,body,1.113,1.435,-.737,-.532,.162,.148);
 }else{
  // Original sport-touring nose retained; new tinted screen and bridge.
  angularHull(body,[[-.72,1.017,.19,.103],[-.59,1.061,.27,.112],[-.43,1.03,.22,.115]],hex('283943'),MAT.plastic);
  hybridScreen(wind,body,1.071,1.383,-.73,-.50,.150,.137,true);
 }
 // Compact cockpit cover fills irregular cut edges and routes cables toward the steering.
 const dashY2=cfg.dashY;
 angularHull(body,[[-.62,dashY2-.052,.17,.066],[-.51,dashY2-.034,.22,.068],[-.40,dashY2-.06,.24,.055]],dark,MAT.plastic);
 // Exhaust and collector geometry bridges trimmed lower scan surfaces.
 if(k===4){
  for(let j of [-1,0,1])tubePath(body,[[j*.083,.432,-.29],[j*.071,.327,-.36],[j*.059,.235,-.28],[j*.043,.188,-.10],[j*.030,.185,.045]],.018,hex('94877b'),MAT.alloy,16);
  angularHull(body,[[-.15,.202,.215,.105],[-.06,.197,.282,.112],[.12,.195,.296,.091],[.32,.219,.257,.091],[.40,.248,.195,.087]],hex('626a6c'),MAT.alloy);
  tubePath(body,[[.113,.216,.247],[.156,.244,.335],[.193,.276,.414]],.044,hex('929b9d'),MAT.alloy,24);
  body.tube([.193,.276,.414],[.211,.288,.436],.042,.040,hex('555c60'),MAT.metalDark,24);
  body.tube([.211,.288,.436],[.215,.291,.441],.027,.027,hex('161c1e'),MAT.rubber,24);
  panel(body,1,[[.128,.21,-.19],[.155,.24,.03],[.150,.258,.28],[.121,.19,.28]],hex('9ba5a7'),MAT.alloy,.006,.003);
 }else{
  // retain photographed silencer, but restore pipe toward the chassis.
  const x=k===1?.203:.229;
  tubePath(body,[[.12,.267,.11],[.15,.256,.29],[x,.385,.40],[x,k===1?.66:.51,.55]],k===1?.029:.034,hex('928e84'),MAT.alloy,18);
 }
 // Mounting braces, small fasteners and dash with live speed digits drawn in cockpit.
 const lo=k===1?1.12:k===2?1.11:1.07,frontZ=k===1?-.785:k===2?-.737:-.73;
 for(let s of [-1,1]){
  body.tube([s*.102,lo-.11,frontZ+.12],[s*.105,lo+.115,frontZ+.09],.007,.007,dark,MAT.metalDark,14);
  body.ellipsoid(s*.104,lo+.052,frontZ+.005,.008,.008,.009,metalGrey,MAT.alloy,14,7);
 }
 const dashY=cfg.dashY,dashZ=cfg.dashZ;
 roundedCase(body,0,dashY,dashZ,.231,.103,.051,dark,MAT.plastic,.012);
 body.box(0,dashY+.002,dashZ+.027,.203,.080,.006,hex('89a6a4'),4);
 body.box(0,dashY+.030,dashZ+.031,.195,.006,.003,hex('384d50'),4);
 // Clean, anonymous rear light/registration holder. Removes photographed license plates.
 const ty=cfg.seat+.045;
 body.box(0,ty-.105,1.03,.145,.041,.045,hex('71242a'),MAT.tail);body.box(0,ty-.103,1.055,.122,.021,.005,hex('c82a33'),MAT.tail);
 body.tube([0,ty-.095,.98],[0,ty-.26,1.06],.018,.015,dark,MAT.plastic,12);
 body.box(0,ty-.268,1.062,.129,.072,.012,hex('27323a'),MAT.plastic);
 body.box(0,ty-.268,1.070,.119,.060,.005,hex('c7ccca'),MAT.alloy);
 for(let i=0;i<6;i++)body.box(-.041+i*.016,ty-.266,1.074,.006,.016,.002,dark,MAT.plastic);
 // Side stand: present in stationary garage, retracted under the frame during riding.
 const standBase=[-.167,.385,.12];
 tubePath(stand,[standBase,[-.25,.17,.17],[-.36,.031,.24]],.012,dark,MAT.metalDark,14);
 stand.box(-.36,.018,.24,.062,.015,.083,metalGrey,MAT.alloy);
 // Optional touring luggage with attachment plate, corner edging, clasps, rear reflector.
 const boxY=cfg.seat+.246;
 body.box(0,cfg.seat+.080,.83,.25,.026,.29,dark,MAT.metalDark);
 roundedCase(luggage,0,boxY,.86,.410,.29,.324,hex('343c40'),MAT.plastic,.040);
 roundedCase(luggage,0,boxY+.111,.86,.411,.077,.325,hex(k===4?'3e4950':'939c9e'),k===4?MAT.plastic:MAT.alloy,.020);
 luggage.box(0,boxY+.073,1.026,.38,.012,.007,hex('1d2428'),MAT.rubber);
 luggage.box(0,boxY+.035,1.028,.105,.034,.010,hex('aab2b0'),MAT.alloy);
 luggage.box(0,boxY-.07,1.026,.19,.025,.008,hex('95282d'),MAT.tail);
 for(let s of [-1,1]){
  luggage.box(s*.17,boxY+.005,.86,.02,.15,.285,dark,MAT.plastic);
  luggage.box(s*.15,boxY+.074,1.031,.032,.066,.013,hex('929a9c'),MAT.alloy);
 }
 riderV5(rider,cfg);
 return {body:body.upload(),rider:rider.upload(),front:front.upload(),lower:lower.upload(),swing:swing.upload(),shock:shock.upload(),wind:wind.upload(),mirrors:mirrors.upload(),luggage:luggage.upload(),stand:stand.upload(),fw:wheelV5(cfg,true),rw:wheelV5(cfg,false)};
}
const equipment=Object.fromEntries([1,2,3].map(i=>[i,{mirrors:true,luggage:false,finish:0}]));
try{let saved=JSON.parse(localStorage.getItem('trace_equipment_v8')||'{}');for(let i of [1,2,3]){if(saved[i])equipment[i]={mirrors:saved[i].mirrors!==false,luggage:saved[i].luggage===true,finish:saved[i].finish===1?1:0}}}catch(e){}
function setEquipmentLabels(){
 let box=$('customEquipment'),e=equipment[bikeIndex];box.hidden=!config.hybrid;
 if(e){$('customMirrors').textContent=e.mirrors?'Rétros ✓':'Rétros ✕';$('customLuggage').textContent=e.luggage?'Top-case ✓':'Top-case ✕';$('customFinish').textContent=e.finish?'Finition sombre':'Finition origine';$('customMirrors').setAttribute('aria-pressed',String(e.mirrors));$('customLuggage').setAttribute('aria-pressed',String(e.luggage));$('customFinish').setAttribute('aria-pressed',String(!!e.finish))}
}
function toggleEquipment(key){let e=equipment[bikeIndex];if(!e)return;e[key]=key==='finish'?1-e.finish:!e[key];setEquipmentLabels();try{localStorage.setItem('trace_equipment_v8',JSON.stringify(equipment))}catch(err){}}

// V9 cyclist model: lightweight original rider, with jointed limbs following pedals and handlebar.
function cyclistUpper(m){
 const jersey=hex('d4a84e'),dark=hex('283839'),cloth=hex('263034'),skin=hex('a77d60'),shell=hex('e4e6df');
 m.ellipsoid(0,1.055,.282,.146,.114,.133,cloth,1,22,12);
 m.tube([0,1.078,.26],[0,1.304,-.010],.147,.17,jersey,MAT.plastic,24);
 m.ellipsoid(0,1.192,.131,.17,.178,.151,jersey,1,22,12);
 m.ellipsoid(0,1.251,.192,.155,.091,.044,dark,MAT.plastic,20,10);
 m.tube([0,1.302,-.003],[0,1.392,-.085],.058,.064,skin,1,16);
 m.ellipsoid(0,1.438,-.112,.105,.127,.100,skin,1,24,16);
 // Vented cycle helmet and glasses, not a motorcycle full-face helmet.
 m.ellipsoid(0,1.505,-.103,.125,.095,.138,shell,MAT.paint,28,15);
 for(let x of [-.068,0,.068])m.ellipsoid(x,1.585,-.105,.014,.010,.058,dark,MAT.plastic,12,8);
 m.ellipsoid(0,1.465,-.203,.107,.026,.023,hex('252f36'),MAT.lamp,22,10);
 m.box(0,1.476,-.236,.189,.018,.061,hex('343c40'),MAT.plastic);
 for(let side of [-1,1])m.tube([side*.099,1.474,-.099],[side*.053,1.359,-.101],.007,.007,dark,MAT.rubber,9);
}
function cyclistSegments(){
 const upper=new Mesh(),thigh=new Mesh(),shin=new Mesh(),shoe=new Mesh(),arm=new Mesh(),forearm=new Mesh(),hand=new Mesh(),fallen=new Mesh();
 cyclistUpper(upper);cyclistUpper(fallen);
 const shorts=hex('273337'),jersey=hex('d4a84e'),skin=hex('a77d60'),sock=hex('343a3b');
 thigh.tube([0,0,0],[0,1,0],.075,.061,shorts,1,16);
 shin.tube([0,0,0],[0,1,0],.061,.038,skin,1,14);
 shin.tube([0,.77,0],[0,1,0],.044,.040,sock,1,14);
 arm.tube([0,0,0],[0,1,0],.050,.042,jersey,1,15);
 forearm.tube([0,0,0],[0,1,0],.042,.031,skin,1,14);
 hand.ellipsoid(0,0,0,.035,.034,.045,hex('243034'),MAT.rubber,16,10);
 roundedCase(shoe,0,.018,-.042,.086,.073,.181,hex('303a3e'),MAT.rubber,.016);shoe.box(0,-.013,-.042,.083,.013,.18,hex('6f7677'),MAT.rubber);
 for(let side of [-1,1]){fallen.tube([side*.09,1.06,.28],[side*.13,.68,.13],.075,.06,shorts,1,14);fallen.tube([side*.13,.68,.13],[side*.14,.38,.20],.056,.04,skin,1,14);fallen.tube([side*.16,1.29,-.01],[side*.25,1.13,-.19],.05,.041,jersey,1,14);fallen.tube([side*.25,1.13,-.19],[side*.38,.99,-.38],.041,.033,skin,1,14);fallen.ellipsoid(side*.14,.37,.18,.043,.039,.102,hex('303a3e'),MAT.rubber,12,8)}
 let pack={torso:upper,thigh,shin,shoe,arm,forearm,hand,rider:fallen};return Object.fromEntries(Object.entries(pack).map(([k,m])=>[k,m.upload()]));
}
function limbMatrix(a,b){
 let delta=sub(b,a),dy=Math.max(.001,Math.hypot(...delta)),y=mul(delta,1/dy),x=unit(cross(y,[0,0,1]));if(Math.hypot(...x)<.01)x=[1,0,0];let z=unit(cross(x,y));
 return [x[0],x[1],x[2],0,y[0]*dy,y[1]*dy,y[2]*dy,0,z[0],z[1],z[2],0,a[0],a[1],a[2],1];
}
function legKnee(hip,foot){
 let delta=sub(foot,hip),dist=Math.max(.001,Math.hypot(...delta)),upper=.415,lower=.405,along=unit(delta);
 const x=clamp((upper*upper-lower*lower+dist*dist)/(2*dist),.10,upper);
 let toward=[0,0,-1],perp=unit(sub(toward,mul(along,dot(toward,along))));
 return add(add(hip,mul(along,x)),mul(perp,Math.sqrt(Math.max(.004,upper*upper-x*x))));
}
function renderCyclist(model,steering,crankPose,HM,bike,weight=0,road=false){
 const dy=road?HM.seat[1]-.98:HM===MODEL_DATA[8].meta?-.115:0,hipShift=road?HM.seat[2]-.278:0;
 const pose=matmul(trans(0,dy,hipShift-weight*.055),pivot(rotX((road?-.41:0)-weight*.24),0,1.057,.278));draw(bike.torso,matmul(model,pose));
 for(let side of [-1,1]){
  const pedal=side<0?HM.pedalL:HM.pedalR,foot=pointTransform(crankPose,pedal),ankle=add(foot,[0,.035,.045]);let hip=pointTransform(pose,[side*.098,1.057,.278]),knee=legKnee(hip,ankle);
  draw(bike.thigh,matmul(model,limbMatrix(hip,knee)));draw(bike.shin,matmul(model,limbMatrix(knee,ankle)));draw(bike.shoe,matmul(model,trans(...foot)));
  let shoulder=pointTransform(pose,[side*.144,1.284,-.014]),grip=pointTransform(steering,[side*(road?HM.bar[0]:dy?.35:.354),HM.bar[1],HM.bar[2]]),elbow=lerpVec(shoulder,grip,.55);elbow[1]-=.075;elbow[0]+=side*.055;elbow=lerpVec(elbow,grip,.12);
  draw(bike.arm,matmul(model,limbMatrix(shoulder,elbow)));draw(bike.forearm,matmul(model,limbMatrix(elbow,grip)));draw(bike.hand,matmul(model,trans(...grip)));
 }
}

function sportRider(m,cfg){
 const h=cfg.seat,cloth=hex('222a30'),leather=hex('3c4549'),trim=hex('b72935');
 m.ellipsoid(0,h+.075,.40,.17,.13,.16,cloth,1,24,16);
 m.tube([0,h+.14,.37],[0,h+.40,-.045],.16,.192,leather,1,24);
 m.ellipsoid(0,h+.28,.17,.207,.19,.23,leather,1,24,14);
 m.tube([0,h+.39,-.055],[0,h+.48,-.10],.061,.071,cloth,1,14);
 m.ellipsoid(0,h+.57,-.16,.145,.16,.17,hex('e7e8e4'),MAT.paint,28,16);
 m.ellipsoid(0,h+.59,-.30,.126,.071,.044,hex('202c34'),MAT.lamp,22,12);
 m.box(0,h+.51,-.293,.182,.062,.060,hex('dcded8'),MAT.plastic);
 for(let side of [-1,1]){
  const shoulder=[side*.176,h+.37,-.035],elbow=[side*.30,h+.17,-.14],hand=[side*.286,cfg.barY,-.35],hip=[side*.131,h+.06,.405],knee=[side*.227,.60,.045],foot=[side*.19,cfg.peg+.033,.31];
  m.tube(shoulder,elbow,.073,.059,leather,1,18);m.ellipsoid(...shoulder,.083,.086,.084,trim,MAT.paint,16,12);m.tube(elbow,hand,.058,.043,leather,1,16);m.ellipsoid(...hand,.047,.039,.055,cloth,MAT.rubber,14,9);
  m.tube(hip,knee,.10,.079,cloth,1,18);m.ellipsoid(...knee,.082,.084,.085,trim,MAT.plastic,16,9);m.tube(knee,foot,.073,.054,cloth,1,15);roundedCase(m,side*.19,cfg.peg+.03,.26,.115,.076,.228,cloth,MAT.rubber,.015);
 }
}
function tracerRiderMesh(cfg,arms=false){
 const m=new Mesh(),jacket=hex('35424a'),cloth=hex('283136'),trim=hex('a92c36');
 m.ellipsoid(0,1.015,.405,.174,.113,.154,cloth,1,22,12);
 m.tube([0,1.02,.405],[0,1.305,.247],.166,.185,jacket,1,22);
 m.ellipsoid(0,1.16,.33,.198,.205,.152,jacket,1,24,14);
 m.ellipsoid(0,1.183,.465,.143,.151,.044,hex('222c31'),1,18,10);
 m.box(0,1.265,.477,.17,.025,.008,trim,1);
 m.tube([0,1.302,.247],[0,1.38,.202],.067,.072,cloth,1,14);
 m.ellipsoid(0,1.505,.170,.148,.165,.172,hex('20282d'),MAT.paint,24,14);
 m.ellipsoid(0,1.515,.025,.127,.067,.039,hex('536781'),MAT.lamp,22,12);
 m.box(0,1.442,.035,.194,.049,.067,hex('252f37'),MAT.plastic);
 for(let side of [-1,1]){
  const hip=[side*.132,1.008,.405],foot=[side*.299,.49,.28],ankle=add(foot,[0,.037,.055]),knee=legKnee(hip,ankle);
  m.tube(hip,knee,.101,.078,cloth,1,16);m.ellipsoid(...knee,.085,.092,.080,hex('303a3e'),1,16,10);m.tube(knee,ankle,.075,.052,cloth,1,14);
  roundedCase(m,foot[0],.512,.23,.112,.089,.222,hex('20272b'),MAT.rubber,.014);m.box(foot[0],.473,.23,.117,.020,.222,hex('454b4d'),MAT.rubber);
  const shoulder=[side*.188,1.29,.223],elbow=[side*.302,1.185,-.04],hand=[side*.373,cfg.barY,-.319];
  m.ellipsoid(...shoulder,.087,.085,.086,jacket,1,16,9);
  if(arms){m.tube(shoulder,elbow,.073,.060,jacket,1,14);m.tube(elbow,hand,.059,.044,jacket,1,14);m.ellipsoid(...hand,.050,.043,.058,cloth,MAT.rubber,14,9)}
 }
 return m;
}
function tracerRiderSegments(cfg){
 const arm=new Mesh(),forearm=new Mesh(),hand=new Mesh(),jacket=hex('35424a');
 arm.tube([0,0,0],[0,1,0],.073,.060,jacket,1,14);forearm.tube([0,0,0],[0,1,0],.060,.043,jacket,1,14);hand.ellipsoid(0,0,0,.050,.043,.058,hex('283136'),MAT.rubber,14,9);
 return {torso:tracerRiderMesh(cfg).upload(),rider:tracerRiderMesh(cfg,true).upload(),arm:arm.upload(),forearm:forearm.upload(),hand:hand.upload()};
}
function renderTracerRider(model,steering,HM,bike,weight=0){
 const pose=pivot(rotX(-weight*.22),0,HM.seat[1]+.08,HM.seat[2]||.24);draw(bike.torso,matmul(model,pose));
 for(let side of [-1,1]){
  const shoulder=pointTransform(pose,[side*.188,1.29,.223]),hand=pointTransform(steering,[side*HM.bar[0],HM.bar[1],HM.bar[2]]);
  let elbow=lerpVec([side*.302,1.185,-.04],hand,.14);
  draw(bike.arm,matmul(model,limbMatrix(shoulder,elbow)));draw(bike.forearm,matmul(model,limbMatrix(elbow,hand)));draw(bike.hand,matmul(model,trans(...hand)));
 }
}
// CRF Supermotard: bespoke lightweight 17-inch wheel assemblies.
// Original chassis, textures and mechanical articulations come from HONDA_DATA.
function ducatiRiderSegments(cfg){
 const full=new Mesh(),torso=new Mesh(),arm=new Mesh(),forearm=new Mesh(),hand=new Mesh(),j=hex('405b56');riderV5(full,cfg);riderV5(torso,cfg,false);
 arm.tube([0,0,0],[0,1,0],.078,.065,j,1,14);forearm.tube([0,0,0],[0,1,0],.061,.045,j,1,14);hand.ellipsoid(0,0,0,.050,.043,.063,hex('202a2c'),MAT.rubber,14,9);
 return {rider:full.upload(),torso:torso.upload(),arm:arm.upload(),forearm:forearm.upload(),hand:hand.upload()};
}
function renderDucatiRider(model,steering,HM,bike,weight=0){const pose=pivot(rotX(-weight*.22),0,HM.seat[1]+.08,HM.seat[2]||.24);draw(bike.torso,matmul(model,pose));for(let side of [-1,1]){const shoulder=pointTransform(pose,[side*.197,HM.seat[1]+.384,.111]),hand=pointTransform(steering,[side*HM.bar[0],HM.bar[1],HM.bar[2]]),elbow=lerpVec([side*.325,lerp(shoulder[1],HM.bar[1],.57),-.047],hand,.14);draw(bike.arm,matmul(model,limbMatrix(shoulder,elbow)));draw(bike.forearm,matmul(model,limbMatrix(elbow,hand)));draw(bike.hand,matmul(model,trans(...hand)))}}
function supermotoWheel(cfg,front){
 const m=new Mesh(),r=front?cfg.rF:cfg.rR,rr=.2159,tyreW=front?cfg.tyreF:cfg.tyreR,rimW=front?.089:.108,hubW=front?.116:.152,sideH=r-rr;
 const rubber=hex('222629'),rubberSide=hex('292d30'),rim=hex('171c20'),spoke=hex('b5bab9'),red=hex('b51e2c'),alloy=hex('aeb4b6'),dark=hex('363c40');
 // Rounded street tyre, smooth shoulder and narrow directional rain grooves.
 torus(m,rr+sideH*.5,sideH*.5,tyreW*.5,rubber,MAT.rubber,112,24);
 for(let side of [-1,1]){
  ringDisc(m,side*rimW*.50,rr+.002,rr+.011,rubberSide,96);
  // A true rim lip with barrel and bead, finished in satin black with red pinstripe.
  ringDisc(m,side*rimW*.50,rr-.018,rr+.005,rim,96);
  ringDisc(m,side*(rimW*.50+.001),rr-.012,rr+.004,rim,96);
  ringDisc(m,side*(rimW*.50+.003),rr-.0105,rr-.0075,red,96);
 }
 // Rim barrel, spoke nipples and crossed stainless spokes.
 for(let i=0;i<96;i++){
  const a=i*TAU/96,b=(i+1)*TAU/96,pt=(x,t)=>[x,(rr-.020)*Math.cos(t),(rr-.020)*Math.sin(t)];
  m.quad(pt(-rimW*.5,a),pt(-rimW*.5,b),pt(rimW*.5,b),pt(rimW*.5,a),rim,MAT.metalDark);
 }
 m.tube([-hubW*.5,0,0],[hubW*.5,0,0],.039,.039,hex('41484a'),MAT.metalDark,32);
 m.tube([-hubW*.56,0,0],[hubW*.56,0,0],.018,.018,alloy,MAT.alloy,24);
 for(let side of [-1,1]){
  m.tube([side*hubW*.30,0,0],[side*hubW*.43,0,0],.051,.051,hex('555c5e'),MAT.alloy,32);
  for(let i=0;i<18;i++){
   let t=i*TAU/18+side*.04,a=t+(i%2?.28:-.28),p0=[side*hubW*.39,.043*Math.cos(a),.043*Math.sin(a)],p1=[side*rimW*.16,(rr-.014)*Math.cos(t),(rr-.014)*Math.sin(t)];
   m.tube(p0,p1,.00225,.00225,spoke,MAT.alloy,5);
   m.tube(lerpVec(p0,p1,.96),p1,.0039,.0039,hex('7c8484'),MAT.alloy,6);
  }
  // subtle sidewall markings, without raised MX tread blocks

 }
 const midR=rr+sideH*.5,pt=(a,v)=>[v*tyreW*.5,Math.cos(a)*(midR+sideH*.5*Math.sqrt(Math.max(0,1-v*v))+.00065),Math.sin(a)*(midR+sideH*.5*Math.sqrt(Math.max(0,1-v*v))+.00065)];
 for(let i=0;i<34;i++)for(let side of [-1,1]){
  let t=i*TAU/34+(side>0?.06:0),a=.12*side,b=.77*side;
  m.quad(pt(t,a),pt(t+.013,a),pt(t+.081,b),pt(t+.069,b),hex('141719'),MAT.rubber);
 }
 // Single floating 320 mm front rotor, on the same side as the original CRF.
 const discR=front?.160:.125,x=front?-.067:.080,sign=Math.sign(x),inner=front?.125:.095;
 const steel=hex('b9c0bf'),carrier=hex('363e43'),boltCol=hex('aaa9a1');
 const rotorPoint=(a,rad,xx)=>[xx,rad*Math.cos(a),rad*Math.sin(a)],outer=a=>discR-.0025*(.5+.5*Math.cos(a*12));
 for(let j=0;j<96;j++){
  const a=j*TAU/96,b=(j+1)*TAU/96;
  for(let side of [-1,1]){let xx=x+side*.0025;m.quad(rotorPoint(a,inner,xx),rotorPoint(a,outer(a),xx),rotorPoint(b,outer(b),xx),rotorPoint(b,inner,xx),steel,MAT.alloy)}
  m.quad(rotorPoint(a,outer(a),x-.0025),rotorPoint(a,outer(a),x+.0025),rotorPoint(b,outer(b),x+.0025),rotorPoint(b,outer(b),x-.0025),dark,MAT.alloy)
 }
 for(let i=0;i<6;i++){
  let a=i*TAU/6,b=a+.16;
  m.tube(rotorPoint(a,.045,x),rotorPoint(b,inner+.006,x),.013,.009,carrier,MAT.metalDark,9);
  let p=rotorPoint(b,inner+.004,x+sign*.003);bolt(m,p[0],p[1],p[2],sign,.006);
 }
 for(let i=0;i<28;i++)for(let row=0;row<2;row++){
  let a=i*TAU/28+row*.085,rad=discR-.010-row*.013,p=rotorPoint(a,rad,x);
  for(let side of [-1,1])m.tube([x+side*.0026,p[1],p[2]],[x+side*.0031,p[1],p[2]],.0033,.0033,hex('353a3d'),MAT.metalDark,8)
 }
 if(!front){
  const sx=-.085,sr=.106;ringDisc(m,sx,.038,sr,hex('8d9189'),64);
  for(let i=0;i<44;i++){let a=i*TAU/44;let p=[sx,Math.cos(a)*(sr+.003),Math.sin(a)*(sr+.003)];m.ellipsoid(...p,.006,.006,.006,boltCol,MAT.alloy,7,5)}
  for(let i=0;i<6;i++){let a=i*TAU/6;bolt(m,sx-.005,.056*Math.cos(a),.056*Math.sin(a),-1,.006)}
 }
 // valve stem
 m.tube([0,rr-.020,0],[0,rr-.041,0],.0035,.0035,hex('89918e'),MAT.alloy,9);
 return m.upload();
}
function supermotoParts(cfg){
 const rider=new Mesh(),caliper=new Mesh(),chain=new Mesh(),dark=hex('20262a'),alloy=hex('a3a8a6'),steel=hex('606766');
 riderV5(rider,cfg); // Original rider posture; the entire chassis is lowered together.
 // Radial-style four-piston caliper and relocation bracket; stationary with the lower fork.
 roundedCase(caliper,-.085,.102,.107,.041,.093,.075,dark,MAT.metalDark,.008);
 for(let i=0;i<2;i++){let y=.080+i*.043;caliper.tube([-.107,y,.107],[-.113,y,.107],.015,.015,hex('4b5355'),MAT.metalDark,18);bolt(caliper,-.115,y,.107,-1,.005)}
 caliper.tube([-.083,.015,.044],[-.085,.076,.094],.013,.012,alloy,MAT.alloy,12);
 caliper.tube([-.086,.018,.036],[-.084,.121,.133],.008,.008,steel,MAT.alloy,12);
 // Replace the baked chain so it follows the actual rear swingarm, not the old MX wheel.
 const x=-.085,hm=MODEL_DATA[10].meta,A=[x,.482,.149],B=[x,hm.rearAxle[1],hm.rearAxle[2]],r0=.040,r1=.106;
 let dy=B[1]-A[1],dz=B[2]-A[2],len=Math.hypot(dy,dz),uy=dy/len,uz=dz/len,ny=uz,nz=-uy;
 const p=(C,r,s)=>[x,C[1]+ny*r*s,C[2]+nz*r*s];
 for(let side of [-1,1]){
  const a=p(A,r0,side),b=p(B,r1,side),N=Math.ceil(len/.016);
  chain.tube(a,b,.0045,.0045,dark,MAT.metalDark,8);
  for(let i=0;i<=N;i++){const q=lerpVec(a,b,i/N);chain.tube([x-.005,q[1],q[2]],[x+.005,q[1],q[2]],.0054,.0054,i%2?steel:alloy,MAT.alloy,7)}
 }
 return {rider:rider.upload(),fw:supermotoWheel(cfg,true),rw:supermotoWheel(cfg,false),caliper:caliper.upload(),chain:chain.upload()};
}

// Original road cycle frames. All dimensions in metres; no external model or image.
function roadMeta(c){
 const a=c.wheelbase/2,bb=[0,c.peg,.075],seat=[0,c.seat,.175],head=[0,c.barY-.075,-a+.12];
 return {wheelbase:c.wheelbase,rF:c.rF,rR:c.rR,frontAxle:[0,c.rF,-a],rearAxle:[0,c.rR,a],crank:bb,pedalL:[-.105,bb[1]-.17,bb[2]],pedalR:[.105,bb[1]+.17,bb[2]],seat,bar:[c.width/2,c.barY,-a-.04],steer:head,pivot:bb,rake:.29};
}
function roadTube(m,a,b,rx,rz,col,mat=MAT.paint,n=18){
 // Profile tube: round or aero-oval section, with the extrusion following the frame.
 const u=unit(sub(b,a)),x=[1,0,0],v=unit(cross(x,u)),r=(p,t)=>add(p,add(mul(x,Math.cos(t)*rx),mul(v,Math.sin(t)*rz)));
 for(let i=0;i<n;i++){let t=i*TAU/n,w=(i+1)*TAU/n,p=r(a,t),q=r(a,w),r1=r(b,w),u1=r(b,t),no=t=>unit(add(mul(x,Math.cos(t)/rx),mul(v,Math.sin(t)/rz)));m.tri(p,q,r1,col,mat,no(t),no(w),no(w));m.tri(p,r1,u1,col,mat,no(t),no(w),no(t))}
}
function roadWheel(c,front){
 const m=new Mesh(),r=front?c.rF:c.rR,w=front?c.tyreF:c.tyreR,depth=c.kind===12?(front?.056:.066):c.kind===13?.031:.039,rr=.311;
 const rubber=hex('222528'),carbon=hex('303338'),metal=hex('929b9d');
 torus(m,r-w*.48,w*.48,w*.50,rubber,MAT.rubber,72,12);
 // Deep-section rim with flat machined sidewall and softly rounded edge.
 for(let side of [-1,1]){ringDisc(m,side*.012,rr-depth,rr,carbon,72);torus(m,rr-.004,.003,.013,hex('3c4043'),MAT.plastic,72,7);ringDisc(m,side*.013,rr-depth+.008,rr-depth+.010,hex(c.accent),72)}
 const hubW=front?.050:.068;
 m.tube([-hubW,0,0],[hubW,0,0],.017,.017,metal,MAT.alloy,20);
 for(let i=0;i<(front?20:24);i++){let t=i*TAU/(front?20:24),side=i%2?1:-1,z=t+side*.13; m.tube([side*hubW*.71,.017*Math.cos(z),.017*Math.sin(z)],[0,(rr-depth)*Math.cos(t),(rr-depth)*Math.sin(t)],.00125,.00115,hex('6f7677'),MAT.metalDark,6)}
 for(let i=0;i<2;i++){let x=-hubW-.006+i*.002;ringDisc(m,x,.052,.072,metal,48);for(let n=0;n<6;n++){let t=n*TAU/6;m.tube([x,.020*Math.cos(t),.020*Math.sin(t)],[x,.056*Math.cos(t+.13),.056*Math.sin(t+.13)],.004,.003,metal,MAT.alloy,6)}}
 if(!front)for(let i=0;i<12;i++){let x=.025+i*.003,r0=.023+(11-i)*.00265;ringDisc(m,x,.017,r0,metal,32);ringDisc(m,x+.001,.017,r0,metal,32)}
 return m.upload();
}
function roadBikeParts(c){
 const H=roadMeta(c),b=new Mesh(),f=new Mesh(),cr=new Mesh(),pl=new Mesh(),pr=new Mesh(),black=hex('25292d'),silver=hex('a4acae'),paint=hex(c.body),accent=hex(c.accent),deep=c.kind===12,bb=H.crank,head=H.steer,st=[0,c.seat-.105,.15],ht=[0,head[1]+.055,head[2]+.016],hb=[0,head[1]-.095,head[2]-.033];
 roadTube(b,bb,hb,deep?.032:.026,deep?.070:.037,paint);roadTube(b,st,ht,.019,deep?.038:.021,paint);roadTube(b,bb,st,.023,deep?.048:.026,paint);roadTube(b,hb,ht,.029,.031,paint);roadTube(b,st,[0,c.seat-.02,.175],.014,.019,hex('464b50'));for(let [pos,w,d] of [[bb,.031,.042],[ht,.027,.028],[hb,.030,.037],[st,.023,.027]])b.ellipsoid(...pos,w,.027,d,paint,MAT.paint,18,10);
 for(let side of [-1,1]){
  const drop=[side*.065,c.rR,H.rearAxle[2]],top=[side*.018,st[1]-(deep?.075:.015),st[2]];
  b.tube([side*.035,bb[1],bb[2]],drop,deep?.014:.012,.008,paint,MAT.paint,14);b.tube(top,drop,.012,.007,paint,MAT.paint,14);
  f.tube([side*.027,hb[1]-.014,hb[2]],[side*.051,c.rF+.12,H.frontAxle[2]+.035],deep?.023:.017,.014,paint,MAT.paint,16);f.tube([side*.051,c.rF+.12,H.frontAxle[2]+.035],[side*.055,c.rF,H.frontAxle[2]],.014,.009,paint,MAT.paint,12);
 }
 b.ellipsoid(0,c.seat-.012,.166,.071,.019,.120,hex('33383c'),MAT.rubber,28,12);b.tube([0,c.seat-.035,.13],[0,c.seat-.018,.22],.008,.008,silver,MAT.metalDark,10);b.ellipsoid(0,c.seat-.009,.073,.038,.014,.065,black,MAT.rubber,20,10);
 f.tube([0,ht[1],ht[2]],[0,c.barY,H.bar[2]+.067],.018,.016,black,MAT.plastic,14);
 for(let side of [-1,1]){
  const x=side*H.bar[0],y=c.barY,z=H.bar[2];
  tubePath(f,[[0,y,z+.065],[side*.10,y,z+.055],[x,y,z+.038],[x,y,z-.015],[x,y-.035,z-.063],[x,y-.11,z-.055],[x,y-.125,z+.018],[x,y-.121,z+.082]],.0115,black,MAT.rubber,12);
  roundedCase(f,x,y+.012,z-.020,.033,.049,.058,black,MAT.plastic,.009);
  tubePath(f,[[x,y-.008,z-.046],[x,y-.055,z-.062],[x,y-.079,z-.034]],.007,silver,MAT.alloy,8);
 }
 // Hubs, disc calipers and outer chain.
 for(let [m,ax] of [[b,H.rearAxle],[f,H.frontAxle]])roundedCase(m,-.060,ax[1]+.063,ax[2]+.012,.025,.039,.037,black,MAT.metalDark,.006);
 const crRad=.098;
 cr.tube([-.08,bb[1],bb[2]],[.082,bb[1],bb[2]],.022,.022,silver,MAT.alloy,18);
 for(let n=0;n<2;n++){const x=.068+n*.007,R=crRad+n*.011;for(let i=0;i<48;i++){let a=i*TAU/48,z=(i+1)*TAU/48;let pt=(r,t)=>[x,bb[1]+r*Math.cos(t),bb[2]+r*Math.sin(t)];cr.quad(pt(R-.012,a),pt(R,a),pt(R,z),pt(R-.012,z),silver,MAT.alloy)}}
 for(let side of [-1,1]){let foot=side<0?H.pedalL:H.pedalR;cr.tube([side*.077,bb[1],bb[2]],[side*.096,foot[1],foot[2]],.014,.010,black,MAT.metalDark,12);let mesh=side<0?pl:pr;mesh.box(foot[0],foot[1],foot[2],.066,.015,.082,black,MAT.rubber)}
 b.tube([.081,bb[1]+.108,bb[2]],[.061,H.rearAxle[1]+.047,H.rearAxle[2]],.004,.004,silver,MAT.metalDark,8);b.tube([.081,bb[1]-.108,bb[2]],[.061,H.rearAxle[1]-.047,H.rearAxle[2]],.004,.004,silver,MAT.metalDark,8);
 // Real modeled bottles, cages, and a compact rear derailleur.
 roundedCase(b,.077,H.rearAxle[1]-.078,H.rearAxle[2]+.018,.040,.10,.045,black,MAT.plastic,.007);b.ellipsoid(.077,H.rearAxle[1]-.125,H.rearAxle[2]+.01,.018,.026,.026,silver,MAT.alloy,12,8);
 let bottleA=[0,.47,-.025],bottleB=[0,.65,.071];b.tube(bottleA,bottleB,.034,.033,accent,MAT.plastic,22);b.ellipsoid(...bottleA,.033,.026,.033,accent,MAT.plastic,18,10);b.ellipsoid(...bottleB,.032,.029,.032,accent,MAT.plastic,18,10);b.tube(bottleB,add(bottleB,[0,.025,.013]),.022,.019,black,MAT.plastic,14);
 if(c.kind===14)b.tube([0,.52,-.125],[0,.66,-.20],.033,.031,hex('dfdfd6'),MAT.plastic,18);
 return {...cyclistSegments(),body:b.upload(),front:f.upload(),fw:roadWheel(c,true),rw:roadWheel(c,false),crank:cr.upload(),pedalL:pl.upload(),pedalR:pr.upload(),meta:H};
}
// Sculpted protective clothing and articulated motorcyclist; body position is
// independent of throttle. Feet and hands use fixed vehicle anchor points.
function motorRiderParts(c){
 const torso=new Mesh(),thigh=new Mesh(),shin=new Mesh(),boot=new Mesh(),arm=new Mesh(),forearm=new Mesh(),hand=new Mesh(),joint=new Mesh(),helmet=new Mesh();
 const cloth=hex('353d43'),black=hex('22272c'),dark=hex('252e33'),panelC=hex(c.kind===4||c.supermoto?'b72e37':c.ducati?'a71927':c.sport?'b22b36':'626e65'),reflect=hex('c6c7bc'),shell=hex('e0e1dc'),visor=hex('253b4c');
 // Anatomical shell: pelvis, waist, rib cage, shoulder and collar rings.
 const rings=[[.00,.0,.135,.11],[.065,-.012,.173,.125],[.14,-.045,.158,.115],[.235,-.085,.180,.122],[.34,-.13,.205,.117],[.405,-.165,.160,.093],[.445,-.165,.073,.065]];
 function pt(r,t){return [r[2]*Math.cos(t),r[0],r[1]+r[3]*Math.sin(t)]}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<28;j++){let t=j*TAU/28,q=(j+1)*TAU/28,a=pt(rings[i],t),b=pt(rings[i],q),d=pt(rings[i+1],t),e=pt(rings[i+1],q),n=x=>unit([Math.cos(x),0,Math.sin(x)]);let co=(j>=1&&j<=5||j>=9&&j<=13)&&i>=2&&i<=4?panelC:cloth;torso.tri(a,b,e,co,1,n(t),n(q),n(q));torso.tri(a,e,d,co,1,n(t),n(q),n(t))}
 torso.ellipsoid(0,.035,.01,.155,.095,.115,black,1,24,14);
 torso.ellipsoid(0,.266,.041,.150,.152,.036,dark,1,22,12);
 for(let i=0;i<4;i++){let y=.18+i*.052;torso.ellipsoid(0,y,.067,.107,.021,.014,black,1,18,8)}
 torso.tube([0,.42,-.165],[0,.49,-.18],.060,.064,black,1,18);
 for(let side of [-1,1]){
  // Jacket seams, stretch panels, pockets and reflectors.
  tubePath(torso,[[side*.142,.085,.035],[side*.151,.17,.029],[side*.19,.28,-.04],[side*.19,.365,-.12]],.004,black,1,7);
  torso.box(side*.074,.345,.015,.11,.015,.009,reflect,MAT.plastic);
  torso.box(side*.074,.19,-.165,.09,.055,.011,dark,1);torso.box(side*.074,.212,-.172,.092,.008,.006,black,1);
 }
 torso.tube([0,.12,-.16],[0,.40,-.268],.005,.004,black,MAT.plastic,8);
 // Full-face helmet with shaped chin guard, curved smoked visor and hinges.
 helmet.ellipsoid(0,0,0,.139,.161,.156,shell,MAT.paint,36,22);
 angularHull(helmet,[[-.183,-.058,.164,.073],[-.148,-.088,.224,.098],[-.067,-.107,.249,.096],[.045,-.104,.208,.077],[.11,-.070,.125,.043]],shell,MAT.paint);
 for(let i=0;i<24;i++)for(let j=0;j<8;j++){
  const p=(u,v)=>{let a=-1.12+u/24*2.24,b=-.24+v/8*.62;return [.148*Math.sin(a)*Math.cos(b),.025+.164*Math.sin(b),-.169*Math.cos(a)*Math.cos(b)]};
  const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1),normal=q=>unit([q[0]/.148,(q[1]-.025)/.164,q[2]/.169]);helmet.tri(a,b,c,visor,MAT.plastic,normal(a),normal(b),normal(c));helmet.tri(a,c,d,visor,MAT.plastic,normal(a),normal(c),normal(d))
 }
 for(let side of [-1,1]){
  roundBadge(helmet,side,.135,.038,-.012,.019,black);roundBadge(helmet,side,.14,.038,-.012,.008,hex('89949a'));
  tubePath(helmet,[[side*.11,.111,-.07],[side*.132,.07,.00],[side*.126,.045,.086],[side*.08,.018,.137]],.007,panelC,MAT.paint,10);
 }
 for(let i=-1;i<=1;i++){helmet.box(i*.037,-.078,-.181,.020,.014,.006,black,MAT.plastic);helmet.box(i*.039,.139,-.043,.017,.007,.054,black,MAT.plastic)}
 helmet.ellipsoid(0,-.005,.149,.063,.029,.010,black,MAT.plastic,18,10);
 // Separate tapered limbs, shaped armor pads, ankle and wrist protection.
 thigh.tube([0,0,0],[0,1,0],.100,.075,black,1,20);thigh.ellipsoid(0,.54,.035,.084,.33,.043,cloth,1,20,12);
 shin.tube([0,0,0],[0,1,0],.076,.051,dark,1,18);shin.ellipsoid(0,.24,-.042,.068,.25,.035,black,MAT.plastic,16,12);
 for(let i=0;i<3;i++)shin.box(0,.56+i*.083,-.045,.090,.018,.018,cloth,1);
 roundedCase(boot,0,.015,-.052,.114,.103,.247,black,MAT.rubber,.022);boot.box(0,-.034,-.052,.115,.019,.249,hex('45494b'),MAT.rubber);boot.ellipsoid(0,.047,-.098,.052,.025,.060,dark,MAT.plastic,20,10);for(let i=0;i<3;i++)boot.box(0,.05,.024-i*.025,.09,.012,.014,cloth,1);
 arm.tube([0,0,0],[0,1,0],.077,.059,cloth,1,18);arm.ellipsoid(0,.18,.021,.081,.22,.059,panelC,1,20,12);
 forearm.tube([0,0,0],[0,1,0],.060,.043,cloth,1,18);forearm.ellipsoid(0,.25,.031,.060,.24,.028,dark,MAT.plastic,18,10);forearm.box(0,.74,.032,.083,.05,.013,reflect,MAT.plastic);
 hand.ellipsoid(0,0,0,.047,.038,.06,black,MAT.rubber,22,14);
 for(let i=0;i<4;i++)hand.ellipsoid(-.028+i*.018,.022,-.027,.009,.012,.022,cloth,MAT.plastic,12,8);
 joint.ellipsoid(0,0,0,.077,.081,.072,dark,1,20,12);
 return Object.fromEntries(Object.entries({torso,thigh,shin,boot,arm,forearm,hand,joint,helmet}).map(([k,v])=>[k,v.upload()]));
}
function renderMotorRider(model,steering,HM,c,b,weight=0,riderState=state,npc=false){
 const m=b.motion,seatZ=c.tracer?.40:c.sport?.40:c.ducati?HM.seat[2]:.24,stand=!c.sport&&riderState.surface!=='ASPHALTE'&&riderState.speed>3?clamp(.12+Math.abs(riderState.frontComp)*.55,0,.24):0,hang=clamp(riderState.lean*.18,-.15,.15),hip=[hang,c.seat+.045+stand,seatZ-weight*.087-stand*.23],lean=(c.sport?-.43:c.tracer?-.12:0)-weight*.34;
 const pose=matmul(trans(...hip),matmul(rotZ(-riderState.lean*.22),rotX(lean)));draw(m.torso,matmul(model,pose));
 const neck=pointTransform(pose,[0,.582,-.18]),helmetColors=['original','f3f5ef','eb7b2c','2874cb'];
 gl.uniform4fv(loc.paint,!npc&&v10.tune.helmet?[...hex(helmetColors[v10.tune.helmet]),1]:[0,0,0,0]);
 draw(m.helmet,matmul(matmul(model,trans(...neck)),matmul(rotY(-riderState.steer*.13),rotX(lean*.22))));
 gl.uniform4fv(loc.paint,!npc&&v10.tune.paint?[...hex(TraceV10.palettes[v10.tune.paint]),1]:[0,0,0,0]);
 const bar=((c.tracer||c.ducati||c.supermoto||c.sport)&&HM.bar)||[c.kind===2?.44:c.kind===4?.40:.407,c.barY,c.imported&&!c.hybrid?-.20:-.296];
 const peg=((c.tracer||c.ducati||c.sport)&&HM.peg)||[.216,c.peg,.17];
 for(let side of [-1,1]){
  const shoulder=pointTransform(pose,[side*.19,.355,-.13]),grip=pointTransform(steering,[side*(Math.abs(bar[0])||c.width*.43),bar[1],bar[2]]),elbow=lerpVec(shoulder,grip,.53);elbow[1]-=.075;elbow[0]+=side*.055;
  const h=pointTransform(pose,[side*.128,.0,.0]),foot=[side*(Math.abs(peg[0])||.216),peg[1]+.045,peg[2]],knee=legKnee(h,foot);
  draw(m.arm,matmul(model,limbMatrix(shoulder,elbow)));draw(m.forearm,matmul(model,limbMatrix(elbow,grip)));draw(m.hand,matmul(model,trans(...grip)));draw(m.joint,matmul(model,trans(...elbow)));
  draw(m.thigh,matmul(model,limbMatrix(h,knee)));draw(m.shin,matmul(model,limbMatrix(knee,foot)));draw(m.joint,matmul(model,trans(...knee)));draw(m.boot,matmul(model,trans(...foot)));
 }
}
function makeBike(cfg){const b=makeBikeBase(cfg);if(!cfg.mtb)b.motion=motorRiderParts(cfg);return b;}
function makeBikeBase(cfg){if(cfg.roadbike)return roadBikeParts(cfg);if(cfg.supermoto)return supermotoParts(cfg);if(cfg.ducati)return ducatiRiderSegments(cfg);if(cfg.tracer)return tracerRiderSegments(cfg);if(cfg.mtb)return cyclistSegments();if(cfg.hybrid)return hybridMotorcycle(cfg);if(cfg.imported){let rider=new Mesh();if(cfg.sport)sportRider(rider,cfg);else riderV5(rider,cfg);return {rider:rider.upload()}}let body=new Mesh(),front=new Mesh(),lower=new Mesh(),swing=new Mesh(),shock=new Mesh(),wind=new Mesh(),rider=new Mesh();frameV5(body,swing,shock,cfg);engineV5(body,cfg);skidV5(body,cfg);exhaustV5(body,cfg);tankAndPanels(body,cfg);tailV5(body,cfg);cockpitV5(body,front,wind,cfg);fairingBridgeV5(body,cfg);forkV5(body,front,lower,cfg);riderV5(rider,cfg);return {body:body.upload(),rider:rider.upload(),front:front.upload(),lower:lower.upload(),swing:swing.upload(),shock:shock.upload(),wind:wind.upload(),fw:wheelV5(cfg,true),rw:wheelV5(cfg,false)}}

const shadowMesh=new Mesh(),sn=[0,1,0],sc=hex('152026');function softShadow(m,cx,cz,rx,rz,opacity){let rings=[0,.24,.55,.80,1],fades=[1,.94,.52,.15,0];for(let j=0;j<4;j++)for(let i=0;i<48;i++){let a=i*TAU/48,b=(i+1)*TAU/48;let pt=(k,t)=>[cx+rx*rings[k]*Math.cos(t),.0004*j,cz+rz*rings[k]*Math.sin(t)],mat=k=>21-opacity*fades[k];for(let [k,t] of [[j,a],[j+1,a],[j+1,b],[j,a],[j+1,b],[j,b]])m.vert(pt(k,t),sn,sc,mat(k))}}softShadow(shadowMesh,0,0,.72,1.37,.37);softShadow(shadowMesh,0,-.76,.18,.31,.48);softShadow(shadowMesh,0,.76,.21,.33,.48);const bikeShadow=shadowMesh.upload();
const bikes=Array(BIKES.length).fill(null),bikeCache=[];function getBike(i){if(!bikes[i])bikes[i]=makeBike(BIKES[i]);let at=bikeCache.indexOf(i);if(at>=0)bikeCache.splice(at,1);bikeCache.push(i);while(bikeCache.length>2){let k=bikeCache.shift();for(let part of Object.values(bikes[k])){if(part.buffer)gl.deleteBuffer(part.buffer);else if(part===bikes[k].motion)for(let m of Object.values(part))gl.deleteBuffer(m.buffer)}bikes[k]=null}return bikes[i]}let bike=getBike(4);
// A separate 3D workshop shared by the home screen and the selectable garage.
const garageScene=(()=>{let m=new Mesh();const concrete=hex('646967'),wall=hex('25343a'),steel=hex('45595b'),dark=hex('1b292e'),stripe=hex('a4bf70');m.box(0,4.78,0,17,.15,17,hex('263238'),1);for(let x of [-4.3,0,4.3]){m.box(x,4.6,0,.60,.09,13.2,hex('333c40'),MAT.metalDark);m.box(x,4.54,0,.43,.035,12.9,hex('e8f4f3'),4)}m.box(0,-.055,0,17,.10,17,concrete,1);for(let i=-8;i<=8;i++){m.box(i,.001,0,.013,.002,16,hex('687472'),0);m.box(0,.001,i,16,.002,.013,hex('687472'),0)}m.box(0,2.4,-7.7,17,4.8,.22,wall,1);m.box(0,2.4,7.7,17,4.8,.22,wall,1);m.box(-8.0,2.4,0,.22,4.8,15.4,wall,1);m.box(8.0,2.4,0,.22,4.8,15.4,wall,1);for(let side of [-1,1]){m.box(side*7.85,1.08,0,.10,.135,15.2,stripe,4);m.box(0,1.08,side*7.55,16,.135,.10,stripe,4);m.box(side*7.85,.29,0,.10,.58,15.2,dark,1);m.box(0,.29,side*7.55,16,.58,.10,dark,1)}m.box(0,-.010,0,4.0,.03,3.8,hex('3b4949'),1);for(let side of [-1,1])m.box(side*1.98,.010,0,.04,.008,3.8,hex('d8dfce'),4);for(let z=-1.87;z<1.90;z+=.25)for(let side of [-1,1])m.box(side*1.74,.01,z,.28,.009,.105,hex('a9bd65'),4);for(let side of [-1,1]){m.box(side*6.5,1.08,-7.0,2.6,.18,.9,steel,3);m.box(side*6.5,.51,-7,2.6,.9,.82,hex('3e5a56'),3);for(let i=0;i<5;i++){m.box(side*6.5,.21+i*.16,-6.57,2.5,.13,.035,hex('657976'),3);m.box(side*6.5,.21+i*.16,-6.54,.30,.025,.02,hex('b7c3b9'),3)}m.box(side*6.5,2.15,-7.54,2.65,1.65,.06,hex('273b3b'),1);for(let c=0;c<5;c++)m.tube([side*6.5-1.0+c*.41,1.6,-7.46],[side*6.5-1.0+c*.41,2.66,-7.46],.028,.028,hex('93a5a0'),3,7)}m.box(0,2.68,-7.55,6.6,1.96,.07,hex('1d3335'),1);m.box(0,3.45,-7.48,6.50,.065,.016,stripe,4);for(let k=-2;k<=2;k++)m.box(k*1.1,2.55,-7.46,.75,.73,.027,hex(k%2?'496665':'637b71'),3);for(let side of [-1,1]){m.box(side*5.8,3.9,0,.28,.22,14.4,steel,3);m.box(side*5.8,3.78,0,.18,.04,13.8,hex('f0f3db'),4);m.box(side*4.6,2.7,7.55,3.1,1.4,.08,hex('97b5b1'),3);m.box(side*4.6,2.7,7.45,.07,1.4,.09,steel,3)}return m.upload()})();

const lcdDigits=Array.from({length:10},(_,i)=>{let m=new Mesh(),digits=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'],segments={a:[0,.018,.018,.0037],b:[.009,.009,.0037,.016],c:[.009,-.009,.0037,.016],d:[0,-.018,.018,.0037],e:[-.009,-.009,.0037,.016],f:[-.009,.009,.0037,.016],g:[0,0,.018,.0037]};for(let k of digits[i]){let [x,y,w,h]=segments[k];m.box(x,y,0,w,h,.0015,hex('233e36'),4)}return m.upload()});
let game='menu',mode='free',quality=0,soundOn=true,cameraMode=0,last=0,elapsed=0,frameCount=0,progress=0,finished=false,noticeTimer=0,clockStarted=false,eye=null,look=null;
const inputs=Object.create(null),keys=Object.create(null),state={pedalAngle:0,cadence:0,shiftTimer:0,shiftCooldown:0,shiftDemand:.28,shiftKick:0,shiftGas:false,x:SPAWN.x,d:SPAWN.d,heading:SPAWN.heading,speed:0,steer:0,lean:0,spin:0,rpm:1200,gear:0,travel:0,maxD:0,surface:'ASPHALTE',accel:0,frontComp:0,rearComp:0,frontVel:0,rearVel:0,pitch:0,wheelAngle:0,wheelVel:0,riderWeight:0,stoppieAngle:0,stoppieVel:0,reverseSpeed:0,wheelieTime:0,frontSpin:0,leanVel:0,slip:0,slipTime:0,drift:0,longForce:0,wheelRisk:0,airborne:false,airY:0,airVel:0,airGap:0,airPeak:0,airTime:0,airHeading:0,groundY:null,groundVy:0,landingAssist:0,crashT:0,crashSpeed:0,crashSide:1,crashHeading:0,crashReason:'',falls:0,bestWheelie:0,jumps:0};
function wrap(a){return Math.atan2(Math.sin(a),Math.cos(a))}function fmt(seconds){let s=Math.floor(seconds);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}function notify(msg){$('notice').textContent=msg;$('notice').classList.add('show');noticeTimer=2.8}function isHeld(key){return !!inputs[key]||!!keys[key]||(key==='wheelie'&&joystick.lift>.02)||(key==='left'&&joystick.x<-.02)||(key==='right'&&joystick.x>.02)}
const directionTouches=new Map(),drivePointers=new Map();
const joystick={id:null,x:0,lift:0,down:0};
let controlMode='joystick',hudMode='simple',joySize='large',garageFilter='all',initialBike=4;
const uiStorage={get(k){try{return localStorage.getItem('trace_ui_v973_'+k)}catch(e){return null}},set(k,v){try{localStorage.setItem('trace_ui_v973_'+k,String(v))}catch(e){}}};
const savedQuality=uiStorage.get('quality');if(savedQuality!==null&&['0','1','2'].includes(savedQuality))quality=Number(savedQuality);
const savedBike=uiStorage.get('bike');if(savedBike!==null&&Number.isInteger(Number(savedBike))&&Number(savedBike)>=0&&Number(savedBike)<BIKES.length)initialBike=Number(savedBike);
hudMode=uiStorage.get('hud')==='full'?'full':'simple';joySize=uiStorage.get('joy')==='standard'?'standard':'large';
function setHudMode(m){hudMode=m==='full'?'full':'simple';$('hud').classList.toggle('hud-full',hudMode==='full');$('hudMode').textContent=hudMode==='full'?'Complet':'Simple';uiStorage.set('hud',hudMode)}
function setJoySize(m){joySize=m==='standard'?'standard':'large';release();$('hud').classList.toggle('joy-standard',joySize==='standard');$('joySize').textContent=joySize==='standard'?'Standard':'Grand';uiStorage.set('joy',joySize)}
function setQuality(q){quality=q;$('quality').textContent=['Auto','Éco','Haute'][quality];uiStorage.set('quality',quality);resize()}
const bikeGroups=['trail','trail','trail','road','enduro','mtb','mtb','road','mtb','road','road','road','cycle','cycle','cycle'];
const groupLabels={trail:'Moto · Trail',road:'Moto · Route',enduro:'Moto · Enduro',mtb:'VTT · Tout-terrain',cycle:'Vélo · Route'};
function showGarageFilter(filter,scroll=true){
 garageFilter=['all','trail','road','enduro','mtb','cycle'].includes(filter)?filter:'all';
 document.querySelectorAll('[data-garage-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.garageFilter===garageFilter)));
 for(let j=0;j<BIKES.length;j++)$('bike'+j).hidden=garageFilter!=='all'&&bikeGroups[j]!==garageFilter;
 const list=document.querySelector('.garage-selector');if(list&&scroll){if(!$('bike'+bikeIndex).hidden){const b=$('bike'+bikeIndex);if(typeof b.offsetLeft==='number'){const x=b.getBoundingClientRect().left-list.getBoundingClientRect().left+list.scrollLeft;list.scrollLeft=Math.max(0,x-6)}}else list.scrollLeft=0;}
}

try{if(localStorage.getItem('trace_controls_v94')==='buttons')controlMode='buttons'}catch(e){}
function setControlMode(m){controlMode=m==='buttons'?'buttons':'joystick';release();$('joystickWrap').hidden=controlMode!=='joystick';$('directionPad').hidden=controlMode!=='buttons';$('controlMode').textContent=controlMode==='joystick'?'Joystick':'Boutons';try{localStorage.setItem('trace_controls_v94',controlMode)}catch(e){}}
function clearJoystick(){joystick.id=null;joystick.x=joystick.lift=joystick.down=0;let b=$('joystickThumb');b.style.transform='translate(-50%,-50%)';$('joyPad').classList.remove('engaged')}
function updateJoystick(e){
 let pad=$('joyPad'),r=pad.getBoundingClientRect(),R=Math.max(22,Math.min(r.width||120,r.height||120)*.34);
 let dx=(e.clientX-(r.left+(r.width||120)/2))/R,dy=((r.top||0)+(r.height||120)/2-e.clientY)/R,len=Math.hypot(dx,dy);
 if(len>1){dx/=len;dy/=len}
 function axis(n){let a=clamp((Math.abs(n)-.10)/.90,0,1);return Math.sign(n)*Math.pow(a,1.22)}
 joystick.x=axis(dx);joystick.lift=Math.max(0,-axis(dy));joystick.down=Math.max(0,axis(dy));
 $('joystickThumb').style.transform='translate(calc(-50% + '+(dx*R).toFixed(1)+'px),calc(-50% + '+(-dy*R).toFixed(1)+'px))';
 pad.classList.toggle('engaged',Math.abs(dx)>.10||Math.abs(dy)>.10);
}
const joyPad=$('joyPad');
joyPad.addEventListener('pointerdown',e=>{if(controlMode!=='joystick'||game!=='playing'||joystick.id!==null)return;e.preventDefault();joystick.id=e.pointerId;joyPad.setPointerCapture(e.pointerId);updateJoystick(e);activateSound()});
joyPad.addEventListener('pointermove',e=>{if(e.pointerId!==joystick.id)return;e.preventDefault();updateJoystick(e)});
for(let type of ['pointerup','pointercancel','lostpointercapture'])joyPad.addEventListener(type,e=>{if(e.pointerId===joystick.id)clearJoystick()});
$('controlMode').onclick=()=>setControlMode(controlMode==='joystick'?'buttons':'joystick');

function readDirectionTouches(){
 inputs.forward=Array.from(directionTouches.values()).some(p=>p.forward);
 for(let key of ['left','right','wheelie']){
  inputs[key]=Array.from(directionTouches.values()).some(p=>p[key]);
  const b=$(key==='wheelie'?'wheelieControl':key+'Control');b.classList.toggle('pressed',!!inputs[key]);
  if(key==='wheelie')b.setAttribute('aria-pressed',String(!!inputs[key]));
 }
}
function release(){
 clearJoystick();directionTouches.clear();for(let p of drivePointers.values())p.clear();
 for(let k in keys)keys[k]=false;for(let k in inputs)inputs[k]=false;
 readDirectionTouches();document.querySelectorAll('.drive-btn').forEach(b=>b.classList.remove('pressed'));
}
function updateDirectionTouch(t,x,y){const dx=x-t.x,dy=y-t.y;
 if(t.key==='wheelie'){
  t.left=dx< -15;t.right=dx>15;
  if(dy>=20)t.wheelie=false;else if(dy<=10)t.wheelie=true;t.forward=dy>=20;
 }else{
  t.left=x<t.center-8;t.right=x>t.center+8
  // A small vertical slide, rather than a third touch, controls the original manual lift torque.
  if(dy<=-18)t.wheelie=true;else if(dy>=-7)t.wheelie=false;t.forward=dy>=20;
 }
}
function directionStart(key,e){
 if(game!=='playing'||directionTouches.has(e.pointerId))return;
 const pad=$('directionPad'),left=$('leftControl').getBoundingClientRect(),right=$('rightControl').getBoundingClientRect();
 const t={key,x:e.clientX,y:e.clientY,center:(left.right+right.left)/2,left:key==='left',right:key==='right',wheelie:key==='wheelie'};
 directionTouches.set(e.pointerId,t);pad.setPointerCapture(e.pointerId);readDirectionTouches();activateSound();
}

// Original synthesized four-stroke exhausts — multi-station V8
// Procedural engine recordings: original multi-RPM acoustic synthesis, not real recordings.
// Each profile uses its own four-stroke firing order, exhaust/induction cavities and resonance modes.
// Six to eight phase-aligned loops (coast/load) crossfade between RPM stations.
const ENGINE_PROFILES=[
 {name:'Bicylindre CP2 · 689 cm³',fires:[0,270],weights:[1,.92],bore:1.04,decay:.020,resonance:84,edge:.37,idle:1200,max:9000,lowpass:500,level:.95,sub:65,mid:213,rasp:490,metal:1120,intake:.24,crackle:.65,eq:3.5},
 {name:'Bicylindre LC8c · 799 cm³',fires:[0,285],weights:[1,.95],bore:1.16,decay:.018,resonance:105,edge:.60,idle:1250,max:9500,lowpass:640,level:.99,sub:83,mid:278,rasp:720,metal:1390,intake:.27,crackle:.85,eq:2.9},
 {name:'Boxer bicylindre · 1170 cm³',fires:[0,360],weights:[1,.96],bore:1.32,decay:.030,resonance:61,edge:.28,idle:1100,max:8150,lowpass:420,level:1.00,sub:54,mid:153,rasp:395,metal:980,intake:.16,crackle:.42,eq:5.0},
 {name:'Tricylindre CP3 · 890 cm³',fires:[0,240,480],weights:[1,.96,.98],bore:.86,decay:.013,resonance:144,edge:.51,idle:1150,max:10000,lowpass:760,level:.96,sub:99,mid:328,rasp:970,metal:1760,intake:.42,crackle:.78,eq:2.6},
 {name:'Monocylindre 4 temps · 449 cm³',fires:[0],weights:[1],bore:1.24,decay:.019,resonance:96,edge:.72,idle:1400,max:9000,lowpass:590,level:1.0,sub:76,mid:249,rasp:860,metal:1520,intake:.18,crackle:.94,eq:3.8},
 {name:'VTT · chaîne et roue libre',mtb:true,idle:0,max:120,level:0}
,
 {name:'V10 DH · roue libre et crampons',mtb:true,idle:0,max:120,level:0}
,
 {name:'Quatre cylindres en ligne · 649 cm³',fires:[0,180,360,540],weights:[1,.98,1,.97],bore:.68,decay:.010,resonance:178,edge:.61,idle:1250,max:12000,lowpass:1050,level:.95,sub:105,mid:415,rasp:1260,metal:2380,intake:.48,crackle:.47,eq:2.1},
 {name:'Enduro DH · chaîne et roue libre',mtb:true,idle:0,max:120,level:0}

];
// Tracer 10: reuse the existing in-line four-cylinder sound bank. No new audio assets.
ENGINE_PROFILES.push({...ENGINE_PROFILES[7],name:'Quatre cylindres · 998 cm³ (son existant adapté)',sampleSource:7,lowpass:900,level:.98,eq:3.1});

ENGINE_PROFILES.push({...ENGINE_PROFILES[4],name:'Monocylindre 4 temps · 449 cm³ SM',sampleSource:4,level:1.0,eq:4.2,lowpass:660});

// Distinct 90-degree L-twin firing pattern; synthesized using the existing TRACE audio engine.
ENGINE_PROFILES.push({name:'Bicylindre en L Testastretta · 937 cm³',fires:[0,270],weights:[1,.94],bore:1.31,decay:.023,resonance:78,edge:.61,idle:1250,max:10500,lowpass:625,level:1.0,sub:66,mid:241,rasp:785,metal:1550,intake:.31,crackle:.86,eq:4.1});
for(const name of ['Route aéro · chaîne et roue libre','Route grimpeur · chaîne et roue libre','Endurance · chaîne et roue libre'])ENGINE_PROFILES.push({name,mtb:true,idle:0,max:155,level:0});


const REF_RPM=3000,ENGINE_CYCLES=16;
function rpmStations(p){return [p.idle,Math.round(p.idle+(p.max-p.idle)*.26),Math.round(p.idle+(p.max-p.idle)*.60),p.max]}
function engineWaveform(profile,sampleRate,load,station=REF_RPM){
 const period=120/station,total=Math.round(sampleRate*period*ENGINE_CYCLES),out=new Float32Array(total),high=station/profile.max;
 let baseSeed=8271+profile.fires.length*199+Math.round(profile.resonance)*71+(load?401:0)+Math.round(station)*31,peak=0,mean=0;
 function rnd(){baseSeed=(Math.imul(baseSeed,1664525)+1013904223)>>>0;return baseSeed/4294967296*2-1}
 // Pressure pulses travel through three cavities. Their physical resonant frequencies
 // remain near-constant across stations instead of simply stretching one prerecorded loop.
 for(let cycle=0;cycle<ENGINE_CYCLES;cycle++)for(let k=0;k<profile.fires.length;k++){
  const time=(cycle+profile.fires[k]/720)*period,idx=Math.round(time*sampleRate),amp=profile.weights[k]*(1+rnd()*(load?.052:.075)),decay=profile.decay*(1-.18*high),length=Math.ceil(sampleRate*decay*5.0);
  let prevNoise=0,prevHigh=0;
  for(let i=0;i<length;i++){
   let t=i/sampleRate,attack=(1-Math.exp(-t/(load?.00055:.0010))),env=attack*Math.exp(-t/decay);
   let far=Math.sin(TAU*profile.sub*t+.62)*.52+Math.cos(TAU*profile.resonance*t)*.38;
   let body=(Math.sin(TAU*profile.mid*t-.12)*.29+Math.sin(TAU*profile.mid*1.48*t)*.13)*Math.exp(-t/(decay*.76));
   let tube=Math.sin(TAU*profile.rasp*t+.3)*Math.exp(-t/(decay*.22))*.23;
   let noise=rnd();prevNoise=.70*prevNoise+.30*noise;let hiss=noise-prevNoise;prevHigh=.58*prevHigh+.42*hiss;
   let grit=profile.edge*(tube+prevHigh*.45)*Math.exp(-t/(decay*.22));
   let after=t-.0046,reflect=after>0?Math.sin(TAU*profile.mid*.73*after)*Math.exp(-after/(decay*.65))*.11:0;
   let ignition=profile.bore*far+(load?1:.56)*body+(load?1.38:.48)*grit+reflect;
   // valve and timing-chain texture, less prominent than the exhaust.
   let tick=(Math.sin(TAU*profile.metal*t)*.13+prevHigh*.17)*Math.exp(-t/.0033)*profile.edge;
   out[(idx+i)%total]+=amp*(env*ignition+tick*attack*(load?.62:.90));
  }
 }
 // Crank-related induction resonance creates the high-rpm CP3 whistle and a gentler
 // alternating airbox tone for the twin/boxer. Harmonics are periodic to avoid clicks.
 const intake=profile.intake*(load?.36:.105)*(.3+.70*high),fund=ENGINE_CYCLES;
 for(let i=0;i<total;i++){let ph=TAU*fund*i/total,rate=profile.fires.length;
  out[i]+=intake*(Math.sin(ph*rate+.3)*.65+Math.sin(ph*rate*2+.8)*.26+Math.sin(ph*(rate+2))*.14+(high>.45?Math.sin(ph*rate*4+.4)*.13:0));mean+=out[i];
 }
 mean/=total;for(let i=0;i<total;i++){out[i]-=mean;peak=Math.max(peak,Math.abs(out[i]))}
 const gain=(load?.87:.70)/Math.max(.05,peak);for(let i=0;i<total;i++)out[i]*=gain;
 return out
}

function preRenderedEngineBuffer(ctx,index,layer){
 if(!ENGINE_SAMPLE_DATA.bank[index]){let rate=24000,p=ENGINE_PROFILES[index],samples=engineWaveform(p,rate,!!(layer%2),rpmStations(p)[layer>>1]),buf=ctx.createBuffer(1,samples.length,rate);buf.getChannelData(0).set(samples);return buf}
 const b64=ENGINE_SAMPLE_DATA.bank[index][layer],raw=atob(b64),n=raw.length>>1,buf=ctx.createBuffer(1,n,ENGINE_SAMPLE_DATA.rate),d=buf.getChannelData(0);
 for(let i=0;i<n;i++){let q=raw.charCodeAt(2*i)|(raw.charCodeAt(2*i+1)<<8);d[i]=(q>=32768?q-65536:q)/32767}return buf
}
let audio=null,previewAudioStart=-1,previewAudioUntil=-1,audioError=false,audioUnlockAt=-1;
function makeNoiseBuffer(ctx){let len=Math.round(ctx.sampleRate*2),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0),state=1907,y=0;for(let i=0;i<len;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;let w=state/4294967296*2-1;y=.91*y+.09*w;d[i]=y*.82+w*.13}let fade=Math.floor(ctx.sampleRate*.025);for(let i=0;i<fade;i++){let k=i/fade;d[i]*=k;d[len-1-i]*=k}return buf}
function makeOverrunBuffer(ctx,p){let len=Math.round(ctx.sampleRate*.21),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0),seed=4189,y=0;
 for(let i=0;i<len;i++){let t=i/ctx.sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;let w=seed/4294967296*2-1;y=.75*y+.25*w;let n=0;
  for(let h of [0,.072]){let u=t-h;if(u>=0)n+=(1-Math.exp(-u/.0013))*Math.exp(-u/(h?.012:.028))*(Math.sin(TAU*p.sub*u+.3)*.35+Math.sin(TAU*p.mid*u)*.21+y*.17)*(h?.36:1);}
  d[i]=n*.76;
 }return buf
}
// Bicycle drivetrain and contact sounds. Physical-inspired, generated locally;
// click counts here tune the simulation rather than asserting exact OEM hub specs.
const MTB_SOUND_PROFILES={
 12:{seed:127,hubRate:72,hubLevel:.29,chainLevel:.17,hubTone:3200,hubBody:1650,chainTone:1200,tire:.20,rough:.25},
 13:{seed:137,hubRate:54,hubLevel:.21,chainLevel:.16,hubTone:2630,hubBody:1410,chainTone:1100,tire:.20,rough:.27},
 14:{seed:147,hubRate:36,hubLevel:.16,chainLevel:.15,hubTone:2050,hubBody:1080,chainTone:980,tire:.25,rough:.32},
 5:{hubRate:52,hubTone:2350,hubBody:1250,chainTone:1020,hubLevel:.46,chainLevel:.57,tire:.45,rough:.62,seed:1731},
 6:{hubRate:110,hubTone:3100,hubBody:1700,chainTone:1370,hubLevel:.64,chainLevel:.54,tire:.65,rough:.83,seed:9631},
 8:{hubRate:78,hubTone:2650,hubBody:1460,chainTone:1150,hubLevel:.53,chainLevel:.59,tire:.58,rough:.74,seed:5123}
};
function audioRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function normalizeAudio(d,peak=.76){let max=0,mean=0;for(let v of d)mean+=v;mean/=d.length;for(let i=0;i<d.length;i++){d[i]-=mean;max=Math.max(max,Math.abs(d[i]))}let k=peak/Math.max(.05,max);for(let i=0;i<d.length;i++)d[i]*=k}
function makeMTBSample(ctx,i,freehub){
 const p=MTB_SOUND_PROFILES[i],sr=24000,len=sr*2,b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),rand=audioRandom(p.seed+(freehub?1:73)),freq=freehub?p.hubRate:42,count=freq*2;
 // Metal pawl clicks, chain rollers and individual impacts; small variations
 // in each contact, multiple resonant modes and a broad noise transient.
 for(let k=0;k<count;k++){
  let idx=Math.round(k*len/count+(rand()-.5)*(freehub?4:25)),amp=.68+rand()*.45,ring=freehub?p.hubTone:p.chainTone,body=freehub?p.hubBody:620,decay=freehub?.0021:.0048,noiseLP=0,tail=Math.floor(sr*decay*5);
  for(let n=0;n<tail;n++){let t=n/sr,w=2*rand()-1;noiseLP=.62*noiseLP+.38*w;
   let attack=1-Math.exp(-t/.00014),metal=Math.sin(TAU*ring*t)*.48+Math.sin(TAU*ring*1.63*t+.4)*.20+Math.sin(TAU*body*t+.2)*.23;
   let tick=(w-noiseLP)*Math.exp(-t/.0013)*(freehub?.6:.47)+metal*Math.exp(-t/decay);
   d[(idx+n+len)%len]+=amp*tick*attack*(freehub?1:.75+.25*Math.sin(TAU*k/21));
  }
 }
 if(!freehub){let lo=0;for(let n=0;n<len;n++){let w=rand()*2-1;lo=.83*lo+.17*w;d[n]+=(w-lo)*.055*(.65+.35*Math.cos(TAU*4*n/len))}}
 normalizeAudio(d,freehub?.81:.73);return b
}
function makeContactLoop(ctx,kind){
 const sr=24000,len=sr*3,b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),rand=audioRandom(2869+kind*237),count=kind===1?184:kind===0?144:0;let lo=0,mid=0;
 for(let i=0;i<len;i++){let w=2*rand()-1;lo=.92*lo+.08*w;mid=.51*mid+.49*w;
  d[i]=kind===0?lo*.9+(mid-lo)*.22:kind===1?(mid-lo)*.08:lo*.12+(mid-lo)*.48+(w-mid)*.09;
 }
 // Tire knobs rolling on the ground, irregular gravel strikes. No engine-like
 // fundamental on any bike; the playback rate follows wheel speed.
 for(let j=0;j<count;j++){
  let idx=kind===0?Math.round(j*len/count+(rand()-.5)*95):Math.floor(rand()*len),amp=(kind===0?.12:.35)*(rand()*.85+.15),decay=kind===0?.006:.003+rand()*.006,f=kind===0?210+rand()*110:520+rand()*1850;
  for(let n=0;n<Math.round(sr*decay*4);n++){let t=n/sr;d[(idx+n+len)%len]+=amp*(.58*Math.sin(TAU*f*t)+.42*(rand()*2-1))*Math.exp(-t/decay)*(1-Math.exp(-t/.00035))}
 }
 if(kind===2){for(let i=0;i<len;i++){let t=i/sr;d[i]*=.83+.17*Math.cos(TAU*11*t/3);d[i]+=.02*Math.sin(TAU*930*t+.3*Math.sin(TAU*4*t))}}
 let fade=Math.floor(sr*.004);for(let n=0;n<fade;n++){let f=n/fade;d[n]*=f;d[len-1-n]*=f}normalizeAudio(d,.66);return b
}
function makeChassisHit(ctx,metal){const sr=24000,b=ctx.createBuffer(1,Math.floor(sr*.16),sr),d=b.getChannelData(0),rand=audioRandom(metal?731:194);let lo=0;
 for(let i=0;i<d.length;i++){let t=i/sr,w=2*rand()-1;lo=.64*lo+.36*w;let v=0;for(let delay of [0,.022]){let u=t-delay;if(u>=0)v+=(1-Math.exp(-u/.0002))*Math.exp(-u/(metal?.008:.015))*(Math.sin(TAU*(metal?970:165)*u)*.5+(w-lo)*.4+Math.sin(TAU*(metal?1820:370)*u)*.24)*(delay?.42:1)}d[i]=v}
 normalizeAudio(d,.78);return b
}
function makeContactAudio(a){
 a.contacts=[0,1,2].map(kind=>{let src=a.ctx.createBufferSource(),gain=a.ctx.createGain();src.buffer=makeContactLoop(a.ctx,kind);src.loop=true;gain.gain.value=0;src.connect(gain);gain.connect(a.master);src.start();return{src,gain}});
 a.hits=[makeChassisHit(a.ctx,false),makeChassisHit(a.ctx,true)];a.lastBump=-10;
}
function contactTargets(a,t,speed,off,slip,brake,mtb,preview){
 let moving=smooth(.04,1.5,speed),roll=smooth(.15,mtb?9:26,speed),surface=preview?'ASPHALTE':state.surface,texture=surface==='TERRE'?1:surface==='SABLE'?.65:surface==='HERBE'?.44:0,profile=mtb?MTB_SOUND_PROFILES[a.index]:null;
 if(preview&&mtb)texture=smooth(4.5,5.25,t-previewAudioStart)*(1-smooth(5.8,6.65,t-previewAudioStart))*.72;
 let [tyre,gravel,rub]=a.contacts;
 tyre.gain.gain.setTargetAtTime(moving*(.10+.28*roll)*(profile?profile.tire: .37)*(1-.28*texture),t,.07);
 gravel.gain.gain.setTargetAtTime(moving*texture*(.19+.45*roll)*(profile?profile.rough:.36)+slip*.08,t,.07);
 rub.gain.gain.setTargetAtTime(brake?moving*(mtb?.18:.12)*(1+.25*slip):0,t,.045);
 tyre.src.playbackRate.setTargetAtTime(clamp(speed/(mtb?6:11),.30,2.9),t,.065);gravel.src.playbackRate.setTargetAtTime(clamp(speed/(mtb?5:12),.35,2.6),t,.07);rub.src.playbackRate.setTargetAtTime(clamp(.7+speed*.04,.7,1.6),t,.08);
}
function playChassisHit(a,t,metal,amount){if(t-a.lastBump<.105)return;let n=a.ctx.createBufferSource(),gain=a.ctx.createGain();n.buffer=a.hits[metal?1:0];gain.gain.value=clamp(amount,.03,.35);n.connect(gain);gain.connect(a.master);n.onended=()=>{try{n.disconnect();gain.disconnect()}catch(e){}};n.start();a.lastBump=t}
function configureMTBAudio(a,t,i){
 if(!a.bank[i])a.bank[i]={buffers:[makeMTBSample(a.ctx,i,true),makeMTBSample(a.ctx,i,false)]};
 a.layers=a.bank[i].buffers.map((b,j)=>{let g=a.ctx.createGain();g.gain.value=1;g.connect(j?a.loadGain:a.coastGain);return g});
 a.sources=a.bank[i].buffers.map((b,j)=>{let n=a.ctx.createBufferSource();n.buffer=b;n.loop=true;n.connect(a.layers[j]);n.start(t+.005);return n});
 a.index=i;a.lastGas=0;a.rpm=0;a.previousGear=0;a.shiftUntil=0;a.exhaust.frequency.value=9500;a.eq.frequency.value=2200;a.eq.gain.value=2;a.rumble.frequency.value=62;
}
function mtbAudioTick(a,t,preview){
 let p=MTB_SOUND_PROFILES[a.index],speed=state.speed||0,pedal=(isHeld('gas')||isHeld('relaunch'))&&!isHeld('brake'),relaunch=isHeld('relaunch'),brake=isHeld('brake'),slip=state.slip||0,cadence=state.cadence||0;
 if(preview){let x=t-previewAudioStart;speed=(2.8+5.0*smooth(.25,2,x))*(1-smooth(5.85,6.9,x));pedal=x>2&&x<4.7;relaunch=x>3.5&&x<4.7;brake=x>6;cadence=pedal?(relaunch?115:79):0;}
 let moving=smooth(.03,.85,speed),chain=pedal?smooth(0,30,cadence):0,off=['TERRE','SABLE','HERBE'].includes(state.surface),effort=relaunch?1.27:1;
 // Freewheel follows the rear wheel; chain mesh follows the cadence, with
 // two separate gain envelopes. Zero engine tone on every bicycle.
 a.master.gain.setTargetAtTime(.90*Math.max(moving,chain*.68),t,.045);
 a.coastGain.gain.setTargetAtTime(moving*(1-chain)*p.hubLevel,t,.045);a.loadGain.gain.setTargetAtTime(chain*p.chainLevel*effort,t,.04);
 a.sources[0].playbackRate.setTargetAtTime(clamp(speed/4.5,.18,4.2),t,.045);
 a.sources[1].playbackRate.setTargetAtTime(clamp(cadence/75,.28,1.9),t,.04);
 a.exhaust.frequency.setTargetAtTime(9300,t,.08);a.windGain.gain.setTargetAtTime(clamp(speed/18,0,1)*.14,t,.09);a.wind.frequency.setTargetAtTime(330+speed*37,t,.09);
 a.roadGain.gain.setTargetAtTime(moving*smooth(.8,13,speed)*(off?.12:.055)+slip*.06,t,.07);a.road.frequency.setTargetAtTime(off?1450:980,t,.09);
 a.intakeGain.gain.setTargetAtTime(0,t,.05);contactTargets(a,t,speed,off,slip,brake,true,preview);
 if(!preview&&moving>.5){let shift=a.previousGear>0&&state.gear!==a.previousGear;if(shift&&pedal)playChassisHit(a,t,true,.19);let bump=Math.abs(state.frontVel||0)+Math.abs(state.rearVel||0);if(off&&bump>.28)playChassisHit(a,t,false,Math.min(.24,bump*.17));a.previousGear=state.gear;}
}


function configureEngine(i){
 if(!audio||audio.index===i)return;
 let a=audio,t=a.ctx.currentTime;for(let s of a.sources||[]){try{s.stop(t+.075)}catch(e){}}for(let g of a.layers||[]){try{g.disconnect()}catch(e){}}
 if(ENGINE_PROFILES[i].mtb){configureMTBAudio(a,t,i);return;}let p=ENGINE_PROFILES[i],stations=rpmStations(p);
 if(!a.bank[i]){
  let source=p.sampleSource??i,sourceProfile=ENGINE_PROFILES[source],sourceStations=rpmStations(sourceProfile);
  if(!a.bank[source])a.bank[source]={stations:sourceStations,buffers:sourceStations.flatMap((rpm,j)=>[0,1].map(load=>preRenderedEngineBuffer(a.ctx,source,j*2+load))),overrun:makeOverrunBuffer(a.ctx,sourceProfile)};
  a.bank[i]=a.bank[source];
 }
 a.layers=a.bank[i].buffers.map((buf,idx)=>{let g=a.ctx.createGain();g.gain.value=idx<2?1:0;g.connect(idx%2?a.loadGain:a.coastGain);return g});
 a.sources=a.bank[i].buffers.map((buf,idx)=>{let n=a.ctx.createBufferSource();n.buffer=buf;n.loop=true;n.playbackRate.value=TRANSMISSIONS[i].idle/stations[idx>>1];n.connect(a.layers[idx]);n.start(t+.005);return n});
 a.index=i;a.rpm=TRANSMISSIONS[i].idle;a.previousGear=0;a.shiftUntil=0;a.lastGas=0;a.lastPop=-20;a.exhaust.type='lowpass';a.eq.frequency.value=p.resonance*1.7;a.eq.gain.value=p.eq;a.rumble.frequency.value=48;
}
function audioStateLabel(){let label=!soundOn?'Coupé':audio?.ctx.state==='running'?'Activé':audioError?'Réessayer':'À activer';$('sound').textContent=label;$('audioHome').textContent=previewAudioUntil>=0&&game==='menu'?(audio?.ctx.state==='running'?'Arrêter le test':'Réessayer le son'):label==='Activé'?'Tester le son':audioError?'Réessayer le son':'Activer le son';let pending=previewAudioUntil>=0&&audio?.ctx.state!=='running';$('audioHomeStatus').hidden=!(audioError||pending);$('audioHomeStatus').textContent=audioError?'Son indisponible. Réessaie et vérifie le volume du téléphone.':pending?'Son en attente : touche de nouveau le bouton.':'';}
function setAudioSession(active){try{if(typeof navigator!=='undefined'&&navigator.audioSession){let type=active?'playback':'auto';if(navigator.audioSession.type!==type)navigator.audioSession.type=type}}catch(e){}}
function activateSound(force=false){if(!soundOn&&!force)return false;
 setAudioSession(true);
 try{if(audio?.ctx.state==='closed')audio=null;if(!audio){let A=window.AudioContext||window.webkitAudioContext;if(!A){audioError=true;audioStateLabel();return false;}
  let ctx;try{ctx=new A({latencyHint:'interactive'})}catch(e){ctx=new A()}let master=ctx.createGain(),coastGain=ctx.createGain(),loadGain=ctx.createGain(),exhaust=ctx.createBiquadFilter(),eq=ctx.createBiquadFilter(),rumble=ctx.createBiquadFilter(),compressor=ctx.createDynamicsCompressor(),wind=ctx.createBiquadFilter(),windGain=ctx.createGain(),road=ctx.createBiquadFilter(),roadGain=ctx.createGain(),popGain=ctx.createGain(),intake=ctx.createBiquadFilter(),intakeGain=ctx.createGain();
  master.gain.value=0;coastGain.gain.value=.55;loadGain.gain.value=0;exhaust.type='lowpass';exhaust.frequency.value=500;exhaust.Q.value=.55;eq.type='peaking';eq.frequency.value=200;eq.Q.value=.8;eq.gain.value=4;rumble.type='highpass';rumble.frequency.value=32;rumble.Q.value=.6;
  compressor.threshold.value=-15;compressor.knee.value=14;compressor.ratio.value=3.5;compressor.attack.value=.008;compressor.release.value=.15;
  wind.type='bandpass';wind.frequency.value=420;wind.Q.value=.58;windGain.gain.value=0;road.type='lowpass';road.frequency.value=980;road.Q.value=.7;roadGain.gain.value=0;popGain.gain.value=.18;intake.type='bandpass';intake.frequency.value=1100;intake.Q.value=.8;intakeGain.gain.value=0;
  coastGain.connect(exhaust);loadGain.connect(exhaust);exhaust.connect(eq).connect(rumble).connect(master);master.connect(compressor).connect(ctx.destination);popGain.connect(exhaust);
  let ns=ctx.createBufferSource();ns.buffer=makeNoiseBuffer(ctx);ns.loop=true;ns.connect(wind).connect(windGain).connect(master);ns.connect(road).connect(roadGain).connect(master);ns.connect(intake).connect(intakeGain).connect(master);ns.start();
  audio={ctx,master,coastGain,loadGain,exhaust,eq,rumble,compressor,wind,windGain,road,roadGain,popGain,intake,intakeGain,bank:[],sources:[],layers:[],index:-1,rpm:1200,previousGear:0,shiftUntil:0,lastGas:0,lastPop:-20};makeContactAudio(audio);ctx.onstatechange=audioStateLabel;
 }
 if(audio.ctx.state!=='running'){
  // Start and resume inside the user gesture. A one-sample source helps
  // Safari's Web Audio gesture gate; retry on touchend/click after interruption.
  let ctx=audio.ctx,now=Date.now();if(now-audioUnlockAt>80){audioUnlockAt=now;let unlock=ctx.createBufferSource();unlock.buffer=ctx.createBuffer(1,1,ctx.sampleRate);unlock.connect(ctx.destination);unlock.onended=()=>{try{unlock.disconnect()}catch(e){}};unlock.start(0)}
  let promise=ctx.resume();if(promise&&promise.then)promise.then(()=>{audioError=false;audioStateLabel();audioTick()}).catch(()=>{audioError=true;audioStateLabel();$('engineStatus').textContent='Audio bloqué. Touchez Écouter de nouveau.'})
 }
 configureEngine(bikeIndex);audioError=false;audioStateLabel();return true
 }catch(e){console.warn('Audio engine unavailable',e);audioError=true;audioStateLabel();return false}
}
function setPreviewButton(){let active=previewAudioUntil>=0;audioStateLabel();$('listenEngine').textContent=active?'■ Arrêter le son':ENGINE_PROFILES[bikeIndex].mtb?'▶ Écouter le vélo':'▶ Écouter le moteur';$('listenEngine').setAttribute('aria-pressed',active?'true':'false');$('focusSound').textContent=active?'■ Arrêter':'▶ Écouter';$('engineStatus').textContent=active?'Démonstration en cours…':''}
function stopEnginePreview(){let active=previewAudioUntil>=0;previewAudioStart=-1;previewAudioUntil=-1;if(active&&game!=='playing')setAudioSession(false);setPreviewButton()}
function startEnginePreview(){if(game!=='garage'&&game!=='menu')return;if(previewAudioUntil>=0){if(audio?.ctx.state!=='running'){activateSound(true);return}stopEnginePreview();audioTick();return;}if(!soundOn){soundOn=true;audioStateLabel()}if(!activateSound(true)){$('engineStatus').textContent='Le son n’est pas disponible dans ce navigateur.';return}previewAudioStart=audio.ctx.currentTime;previewAudioUntil=previewAudioStart+7.0;setPreviewButton();audioTick()}
function realEngineRPM(p,rpm){let tr=TRANSMISSIONS[ENGINE_PROFILES.indexOf(p)];return clamp(rpm,tr?.idle||p.idle,tr?.redline||p.max)}
function engineTargets(profile,rpm,gas,speed,slip,shifting){
 let ratio=clamp(rpm/REF_RPM,.32,profile.max/REF_RPM),load=clamp(gas,0,1)*(shifting?.28:1),level=profile.level*(.36+.32*load+clamp(rpm/profile.max,0,1)*.11);
 return {ratio,coast:.72*(1-load)+.17*load,load:.09+.75*load,filter:profile.lowpass+340+rpm*(.21+.30*load),wind:clamp(speed/43,0,1)*.19+clamp(slip,0,1)*.045,filterWind:310+speed*24,level};
}
function anchorMix(stations,rpm){
 let j=0;while(j<stations.length-2&&rpm>stations[j+1])j++;
 let f=clamp((rpm-stations[j])/(stations[j+1]-stations[j]),0,1),out=stations.map(()=>0);
 // Adjacent buffers share phase; linear mixing keeps level stable with minimal comb-filter distortion.
 out[j]=1-f;out[j+1]=f;return out
}
function playOverrun(a,p,rpm,t){
 if(rpm<p.max*.38||t-a.lastPop<.47)return;
 let n=a.ctx.createBufferSource();n.buffer=a.bank[a.index].overrun;n.playbackRate.value=clamp(rpm/4200,.7,1.42);n.connect(a.popGain);a.popGain.gain.setTargetAtTime(.35*p.crackle,t,.012);n.start();a.lastPop=t;
}
function audioTick(){
 if(!audio)return;let a=audio;if(a.ctx.state!=='running')return;let t=a.ctx.currentTime,p=ENGINE_PROFILES[bikeIndex],activeRide=game==='playing'&&soundOn,preview=(game==='garage'||game==='menu')&&soundOn&&previewAudioUntil>t;
 if(previewAudioUntil>=0&&!preview)stopEnginePreview();if(!activeRide&&!preview){a.master.gain.setTargetAtTime(0,t,.045);a.windGain.gain.setTargetAtTime(0,t,.09);a.roadGain.gain.setTargetAtTime(0,t,.09);a.intakeGain.gain.setTargetAtTime(0,t,.09);for(let c of a.contacts)c.gain.gain.setTargetAtTime(0,t,.04);a.lastGas=0;return}configureEngine(bikeIndex);if(p.mtb){mtbAudioTick(a,t,preview);return;}
 let rpm,gas,speed=0,slip=0;
 if(preview){let x=t-previewAudioStart;let v=smooth(.6,2.1,x)*(1-smooth(2.4,3.15,x))*.83+smooth(3.2,4.65,x)*(1-smooth(5.05,6.35,x));let tr=TRANSMISSIONS[bikeIndex];rpm=tr.idle+(tr.redline*.91-tr.idle)*v;gas=clamp(v*1.35,0,1)}
 else{rpm=realEngineRPM(p,state.rpm);gas=isHeld('gas')&&!isHeld('brake')?1:0;speed=state.speed;slip=state.slip;if(state.gear!==a.previousGear){if(state.gear>1&&a.previousGear>0)a.shiftUntil=t+.15;a.previousGear=state.gear}}
 a.rpm=lerp(a.rpm,rpm,.52);if(a.lastGas>.55&&gas<.25)playOverrun(a,p,a.rpm,t);a.lastGas=gas;
 let target=engineTargets(p,a.rpm,gas,speed,slip,(t<a.shiftUntil||(!preview&&state.shiftTimer>0))),stations=a.bank[bikeIndex].stations,mix=anchorMix(stations,a.rpm);
 a.master.gain.setTargetAtTime(target.level,t,.05);a.coastGain.gain.setTargetAtTime(target.coast,t,.07);a.loadGain.gain.setTargetAtTime(target.load,t,.055);
 for(let i=0;i<a.sources.length;i++){a.sources[i].playbackRate.setTargetAtTime(clamp(a.rpm/stations[i>>1],.10,9.5),t,.038);a.layers[i].gain.setTargetAtTime(mix[i>>1],t,.045)}
 a.exhaust.frequency.setTargetAtTime(Math.min(6800,target.filter*(v10.tune.exhaust?1.18:1)),t,.08);a.windGain.gain.setTargetAtTime(preview?0:target.wind,t,.12);a.wind.frequency.setTargetAtTime(target.filterWind,t,.09);
 let off=state.surface==='TERRE'||state.surface==='SABLE'||state.surface==='HERBE';a.roadGain.gain.setTargetAtTime(preview?0:clamp(speed/35,0,1)*(off?.12:.033)+slip*.08,t,.07);a.road.frequency.setTargetAtTime(off?1250:750,t,.09);
 a.intake.frequency.setTargetAtTime(570+a.rpm*.22+p.intake*750,t,.075);a.intakeGain.gain.setTargetAtTime((.07+.24*gas)*p.intake*(.5+.6*a.rpm/p.max),t,.06);
 contactTargets(a,t,speed,off,slip,!preview&&isHeld('brake'),false,preview);
}

let inspection=false,dragOrbit=null;function setInspection(flag){inspection=!!flag;dragOrbit=null;$('garageMenu').classList.toggle('inspect',inspection);$('focusBar').hidden=!inspection;$('focusName').textContent=config.label;$('focusEngine').textContent=ENGINE_PROFILES[bikeIndex].name;eye=null;look=null;}
let waypoint=null,discovered=new Set(),raceIndex=0,garageFrom='menu',garageBefore=0,orbitAngle=0,mapReturn='playing',mapTransform=null,worldReady=false;
const racePoints=[1,2,3,4,0];try{let saved=JSON.parse(localStorage.getItem('trace_discovered_v11')||'[]');if(Array.isArray(saved))discovered=new Set(saved.filter(i=>Number.isInteger(i)&&i>=0&&i<POIS.length))}catch(e){}
// Persistent playing statistics are independent of old course time keys.
const RECORDS_KEY='trace_vehicle_stats_v95';
let recordStorageOK=true,recordDirty=false,recordSaveClock=0,recordsReturn='menu',recordsBikeIndex=0;
function statValue(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:0}
function readRideStats(){let raw={};try{raw=JSON.parse(localStorage.getItem(RECORDS_KEY)||'{}')||{}}catch(e){recordStorageOK=false}return BIKES.map((_,i)=>({speed:statValue(raw[i]?.speed),wheelie:statValue(raw[i]?.wheelie),distance:statValue(raw[i]?.distance)}))}
const rideStats=readRideStats();
function saveRideStats(){if(!recordDirty)return;try{localStorage.setItem(RECORDS_KEY,JSON.stringify(rideStats));recordDirty=false;recordSaveClock=0;recordStorageOK=true}catch(e){recordStorageOK=false;recordSaveClock=0}}
function trackRide(dt){let r=rideStats[bikeIndex],meters=state.speed*dt,top=Math.max(r.speed,state.speed),wheelie=Math.max(r.wheelie,state.wheelieTime);if(meters>0||top>r.speed||wheelie>r.wheelie){r.distance+=meters;r.speed=top;r.wheelie=wheelie;recordDirty=true}recordSaveClock+=dt;if(recordSaveClock>=4){recordSaveClock=0;saveRideStats()}}
function timeKey(metric,i){return 'trace_map11_time_'+metric+'_'+i}
function getCourseRecord(metric,i){try{let v=Number(localStorage.getItem(timeKey(metric,i)));return Number.isFinite(v)&&v>0?v:0}catch(e){recordStorageOK=false;return 0}}
function recordTime(t){let n=Math.round(t*100),minutes=Math.floor(n/6000),seconds=Math.floor(n/100)%60;return String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')}
function metricText(metric,v){if(!v)return '—';if(metric==='speed')return Math.round(v*3.6)+' km/h';if(metric==='wheelie')return v.toFixed(1)+' s';if(metric==='distance')return formatDist(v);return recordTime(v)}
function recordsCourses(){return [{key:'race',name:'Circuit du littoral'},...enduroCourses.map((c,i)=>({key:c.key,name:c.name,category:c.category,c}))]}
function renderRecords(){let i=recordsBikeIndex,r=rideStats[i],metric=$('recordsMetric').value||'speed',timeMetric=metric==='race'||metric.startsWith('enduro_')||metric.startsWith('course_');
 $('recordsStats').innerHTML=[['speed','Vitesse max.'],['wheelie','Wheeling'],['distance','Distance totale']].map(([key,label])=>'<div class="record-stat"><strong>'+metricText(key,r[key])+'</strong><small>'+label+'</small></div>').join('');
 $('recordsTimes').innerHTML=recordsCourses().filter(c=>!c.c||courseAllowed(c.c,BIKES[i])).map(c=>'<div class="record-time"><span>'+c.name+'</span><b>'+metricText(c.key,getCourseRecord(c.key,i))+'</b></div>').join('');
 let course=enduroCourses.find(c=>c.key===metric);let rows=BIKES.map((b,j)=>({i:j,label:b.label,value:timeMetric?getCourseRecord(metric,j):rideStats[j][metric]||0})).filter(row=>!course||courseAllowed(course,BIKES[row.i]));
 rows.sort((a,b)=>(b.value>0)-(a.value>0)||(timeMetric?a.value-b.value:b.value-a.value)||a.i-b.i);let rank=0,last=null,n=0;
 $('recordsRanking').innerHTML=rows.map(row=>{if(row.value>0){n++;if(row.value!==last)rank=n;last=row.value}return '<div class="rank-row'+(row.i===i?' current':'')+(row.value?'':' unplayed')+'"><span><span class="rank-num">'+(row.value?rank+'.':'—')+'</span>'+row.label+'</span><b>'+metricText(metric,row.value)+'</b></div>'}).join('');
 $('recordsStatus').textContent=recordStorageOK?'Enregistrés sur cet appareil. Vitesse, distance et wheelings comptabilisés depuis la V9.5.':'Le stockage local est indisponible : les nouveaux records peuvent être perdus en fermant le jeu.';
}
function openRecords(from){saveRideStats();recordsReturn=from;recordsBikeIndex=bikeIndex;$('recordsBike').innerHTML=BIKES.map((b,i)=>'<option value="'+i+'">'+b.label+'</option>').join('');$('recordsBike').value=String(bikeIndex);$('recordsMetric').innerHTML=[['speed','Vitesse maximale'],['wheelie','Wheeling le plus long'],['distance','Distance totale'],...recordsCourses().map(c=>[c.key,c.name])].map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('');$('recordsMetric').value='speed';showGame('records');renderRecords()}
$('recordsOpen').onclick=()=>openRecords('menu');$('pauseRecords').onclick=()=>openRecords('pause');$('finishRecords').onclick=()=>openRecords('finish');$('recordsBack').onclick=()=>showGame(recordsReturn);$('recordsBike').onchange=()=>{recordsBikeIndex=clamp(Number($('recordsBike').value)||0,0,BIKES.length-1);renderRecords()};$('recordsMetric').onchange=renderRecords;

function formatDist(m){return m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m'}
function timedMode(){return mode==='race'||mode==='enduro'}
function activeGoal(){return mode==='enduro'?enduroCourses[enduroId].checkpoints[enduroIndex]||null:mode==='race'&&raceIndex<racePoints.length?POIS[racePoints[raceIndex]]:waypoint}
function renderCourseList(){
 $('enduroBike').textContent=config.label;
 $('courseFilters').innerHTML=[{id:'all',label:'Tous les circuits'},...courseCategories].map(cat=>'<button type="button" class="course-filter" aria-pressed="'+(cat.id===courseFilter)+'" data-filter="'+cat.id+'">'+cat.label+'</button>').join('');
 for(let btn of $('courseFilters').querySelectorAll('button'))btn.onclick=()=>{courseFilter=btn.dataset.filter;renderCourseList()};
 const visible=enduroCourses.map((c,i)=>({c,i})).filter(({c})=>courseFilter==='all'||(courseFilter==='compatible'?courseAllowed(c,config):c.category===courseFilter));
 $('enduroList').innerHTML=visible.map(({c,i})=>{
 const allowed=courseAllowed(c,config),record=getCourseRecord(c.key,bikeIndex),cat=categoryFor(c);
 const elev=c.legacy?'':(c.r.closed?' · +'+c.gain+' m D+':c.category==='velo-dirt'?' · −'+c.loss+' m D−':' · +'+c.gain+' m D+');
 return '<button class="course-card" id="course'+i+'" '+(allowed?'':'disabled')+' style="--course-color:'+cat.color+'"><span><small class="course-category">'+cat.label+'</small><strong>'+c.name+'</strong><small>'+c.level+' · '+formatDist(c.length)+elev+' · '+(c.r.closed?'Boucle':'Point à point')+'</small>'+(c.dirtPct!==null&&c.dirtPct!==undefined?'<small>'+String(100-c.dirtPct)+' % asphalte'+(c.dirtPct?' · '+c.dirtPct+' % terre':'')+' · Tous véhicules</small>':'')+'<small>'+c.desc+'</small>'+(allowed?(record?'<small class="course-record">Record : '+recordTime(record)+'</small>':''):'<small>Choisis un véhicule compatible au garage.</small>')+'</span><span class="course-arrow">'+(allowed?'›':'—')+'</span></button>';
 }).join('');
 for(let {c,i} of visible)if(courseAllowed(c,config))$('course'+i).onclick=()=>{enduroId=i;begin('enduro')};
 $('courseCount').textContent=visible.length+' parcours';
}
function showEnduroMenu(){courseFilter='all';showGame('enduroMenu');renderCourseList();$('enduroList').scrollTop=0;document.querySelector('.enduro-panel').scrollTop=0}
$('courseGarage').onclick=()=>garageOpen('enduroMenu');

function nearestPOI(x,d){let out=null,dist=Infinity;for(let i=0;i<POIS.length;i++){let p=POIS[i],ds=Math.hypot(p.x-x,p.d-d);if(ds<dist){dist=ds;out={p,i,dist}}}return out}
function setWaypoint(i){if(timedMode()&&game!=='menu'&&game!=='garage'){ $('mapInfo').textContent='Le circuit impose les points de passage dans l’ordre.';return}waypoint=typeof i==='number'?{...POIS[i],id:i}:i;refreshMapPanel();if(game==='map')drawMap(false)}
function refreshMapPanel(){let goal=activeGoal();$('discoverMini').textContent=discovered.size+'/'+POIS.length;$('mapDiscover').textContent=discovered.size+' / '+POIS.length+' lieux découverts';$('poiList').innerHTML=POIS.map((p,i)=>({p,i})).sort((a,b)=>Math.hypot(a.p.x-state.x,a.p.d-state.d)-Math.hypot(b.p.x-state.x,b.p.d-state.d)).map(({p,i})=>`<button id="poi${i}" class="poi-button" aria-pressed="${goal&&goal.name===p.name?'true':'false'}"><span>${p.name}<br><small>${p.type} · ${formatDist(Math.hypot(p.x-state.x,p.d-state.d))}</small></span><span class="poi-check">${discovered.has(i)?'✓':'○'}</span></button>`).join('');if(!timedMode()){$('poiList').innerHTML+='<div class="poi-section">Départs des circuits</div>'+enduroCourses.filter(c=>!c.legacy).map(c=>'<button id="map_'+c.key+'" class="poi-button" aria-pressed="'+(goal?.name===c.name)+'"><span>'+c.name+'<br><small>Départ · '+categoryFor(c).label+' · '+formatDist(Math.hypot(c.start.x-state.x,c.start.d-state.d))+'</small></span><span class="poi-check">›</span></button>').join('');for(let c of enduroCourses.filter(c=>!c.legacy))$('map_'+c.key).onclick=()=>setWaypoint({...c.start,name:c.name,desc:c.desc})}for(let i=0;i<POIS.length;i++)$('poi'+i).onclick=()=>setWaypoint(i);$('mapInfo').textContent=goal?goal.name+' · '+formatDist(Math.hypot(goal.x-state.x,goal.d-state.d))+' — '+(goal.desc||'Itinéraire indicatif par les routes et pistes.'):'Choisis un lieu : le tracé vert indique l’itinéraire sur le réseau. La flèche indique la direction directe.'}
function exploreProgress(){if(mode==='enduro'){let c=enduroCourses[enduroId],g=c.checkpoints[enduroIndex];if(g&&Math.hypot(state.x-g.x,state.d-g.d)<=g.radius&&state.speed>.15&&(c.legacy||Math.cos(state.heading-g.heading)>.15)){enduroIndex++;if(enduroIndex>=c.checkpoints.length){progress=1;finish();return}if(enduroIndex%4===0)notify('Passage '+enduroIndex+'/'+c.checkpoints.length)}return}let q=nearestPOI(state.x,state.d);if(q&&q.dist<65&&!discovered.has(q.i)){discovered.add(q.i);try{localStorage.setItem('trace_discovered_v11',JSON.stringify([...discovered]))}catch(e){}notify('Lieu découvert : '+q.p.name)}if(mode==='race'&&raceIndex<racePoints.length){let p=POIS[racePoints[raceIndex]];if(Math.hypot(p.x-state.x,p.d-state.d)<70){raceIndex++;if(raceIndex>=racePoints.length){finish();return}notify('Point de passage validé · '+POIS[racePoints[raceIndex]].name)}}}
function mapCanvasSize(el,full){let r=el.getBoundingClientRect?el.getBoundingClientRect():null,dpr=Math.min(devicePixelRatio||1,1.8);let w=r&&r.width>0?Math.round(r.width*dpr):el.width||200,hh=r&&r.height>0?Math.round(r.height*dpr):el.height||180;if(el.width!==w)el.width=w;if(el.height!==hh)el.height=hh;return [w,hh]}

// V11: network guidance — display a route via roads and tracks instead of a straight line.
let navGraph=null,navCache=null;
function mapNavigation(goal){
 if(!goal||timedMode())return null;
 if(navCache&&navCache.goal===goal&&navCache.bike===bikeIndex&&Math.hypot(state.x-navCache.x,state.d-navCache.d)<75)return navCache.path;
 if(!navGraph){
  const nodes=[],cells=new Map(),unit=12,k=(x,d)=>Math.floor(x/unit)+','+Math.floor(d/unit);
  const connect=(a,b,cost)=>{a.links.push([b.id,cost]);b.links.push([a.id,cost])};
  for(const r of routes){
   let prev=null,first=null;
   for(const p of r.poly){
    const n={id:nodes.length,x:p[0],d:p[1],r,links:[]};nodes.push(n);if(!first)first=n;
    if(prev)connect(prev,n,Math.hypot(n.x-prev.x,n.d-prev.d)*(r.type==='road'?1:r.type==='dirt'?1.5:1.9));
    const ix=Math.floor(n.x/unit),id=Math.floor(n.d/unit);
    for(let dx=-1;dx<=1;dx++)for(let dd=-1;dd<=1;dd++)for(const b of cells.get((ix+dx)+','+(id+dd))||[]){
     if(b.r===r)continue;const dist=Math.hypot(n.x-b.x,n.d-b.d);if(dist<=6.5)connect(n,b,Math.max(.1,dist)*1.1);
    }
    const key=k(n.x,n.d);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(n);prev=n;
   }
   if(r.closed&&first&&prev)connect(first,prev,.1);
  }
  navGraph=nodes;
 }
 const nodes=navGraph,nearest=(x,d)=>{let best=null,dist=Infinity;for(const n of nodes){let a=(n.x-x)**2+(n.d-d)**2;if(a<dist){best=n;dist=a}}return best};
 const start=nearest(state.x,state.d),end=nearest(goal.x,goal.d),dist=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1),heap=[];
 function push(p){let i=heap.length;heap.push(p);while(i){let j=(i-1)>>1;if(heap[j][0]<=p[0])break;heap[i]=heap[j];i=j}heap[i]=p}
 function pop(){let root=heap[0],p=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=p[0])break;heap[i]=heap[j];i=j}heap[i]=p}return root}
 dist[start.id]=0;push([0,start.id]);
 while(heap.length){const [score,i]=pop();if(score!==dist[i])continue;if(i===end.id)break;
  for(const [j,w] of nodes[i].links){let value=score+w;if(value<dist[j]){dist[j]=value;prev[j]=i;push([value,j])}}
 }
 let path=null;if(Number.isFinite(dist[end.id])){path=[];let i=end.id;while(i!==-1){path.push(nodes[i]);if(i===start.id)break;i=prev[i]}path.reverse()}
 navCache={goal,bike:bikeIndex,x:state.x,d:state.d,path};return path;
}
function drawMap(mini){let el=$(mini?'minimap':'worldMap'),ctx=el.getContext('2d');if(!ctx||!ctx.fillRect)return;let [w,hh]=mapCanvasSize(el,!mini),cx=mini?state.x:0,cd=mini?state.d:0,zoom=mini?Math.min(w,hh)/660:Math.min(w/3950,hh/3450)*.95,offsetX=w/2,offsetY=hh/2,px=x=>offsetX+(x-cx)*zoom,py=d=>offsetY-(d-cd)*zoom;let size=mini?1:Math.max(.85,w/780);if(!mini)mapTransform={cx,cd,zoom,offsetX,offsetY,w,hh};
 ctx.fillStyle='#235b64';ctx.fillRect(0,0,w,hh);ctx.beginPath();for(let i=0;i<=100;i++){let t=i*TAU/100,r=islandRadius(t),x=px(Math.cos(t)*WORLD.rx*r),y=py(Math.sin(t)*WORLD.rd*r);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath();ctx.fillStyle='#66845a';ctx.fill();ctx.strokeStyle='#c9c3a0';ctx.lineWidth=mini?1.3:2*size;ctx.stroke();
 // Terrain contours and shaded mountain zones to distinguish the island's regions.
 ctx.save();ctx.globalAlpha=.19;for(let [x,d,rx,rd] of [[-680,420,470,530],[-270,780,360,360],[-750,-170,470,400],[690,500,630,550]]){for(let k=1;k<=3;k++){ctx.beginPath();ctx.ellipse(px(x),py(d),rx*zoom*(k/3),rd*zoom*(k/3),0,0,TAU);ctx.fillStyle=k===3?'#32563b':'#28472e';ctx.fill()}}ctx.restore();
 for(let r of routes){if(r.dirtRanges){ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=mini?3.5:3.0*size;ctx.setLineDash([]);ctx.beginPath();r.poly.forEach((p,i)=>{if(i===0)ctx.moveTo(px(p[0]),py(p[1]));else ctx.lineTo(px(p[0]),py(p[1]))});ctx.strokeStyle=categoryFor(enduroCourses.find(c=>c.r===r)).color;ctx.stroke();
  // Overlay each contiguous dirt stretch without restarting dashes on individual edges.
  for(let range of r.dirtRanges){const es=r.edges.filter(e=>e.type==='enduro'&&e.offset>=range[0]-1e-5&&e.offset<range[1]-1e-5);if(!es.length)continue;ctx.beginPath();ctx.moveTo(px(es[0].a[0]),py(es[0].a[1]));for(let e of es)ctx.lineTo(px(e.b[0]),py(e.b[1]));ctx.strokeStyle='#e3a65c';ctx.stroke();}continue;}
  ctx.beginPath();for(let i=0;i<r.poly.length;i++){let p=r.poly[i];if(i===0)ctx.moveTo(px(p[0]),py(p[1]));else ctx.lineTo(px(p[0]),py(p[1]))}ctx.lineWidth=r.type==='enduro'?(mini?3.5:2.6*size):r.type==='road'?(r.name==='Route du Littoral'?(mini?4.4:4.2*size):r.track?(mini?2.8:2.7*size):(mini?2.5:2.6*size)):(mini?2:1.75*size);ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=r.type==='enduro'?(mode==='enduro'&&r===enduroCourses[enduroId].r?'#ebfa8f':'#eb8650'):r.type==='road'?(r.name==='Route du Littoral'?'#fff1c0':'#dedfd0'):'#d7a66e';if(r.id)ctx.strokeStyle=categoryFor(enduroCourses.find(c=>c.r===r)).color;if(r.type==='dirt')ctx.setLineDash(mini?[4,3]:[5*size,4*size]);else ctx.setLineDash([]);ctx.stroke()}ctx.setLineDash([]);
 if(mode==='enduro'){let c=enduroCourses[enduroId];ctx.beginPath();c.r.poly.forEach((p,i)=>{if(i===0)ctx.moveTo(px(p[0]),py(p[1]));else ctx.lineTo(px(p[0]),py(p[1]))});ctx.strokeStyle='#e7ff91';ctx.lineWidth=mini?4:4*size;ctx.stroke();if(c.r.dirtRanges){ctx.lineWidth=mini?2:2*size;ctx.strokeStyle='#e3a65c';for(let range of c.r.dirtRanges){let es=c.r.edges.filter(e=>e.type==='enduro'&&e.offset>=range[0]-1e-5&&e.offset<range[1]-1e-5);if(!es.length)continue;ctx.beginPath();ctx.moveTo(px(es[0].a[0]),py(es[0].a[1]));for(let e of es)ctx.lineTo(px(e.b[0]),py(e.b[1]));ctx.stroke();}}if(!mini){for(let [i,g] of c.checkpoints.entries()){ctx.beginPath();ctx.arc(px(g.x),py(g.d),i===enduroIndex?3.5:1.5,0,TAU);ctx.fillStyle=i<enduroIndex?'#87ac6a':'#efffcb';ctx.fill()}}}
 let goal=activeGoal();if(goal){ctx.beginPath();ctx.moveTo(px(state.x),py(state.d));let path=mapNavigation(goal);if(path)for(const n of path)ctx.lineTo(px(n.x),py(n.d));ctx.lineTo(px(goal.x),py(goal.d));ctx.setLineDash([6*size,4*size]);ctx.lineWidth=mini?1.5:2*size;ctx.strokeStyle='#dfff82';ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(px(goal.x),py(goal.d),mini?5:7*size,0,TAU);ctx.strokeStyle='#dfff82';ctx.lineWidth=2;ctx.stroke()}
 const labelBoxes=[];for(let i=0;i<POIS.length;i++){let p=POIS[i],x=px(p.x),y=py(p.d);if(x<-10||y<-10||x>w+10||y>hh+10)continue;ctx.beginPath();ctx.arc(x,y,mini?3.2:4.7*size,0,TAU);ctx.fillStyle=discovered.has(i)?'#d8fd79':'#d9ddd0';ctx.fill();ctx.strokeStyle='#243e35';ctx.lineWidth=1.3;ctx.stroke();if(!mini){ctx.font=`${11*size}px system-ui, sans-serif`;ctx.textAlign='left';ctx.lineWidth=3.0*size;ctx.strokeStyle='#284735';ctx.fillStyle='#f9f5dc';let label=p.name;let ox=x+7*size;if(ox+ctx.measureText(label).width>w-4)ox=x-7*size-ctx.measureText(label).width;let tw=ctx.measureText(label).width+5*size;for(let [lx,ly] of [[ox,y-7*size],[ox,y+15*size],[x-tw-6*size,y-7*size]]){let b=[lx,ly-12*size,lx+tw,ly+3*size];if(b[0]<2||b[2]>w-2||b[1]<2||b[3]>hh-2||labelBoxes.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1]))continue;labelBoxes.push(b);ctx.strokeText(label,lx,ly);ctx.fillText(label,lx,ly);break}}}
 if(!mini&&!timedMode()){for(let c of enduroCourses.filter(c=>!c.legacy)){let x=px(c.start.x),y=py(c.start.d);ctx.fillStyle=categoryFor(c).color;ctx.strokeStyle='#203b36';ctx.lineWidth=1.5;ctx.beginPath();ctx.rect(x-3*size,y-3*size,6*size,6*size);ctx.fill();ctx.stroke()}}
 ctx.save();ctx.translate(px(state.x),py(state.d));ctx.rotate(state.heading);let rr=mini?8:9*size;ctx.beginPath();ctx.moveTo(0,-rr);ctx.lineTo(rr*.64,rr*.75);ctx.lineTo(0,rr*.39);ctx.lineTo(-rr*.64,rr*.75);ctx.closePath();ctx.fillStyle='#d8fd79';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#142820';ctx.stroke();ctx.restore();
 ctx.fillStyle='#eef1d9';ctx.font=`${mini?10:12*size}px system-ui, sans-serif`;ctx.textAlign='left';ctx.fillText('N',7*size,14*size);if(!mini){let km=1000*zoom;ctx.strokeStyle='#eef1d9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w-15-km,hh-22);ctx.lineTo(w-15,hh-22);ctx.stroke();ctx.textAlign='right';ctx.fillText('1 km',w-15,hh-28)}
}
function openMap(from='playing'){mapReturn=from;showGame('map');refreshMapPanel();drawMap(false);setTimeout(()=>{if(game==='map')drawMap(false)},100)}
function garageOpen(from){setInspection(false);garageFrom=from;garageBefore=bikeIndex;orbitAngle=0;$('vehicleDetails').open=false;showGame('garage');showGarageFilter('all')}
function garageExit(commit){setInspection(false);if(!commit)selectBike(garageBefore);else uiStorage.set('bike',bikeIndex);if(garageFrom==='playing'){resetBike(false);showGame('playing');notify('Véhicule sélectionné · '+config.label)}else if(garageFrom==='enduroMenu')showEnduroMenu();else showGame('menu')}

function resetBike(all=false){saveRideStats();release();let s=state,x=SPAWN.x,d=SPAWN.d,heading=SPAWN.heading;if(mode==='enduro'){let c=enduroCourses[enduroId],g=all||!enduroIndex?c.start:c.checkpoints[Math.min(enduroIndex-1,c.checkpoints.length-1)];x=g.x;d=g.d;heading=g.heading;}else if(!all){let n=nearestRoute(s.x,s.d,true);if(n){x=n.x;d=n.d;heading=Math.atan2(n.e.dx,n.e.dd);if(Math.cos(heading-s.heading)<0)heading=wrap(heading+PI)}}Object.assign(s,{x,d,heading,pedalAngle:0,cadence:0,shiftTimer:0,shiftCooldown:0,shiftDemand:.28,shiftKick:0,shiftGas:false,speed:0,steer:0,lean:0,spin:0,rpm:config.mtb?0:config.trans.idle,gear:config.mtb?1:0,surface:surfaceAt(x,d),accel:0,frontComp:0,rearComp:0,frontVel:0,rearVel:0,pitch:0,wheelAngle:0,wheelVel:0,riderWeight:0,stoppieAngle:0,stoppieVel:0,reverseSpeed:0,wheelieTime:0,frontSpin:0,leanVel:0,slip:0,slipTime:0,drift:0,longForce:0,wheelRisk:0,airborne:false,airY:0,airVel:0,airGap:0,airPeak:0,airTime:0,airHeading:0,groundY:null,groundVy:0,landingAssist:0,crashT:0,crashSpeed:0,crashSide:1,crashHeading:0,crashReason:''});if(all){s.falls=0;s.bestWheelie=0;s.jumps=0;elapsed=0;progress=0;s.travel=0;s.maxD=0;finished=false;clockStarted=false;raceIndex=0;enduroIndex=0;waypoint=null}eye=null;look=null;release();if(worldReady){createNear(cell(x,CH),cell(d,CH));refreshObstacles(x,d)}}
function showGame(g){$('v10PhotoMenu').hidden=g!=='photo';$('v10ActivityMenu').hidden=true;saveRideStats();stopEnginePreview();game=g;if(g!=='playing')setAudioSession(false);audioStateLabel();if(g!=='playing')$('notice').classList.remove('show');$('menu').hidden=g!=='menu';$('recordsMenu').hidden=g!=='records';$('enduroMenu').hidden=g!=='enduroMenu';$('garageMenu').hidden=g!=='garage';$('mapScreen').hidden=g!=='map';$('pauseMenu').hidden=g!=='pause'&&g!=='settings';const settingsOnly=g==='settings';$('pauseTitle').textContent=settingsOnly?'Réglages':'Pause';$('settingsBack').hidden=!settingsOnly;$('pauseRideActions').hidden=settingsOnly;$('pauseMapRow').hidden=settingsOnly;$('pauseRecordsRow').hidden=settingsOnly;$('home').hidden=settingsOnly;$('finishMenu').hidden=g!=='finish';$('fallMenu').hidden=g!=='fallen';$('hud').classList.toggle('active',g==='playing'||g==='pause'||g==='crash'||g==='fallen'||g==='map');$('hud').classList.toggle('driving',g==='playing');release();if(g==='menu'){v10.traffic=[];v10.ghost=null;v10.run=TraceV10.newRun();mode='free';resetBike(true);cameraMode=0;eye=null;look=null}else if(g==='garage'||g==='settings'){eye=null;look=null}else if(g==='playing')activateSound()}
function begin(m){if(!worldReady||m==='enduro'&&!courseAllowed(enduroCourses[enduroId],config))return;v10StartRun(m);mode=m;resetBike(true);if(m==='race'){let e=routes[0].poly[1];state.heading=Math.atan2(e[0]-SPAWN.x,e[1]-SPAWN.d)}
 cameraMode=0;$('camera').textContent='Vue • 3e';$('modeLabel').textContent=mode==='enduro'?enduroCourses[enduroId].name.toUpperCase():mode==='race'?'CIRCUIT DU LITTORAL':'EXPLORATION LIBRE';showGame('playing');notify(mode==='enduro'?'Suis les balises vertes · '+enduroCourses[enduroId].checkpoints.length+' passages':mode==='race'?'Premier passage : '+POIS[racePoints[0]].name:'Explore librement · ouvre la carte pour choisir un lieu')
}
function finish(){if(finished)return;finished=true;if(timedMode()&&v10.ghostFrames.length>3)TraceV10.ghostSave(v10GhostCourse(),bikeIndex,elapsed,v10.ghostFrames);let msg='Circuit terminé en '+recordTime(elapsed)+'. Distance parcourue : '+formatDist(state.travel)+'. ';try{let key=timeKey(mode==='enduro'?enduroCourses[enduroId].key:'race',bikeIndex),old=Number(localStorage.getItem(key))||Infinity;if(elapsed<old){localStorage.setItem(key,String(elapsed));msg+='Nouveau record !'}else msg+='Meilleur temps : '+recordTime(old)+'.'}catch(e){}$('finishText').textContent=msg+' · Chutes : '+state.falls+' · Sauts : '+state.jumps+' · meilleur wheeling : '+state.bestWheelie.toFixed(1)+' s.';showGame('finish')}
function suspensionStep(dt,accel,rough,frontH,rearH){let s=state,c=config,travelF=c.travelF/1000,travelR=c.travelR/1000,wb=c.wheelbase||1.52,setup=TraceV10.suspension(v10.tune);
 // Travel relative to a nominal static sag: spring targets are shifted by longitudinal load transfer and surface input.
 let transfer=clamp(-accel*.012,-.075,.095),bumpF=rough*(Math.sin(s.d*2.9+s.x*1.3)+.40*Math.sin(s.d*7.4)),bumpR=rough*(Math.sin((s.d-wb)*2.9+s.x*1.3)+.40*Math.sin((s.d-wb)*7.4));
 let frontTarget=clamp(transfer*(c.kind===2?.55:1)+bumpF-(s.wheelAngle>.08?.035:0),-travelF*.30,travelF*.66),rearTarget=clamp(-transfer*.78+bumpR+(s.wheelAngle>.08?.022:0),-travelR*.30,travelR*.66);
 s.frontVel+=(c.spring*setup.spring*(frontTarget-s.frontComp)-c.damping*setup.damping*s.frontVel)*dt;s.rearVel+=(c.spring*setup.spring*(rearTarget-s.rearComp)-c.damping*setup.damping*s.rearVel)*dt;
 s.frontComp+=s.frontVel*dt;s.rearComp+=s.rearVel*dt;
 if(s.frontComp>travelF*.66||s.frontComp< -travelF*.30){s.frontComp=clamp(s.frontComp,-travelF*.30,travelF*.66);s.frontVel*= -.12}if(s.rearComp>travelR*.66||s.rearComp< -travelR*.30){s.rearComp=clamp(s.rearComp,-travelR*.30,travelR*.66);s.rearVel*= -.12}
 s.pitch=lerp(s.pitch,clamp(Math.atan2(frontH-rearH-s.frontComp+s.rearComp,wb),-.30,.30),1-Math.exp(-dt*11));
}
function triggerFall(reason,side=0){if(game!=='playing')return;TraceV10.fall(v10.run);saveRideStats();let s=state;s.falls++;s.crashT=0;s.crashReason=reason;s.crashSide=side||Math.sign(s.lean)||1;s.crashSpeed=s.speed*.40;s.crashHeading=s.heading;s.wheelieTime=0;s.stoppieAngle=0;s.stoppieVel=0;s.reverseSpeed=0;s.airborne=false;s.airGap=0;s.airVel=0;s.groundY=null;cameraMode=0;$('camera').textContent='Vue • 3e';eye=null;look=null;game='crash';release();$('notice').classList.remove('show');if(typeof navigator!=='undefined'&&navigator.vibrate)try{navigator.vibrate([100,45,75])}catch(e){}}
function crashStep(dt){let s=state;s.crashT+=dt;if(clockStarted)elapsed+=dt;s.speed=Math.max(0,s.speed-dt*13);s.crashSpeed=Math.max(0,s.crashSpeed-15*dt);s.x+=Math.sin(s.crashHeading)*s.crashSpeed*dt;s.d+=Math.cos(s.crashHeading)*s.crashSpeed*dt;s.lean=lerp(s.lean,s.crashSide*1.48,1-Math.exp(-dt*6.8));s.pitch=lerp(s.pitch,0,1-Math.exp(-dt*6));s.wheelAngle=lerp(s.wheelAngle,0,1-Math.exp(-dt*5));s.rpm=lerp(s.rpm,config.mtb?0:config.trans.idle,dt*4);s.steer=lerp(s.steer,0,dt*4);if(s.crashT>=1.45){s.speed=0;s.gear=0;$('fallCount').textContent='CHUTE '+s.falls;$('fallReason').textContent=s.crashReason+(timedMode()?' · pénalité de 6 s à la reprise.':' · tu peux reprendre la route.');showGame('fallen')}}
function flightStep(dt,fH,rH,liftAmount,brake,near){
 const s=state,c=config,wb=c.wheelbase||1.52,ax=wb/2,mid=(fH+rH)*.5,groundPitch=clamp(Math.atan2(fH-rH,wb),-.62,.62);
 const rawV=s.groundY===null?0:clamp((mid-s.groundY)/dt,-12,12),prevV=s.groundVy;
 s.groundY=mid;s.groundVy=lerp(prevV,rawV,1-Math.exp(-dt*34));s.landingAssist=Math.max(0,s.landingAssist-dt);
 const floorAt=p=>Math.max(fH-Math.sin(p)*ax,rH+Math.sin(p)*ax);
 if(!s.airborne){
  const road=s.surface==='ASPHALTE',minSpeed=road?17:c.mtb?3.9:5.5,dx=Math.sin(s.heading),dd=Math.cos(s.heading);
  let onRamp=false,lip=false;
  // On purpose-built ramps, do not hop on the approach: wait until the rounded lip.
  if(near&&near.dist<near.e.width*.85){
   const a=near.e.offset+near.e.len*near.t,alignment=(near.e.dx*dx+near.e.dd*dd)/near.e.len;
   for(let j of near.e.route.jumps||[]){
    const [at,height,rise,down]=j,delta=a-at,forward=alignment>0,rel=forward?delta:-delta,up=forward?rise:down;
    if(delta>=-rise-7&&delta<=down+7){onRamp=true;lip=Math.abs(alignment)>.72&&rel>=-ax*.3&&rel<=ax*.75;break}
   }
  }
  const ordinary=!onRamp&&prevV>(road?2.1:c.mtb?.85:1.0)&&prevV-rawV>(road?.34:.16);
  if(s.landingAssist<=0&&s.speed>minSpeed&&s.wheelAngle<.13&&s.stoppieAngle<.05&&Math.abs(s.lean)<.76&&(ordinary||lip)){
   // Predict the unsupported centre height, comparing to both wheel contacts ahead.
   const t=lip?.22:.14,dist=s.speed*t;
   const future=(contactHeight(s.x+dx*(dist+ax),s.d+dd*(dist+ax))+contactHeight(s.x+dx*(dist-ax),s.d+dd*(dist-ax)))*.5;
   // As the front clears a kicker, the rear wheel is still pushing up its face.
   // Use that final contact tangent to approximate the suspension's release.
   const rearGrade=(contactHeight(s.x+dx*(-ax+.18),s.d+dd*(-ax+.18))-contactHeight(s.x+dx*(-ax-.42),s.d+dd*(-ax-.42)))/.60;
   const launchV=lip?Math.max(prevV,rawV,s.speed*rearGrade*.84):prevV,predicted=mid+launchV*t-4.905*t*t;
   if(predicted-future>(lip?.055:road?.16:.085)){
    s.pitch=clamp(groundPitch,-.50,.50);s.airborne=true;s.airY=floorAt(s.pitch)+.030;s.airVel=clamp(launchV,-4,c.mtb?6.0:7.6);s.airGap=.030;s.airPeak=.030;s.airTime=0;s.airHeading=wrap(s.heading+s.drift);s.wheelAngle=0;s.wheelVel=0;s.wheelieTime=0;s.wheelRisk=0;
   }
  }
  return;
 }
 // Horizontal momentum is independent of the modest in-air orientation control.
 const nose=clamp((liftAmount-joystick.down)*.36+(brake?-.10:0),-.40,.40);
 // Mild pitch damping helps a neutral landing but does not choose the jump trajectory.
 const leaving=s.airTime<.14,limit=clamp(groundPitch*(leaving?1:.40)+nose*(leaving?.15:1),-.66,.66);
 s.pitch=lerp(s.pitch,limit,1-Math.exp(-dt*(leaving?30:2.7)));
 s.frontComp=lerp(s.frontComp,-c.travelF*.00022,1-Math.exp(-dt*9));s.rearComp=lerp(s.rearComp,-c.travelR*.00022,1-Math.exp(-dt*9));s.frontVel=0;s.rearVel=0;
 s.airY+=s.airVel*dt-4.905*dt*dt;s.airVel-=9.81*dt;s.airTime+=dt;
 let floor=floorAt(s.pitch);s.airGap=Math.max(0,s.airY-floor);s.airPeak=Math.max(s.airPeak,s.airGap);
 if(s.airY<=floor){
  const duration=s.airTime,peak=s.airPeak,impact=Math.max(0,s.groundVy-s.airVel),angleErr=Math.abs(s.pitch-groundPitch),sideErr=Math.abs(wrap(s.heading-s.airHeading));
  s.airborne=false;s.airGap=0;s.airVel=0;s.airTime=0;s.airPeak=0;s.landingAssist=duration>.17&&peak>.10?.50:.06;
  if(duration>.17&&peak>.10)s.jumps++;
  const absorption=4.8+(c.travelF+c.travelR)*.0074; // long-travel bikes absorb more energy
  if(duration>.23&&s.speed>5.5&&(impact>absorption+1.6||angleErr>.92||Math.abs(s.lean)>.87||sideErr>.75)){triggerFall('Réception violente ou déséquilibrée.');return}
  // Compress suspension and dissipate some forward speed on a hard landing.
  s.speed*=clamp(1-Math.max(0,impact-2)*.036,.63,1);s.pitch=clamp(groundPitch,-.30,.30);
  const compression=clamp(impact*.015,0,.105);s.frontComp=clamp(s.frontComp+compression,-c.travelF*.00030,c.travelF*.00066);s.rearComp=clamp(s.rearComp+compression*.84,-c.travelR*.00030,c.travelR*.00066);
  s.frontVel=Math.min(1.05,impact*.16);s.rearVel=Math.min(.85,impact*.13);s.slipTime=0;s.slip*=.45;
 }
}
function physics(dt){
 const s=state,c=config,g=9.81,brake=isHeld('brake'),relaunch=c.mtb&&isHeld('relaunch')&&!brake,liftAmount=(inputs.wheelie||keys.wheelie)?1:joystick.lift,lift=liftAmount>.02&&!brake&&!relaunch,gas=(isHeld('gas')||relaunch)&&!brake,steerInput=clamp(((inputs.right||keys.right)?1:0)-((inputs.left||keys.left)?1:0)+joystick.x,-1,1);
 const forwardAmount=Math.max(joystick.down,isHeld('forward')?1:0);
 s.riderWeight=lerp(s.riderWeight||0,clamp(forwardAmount-liftAmount,-1,1),1-Math.exp(-dt*8));
 s.surface=surfaceAt(s.x,s.d);
 // Low-speed backing by foot, not a motorcycle transmission gear.
 const reverse=isHeld('reverse')&&!gas&&!brake&&!s.airborne&&s.wheelAngle<.07&&s.stoppieAngle<.07&&s.speed<.35;
 if(reverse||s.reverseSpeed>.005){
  s.reverseSpeed=lerp(s.reverseSpeed,reverse?1.35:0,1-Math.exp(-dt*(reverse?3:12)));if(s.reverseSpeed<.007)s.reverseSpeed=0;
  if(s.speed<.35){s.speed=0;s.accel=0;s.longForce=0;s.steer=lerp(s.steer,steerInput,1-Math.exp(-dt*10));s.lean=lerp(s.lean,0,1-Math.exp(-dt*6));
   s.heading=wrap(s.heading-Math.tan(s.steer*.55)*s.reverseSpeed*dt/(c.wheelbase||1.52));
   const dx=-Math.sin(s.heading)*s.reverseSpeed*dt,dd=-Math.cos(s.heading)*s.reverseSpeed*dt,nx=s.x+dx,nd=s.d+dd;
   if(surfaceAt(nx,nd)!=='EAU'&&Math.abs(nx)<WORLD.maxX&&Math.abs(nd)<WORLD.maxD&&!obstacles.some(o=>Math.hypot(o.x-nx+Math.sin(s.heading)*.35,o.d-nd+Math.cos(s.heading)*.35)<o.r+.20)){s.x=nx;s.d=nd;s.spin=wrap(s.spin+s.reverseSpeed*dt/c.rR);s.frontSpin=wrap(s.frontSpin+s.reverseSpeed*dt/c.rF)}
   else s.reverseSpeed=0;
   s.cadence=0;s.rpm=c.mtb?0:c.trans.idle;s.gear=c.mtb?1:0;s.groundY=null;s.stoppieAngle=0;s.wheelAngle=0;return;
  }
  s.reverseSpeed=0;
 }
 if(s.surface==='EAU'&&(!s.airborne||s.airY<.25)){triggerFall((c.mtb?'Le vélo':'La moto')+' a atteint l’eau. Reprends sur la route la plus proche.');return}
 const wb=c.wheelbase||1.52,ax=wb/2,road=s.surface==='ASPHALTE',terrainGrip=road?.99:s.surface==='TERRE'?.73:s.surface==='SABLE'?.48:.53,tyre=road?(c.ducati?1.12:c.supermoto?1.15:c.kind===4?1.08:c.kind===1?.97:c.kind===3?.86:c.sport?1.12:c.tracer?1.08:1):(c.ducati?.77:c.supermoto?.79:c.kind===4?.76:c.kind===1?1.14:c.kind===3?1.22:c.sport?.75:c.tracer?.80:1);
 const mu=terrainGrip*c.grip*tyre*(c.roadbike&&!road?.65:1)*TraceV10.grip(v10.tune,road,v10.wet,v10.run.kind==='endurance'?v10.run.wear:0),grip=mu*g,roll=driveResistance(c,s.speed,s.surface),dx=Math.sin(s.heading),dd=Math.cos(s.heading),f0=contactHeight(s.x+dx*ax,s.d+dd*ax),r0=contactHeight(s.x-dx*ax,s.d-dd*ax),grade=clamp((f0-r0)/wb,-.30,.30);
 const wasAir=s.airborne;
 let engineDrive=drivetrainStep(s,c,gas,brake,relaunch,dt,{grade,steerInput});if(engineDrive>0)engineDrive*=TraceV10.power(v10.tune,v10.run.kind==='endurance'?v10.run.fuel:1,v10.draft,c.mtb);
 s.steer=lerp(s.steer,steerInput,1-Math.exp(-dt*(s.speed<3.5?10:5.6)));
 let wheelieFactor=(1-.82*smooth(.06,.68,s.wheelAngle))*(1-.63*smooth(.04,.48,s.stoppieAngle||0)),angle=c.ducati?.85:c.supermoto?.89:c.mtb?.91:c.sport?.70:c.tracer?.78:.86;
 let lowYaw=Math.tan(angle*s.steer)*s.speed/wb,highYaw=s.steer*c.steer*(s.speed/(s.speed+1.10))*(.91-.33*smooth(7,28,s.speed)),desiredYaw=lerp(lowYaw,highYaw,smooth(1.8,6.2,s.speed))*wheelieFactor,rawLat=s.speed*desiredYaw;
 // Reserve lateral traction when steering: throttle/brake no longer consume nearly all available grip.
 const reserve=Math.min(Math.abs(rawLat),grip*(brake?.83:.91)),rearLoad=clamp(.52+s.accel*.64/(g*wb),.20,.95),longGrip=Math.min(grip*(brake?(c.supermoto?.96:.88):rearLoad*1.12),Math.sqrt(Math.max(.04,grip*grip-reserve*reserve)));
 let requested=brake?-Math.min(c.mtb?7.3:11.5,longGrip):clamp(engineDrive,-longGrip,longGrip);
 if(wasAir)requested=0;
 s.longForce=lerp(s.longForce,requested,1-Math.exp(-dt*12));
 let targetAccel=wasAir?-.045*s.speed/10:(s.longForce-roll-clamp(g*grade,-2.5,2.5)-s.slip*(road?.75:1.55));
 if(!gas&&!brake&&!wasAir&&s.speed<.09)targetAccel=0;
 s.accel=lerp(s.accel,targetAccel,1-Math.exp(-dt*9));s.speed=clamp(s.speed+s.accel*dt,0,c.top);if(s.speed<.045&&!gas)s.speed=0;
 let latCapacity=Math.sqrt(Math.max(.9,grip*grip-Math.min(Math.abs(s.longForce),grip*.96)**2)),latDemand=clamp(rawLat,-grip*1.12,grip*1.12),actualLat=clamp(latDemand,-latCapacity,latCapacity);
 let excess=Math.max(0,Math.abs(latDemand)/Math.max(latCapacity,1)-1),hardInput=smooth(.55,.98,Math.abs(s.steer))*smooth(10,25,s.speed)*smooth(.9,1.8,Math.abs(rawLat)/Math.max(latCapacity,1));
 const risk=hardInput*(brake?1:.30)*(road?.80:1);
 // A brief skid scrubs speed and recovers; a sustained severe skid can still cause a fall.
 const slipTarget=wasAir?0:clamp(excess*.62+.16*smooth(1.05,3,Math.abs(rawLat)/Math.max(latCapacity,1))+.56*risk,0,.93);
 s.slip=lerp(s.slip,slipTarget,1-Math.exp(-dt*5));s.slipTime=clamp(s.slipTime+dt*(s.slip>.55&&risk>.40?(.5+risk):-2.0),0,3);
 let yaw=wasAir?steerInput*.18:s.speed>.4?actualLat/s.speed:desiredYaw;
 let leanTarget=wasAir?-steerInput*.19:-clamp(Math.atan(actualLat/g),-.94,.94);if(s.speed<2.2&&!wasAir)leanTarget*=s.speed/2.2;if(s.wheelAngle>.12)leanTarget*=.75;
 s.leanVel+=(48*(leanTarget-s.lean)-11*s.leanVel)*dt;s.lean=clamp(s.lean+s.leanVel*dt,-1.03,1.03);
 s.heading=wrap(s.heading+yaw*dt);s.drift=lerp(s.drift,-Math.sign(steerInput||s.steer)*s.slip*.32,1-Math.exp(-dt*4));
 const velocityHeading=wasAir?s.airHeading:s.heading+s.drift;
 s.x+=Math.sin(velocityHeading)*s.speed*dt;s.d+=Math.cos(velocityHeading)*s.speed*dt;s.travel+=s.speed*dt;
 s.spin=wrap(s.spin-s.speed*dt/c.rR*(1-.82*smooth(.03,.35,s.stoppieAngle||0)));if(wasAir||s.wheelAngle<.07)s.frontSpin=wrap(s.frontSpin-s.speed*dt/c.rF);else s.frontSpin=wrap(s.frontSpin-s.speed*dt/c.rF*Math.exp(-s.wheelieTime*.6));
 if(!wasAir){
  // Identical manual lift torque: CABRER alone never accelerates, RELANCER never lifts.
  const canLift=lift&&s.stoppieAngle<.035&&s.speed>(c.mtb?1.6:2.7)&&s.speed<(c.mtb?14:25)&&s.surface!=='HERBE'&&s.surface!=='SABLE',oldAngle=s.wheelAngle,oldVel=s.wheelVel;
  if(canLift&&Math.abs(s.lean)<.40)s.wheelVel+=(1.68*c.lift*liftAmount-.36*s.wheelAngle-1.55*s.wheelVel)*dt;
  else s.wheelVel+=((brake?-3.2:-1.65-1.10*forwardAmount)-2.15*s.wheelAngle-1.9*s.wheelVel)*dt;
  s.wheelAngle+=s.wheelVel*dt;
  if(s.wheelAngle<=0){s.wheelAngle=0;if(oldAngle>0&&oldVel<-.25){s.frontVel+=Math.min(.95,Math.abs(oldVel)*.55);if(Math.abs(s.lean)>.89&&s.speed>12){triggerFall('Réception très déséquilibrée du wheeling.');return}}s.wheelVel=0}
  if(s.wheelAngle>.10){s.wheelieTime+=dt;s.bestWheelie=Math.max(s.bestWheelie,s.wheelieTime)}else if(s.wheelieTime>0){if(s.wheelieTime>.55)notify('Wheeling : '+s.wheelieTime.toFixed(1)+' s');s.wheelieTime=0}
  if(s.wheelAngle>1.14){triggerFall('Wheeling trop haut : perte de l’équilibre.',s.lean<0?-1:1);return}
  s.wheelRisk=clamp(s.wheelRisk+dt*(s.wheelAngle>.26&&Math.abs(s.lean)>.62&&s.speed>5?1:-2.5),0,2);
  if(s.wheelRisk>.32){triggerFall('Perte d’équilibre sur la roue arrière.');return}
  // Front wheel lift is strictly manual weight transfer plus braking.
  const nose=brake&&forwardAmount>.20&&s.speed>1.3&&s.wheelAngle<.055&&Math.abs(s.lean)<.40&&(road||(c.mtb&&!c.roadbike&&s.surface==='TERRE'));
  const load=smooth(2.0,c.mtb?5.0:6.5,-s.accel);
  if(nose)s.stoppieVel+=(3.6*forwardAmount*load-.72*s.stoppieAngle-2.0*s.stoppieVel)*dt;
  else s.stoppieVel+=(-2.8-2.1*s.stoppieAngle-2.2*s.stoppieVel)*dt;
  s.stoppieAngle=Math.max(0,s.stoppieAngle+s.stoppieVel*dt);if(s.stoppieAngle===0)s.stoppieVel=0;
  if(s.stoppieAngle>.78||(s.stoppieAngle>.24&&Math.abs(s.lean)>.70)){triggerFall('Équilibre perdu sur la roue avant.');return}

 }
 let nx=Math.sin(s.heading),nd=Math.cos(s.heading),fH=contactHeight(s.x+nx*ax,s.d+nd*ax),rH=contactHeight(s.x-nx*ax,s.d-nd*ax),trail=nearestRoute(s.x,s.d);
 if(!wasAir){
  let rough=(road?.003:s.surface==='TERRE'?.029:s.surface==='SABLE'?.040:.046)*smooth(0,9,s.speed);
  if(trail&&trail.e.type==='enduro'&&trail.dist<trail.e.width)rough+=.012*trail.e.route.difficulty*smooth(0,5,s.speed)+Math.min(.045,Math.abs(fH+rH-2*contactHeight(s.x,s.d))*.17)*smooth(0,5,s.speed);
  suspensionStep(dt,s.accel,rough,fH,rH);
 }
 flightStep(dt,fH,rH,liftAmount,brake,trail);if(game!=='playing')return;
 if(!s.airborne&&s.landingAssist<=0&&s.slip>.64&&s.slipTime>1.35&&s.speed>11){triggerFall(brake?'Freinage extrême prolongé en virage.':'Perte d’adhérence prolongée.');return}
 // Low-speed obstacle contact deflects/stops the vehicle instead of instantly throwing it down.
 if(s.surface!=='ASPHALTE')for(let o of obstacles){
  const reach=o.r+(c.mtb?.20:.27),px=s.x+nx*.40,pd=s.d+nd*.40;
  if(Math.abs(o.d-pd)>reach||Math.abs(o.x-px)>reach||Math.hypot(px-o.x,pd-o.d)>=reach)continue;
  if(s.airborne&&o.rock&&s.airGap>(o.height||.6)+.15)continue;
  let ux=px-o.x,ud=pd-o.d,norm=Math.hypot(ux,ud);if(norm<.0001){ux=-nx;ud=-nd;norm=0}else{ux/=norm;ud/=norm}
  const impact=s.speed*Math.max(.25,-(nx*ux+nd*ud));
  if(impact>(c.mtb?6.8:8.5)){triggerFall('Collision importante avec un obstacle.');return}
  const move=reach-norm+.09;s.x+=ux*move;s.d+=ud*move;s.speed*=.24;s.accel=0;s.longForce=0;s.groundY=null;
  // Point away slightly so the player can get out of the obstacle.
  if(impact>1.2){let side=Math.sign(nx*ud-nd*ux)||1;s.heading=wrap(s.heading-side*.38)}
  break;
 }
 trackRide(dt);
 if(gas||s.speed>1)clockStarted=true;if(clockStarted)elapsed+=dt;exploreProgress();progress=mode==='enduro'?enduroIndex/enduroCourses[enduroId].checkpoints.length:mode==='race'?raceIndex/racePoints.length:discovered.size/POIS.length;
 if(Math.abs(s.x)>WORLD.maxX||Math.abs(s.d)>WORLD.maxD){resetBike(false);notify(config.mtb?'Vélo replacé sur l’île':'Moto replacée sur l’île')}
 if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0)$('notice').classList.remove('show')}
}
function updateHUD(){let s=state;$('speed').textContent=Math.round((s.reverseSpeed||s.speed)*3.6);$('reverseControl').hidden=s.speed>.35||s.airborne||s.wheelAngle>.07||s.stoppieAngle>.07;$('gear').textContent=s.reverseSpeed>.04?'R':config.mtb?'V'+(s.gear||1):s.gear?s.gear+'ᵉ':'N';$('gear').setAttribute('aria-label',config.mtb?'Vitesse '+(s.gear||1):s.gear?'Rapport '+s.gear:'Point mort');$('rpmLabel').textContent=config.mtb?Math.round(s.cadence||0)+' rpm':String(Math.round(s.rpm/50)*50);$('rpmLabel').setAttribute('aria-label',config.mtb?'Cadence '+Math.round(s.cadence||0)+' tours par minute':'Régime '+Math.round(s.rpm/50)*50+' tours par minute');$('surface').textContent=s.surface;let po=nearestPOI(s.x,s.d),near=nearestRoute(s.x,s.d);$('place').textContent=near&&(near.e.type==='enduro'||near.e.route.id)&&near.dist<near.e.width+4?near.e.route.name:po&&po.dist<145?po.p.name:near&&near.dist<near.e.width+4?near.e.route.name:'Hors piste';$('distance').textContent=mode==='enduro'?enduroIndex+'/'+enduroCourses[enduroId].checkpoints.length+' passages':mode==='race'?raceIndex+'/'+racePoints.length+' passages':formatDist(s.travel);let goal=activeGoal();$('waypointRow').hidden=!goal;if(goal){let angle=wrap(Math.atan2(goal.x-s.x,goal.d-s.d)-s.heading);$('waypointArrow').style.transform='rotate('+angle+'rad)';$('waypointText').textContent=goal.name+' · '+formatDist(Math.hypot(goal.x-s.x,goal.d-s.d))}$('nearGarage').hidden=!(game==='playing'&&mode==='free'&&Math.hypot(s.x-POIS[0].x,s.d-POIS[0].d)<85&&s.speed<1.5);$('discoverMini').textContent=discovered.size+'/'+POIS.length;$('time').textContent=fmt(elapsed);$('progress').style.width=(progress*100)+'%';document.querySelectorAll('#rpm b').forEach((b,i)=>b.classList.toggle('on',i<(config.mtb?(s.cadence||0)/13:s.rpm/config.trans.redline*10)));$('frontBar').style.width=clamp(30+100*s.frontComp/(config.travelF/1000),0,100)+'%';$('rearBar').style.width=clamp(30+100*s.rearComp/(config.travelR/1000),0,100)+'%';let warn=s.slip>.36||s.wheelAngle>.76||s.stoppieAngle>.57||game==='crash'||game==='fallen';$('rideState').textContent=game==='crash'||game==='fallen'?'CHUTE':s.reverseSpeed>.04?'RECUL':s.stoppieAngle>.04?'STOPPIE '+Math.round(s.stoppieAngle*180/PI)+'°':s.airborne?'EN L’AIR · '+s.airGap.toFixed(1)+' m':s.landingAssist>.22?'RÉCEPTION':s.wheelAngle>.76?'REPOSE LA ROUE · '+Math.round(s.wheelAngle*180/PI)+'°':s.wheelAngle>.10?'WHEELING '+Math.round(s.wheelAngle*180/PI)+'°':s.slip>.36?'GLISSADE · RALENTIS':'ADHÉRENCE STABLE';$('rideState').classList.toggle('warn',warn);$('rideState').classList.toggle('stable',game==='playing'&&!s.airborne&&s.landingAssist<=.22&&s.wheelAngle<=.10&&s.slip<=.36);}
function selectBike(i){saveRideStats();stopEnginePreview();bikeIndex=i;config=BIKES[i];bike=getBike(i);setEquipmentLabels();if(config.imported)initHonda(i);$('engineType').textContent=ENGINE_PROFILES[i].name;$('gearSpec').textContent=config.maxGear+' rapports';$('topSpec').textContent=Math.round(config.top*3.6)+' km/h';if(audio){audio.master.gain.setTargetAtTime(0,audio.ctx.currentTime,.028);}$('menuTitle').innerHTML=config.name+' <em>'+config.num+'</em>';$('bikeDesc').textContent=config.desc;$('assetCredit').hidden=!config.imported;const credits={1:['espero7757','https://sketchfab.com/3d-models/ktm-790-adv-r-rally-2020-0ec0d02e4ae949ba8840207aca8e5c3c','CC BY'],2:['AXL Visual & Design','https://sketchfab.com/3d-models/motorbike-bmw-r-1200-gs-2d11344214434d5aa79452d1a15e90c4','CC BY'],3:['alban','https://sketchfab.com/models/5611ae9df1ef471da647a0d8b1e9c235/embed','Licence à vérifier'],7:['VTX','https://sketchfab.com/3d-models/honda-cbr650r-b9ec190f902d4180aa527659af3f5089','CC BY-NC-SA · adapté'],8:['Res1n','https://sketchfab.com/3d-models/enduro-bicycle-dh-79dfd2109aee44c8a0ec27dfb1d41c04','CC BY 4.0 · adapté'],4:['Jacobdesigns','https://sketchfab.com/3d-models/free-honda-crf-450-c80f0e732e844580af412958c9d67315','CC BY 4.0']};if(i===11){$('assetCredit').textContent='Modèle 3D fourni · texture d’origine · licence à vérifier avant diffusion.';}else if(i===8||i===7){let [author,url,license]=credits[i];$('assetCredit').innerHTML='<a href="'+url+'" target="_blank" rel="noopener" style="color:inherit">'+author+'</a> · '+license;}else if(i===6){$('assetCredit').innerHTML='<a href="https://sketchfab.com/3d-models/santa-cruz-v10-downhill-mountain-bicycle-65e16e9785de4a019e35f599e47c9ee6" target="_blank" rel="noopener" style="color:inherit">Arsen Ismailov</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener" style="color:inherit">CC BY 4.0</a> · adapté (géométrie, textures et animation)';}else if(config.supermoto){$('assetCredit').innerHTML='<a href="https://sketchfab.com/3d-models/free-honda-crf-450-c80f0e732e844580af412958c9d67315" target="_blank" rel="noopener" style="color:inherit">Jacobdesigns</a> · CC BY 4.0 · préparation supermotard adaptée (roues, freinage, géométrie).';}else if(config.tracer){$('assetCredit').textContent='Concept original non officiel · modèle 3D fourni, version mobile articulée.';}else if(config.mtb){$('assetCredit').textContent='Modèle OBJ fourni · matériaux adaptés pour TRACE';}else if(config.imported){let [author,url,license]=credits[i];$('assetCredit').innerHTML='<a style="color:inherit" href="'+url+'" target="_blank" rel="noopener">'+author+'</a> · '+license;}$('cc').textContent=i===6?'29 / 27,5″':config.mtb?'27,5″':config.cc+' cm³';$('ccLabel').textContent=config.mtb?'Roues approx.':'Cylindrée';$('powerLabel').textContent=config.mtb?'Effort approx.':'Puissance';$('gasControl').innerHTML=config.mtb?'<span>↻</span>PÉDALER':'<span>+</span>GAZ';$('gasControl').setAttribute('aria-label',config.mtb?'Pédaler':'Accélérer');$('relaunchControl').hidden=!config.mtb;inputs.relaunch=keys.relaunch=false;drivePointers.get($('relaunchControl'))?.clear();$('relaunchControl').classList.remove('pressed');setPreviewButton();$('mass').textContent=config.mass+' kg';$('travelSpec').textContent=config.travelF+' mm';$('powerSpec').textContent=config.mtb?Math.round(config.power*1000)+' W':String(config.power).replace('.',',')+' kW';$('homeBike').textContent=config.label;$('homeBikeType').textContent=(config.supermoto||config.ducati)?'Moto · Supermotard':groupLabels[bikeGroups[i]];$('statPower').style.width=clamp(config.power/107*100,12,100)+'%';$('statAgility').style.width=clamp(config.steer/1.2*100,12,100)+'%';$('statOffroad').style.width=clamp(config.travelF/305*100,12,100)+'%';$('statStability').style.width=clamp(config.mass/260*100,12,100)+'%';$('bikeName').textContent=config.label.toUpperCase();for(let j=0;j<BIKES.length;j++)$('bike'+j).setAttribute('aria-pressed',j===i?'true':'false');eye=null;look=null;v10TuneUI();}for(let i=0;i<BIKES.length;i++)$('bike'+i).onclick=()=>selectBike(i);$('customMirrors').onclick=()=>toggleEquipment('mirrors');$('customLuggage').onclick=()=>toggleEquipment('luggage');$('customFinish').onclick=()=>toggleEquipment('finish');$('garageOpen').onclick=()=>garageOpen('menu');document.querySelectorAll('[data-garage-filter]').forEach(b=>b.onclick=()=>showGarageFilter(b.dataset.garageFilter));$('settingsOpen').onclick=()=>showGame('settings');$('settingsBack').onclick=()=>showGame('menu');$('hudMode').onclick=()=>setHudMode(hudMode==='simple'?'full':'simple');$('joySize').onclick=()=>setJoySize(joySize==='large'?'standard':'large');$('nearGarage').onclick=()=>garageOpen('playing');$('garageConfirm').onclick=()=>garageExit(true);$('garageBack').onclick=()=>garageExit(false);$('orbit').onclick=()=>{orbitAngle+=PI/4;eye=null;look=null};$('listenEngine').onclick=startEnginePreview;$('focusSound').onclick=startEnginePreview;$('inspect').onclick=()=>setInspection(true);$('focusClose').onclick=()=>setInspection(false);$('focusOrbit').onclick=$('orbit').onclick;$('garageMenu').addEventListener('pointerdown',e=>{if(!inspection||game!=='garage'||e.target.closest('button'))return;dragOrbit={id:e.pointerId,x:e.clientX,angle:orbitAngle};$('garageMenu').setPointerCapture(e.pointerId)});$('garageMenu').addEventListener('pointermove',e=>{if(!dragOrbit||dragOrbit.id!==e.pointerId)return;orbitAngle=dragOrbit.angle+(e.clientX-dragOrbit.x)*.012;eye=null;look=null});for(let type of ['pointerup','pointercancel','lostpointercapture'])$('garageMenu').addEventListener(type,()=>{dragOrbit=null});$('mapButton').onclick=()=>{if(game==='playing')openMap('playing')};$('pauseMap').onclick=()=>openMap('pause');$('mapClose').onclick=()=>showGame(mapReturn);$('clearWaypoint').onclick=()=>setWaypoint(null);$('worldMap').addEventListener('pointerdown',e=>{if(game!=='map'||!mapTransform||timedMode())return;let el=$('worldMap'),r=el.getBoundingClientRect(),t=mapTransform,xx=(e.clientX-r.left)*t.w/r.width,yy=(e.clientY-r.top)*t.hh/r.height,x=t.cx+(xx-t.offsetX)/t.zoom,d=t.cd-(yy-t.offsetY)/t.zoom,p=nearestPOI(x,d);if(p&&p.dist*t.zoom<18)setWaypoint(p.i);else if(rawH(x,d)>.15)setWaypoint({x,d,name:'Repère libre'});});$('recover').onclick=()=>{resetBike(false);if(timedMode()&&clockStarted)elapsed+=6;showGame('playing');notify((config.mtb?'Vélo relevé':'Moto relevée')+(timedMode()?' · +6 s':''))};$('fallHome').onclick=()=>showGame('menu');$('rpm').innerHTML='<b></b>'.repeat(10);$('start').onclick=()=>begin('free');$('race').onclick=()=>begin('race');$('enduroOpen').onclick=showEnduroMenu;$('enduroBack').onclick=()=>showGame('menu');$('resume').onclick=()=>showGame('playing');$('pause').onclick=()=>{if(game==='playing')showGame('pause')};$('restart').onclick=()=>v10Replay();$('home').onclick=()=>showGame('menu');$('finishHome').onclick=()=>showGame('menu');$('again').onclick=()=>v10Replay();$('reset').onclick=()=>{if(game!=='playing'&&game!=='pause')return;if(game==='pause')showGame('playing');resetBike(false);if(timedMode()&&clockStarted)elapsed+=5;notify((config.mtb?'Vélo replacé':'Moto replacée')+(timedMode()?' · +5 s':''))};function toggleCamera(){cameraMode=1-cameraMode;eye=null;look=null;$('camera').textContent=cameraMode?'Vue • 1re':'Vue • 3e'}$('camera').onclick=toggleCamera;$('audioHome').onclick=startEnginePreview;$('sound').onclick=()=>{if(!soundOn||!audio||audio.ctx.state!=='running'){soundOn=true;activateSound(true)}else{soundOn=false;setAudioSession(false)}audioStateLabel();audioTick()};$('quality').onclick=()=>setQuality((quality+1)%3);
const mapping={ArrowLeft:'left',KeyQ:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyZ:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'brake',KeyE:'relaunch',KeyF:'forward',KeyB:'reverse',ShiftLeft:'wheelie',ShiftRight:'wheelie',KeyX:'wheelie'};window.addEventListener('keydown',e=>{if(mapping[e.code]&&game==='playing'&&(mapping[e.code]!=='relaunch'||config.mtb)){e.preventDefault();keys[mapping[e.code]]=true}if(e.repeat)return;if(e.code==='Escape'){if(game==='playing')showGame('pause');else if(game==='pause')showGame('playing');else if(game==='settings')showGame('menu');else if(game==='map')showGame(mapReturn);else if(game==='records')showGame(recordsReturn);else if(game==='enduroMenu')showGame('menu');else if(game==='garage'){if(inspection)setInspection(false);else garageExit(false)}}if(e.code==='KeyM'){if(game==='playing')openMap('playing');else if(game==='map')showGame(mapReturn)}if(e.code==='KeyC'&&game==='playing')toggleCamera();if(e.code==='KeyR'&&game==='playing')$('reset').click()});window.addEventListener('keyup',e=>{if(mapping[e.code])keys[mapping[e.code]]=false});const directionPad=$('directionPad');
directionPad.addEventListener('pointerdown',e=>{let target=e.target.closest('[data-key]');if(!target||!['wheelie','left','right'].includes(target.dataset.key))return;e.preventDefault();directionStart(target.dataset.key,e)});
directionPad.addEventListener('pointermove',e=>{let t=directionTouches.get(e.pointerId);if(!t)return;e.preventDefault();updateDirectionTouch(t,e.clientX,e.clientY);readDirectionTouches()});
function finishDirection(e){if(directionTouches.delete(e.pointerId))readDirectionTouches()}
for(let type of ['pointerup','pointercancel','lostpointercapture'])directionPad.addEventListener(type,finishDirection);
document.querySelectorAll('.drive-btn').forEach(b=>{
 const key=b.dataset.key;if(['wheelie','left','right'].includes(key))return;
 const pointers=new Set();drivePointers.set(b,pointers);
 function off(e){if(!pointers.delete(e.pointerId))return;inputs[key]=pointers.size>0;b.classList.toggle('pressed',pointers.size>0)}
 b.addEventListener('pointerdown',e=>{if(game!=='playing'||pointers.has(e.pointerId)||(key==='relaunch'&&!config.mtb))return;e.preventDefault();pointers.add(e.pointerId);b.setPointerCapture(e.pointerId);inputs[key]=true;b.classList.add('pressed');activateSound()});
 for(let type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,off);
});
function retryMobileAudio(e){if(!soundOn||document.hidden||e.isTrusted===false)return;if((game==='playing'||previewAudioUntil>=0)&&(!audio||audio.ctx.state!=='running'))activateSound();}
for(let type of ['touchend','pointerup','click','keydown'])window.addEventListener(type,retryMobileAudio,{capture:true,passive:true});
window.addEventListener('blur',()=>{saveRideStats();release()});window.addEventListener('pagehide',saveRideStats);document.addEventListener('visibilitychange',()=>{if(document.hidden){saveRideStats();stopEnginePreview();setAudioSession(false);if(game==='playing')showGame('pause');audioTick()}});window.oncontextmenu=e=>e.preventDefault();
function resize(){let ratio=quality===1?.7:quality===2?Math.min(devicePixelRatio||1,1.75):Math.min(devicePixelRatio||1,1.25),w=Math.max(1,Math.floor(innerWidth*ratio)),hh=Math.max(1,Math.floor(innerHeight*ratio));canvas.width=w;canvas.height=hh;gl.viewport(0,0,w,hh)}window.addEventListener('resize',()=>{resize();eye=null;look=null;if(game==='map')drawMap(false);if(game==='playing')drawMap(true)});canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();release();$('error').hidden=false;$('error').textContent='Le moteur graphique a été interrompu. Recharge la page pour reprendre.';game='pause'});resize();
function pointTransform(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]}
function pivot(matrix,x,y,z){return matmul(matmul(trans(x,y,z),matrix),trans(-x,-y,-z))}
function scale(x,y,z){return [x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]}
function shockBetween(top,bottom,moved){
 const a=sub(bottom,top),b=sub(moved,top),a0=Math.atan2(a[2],a[1]),a1=Math.atan2(b[2],b[1]);
 const k=clamp(Math.hypot(...b)/Math.max(.001,Math.hypot(...a)),.60,1.30);
 return pivot(matmul(matmul(rotX(a1),scale(1,k,1)),rotX(-a0)),...top);
}
function drawTransparent(mesh,m){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw(mesh,m);gl.depthMask(true);gl.disable(gl.BLEND)}
function render(dt,t){let preview=game==='menu'||game==='settings'||game==='garage'||game==='enduroMenu'||(game==='records'&&recordsReturn==='menu'),s=preview?{...state,x:0,d:0,heading:0,speed:0,lean:0,pitch:0,wheelAngle:0,riderWeight:0,stoppieAngle:0,reverseSpeed:0,frontComp:0,rearComp:0,steer:0,frontSpin:0,spin:0}:state,heading=s.heading,ax=(config.wheelbase||1.52)/2,ground=preview?0:contactHeight(s.x,s.d),fw=[Math.sin(heading),0,-Math.cos(heading)],rt=[Math.cos(heading),0,Math.sin(heading)],frontG=preview?0:contactHeight(s.x+fw[0]*ax,s.d-fw[2]*ax),rearG=preview?0:contactHeight(s.x-fw[0]*ax,s.d+fw[2]*ax),fallen=game==='crash'||game==='fallen',pitch=preview?0:s.pitch+(s.airborne?0:s.wheelAngle-(s.stoppieAngle||0)),roll=s.lean;
 let HM=config.roadbike?bike.meta:config.imported?MODEL_DATA[bikeIndex].meta:HONDA_DATA.meta,py=config.imported?HM.pivot[1]:PIVOT_Y,pz=config.imported?HM.pivot[2]:PIVOT_Z,rearSwing=config.roadbike?identity():pivot(rotX(-Math.atan2(s.rearComp+(config.supermoto?config.smRearSag:0),ax-pz)),0,py,pz),lowerTravel=trans(0,s.frontComp,s.frontComp*(config.imported?.50:.30)),rLocal=pointTransform(rearSwing,(config.mtb||config.sport||config.tracer||config.supermoto||config.ducati)?HM.rearAxle:[0,config.rR,RAX]);let rotation=matmul(matmul(rotY(-heading),rotX(pitch)),rotZ(roll)),rearRot=pointTransform(rotation,rLocal),contactRadius=config.rR*Math.abs(Math.cos(roll))+(config.tyreR*.5)*Math.abs(Math.sin(roll)),rootY=(!preview&&s.airborne?s.airY-Math.sin(pitch)*ax:rearG)+contactRadius-rearRot[1];if(!preview&&!s.airborne&&s.stoppieAngle>.001){
 let frontLoc=(config.mtb||config.sport||config.tracer||config.ducati||config.supermoto)?HM.frontAxle:[0,config.rF,FAX];
 let travel=config.roadbike?[0,0,0]:config.ducati||config.tracer?mul(HM.steerAxis,s.frontComp):[0,s.frontComp+(config.supermoto?config.smFrontSag:0),(s.frontComp+(config.supermoto?config.smFrontSag:0))*.50];
 let frontRot=pointTransform(rotation,add(frontLoc,travel)),frontGround=contactHeight(s.x+frontRot[0],s.d-frontRot[2]),radius=config.rF*Math.abs(Math.cos(roll))+(config.tyreF*.5)*Math.abs(Math.sin(roll));
 rootY=frontGround+radius-frontRot[1];
 }if(fallen)rootY=lerp(rootY,ground+.22,smooth(.12,1.05,s.crashT));let origin=[s.x,rootY,-s.d],model=matmul(trans(...origin),rotation),targetEye,targetLook,portrait=innerHeight>innerWidth;
 if(preview){let base=game==='garage'?(inspection?[portrait?3.60:2.58,portrait?1.63:1.27,portrait?-1.74:-1.28]:[portrait?3.77:3.18,portrait?1.71:1.52,portrait?-1.90:-1.55]):[portrait?(config.imported?-3.45:-3.2):-3.75,portrait?1.95:1.55,config.imported?(portrait?-2.20:-2.0):(portrait?1.35:1.55)];if(config.mtb)base=mul(base,.92);targetEye=add(origin,pointTransform(rotY(game==='garage'?orbitAngle:0),base));let right=unit(cross(sub(origin,targetEye),[0,1,0]));targetLook=inspection&&game==='garage'?add(origin,[0,config.mtb?.52:portrait?.61:.75,0]):add(origin,add([0,portrait?-.38:.72,0],mul(right,portrait?0:(game==='garage'?-.94:(config.imported?-1.12:-1.64)))));
 }else if(game==='photo'){let a=heading+v10.photo.angle;targetEye=add(origin,[Math.sin(a)*v10.photo.distance,v10.photo.height,Math.cos(a)*v10.photo.distance]);targetLook=add(origin,[0,.8,0]);}
 else if(cameraMode&&!fallen){let j=Math.sin(t*.032)*Math.min(.018,s.speed*.0007)*(config.mtb?.65:1);targetEye=pointTransform(model,config.mtb?[j,config.seat+.54+j,-.08]:[j,config.seat+.62+j,.235]);targetLook=add(targetEye,add(mul(fw,25),[s.steer*.40,Math.sin(pitch)*13-3.5,0]));}
 else {let dist=config.mtb?(portrait?3.7:3.55):config.imported?(portrait?4.3:4.15):(portrait?4.7:5.0),camHeight=config.imported?(portrait?2.25:1.95):(portrait?2.45:2.30);targetEye=add(origin,add(add(mul(fw,-dist),[0,camHeight+.35*s.wheelAngle,0]),mul(rt,fallen?1.75:(config.imported?1.80:1.10)+1.25*smooth(.10,.62,s.wheelAngle))));targetLook=add(origin,add(mul(fw,fallen?1.25:config.imported?(portrait?3.25:3.25):portrait?4.15:4.7),[0,fallen?.6:portrait?1.32:1.10,0]));}
 let camSmooth=preview||game==='photo'?1:1-Math.exp(-dt*(cameraMode?8:4));if(!eye){eye=targetEye;look=targetLook}else{eye=lerpVec(eye,targetEye,camSmooth);look=lerpVec(look,targetLook,camSmooth)}if(!preview&&(!cameraMode||game==='photo')){let min=contactHeight(eye[0],-eye[2])+1.28;eye[1]=Math.max(eye[1],min)}
 let aspect=canvas.width/canvas.height,fov=inspection&&preview?(portrait?67:45):(portrait?67:(preview&&config.imported?53:58)),vp=matmul(persp(fov*PI/180,aspect,.075,1850),view(eye,look));gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(skyProgram);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);gl.enableVertexAttribArray(sa);gl.vertexAttribPointer(sa,2,gl.FLOAT,false,0,0);const env=v10Weather(dt,preview);v103DrawSky(env,eye,look,fov,aspect);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.uniformMatrix4fv(loc.vp,false,vp);gl.uniform3fv(loc.eye,eye);gl.uniform3fv(loc.fog,v10.fog);gl.uniform2f(loc.weather,env.day,env.wet);gl.uniform3fv(loc.sun,unit([env.sun[0],Math.max(.14,env.sun[1]),env.sun[2]]));gl.uniform4fv(loc.paint,[0,0,0,0]);gl.uniform3fv(loc.headOrigin,add(origin,[0,.86,0]));gl.uniform3fv(loc.headDir,unit([fw[0],-.12,fw[2]]));gl.uniform1f(loc.head,!preview&&v10.light?1:0);gl.uniform1f(loc.time,t*.001);gl.uniform1f(loc.studio,preview?1:0);bindTerrain();if(preview)draw(garageScene);else {drawWorld(s.x,s.d);v10DrawTraffic(s,vp);if(v10.ghost&&TraceV10.settings.ghost){const ghost=TraceV10.ghostAt(v10.ghost,elapsed);if(ghost&&Math.hypot(s.x-ghost.x,s.d-ghost.d)<220)draw(v10Models()[config.mtb?'ghostCycle':'ghost'],matmul(trans(ghost.x,contactHeight(ghost.x,ghost.d),-ghost.d),rotY(-ghost.heading)))}if(mode==='enduro'){let g=activeGoal();if(g&&Math.hypot(s.x-g.x,s.d-g.d)<220){for(let side of [-1,1]){let w=g.e.width+.22,x=g.x+Math.cos(g.heading)*side*w,dd=g.d-Math.sin(g.heading)*side*w;draw(enduroTargetMesh,trans(x,contactHeight(x,dd),-dd))}}}}
 gl.uniform4fv(loc.paint,v10.tune.paint?[...hex(TraceV10.palettes[v10.tune.paint]),1]:[0,0,0,0]);drawTransparent(bikeShadow,matmul(matmul(trans(s.x,ground+.016,-s.d),rotY(-heading)),config.mtb?scale(.75,1,.76):identity()));

 let steerVis=s.steer*lerp(config.mtb?.57:config.sport?.49:.56,.15,smooth(2,8,s.speed))*(1-.55*smooth(.05,.70,s.wheelAngle));
 if(config.roadbike){
 const steering=pivot(matmul(matmul(rotX(.29),rotY(-steerVis*1.25)),rotX(-.29)),...HM.steer),frontModel=matmul(model,steering),phase=preview?0:s.pedalAngle,crankPose=pivot(rotX(phase),...HM.crank),crankModel=matmul(model,crankPose);
 draw(bike.body,model);draw(bike.front,frontModel);draw(bike.fw,matmul(matmul(frontModel,trans(...HM.frontAxle)),rotX(s.frontSpin)));draw(bike.rw,matmul(matmul(model,trans(...HM.rearAxle)),rotX(s.spin)));
 draw(bike.crank,crankModel);draw(bike.pedalL,matmul(crankModel,pivot(rotX(-phase),...HM.pedalL)));draw(bike.pedalR,matmul(crankModel,pivot(rotX(-phase),...HM.pedalR)));
 if(!preview&&(!cameraMode||game==='photo')&&!fallen)renderCyclist(model,steering,crankPose,HM,bike,s.riderWeight,true);
 }
 else if(config.mtb){
  const steerAngle=steerVis*1.25,angle=config.dh?.52:.39,steerRot=matmul(matmul(rotX(angle),rotY(-steerAngle)),rotX(-angle)),steering=pivot(steerRot,...HM.steer),frontModel=matmul(model,steering),lowerModel=matmul(frontModel,trans(0,s.frontComp,s.frontComp*(config.dh?.57:.43))),swingModel=matmul(model,rearSwing);
  const pedalPhase=preview?0:(s.pedalAngle||0),crankPose=pivot(rotX(pedalPhase),...HM.crank),crankModel=matmul(model,crankPose);
  const shockScale=clamp(1-s.rearComp/.27,.65,1.19),shockPose=config.dh?shockBetween(HM.shockTop,HM.shockBottom,pointTransform(rearSwing,HM.shockBottom)):pivot(scale(1,shockScale,1),...HM.shockTop);
  const cassettePose=matmul(swingModel,pivot(rotX(preview?0:(s.pedalAngle||0)*2.1),...HM.rearAxle));
  drawHonda(vp,eye,preview,{body:model,front:frontModel,lower:lowerModel,swing:swingModel,shock:matmul(model,shockPose),cassette:cassettePose,fw:matmul(lowerModel,pivot(rotX(s.frontSpin),...HM.frontAxle)),rw:matmul(swingModel,pivot(rotX(s.spin),...HM.rearAxle)),crank:crankModel,pedalL:matmul(crankModel,pivot(rotX(-pedalPhase),...HM.pedalL)),pedalR:matmul(crankModel,pivot(rotX(-pedalPhase),...HM.pedalR))});
  if(!preview&&(!cameraMode||game==='photo')&&!fallen)renderCyclist(model,steering,crankPose,HM,bike,s.riderWeight);
 }
 else if(config.hybrid){
  drawHonda(vp,eye,preview,{body:model});
  draw(bike.body,model);
  let angle=Math.atan2(.32,Math.max(.45,config.barY-.08-config.rF)),steerRot=matmul(matmul(rotX(angle),rotY(-steerVis)),rotX(-angle));
  let steering=pivot(steerRot,0,HM.steer[1],HM.steer[2]),frontModel=matmul(model,steering),lowerModel=matmul(frontModel,lowerTravel),swingModel=matmul(model,rearSwing);
  let shockScale=clamp(1-s.rearComp/.47,.73,1.18),shock=matmul(model,pivot(scale(1,shockScale,1),...HM.shockTop));
  draw(bike.front,frontModel);draw(bike.lower,lowerModel);draw(bike.swing,swingModel);draw(bike.shock,shock);
  draw(bike.fw,matmul(matmul(lowerModel,trans(0,config.rF,FAX)),rotX(s.frontSpin)));
  draw(bike.rw,matmul(matmul(swingModel,trans(0,config.rR,RAX)),rotX(s.spin)));
  const eq=equipment[bikeIndex];if(eq.mirrors)draw(bike.mirrors,frontModel);if(eq.luggage)draw(bike.luggage,model);
  if(preview)draw(bike.stand,model); // tucked away during riding
 }
 else if(config.ducati){
  const angle=HM.rake,steerRot=matmul(matmul(rotX(angle),rotY(-steerVis)),rotX(-angle)),steering=pivot(steerRot,...HM.steer),frontModel=matmul(model,steering);
  const axis=HM.steerAxis,travel=trans(axis[0]*s.frontComp,axis[1]*s.frontComp,axis[2]*s.frontComp),lowerModel=matmul(frontModel,travel),swingModel=matmul(model,rearSwing);
  drawHonda(vp,eye,preview,{body:model,front:frontModel,lower:lowerModel,swing:swingModel,fw:matmul(lowerModel,pivot(rotX(s.frontSpin),...HM.frontAxle)),rw:matmul(swingModel,pivot(rotX(s.spin),...HM.rearAxle))});
  
 }
 else if(config.tracer){
  const angle=HM.rake,steerRot=matmul(matmul(rotX(angle),rotY(-steerVis)),rotX(-angle)),steering=pivot(steerRot,...HM.steer),frontModel=matmul(model,steering);
  const axis=HM.steerAxis,travel=trans(axis[0]*s.frontComp,axis[1]*s.frontComp,axis[2]*s.frontComp),lowerModel=matmul(frontModel,travel),swingModel=matmul(model,rearSwing);
  drawHonda(vp,eye,preview,{body:model,front:frontModel,lower:lowerModel,swing:swingModel,fw:matmul(lowerModel,pivot(rotX(s.frontSpin),...HM.frontAxle)),rw:matmul(swingModel,pivot(rotX(s.spin),...HM.rearAxle))});
  
 }
 else if(config.supermoto){
  const angle=.47,steerRot=matmul(matmul(rotX(angle),rotY(-steerVis)),rotX(-angle)),steering=pivot(steerRot,...HM.steer),frontModel=matmul(model,steering);
  const comp=s.frontComp+config.smFrontSag,lowerModel=matmul(frontModel,trans(0,comp,comp*.50)),swingModel=matmul(model,rearSwing);
  const shockPose=shockBetween(HM.shockTop,HM.shockBottom,pointTransform(rearSwing,HM.shockBottom));
  const smFender=matmul(frontModel,pivot(scale(1,1,.75),0,0,-.31));
  drawHonda(vp,eye,preview,{body:model,front:frontModel,smFender,lower:lowerModel,swing:swingModel,shock:matmul(model,shockPose)});
  const frontAx=matmul(lowerModel,trans(...HM.frontAxle)),rearAx=matmul(swingModel,trans(...HM.rearAxle));
  draw(bike.fw,matmul(frontAx,rotX(s.frontSpin)));draw(bike.rw,matmul(rearAx,rotX(s.spin)));
  draw(bike.caliper,frontAx);draw(bike.chain,swingModel);
 }
 else if(config.sport){
  const angle=.43,steerRot=matmul(matmul(rotX(angle),rotY(-steerVis)),rotX(-angle)),steering=pivot(steerRot,...HM.steer),frontModel=matmul(model,steering),lowerModel=matmul(frontModel,trans(0,s.frontComp,s.frontComp*.43)),swingModel=matmul(model,rearSwing),shockPose=shockBetween(HM.shockTop,HM.shockBottom,pointTransform(rearSwing,HM.shockBottom));
  drawHonda(vp,eye,preview,{body:model,front:frontModel,lower:lowerModel,swing:swingModel,shock:matmul(model,shockPose),fw:matmul(lowerModel,pivot(rotX(s.frontSpin),...HM.frontAxle)),rw:matmul(swingModel,pivot(rotX(s.spin),...HM.rearAxle))});
 }
 else if(config.imported){
  let steerRot=matmul(matmul(rotX(.47),rotY(-steerVis)),rotX(-.47));
  let steering=pivot(steerRot,0,HM.steer[1],HM.steer[2]),frontModel=matmul(model,steering),lowerModel=matmul(frontModel,lowerTravel);
  let shockScale=clamp(1-s.rearComp/.47,.73,1.18),shock=matmul(model,pivot(scale(1,shockScale,1),...HM.shockTop));
  drawHonda(vp,eye,preview,{body:model,swing:matmul(model,rearSwing),shock,front:frontModel,lower:lowerModel,fw:matmul(matmul(lowerModel,trans(0,config.rF,FAX)),rotX(s.frontSpin)),rw:matmul(matmul(matmul(model,rearSwing),trans(0,config.rR,RAX)),rotX(s.spin))});
 }else{
 draw(bike.body,model);draw(bike.swing,matmul(model,rearSwing));let shockScale=clamp(1-s.rearComp/.47,.73,1.18);draw(bike.shock,matmul(model,pivot(scale(1,shockScale,1),0,config.seat-.075,.14)));
 let steering=pivot(rotY(-steerVis),0,config.barY-.08,-.43),frontModel=matmul(model,steering),lowerModel=matmul(frontModel,lowerTravel);draw(bike.front,frontModel);draw(bike.lower,lowerModel);draw(bike.fw,matmul(matmul(lowerModel,trans(0,config.rF,FAX)),rotX(s.frontSpin)));draw(bike.rw,matmul(matmul(matmul(model,rearSwing),trans(0,config.rR,RAX)),rotX(s.spin)));
 }

 if(!preview&&(!cameraMode||game==='photo')&&!fallen&&!config.mtb){
 const ra=config.ducati||config.tracer?HM.rake:config.sport?.43:config.imported?.47:0,turn=matmul(matmul(rotX(ra),rotY(-steerVis)),rotX(-ra)),at=config.imported?HM.steer:[0,config.barY-.08,-.43],steering=pivot(turn,...at);renderMotorRider(model,steering,HM,config,bike,s.riderWeight);
 }else if(fallen){let slide=smooth(.12,1.0,s.crashT),riderPoint=add([s.x,ground+.09,-s.d],add(mul(rt,-s.crashSide*(.30+slide*1.95)),mul(fw,slide*1.2)));riderPoint[1]=contactHeight(riderPoint[0],-riderPoint[2])+.055+(.90*(1-slide));let riderRot=matmul(rotY(-s.crashHeading),rotZ(s.crashSide*lerp(.30,1.52,slide)));draw(bike.rider,matmul(trans(...riderPoint),riderRot))}
 if(!preview&&cameraMode&&!fallen&&(!config.imported||config.hybrid)&&!config.roadbike){let digits=String(Math.round(s.speed*3.6)).padStart(3,'0');for(let i=0;i<3;i++)draw(lcdDigits[Number(digits[i])],matmul(model,trans(-.067+i*.026,config.dashY-.002,config.dashZ+.032)));draw(lcdDigits[s.gear],matmul(model,trans(.067,config.dashY-.002,config.dashZ+.032)))}if((!config.imported||config.hybrid)&&!config.roadbike)drawTransparent(bike.wind,model);
 v103DrawRain(vp,eye,look,env,preview);
}

// TRACE V10 - world, garage, activities, photo and replay integration.
const v10={hour:11.5,wet:0,weatherClock:0,autoWeather:0,climate:TraceV10.climate(11.5,0),fog:[.70,.82,.77],run:TraceV10.newRun(),nextActivity:'free',traffic:[],trafficClock:0,draft:0,ghost:null,ghostFrames:[],ghostTick:0,tune:TraceV10.tune(bikeIndex),photo:{angle:.5,height:2.4,distance:5},models:null,lastHud:0,light:false};
const v10Labels={free:'EXPLORATION LIBRE',stunt:'STUNT · 90 S',group:'BALADE EN GROUPE',peloton:'COURSE EN GROUPE · 2 KM',endurance:'ENDURANCE · 3 KM'};
function v10TuneUI(){
 v10.tune=TraceV10.tune(bikeIndex);
 const names={paint:['Origine','Rouge','Bleu','Orange','Blanc','Graphite','Vert'],suspension:['Souple','Standard','Ferme'],tyre:['Mixte','Route','Tout-terrain'],pressure:['Basse','Standard','Haute'],exhaust:['Origine','Sport'],helmet:['Origine','Blanc','Orange','Bleu']};
 for(const [k,list] of Object.entries(names)){const b=$('v10Tune_'+k);if(b){b.textContent=list[v10.tune[k]];b.disabled=config.mtb&&k==='exhaust'}}
}
function v10SettingsUI(){
 $('v10Weather').textContent=({auto:'Dynamique',clear:'Soleil',rain:'Pluie',night:'Nuit'})[TraceV10.settings.weather]||'Dynamique';
 $('v10Traffic').textContent=TraceV10.settings.traffic?'Activée':'Désactivée';
 $('v10Ghost').textContent=TraceV10.settings.ghost?'Activé':'Désactivé';
 $('v10Light').textContent=({auto:'Auto',on:'Allumés',off:'Éteints'})[TraceV10.settings.light]||'Auto';
}
function v10CycleSetting(k,values){const i=values.indexOf(TraceV10.settings[k]);TraceV10.set(k,values[(i+1)%values.length]);v10SettingsUI();if(k==='traffic')v10.traffic=[]}
function v10Weather(dt,preview=false){
 if(!preview&&game==='playing'){
  v10.weatherClock+=dt;const selection=TraceV10.settings.weather;
  if(selection==='auto'){v10.hour=(v10.hour+dt*.018)%24;v10.autoWeather=(Math.sin(v10.weatherClock/94-1.6)+1)*.5;}
  else if(selection==='night')v10.hour=23;else v10.hour=12;
  const target=selection==='rain'?1:selection==='auto'?smooth(.50,.96,v10.autoWeather):0;
  v10.wet=lerp(v10.wet,target,1-Math.exp(-dt*.20));
 }
 const env=preview?{day:1,wet:0,hour:12}:TraceV10.climate(v10.hour,v10.wet);
 env.sun=v103Sun(env.hour);v10.climate=env;const skyDay=smooth(-.12,.15,env.sun[1]);v10.fog=lerpVec(lerpVec([.040,.060,.105],[.69,.80,.89],skyDay),lerpVec([.037,.050,.073],[.43,.49,.56],skyDay),env.wet*.92);
 v10.light=TraceV10.settings.light==='on'||(TraceV10.settings.light==='auto'&&env.day<.62);
 
 return env;
}
function v10Village(m,i,p){
 const route=nearestRoute(p.x,p.d,true);if(!route)return;
 const palette=['ead4a6','add4d7','e6aaa1','c3d5ae','e9d9c7'];
 const heading=Math.atan2(route.e.dx,route.e.dd),fx=Math.sin(heading),fd=Math.cos(heading),rx=Math.cos(heading),rd=-Math.sin(heading);
 for(let j=0;j<10;j++){let side=j%2?1:-1,k=(Math.floor(j/2)-2)*15,off=side*(15+(j%3)*2),x=p.x+fx*k+rx*off,d=p.d+fd*k+rd*off,n=nearestRoute(x,d);
  if(rawH(x,d)<3||(n&&n.dist<n.e.width+6))continue;
  const w=6.2+(j%3)*.65,l=6.7;house(m,x,d,w,l,hex(palette[j%palette.length]));
  tileObstacles.push({x,d,r:4.2});let y=h(x,d);m.box(x,y+.13,-d+5,w+.5,.25,2.4,hex('c9b99a'),1);m.box(x,y+2.6,-d+3.45,w+.4,.12,1.9,hex(j%2?'679c91':'b27648'),30);
 }
}
function v10StuntProps(m,p){
 for(let side of [-1,1])for(let i=0;i<5;i++){let x=p.x+side*(12+i*4),d=p.d+8,y=h(x,d);if(nearestRoute(x,d)?.dist<5)continue;m.box(x,y+.40,-d,.32,.80,.32,hex('c96e2a'),1);m.box(x,y+.40,-d,.34,.11,.34,hex('f1e7d5'),4);}
}
// Original low-poly automotive silhouettes, with actual wheel openings and separate wheels.
function v102Spec(type){
 if(type==='truck')return {w:2.26,l:5.86,r:.46,ax:[-1.77,1.66],track:1.00,tyre:.25};
 if(type==='car2')return {w:1.91,l:4.48,r:.385,ax:[-1.36,1.39],track:.805,tyre:.235};
 return {w:1.83,l:4.32,r:.34,ax:[-1.31,1.32],track:.775,tyre:.22};
}
function v102Section(sections,z){
 let j=0;while(j<sections.length-2&&z>sections[j+1][0])j++;
 const a=sections[j],b=sections[j+1],t=clamp((z-a[0])/(b[0]-a[0]),0,1);
 return a.slice(1).map((v,k)=>lerp(v,b[k+1],t));
}
function v102Body(m,sections,sp,col){
 const z0=sections[0][0],z1=sections.at(-1)[0],zs=[...sections.map(a=>a[0])];
 for(let z=z0;z<z1;z+=.115)zs.push(z);
 for(const ax of sp.ax)for(let k=0;k<=16;k++){const z=ax+(sp.r+.09)*Math.cos(k*PI/16);if(z>z0&&z<z1)zs.push(z)}
 zs.sort((a,b)=>a-b);const rows=zs.filter((z,i)=>!i||z-zs[i-1]>.005);
 function ring(z){
  const [hw,low,high]=v102Section(sections,z);let arch=low;
  for(const ax of sp.ax){const d=z-ax,R=sp.r+.075;if(Math.abs(d)<R)arch=Math.max(arch,sp.r+Math.sqrt(R*R-d*d))}
  arch=Math.min(arch,high-.07);
  // Side surface rises above each tyre, leaving real negative space below the fender lip.
  const ay=arch,sy=Math.max(ay+.025,high-.24),hy=high-.07;
  return [[-hw*.68,Math.max(low,ay-.035),z],[hw*.68,Math.max(low,ay-.035),z],[hw*.94,ay,z],[hw,Math.max(ay+.016,sy-.06),z],[hw*.99,sy,z],[hw*.91,hy,z],[hw*.68,high,z],[0,high+.022,z],[-hw*.68,high,z],[-hw*.91,hy,z],[-hw*.99,sy,z],[-hw,Math.max(ay+.016,sy-.06),z],[-hw*.94,ay,z]];
 }
 const rings=rows.map(ring),N=rings[0].length;
 function normal(j,k){const v=sub(rings[j][(k+1)%N],rings[j][(k+N-1)%N]),u=sub(rings[Math.min(j+1,rings.length-1)][k],rings[Math.max(j-1,0)][k]);return unit(cross(v,u))}
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<N;k++){
  const q=(k+1)%N,a=rings[j][k],b=rings[j][q],c=rings[j+1][q],d=rings[j+1][k],na=normal(j,k),nb=normal(j,q),nc=normal(j+1,q),nd=normal(j+1,k);
  m.tri(a,b,c,col,10,na,nb,nc);m.tri(a,c,d,col,10,na,nc,nd);
 }
 for(let k=1;k<N-1;k++){m.tri(rings[0][0],rings[0][k+1],rings[0][k],col,10);const q=rings.at(-1);m.tri(q[0],q[k],q[k+1],col,10)}
}
function v102Cabin(m,sections,paint,glass){
 // Every longitudinal segment slopes in three dimensions. Separate roof crown, window seals and pillars.
 const ring=([z,w,y,roofW,roofY])=>[[-w,y,z],[-roofW,roofY-.065,z],[-roofW*.72,roofY,z],[0,roofY+.025,z],[roofW*.72,roofY,z],[roofW,roofY-.065,z],[w,y,z]];
 const rings=sections.map(ring),trim=hex('222c31');
 for(let j=0;j<rings.length-1;j++){
  const a=rings[j],b=rings[j+1];
  for(let k=0;k<6;k++){
   const wind=j===0||j===rings.length-2,side=k===0||k===5,col=wind||side?glass:paint;
   // Window glass is smooth gloss; roof panels follow the body colour.
   m.quad(a[k],b[k],b[k+1],a[k+1],col,wind||side?17:10);
  }
  for(const k of [0,1,5,6])m.tube(a[k],b[k],.018,.018,trim,16,5);
 }
 for(let j=0;j<rings.length;j++){
  const a=rings[j];for(const k of [0,5])m.tube(a[k],a[k+1],j===0||j===rings.length-1?.026:.033,.025,trim,16,6);
 }
 for(let j of [0,rings.length-1]){const a=rings[j];for(let i=1;i<6;i++)m.tri(a[0],a[i],a[i+1],glass,17)}
}
function v102Lamp(m,type,front,color,mat=15){
 const sp=v102Spec(type),truck=type==='truck',z=(front?-1:1)*sp.l*.5,y=truck?(front?.96:.63):type==='car2'?(front?.79:.81):front?.61:.69;
 for(let side of [-1,1]){
  const x=side*sp.w*.34,direction=front?-1:1;
  // Wrap the light around its corner, rather than sticking a rectangular block on the bumper.
  const bump=mat===28?.014:0,zz=z+direction*bump;const points=[[x-side*.20,y-.035,zz+direction*.004],[x+side*.19,y-.075,zz-direction*.17],[x+side*.20,y+.055,zz-direction*.18],[x-side*.18,y+.067,zz+direction*.008]];
  m.quad(...points,color,mat);
  m.tube(points[0],points[1],.012,.012,color,mat,6);m.tube(points[2],points[3],.012,.012,color,mat,6);
 }
}
function v101Car(kind,color){
 const truck=kind==='truck',suv=kind==='car2',sp=v102Spec(kind),m=new Mesh(),paint=hex(color),glass=hex('253943'),trim=hex('303a3e'),alloy=hex('b5bcc0'),dark=hex('1b2327'),w=sp.w,l=sp.l;
 if(truck){
  v102Body(m,[[-2.93,.89,.34,1.07],[-2.80,1.07,.35,1.28],[-2.54,1.13,.37,1.41],[-1.85,1.13,.39,1.38],[-1.01,1.10,.40,1.26],[-.82,.95,.43,1.12]],sp,paint);
  v102Cabin(m,[[-2.76,.98,1.28,.96,1.34],[-2.43,1.03,1.35,.93,2.38],[-1.78,1.06,1.35,.94,2.46],[-1.05,1.05,1.29,.91,2.40],[-.87,.98,1.23,.89,2.16]],paint,glass);
  // Commercial delivery body: separate chassis, rounded cargo corners, roll-up rear door and underbody.
  const cargo=hex('d4d7d1');m.box(0,.70,.97,2.00,.21,3.8,trim,16);
  v102Body(m,[[-.76,1.02,.82,2.65],[-.65,1.11,.78,2.79],[2.65,1.11,.78,2.79],[2.82,1.02,.83,2.65]],{...sp,ax:[]},cargo);
  m.box(0,1.78,2.827,1.91,1.81,.035,hex('c0c6c4'),1);for(let i=0;i<9;i++)m.box(0,.93+i*.20,2.85,1.89,.018,.02,hex('8d999a'),1);
  m.box(0,.98,-2.962,1.27,.25,.04,dark,16);for(let i=0;i<4;i++)m.box(0,.91+i*.045,-2.986,1.20,.015,.025,alloy,12);
 }else{
  const sections=suv?[[-2.24,.66,.47,.86],[-2.07,.86,.37,1.01],[-1.72,.94,.33,1.04],[-1.15,.955,.32,1.06],[-.52,.94,.32,1.08],[.75,.95,.32,1.09],[1.55,.95,.36,1.08],[2.05,.86,.42,.99],[2.24,.68,.48,.89]]:[[-2.16,.60,.34,.68],[-2.03,.82,.31,.80],[-1.78,.90,.30,.86],[-1.28,.915,.28,.91],[-.62,.90,.27,.94],[.62,.91,.28,.95],[1.30,.915,.31,.94],[1.88,.84,.35,.87],[2.16,.64,.40,.76]];
  v102Body(m,sections,sp,paint);
  const cabin=suv?[[-1.13,.76,1.065,.70,1.08],[-.57,.79,1.08,.67,1.63],[.15,.80,1.08,.69,1.70],[1.06,.79,1.075,.68,1.64],[1.66,.74,1.07,.62,1.43],[1.96,.68,1.01,.60,1.06]]:[[-1.10,.74,.925,.68,.95],[-.48,.77,.94,.60,1.39],[.21,.77,.95,.625,1.46],[.67,.75,.95,.61,1.41],[1.25,.72,.94,.56,1.18],[1.62,.69,.90,.56,.94]];
  v102Cabin(m,cabin,paint,glass);
  m.box(0,suv?.68:.54,-l*.5-.013,w*.55,.18,.045,dark,16);
  m.box(0,suv?.48:.40,-l*.5-.020,w*.62,.085,.045,trim,16);
  m.box(0,suv?.70:.57,l*.5+.013,.48,.14,.026,hex('e8e7d8'),1);
  for(let side of [-1,1]){
   const x=side*w*.502;
   // Beltline, separate door shut-lines and handles, mirrors with compact aerodynamic shells.
   const y=suv?.89:.78;
   for(const z of [-.30,.70]){
    m.tube([x,y-.38,z],[x,y+.03,z],.007,.007,trim,16,4);
    m.box(x,y+.045,z+.12,.025,.025,.15,alloy,12);
   }
   m.tube([x*.80,suv?1.18:1.04,-.58],[x*1.08,suv?1.19:1.05,-.62],.026,.026,trim,16,6);
   m.ellipsoid(x*1.06,suv?1.19:1.06,-.66,.13,.065,.13,paint,10,12,6);
   m.box(side*w*.42,suv?.46:.39,0,.065,.065,1.35,trim,16);
  }
 }
 if(truck){for(let side of [-1,1]){m.tube([side*1.04,1.82,-2.38],[side*1.23,1.82,-2.42],.031,.031,trim,16,6);m.box(side*1.23,1.88,-2.42,.09,.33,.15,trim,16);m.box(side*1.09,.67,-1.47,.16,.12,.55,trim,16)}}
 v102Lamp(m,kind,true,hex('d7e5e6'));v102Lamp(m,kind,false,hex('b52829'),19);return m.upload();
}
function v102Wheel(type){
 const sp=v102Spec(type),m=new Mesh(),r=sp.r,w=sp.tyre,black=hex('202528'),rim=hex('a4b0b4'),inner=hex('424c51');
 // Rounded tyre shoulder and recessed hub.
 const sections=[[-w*.53,r*.82],[-w*.48,r*.95],[-w*.30,r],[w*.30,r],[w*.48,r*.95],[w*.53,r*.82]],n=22;
 for(let j=0;j<sections.length-1;j++){let [x0,r0]=sections[j],[x1,r1]=sections[j+1];for(let k=0;k<n;k++){let a=k*TAU/n,b=(k+1)*TAU/n,p=[x0,Math.cos(a)*r0,Math.sin(a)*r0],q=[x0,Math.cos(b)*r0,Math.sin(b)*r0],u=[x1,Math.cos(b)*r1,Math.sin(b)*r1],v=[x1,Math.cos(a)*r1,Math.sin(a)*r1];m.quad(p,q,u,v,black,11)}}
 for(let side of [-1,1]){
  m.tube([side*w*.50,0,0],[side*w*.53,0,0],r*.72,r*.70,inner,16,n);
  m.tube([side*w*.53,0,0],[side*w*.555,0,0],r*.23,r*.22,rim,12,12);
  for(let j=0;j<5;j++){let a=j*TAU/5,x=side*w*.55;m.tube([x,Math.cos(a)*r*.18,Math.sin(a)*r*.18],[x,Math.cos(a+.12)*r*.65,Math.sin(a+.12)*r*.65],r*.075,r*.052,rim,12,6)}
  // Machined rim lip.
  for(let j=0;j<n;j++){let a=j*TAU/n,b=(j+1)*TAU/n,x=side*w*.54;m.tube([x,Math.cos(a)*r*.70,Math.sin(a)*r*.70],[x,Math.cos(b)*r*.70,Math.sin(b)*r*.70],r*.034,r*.034,rim,12,5)}
 }
 return m.upload();
}
function v101Lights(type,brake,night){
 const m=new Mesh(),car=type==='truck'||type==='car'||type==='car2';
 if(car){if(night)v102Lamp(m,type,true,hex('fff2cd'),28);v102Lamp(m,type,false,hex(brake?'ff3830':'c92825'),28)}
 else if(type==='moto'){if(night)m.box(0,.83,-.66,.19,.12,.025,hex('fff3d4'),28);m.box(0,.64,.70,.18,brake?.10:.05,.025,hex(brake?'ff3130':'bd2725'),28)}
 else m.box(0,.78,.37,.065,.055,.025,hex('f64438'),28);
 return m.upload();
}
function v10Model(kind,color){
 const m=new Mesh(),black=hex('22292b'),paint=hex(color),glass=hex('354e58'),rim=hex('b5bcc0'),white=hex('f5f4d7'),red=hex('df3233');
 if(kind==='car'||kind==='truck'){
  const truck=kind==='truck',w=truck?2.16:1.75,l=truck?5.7:4.1,r=truck?.48:.33;
  m.box(0,r+.42,0,w,.78,l,paint,10);
  if(truck){m.box(0,1.85,.72,w,1.78,l*.65,hex('d4d7ce'),1);m.box(0,1.53,-1.85,w-.08,1.18,1.40,paint,10);m.box(0,1.76,-2.57,w-.23,.48,.06,glass,17)}
  else{m.box(0,1.17,.03,w*.81,.60,l*.52,glass,17);m.box(0,1.47,.05,w*.77,.09,l*.42,paint,10);m.box(0,1.1,-.97,w*.70,.39,.07,glass,17);}
  for(let side of [-1,1]){
   for(let z of [l*.32,-l*.32]){m.tube([side*(w*.5-.07),r,z],[side*(w*.5+.12),r,z],r,r,black,11,12);m.tube([side*(w*.5+.121),r,z],[side*(w*.5+.125),r,z],r*.53,r*.53,rim,12,10)}
   m.box(side*w*.34,r+.53,-l*.5-.015,.32,.16,.03,white,4);m.box(side*w*.34,r+.50,l*.5+.015,.29,.15,.03,red,4);
  }
 }else{
  const cycle=kind==='cycle',r=cycle?.34:.32,w=cycle?.045:.14,l=cycle?1.03:1.36,z=l/2;
  for(let zz of [-z,z]){m.tube([-w/2,r,zz],[w/2,r,zz],r,r,black,11,14);m.tube([-w/2-.003,r,zz],[w/2+.003,r,zz],r*.68,r*.68,rim,12,12);}
  m.tube([0,r,z],[0,.84,0],.04,.04,paint,10,8);m.tube([0,r,-z],[0,.84,0],.04,.04,paint,10,8);m.tube([0,.84,0],[0,r+.20,.28],.035,.035,paint,10,8);m.tube([-.28,.98,-z],[.28,.98,-z],.025,.025,black,1,7);
  if(!cycle){m.ellipsoid(0,.70,-.06,.19,.18,.33,paint,10,12,8);m.ellipsoid(0,.48,.06,.16,.17,.22,hex('50595a'),12,10,7);m.box(0,.83,-.62,.24,.14,.12,hex('ccd9cf'),15);m.box(0,.64,.67,.19,.10,.10,hex('ae2828'),19);m.ellipsoid(0,.84,.30,.15,.08,.28,black,14,10,6);m.tube([.19,.43,.09],[.19,.48,.70],.065,.047,rim,12,9)}else{m.tube([0,.84,.12],[0,.84,-.36],.021,.021,paint,10,8);m.ellipsoid(0,.85,.18,.073,.035,.15,black,14,9,5);m.tube([0,.54,.12],[0,.84,-.36],.023,.023,paint,10,8);for(let z0 of [-z,z])for(let j=0;j<10;j++){let t=j*TAU/10;m.tube([0,r,z0],[0,r+Math.cos(t)*r*.90,z0+Math.sin(t)*r*.90],.006,.006,rim,12,4)}}
  m.ellipsoid(0,1.04,.12,.19,.27,.15,paint,1,10,6);m.ellipsoid(0,1.39,-.07,.115,.13,.125,hex('ecede9'),10,12,8);m.ellipsoid(0,1.40,-.164,.103,.056,.055,glass,17,10,6);
  for(let s of [-1,1]){m.tube([s*.13,1.15,.06],[s*.27,.98,-z],.044,.039,black,1,7);m.tube([s*.1,.9,.20],[s*.15,r+.22,.25],.057,.042,black,1,7)}
 }
 return m.upload();
}
function v10Models(){if(v10.models)return v10.models;return v10.models={car:v101Car('car','849ba0'),car2:v101Car('car2','b96b44'),truck:v101Car('truck','d9dedb'),moto:v10Model('moto','db823b'),cycle:v10Model('cycle','e4c745'),ghost:v10Model('moto','62d8c1'),ghostCycle:v10Model('cycle','62d8c1')}}
function v10RoadPosition(actor){return TraceTraffic.pose(actor,routeSample)}
function v10PublicRoad(route){return route&&route.type==='road'&&!route.track&&(route.width||4.2)>=2.6}
function v10SpawnTraffic(){
 if(mode!=='free'||(!TraceV10.settings.traffic&&!['group','peloton'].includes(v10.run.kind)))return;
 const n=nearestRoute(state.x,state.d,true),route=n?.e.route,kind=v10.run.kind,group=kind==='group'||kind==='peloton';
 if(!v10PublicRoad(route)||n.dist>15)return;
 if(group&&v10.traffic.length)return;
 const count=kind==='peloton'?9:kind==='group'?6:quality===1?6:11;
 const direction=Math.cos(state.heading-Math.atan2(n.e.dx,n.e.dd))>=0?1:-1,offset=n.e.offset+n.t*n.e.len;
 if(!group)v10.traffic=v10.traffic.filter(a=>Math.hypot(a.x-state.x,a.d-state.d)<370);
 for(let i=0;i<count&&v10.traffic.length<count;i++){
  const dir=group?direction:(i%3===0?-direction:direction),type=group?(config.mtb?'cycle':'moto'):i%6===0?'cycle':i%5===0?'truck':i%5===2?'moto':i%4===0?'car2':'car';
  let off=offset+(group?(kind==='peloton'?12+i*4:18+i*9):i%2?-(60+i*20):65+i*20)*direction;
  if(!route.closed&&(off<5||off>route.length-5))off=offset-(off-offset);
  off=TraceTraffic.offset(route,off);
  if(!route.closed&&(off<5||off>route.length-5))continue;
  const lane=kind==='peloton'?(1.05+i%2*.85):type==='cycle'?2.8:kind==='group'?(1.20+i%2*.95):2.05;
  const a={route,offset:off,dir,type,lane,priority:v10.trafficSerial=(v10.trafficSerial||0)+1,speed:group?(config.mtb?7.5:11):type==='cycle'?6:11,temper:.85+(i*37%19)/60,acceleration:0,lean:0,distance:0,spin:0};
  if(type==='moto')a.bikeId=config.mtb?(i%2?0:9):(i%3===0?0:bikeIndex);else if(type==='cycle')a.bikeId=config.roadbike?bikeIndex:12;
  if(type==='moto')a.vehicleWidth=BIKES[a.bikeId].width;
  Object.assign(a,v10RoadPosition(a));a.startLead=group?Math.max(0,(off-offset)*direction):0;
  if(Math.hypot(a.x-state.x,a.d-state.d)<(group?6:42)||v10.traffic.some(b=>TraceTraffic.overlaps(a,b,.65)||Math.hypot(a.x-b.x,a.d-b.d)<(group?3:12)))continue;
  v10.traffic.push(a);
 }
}
// At junctions follow the road with the smallest heading change rather than teleporting or reversing.
function v101NextRoad(a){
 if(a.connector)return;
 const end=a.dir>0?a.route.length:0;if(a.route.closed||Math.abs(a.offset-end)>1.65||a.speed>.7)return;if(a.junctionCheck&&performance.now()-a.junctionCheck<450)return;a.junctionCheck=performance.now();
 const p=routeSample(a.route,end);let best=null;
 for(const r of routes){if(r===a.route||!v10PublicRoad(r))continue;
  for(const e of r.edges){let t=clamp(((p.x-e.a[0])*e.dx+(p.d-e.a[1])*e.dd)/e.len2,0,1),x=lerp(e.a[0],e.b[0],t),d=lerp(e.a[1],e.b[1],t),dist=Math.hypot(p.x-x,p.d-d);if(dist>7)continue;
   for(const dir of [-1,1]){let off=e.offset+t*e.len;if(!r.closed&&(dir>0?r.length-off:off)<9)continue;
    let heading=Math.atan2(e.dx,e.dd)+(dir<0?PI:0),turn=Math.abs(TraceTraffic.angle(heading-a.heading)),score=dist+turn*5;
    if(turn<1.6&&(!best||score<best.score))best={r,off,dir,score};
   }
  }
 }
 if(best){
  const next={route:best.r,offset:best.off,dir:best.dir},pos=v10RoadPosition({...a,...next}),dest={...a,...next,...pos};
  if(!TraceTraffic.sweptClear(a,dest,v10.traffic,{...state,type:config.mtb?'cycle':'moto'}))return;
  a.connector={x0:a.x,d0:a.d,h0:a.heading,x1:pos.x,d1:pos.d,h1:pos.heading,length:Math.max(.5,Math.hypot(a.x-pos.x,a.d-pos.d)),progress:0,next};
 }else if(Math.hypot(a.x-state.x,a.d-state.d)>75){
  // Remove only distant dead-end traffic, never turn it through another vehicle.
  a.retire=true;
 }
}
function v102Advance(a,decision,dt,sample){
 if(!a.connector){TraceTraffic.step(a,decision,dt,sample);return}
 const c=a.connector,last=a.speed,target=Math.min(3.2,decision.crossSpeed===undefined?3.2:decision.crossSpeed);
 a.speed=target<last?Math.max(target,last-4*dt):Math.min(target,last+1.5*dt);const move=(last+a.speed)*.5*dt,t=Math.min(1,c.progress+move/c.length);
 // Interpolate the connector, including heading, instead of snapping to a different road.
 a.x=lerp(c.x0,c.x1,t);a.d=lerp(c.d0,c.d1,t);a.heading=TraceTraffic.angle(c.h0+TraceTraffic.angle(c.h1-c.h0)*t);
 a.distance=(a.distance||0)+move;a.braking=false;a.spin=((a.spin||0)+move/.33)%TAU;
 if(t>=1){Object.assign(a,c.next);a.connector=null}else a.connector={...c,progress:t};
}
function v10TrafficStep(dt){
 v10.trafficClock+=dt;if(v10.trafficClock>1.3){v10.trafficClock=0;v10SpawnTraffic()}
 v10.draft=0;
 const wet=v10.climate.wet,decisions=v10.traffic.map(a=>TraceTraffic.target(a,v10.traffic,state,wet,routeSample));
 for(let i=0;i<v10.traffic.length;i++){
  const a=v10.traffic[i];TraceTraffic.safeStep(a,decisions[i],Math.min(dt,.10),routeSample,v10.traffic,{...state,type:config.mtb?'cycle':'moto'},v102Advance);v101NextRoad(a);
  const dx=a.x-state.x,dd=a.d-state.d,dist=Math.hypot(dx,dd),forward=dx*Math.sin(state.heading)+dd*Math.cos(state.heading),side=Math.abs(dx*Math.cos(state.heading)-dd*Math.sin(state.heading));
  if(a.type===(config.mtb?'cycle':'moto')&&forward>1.8&&forward<15&&side<1.35&&Math.cos(a.heading-state.heading)>.85)v10.draft=Math.max(v10.draft,(1-forward/15)*(1-side/1.5));
  const len=TraceTraffic.profile(a)[3],arx=dx*Math.cos(a.heading)-dd*Math.sin(a.heading),arz=dx*Math.sin(a.heading)+dd*Math.cos(a.heading);
  if(mode==='free'&&!state.airborne&&Math.abs(arx)<(a.type==='truck'?1.35:a.type==='car'||a.type==='car2'?1.05:.42)&&Math.abs(arz)<len*.5+.55&&state.speed>1){
   state.speed=Math.max(0,Math.min(state.speed*.62,a.speed*.70));state.longForce=0;
  }
 }
 v10.traffic=v10.traffic.filter(a=>!a.retire);
}
// Re-use the exact garage models (and their articulated riders) for nearby traffic.
function v102NpcBike(id){
 if(id===bikeIndex)return bike;
 if(!v10.npcBikes)v10.npcBikes=new Map();
 if(!v10.npcBikes.has(id)){
  if(v10.npcBikes.size>=3){const [key,old]=v10.npcBikes.entries().next().value;for(const part of Object.values(old)){if(part?.buffer)gl.deleteBuffer(part.buffer);else if(part===old.motion)for(const m of Object.values(part))gl.deleteBuffer(m.buffer)}v10.npcBikes.delete(key)}
  v10.npcBikes.set(id,makeBike(BIKES[id]));
 }
 return v10.npcBikes.get(id);
}
function v102NpcMotor(a,root,vp){
 const id=a.bikeId??0,c=BIKES[id],b=v102NpcBike(id),H=c.imported?MODEL_DATA[id].meta:HONDA_DATA.meta;
 const steer=clamp(-(a.lean||0)*.35,-.18,.18),steering=c.imported?pivot(matmul(matmul(rotX(H.rake||.47),rotY(-steer)),rotX(-(H.rake||.47))),...H.steer):pivot(rotY(-steer),0,c.barY-.08,-.43);
 const f=matmul(root,steering),spinF=-(a.distance||0)/c.rF,spinR=-(a.distance||0)/c.rR,drawPart=(m,t)=>{if(m?.buffer)draw(m,t)};
 if(c.imported){
  const groups={};for(const p of MODEL_DATA[id].parts)groups[p.group]=root;
  Object.assign(groups,{body:root,front:f,lower:f,swing:root,shock:root,smFender:f});
  if(!c.hybrid&&!c.supermoto){if(c.sport||c.tracer||c.ducati){groups.fw=matmul(f,pivot(rotX(spinF),...H.frontAxle));groups.rw=matmul(root,pivot(rotX(spinR),...H.rearAxle))}else{groups.fw=matmul(matmul(f,trans(0,c.rF,FAX)),rotX(spinF));groups.rw=matmul(matmul(root,trans(0,c.rR,RAX)),rotX(spinR))}}
  drawHonda(vp,eye,false,groups,id,true);
 }
 if(!c.imported||c.hybrid||c.supermoto){
  drawPart(b.body,root);drawPart(b.front,f);drawPart(b.lower,f);drawPart(b.swing,root);drawPart(b.shock,root);drawPart(b.wind,f);drawPart(b.mirrors,f);
  const F=c.supermoto?H.frontAxle:[0,c.rF,FAX],R=c.supermoto?H.rearAxle:[0,c.rR,RAX],front=matmul(f,trans(...F)),rear=matmul(root,trans(...R));
  drawPart(b.fw,matmul(front,rotX(spinF)));drawPart(b.rw,matmul(rear,rotX(spinR)));drawPart(b.caliper,front);drawPart(b.chain,root);
 }
 if(b.motion)renderMotorRider(root,steering,H,c,b,0,{surface:'ASPHALTE',speed:a.speed,lean:a.lean||0,steer,frontComp:0},true);
}
function v102NpcCycle(a,root){
 const id=a.bikeId??12,b=v102NpcBike(id),H=b.meta,steer=clamp((a.lean||0)*.25,-.13,.13),steering=pivot(matmul(matmul(rotX(.29),rotY(steer)),rotX(-.29)),...H.steer),front=matmul(root,steering);
 const phase=-(a.distance||0)*1.02,crankPose=pivot(rotX(phase),...H.crank),crank=matmul(root,crankPose),c=BIKES[id];
 draw(b.body,root);draw(b.front,front);draw(b.fw,matmul(matmul(front,trans(...H.frontAxle)),rotX(-(a.distance||0)/c.rF)));draw(b.rw,matmul(matmul(root,trans(...H.rearAxle)),rotX(-(a.distance||0)/c.rR)));
 draw(b.crank,crank);draw(b.pedalL,matmul(crank,pivot(rotX(-phase),...H.pedalL)));draw(b.pedalR,matmul(crank,pivot(rotX(-phase),...H.pedalR)));
 renderCyclist(root,steering,crankPose,H,b,.20,true);
}
function v10DrawTraffic(s,vp){
 if(mode!=='free'||!v10.traffic.length)return;
 const models=v10Models();
 if(!v10.trafficLights)v10.trafficLights={};
 for(const a of v10.traffic){
  const dist=Math.hypot(a.x-s.x,a.d-s.d);if(dist>(quality===1?150:270))continue;
  const two=a.type==='cycle'||a.type==='moto',ground=contactHeight(a.x,a.d),len=TraceTraffic.profile(a)[3],fw=Math.sin(a.heading),fd=Math.cos(a.heading),pitch=Math.atan2(contactHeight(a.x+fw*len*.3,a.d+fd*len*.3)-contactHeight(a.x-fw*len*.3,a.d-fd*len*.3),len*.6);
  const base=matmul(trans(a.x,ground,-a.d),rotY(-a.heading)),model=matmul(matmul(base,rotX(pitch)),rotZ(two?a.lean||0:clamp((a.lean||0)*.10,-.04,.04)));
  if(dist<85)drawTransparent(bikeShadow,matmul(matmul(trans(a.x,ground+.020,-a.d),rotY(-a.heading)),scale(two?1:1.85,1,two?1:len/2.5)));
  if(two&&dist<(quality===1?85:135)){
   const id=a.bikeId??(a.type==='moto'?0:12);if(!v10.npcFailed)v10.npcFailed=new Set();
   if(v10.npcFailed.has(id))draw(models[a.type],model);
   else try{if(a.type==='moto')v102NpcMotor(a,model,vp);else v102NpcCycle(a,model)}catch(e){console.warn('TRACE NPC model',id,e);v10.npcFailed.add(id);gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(program);draw(models[a.type],model)}
  }else draw(models[a.type],model);
  if(!two){
   if(!v10.wheels)v10.wheels={};if(!v10.wheels[a.type])v10.wheels[a.type]=v102Wheel(a.type);
   const sp=v102Spec(a.type),spin=-(a.spin||0)*.33/sp.r;
   for(let side of [-1,1])for(const z of sp.ax){const root=matmul(model,trans(side*sp.track,sp.r,z));draw(v10.wheels[a.type],matmul(root,rotX(spin)))}
  }
  if(!two&&dist<120&&(a.braking||v10.climate.day<.68||v10.climate.wet>.45)){const night=v10.climate.day<.68||v10.climate.wet>.45,key=a.type+(a.braking?'Brake':'Light')+(night?'Night':'Day');if(!v10.trafficLights[key])v10.trafficLights[key]=v101Lights(a.type,a.braking,night);draw(v10.trafficLights[key],model)}
 }
}
function v10GhostCourse(){return mode==='race'?'race':mode==='enduro'?enduroCourses[enduroId].key:null}
function v10StartRun(m){
 const kind=m==='free'?v10.nextActivity:'free';v10.nextActivity='free';v10.run=TraceV10.newRun(kind);v10.traffic=[];v10.trafficClock=2;v10.draft=0;v10.ghostFrames=[];v10.ghostTick=0;v10.ghost=null;
 if(m==='race'||m==='enduro'){const course=m==='race'?'race':enduroCourses[enduroId].key;if(TraceV10.settings.ghost)v10.ghost=TraceV10.ghostRead(course,bikeIndex)}
}
function v10BeginActivity(kind){
 if(!worldReady)return;
 $('v10ActivityMenu').hidden=true;v10.nextActivity=kind;begin('free');
 if(kind==='stunt'){const r=routes.find(r=>r.name==='Zone de Stunt');if(r){const p=routeSample(r,15);Object.assign(state,{x:p.x,d:p.d,heading:p.heading});eye=null;look=null;streamWorld(state.x,state.d)}}
 $('modeLabel').textContent=v10Labels[kind];notify({stunt:'Enchaîne les figures pendant 90 secondes.',group:config.mtb?'Rejoins les cyclistes sur la route.':'Rejoins les motards sur la route.',peloton:'Affronte les IA sur 2 km.',endurance:config.mtb?'Parcours 3 km en gérant ton énergie et tes pneus.':'Parcours 3 km en gérant carburant et pneus.'}[kind]||'Explore librement');
}
function v10FinishActivity(success=true){
 const run=v10.run;if(run.finished)return;run.finished=true;
 let msg='';
 if(run.kind==='stunt'){const score=TraceV10.bank(run),best=TraceV10.recordActivity('map11_stunt_'+bikeIndex,score);msg='Score : '+score+' pts · Record : '+best+' pts.'}
 else if(run.kind==='peloton'){const best=TraceV10.recordActivity('map11_peloton_'+bikeIndex,run.time,true);msg='2 km en '+recordTime(run.time)+' · '+run.rank+'/'+(run.field||10)+' · Record '+recordTime(best)+'.'}
 else if(run.kind==='endurance'){msg=success?'3 km parcourus · '+(config.mtb?'Énergie':'Carburant')+' '+Math.round(run.fuel*100)+' % · Usure '+Math.round(run.wear*100)+' %.':(config.mtb?'Énergie épuisée':'Carburant épuisé')+' · '+formatDist(state.travel)+' parcourus.';if(success)TraceV10.recordActivity('map11_endurance_'+bikeIndex,run.time,true)}
 $('finishText').textContent=msg;showGame('finish');
}
function v10Frame(dt){
 if(game==='playing'){
  const s=state,r=v10.run;TraceV10.step(r,s,dt,isHeld('gas'),config.mtb);
  if(mode==='free'&&(TraceV10.settings.traffic||r.kind==='group'||r.kind==='peloton')&&r.kind!=='stunt')v10TrafficStep(dt);else{v10.traffic=[];v10.draft=0}
  if(timedMode()&&clockStarted){v10.ghostTick+=dt;if(v10.ghostTick>=.25&&v10.ghostFrames.length<12000){v10.ghostTick=0;v10.ghostFrames.push([+elapsed.toFixed(2),+s.x.toFixed(2),+s.d.toFixed(2),+s.heading.toFixed(3)])}}
  if(r.kind==='stunt'&&r.time>=90)v10FinishActivity();
  if(r.kind==='peloton'&&r.started){r.distance=Math.min(2000,(r.distance||0)+(s.surface==='ASPHALTE'?s.speed*dt:0));r.rank=1+v10.traffic.filter(a=>a.type===(config.mtb?'cycle':'moto')&&a.distance+(a.startLead||0)>r.distance).length;r.field=1+v10.traffic.length;if(r.distance>=2000)v10FinishActivity();}
  if(r.kind==='endurance'&&(s.travel>=3000||r.fuel<=0&&s.speed<.6))v10FinishActivity(s.travel>=3000);
 }
 v10.lastHud+=dt;if(v10.lastHud>.2){v10.lastHud=0;v10HUD()}
}
function v10HUD(){
 const r=v10.run,env=v10.climate,hh=(Math.floor(env.hour)%24).toString().padStart(2,'0'),mm=Math.floor(env.hour%1*60).toString().padStart(2,'0');
 $('v10WeatherHud').textContent=(env.wet>.35?'Pluie':env.day<.45?'Nuit':'Soleil')+' · '+hh+':'+mm;
 const a=$('v10ActivityHud');a.hidden=r.kind==='free'&&!v10.ghost;
 a.textContent=r.kind==='stunt'?Math.max(0,Math.ceil(90-r.time))+' s · '+Math.round(r.score+r.combo)+' pts'+(r.trick?' · '+r.trick+' ×'+Math.min(5,r.chain):''):r.kind==='endurance'?Math.min(3000,Math.round(state.travel))+'/3000 m · '+(config.mtb?'Énergie ':'Carburant ')+Math.round(r.fuel*100)+' % · Pneus '+Math.round((1-r.wear)*100)+' %':r.kind==='peloton'?Math.round(r.distance||0)+'/2000 m · '+(r.rank||1)+'/'+(r.field||10)+(v10.draft>.15?' · Aspiration':''):r.kind==='group'?(config.mtb?'Balade avec les cyclistes':'Balade avec les motards'):v10.ghost?'Fantôme · '+recordTime(v10.ghost.time):'';
}
function v10PhotoOpen(){if(game!=='playing'&&game!=='pause')return;v10.photo={angle:.5,height:2.4,distance:5};$('v10PhotoAngle').value=0.5;$('v10PhotoHeight').value=2.4;$('v10PhotoDistance').value=5;showGame('photo');eye=null;look=null}
function v10PhotoSave(){try{render(0,performance.now());const link=document.createElement('a');link.download='TRACE-photo-'+Date.now()+'.png';link.href=canvas.toDataURL('image/png');link.click();}catch(e){$('v10PhotoStatus').textContent='Capture indisponible sur ce navigateur.'}}
function v10Replay(){if(v10.run.kind!=='free')v10BeginActivity(v10.run.kind);else begin(mode)}
for(const [id,key,values] of [['v10Weather','weather',['auto','clear','rain','night']],['v10Traffic','traffic',[true,false]],['v10Ghost','ghost',[true,false]],['v10Light','light',['auto','on','off']]])$(id).onclick=()=>v10CycleSetting(key,values);
for(const [key,count] of Object.entries({paint:7,suspension:3,tyre:3,pressure:3,exhaust:2,helmet:4})){const b=$('v10Tune_'+key);b.onclick=()=>{TraceV10.change(bikeIndex,key,(v10.tune[key]+1)%count);v10TuneUI()}}
$('v10Activities').onclick=()=>{if(worldReady){$('v10ActivityStatus').textContent='';$('v10ActivityMenu').hidden=false;}};
$('v10ActivitiesClose').onclick=()=>$('v10ActivityMenu').hidden=true;
document.querySelectorAll('[data-v10-activity]').forEach(b=>b.onclick=()=>v10BeginActivity(b.dataset.v10Activity));
$('v10Photo').onclick=v10PhotoOpen;$('v10PhotoClose').onclick=()=>{showGame('playing');eye=null;look=null};$('v10PhotoSave').onclick=v10PhotoSave;
for(const [id,key] of [['v10PhotoAngle','angle'],['v10PhotoHeight','height'],['v10PhotoDistance','distance']])$(id).oninput=()=>{v10.photo[key]=Number($(id).value);eye=null;look=null};
v10SettingsUI();

function loop(t){let dt=last?Math.min(.05,(t-last)/1000):.016;last=t;if(game==='playing'){if(frameCount%6===0)streamWorld(state.x,state.d);let ns=Math.ceil(dt/.010);for(let i=0;i<ns&&game==='playing';i++)physics(dt/ns)}else if(game==='crash')crashStep(dt);if(frameCount++%5===0){if(game==='playing'||game==='pause'||game==='crash'||game==='fallen'){updateHUD();drawMap(true)}}v10Frame(dt);if(frameCount%2===0)audioTick();render(dt,t);requestAnimationFrame(loop)}
selectBike(initialBike);showGame('menu');setControlMode(controlMode);setHudMode(hudMode);setJoySize(joySize);$('quality').textContent=['Auto','Éco','Haute'][quality];requestAnimationFrame(loop);buildWorld().then(()=>{worldReady=true;$('loadState').hidden=true;$('start').disabled=false;$('race').disabled=false;$('enduroOpen').disabled=false;$('v10Activities').disabled=false;}).catch(e=>{console.error(e);$('error').hidden=false;$('error').textContent='Impossible de préparer l’île. Recharge la page.';});
