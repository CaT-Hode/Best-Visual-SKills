'use strict';
// Zoom has one motion owner; the small return wobble only deforms the orb.
function aimZoomMotion(motion,target){
 if(target<motion.target&&motion.value>.06)motion.tailArmed=true;
 if(target>motion.target)motion.tailArmed=false;
 motion.target=target;
}
function stepZoomMotion(motion,dt,followRate=1){
 const frequency=(motion.target>=motion.value?3.8:3.6)*followRate;
 const offset=motion.value-motion.target;
 const carry=(motion.velocity+frequency*offset)*dt;
 const decay=Math.exp(-frequency*dt);
 motion.value=motion.target+(offset+carry)*decay;
 motion.velocity=(motion.velocity-frequency*carry)*decay;
 if(motion.value<0||motion.value>1){motion.value=Math.max(0,Math.min(1,motion.value));motion.velocity=0;}
 if(Math.abs(motion.value-motion.target)<.0001&&Math.abs(motion.velocity)<.0005){motion.value=motion.target;motion.velocity=0;}
 if(motion.tailArmed&&motion.target<.01&&motion.value<.008){
  motion.tailAge=0;
  motion.tailArmed=false;
 }
 // A single scale dip starts and ends at zero velocity and acceleration.
 // Wait until the main radius is nearly settled, so the orb actually gets
 // slightly smaller than its resting size before growing smoothly back.
 if(motion.tailAge>=0){
  motion.tailAge+=dt;
  const phase=Math.min(1,motion.tailAge/.8);
  const wave=Math.sin(Math.PI*phase);
  motion.elastic=-.02*wave*wave*wave;
  if(phase===1){motion.tailAge=-1;motion.elastic=0;}
 }
}
const PORTAL_REVEAL_END=.26,PORTAL_HOLD_END=.38;
function portalTravel(progress){
 return progress+Math.min(progress,PORTAL_REVEAL_END);
}
function portalProgress(travel){
 return travel<=2*PORTAL_REVEAL_END?travel*.5:travel-PORTAL_REVEAL_END;
}
function portalGeometry(progress){
 const rise=Math.max(0,Math.min(1,progress/PORTAL_REVEAL_END));
 const enter=Math.max(0,Math.min(1,(progress-PORTAL_HOLD_END)/(1-PORTAL_HOLD_END)));
 return {reveal:rise*rise*(3-2*rise),expand:enter*enter*(3-2*enter)};
}
function portalWheelTarget(current,value,delta,viewportHeight,previousDirection){
 // New input continues immediately; reversing discards the queued old target.
 const direction=Math.sign(delta);
 const from=previousDirection&&direction!==previousDirection?value:current;
 const step=Math.max(-.30,Math.min(.30,delta/(viewportHeight*1.2)));
 return portalProgress(Math.max(0,Math.min(1+PORTAL_REVEAL_END,portalTravel(from)+step)));
}
// A small, independent WebGL study. Video imagery: Google DeepMind's Genie page.
// All optical displacement is applied to the video, before the circle mask.
(() => {
const $ = id => document.getElementById(id);
const canvas = $('glass'), stage = $('stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const debug = new URLSearchParams(location.search).has('debug');
const initialEffect=new URLSearchParams(location.search).get('effect')==='portal'?'portal':'orb';
document.body.classList.toggle('debug', debug);
const gl = canvas.getContext('webgl2', {alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
function fail(message) { $('error').style.display='block'; $('errorDetail').textContent=message; }
if (!gl) { fail('WebGL 2 不可用'); return; }

const vertex = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main(){vUv=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}`;
const fragment = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVideo0;
uniform sampler2D uVideo1;
uniform vec2 uRes;
uniform float uProgress;
uniform float uOrbElastic;
uniform float uEffect;
uniform float uPortalReveal;
uniform float uTime;
uniform float uEnergy;
uniform float uSpeed;
uniform float uMix;
uniform float uTransition;
uniform vec2 uScenes;
uniform vec4 uTrail[6];
uniform vec4 uTrailBounds;

vec2 cover(vec2 uv,float aspect){
 float videoAspect=1.77777778;
 if(aspect>videoAspect) uv.y=(uv.y-.5)*videoAspect/aspect+.5;
 else uv.x=(uv.x-.5)*aspect/videoAspect+.5;
 return uv;
}
vec3 media(vec2 uv,float lod,float blend){
 // Reflect overflow back into the scene instead of stretching its last pixel row.
 vec2 folded=mod(uv,2.);
 uv=clamp(mix(folded,2.-folded,step(1.,folded)),.002,.998);
 if(blend<.004)return textureLod(uVideo0,uv,lod).rgb;
 if(blend>.996)return textureLod(uVideo1,uv,lod).rgb;
 return mix(textureLod(uVideo0,uv,lod).rgb,textureLod(uVideo1,uv,lod).rgb,blend);
}
float sceneBlend(vec2 uv){
 if(uTransition<=0.)return uMix;
 float t=uTransition;
 float front=-1.42+2.84*t;
 float curve=.17*sin((uv.y-.5)*6.+uTime*.62)+.08*sin(uv.y*13.-uTime*.45);
 float reveal=1.-smoothstep(front-.25,front+.25,(uv.x-.5)*2.+curve);
 float foldWeight=smoothstep(0.,.12,t)*(1.-smoothstep(.86,1.,t));
 return mix(uScenes.x,uScenes.y,mix(t,reveal,foldWeight));
}
vec3 footage(vec2 uv,float aspect,float lod){
 if(uEffect>.5)return media(cover(uv,aspect),lod,1.);
 return media(cover(uv,aspect),lod,sceneBlend(uv));
}
vec3 gaussianRing(vec2 center,vec2 x,vec2 y,float radius,float lod){
 vec2 a=x*radius,b=(x*.5+y*.8660254)*radius,c=(-x*.5+y*.8660254)*radius;
 return media(center+a,lod,uMix)+media(center-a,lod,uMix)
       +media(center+b,lod,uMix)+media(center-b,lod,uMix)
       +media(center+c,lod,uMix)+media(center-c,lod,uMix);
}
vec3 backdrop(vec2 uv,float aspect){
 vec2 scale=aspect>1.77777778?vec2(1.,1.77777778/aspect):vec2(aspect/1.77777778,1.);
 vec2 center=(uv-.5)*.88*scale+.5;
 vec2 x=vec2(.8746/max(.5,aspect),.4848)*scale;
 vec2 y=vec2(-.4848/max(.5,aspect),.8746)*scale;
 // Full-output-resolution 19-point Gaussian over the source video mip chain.
 vec3 c=media(center,4.,uMix)*.14;
 c+=gaussianRing(center,x,y,.011,4.3)*.075;
 c+=gaussianRing(center,x*.8660254+y*.5,-x*.5+y*.8660254,.022,4.7)*.045;
 c+=gaussianRing(center,x,y,.035,5.1)*.023333333;
 return c*mix(.54,.30,clamp(dot(uv-.5,uv-.5)*1.65,0.,1.));
}
void main(){
 float aspect=uRes.x/uRes.y;
 vec2 uv=vec2(vUv.x,1.-vUv.y);
 vec2 pos=(uv-.5)*vec2(aspect,1.);
 vec2 disp=vec2(0.);
 vec2 refractDir=vec2(0.);
 float caustic=0.;
 float turbulence=0.;
 float trailInfluence=uEnergy*.65;
 // Six lagging knots; a narrow wake has a broad rolling spine and finer flutes.
 if(trailInfluence>.001&&all(greaterThanEqual(pos,uTrailBounds.xy))&&all(lessThanEqual(pos,uTrailBounds.zw))){
  for(int i=0;i<5;i++){
   vec2 a=uTrail[i].xy,b=uTrail[i+1].xy;
   vec2 segment=b-a;
   float segLength=max(length(segment),.0001);
   float alongT=clamp(dot(pos-a,segment)/(segLength*segLength),0.,1.);
   vec2 delta=(pos-mix(a,b,alongT))/.4444444;
   float age=(float(i)+alongT)/5.;
   float width=mix(.24,.08,age);
   if(dot(delta,delta)>width*width*7.0225)continue;
   vec2 tangent=length(segment)>.001?segment/segLength:uTrail[i].zw;
   vec2 normal=vec2(-tangent.y,tangent.x);
   float along=dot(pos-a,tangent)/.4444444;
   float across=dot(delta,normal);
   float flow=uTime*1.65;
   float spine=.045*sin(along*5.5-flow*1.4+float(i)*.9)+.025*cos(along*9.2+flow*1.9);
   float dWave=across-spine;
   float phase=dWave*22.+sin(along*6.5-flow*1.8)*1.5;
   float flute=sin(phase)*.65+sin(phase*2.1+.8)*.35;
   float freshness=max(0.,1.-age);
   float band=exp(-dot(delta,delta)/(width*width))*freshness*sqrt(freshness);
   disp+=(normal*(flute*.075+dWave*.14)+tangent*cos(phase-flow)*.038)*band;
   refractDir+=normal*band;
   turbulence+=band*(.4+.6*abs(flute));
   float causticDistance=dWave-flute*.03;
   caustic+=exp(-(causticDistance*causticDistance)/.0045)*band;
  }
  disp*=trailInfluence*(.45+.55*clamp(uSpeed,0.,1.2))*.24074074;
 }
 // The scene-change front is a moving, layered fold, rather than rigid stripes.
 vec2 transitionDisp=vec2(0.);
 float transitionChroma=0.;
 if(uTransition>.001){
  float sweep=(uv.x-.5)*2.+.17*sin((uv.y-.5)*6.+uTime*.62)+.08*sin(uv.y*13.-uTime*.45);
  float d=(sweep-(-1.42+2.84*uTransition))/.38;
  float envelope=exp(-d*d)*sin(uTransition*3.14159265);
  float flute=sin(d*5.2+uv.y*4.5-uTime*.7);
  transitionDisp=vec2(.095+.045*flute,.035*sin(d*3.7+uv.y*8.-uTime))*envelope;
  transitionChroma=abs(flute)*envelope*.004;
 }
 // Scene switching bends the interior image; it does not drag the whole silhouette.
 vec2 warped=pos-disp;
 float p=uProgress;
 float stretch=1.+uOrbElastic*(1.-p)*(1.-p);
 float breathing=1.+sin(uTransition*3.14159265)*.006*(1.-p)*(1.-p);
 warped/=vec2(stretch*breathing);
 float startRadius=.275*(uEffect>.5?max(.0001,uPortalReveal):1.);
 float radius=mix(startRadius,length(vec2(aspect,1.))*.525,p);
 float sd=length(warped)-radius;
 float aa=1.2/uRes.y;
 float mask=1.-smoothstep(-aa,aa,sd);
 if(uEffect>.5&&uPortalReveal<.0001)mask=0.;
 vec3 background=vec3(0.);
 if(mask<.999){
  if(uEffect>.5){
   vec2 backgroundUv=(pos-disp)/vec2(aspect,1.)+.5;
   background=media(cover(backgroundUv,aspect),0.,0.);
  }else background=backdrop(uv,aspect);
 }
 if(mask<.001){fragColor=vec4(background,1.);return;}

 // The rectangular sampling domain expands alongside the circular aperture.
 vec2 halfDomain=mix(vec2(startRadius),vec2(aspect,1.)*.5,p);
 vec2 q=warped/halfDomain;
 float r=length(q);
 vec2 radial=q/max(r,.0001);
 vec2 tangent=vec2(-radial.y,radial.x);
 float distortion=1.-p;
 float circleInward=clamp(-sd/max(radius,.001),0.,1.);
 float vpDistance=min(min(uv.x*aspect,(1.-uv.x)*aspect),min(uv.y,1.-uv.y));
 float vpInward=clamp(vpDistance/mix(.275,.291667,p),0.,1.);
 float blend=clamp(.5+.5*(vpInward-circleInward)/.06,0.,1.);
 float circleWeight=mix(1.,blend,smoothstep(0.,.25,p));
 float inward=clamp(mix(vpInward,circleInward,circleWeight)-.06*circleWeight*(1.-circleWeight),0.,1.);
 float rimDistortion=distortion*circleWeight;
 // As the circular edge leaves view, the same lens bends onto the viewport edge.
 vec2 edgeDisp=vec2(0.);
 vec2 edgeRefract=vec2(0.);
 float edgeBand=0.,edgeFlute=0.;
 float ramp=1.-smoothstep(0.,.4752,vpInward);
 edgeBand=ramp*sqrt(max(0.,ramp))*(1.-circleWeight)*.3;
 if(edgeBand>.0001){
  vec2 edgeDist=vec2(min(uv.x,1.-uv.x)*aspect,min(uv.y,1.-uv.y));
  vec2 weight=1.-smoothstep(vec2(0.),vec2(mix(.275,.291667,p)*.54),edgeDist);
  vec2 signToEdge=vec2(uv.x<.5?-1.:1.,uv.y<.5?-1.:1.);
  vec2 normal=normalize(signToEdge*weight*sqrt(max(vec2(0.),weight))+radial*.001);
  vec2 side=vec2(-normal.y,normal.x);
  float arcAngle=atan(pos.y,pos.x)*2.4+(uv.x-uv.y)*3.2;
  float flow=uTime*.72;
  float wave=sin(arcAngle*2.2-flow*1.15)*.6+cos(arcAngle*3.9+flow*.85)*.4;
  float phase=vpInward*18.+wave*2.1+sin(arcAngle*5.2-flow*1.4)*1.1;
  edgeFlute=sin(phase)*.65+cos(phase*1.9+flow)*.35;
  edgeDisp=(normal*(.048+.032*edgeFlute)+side*(.036*wave+.018*cos(phase)))*edgeBand;
  edgeRefract=normalize(normal+side*wave*.65)*edgeBand*.85;
 }
 float edge=1.-smoothstep(0.,.54,inward);
 float arc=1.-sqrt(max(.0001,1.-edge*edge));
 float lip=1.-smoothstep(0.,.24,inward);
 float fold=1.-sqrt(max(.0001,1.-lip*lip));
 float dome=mix(edge*mix(sqrt(max(0.,edge)),edge,.3),arc,.62)*rimDistortion;
 float rim=mix(lip*mix(1.,sqrt(max(0.,lip)),.9),fold,.68)*rimDistortion;
 float circleRatio=1.-circleInward;
 float body=(1.-sqrt(max(.001,1.-circleRatio*circleRatio*.78)))*rimDistortion;
 float scale=1.+(.28+body*.36)*distortion;
 vec2 lens=radial*(r*scale-dome*.54-rim*.52);
 lens+=tangent*(2.*radial.x*radial.y)*(dome*.06+rim*.09);
 lens-=edgeDisp;
 lens-=transitionDisp/halfDomain;
 lens.y+=.14*distortion;
 vec2 sampleUv=lens*.5+.5;
 float domainAspect=halfDomain.x/halfDomain.y;
 float trailBlur=clamp(turbulence*trailInfluence,0.,1.5);
 float trailWeight=clamp(trailBlur*.45,0.,.85);
 float totalDome=dome+edgeBand*.95+trailWeight*.48;
 float totalLip=rim+edgeBand*(.45+.35*abs(edgeFlute))+trailWeight*.25;
 vec2 safeTrailDir=refractDir/max(length(refractDir),.0001);
 vec2 opticalDirection=radial*(dome+rim+.001)+edgeRefract+safeTrailDir*trailWeight*.65;
 vec2 chromaDir=opticalDirection/max(length(opticalDirection),.0001);
 float chroma=(totalDome*.5+totalLip*.8)*.0016+transitionChroma;
 float lod=clamp((totalDome*.85+totalLip*1.35)*1.6,0.,2.);
 vec3 color;
 color.r=footage(sampleUv+chromaDir*chroma,domainAspect,lod).r;
 color.g=footage(sampleUv,domainAspect,lod).g;
 color.b=footage(sampleUv-chromaDir*chroma,domainAspect,lod).b;
 float facing=max(0.,dot(radial,vec2(.6,-.8)));
 float light=.55+.45*facing*facing;
 color+=vec3(.94,.97,1.)*(arc*arc*.075+fold*fold*fold*.11)*rimDistortion*light;
 color+=vec3(.92,.96,1.)*(.5+.5*edgeFlute)*edgeBand*mix(1.,sqrt(max(0.,edgeBand)),.6)*.085;
 // Fine meniscus highlight and a purple lower rim, without an opaque border.
 float meniscus=exp(-abs(sd)*uRes.y*.58)*distortion;
 color+=mix(vec3(.27,.10,.45),vec3(.7,.88,.94),1.-smoothstep(-.9,.2,radial.y))*meniscus*.25;
 color+=vec3(.92,.96,1.)*min(caustic,1.)*trailInfluence*length(disp)*1.74;
 fragColor=vec4(mix(background,color,mask),1.);
}`;
function compile(type,src){const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;}
function program(fs){const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
let main;
try {main=program(fragment);}catch(e){fail(e.message);return;}
const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
const uniforms=new Map();
function u(p,name){if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(p,name));return uniforms.get(name);}
function use(p){gl.useProgram(p);const a=gl.getAttribLocation(p,'aPosition');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);}
function texture(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([12,12,20,255]));return t;}
function bind(t,n){gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,t);}
const videoTextures=[texture(),texture()];
const videos=[$('video0'),$('video1')];
let paused=false,width=0,height=0,titleShift=58;
let effect='orb',portalWheelDirection=0;
let targetProgress=0,progress=0;
const zoom={value:0,velocity:0,target:0,elastic:0,tailAge:-1,tailArmed:false};
let last=0,time=0,energy=0,lastInput=0,ready=false;
let transition=0,transitionStart=-1,sceneMix=0,sceneFrom=0,sceneTo=0,nextSceneTime=3;
const pointer={x:0,y:0,active:false};
const trail=new Float32Array(6*4);for(let i=0;i<6;i++)trail[i*4+2]=1;
let smoothedSpeed=0;
const lastVideoTimes=[-1,-1];
let frameCount=0,lastDiagnostic=0,lastUiProgress=-1;

function resize(){
 width=stage.clientWidth;height=stage.clientHeight;
 const ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2000000/(width*height)));
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 titleShift=(28+$('reveal').offsetHeight)*.5;
 updateScroll();
}
function updateScroll(){
 const scrollFraction=Math.max(0,Math.min(1,scrollY/Math.max(1,$('track').offsetHeight-height)));
 targetProgress=effect==='portal'?portalProgress(scrollFraction*(1+PORTAL_REVEAL_END)):scrollFraction;
 aimZoomMotion(zoom,targetProgress);
}
function requestZoom(target){
 aimZoomMotion(zoom,target);
 const scrollFraction=effect==='portal'?portalTravel(target)/(1+PORTAL_REVEAL_END):target;
 scrollTo({top:scrollFraction*Math.max(1,$('track').offsetHeight-height),behavior:'instant'});
}
function selectEffect(next){
 effect=next;
 document.body.dataset.effect=effect;
 $('effectOrb').setAttribute('aria-pressed',String(effect==='orb'));
 $('effectPortal').setAttribute('aria-pressed',String(effect==='portal'));
 // Extend only the appearance segment; later segments keep their pixel distances.
 $('track').style.height=effect==='portal'?`${100+160*(1+PORTAL_REVEAL_END)}vh`:'200vh';
 $('scene').hidden=effect==='portal';
 $('return').textContent=effect==='portal'?'返回第一画面 ↑':'收回水珠 ↑';
 $('subtitle').textContent=effect==='portal'?'穿过水球，进入另一场雨。':'从一滴水，进入一个世界。';
 Object.assign(zoom,{value:0,velocity:0,target:0,elastic:0,tailAge:-1,tailArmed:false});
 progress=targetProgress=0;lastUiProgress=-1;
 portalWheelDirection=0;
 transition=0;transitionStart=-1;sceneMix=sceneFrom=sceneTo=0;nextSceneTime=time+3;
 scrollTo({top:0,behavior:'instant'});
}
$('effectOrb').addEventListener('click',()=>selectEffect('orb'));
$('effectPortal').addEventListener('click',()=>selectEffect('portal'));
addEventListener('resize',resize);addEventListener('scroll',updateScroll,{passive:true});
stage.addEventListener('wheel',e=>{
 if(e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
 e.preventDefault();
 const direction=e.deltaY>0?1:-1;
 if(effect==='portal'){
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
  const target=portalWheelTarget(zoom.target,zoom.value,e.deltaY*unit,height,portalWheelDirection);
  portalWheelDirection=direction;
  requestZoom(target);
 }else requestZoom(direction>0?1:0);
},{passive:false});
stage.addEventListener('pointermove',e=>{
 if(e.target.closest('button,a'))return;
 pointer.x=(e.clientX-width*.5)/height;pointer.y=(e.clientY-height*.5)/height;
 pointer.active=true;
 if(!ready)return;
 if(!lastInput){for(let i=0;i<6;i++){trail[i*4]=pointer.x;trail[i*4+1]=pointer.y;}}
 lastInput=time;
},{passive:true});
stage.addEventListener('pointerleave',()=>{pointer.active=false;lastInput=0;});
function changeScene(){if(!ready||transitionStart>=0)return;sceneFrom=sceneMix;sceneTo=sceneMix<.5?1:0;transitionStart=time;}
$('scene').addEventListener('click',changeScene);
$('pause').addEventListener('click',()=>{
 paused=!paused;
 videos.forEach(v=>paused?v.pause():v.play().catch(()=>{}));
 $('pause').textContent=paused?'继续画面':'暂停画面';$('pause').setAttribute('aria-pressed',String(paused));
});
$('return').addEventListener('click',()=>requestZoom(0));
addEventListener('keydown',e=>{if(e.key==='Escape')requestZoom(0);});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('图形上下文已丢失，请刷新重试。');});
videos.forEach(v=>{v.muted=true;v.addEventListener('error',()=>fail('雨夜视频解码失败。'));v.play().catch(()=>{$('loading').textContent='点击画面，播放雨夜光影';});});
stage.addEventListener('pointerdown',()=>{if(!paused)videos.forEach(v=>v.play().catch(()=>{}));},{passive:true});

function frame(ms){
 const dt=Math.min(.1,last?(ms-last)/1000:.016);last=ms;time+=dt;
 if(reduced){zoom.value=zoom.target;zoom.velocity=zoom.elastic=0;zoom.tailAge=-1;zoom.tailArmed=false;}
 else stepZoomMotion(zoom,dt,effect==='portal'?2.4:1);
 progress=zoom.value;
 let speed=0;
 for(let i=0;i<6;i++){
  const j=i*4,px=i?trail[j-4]:pointer.x,py=i?trail[j-3]:pointer.y;
  const rate=effect==='portal'?(i?22-i*2:32):(i?14-i*1.6:18);
  const gain=1.-Math.exp(-rate*dt);
  const dx=(px-trail[j])*gain,dy=(py-trail[j+1])*gain;
  trail[j]+=dx;trail[j+1]+=dy;
  const distance=Math.hypot(dx,dy);
  if(distance>.00002){trail[j+2]=dx/distance;trail[j+3]=dy/distance;}
  if(i===0)speed=distance/dt;
 }
 smoothedSpeed+=(Math.min(1.5,speed*1080/850)-smoothedSpeed)*(1.-Math.exp(-7.67*dt));
 const targetEnergy=pointer.active?Math.min(1.,.35+smoothedSpeed*.9):0;
 const energyRate=targetEnergy>energy?(effect==='portal'?14:10):3.2;
 energy+=(targetEnergy-energy)*(1.-Math.exp(-energyRate*dt));
 if(reduced)energy=0;
 if(effect==='orb'&&ready&&!paused&&!reduced&&transitionStart<0&&time>=nextSceneTime)changeScene();
 if(transitionStart>=0){
  if(paused)transitionStart+=dt;
  const elapsed=Math.min(1,(time-transitionStart)/2.8);
  transition=1.-Math.pow(1.-elapsed,3.2);sceneMix=sceneFrom+(sceneTo-sceneFrom)*transition;
  if(elapsed>=1){transitionStart=-1;transition=0;nextSceneTime=time+3;}
 }
 for(let i=0;i<2;i++){
  const v=videos[i];if(v.readyState>=2&&lastVideoTimes[i]!==v.currentTime){
   bind(videoTextures[i],i);
   if(lastVideoTimes[i]<0){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,6);
   }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,v);
   gl.generateMipmap(gl.TEXTURE_2D);
   lastVideoTimes[i]=v.currentTime;
  }
 }
 if(!ready&&videos.every(v=>v.readyState>=2)){ready=true;nextSceneTime=time+3;stage.dataset.loaded='true';}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);use(main);
 bind(videoTextures[0],0);bind(videoTextures[1],1);
 gl.uniform1i(u(main,'uVideo0'),0);gl.uniform1i(u(main,'uVideo1'),1);
 gl.uniform2f(u(main,'uRes'),canvas.width,canvas.height);
 const portal=portalGeometry(progress);
 const opticalProgress=effect==='portal'?portal.expand:progress;
 gl.uniform1f(u(main,'uTime'),time);gl.uniform1f(u(main,'uProgress'),opticalProgress);gl.uniform1f(u(main,'uEnergy'),energy);
 gl.uniform1f(u(main,'uEffect'),effect==='portal'?1:0);gl.uniform1f(u(main,'uPortalReveal'),portal.reveal);
 gl.uniform1f(u(main,'uOrbElastic'),zoom.elastic);
 gl.uniform1f(u(main,'uSpeed'),smoothedSpeed);gl.uniform2f(u(main,'uScenes'),sceneFrom,sceneTo);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(let i=0;i<6;i++){minX=Math.min(minX,trail[i*4]);maxX=Math.max(maxX,trail[i*4]);minY=Math.min(minY,trail[i*4+1]);maxY=Math.max(maxY,trail[i*4+1]);}
 gl.uniform4f(u(main,'uTrailBounds'),minX-.3,minY-.3,maxX+.3,maxY+.3);
 gl.uniform1f(u(main,'uMix'),sceneMix);gl.uniform1f(u(main,'uTransition'),transition);gl.uniform4fv(u(main,'uTrail[0]'),trail);
 gl.drawArrays(gl.TRIANGLES,0,6);
 if(Math.abs(progress-lastUiProgress)>.0001){
  const copyProgress=Math.max(0,Math.min(1,(opticalProgress-.04)/.88));
  const copySmooth=copyProgress*copyProgress*(3-2*copyProgress);
  const reveal=1.-Math.pow(1.-copySmooth,3);
  $('title').style.transform=`translateY(calc(-50% - ${reveal*titleShift}px))`;
  $('reveal').style.opacity=String(reveal);$('reveal').style.transform=`translateY(${(1-reveal)*10}px)`;
  $('reveal').style.filter=`blur(${(1-reveal)*10}px)`;
  $('reveal').inert=reveal<.7;
  if(effect==='portal'){
   const opening=portal.reveal<.5;
   $('heading').textContent=opening?'Tokyo / 01':'Tokyo / 02';
   $('heading').style.opacity=String(opening?Math.max(0,1-portal.reveal/.45):Math.max(0,(portal.reveal-.55)/.45));
   $('mode').textContent=progress<.01?'01 / 第一画面':progress<PORTAL_REVEAL_END?'02 / 水球出现':progress<PORTAL_HOLD_END?'03 / 水球停驻':progress<.99?'04 / 进入第二画面':'05 / 第二画面';
   $('cueText').textContent=progress<PORTAL_REVEAL_END?'下滑，在中央打开另一页':'继续下滑，进入下一画面';
   $('cue').style.opacity=String(1.-Math.max(0,Math.min(1,(progress-PORTAL_HOLD_END)/.2)));
  }else{
   $('heading').textContent='Genie 4';$('heading').style.opacity='1';
   $('mode').textContent=progress<.1?'01 / 球面折射':progress<.94?'02 / 水珠展开':'03 / 沉浸水波';
   $('cueText').textContent='向下滚动，进入其中';
   $('cue').style.opacity=String(1.-Math.min(1,progress*4));
  }
  $('bar').style.width=`${progress*100}%`;$('progress').textContent=String(Math.round(progress*100)).padStart(3,'0');
  lastUiProgress=progress;
 }
 frameCount++;
 if(debug&&ms-lastDiagnostic>400){
  $('diagnostics').textContent=`WebGL2 ${canvas.width} × ${canvas.height}\n${effect==='portal'?'Clear page A / sphere page B':'Gaussian 19-tap · LOD 4–5.1'} · ${videos[0].videoWidth}p wide\nready ${ready} · frame ${frameCount}\nzoom ${progress.toFixed(3)} → ${zoom.target.toFixed(2)} · elastic ${(zoom.elastic*100).toFixed(2)}%\nportal reveal ${portal.reveal.toFixed(2)} / expand ${opticalProgress.toFixed(2)}\nenergy ${energy.toFixed(3)} · scene ${sceneMix.toFixed(2)}\nGL ${gl.getError()===gl.NO_ERROR?'OK':'ERROR'}`;lastDiagnostic=ms;
 }
 requestAnimationFrame(frame);
}
selectEffect(initialEffect);resize();requestAnimationFrame(frame);
})();
