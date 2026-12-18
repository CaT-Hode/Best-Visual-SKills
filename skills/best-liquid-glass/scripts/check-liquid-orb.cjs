const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');

const assets=path.resolve(__dirname,'../assets/liquid-orb');
const source=fs.readFileSync(path.join(assets,'demo.js'),'utf8');
const html=fs.readFileSync(path.join(assets,'preview.html'),'utf8');
new vm.Script(source);
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);
new vm.Script(scripts[0][1]);
assert.equal(scripts[0][1].trim(),source.trim(),'Embedded renderer must match its editable source');
const videos=[...html.matchAll(/src="data:video\/webm;base64,([^"]+)"/g)];
assert.equal(videos.length,2);
for(const [i,video] of videos.entries()){
  const bytes=Buffer.from(video[1],'base64');
  assert.equal(bytes.subarray(0,4).toString('hex'),'1a45dfa3');
  console.log(`Embedded WebM ${i}: ${bytes.length} bytes (EBML header checked)`);
}
assert(!/__VIDEO_[01]__|__SCRIPT__/.test(html));
assert(!/<script[^>]*src=|<link[^>]*href=|<video[^>]*src="https?:/i.test(html));
process.stdout.write(execFileSync(process.execPath,[path.join(__dirname,'build-liquid-orb.mjs'),'--check'],{encoding:'utf8'}));

// Exercise the actual motion/input helpers without starting WebGL or a browser.
const prefix=source.split('// A small, independent WebGL study.')[0];
const api=vm.runInNewContext(prefix+';({portalGeometry,portalWheelTarget,portalTravel,portalProgress,aimZoomMotion,stepZoomMotion,PORTAL_REVEAL_END,PORTAL_HOLD_END})');
const make=()=>({value:0,velocity:0,target:0,elastic:0,tailAge:-1,tailArmed:false});

for(const fps of [30,60,144]){
  const motion=make(),dt=1/fps;
  api.aimZoomMotion(motion,1);
  let expand99=0,collapse99=0,minElastic=0,minRadius=Infinity;
  const radiusGain=Math.hypot(16/9,1)*.525/.275-1;
  for(let i=0;i<fps*5;i++){
    api.stepZoomMotion(motion,dt);
    assert(motion.value>=0&&motion.value<=1);
    if(!expand99&&motion.value>=.99)expand99=(i+1)*dt;
    assert.equal(motion.elastic,0);
  }
  api.aimZoomMotion(motion,0);
  for(let i=0;i<fps*5;i++){
    api.stepZoomMotion(motion,dt);
    assert(motion.value>=0&&motion.value<=1);
    if(!collapse99&&motion.value<=.01)collapse99=(i+1)*dt;
    minElastic=Math.min(minElastic,motion.elastic);
    assert(motion.elastic<=0);
    const actualRadius=(1+radiusGain*motion.value)*(1+motion.elastic*(1-motion.value)**2);
    minRadius=Math.min(minRadius,actualRadius);
  }
  // Check the visible radius: slightly below rest, then recover, without axis squash.
  assert.equal(motion.value,0);
  assert.equal(motion.elastic,0);
  assert(minElastic>=-.02001&&minElastic<-.019);
  assert(minRadius>.975&&minRadius<.997);
  console.log(JSON.stringify({fps,expand99:+expand99.toFixed(3),collapse99:+collapse99.toFixed(3),actualRadiusDipPercent:+((1-minRadius)*100).toFixed(2)}));
}
{
  const motion=make();
  api.aimZoomMotion(motion,1);
  for(let i=0;i<33;i++)api.stepZoomMotion(motion,1/60);
  const before={...motion};
  api.aimZoomMotion(motion,0);
  assert.equal(motion.value,before.value);
  assert.equal(motion.velocity,before.velocity);
  for(let i=0;i<300;i++){
    api.stepZoomMotion(motion,1/60);
    assert(Number.isFinite(motion.value)&&Number.isFinite(motion.elastic));
  }
  assert.equal(motion.value,0);
}

assert(api.PORTAL_HOLD_END-api.PORTAL_REVEAL_END>0&&api.PORTAL_HOLD_END-api.PORTAL_REVEAL_END<.15);
for(let i=0;i<=1000;i++){
  const progress=i/1000,geometry=api.portalGeometry(progress);
  assert(geometry.reveal>=0&&geometry.reveal<=1&&geometry.expand>=0&&geometry.expand<=1);
  if(progress>=api.PORTAL_REVEAL_END&&progress<=api.PORTAL_HOLD_END){
    assert.equal(geometry.reveal,1);
    assert.equal(geometry.expand,0);
  }
}
assert.equal(api.portalGeometry(0).reveal,0);
assert.equal(api.portalGeometry(1).expand,1);
const first=api.portalWheelTarget(0,0,10000,1000,0);
assert(first>0&&first<api.PORTAL_REVEAL_END);
const second=api.portalWheelTarget(first,first,10000,1000,1);
assert(second>=api.PORTAL_REVEAL_END&&second<=api.PORTAL_HOLD_END);
assert(api.portalWheelTarget(second,second,10000,1000,1)>api.PORTAL_HOLD_END);

// The requested contract doubles emergence travel and protects later expansion.
const close=(a,b)=>assert(Math.abs(a-b)<Number.EPSILON*8);
close(api.portalTravel(api.PORTAL_REVEAL_END),2*api.PORTAL_REVEAL_END);
close(api.portalWheelTarget(0,0,120,1000,0),.05);
close(api.portalWheelTarget(.5,.5,120,1000,1),.6);
for(let i=0;i<=100;i++)close(api.portalProgress(api.portalTravel(i/100)),i/100);
close(api.portalTravel(1)-api.portalTravel(api.PORTAL_HOLD_END),1-api.PORTAL_HOLD_END);
const proportionalError=(api.portalWheelTarget(.1,.1,120,1000,1)-.1)-2*(api.portalWheelTarget(.1,.1,60,1000,1)-.1);
assert(Math.abs(proportionalError)<Number.EPSILON*8);
assert(api.portalWheelTarget(.9,.5,-120,1000,1)<.5);
assert.equal(api.portalWheelTarget(1,1,10000,1000,1),1);
assert.equal(api.portalWheelTarget(0,0,-10000,1000,-1),0);
for(const fps of [30,60,144]){
  const motion=make();
  api.aimZoomMotion(motion,1);
  let arrival=0;
  for(let i=0;i<fps*3;i++){
    api.stepZoomMotion(motion,1/fps,2.4);
    if(!arrival&&motion.value>=.99)arrival=(i+1)/fps;
    assert(motion.value>=0&&motion.value<=1);
  }
  assert(arrival<.8);
  console.log(JSON.stringify({fps,portal99Seconds:+arrival.toFixed(3)}));
}
console.log('PASS: source/preview sync, offline packaging, return-radius dip, continuous reversal and isolated emergence travel. Browser rendering is a separate check.');
