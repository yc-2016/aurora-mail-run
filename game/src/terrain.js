(() => {
  const { clamp, random, texture, flare } = Mail;
  const { sin, cos, abs, floor, max, min } = Math;
  function smooth(low, high, value) {
    const ratio = clamp((value-low)/(high-low),0,1);
    return ratio*ratio*(3-2*ratio);
  }
  function buildTerrain(scene, level, index, seed, preview=false) {
    const rng = random(seed + index*91);
    const field = Float32Array.from({ length: 65536 }, () => rng()*2-1);
    function noise(east, distance) {
      const col = floor(east), row = floor(distance);
      const across = smooth(0,1,east-col), along = smooth(0,1,distance-row);
      const base = (col + row*257) & 65535;
      return (field[base]*(1-across) + field[(base+1)&65535]*across)*(1-along)
        + (field[(base+257)&65535]*(1-across) + field[(base+258)&65535]*across)*along;
    }
    function center(distance) {
      const segment = (distance-270)/235;
      const left = clamp(floor(segment),0,level.path.length-1);
      const right = min(left+1,level.path.length-1);
      return level.path[left][0] + (level.path[right][0]-level.path[left][0])*smooth(left,left+1,segment);
    }
    function height(east, distance) {
      const offset = east - center(distance) - 29*sin(distance*.012) - 18*sin(distance*.022+1.4);
      const width = (index===1 ? 93 : 133) + 35*cos(distance*.012) + 19*sin(distance*.026);
      const shore = abs(offset) - width + noise(east/60,distance/70)*28 + noise(east/18,distance/21)*8;
      const coarse = noise(east/201,distance/247);
      const fine = noise(east/54,distance/51);
      const peaks = abs(noise(east/380+22,distance/350));
      const detail = 9*noise(east/25,distance/26) + fine*21 + coarse*69;
      const cliff = index===1 ? 100 : 45;
      let land = -12 + smooth(-36,17,shore)*20 + smooth(8,105,shore)*(cliff+detail*.69);
      land += smooth(41,490,shore)*(108+coarse*87+detail+peaks*112);
      land += smooth(220,970,shore)*(275+detail*2+peaks*186);
      if (index===1 && land>22) land += 4*sin(land*.145);
      const runway = max(abs(east)-77,abs(distance-level.strip-218)-251);
      return land + (5-land)*(1-smooth(0,53,runway));
    }
    const rock = level.rock.map(value => new THREE.Color(value));
    const turf = level.grass.map(value => new THREE.Color(value));
    const sand = new THREE.Color(index===2 ? '#7cbfcc' : '#f6c587');
    const snow = new THREE.Color(index===2 ? '#b5dbff' : '#ffecd9');
    const geometry = new THREE.PlaneGeometry(1,1,260,440);
    const positions = geometry.attributes.position;
    const colors = new THREE.BufferAttribute(new Float32Array(positions.count*3),3);
    const color = new THREE.Color();
    for (let point=0;point<positions.count;point++) {
      const col = point%261-130;
      const row = floor(point/261);
      const east = col*7.6 + Math.sign(col)*max(0,abs(col)-63)**2*.36 + (rng()-.5)*5;
      const distance = 3950-row*11 + max(0,63-row)**2*.42 + (rng()-.5)*7;
      const alt = height(east,distance);
      positions.setXYZ(point,east,alt,-distance);
      const slope = Math.hypot(height(east+5,distance)-alt,height(east,distance+5)-alt)/5;
      const stone = slope>.61 || alt>105 || (index===1 && alt>27);
      const palette = stone ? rock : turf;
      const band = .5+.27*noise(east/68,distance/75)+.16*sin(alt*.29+east*.025)+.1*rng();
      color.copy(palette[0]).lerp(palette[1],clamp(2*band,0,1)).lerp(palette[2],clamp(band*2-1,0,1));
      color.lerp(sand,1-smooth(1,8,alt));
      color.lerp(snow,smooth(0,40,alt+noise(east/42,distance/42)*48-(index===2 ? 115 : 319)-slope*28));
      colors.setXYZ(point,color.r,color.g,color.b);
    }
    geometry.setAttribute('color',colors);
    const mountain = new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      vertexColors:true, side:THREE.DoubleSide,
      uniforms: {
        mist:{ value:new THREE.Color(level.fog) },
        lightDir:{ value:new THREE.Vector3(...level.sun).normalize() },
        haze:{ value:index===1 ? .00132 : .00092 },
        night:{ value:index===2 ? 1 : 0 }
      },
      vertexShader:`
        varying vec3 place, pigment;
        void main(){
          place=position;
          pigment=color;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 place, pigment;
        uniform vec3 mist,lightDir;
        uniform float haze,night;
        void main(){
          vec3 normal=normalize(cross(dFdx(place),dFdy(place)));
          float facing=dot(normal,normalize(lightDir+vec3(.46,.51,.22)));
          float depth=length(place-cameraPosition);
          float lit=smoothstep(-.35,.8,facing);
          vec3 shade=mix(vec3(.48,.55,.72),vec3(1.33,1.14,.91),lit);
          vec3 land=pigment*shade + vec3(.026,.036,.095)*(1.-lit);
          land+=vec3(.08,.036,.002)*lit*(1.-night);
          float fog=1.-exp(-max(depth-68.,0.)*haze);
          vec3 dust=mix(mist*vec3(.77,.74,.91),mist,smoothstep(300.,1900.,depth));
          land=mix(land,dust,fog);
          gl_FragColor=vec4(land,1.);
        }`,
      extensions:{derivatives:true}
    }));
    scene.add(mountain);
    const batches = new Map();
    const shapes = {
      pine:new THREE.ConeGeometry(1,1,6),
      box:new THREE.BoxGeometry(1,1,1),
      stone:new THREE.DodecahedronGeometry(1,0),
      roof:new THREE.ConeGeometry(1,1,4),
      tower:new THREE.CylinderGeometry(.76,1,1,12),
      tube:new THREE.CylinderGeometry(1,1,1,12)
    };
    const transform = new THREE.Object3D();
    function put(shape, tint, east, alt, distance, width, tall, length, heading=0) {
      if (!batches.has(shape)) batches.set(shape,[]);
      transform.position.set(east,alt,-distance);
      transform.scale.set(width,tall,length);
      transform.rotation.y = heading;
      transform.updateMatrix();
      batches.get(shape).push([transform.matrix.clone(),new THREE.Color(tint).convertSRGBToLinear()]);
    }
    const leaves = index===2 ? ['#122d4e','#164359','#285e6d'] : index===1 ? ['#442646','#53384b','#753844'] : ['#103b43','#13504a','#226448'];
    for (let count=0;count<13600;count++) {
      const distance = rng()*4140-250;
      const east = (rng()-.5)*1180;
      const alt = height(east,distance);
      if (alt<.6 || alt>208 || (abs(east)<94 && distance>level.strip-75 && distance<level.strip+495)) continue;
      if (alt<6 || rng()<.17) {
        const size = 1+rng()**3*9;
        put('stone',index===1 ? '#954751' : '#586072',east,alt-1,distance,size,size*.8,size*.7,rng()*6);
      } else if (noise(east/72,distance/83)>.03 || rng()<.13) {
        const size = 6+rng()*14;
        const tint = leaves[floor(rng()*3)];
        put('pine',tint,east,alt+size*.26,distance,size*.25,size*.94,size*.25);
        put('pine',tint,east,alt+size*.63,distance,size*.18,size*.75,size*.18);
      }
    }
    function cottage(east, distance, ground, scale=1) {
      put('box','#fff0c8',east,ground+2*scale,distance,10*scale,9*scale,8*scale);
      put('roof','#cc4329',east,ground+8*scale,distance,9*scale,5*scale,7*scale,Math.PI/4);
      for (const side of [-1,1]) put('box','#ffb74d',east+side*2.7*scale,ground+4*scale,distance-4*scale,2*scale,2*scale,.2);
    }
    for (const [side,position] of [[1,353],[-1,907],[1,1460],[-1,2130],[1,2600]]) {
      let east = center(position);
      while (height(east,position)<10 && abs(east)<430) east+=side*3;
      const ground = height(east,position);
      put('stone','#6e6770',east,ground-6,position,16,9,16);
      put('tower','#fff0d9',east,ground+15,position,6,33,6);
      put('tube','#f03629',east,ground+22,position,5.25,7,5.25);
      put('tube','#283349',east,ground+32,position,6,2,6);
      put('tube','#fff594',east,ground+36,position,3.8,6,3.8);
      put('pine','#c52b27',east,ground+41,position,6,5,6);
      flare(scene,0xffb642,38,east,ground+36,-position+3.9);
      for (let house=0;house<11;house++) {
        const offset = east + side*(rng()*48+7);
        const along = position+house*15-80;
        const base = height(offset,along);
        if (base>4 && base<42) cottage(offset,along,base,.75+rng()*.55);
      }
    }
    const strip = level.strip;
    put('box','#313748',0,5,strip+215,50,.6,430);
    for (let step=0;step<22;step++) {
      const along = strip+step*20;
      if (step>3) put('box','#fff9df',0,5.33,along,1,.05,10);
      for (const side of [-1,1]) {
        const tint = step===0 ? 0x37ffaf : step>17 ? 0xff4924 : 0xffdd85;
        put('box',tint,side*25,5.63,along,1.4,.7,1.4);
        flare(scene,tint,11,side*25,6.1,-along);
        if (step<6) put('box','#ffffef',side*(3+step*3.4),5.36,strip+12,2,.05,14);
      }
    }
    for (const side of [-1,1]) {
      put('box','#ffffeb',side*23.4,5.36,strip+215,.5,.06,426);
      put('box','#ffffeb',side*14,5.36,strip+85,5,.06,22);
      for (let light=1;light<=9;light++) {
        flare(scene,0x53ffdb,9,side*19,5.1,-strip+light*11);
      }
    }
    const numbers = texture(256,256, context => {
      context.font='900 174px Arial';
      context.fillStyle='white';
      context.textAlign='center';
      context.fillText('36',128,186);
    });
    const marking = new THREE.Mesh(new THREE.PlaneGeometry(26,30),new THREE.MeshBasicMaterial({map:numbers,transparent:true}));
    marking.rotation.x = -Math.PI/2;
    marking.position.set(0,5.39,-strip-43);
    scene.add(marking);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(50,430),new THREE.ShadowMaterial({opacity:.45}));
    shadow.rotation.x = -Math.PI/2;
    shadow.receiveShadow = true;
    shadow.position.set(0,5.42,-strip-215);
    scene.add(shadow);
    for (let building=0;building<6;building++) {
      cottage(-54,strip+52+building*53,5,2.4);
    }
    put('tower','#a8b7cc',55,19,strip+126,5,30,5);
    put('tube','#183659',55,35,strip+126,9,6,9);
    put('tube','#ffb453',55,37,strip+126,9.1,1,9.1);
    flare(scene,0xff1818,15,55,40,-strip-126);
    const archMaterial=new THREE.MeshLambertMaterial({color:0xffffff});
    const checkMaterial=new THREE.MeshLambertMaterial({color:0xed2638});
    for(const side of [-1,1]) {
      const post=new THREE.Mesh(new THREE.BoxGeometry(2,12,2),archMaterial);
      post.position.set(side*24,12,-strip+12);scene.add(post);
      const cap=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),checkMaterial);
      cap.position.set(side*24,18,-strip+12);scene.add(cap);
    }
    for(let tile=0;tile<10;tile++) {
      const block=new THREE.Mesh(new THREE.BoxGeometry(4.8,2,2),tile%2?checkMaterial:archMaterial);
      block.position.set(-21.6+tile*4.8,18,-strip+12);scene.add(block);
    }
    const castleEast=102,castleDistance=strip+28,castleGround=height(castleEast,castleDistance);
    put('box','#fff1cc',castleEast,castleGround+8,castleDistance,24,16,18);
    put('box','#fff1cc',castleEast-12,castleGround+14,castleDistance,8,28,8);
    put('box','#fff1cc',castleEast+12,castleGround+14,castleDistance,8,28,8);
    put('roof','#ef3448',castleEast-12,castleGround+30,castleDistance,7,9,7,Math.PI/4);
    put('roof','#ef3448',castleEast+12,castleGround+30,castleDistance,7,9,7,Math.PI/4);
    if(preview) {
      const gate=level.gates[2];
      const propEast=gate.east+82,propDistance=gate.distance+5,propGround=height(propEast,propDistance);
      const pipeMat=new THREE.MeshLambertMaterial({color:0x18a94a});
      const rimMat=new THREE.MeshLambertMaterial({color:0x39d866});
      const pipe=new THREE.Mesh(new THREE.CylinderGeometry(10,10,26,20),pipeMat);
      pipe.position.set(propEast,propGround+13,-propDistance);scene.add(pipe);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(13,13,5,20),rimMat);
      rim.position.set(propEast,propGround+27,-propDistance);scene.add(rim);
      const blockMaterial=new THREE.MeshLambertMaterial({color:0xef8a21});
      const block=new THREE.Mesh(new THREE.BoxGeometry(15,15,15),blockMaterial);
      block.position.set(gate.east-60,gate.alt+44,-gate.distance-28);scene.add(block);
      const starShape=new THREE.Shape();
      for(let point=0;point<10;point++) {
        const angle=-Math.PI/2+point*Math.PI/5,radius=point%2?3.3:7;
        const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
        if(point===0) starShape.moveTo(x,y); else starShape.lineTo(x,y);
      }
      starShape.closePath();
      const star=new THREE.Mesh(new THREE.ShapeGeometry(starShape),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
      star.position.set(block.position.x,block.position.y,block.position.z+7.6);scene.add(star);
      const miniCastleEast=gate.east-104,miniCastleDistance=gate.distance+34,miniGround=height(miniCastleEast,miniCastleDistance);
      put('box','#fff1cc',miniCastleEast,miniGround+7,miniCastleDistance,20,14,14);
      for(const side of [-1,1]) {
        put('tower','#fff1cc',miniCastleEast+side*10,miniGround+14,miniCastleDistance,6,28,6);
        put('roof','#ef3448',miniCastleEast+side*10,miniGround+30,miniCastleDistance,6,8,6,Math.PI/4);
      }
      const enemyEast=gate.east+46,enemyDistance=gate.distance-22,enemyGround=height(enemyEast,enemyDistance);
      const shellMaterial=new THREE.MeshLambertMaterial({color:[0x33b95b,0xd85642,0x38b8a0][index]});
      const turtle=new THREE.Mesh(new THREE.SphereGeometry(8,16,12),shellMaterial);
      turtle.scale.set(1.2,.75,1);turtle.position.set(enemyEast,enemyGround+8,-enemyDistance);scene.add(turtle);
      const mushroomCap=new THREE.Mesh(new THREE.SphereGeometry(8,16,12),new THREE.MeshLambertMaterial({color:[0xe93646,0xffbd57,0xa65cff][index]}));
      mushroomCap.scale.set(1,.57,1);mushroomCap.position.set(enemyEast-23,enemyGround+18,-enemyDistance-18);scene.add(mushroomCap);
      const mushroomStem=new THREE.Mesh(new THREE.CylinderGeometry(4,5,12,12),new THREE.MeshLambertMaterial({color:0xfff3d8}));
      mushroomStem.position.set(enemyEast-23,enemyGround+10,-enemyDistance-18);scene.add(mushroomStem);
      block.userData.bobBase=block.position.y;
      block.userData.bob=true;
      height.update=clock=>{ block.position.y=block.userData.bobBase+Math.sin(clock*2.3)*2.5;block.rotation.y=clock*.35; };
    }
    for (const [shape,items] of batches) {
      const mesh = new THREE.InstancedMesh(shapes[shape],new THREE.MeshLambertMaterial({toneMapped:false}),items.length);
      items.forEach(([matrix,tint],idx) => {
        mesh.setMatrixAt(idx,matrix);
        mesh.setColorAt(idx,tint);
      });
      scene.add(mesh);
    }
    if(!height.update) height.update=()=>{};
    return height;
  }
  Mail.buildTerrain = buildTerrain;
})();
