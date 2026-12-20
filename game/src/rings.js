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
    const shared = new THREE.TorusGeometry(1,.026,10,112);
    const border = new THREE.TorusGeometry(1,.007,6,112);
    const arc = new THREE.TorusGeometry(1,.017,6,15,Math.PI*.132);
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
      const luminous = (color,opacity=1) => new THREE.MeshBasicMaterial({
        color,transparent:true,opacity,depthWrite:false,toneMapped:false,fog:false
      });
      const neon = luminous(0x24ffef);
      const rim = luminous(0xedffff);
      const halo = luminous(0x00ffdb,.1);
      halo.blending=THREE.AdditiveBlending;
      group.add(new THREE.Mesh(shared,neon));
      for (const [radius,material] of [[.958,rim],[1.041,rim],[1.094,neon]]) {
        const mesh = new THREE.Mesh(border,material);
        mesh.scale.setScalar(radius);
        group.add(mesh);
      }
      const accent = new THREE.Group();
      group.add(accent);
      for (let count=0;count<8;count++) {
        const segment = new THREE.Mesh(arc,rim);
        segment.rotation.z = count*Math.PI/4-.207;
        segment.scale.setScalar(1.094);
        accent.add(segment);
        const angle = count*Math.PI/4;
        const light = flare(accent,0x13ffe8,.67,Math.cos(angle),Math.sin(angle),.017);
        light.material.opacity=.83;
      }
      for (const thickness of [.08,.15,.23]) {
        accent.add(new THREE.Mesh(new THREE.TorusGeometry(1,thickness,8,90),halo));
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
      return {group,accent,rim,neon,halo,label,pillar};
    });
    return (state,clock) => {
      rings.forEach(({group,accent,rim,neon,halo,label,pillar},index) => {
        const offset = index-state.next;
        const current = offset===0;
        const distance = level.gates[index].distance-state.distance;
        const visible = offset>=-1 && offset<=4 && distance>-60 && state.mode!=='title';
        group.visible=visible;
        pillar.visible=visible && current;
        if (!visible) return;
        accent.visible=current;
        const pulse = Math.sin(clock*3.2);
        group.scale.setScalar(level.radius*(current ? 1+.012*pulse : 1));
        halo.opacity=.117+.043*pulse;
        neon.color.setHex(offset<0 ? (state.lastHit ? 0x3ae78b : 0xe25865) : 0x04ffe2);
        neon.opacity=current ? 1 : .53;
        rim.opacity=current ? .97 : .28;
        label.visible=offset>=0;
        label.material.opacity=current ? 1 : Math.max(.31,.89-.14*offset);
        const scale = Math.max(.48,Math.min(1.48,distance/level.radius*.056));
        label.scale.setScalar(scale);
        label.position.y=1.18+scale*.52;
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
