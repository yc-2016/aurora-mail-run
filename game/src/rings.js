(() => {
  const {texture,flare,random} = Mail;
  function numberMap(number) {
    return texture(192,192, context => {
      context.beginPath();
      context.arc(96,96,81,0,Math.PI*2);
      context.fillStyle='#07233c';
      context.fill();
      context.strokeStyle='#7ffff2';
      context.lineWidth=7;
      context.stroke();
      context.font='italic 1000 100px Arial';
      context.textAlign='center';
      context.fillStyle='white';
      context.fillText(number,91,131);
    });
  }
  function chipCanvas() {
    const canvas=document.createElement('canvas');
    canvas.width=640;canvas.height=180;
    const map=new THREE.CanvasTexture(canvas);
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;map.encoding=THREE.sRGBEncoding;
    return {canvas,context:canvas.getContext('2d'),map};
  }
  function roundedRect(context,x,y,width,height,radius) {
    context.beginPath();
    context.moveTo(x+radius,y);
    context.lineTo(x+width-radius,y);
    context.quadraticCurveTo(x+width,y,x+width,y+radius);
    context.lineTo(x+width,y+height-radius);
    context.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);
    context.lineTo(x+radius,y+height);
    context.quadraticCurveTo(x,y+height,x,y+height-radius);
    context.lineTo(x,y+radius);
    context.quadraticCurveTo(x,y,x+radius,y);
    context.closePath();
  }
  function drawChip(chip,number,meters,eta,name) {
    const {context,canvas,map}=chip;
    context.clearRect(0,0,canvas.width,canvas.height);
    const fill=context.createLinearGradient(0,0,640,180);
    fill.addColorStop(0,'#04173b');fill.addColorStop(.58,'#0b3474');fill.addColorStop(1,'#3f1745');
    roundedRect(context,18,14,604,152,28);
    context.fillStyle=fill;context.fill();
    context.lineWidth=8;context.strokeStyle='#ffd23f';context.stroke();
    roundedRect(context,29,25,582,130,20);
    context.lineWidth=2.5;context.strokeStyle='#7dfff0';context.stroke();
    context.fillStyle='#ffd23f';context.strokeStyle='#fff9e8';context.lineWidth=5;
    context.beginPath();context.arc(88,90,48,0,Math.PI*2);context.fill();context.stroke();
    context.fillStyle='#071a3d';context.font='1000 58px Arial';context.textAlign='center';context.textBaseline='middle';
    context.fillText(String(number),88,93);
    context.textAlign='left';context.textBaseline='alphabetic';
    context.fillStyle='#fff9df';context.font='900 34px Arial';
    context.fillText(`RING ${number}  ·  ${meters}M  ·  ${eta}`,154,82);
    context.fillStyle='#6ffff0';context.font='900 23px Arial';
    context.fillText(`${name.toUpperCase()}  ·  NEXT RING`,156,129);
    context.fillStyle='#ffd23f';context.font='900 28px Arial';context.textAlign='right';
    context.fillText('»',607,94);
    map.needsUpdate=true;
  }
  function course(scene,level) {
    const shared = new THREE.TorusGeometry(1,.032,12,112);
    const haloGeo = new THREE.TorusGeometry(1,.072,12,112);
    const energyGeo = new THREE.TorusGeometry(.9,.018,8,96);
    const gold = new THREE.MeshStandardMaterial({color:0xffd238,metalness:.66,roughness:.2,emissive:0x5b2b00,emissiveIntensity:1.15});
    const coinMaterial = new THREE.MeshStandardMaterial({color:0xffdf48,metalness:.58,roughness:.2,emissive:0x3f2200,side:THREE.DoubleSide});
    const chevronShape=new THREE.Shape();
    chevronShape.moveTo(-2.2,0);chevronShape.lineTo(0,2.5);chevronShape.lineTo(2.2,0);
    chevronShape.lineTo(1.05,-.25);chevronShape.lineTo(0,1.18);chevronShape.lineTo(-1.05,-.25);
    chevronShape.closePath();
    const chevronGeo=new THREE.ShapeGeometry(chevronShape);
    const beam = texture(64,256, context => {
      const gradient = context.createLinearGradient(0,0,64,0);
      gradient.addColorStop(0,'transparent');
      gradient.addColorStop(.47,'#59ffed');
      gradient.addColorStop(.53,'#59ffed');
      gradient.addColorStop(1,'transparent');
      context.fillStyle=gradient;
      context.fillRect(0,0,64,256);
    });
    const rings = level.gates.map(({east,alt,distance},index) => {
      const group = new THREE.Group();
      group.position.set(east,alt,-distance);
      scene.add(group);
      group.add(new THREE.Mesh(shared,gold));
      const haloMaterial=new THREE.MeshBasicMaterial({color:0xffe36b,transparent:true,opacity:.32,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false});
      const energyMaterial=new THREE.MeshBasicMaterial({color:0x72fff0,transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false});
      const halo=new THREE.Mesh(haloGeo,haloMaterial);
      const energy=new THREE.Mesh(energyGeo,energyMaterial);
      group.add(halo,energy);
      const coins = new THREE.Group();
      group.add(coins);
      for (let count=0;count<12;count++) {
        const angle=count*Math.PI/6;
        const coin=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.014,20),coinMaterial);
        coin.position.set(Math.cos(angle)*.83,Math.sin(angle)*.83,0);
        coin.rotation.x=Math.PI/2;
        coins.add(coin);
      }
      const label = new THREE.Sprite(new THREE.SpriteMaterial({
        map:numberMap(index+1),fog:false,depthWrite:false,toneMapped:false
      }));
      group.add(label);
      const pillar = new THREE.Sprite(new THREE.SpriteMaterial({
        map:beam,transparent:true,opacity:.57,depthWrite:false,blending:THREE.AdditiveBlending
      }));
      pillar.scale.set(10,alt-level.radius,1);
      pillar.position.set(east,(alt-level.radius)*.5,-distance);
      scene.add(pillar);
      const aura=flare(scene,0xffe27a,level.radius*3.6,east,alt,-distance);
      aura.material.opacity=0;
      return {group,coins,label,pillar,halo,haloMaterial,energy,energyMaterial,aura,burst:null,burstDone:false};
    });
    // Attached target chip, leader, dotted flight path and chevrons for the next gate.
    const chip=chipCanvas();
    const chipSprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:chip.map,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,fog:false
    }));
    chipSprite.renderOrder=20;chipSprite.visible=false;scene.add(chipSprite);
    const leaderGeometry=new THREE.BufferGeometry();
    leaderGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
    const leader=new THREE.Line(leaderGeometry,new THREE.LineBasicMaterial({color:0xffe36b,transparent:true,opacity:.95,depthTest:false,fog:false,toneMapped:false}));
    leader.frustumCulled=false;leader.renderOrder=19;leader.visible=false;scene.add(leader);
    const trajCount=32;
    const trajGeometry=new THREE.BufferGeometry();
    trajGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(trajCount*3),3));
    const trajLine=new THREE.Line(trajGeometry,new THREE.LineDashedMaterial({
      color:0xffffa8,dashSize:3.8,gapSize:1.35,transparent:true,opacity:1,depthWrite:false,depthTest:false,fog:false,toneMapped:false
    }));
    trajLine.frustumCulled=false;trajLine.renderOrder=18;trajLine.visible=false;scene.add(trajLine);
    const chevronMats=[
      new THREE.MeshBasicMaterial({color:0xffff74,side:THREE.DoubleSide,transparent:true,opacity:1,depthTest:false,depthWrite:false,fog:false,toneMapped:false}),
      new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:true,opacity:1,depthTest:false,depthWrite:false,fog:false,toneMapped:false})
    ];
    const chevrons=Array.from({length:6},(_,index)=>{
      const mesh=new THREE.Mesh(chevronGeo,chevronMats[index%2]);
      mesh.renderOrder=19;mesh.visible=false;scene.add(mesh);return mesh;
    });
    const nose=new THREE.Vector3(),targetPosition=new THREE.Vector3(),control=new THREE.Vector3();
    const point=new THREE.Vector3(),tangent=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    const forward=new THREE.Vector3(),anchor=new THREE.Vector3(),chipPosition=new THREE.Vector3();
    let lastChipKey='';
    return (state,clock) => {
      rings.forEach((ring,index) => {
        const {group,coins,label,pillar,halo,haloMaterial,energyMaterial,aura}=ring;
        const offset = index-state.next;
        const current = offset===0;
        const distance = level.gates[index].distance-state.distance;
        const visible = (state.mode!=='title'||state.shot==='cover') && offset>=-1 && offset<=4 && distance>-60;
        group.visible=visible;
        pillar.visible=visible && current;
        aura.visible=visible && current;
        if (!visible) return;
        const pulse=current? Math.sin(clock*3.4)*.02 : 0;
        group.scale.setScalar(level.radius*(1+pulse));
        coins.rotation.z=clock*(current?1.35:.65);
        haloMaterial.opacity=current?.42+.16*Math.sin(clock*4.2):.16;
        energyMaterial.opacity=current?.76:.24;
        aura.material.opacity=current?.18+.07*Math.sin(clock*4.2):0;
        aura.scale.setScalar(level.radius*(3.4+.18*Math.sin(clock*3.4)));
        label.visible=offset>0||(offset===0&&state.cameraMode==='cockpit');
        label.material.opacity=current ? 1 : Math.max(.31,.89-.14*offset);
        const scale = Math.max(.48,Math.min(1.48,distance/level.radius*.056));
        label.scale.setScalar(scale);
        label.position.y=1.18+scale*.52;
        if (index===state.next-1 && state.lastHit && !ring.burst && !ring.burstDone) {
          ring.burst=new THREE.Group();
          ring.burstDone=true;
          ring.burst.position.copy(group.position);
          scene.add(ring.burst);
          for(let coinIndex=0;coinIndex<18;coinIndex++) {
            const coin=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,.28,12),coinMaterial);
            const angle=coinIndex*Math.PI*2/18;
            coin.position.set(Math.cos(angle)*5.5,Math.sin(angle)*5.5,(coinIndex%3-1)*3);
            coin.userData.velocity=new THREE.Vector3(Math.cos(angle)*19,Math.sin(angle)*19,(coinIndex%3-1)*9);
            ring.burst.add(coin);
          }
          ring.burst.userData.started=clock;
        }
        if(ring.burst) {
          const age=clock-ring.burst.userData.started;
          if(age>1) { scene.remove(ring.burst);ring.burst=null;if(state.shot==='crisis'||state.shot==='cover')ring.burstDone=false; }
          else ring.burst.children.forEach(coin=>{
            coin.position.addScaledVector(coin.userData.velocity,.016);
            coin.rotation.y=age*12;
            coin.scale.setScalar(Math.max(.01,1-age));
          });
        }
      });
      const targetIndex=state.next;
      const targetRing=targetIndex>=0&&targetIndex<rings.length ? rings[targetIndex] : null;
      const targetGate=targetIndex>=0&&targetIndex<level.gates.length ? level.gates[targetIndex] : null;
      const targetDistance=targetGate ? targetGate.distance-state.distance : -1;
      const showTarget=!!targetRing&&!!targetGate&&state.mode!=='title'&&state.cameraMode!=='cockpit'&&targetDistance>9&&targetDistance<1100;
      chipSprite.visible=showTarget;leader.visible=showTarget;trajLine.visible=showTarget;
      chevrons.forEach(mesh=>mesh.visible=showTarget);
      if(!showTarget) return;
      targetPosition.copy(targetRing.group.position);
      right.set(Math.cos(state.heading),0,Math.sin(state.heading));
      const radius=level.radius;
      chipPosition.copy(targetPosition).addScaledVector(up,radius*.88).addScaledVector(right,radius*.44);
      const chipScale=Math.min(1.06,Math.max(.88,radius/27));
      const chipWidth=42*chipScale,chipHeight=chipWidth*180/640;
      chipSprite.position.copy(chipPosition);
      chipSprite.scale.set(chipWidth,chipHeight,1);
      const meters=Math.max(0,Math.round(targetDistance/5)*5);
      const etaSeconds=Math.max(0,Math.round(targetDistance/Math.max(state.speed,12)));
      const eta=`${Math.floor(etaSeconds/60)}:${String(etaSeconds%60).padStart(2,'0')}`;
      const chipKey=`${targetIndex}|${meters}|${eta}|${level.name}`;
      if(chipKey!==lastChipKey){lastChipKey=chipKey;drawChip(chip,targetIndex+1,meters,eta,level.name);}
      anchor.copy(targetPosition).addScaledVector(up,radius*.72).addScaledVector(right,radius*.72);
      const leaderPositions=leader.geometry.attributes.position;
      leaderPositions.setXYZ(0,anchor.x,anchor.y,anchor.z);
      leaderPositions.setXYZ(1,chipPosition.x,chipPosition.y-chipHeight*.44,chipPosition.z);
      leaderPositions.needsUpdate=true;
      const pitch=state.pitch||0,cp=Math.cos(pitch);
      forward.set(Math.sin(state.heading)*cp,Math.sin(pitch),-Math.cos(state.heading)*cp);
      nose.copy(state.position).addScaledVector(forward,5.45);nose.y+=.25;
      control.copy(nose).lerp(targetPosition,.5);
      control.y+=Math.min(18,targetDistance*.065);
      const positions=trajGeometry.attributes.position;
      for(let index=0;index<trajCount;index++){
        const t=index/(trajCount-1),inverse=1-t;
        const a=inverse*inverse,b=2*inverse*t,c=t*t;
        positions.setXYZ(index,nose.x*a+control.x*b+targetPosition.x*c,nose.y*a+control.y*b+targetPosition.y*c,nose.z*a+control.z*b+targetPosition.z*c);
      }
      positions.needsUpdate=true;
      trajGeometry.computeBoundingSphere();
      trajLine.computeLineDistances();
      const chevronSteps=[.2,.34,.48,.62,.75,.87];
      chevrons.forEach((mesh,index)=>{
        const t=chevronSteps[index],inverse=1-t;
        const a=inverse*inverse,b=2*inverse*t,c=t*t;
        point.set(nose.x*a+control.x*b+targetPosition.x*c,nose.y*a+control.y*b+targetPosition.y*c,nose.z*a+control.z*b+targetPosition.z*c);
        mesh.position.copy(point);
        tangent.copy(control).sub(nose).multiplyScalar(2*inverse).addScaledVector(targetPosition.clone().sub(control),2*t);
        let tx=tangent.x,ty=tangent.y;
        if(Math.hypot(tx,ty)<.02){tx=targetPosition.x-nose.x;ty=targetPosition.y-nose.y;}
        mesh.rotation.set(0,0,Math.atan2(ty,tx)-Math.PI/2);
        mesh.scale.setScalar((1.42+Math.sin(clock*6.5-index*.6)*.1)*Math.min(1.8,radius/20));
      });
    };
  }
  function slipstream(camera,seed) {
    const rng = random(seed);
    const geometry = new THREE.BufferGeometry();
    const points = new THREE.BufferAttribute(new Float32Array(66*6),3);
    geometry.setAttribute('position',points);
    const lines = new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
      transparent:true,color:0xfffbe8,depthWrite:false,opacity:.2
    }));
    lines.frustumCulled=false;
    camera.add(lines);
    const data = Array.from({length:66},() => [rng()*Math.PI*2,rng()*23+6,rng()*75]);
    const update = (clock,speed) => {
      lines.material.opacity = Math.max(0,(speed-28)*.006);
      data.forEach(([angle,radius,phase],index) => {
        const east=Math.cos(angle)*radius,alt=Math.sin(angle)*radius;
        const depth = (phase+clock*48)%75-76;
        points.setXYZ(index*2,east,alt,depth);
        points.setXYZ(index*2+1,east,alt,depth-speed*.045);
      });
      points.needsUpdate=true;
    };
    update.lines=lines;
    return update;
  }
  Object.assign(Mail,{course,slipstream});
})();
