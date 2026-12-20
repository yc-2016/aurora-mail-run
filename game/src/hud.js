(() => {
  const {clamp}=Mail;
  const ids=['title','hud','curtain','pauseScreen','resume','timer','levelName','score','ringCount','progress','target','combo','time','next','distance','bearing','speed','altitude','heading','percent','thrust','gear','warning','feedback','headline','stamp','reason','results','action','launch','again','home','stages','mute'];
  const dom=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  function setup(levels) {
    dom.stages.innerHTML=levels.map((level,index)=>`<div class="stage"><i></i><div>${level.name}<small>ROUTE ${String(index+1).padStart(2,'0')} · TARGET</small></div><strong>${level.target.toLocaleString()}</strong></div>`).join('');
    dom.launch.addEventListener('click',()=>window.__game.start());
    dom.again.addEventListener('click',()=>window.__game.start(true));
    dom.home.addEventListener('click',()=>window.__game.home());
    dom.mute.addEventListener('click',()=>window.__game.mute());
    dom.resume.addEventListener('click',()=>window.__game.pause());
  }
  function report(state,levels) {
    dom.stamp.textContent=state.mode==='clear'?'ROUTE COMPLETE':state.mode==='victory'?'DELIVERY CONFIRMED':'FLIGHT REPORT';
    dom.headline.textContent=state.mode==='clear'?`${levels[state.level].name} clear`:state.mode==='victory'?'Aurora delivered':'Flight lost';
    dom.reason.textContent=state.mode==='crash'?state.crashReason:state.mode==='victory'?'The northern post arrives before sunrise.':`Threshold ${levels[state.level].target.toLocaleString()} cleared.`;
    const details=state.mode==='victory'
      ? [['Ring score',state.score-420],['Landing bonus','+420'],['Total',state.score]]
      : [['Route score',state.score],['Rings cleared',`${state.next} / ${levels[state.level].gates.length}`],['Next threshold',levels[Math.min(state.level+1,levels.length-1)].target]];
    dom.results.innerHTML=details.map(([label,value])=>`<div class="row"><span>${label}</span><strong>${typeof value==='number'?value.toLocaleString():value}</strong></div>`).join('');
    dom.action.textContent=state.mode==='clear'?'Next route':state.mode==='victory'?'Fly again':'Retry flight';
  }
  function render(state,levels,paused=false) {
    const level=levels[state.level];
    dom.title.hidden=state.mode!=='title';
    dom.hud.hidden=!['play'].includes(state.mode);
    document.body.classList.toggle('in-flight',state.mode==='play');
    dom.curtain.hidden=!['clear','victory','crash'].includes(state.mode);
    dom.pauseScreen.hidden=!paused || state.mode!=='play';
    if (state.mode==='clear' || state.mode==='victory' || state.mode==='crash') report(state,levels);
    if (state.mode!=='play') return;
    dom.levelName.textContent=`LEVEL ${state.level+1}  /  ${level.name}`;
    dom.score.textContent=`${Math.round(state.score).toLocaleString()} / ${level.target.toLocaleString()}`;
    dom.ringCount.textContent=`RINGS  ${String(state.next).padStart(2,'0')} / ${String(level.gates.length).padStart(2,'0')}`;
    dom.progress.style.width=`${clamp(state.score/level.target,0,1)*100}%`;
    dom.target.textContent=state.level===levels.length-1?'TO LANDING':`TO LEVEL ${state.level+2}`;
    dom.combo.textContent=state.streak>1?`STREAK ×${state.streak}`:'READY';
    dom.time.textContent=`${Math.max(0,state.time).toFixed(1)}s`;
    dom.timer.classList.toggle('late',state.time<12);
    const gate=level.gates[Math.min(state.next,level.gates.length-1)];
    const deltaX=gate.east-state.position.x,deltaZ=-gate.distance-state.position.z;
    dom.next.textContent=state.courseDone?'AIRSTRIP  /  FINAL APPROACH':`NEXT RING  ${String(state.next+1).padStart(2,'0')}`;
    dom.distance.textContent=state.courseDone?`${Math.hypot(deltaX,deltaZ).toFixed(0)} m  •  ALIGN`: `${Math.hypot(deltaX,deltaZ).toFixed(0)} m  •  ${Math.round(Math.atan2(deltaX,-deltaZ)*180/Math.PI+360)%360}°`;
    dom.bearing.style.transform=`rotate(${Math.atan2(deltaX,-deltaZ)*180/Math.PI}deg)`;
    dom.speed.textContent=Math.round(state.speed*1.94).toString().padStart(3,'0');
    dom.speed.parentElement.classList.toggle('boosting',state.boost);
    dom.altitude.textContent=Math.round(state.position.y*3.281).toString().padStart(4,'0');
    dom.heading.textContent=`${String(Math.round((state.heading*180/Math.PI+3600)%360)).padStart(3,'0')}°`;
    dom.percent.textContent=`${Math.round(state.throttle*100)}%`;
    dom.thrust.style.width=`${state.throttle*100}%`;
    dom.gear.textContent=state.gear>.5?'DOWN':'UP';
    dom.warning.hidden=!state.stall && !state.courseDone;
    dom.warning.textContent=state.stall?'STALL  /  PITCH DOWN':'GEAR DOWN  •  LINE UP  •  EASE DOWN';
    dom.warning.classList.toggle('landing',state.courseDone);
    if (state.feedback) {
      dom.feedback.hidden=false;
      dom.feedback.textContent=state.feedback;
      dom.feedback.style.opacity=String(Math.min(1,state.feedbackAge*5,Math.max(0,(.9-state.feedbackAge)*4)));
    } else dom.feedback.hidden=true;
  }
  Mail.hud={setup,render,dom};
})();
