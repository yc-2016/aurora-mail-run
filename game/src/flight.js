(() => {
  const {levels,clamp} = Mail;
  function flight(state,scene) {
    const level=levels[state.level];
    const gate=level.gates[Math.min(state.next,level.gates.length-1)];
    const isShot=state.shot;
    const target=state.courseDone
      ? new THREE.Vector3(0,9,-level.strip-18)
      : new THREE.Vector3(gate.east,gate.alt,-gate.distance);
    const wind=Math.sin(state.clock*.31+state.level)*level.wind;
    const controls=state.controls;
    if (isShot) {
      state.autopilot=true;
      controls.pitch=clamp((target.y-state.position.y)*.002,-.14,.14);
      controls.bank=clamp((target.x-state.position.x)*.007,-.7,.7);
      controls.throttle=state.shot==='landing' ? .38 : .78;
      state.gear=state.shot==='landing' ? 1 : 0;
    }
    state.throttle=controls.throttle;
    const acceleration=(controls.throttle*.76 - state.speed*.009 + (state.boost?2.8:0) - (state.brake?1.6:0));
    state.speed=clamp(state.speed+acceleration*state.dt,17,state.boost?128:92);
    const stall=state.speed<29;
    state.stall=stall;
    state.bank += (controls.bank-state.bank)*state.dt*7.2;
    state.pitch += (controls.pitch-state.pitch)*state.dt*3.9;
    if (!controls.pitch && !isShot) state.pitch += (-state.pitch)*state.dt*.87;
    const headingTurn=Math.sin(state.bank)*state.speed*.019;
    state.heading += headingTurn*state.dt;
    const forward=new THREE.Vector3(Math.sin(state.heading),state.pitch*.55,-Math.cos(state.heading));
    state.position.addScaledVector(forward,state.speed*state.dt);
    state.position.x += wind*state.dt;
    state.position.y += (state.pitch*state.speed*.62 - (stall?.75:0) - state.brake*.1)*state.dt;
    state.position.y=clamp(state.position.y,8,310);
    state.distance=-state.position.z;
    const floor=state.terrain(state.position.x,state.distance);
    state.verticalSpeed=state.pitch*state.speed*.62-(stall?.75:0)-(state.brake?.1:0);
    if (state.position.y<floor+18 && Math.abs(state.bank)>.72 && !(state.scrapeCooldown>0)) {
      state.hull=Math.max(0,state.hull-8);
      state.scrapeCooldown=1.4;
    }
    state.scrapeCooldown=Math.max(0,(state.scrapeCooldown||0)-state.dt);
    const runwayZone=state.level===levels.length-1 && state.courseDone && state.distance>level.strip-80 && state.distance<level.strip+470 && Math.abs(state.position.x)<25;
    if (state.position.y<=floor+7 && !runwayZone) { state.hull=Math.max(0,state.hull-35);crash(state,floor>1?'Clipped the mountain ridge.':'Too low over the water.'); }
    const current=level.gates[state.next];
    if (current && state.position.z < -current.distance+38 && state.position.z > -current.distance-46) {
      const dx=state.position.x-current.east, dy=state.position.y-current.alt;
      const radius=Math.hypot(dx,dy);
      if (radius<level.radius) {
        const center=clamp(1-radius/level.radius,0,1);
        const points=Math.round(115+center*145)*(1+Math.min(state.streak,8)*.16);
        state.score+=points;
        state.streak++;
        state.lastHit=true;
        state.feedback=`+${points}  ${state.streak>1?'STREAK ×'+state.streak:'CENTERLINE'}`;
        Mail.audio.pass(state.streak);
      } else {
        state.score=Math.max(0,state.score-35);
        state.hull=Math.max(0,state.hull-12);
        state.streak=0;
        state.lastHit=false;
        state.feedback='RING MISSED  −35';
        Mail.audio.miss();
      }
      state.next++;
      if (state.next>=level.gates.length) {
        state.courseDone=true;
        if (state.score>=level.target) {
          if (state.level===levels.length-1) state.landing=true;
          else state.clear=true;
        } else {
          state.feedback=`TARGET ${level.target}  /  RETRY ROUTE`;
          state.mode='crash';
          state.crashReason=`Route complete below the ${level.target.toLocaleString()} point threshold.`;
        }
      }
    }
    if (state.level===levels.length-1 && state.courseDone) {
      const strip=level.strip;
      const nearStrip=state.distance>strip-80 && state.distance<strip+470;
      if (nearStrip && state.position.x>-25 && state.position.x<25 && state.position.y<17 && state.position.y>4) {
        if (state.gear>.75 && state.speed<47 && state.pitch<.1) {
          state.landed=true;
          state.score+=Math.round(420+Math.max(0,47-state.speed)*8);
          state.feedback='MAIL DELIVERED  +420';
          Mail.audio.clear();
          state.mode='victory';
        } else if (state.distance>strip+355) {
          crash(state,'Landing approach was too fast.');
        }
      }
      if (state.position.y<=8 && !nearStrip && state.distance<strip+480) crash(state,'The coastline caught your wheels.');
    } else if (state.position.y<=8) crash(state,'Too low over the water.');
    state.time-=state.dt;
    if (state.time<=0 && state.mode==='play') crash(state,'The postal window closed.');
    if (state.clear) {
      state.mode='clear';
      state.clear=false;
      Mail.audio.clear();
    }
    return {wind,target};
  }
  function crash(state,reason) {
    if (state.mode!=='play') return;
    state.mode='crash';
    state.crashReason=reason;
    Mail.audio.crash();
  }
  Mail.flight=flight;
  Mail.crash=crash;
})();
