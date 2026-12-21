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
  const cockpit=new THREE.Group();
  camera.add(cockpit);
  const cockpitMat=new THREE.MeshBasicMaterial({color:0x173d59});
  const cockpitTrim=new THREE.MeshBasicMaterial({color:0xffc84a});
  function cockpitBar(a,b,r,material=cockpitMat) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),material);
    mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());cockpit.add(mesh);
  }
  cockpitBar([-1.25,-.2,-2.35],[-.75,1.25,-2.35],.028);
  cockpitBar([1.25,-.2,-2.35],[.75,1.25,-2.35],.028);
  const dash=new THREE.Mesh(new THREE.BoxGeometry(2.6,.68,.52),new THREE.MeshBasicMaterial({color:0x102b43}));dash.position.set(0,-1.04,-1.86);cockpit.add(dash);
  const gaugeMat=new THREE.MeshBasicMaterial({color:0x62f4dc});
  for(const [x,y,r] of [[-.73,-1.04,.21],[-.25,-1.04,.16],[.2,-1.04,.16],[.7,-1.04,.2]]){
    const gauge=new THREE.Mesh(new THREE.CircleGeometry(r,24),gaugeMat);gauge.position.set(x,y,-1.64);cockpit.add(gauge);
    cockpitBar([x,y,-1.62],[x+r*.48,y+r*.54,-1.6],.012,cockpitTrim);
  }
  for(const x of [-.94,-.63,-.31,0,.31,.63,.94]) cockpitBar([x,-.72,-1.58],[x,-.64,-1.58],.012,cockpitTrim);
  cockpitBar([-.48,-.35,-2.14],[-.31,-.1,-2.14],.035);
  cockpitBar([.48,-.35,-2.14],[.31,-.1,-2.14],.035);
  cockpit.visible=false;
  const query=new URLSearchParams(location.search);
  const seed=Number(query.get('seed')||7)||7;
  const requestedShot=query.get('shot');
  const shot=['cover','title','play','plane','rings','landing','cockpit','crisis','level1','level2','level3'].includes(requestedShot) ? requestedShot : null;
  const state={
    mode:shot==='title'||shot==='cover'?'title':shot?'play':'title',shot,
    level:shot==='level3'||shot==='landing'?2:shot==='level2'||shot==='rings'?1:0,
    score:shot?220:0,next:shot==='rings'?1:0,streak:shot?2:0,
    position:new THREE.Vector3(0,shot==='landing'?15:shot==='rings'?69:shot?94:82,shot==='landing'?-2715:shot==='rings'?-385:shot==='level2'?-500:shot==='level3'?-735:shot==='play'?-190:72),
    speed:shot?57:34,heading:0,pitch:shot?0:0,bank:0,throttle:shot?.78:.45,gear:shot==='landing'?1:0,
    controls:{pitch:0,bank:0,throttle:shot?.78:.45},time:84,clock:0,dt:0,stall:false,brake:false,boost:false,
    feedback:'',feedbackAge:10,lastHit:true,courseDone:shot==='landing',cameraMode:shot==='cockpit'?'cockpit':'chase',fuel:shot==='crisis'?12:100,hull:shot==='crisis'?68:100,verticalSpeed:0,wind:0,
    choice:shot==='crisis'?{type:'fuel',remaining:8}:null,choiceClock:0,choiceIndex:0,stormTime:0
  };
  let terrain,updateSky,plane,gateUpdate,streaks;
  state.time=levels[state.level].time;
  function buildWorld(index) {
    if (streaks) camera.remove(streaks.lines);
    scene=new THREE.Scene();
    scene.add(camera);
    const current=levels[index];
    const preview=['cover','title','play','plane','rings','landing','cockpit','crisis','level1','level2','level3'].includes(state.shot);
    const visualIndex=index;
    const palette=levels[visualIndex];
    scene.background=new THREE.Color(palette.sky[0]);
    renderer.setClearColor(new THREE.Color(palette.sky[0]),1);
    const terrainLevel=preview ? {...palette,path:current.path,gates:current.gates,strip:current.strip} : current;
    terrain=buildTerrain(scene,terrainLevel,visualIndex,seed,preview);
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
    if (state.shot==='title'||state.shot==='cover') {
      state.position.set(state.shot==='cover'?14:0,state.shot==='cover'?105:84,state.shot==='cover'?-135:160);
      state.speed=28;
      state.heading=.06+Math.sin(state.clock*.07)*(state.shot==='cover'?.02:.1);
      state.pitch=.03;
      state.bank=state.shot==='cover'?.08+Math.sin(state.clock*.28)*.025:Math.sin(state.clock*.28)*.16;
      state.gear=1;
    } else if (state.shot==='plane') {
      const gate=current.gates[0];
      state.position.set(gate.east+7+Math.sin(state.clock*.12)*1.4,gate.alt+5+Math.sin(state.clock*.42)*.8,-175);
      state.next=0;state.heading=.055;state.bank=.07;state.pitch=.012;state.speed=59;state.throttle=.78;state.controls.throttle=.78;state.gear=1;
    } else if (state.shot==='play'||state.shot==='level1') {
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
    } else if (state.shot==='cockpit') {
      const gate=current.gates[0];
      state.position.set(gate.east+5+Math.sin(state.clock*.12)*2,gate.alt+7+Math.sin(state.clock*.32)*1.5,-170);
      state.next=0;
      state.heading=.055+Math.sin(state.clock*.16)*.018;
      state.bank=.08+Math.sin(state.clock*.38)*.025;
      state.pitch=.012;
      state.speed=59;
      state.throttle=.78;
      state.controls.throttle=.78;
      state.gear=0;
    } else if (state.shot==='level3') {
      const gate=current.gates[2];
      state.position.set(gate.east+8,gate.alt+12,-gate.distance+85);
      state.next=2;state.heading=.05;state.bank=.08;state.pitch=.01;state.speed=59;state.throttle=.78;state.controls.throttle=.78;
    } else if (state.shot==='level2') {
      const gate=current.gates[1];
      state.position.set(gate.east+7,gate.alt+6,-gate.distance+95);
      state.next=1;state.heading=.08;state.bank=.08;state.pitch=.012;state.speed=61;state.throttle=.8;state.controls.throttle=.8;
    } else if (state.shot==='crisis') {
      const gate=current.gates[1];
      state.position.set(gate.east+7,gate.alt+5,-gate.distance+105);
      state.next=1;state.heading=.13;state.bank=-.34;state.pitch=.018;state.speed=64;state.throttle=.52;state.controls.throttle=.52;state.fuel=12;state.hull=68;
    }
    state.time=current.time-(state.clock%18);
    state.distance=-state.position.z;
  }
  function follow(dt) {
    const forward=new THREE.Vector3(Math.sin(state.heading),state.pitch*.45,-Math.cos(state.heading));
    const isCockpit=state.cameraMode==='cockpit';
    cockpit.visible=isCockpit;
    plane.root.visible=!isCockpit;
    if (state.shot==='cover' && !isCockpit) {
      const right=new THREE.Vector3(Math.cos(state.heading),0,Math.sin(state.heading));
      camera.position.copy(state.position).addScaledVector(forward,19.5).addScaledVector(right,5.5);
      camera.position.y+=7.5;
      const viewDirection=state.position.clone().add(new THREE.Vector3(0,1.5,0)).sub(camera.position).normalize();
      const cameraRight=new THREE.Vector3().crossVectors(viewDirection,new THREE.Vector3(0,1,0)).normalize();
      look.copy(state.position).add(new THREE.Vector3(0,1.25,0)).addScaledVector(cameraRight,-3);
    } else if (isCockpit) {
      camera.position.copy(state.position).add(new THREE.Vector3(0,3.05,0)).addScaledVector(forward,1.35);
      const direction=new THREE.Vector3(Math.sin(state.heading),state.pitch*.45,-Math.cos(state.heading));
      look.copy(camera.position).addScaledVector(direction,60);
    } else {
      const closeShot=state.shot==='plane'?14.8:state.shot==='level1'||state.shot==='level2'||state.shot==='level3'||state.shot==='play'?17.2:state.shot==='crisis'?19:state.shot?24:20;
      const closeHeight=state.shot==='plane'?7.5:state.shot==='level1'||state.shot==='level2'||state.shot==='level3'||state.shot==='play'?12.2:state.shot==='crisis'?8.5:state.shot?10.5:12.5;
      const lookAhead=state.shot==='plane'?3.5:state.shot==='level1'||state.shot==='level2'||state.shot==='level3'||state.shot==='play'?12:state.shot==='crisis'?28:state.shot?38:19;
      const behind=new THREE.Vector3(-forward.x*closeShot,-forward.y*closeShot+closeHeight,-forward.z*closeShot);
      target.copy(state.position).add(behind);
      if (state.shot) camera.position.copy(target);
      else camera.position.lerp(target,1-Math.exp(-dt*4.2));
      const horizon=new THREE.Vector3(Math.sin(state.heading),state.pitch*.18,-Math.cos(state.heading));
      look.copy(state.position).add(new THREE.Vector3(0,state.shot==='plane'?.5:state.shot==='level1'||state.shot==='level2'||state.shot==='level3'||state.shot==='play'?1.2:state.shot?2.1:1.2,0)).addScaledVector(horizon,lookAhead);
    }
    camera.lookAt(look);
    camera.rotation.z += -state.bank*.27;
    const targetFov=state.shot==='plane'?50:state.shot==='cover'?54:58+state.speed*.07+(state.boost?12:0)+(state.brake?-2:0);
    camera.fov += (targetFov-camera.fov)*(1-Math.exp(-dt*3));
    camera.updateProjectionMatrix();
    plane.root.position.copy(state.position);
    plane.root.rotation.set(state.pitch,state.heading,state.bank*.72,'YXZ');
    plane.animate(state.clock,state.speed,state.gear);
    const ground=terrain(state.position.x,-state.position.z);
    if (!isCockpit) camera.position.y=Math.max(camera.position.y,ground+9);
  }
  function step(dt) {
    state.dt=Math.min(dt,.05);
    if (state.mode==='play' && !paused) {
      if (state.shot) {
        state.clock+=state.dt;
        refreshShot();
        if(state.shot==='crisis'&&state.choice) state.choice.remaining=8-(state.clock%8);
      } else {
        if (heldKeys.has('shift') || heldKeys.has('r')) state.controls.throttle=clamp(state.controls.throttle+state.dt*.48,0,1);
        if (heldKeys.has('control') || heldKeys.has('f')) state.controls.throttle=clamp(state.controls.throttle-state.dt*.48,0,1);
        Mail.flight(state,scene);
        state.clock+=state.dt;
        state.fuel=Math.max(0,state.fuel-state.dt*(.3+state.throttle*.65+(state.boost?2.2:0)));
        if (state.fuel<=0) { state.controls.throttle=0;state.speed=Math.max(17,state.speed-state.dt*2); }
        state.wind=Math.sin(state.clock*.31+state.level)*levels[state.level].wind+(state.stormTime>0?Math.sin(state.clock*8)*7:0);
        if (state.stormTime>0) { state.stormTime=Math.max(0,state.stormTime-state.dt);state.bank+=Math.sin(state.clock*9)*state.dt*.7;state.position.y+=Math.sin(state.clock*13)*state.dt*1.6; }
        state.choiceClock+=state.dt;
        if (!state.choice && state.choiceClock>20 && state.choiceIndex<2) openChoice(state.choiceIndex++===0?'storm':'fuel');
        if (state.choice) { state.choice.remaining-=state.dt;if(state.choice.remaining<=0) choose(2); }
      }
      state.feedbackAge+=state.dt;
    } else if (state.shot && state.mode!=='title') {
      refreshShot();
    }
    if (state.mode==='title') {
      state.clock+=state.dt;
      refreshShot();
      if(!state.shot) state.position.x=Math.sin(state.clock*.07)*6;
    } else if (!state.shot && state.mode!=='play') state.clock+=state.dt;
    gateUpdate(state,state.clock);
    terrain.update(state.clock);
    streaks(state.clock,state.speed);
    follow(state.dt||.016);
    updateSky(state.clock,camera,plane.root);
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
    state.fuel=100;state.hull=100;state.choice=null;state.choiceIndex=0;state.choiceClock=0;state.stormTime=0;state.cameraMode='chase';
    Mail.audio.unlock();Mail.audio.click();
  }
  function home() { state.mode='title';state.shot=null;state.position.set(0,84,72);state.level=0;state.score=0;state.next=0; }
  function pause() { if (state.mode==='play') paused=!paused; }
  function mute() { document.body.classList.toggle('silent',Mail.audio.mute()); }
  function openChoice(type) { state.choice={type,remaining:9}; }
  function choose(option) {
    if (!state.choice) return;
    const type=state.choice.type;
    if (type==='storm' && option===1) { state.score+=300;state.fuel=Math.max(0,state.fuel-15);state.stormTime=9;state.feedback='STORM SHORTCUT  +300'; }
    else if (type==='fuel' && option===1) { state.score=Math.max(0,state.score-200);state.fuel=Math.min(100,state.fuel+38);state.feedback='MAIL DROP  −200 · FUEL +38'; }
    else state.feedback=type==='storm'?'SAFE ROUTE':'PRESS ON';
    state.feedbackAge=0;state.choice=null;state.choiceClock=0;
  }
  function key(event,down) {
    const key=event.key.toLowerCase();
    if (['w','s','a','d','r','f','shift','control',' ','b','g','p','m','enter','c','1','2'].includes(key)) event.preventDefault();
    if (!down) { heldKeys.delete(key); return; }
    heldKeys.add(key);
    Mail.audio.unlock();
    if (key==='enter') {
      if (state.mode==='title' || state.mode==='crash' || state.mode==='victory') reset(true);
      else if (state.mode==='clear') reset(false);
    } else if (key==='p') pause();
    else if (key==='m') mute();
    else if (key==='c' && state.mode==='play') state.cameraMode=state.cameraMode==='chase'?'cockpit':'chase';
    else if ((key==='1'||key==='2') && state.mode==='play') choose(Number(key));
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
  window.__game={state,step,render,start:reset,home,mute,pause,choose};
  requestAnimationFrame(frame);
})();
