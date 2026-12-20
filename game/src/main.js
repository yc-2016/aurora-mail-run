(() => {
  const {levels,skyWorld,buildTerrain,planeModel,course,slipstream,clamp}=Mail;
  const canvas=document.getElementById('world');
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  } catch {
    document.getElementById('fallback').hidden=false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setSize(innerWidth,innerHeight,false);
  renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  let scene=new THREE.Scene();
  scene.matrixAutoUpdate=true;
  const camera=new THREE.PerspectiveCamera(61,innerWidth/innerHeight,.11,9000);
  camera.position.set(0,34,73);
  const query=new URLSearchParams(location.search);
  const seed=Number(query.get('seed')||7)||7;
  const requestedShot=query.get('shot');
  const shot=['title','play','rings','landing'].includes(requestedShot) ? requestedShot : null;
  const state={
    mode:shot==='title'?'title':shot?'play':'title',shot,
    level:shot==='landing'?2:shot==='rings'?1:shot==='play'?1:0,
    score:shot?220:0,next:shot==='rings'?1:0,streak:shot?2:0,
    position:new THREE.Vector3(0,shot==='landing'?15:shot==='rings'?69:shot?94:82,shot==='landing'?-2715:shot==='rings'?-385:shot==='play'?-190:72),
    speed:shot?57:34,heading:0,pitch:shot?0:0,bank:0,throttle:shot?.78:.45,gear:shot==='landing'?1:0,
    controls:{pitch:0,bank:0,throttle:shot?.78:.45},time:84,clock:0,dt:0,stall:false,brake:false,boost:false,
    feedback:'',feedbackAge:10,lastHit:true,courseDone:shot==='landing'
  };
  let terrain,updateSky,plane,gateUpdate,streaks;
  state.time=levels[state.level].time;
  function buildWorld(index) {
    if (streaks) camera.remove(streaks.lines);
    scene=new THREE.Scene();
    const current=levels[index];
    const preview=state.shot==='play' || state.shot==='rings' || state.shot==='landing';
    const visualIndex=preview ? 0 : index;
    const palette=levels[visualIndex];
    const terrainLevel=preview ? {...palette,path:current.path,gates:current.gates,strip:current.strip} : current;
    terrain=buildTerrain(scene,terrainLevel,visualIndex,seed);
    state.terrain=terrain;
    updateSky=skyWorld(scene,palette,visualIndex,seed);
    plane=planeModel(scene);
    gateUpdate=course(scene,current);
    streaks=slipstream(camera,seed+99);
  }
  buildWorld(state.level);
  if (state.shot) refreshShot();
  else state.distance=-state.position.z;
  const target=new THREE.Vector3();
  const look=new THREE.Vector3();
  let last=performance.now(),paused=false;
  const heldKeys=new Set();
  function refreshShot() {
    if (!state.shot) return;
    const current=levels[state.level];
    if (state.shot==='title') {
      state.position.set(0,84,160);
      state.speed=28;
      state.heading=.06+Math.sin(state.clock*.07)*.1;
      state.pitch=.03;
      state.bank=Math.sin(state.clock*.28)*.16;
    } else if (state.shot==='play') {
      const gate=current.gates[0];
      state.position.set(gate.east+7+Math.sin(state.clock*.12)*3,gate.alt+5+Math.sin(state.clock*.42)*2,-170);
      state.next=0;
      state.heading=.055+Math.sin(state.clock*.16)*.018;
      state.bank=.105+Math.sin(state.clock*.38)*.035;
      state.pitch=.012;
      state.speed=59;
      state.throttle=.78;
      state.controls.throttle=.78;
      state.gear=0;
    } else if (state.shot==='rings') {
      const gate=current.gates[1];
      state.position.set(gate.east+7+Math.sin(state.clock*.17)*3,gate.alt+4+Math.sin(state.clock*.38)*2,-315);
      state.next=1;
      state.heading=.13+Math.sin(state.clock*.12)*.018;
      state.bank=-.34+Math.sin(state.clock*.48)*.045;
      state.pitch=.018;
      state.speed=64;
      state.throttle=.84;
      state.controls.throttle=.84;
      state.gear=0;
    } else if (state.shot==='landing') {
      state.position.set(Math.sin(state.clock*.08)*2,17+Math.sin(state.clock*.22)*.5,-current.strip+285);
      state.next=current.gates.length;
      state.heading=.008+Math.sin(state.clock*.08)*.008;
      state.pitch=-.012;
      state.bank=Math.sin(state.clock*.2)*.025;
      state.speed=43;
      state.throttle=.38;
      state.controls.throttle=.38;
      state.gear=1;
      state.courseDone=true;
    }
    state.time=current.time-(state.clock%18);
    state.distance=-state.position.z;
  }
  function follow(dt) {
    const forward=new THREE.Vector3(Math.sin(state.heading),state.pitch*.45,-Math.cos(state.heading));
    const chaseDistance=state.shot ? 30 : 42;
    const chaseHeight=state.shot ? 13 : 20;
    const behind=new THREE.Vector3(-forward.x*chaseDistance,-forward.y*chaseDistance+chaseHeight,-forward.z*chaseDistance);
    target.copy(state.position).add(behind);
    if (state.shot) camera.position.copy(target);
    else camera.position.lerp(target,1-Math.exp(-dt*4.2));
    const horizon=new THREE.Vector3(Math.sin(state.heading),state.pitch*.18,-Math.cos(state.heading));
    look.copy(state.position).addScaledVector(horizon,58);
    camera.lookAt(look);
    camera.rotation.z += -state.bank*.27;
    camera.fov += ((58+state.speed*.07+(state.boost?12:0)+(state.brake?-2:0))-camera.fov)*(1-Math.exp(-dt*3));
    camera.updateProjectionMatrix();
    plane.root.position.copy(state.position);
    plane.root.rotation.set(state.pitch,state.heading,state.bank*.72,'YXZ');
    plane.animate(state.clock,state.speed,state.gear);
    const ground=terrain(state.position.x,-state.position.z);
    camera.position.y=Math.max(camera.position.y,ground+9);
  }
  function step(dt) {
    state.dt=Math.min(dt,.05);
    if (state.mode==='play' && !paused) {
      if (state.shot) {
        state.clock+=state.dt;
        refreshShot();
      } else {
        if (heldKeys.has('shift') || heldKeys.has('r')) state.controls.throttle=clamp(state.controls.throttle+state.dt*.48,0,1);
        if (heldKeys.has('control') || heldKeys.has('f')) state.controls.throttle=clamp(state.controls.throttle-state.dt*.48,0,1);
        Mail.flight(state,scene);
        state.clock+=state.dt;
      }
      state.feedbackAge+=state.dt;
      updateSky(state.clock,camera,plane.root);
    } else if (state.shot && state.mode!=='title') {
      refreshShot();
    }
    if (state.mode==='title') {
      state.clock+=state.dt;
      refreshShot();
      state.position.x=Math.sin(state.clock*.07)*6;
    } else if (!state.shot && state.mode!=='play') state.clock+=state.dt;
    gateUpdate(state,state.clock);
    streaks(state.clock,state.speed);
    follow(state.dt||.016);
    Mail.hud.render(state,levels,paused);
    Mail.audio.mix(state);
  }
  function render() { renderer.render(scene,camera); }
  function frame(now) {
    const dt=(now-last)/1000; last=now;
    step(dt); render();
    requestAnimationFrame(frame);
  }
  function reset(retry=false) {
    const previous=state.level;
    if (state.mode==='clear' && !retry) state.level=Math.min(levels.length-1,state.level+1);
    else if (state.mode==='victory' || state.mode==='crash' || retry) state.level=0;
    const current=levels[state.level];
    if (previous!==state.level) buildWorld(state.level);
    state.mode='play';state.shot=null;state.score=0;state.next=0;state.streak=0;state.position.set(0,88,72);
    state.speed=38;state.heading=0;state.pitch=0;state.bank=0;state.throttle=.58;state.gear=0;state.time=current.time;
    state.controls={pitch:0,bank:0,throttle:.58};state.brake=false;state.boost=false;state.feedback='';state.feedbackAge=10;state.courseDone=false;state.landed=false;
    Mail.audio.unlock();Mail.audio.click();
  }
  function home() { state.mode='title';state.shot=null;state.position.set(0,84,72);state.level=0;state.score=0;state.next=0; }
  function pause() { if (state.mode==='play') paused=!paused; }
  function mute() { document.body.classList.toggle('silent',Mail.audio.mute()); }
  function key(event,down) {
    const key=event.key.toLowerCase();
    if (['w','s','a','d','r','f','shift','control',' ','b','g','p','m','enter'].includes(key)) event.preventDefault();
    if (!down) { heldKeys.delete(key); return; }
    heldKeys.add(key);
    Mail.audio.unlock();
    if (key==='enter') {
      if (state.mode==='title' || state.mode==='crash' || state.mode==='victory') reset(true);
      else if (state.mode==='clear') reset(false);
    } else if (key==='p') pause();
    else if (key==='m') mute();
    else if (key==='g' && state.mode==='play') state.gear=state.gear>.5?0:1;
    else if (key===' ' && state.mode==='play') state.boost=true;
    else if ((key==='control' || key==='f' || key==='b') && state.mode==='play') state.brake=true;
  }
  function held(event) {
    if (state.mode!=='play' || paused) return;
    const key=event.key.toLowerCase();
    if (key==='w') state.controls.pitch=.43;
    if (key==='s') state.controls.pitch=-.43;
    if (key==='a') state.controls.bank=-.95;
    if (key==='d') state.controls.bank=.95;
    if (key==='shift' || key==='r') state.controls.throttle=clamp(state.controls.throttle+.014,0,1);
  }
  function release(event) {
    const key=event.key.toLowerCase();
    if (key==='w' || key==='s') state.controls.pitch=0;
    if (key==='a' || key==='d') state.controls.bank=0;
    if (key===' ') state.boost=false;
    if (key==='control' || key==='f' || key==='b') state.brake=false;
  }
  addEventListener('keydown',event=>{key(event,true);held(event)});
  addEventListener('keyup',release);
  addEventListener('resize',()=>{
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  });
  Mail.hud.setup(levels);
  Mail.hud.render(state,levels,paused);
  window.__game={state,step,render,start:reset,home,mute};
  requestAnimationFrame(frame);
})();
