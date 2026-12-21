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
  function course(scene,level) {
    const shared = new THREE.TorusGeometry(1,.032,12,112);
    const gold = new THREE.MeshStandardMaterial({color:0xffc928,metalness:.68,roughness:.22,emissive:0x442600});
    const coinMaterial = new THREE.MeshStandardMaterial({color:0xffdf48,metalness:.58,roughness:.2,emissive:0x3f2200,side:THREE.DoubleSide});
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
      return {group,coins,label,pillar,burst:null,burstDone:false};
    });
    return (state,clock) => {
      rings.forEach((ring,index) => {
        const {group,coins,label,pillar}=ring;
        const offset = index-state.next;
        const current = offset===0;
        const distance = level.gates[index].distance-state.distance;
        const visible = offset>=-1 && offset<=4 && distance>-60 && state.mode!=='title';
        group.visible=visible;
        pillar.visible=visible && current;
        if (!visible) return;
        group.scale.setScalar(level.radius);
        coins.rotation.z=clock*(current?1.35:.65);
        label.visible=offset>=0;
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
