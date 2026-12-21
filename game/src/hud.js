(() => {
  const {clamp}=Mail;
  const minimap=document.getElementById('minimap');
  const mapContext=minimap.getContext('2d');
  const ids=['title','hud','curtain','pauseScreen','resume','timer','levelName','score','ringCount','progress','target','combo','time','next','distance','bearing','speed','altitude','heading','vertical','fuelRead','hullRead','windRead','percent','thrust','gear','warning','feedback','headline','stamp','reason','results','action','launch','again','home','stages','mute','checklist','checkItems','choice','choiceTime','choiceTitle','choiceCopy','choiceOptions','tapeSpeed','tapeAltitude','enginePct','wingPct','tailPct','gearPct','airFuel','airRange'];
  const dom=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  function setup(levels) {
    dom.stages.innerHTML=levels.map((level,index)=>`<div class="stage"><i></i><div>${level.name}<small>ROUTE ${String(index+1).padStart(2,'0')} · TARGET</small></div><strong>${level.target.toLocaleString()}</strong></div>`).join('');
    dom.launch.addEventListener('click',()=>window.__game.start());
    dom.again.addEventListener('click',()=>window.__game.start(true));
    dom.home.addEventListener('click',()=>window.__game.home());
    dom.mute.addEventListener('click',()=>window.__game.mute());
    dom.resume.addEventListener('click',()=>window.__game.pause());
    dom.choiceOptions.addEventListener('click',event=>{const option=event.target.closest('[data-choice]');if(option)window.__game.choose(Number(option.dataset.choice));});
  }
  function report(state,levels) {
    dom.stamp.textContent=state.mode==='clear'?'ROUTE COMPLETE':state.mode==='victory'?'DELIVERY CONFIRMED':'FLIGHT REPORT';
    dom.headline.textContent=state.mode==='clear'?`${levels[state.level].name} clear`:state.mode==='victory'?'Skybound delivered':'Flight lost';
    dom.reason.textContent=state.mode==='crash'?state.crashReason:state.mode==='victory'?'Every route cleared and the post landed clean.':`Threshold ${levels[state.level].target.toLocaleString()} cleared.`;
    const details=state.mode==='victory'
      ? [['Ring score',state.score-420],['Landing bonus','+420'],['Total',state.score]]
      : [['Route score',state.score],['Rings cleared',`${state.next} / ${levels[state.level].gates.length}`],['Next threshold',levels[Math.min(state.level+1,levels.length-1)].target]];
    dom.results.innerHTML=details.map(([label,value])=>`<div class="row"><span>${label}</span><strong>${typeof value==='number'?value.toLocaleString():value}</strong></div>`).join('');
    dom.action.textContent=state.mode==='clear'?'Next route':state.mode==='victory'?'Fly again':'Retry flight';
  }
  function drawChart(state,level) {
    const width=minimap.width,height=minimap.height;
    mapContext.clearRect(0,0,width,height);
    mapContext.fillStyle='#197dbb';mapContext.fillRect(0,0,width,height);
    mapContext.fillStyle='#56bddd';mapContext.beginPath();mapContext.moveTo(0,height*.68);mapContext.bezierCurveTo(width*.25,height*.48,width*.3,height*.84,width*.48,height*.7);mapContext.bezierCurveTo(width*.7,height*.56,width*.78,height*.86,width,height*.7);mapContext.lineTo(width,height);mapContext.lineTo(0,height);mapContext.closePath();mapContext.fill();
    mapContext.fillStyle='#70bd49';mapContext.beginPath();
    mapContext.moveTo(0,0);mapContext.lineTo(width,0);mapContext.lineTo(width,height*.34);
    mapContext.bezierCurveTo(width*.76,height*.29,width*.75,height*.5,width*.55,height*.48);
    mapContext.bezierCurveTo(width*.34,height*.46,width*.42,height*.69,width*.18,height*.66);
    mapContext.lineTo(0,height*.79);mapContext.closePath();mapContext.fill();
    mapContext.fillStyle='#399c42';mapContext.beginPath();
    mapContext.moveTo(0,height*.82);mapContext.bezierCurveTo(width*.25,height*.67,width*.39,height*.91,width*.58,height*.78);
    mapContext.bezierCurveTo(width*.77,height*.63,width*.87,height*.9,width,height*.72);mapContext.lineTo(width,height);mapContext.lineTo(0,height);mapContext.fill();
    mapContext.strokeStyle='#d4ed82';mapContext.lineWidth=1.2;
    for(let row=0;row<4;row++){
      mapContext.beginPath();mapContext.ellipse(width*(.2+row*.25),height*(.2+row*.2),width*(.19-row*.018),height*.1, -.15, .05, Math.PI*1.75);mapContext.stroke();
    }
    mapContext.fillStyle='#b76635';for(let brick=0;brick<18;brick++){const bx=width*.34+(brick%6)*7,by=height*.52+Math.floor(brick/6)*6;mapContext.fillRect(bx,by,6,4);mapContext.strokeStyle='#e9a14c';mapContext.strokeRect(bx,by,6,4);}
    mapContext.fillStyle='#e6bd64';mapContext.fillRect(width-29,height*.19,18,22);mapContext.fillStyle='#c34535';mapContext.fillRect(width-32,height*.16,24,6);mapContext.fillStyle='#8e332d';mapContext.fillRect(width-25,height*.28,5,9);mapContext.fillRect(width-16,height*.28,5,9);mapContext.strokeStyle='#fff1a5';mapContext.beginPath();mapContext.moveTo(width-20,height*.16);mapContext.lineTo(width-20,height*.04);mapContext.stroke();mapContext.fillStyle='#f6d04f';mapContext.beginPath();mapContext.moveTo(width-20,height*.05);mapContext.lineTo(width-7,height*.08);mapContext.lineTo(width-20,height*.11);mapContext.fill();
    mapContext.fillStyle='#198443';for(const [px,py] of [[.12,.52],[.26,.3],[.72,.62],[.82,.38]]){mapContext.beginPath();mapContext.arc(width*px,height*py,4,0,Math.PI*2);mapContext.fill();}
    mapContext.fillStyle='#e9e6c7';mapContext.fillRect(width*.08,height*.82,width*.18,5);mapContext.fillStyle='#d45b3c';mapContext.fillRect(width*.08,height*.82,width*.18,2);mapContext.fillStyle='#197dbb';for(let stripe=0;stripe<4;stripe++)mapContext.fillRect(width*(.1+stripe*.04),height*.83,2,3);
    const point=(gate)=>({x:width*.5+gate.east*.43,y:height-10-gate.distance/level.strip*(height-26)});
    mapContext.setLineDash([4,3]);mapContext.strokeStyle='#fff5b4';mapContext.lineWidth=1.5;mapContext.beginPath();
    level.gates.forEach((gate,index)=>{const p=point(gate);if(index===0)mapContext.moveTo(p.x,p.y);else mapContext.lineTo(p.x,p.y);});mapContext.stroke();mapContext.setLineDash([]);
    level.gates.forEach((gate,index)=>{const p=point(gate);mapContext.strokeStyle=index===state.next?'#fff':'#ffd23f';mapContext.lineWidth=1.5;mapContext.beginPath();mapContext.arc(p.x,p.y,index===state.next?7:5,0,Math.PI*2);mapContext.stroke();mapContext.beginPath();mapContext.arc(p.x,p.y,index===state.next?4:2,0,Math.PI*2);mapContext.stroke();mapContext.fillStyle='#fff5b4';mapContext.font='bold 8px monospace';mapContext.fillText(String(index+1),p.x-2,p.y+3);});
    const planeX=clamp(width*.5+state.position.x*.43,5,width-5),planeY=clamp(height-10+state.position.z/level.strip*(height-26),6,height-6);
    mapContext.save();mapContext.translate(planeX,planeY);mapContext.rotate(-state.heading);mapContext.fillStyle='#ff4050';mapContext.beginPath();mapContext.moveTo(0,-5);mapContext.lineTo(3.5,4);mapContext.lineTo(0,2);mapContext.lineTo(-3.5,4);mapContext.closePath();mapContext.fill();mapContext.restore();
    mapContext.fillStyle='#fffdf2';mapContext.font='bold 9px monospace';mapContext.fillText('MUSHROOM CHART',5,11);mapContext.font='bold 8px monospace';mapContext.fillText(`N ↑ ${Math.round(Math.abs(state.wind||0)*18)}KT`,width-62,11);mapContext.fillText('NEXT RING '+Math.round(Math.abs(level.gates[Math.min(state.next,level.gates.length-1)].distance+state.position.z))+'M',5,height-15);mapContext.fillText('2 KM',width-28,height-15);mapContext.fillStyle='#fff';mapContext.fillRect(width-52,height-12,22,2);
  }
  function render(state,levels,paused=false) {
    const level=levels[state.level];
    dom.title.hidden=state.shot ? !['title','cover'].includes(state.shot) : state.mode!=='title';
    dom.hud.hidden=!['play'].includes(state.mode);
    document.body.classList.toggle('in-flight',state.mode==='play');
    dom.curtain.hidden=!['clear','victory','crash'].includes(state.mode);
    dom.pauseScreen.hidden=!paused || state.mode!=='play';
    if (state.mode==='clear' || state.mode==='victory' || state.mode==='crash') report(state,levels);
    if (state.mode!=='play') return;
    drawChart(state,level);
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
    dom.speed.closest('.gauge').classList.toggle('boosting',state.boost);
    dom.altitude.textContent=Math.round(state.position.y*3.281).toString().padStart(4,'0');
    dom.heading.textContent=`${String(Math.round((state.heading*180/Math.PI+3600)%360)).padStart(3,'0')}°`;
    dom.vertical.textContent=`${Math.round(state.verticalSpeed*196.85)}`;
    dom.fuelRead.textContent=Math.round(state.fuel);
    dom.hullRead.textContent=Math.round(state.hull);
    dom.windRead.textContent=`${Math.round(state.wind||0)} KT`;
    dom.percent.textContent=`${Math.round(state.throttle*100)}%`;
    dom.thrust.style.width=`${state.throttle*100}%`;
    dom.gear.textContent=state.gearDamage?'BENT':state.gear>.5?'DOWN':'UP';
    const speedKt=Math.round(state.speed*1.94), altitudeFt=Math.round(state.position.y*3.281);
    dom.tapeSpeed.textContent=String(speedKt).padStart(3,'0');dom.tapeAltitude.textContent=String(altitudeFt).padStart(4,'0');
    dom.enginePct.textContent=`${Math.max(0,Math.round(state.hull-(state.gearDamage?12:0)))}%`;dom.wingPct.textContent=`${Math.min(100,Math.round(state.hull+20))}%`;dom.tailPct.textContent=`${Math.min(100,Math.round(state.hull+24))}%`;dom.gearPct.textContent=state.gearDamage?'42%':state.gear>.5?'100%':'78%';dom.airFuel.textContent=`${Math.round(state.fuel)}%`;dom.airRange.textContent=`${Math.max(0,Math.round(state.fuel*.24))} KM`;
    const needles={speed:-1.2+clamp(speedKt/140,0,1)*2.4,altitude:-1.2+clamp(altitudeFt/5000,0,1)*2.4,heading:state.heading,vertical:clamp(state.verticalSpeed/2,-1,1)*1.1,fuel:-1.2+state.fuel/100*2.4,hull:-1.2+state.hull/100*2.4,gear:state.gearDamage?.8:(state.gear>.5?.45:-.45)};
    document.querySelectorAll('#panel .gauge[data-needle]').forEach(gauge=>{const needle=gauge.querySelector('.needle');needle.style.transform=`translateX(-50%) rotate(${needles[gauge.dataset.needle]||0}rad)`;});
    const warnings=[];
    if (state.fuel<20) warnings.push(`⚠ LOW FUEL ${Math.round(state.fuel)}%`);
    if (state.gearDamage) warnings.push('⚠ GEAR DAMAGED');
    if (state.stall) warnings.push('⚠ STALL');
    if (state.courseDone) warnings.push('GEAR DOWN  •  LINE UP  •  EASE DOWN');
    dom.warning.hidden=!warnings.length;
    dom.warning.innerHTML=warnings.map(warning=>`<span>${warning}</span>`).join('');
    dom.warning.className=warnings.length?'danger':state.courseDone?'landing':'';
    const lampNames=['STALL','LOW FUEL','ICE','ENG HOT','FLAPS','BRAKE','GEAR'];
    document.querySelectorAll('#lamps span').forEach((lamp,index)=>lamp.classList.toggle('active',[state.stall,state.fuel<20,false,false,state.gear>0,state.brake,!!state.gearDamage][index]));
    const checklist=[
      [state.next>=level.gates.length,`CLEAR RINGS  ${state.next} / ${level.gates.length}`],
      [state.score>=level.target,`REACH SCORE  ${level.target}`],
      [!!state.landed,'LAND ON RUNWAY'],
      [state.hull>50,'KEEP HULL ABOVE 50%']
    ];
    dom.checkItems.innerHTML=checklist.map(([done,label])=>`<div class="check ${done?'done':''}"><i>${done?'✓':''}</i>${label}</div>`).join('');
    if(state.choice){const storm=state.choice.type==='storm';dom.choice.hidden=false;dom.choiceTitle.textContent=storm?'STORM SHORTCUT':'LOW FUEL';dom.choiceCopy.textContent=storm?'Cut across the squall for a risky ring line, or keep the clear route.':'The reserve tank is falling. Decide what the mail is worth.';dom.choiceTime.textContent=`${Math.ceil(state.choice.remaining)}s`;dom.choice.style.setProperty('--choice-progress',`${clamp(state.choice.remaining/8,0,1)*100}%`);dom.choiceOptions.innerHTML=storm?'<button data-choice="1"><kbd>1</kbd> RISKY SHORTCUT <b>+300 PTS / −15 FUEL</b></button><button data-choice="2"><kbd>2</kbd> SAFE ROUTE <b>+0 PTS / NO FUEL COST</b></button>':'<button data-choice="1"><kbd>1</kbd> DROP MAIL <b>−200 PTS / +38 FUEL</b></button><button data-choice="2"><kbd>2</kbd> PRESS ON <b>NO BONUS · KEEP COURSE</b></button>';}
    else dom.choice.hidden=true;
    dom.checklist.hidden=false;
    dom.hud.classList.toggle('cockpit',state.cameraMode==='cockpit');
    if (state.feedback) {
      dom.feedback.hidden=false;
      dom.feedback.textContent=state.feedback;
      dom.feedback.style.opacity=String(Math.min(1,state.feedbackAge*5,Math.max(0,(.9-state.feedbackAge)*4)));
    } else dom.feedback.hidden=true;
  }
  Mail.hud={setup,render,dom};
})();
