(() => {
  const {clamp}=Mail;
  const minimap=document.getElementById('minimap');
  const mapContext=minimap.getContext('2d');
  const airframe=document.getElementById('airframeCanvas');
  const airframeContext=airframe.getContext('2d');
  const ids=['title','hud','curtain','pauseScreen','resume','timer','levelName','score','scoreboard','ringCount','progress','target','combo','time','next','distance','bearing','speed','altitude','heading','vertical','fuelRead','hullRead','windRead','percent','thrust','gear','warning','feedback','headline','stamp','reason','results','action','launch','again','home','stages','mute','checklist','checkItems','choice','choiceTime','choiceTitle','choiceCopy','choiceOptions','choiceBar','topScore','speedTicks','altTicks','gSpeed','gAlt','gPercent','windTape','boostRead','warnFuel','warnGear','warnStall','lampStall','lampFuel','lampGear','lampHull','lampBoost','lampBrake','mapNext'];
  const dom=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const needles=Object.fromEntries([...document.querySelectorAll('.gauge')].map(gauge=>[gauge.dataset.gauge,gauge.querySelector('.needle')]));
  const gauges=Object.fromEntries([...document.querySelectorAll('.gauge')].map(gauge=>[gauge.dataset.gauge,gauge]));
  const chartNames=['MUSHROOM','DUNE','CINDER CROWN'];
  let lastChartStamp=-1;
  let lastAirframeStamp=-1;
  let lastHudTick=-1;

  function setup(levels) {
    dom.stages.innerHTML=levels.map((level,index)=>`<div class="stage"><i></i><div>${level.name}<small>ROUTE ${String(index+1).padStart(2,'0')} · CLEAR IT</small></div><strong>${level.target.toLocaleString()} PTS</strong></div>`).join('');
    dom.launch.addEventListener('click',()=>window.__game.start());
    dom.again.addEventListener('click',()=>window.__game.start(true));
    dom.home.addEventListener('click',()=>window.__game.home());
    dom.mute.addEventListener('click',()=>window.__game.mute());
    dom.resume.addEventListener('click',()=>window.__game.pause());
    dom.choiceOptions.addEventListener('click',event=>{const option=event.target.closest('[data-choice]');if(option)window.__game.choose(Number(option.dataset.choice));});
    dom.speedTicks.innerHTML=Array.from({length:15},(_,index)=>{const value=140-index*10;return `<div class="tapeTick ${value<=30?'red':''}">${String(value).padStart(3,'0')}</div>`;}).join('');
    dom.altTicks.innerHTML=Array.from({length:19},(_,index)=>{const value=9000-index*500;return `<div class="tapeTick">${String(value).padStart(4,'0')}</div>`;}).join('');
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

  function pathCenter(level,distance) {
    const segment=(distance-270)/235;
    const left=clamp(Math.floor(segment),0,level.path.length-1);
    const right=Math.min(left+1,level.path.length-1);
    const ratio=clamp(segment-left,0,1);
    const smooth=ratio*ratio*(3-2*ratio);
    return level.path[left][0]+(level.path[right][0]-level.path[left][0])*smooth;
  }

  function drawChart(state,level) {
    const width=minimap.width,height=minimap.height;
    const context=mapContext;
    const toMap=(east,distance)=>[clamp(width*.5+east*1.7,15,width-15),clamp(height*.9-(distance/level.strip)*height*.82,14,height-12)];
    context.clearRect(0,0,width,height);

    const water=context.createLinearGradient(0,0,0,height);
    water.addColorStop(0,'#147fd0');
    water.addColorStop(.55,'#0d91d4');
    water.addColorStop(1,'#0a70ba');
    context.fillStyle=water;
    context.fillRect(0,0,width,height);

    context.save();
    context.strokeStyle='#8ee7ff3b';
    context.lineWidth=1;
    for(let row=18;row<height;row+=26){
      context.beginPath();
      for(let x=0;x<=width;x+=16) context.lineTo(x,row+Math.sin(x*.045+row)*2.2);
      context.stroke();
    }
    context.restore();

    const shore=[];const westBank=[];const eastBank=[];
    for(let distance=0;distance<=level.strip+20;distance+=36){
      const middle=pathCenter(level,distance);
      const riverWidth=60+16*Math.sin(distance*.008+1.1)+8*Math.cos(distance*.019);
      const [leftX,y]=toMap(middle-riverWidth,distance);
      const [rightX]=toMap(middle+riverWidth,distance);
      shore.push([middle-riverWidth,middle+riverWidth,distance]);
      westBank.push([leftX,y]);eastBank.push([rightX,y]);
    }

    // Sunlit chart land: layered flat greens with contour bands.
    context.fillStyle='#55c64b';
    context.fillRect(0,0,width,height);
    context.fillStyle='#69d85a';
    for(let blob=0;blob<10;blob++){
      const cx=45+((blob*137)%550),cy=30+((blob*83)%315),rx=42+((blob*29)%54),ry=24+((blob*19)%36);
      context.beginPath();context.ellipse(cx,cy,rx,ry,blob*.7,0,Math.PI*2);context.fill();
    }
    context.fillStyle='#3daf48';
    for(let blob=0;blob<9;blob++){
      const cx=70+((blob*173)%510),cy=46+((blob*97)%290),rx=26+((blob*13)%42),ry=15+((blob*17)%26);
      context.beginPath();context.ellipse(cx,cy,rx,ry,blob*.4,0,Math.PI*2);context.fill();
    }
    context.strokeStyle='#2c963f';context.lineWidth=3;
    for(let contour=0;contour<8;contour++){
      const cx=55+(contour*161)%535,cy=34+(contour*79)%310;
      context.beginPath();context.ellipse(cx,cy,28+(contour%3)*9,14+(contour%2)*7,contour*.9,.2,Math.PI*1.45);context.stroke();
    }

    // River channel carved through the chart, with bright banks.
    context.beginPath();
    westBank.forEach(([x,y],index)=>index?context.lineTo(x,y):context.moveTo(x,y));
    for(let index=eastBank.length-1;index>=0;index--) context.lineTo(eastBank[index][0],eastBank[index][1]);
    context.closePath();
    context.fillStyle='#168fdd';context.fill();
    context.strokeStyle='#8cecff';context.lineWidth=4;context.stroke();
    context.strokeStyle='#ffe59b';context.lineWidth=1.5;context.stroke();
    context.fillStyle='#79dcff';
    for(const [east,distance,rx,ry] of [[-118,420,36,20],[96,920,30,16],[-82,1660,42,22],[114,2380,30,15]]){
      const [x,y]=toMap(east,distance);
      context.beginPath();context.ellipse(x,y,rx,ry,.3,0,Math.PI*2);context.fill();
      context.strokeStyle='#1662ad';context.lineWidth=2;context.stroke();
    }

    // Pixel grass tufts and tree stamps.
    for(let tree=0;tree<44;tree++){
      const tx=18+((tree*97)%604);const ty=20+((tree*57)%338);
      if(Math.abs(tx-width*.5)<118) continue;
      context.fillStyle=tree%3?'#176f37':'#238d3b';
      context.fillRect(tx-5,ty-2,10,7);
      context.fillStyle='#0f542d';context.fillRect(tx-2,ty+5,4,4);
      context.fillStyle='#a7ef62';context.fillRect(tx-3,ty-3,6,3);
    }

    // Brick village, question blocks and pipes on the grassy shoulders.
    const village=[[-102,560],[98,780],[-84,1340],[112,1640],[-58,2260]];
    village.forEach(([east,distance],index)=>{
      const [x,y]=toMap(east,distance);
      context.fillStyle='#8f3b1b';context.fillRect(x-15,y-11,30,20);
      context.fillStyle='#c9632b';context.fillRect(x-13,y-9,26,16);
      context.fillStyle='#f08e3d';context.fillRect(x-13,y-9,26,3);
      context.fillStyle='#4f2113';
      context.fillRect(x-8,y-4,5,5);context.fillRect(x+2,y-4,5,5);
      context.fillStyle='#fff0c4';context.fillRect(x-4,y+5,8,5);
      if(index%2===0){
        context.fillStyle='#ff9f1c';context.strokeStyle='#7c360d';context.lineWidth=1.5;
        context.fillRect(x+20,y-8,12,12);context.strokeRect(x+20,y-8,12,12);
        context.fillStyle='#fff6c8';context.font='900 16px Arial';context.textAlign='center';context.fillText('?',x+26,y+2);
      }
    });

    // Hero pipes flanking the course.
    for(const [east,distance] of [[-56,760],[82,1220],[-92,1820],[64,2150]]){
      const [x,y]=toMap(east,distance);
      context.fillStyle='#0c6b2e';context.fillRect(x-10,y-13,20,24);
      context.fillStyle='#31c84d';context.fillRect(x-8,y-11,7,20);
      context.fillStyle='#0a4d25';context.fillRect(x-14,y-16,28,7);
      context.fillStyle='#4ae46b';context.fillRect(x-12,y-15,9,4);
      context.fillStyle='#f15b31';context.beginPath();context.arc(x+2,y-19,5,0,Math.PI*2);context.fill();
      context.fillStyle='#ffd23f';context.fillRect(x-2,y-23,3,3);context.fillRect(x+2,y-23,3,3);
    }

    // Start flag and goal castle + airstrip.
    const [sx,sy]=toMap(pathCenter(level,270),270);
    context.strokeStyle='#fff8d4';context.lineWidth=3;context.beginPath();context.moveTo(sx,sy);context.lineTo(sx,sy-27);context.stroke();
    context.fillStyle='#ffd23f';context.beginPath();context.moveTo(sx,sy-27);context.lineTo(sx+20,sy-21);context.lineTo(sx,sy-15);context.closePath();context.fill();

    const [castleX,castleY]=toMap(108,level.strip-58);
    context.fillStyle='#fff1cb';context.strokeStyle='#4c2e2b';context.lineWidth=2;
    context.fillRect(castleX-18,castleY-18,36,24);context.strokeRect(castleX-18,castleY-18,36,24);
    for(const tower of [-18,6]){
      context.fillStyle='#fff5d8';context.fillRect(castleX+tower,castleY-31,13,34);context.strokeRect(castleX+tower,castleY-31,13,34);
      context.fillStyle='#ef3344';context.beginPath();context.moveTo(castleX+tower-3,castleY-31);context.lineTo(castleX+tower+6.5,castleY-41);context.lineTo(castleX+tower+16,castleY-31);context.closePath();context.fill();context.stroke();
    }
    context.fillStyle='#5b2a2e';context.fillRect(castleX-4,castleY-8,8,14);
    context.fillStyle='#ffd23f';context.fillRect(castleX-10,castleY-14,5,6);context.fillRect(castleX+5,castleY-14,5,6);

    const [stripX,stripY]=toMap(0,level.strip+215);
    context.save();context.translate(stripX,stripY);context.rotate(-Math.PI/2);
    context.fillStyle='#26314a';context.fillRect(-34,-10,68,20);
    context.strokeStyle='#fff5d0';context.lineWidth=2;context.strokeRect(-34,-10,68,20);
    context.setLineDash([7,6]);context.beginPath();context.moveTo(-28,0);context.lineTo(28,0);context.stroke();context.setLineDash([]);
    context.restore();

    // Dashed flight route through numbered rings.
    context.save();
    context.strokeStyle='#fff6b0';context.lineWidth=3;context.setLineDash([9,7]);
    context.beginPath();
    level.gates.forEach((gate,index)=>{const [x,y]=toMap(gate.east,gate.distance);if(index===0)context.moveTo(x,y);else context.lineTo(x,y);});
    const [goalX,goalY]=toMap(0,level.strip+215);context.lineTo(goalX,goalY);
    context.stroke();context.restore();

    // 2 km range ring centered on current aircraft.
    const [planeX,planeY]=toMap(state.position.x,state.distance);
    context.save();
    context.strokeStyle='#d6fbff9c';context.lineWidth=2;context.setLineDash([5,6]);
    context.beginPath();context.arc(planeX,planeY,88,0,Math.PI*2);context.stroke();
    context.setLineDash([]);
    context.strokeStyle='#ffffff70';context.lineWidth=1;
    context.beginPath();context.arc(planeX,planeY,44,0,Math.PI*2);context.stroke();
    context.restore();

    level.gates.forEach((gate,index)=>{
      const [x,y]=toMap(gate.east,gate.distance);
      const next=index===state.next;
      const complete=index<state.next;
      if(next){
        context.fillStyle='#ffd23f';context.strokeStyle='#fffbe0';context.lineWidth=3;
        context.beginPath();context.arc(x,y,18,0,Math.PI*2);context.fill();context.stroke();
        context.strokeStyle='#ff4a3d';context.lineWidth=3;
        context.beginPath();context.arc(x,y,23,0,Math.PI*2);context.stroke();
      } else {
        context.fillStyle=complete?'#42d96a':'#f6f2d8';
        context.strokeStyle='#133d6d';context.lineWidth=3;
        context.beginPath();context.arc(x,y,13,0,Math.PI*2);context.fill();context.stroke();
      }
      context.fillStyle=next||complete?'#172143':'#122c55';
      context.font=`900 ${next?20:16}px Arial`;context.textAlign='center';context.textBaseline='middle';
      context.fillText(String(index+1),x,y+.5);
    });

    // Player aircraft arrow, rotated to heading.
    context.save();
    context.translate(planeX,planeY);
    context.rotate(state.heading||0);
    context.fillStyle='#ff3646';context.strokeStyle='#fffdf0';context.lineWidth=3;
    context.beginPath();context.moveTo(0,-22);context.lineTo(15,15);context.lineTo(0,9);context.lineTo(-15,15);context.closePath();context.fill();context.stroke();
    context.fillStyle='#ffd23f';context.beginPath();context.arc(0,-3,4,0,Math.PI*2);context.fill();
    context.restore();
    context.strokeStyle='#fffbe9';context.lineWidth=2.5;context.beginPath();context.arc(planeX,planeY,29,0,Math.PI*2);context.stroke();

    // Compass rose and 2 km scale.
    context.save();context.translate(width-42,42);
    context.fillStyle='#092a5ce6';context.strokeStyle='#fff1ae';context.lineWidth=2;
    context.beginPath();context.arc(0,0,25,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#ff404b';context.beginPath();context.moveTo(0,-16);context.lineTo(5,0);context.lineTo(-5,0);context.closePath();context.fill();
    context.fillStyle='#fffbe4';context.beginPath();context.moveTo(0,16);context.lineTo(5,0);context.lineTo(-5,0);context.closePath();context.fill();
    context.font='900 17px Arial';context.textAlign='center';context.fillText('N',0,-31);
    context.restore();
    context.fillStyle='#05224ce6';context.fillRect(12,height-34,142,27);
    context.strokeStyle='#ffd23f';context.lineWidth=2.5;context.strokeRect(12,height-34,142,27);
    context.font='900 15px Arial';context.textAlign='left';context.fillText('2 KM',20,height-17);
    context.fillStyle='#fff5c8';context.fillRect(66,height-21,30,4);context.fillRect(104,height-27,4,10);
  }

  function drawAirframe(state,level) {
    const context=airframeContext;
    const width=airframe.width,height=airframe.height;
    const cx=width*.5,cy=height*.51;
    context.clearRect(0,0,width,height);
    const bg=context.createLinearGradient(0,0,0,height);
    bg.addColorStop(0,'#092b63');bg.addColorStop(1,'#041432');
    context.fillStyle=bg;context.fillRect(0,0,width,height);
    context.strokeStyle='#62a5ff22';context.lineWidth=1;
    for(let x=0;x<width;x+=32){context.beginPath();context.moveTo(x,0);context.lineTo(x,height);context.stroke();}
    for(let y=0;y<height;y+=32){context.beginPath();context.moveTo(0,y);context.lineTo(width,y);context.stroke();}
    context.strokeStyle='#8ed8ff33';context.beginPath();context.arc(cx,cy,132,0,Math.PI*2);context.stroke();
    context.strokeStyle='#ffd23f33';context.setLineDash([7,7]);context.beginPath();context.arc(cx,cy,102,0,Math.PI*2);context.stroke();context.setLineDash([]);

    context.save();context.translate(cx,cy+7);
    // Tailplane.
    context.fillStyle='#fff8e5';context.strokeStyle='#281721';context.lineWidth=5;context.lineJoin='round';
    context.beginPath();context.moveTo(-68,74);context.lineTo(68,74);context.lineTo(44,102);context.lineTo(-44,102);context.closePath();context.fill();context.stroke();
    context.fillStyle='#e52b3c';context.fillRect(-67,76,20,24);context.fillRect(47,76,20,24);
    // Round striped main wing.
    context.fillStyle='#fff8e6';context.strokeStyle='#281721';context.lineWidth=6;
    context.beginPath();context.moveTo(-50,14);context.lineTo(-160,4);context.lineTo(-166,38);context.lineTo(-62,55);context.closePath();context.fill();context.stroke();
    context.beginPath();context.moveTo(50,14);context.lineTo(160,4);context.lineTo(166,38);context.lineTo(62,55);context.closePath();context.fill();context.stroke();
    context.fillStyle='#e52b3c';
    context.beginPath();context.moveTo(-142,7);context.lineTo(-158,5);context.lineTo(-163,37);context.lineTo(-146,40);context.closePath();context.fill();
    context.beginPath();context.moveTo(142,7);context.lineTo(158,5);context.lineTo(163,37);context.lineTo(146,40);context.closePath();context.fill();
    // Fuselage.
    context.fillStyle='#e62c3c';context.strokeStyle='#281721';context.lineWidth=6;
    context.beginPath();context.ellipse(0,12,45,107,0,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#fff8e5';
    context.beginPath();context.ellipse(0,42,43,63,0,0,Math.PI*2);context.fill();
    context.fillStyle='#e62c3c';
    context.beginPath();context.ellipse(0,-24,40,52,0,0,Math.PI*2);context.fill();
    // Propeller and engine ring.
    context.fillStyle='#ffd23f';context.strokeStyle='#281721';context.lineWidth=5;
    context.beginPath();context.ellipse(0,-110,17,12,0,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#31233b';context.fillRect(-68,-113,136,8);
    // Cockpit + pilot cap.
    context.fillStyle='#1b3f86';context.strokeStyle='#281721';context.lineWidth=5;
    context.beginPath();context.ellipse(0,-24,32,39,0,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#ffc68f';context.beginPath();context.arc(0,-27,22,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#e52b3c';context.beginPath();context.arc(0,-38,24,Math.PI,0);context.lineTo(24,-36);context.lineTo(-24,-36);context.closePath();context.fill();context.stroke();
    context.fillStyle='#fff';context.beginPath();context.arc(0,-45,9,0,Math.PI*2);context.fill();
    context.fillStyle='#e52b3c';context.font='900 12px Arial';context.textAlign='center';context.fillText('M',0,-41);
    context.fillStyle='#2c93e8';context.fillRect(-20,-23,40,8);
    // Landing gear pods.
    context.fillStyle='#ffd23f';context.strokeStyle='#281721';context.lineWidth=4;
    context.beginPath();context.arc(-41,66,13,0,Math.PI*2);context.fill();context.stroke();
    context.beginPath();context.arc(41,66,13,0,Math.PI*2);context.fill();context.stroke();
    context.restore();

    const hull=Math.round(state.hull);
    const fuel=Math.round(state.fuel);
    const gearOk=state.hull>74;
    const engine=Math.max(18,Math.round(hull*.82));
    const wingL=Math.max(12,Math.round((hull+9)%100));
    const tail=Math.max(20,Math.round(hull+14));
    const gear=gearOk?Math.round(hull):Math.max(11,Math.round(hull*.56));
    const colorFor=value=>value<25?'#ff534b':value<60?'#ffd23f':'#62ef77';
    const labels=[
      ['ENGINE',`${engine}%`,130,55,cx-42,cy-62,colorFor(engine),'right'],
      ['HULL',`${hull}%`,130,145,cx-52,cy+10,colorFor(hull),'right'],
      ['WING L',`${wingL}%`,130,238,cx-118,cy+30,colorFor(wingL),'right'],
      ['FUEL',`${fuel}%`,490,55,cx+42,cy-38,fuel<20?'#ff534b':'#62ef77','left'],
      ['GEAR',gearOk?'LOCKED':`BENT ${gear}%`,490,145,cx+35,cy+62,gearOk?'#62ef77':'#ff534b','left'],
      ['TAIL',`${tail}%`,490,238,cx+45,cy+86,colorFor(tail),'left']
    ];
    context.textBaseline='middle';
    labels.forEach(([label,value,x,y,targetX,targetY,tint,align])=>{
      context.textAlign=align;
      context.fillStyle='#a6d9ff';context.font='900 18px Arial';context.fillText(label,x,y-11);
      context.fillStyle=tint;context.font='1000 25px Courier New';context.fillText(value,x,y+12);
      const direction=align==='right'?1:-1;
      const anchorX=x+direction*9;
      context.strokeStyle=tint+'cc';context.lineWidth=2.5;
      context.beginPath();context.moveTo(anchorX,y);context.lineTo(targetX,y);context.lineTo(targetX,targetY);context.stroke();
      context.fillStyle=tint;context.beginPath();context.arc(anchorX,y,4,0,Math.PI*2);context.fill();
    });
    context.fillStyle='#ffd23f';context.font='900 18px Arial';context.textAlign='left';
    context.fillText(`SERVICEABILITY ${gearOk?'GREEN':'CAUTION'} · ${level.name}`,18,24);
  }

  function updateTapes(speedKt,altFt) {
    const speedIndex=clamp((140-speedKt)/10,0,14);
    dom.speedTicks.style.transform=`translateY(${(4.8-(speedIndex+.5)*1.2).toFixed(3)}em)`;
    const altIndex=clamp((9000-altFt)/500,0,18);
    dom.altTicks.style.transform=`translateY(${(4.8-(altIndex+.5)*1.2).toFixed(3)}em)`;
  }

  function render(state,levels,paused=false) {
    const level=levels[state.level];
    dom.title.hidden=state.shot ? state.shot!=='title' : state.mode!=='title';
    dom.hud.hidden=!['play'].includes(state.mode);
    document.body.classList.toggle('in-flight',state.mode==='play');
    document.body.classList.toggle('shot-cover',state.shot==='cover');
    document.body.classList.toggle('shot-crisis',state.shot==='crisis');
    dom.curtain.hidden=!['clear','victory','crash'].includes(state.mode);
    dom.pauseScreen.hidden=!paused || state.mode!=='play';
    if (state.mode==='clear' || state.mode==='victory' || state.mode==='crash') report(state,levels);
    if (state.mode!=='play') return;

    const tick=Math.floor(state.clock*20);
    const speedKt=state.speed*1.94;
    const altFt=state.position.y*3.281;
    const headingDeg=Math.round((state.heading*180/Math.PI+3600)%360);
    const vertical=Math.round(state.verticalSpeed*196.85);
    const fuel=Math.round(state.fuel);
    const hull=Math.round(state.hull);
    const throttle=Math.round(state.throttle*100);
    const storm=state.stormTime>0;

    dom.topScore.textContent=`${Math.round(state.score).toLocaleString()} / ${level.target.toLocaleString()}`;
    dom.levelName.textContent=level.name;
    dom.score.textContent=`${Math.round(state.score).toLocaleString()} / ${level.target.toLocaleString()}`;
    dom.ringCount.textContent=`${String(state.next).padStart(2,'0')} / ${String(level.gates.length).padStart(2,'0')}`;
    dom.progress.style.width=`${clamp(state.score/level.target,0,1)*100}%`;
    dom.target.textContent=`TARGET ${level.target}`;
    dom.scoreboard.textContent=state.level===levels.length-1?'TO LANDING':`TO LEVEL ${state.level+2}`;
    dom.combo.textContent=state.streak>1?`×${state.streak}`:'READY';
    dom.time.textContent=`${Math.max(0,state.time).toFixed(1).padStart(5,'0')}s`;
    if(dom.timer) dom.timer.classList.toggle('late',state.time<12);
    const gate=level.gates[Math.min(state.next,level.gates.length-1)];
    const deltaX=gate.east-state.position.x,deltaZ=-gate.distance-state.position.z;
    dom.next.textContent=state.courseDone?'AIRSTRIP / FINAL APPROACH':`NEXT RING ${String(state.next+1).padStart(2,'0')} · ${level.name}`;
    dom.distance.textContent=state.courseDone?`${Math.hypot(deltaX,deltaZ).toFixed(0)} m · ALIGN`:`${Math.hypot(deltaX,deltaZ).toFixed(0)} m · ${Math.round(Math.atan2(deltaX,-deltaZ)*180/Math.PI+360)%360}°`;
    dom.bearing.style.transform=`rotate(${Math.atan2(deltaX,-deltaZ)*180/Math.PI}deg)`;
    dom.speed.textContent=Math.round(speedKt).toString().padStart(3,'0');
    dom.altitude.textContent=Math.round(altFt).toString().padStart(4,'0');
    dom.heading.textContent=`${String(headingDeg).padStart(3,'0')}°`;
    dom.vertical.textContent=`${vertical}`;
    dom.fuelRead.textContent=`${fuel}%`;
    dom.hullRead.textContent=`${hull}%`;
    dom.gear.textContent=state.gear>.5?'DOWN':'UP';
    dom.windRead.textContent=`WIND ${Math.round(state.wind||0)}KT`;
    dom.windTape.textContent=`${Math.round(state.wind||0)} KT`;
    dom.percent.textContent=`${throttle}%`;
    dom.gPercent.textContent=`${throttle}%`;
    dom.thrust.style.width=`${clamp(state.throttle,0,1)*100}%`;
    dom.boostRead.textContent=state.boost?'LIT':(state.brake?'BRAKE':'READY');
    dom.gSpeed.textContent=Math.round(speedKt).toString().padStart(3,'0');
    dom.gAlt.textContent=Math.round(altFt).toString().padStart(4,'0');
    updateTapes(speedKt,altFt);

    const needle=(key,value)=>needles[key].style.setProperty('--rot',`${clamp(value,-132,132).toFixed(1)}deg`);
    needle('speed',-130+clamp(speedKt/130,0,1)*260);
    needle('alt',-130+clamp(altFt/9000,0,1)*260);
    needle('hdg',-130+clamp(headingDeg/360,0,1)*260);
    needle('vs',-130+clamp((vertical+2500)/5000,0,1)*260);
    needle('fuel',-130+clamp(fuel/100,0,1)*260);
    needle('hull',-130+clamp(hull/100,0,1)*260);
    needle('gear',state.gear>.5?104:-104);
    needle('throttle',-130+clamp(state.throttle,0,1)*260);
    gauges.fuel.classList.toggle('critical',fuel<20);
    gauges.hull.classList.toggle('critical',hull<75);
    gauges.speed.classList.toggle('critical',state.stall||speedKt<29*1.94);

    const crisis=state.shot==='crisis'||state.shot==='cover';
    const lowFuel=crisis||fuel<20;
    const gearBad=crisis||hull<75;
    const stalling=crisis||state.stall||speedKt<29*1.94;
    dom.warnFuel.classList.toggle('on',lowFuel);
    dom.warnGear.classList.toggle('on',gearBad);
    dom.warnStall.classList.toggle('on',stalling);
    dom.warnFuel.textContent=`⚠ LOW FUEL ${fuel}%`;
    dom.warnGear.textContent=gearBad?'⚠ GEAR DAMAGED':'⚠ GEAR CHECK';
    dom.warnStall.textContent=stalling?'⚠ STALL — PITCH DOWN':'⚠ STALL';

    dom.lampStall.classList.toggle('on',stalling);
    dom.lampFuel.classList.toggle('on',lowFuel);
    dom.lampGear.classList.toggle('on',state.gear>.5||gearBad);
    dom.lampGear.classList.toggle('amber',state.gear>.5&&!gearBad);
    dom.lampHull.classList.toggle('on',hull<75||crisis);
    dom.lampBoost.classList.toggle('on',state.boost);
    dom.lampBoost.classList.toggle('amber',state.boost);
    dom.lampBrake.classList.toggle('on',state.brake);
    dom.lampBrake.classList.toggle('amber',state.brake);

    const landingHint=state.courseDone&&!stalling&&!lowFuel&&!gearBad;
    const warning=crisis?'':lowFuel?'LOW FUEL — DIVERT TO SUPPLY DROP':gearBad?'GEAR DAMAGED — SOFT LANDING REQUIRED':stalling?'STALL — PITCH DOWN':state.courseDone?'GEAR DOWN • LINE UP • EASE DOWN':'';
    dom.warning.hidden=!warning;
    dom.warning.textContent=warning;
    dom.warning.className=lowFuel||gearBad||stalling?'danger':landingHint?'landing':'';
    const introCrisis=document.getElementById('crisisPreview');
    if(introCrisis) introCrisis.hidden=state.shot==='crisis';

    const shotDemo=!!state.shot;
    const checklist=[
      [state.next>=(shotDemo?1:2),`PASS RING GATE ${String(Math.min(state.next+1,level.gates.length)).padStart(2,'0')}`],
      [state.next>=level.gates.length,`CLEAR ALL RINGS ${state.next} / ${level.gates.length}`],
      [state.score>=level.target,`REACH ${level.target.toLocaleString()} POINTS`],
      [hull>50,`KEEP HULL ABOVE 50%`],
      [state.landed||state.courseDone,'LAND ON RUNWAY']
    ];
    dom.checkItems.innerHTML=checklist.map(([done,label])=>`<div class="check ${done?'done':''}"><i>${done?'✓':''}</i>${label}</div>`).join('');

    if(state.choice){
      const stormChoice=state.choice.type==='storm';
      const remaining=Math.max(0,state.choice.remaining);
      dom.choice.hidden=false;
      dom.choiceTitle.textContent=stormChoice?'STORM SHORTCUT':'LOW FUEL CRISIS';
      dom.choiceCopy.textContent=stormChoice?'A violent squall hides a faster ring line. High risk, high score.':'The reserve tank is falling. Decide what the mail is worth.';
      dom.choiceTime.textContent=`${Math.ceil(remaining)}s`;
      dom.choiceBar.style.width=`${clamp(remaining/9,0,1)*100}%`;
      dom.choiceOptions.innerHTML=stormChoice
        ?'<button data-choice="1"><kbd>1</kbd> STORM SHORTCUT <b>+300 PTS / −15 FUEL</b></button><button data-choice="2"><kbd>2</kbd> SAFE ROUTE <b>−60 PTS / NO RISK</b></button>'
        :'<button data-choice="1"><kbd>1</kbd> DROP MAIL <b>−200 PTS / +38 FUEL</b></button><button data-choice="2"><kbd>2</kbd> PRESS ON <b>+200 PTS / −10 FUEL</b></button>';
    } else {
      dom.choice.hidden=true;
    }

    const nextGate=level.gates[Math.min(state.next,level.gates.length-1)];
    dom.mapNext.textContent=state.courseDone?'AIRSTRIP':`${String(state.next+1).padStart(2,'0')} · ${Math.hypot(nextGate.east-state.position.x,-nextGate.distance-state.position.z).toFixed(0)}m`;
    const chartTitle=document.querySelector('#mapPanel .panelHead b');
    if(chartTitle) chartTitle.textContent=`${chartNames[state.level]||'MUSHROOM'} CHART`;
    if(tick!==lastChartStamp){lastChartStamp=tick;drawChart(state,level);}
    if(tick!==lastAirframeStamp){lastAirframeStamp=tick;drawAirframe(state,level);}
    dom.hud.classList.toggle('cockpit',state.cameraMode==='cockpit');
    if (state.feedback && state.feedbackAge<1.5) {
      dom.feedback.hidden=false;
      dom.feedback.textContent=state.feedback;
      dom.feedback.style.opacity=String(Math.min(1,state.feedbackAge*5,Math.max(0,(.9-state.feedbackAge)*4)));
    } else if(!crisis) dom.feedback.hidden=true;
    else { dom.feedback.hidden=true; }
  }
  Mail.hud={setup,render,dom};
})();
