(() => {
  const { clamp, random, texture, flare } = Mail;
  const { sin, cos, abs, floor, max, min } = Math;
  function smooth(low, high, value) {
    const ratio = clamp((value-low)/(high-low),0,1);
    return ratio*ratio*(3-2*ratio);
  }
  function buildTerrain(scene, level, index, seed, preview=false, shot=null) {
    const rng = random(seed + index*91);
    const spinningCoins=[];
    const previewAnimators=[];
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
    const groundAt = (east, distance) => height(east, distance);
    const rock = level.rock.map(value => new THREE.Color(value));
    const turf = level.grass.map(value => new THREE.Color(value));
    const sand = new THREE.Color(index===0 ? '#d5ed79' : index===1 ? '#f0b455' : '#603e4b');
    const snow = new THREE.Color(index===2 ? '#b5a1ad' : '#ffecd9');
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
        night:{ value:0 }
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
      ball:new THREE.SphereGeometry(1,8,6),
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
    const leaves = index===2 ? ['#252442','#353451','#49465a'] : index===1 ? ['#8a542b','#ad6631','#c78a3e'] : ['#087427','#12892d','#168c31'];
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
        if(index===1){put('box','#218b3c',east,alt+size*.4,distance,2.3,size*.9,2.3);put('box','#218b3c',east,alt+size*.72,distance,4.6,2.3,2.3);}
        else if(index===2){put('pine','#3b2b68',east,alt+size*.26,distance,size*.25,size*.94,size*.25);put('pine','#583a79',east,alt+size*.63,distance,size*.18,size*.75,size*.18);}
        else {put('pine',tint,east,alt+size*.26,distance,size*.25,size*.94,size*.25);put('pine',tint,east,alt+size*.63,distance,size*.18,size*.75,size*.18);}
      }
    }
    function cottage(east, distance, ground, scale=1) {
      put('box','#fff0c8',east,ground+2*scale,distance,10*scale,9*scale,8*scale);
      put('roof','#cc4329',east,ground+8*scale,distance,9*scale,5*scale,7*scale,Math.PI/4);
      for (const side of [-1,1]) put('box','#ffb74d',east+side*2.7*scale,ground+4*scale,distance-4*scale,2*scale,2*scale,.2);
    }
    function platformProps() {
      const basic = (color, options = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
      const outlineMat = basic('#21162c', { side: THREE.BackSide });
      const brickCanvas = texture(64, 64, context => {
        const palette = index === 0
          ? ['#d4823e', '#9e4b26', '#b95c2e']
          : index === 1
            ? ['#f2c77a', '#b96f38', '#d58b47']
            : ['#8b6a92', '#3d2b4b', '#553862'];
        context.fillStyle = palette[0];
        context.fillRect(0, 0, 64, 64);
        for (let row = 0; row < 4; row++) {
          const y = row * 16;
          context.fillStyle = row % 2 ? palette[1] : palette[2];
          if (row % 2) {
            context.fillRect(2, y + 2, 28, 12);
            context.fillRect(34, y + 2, 28, 12);
          } else {
            context.fillRect(0, y + 2, 14, 12);
            context.fillRect(18, y + 2, 28, 12);
            context.fillRect(50, y + 2, 14, 12);
          }
        }
      });
      brickCanvas.wrapS = brickCanvas.wrapT = THREE.RepeatWrapping;
      brickCanvas.magFilter = THREE.NearestFilter;
      brickCanvas.minFilter = THREE.NearestFilter;
      brickCanvas.encoding = THREE.sRGBEncoding;
      const brickMat = basic(0xffffff, { map: brickCanvas });
      const questionCanvas = texture(64, 64, context => {
        context.fillStyle = '#ffa31d';
        context.fillRect(0, 0, 64, 64);
        context.strokeStyle = '#8c3c12';
        context.lineWidth = 5;
        context.strokeRect(3, 3, 58, 58);
        context.fillStyle = '#fff5c8';
        for (const [x, y] of [[10, 10], [50, 10], [10, 50], [50, 50]]) context.fillRect(x, y, 4, 4);
        context.font = '900 46px Arial Black, Arial';
        context.textAlign = 'center';
        context.fillText('?', 32, 50);
      });
      questionCanvas.magFilter = THREE.NearestFilter;
      questionCanvas.minFilter = THREE.NearestFilter;
      questionCanvas.encoding = THREE.sRGBEncoding;
      const questionMat = basic(0xffffff, { map: questionCanvas });
      const mats = {
        red: basic('#e9323e'), redDark: basic('#ad1f2d'), white: basic('#fff9e8'),
        green: basic('#1bb94a'), greenDark: basic('#0d7d36'), greenLight: basic('#55e263'),
        gold: basic('#ffd12e'), goldDark: basic('#d69216'), brown: basic('#8c4823'),
        brownDark: basic('#4b2517'), tan: basic('#f2c38c'), black: basic('#1a1322'),
        yellow: basic('#ffd63a'), orange: basic('#ff981e'), skin: basic('#ffc58a'),
        blue: basic('#2d68df'), shell: basic('#25b65b'), shellDark: basic('#0f7d3d'),
        hill: basic(index === 0 ? '#2fc24d' : index === 1 ? '#dc9a52' : '#3c2e68'),
        hillDark: basic(index === 0 ? '#15933a' : index === 1 ? '#ae6c39' : '#241b47'),
        lava: basic('#e52d22'), lavaGlow: basic('#ff7a1c')
      };
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const sphereGeos = new Map();
      const sphereGeo = segments => {
        if (!sphereGeos.has(segments)) sphereGeos.set(segments, new THREE.SphereGeometry(1, segments, Math.max(6, segments - 2)));
        return sphereGeos.get(segments);
      };
      const animators = [];

      function addBox(material, x, y, distance, width, height, length, outline = false, edge = .28) {
        const mesh = new THREE.Mesh(boxGeo, material);
        mesh.position.set(x, y, -distance);
        mesh.scale.set(width, height, length);
        scene.add(mesh);
        if (outline) {
          const rim = new THREE.Mesh(boxGeo, outlineMat);
          rim.position.copy(mesh.position);
          rim.scale.set(width + edge, height + edge, length + edge);
          scene.add(rim);
        }
        return mesh;
      }
      function addBall(material, x, y, distance, rx, ry, rz, segments = 10, outline = false, edge = .24) {
        const geometry = sphereGeo(segments);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, -distance);
        mesh.scale.set(rx, ry, rz);
        scene.add(mesh);
        if (outline) {
          const rim = new THREE.Mesh(geometry, outlineMat);
          rim.position.copy(mesh.position);
          rim.scale.set(rx + edge, ry + edge, rz + edge);
          scene.add(rim);
        }
        return mesh;
      }
      function partBox(parent, material, x, y, z, width, height, length, outline = false, edge = .24) {
        const mesh = new THREE.Mesh(boxGeo, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(width, height, length);
        parent.add(mesh);
        if (outline) {
          const rim = new THREE.Mesh(boxGeo, outlineMat);
          rim.position.copy(mesh.position);
          rim.scale.set(width + edge, height + edge, length + edge);
          parent.add(rim);
        }
        return mesh;
      }
      function partBall(parent, material, x, y, z, rx, ry, rz, segments = 8, outline = false, edge = .2) {
        const geometry = sphereGeo(segments);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(rx, ry, rz);
        parent.add(mesh);
        if (outline) {
          const rim = new THREE.Mesh(geometry, outlineMat);
          rim.position.copy(mesh.position);
          rim.scale.set(rx + edge, ry + edge, rz + edge);
          parent.add(rim);
        }
        return mesh;
      }
      function partCylinder(parent, material, x, y, z, radiusTop, radiusBottom, height, segments = 8, outline = false) {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        if (outline) {
          const rim = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop + .18, radiusBottom + .18, height + .2, segments), outlineMat);
          rim.position.copy(mesh.position);
          parent.add(rim);
        }
        return mesh;
      }

      function brickBlock(x, y, distance, size = 8.6, height = size, question = false) {
        return addBox(question ? questionMat : brickMat, x, y, distance, size, height, size, true, .28);
      }

      const coinGeo = new THREE.CylinderGeometry(2.45, 2.45, .86, 12);
      const coinRimGeo = new THREE.CylinderGeometry(2.65, 2.65, .68, 12);
      const coinMarkGeo = new THREE.BoxGeometry(.46, 2.65, .96);
      function addCoin(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        const rim = new THREE.Mesh(coinRimGeo, mats.goldDark);
        rim.rotation.x = Math.PI / 2;
        group.add(rim);
        const disk = new THREE.Mesh(coinGeo, mats.gold);
        disk.rotation.x = Math.PI / 2;
        group.add(disk);
        const mark = new THREE.Mesh(coinMarkGeo, mats.yellow);
        group.add(mark);
        spinningCoins.push(group);
        return group;
      }

      function addPipe(x, y, distance, height = 18, withPlant = true, phase = 0) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        scene.add(group);
        partBox(group, mats.green, 0, height / 2, 0, 9, height, 9, true, .32);
        partBox(group, mats.greenLight, 0, height + 1.5, 0, 12, 3.6, 12, true, .32);
        partBox(group, mats.greenDark, 0, height - 1.3, 0, 9.4, 1.8, 9.4, false);
        if (!withPlant) return;
        const plant = new THREE.Group();
        plant.position.y = height + 2;
        group.add(plant);
        partBox(plant, mats.green, 0, 2.2, 0, 2.6, 5.2, 2.6, true, .25);
        const head = new THREE.Group();
        head.position.y = 7.3;
        plant.add(head);
        partBall(head, mats.red, 0, 0, 0, 3.5, 3.2, 3.4, 10, true, .28);
        for (const [sx, sy, sz, ss] of [[-1.7, 1.0, 2.7, .85], [1.5, .9, 2.75, .75], [0, -.7, 3.1, .7], [-2.2, -.4, 1.8, .65]]) {
          partBall(head, mats.white, sx, sy, sz, ss, ss, ss * .36, 8);
        }
        partBox(head, mats.black, 0, -1.55, 2.66, 3.3, 1.05, .55, false);
        for (const tx of [-1.15, -.38, .38, 1.15]) partBox(head, mats.white, tx, -1.95, 3.02, .46, .62, .28, false);
        const jaw = new THREE.Group();
        jaw.position.set(0, -1.55, 1.7);
        head.add(jaw);
        partBox(jaw, mats.red, 0, -.35, 1.1, 3.5, 1.15, 1.45, true, .22);
        for (const tx of [-1.15, -.38, .38, 1.15]) partBox(jaw, mats.white, tx, .3, 1.75, .46, .56, .28, false);
        animators.push(clock => {
          plant.position.y = height + 2 + Math.sin(clock * 2.5 + phase) * 2.2;
          jaw.rotation.x = .12 + Math.max(0, Math.sin(clock * 5.2 + phase)) * .38;
        });
      }

      function addCrawler(x, y, distance, scale = 1.1, facing = 1, phase = 0) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        group.rotation.y = facing < 0 ? Math.PI : 0;
        scene.add(group);
        partBox(group, mats.brownDark, -2.0, .9, .4, 2.5, 1.5, 3.4, true, .25);
        partBox(group, mats.brownDark, 2.0, .9, .4, 2.5, 1.5, 3.4, true, .25);
        partBall(group, mats.tan, 0, 4.0, .2, 3.9, 3.3, 3.4, 10, true, .28);
        partBall(group, mats.brown, 0, 7.0, 0, 5.2, 2.9, 4.8, 10, true, .28);
        for (const side of [-1, 1]) {
          partBall(group, mats.white, side * 1.55, 5.25, 3.25, .95, 1.05, .4, 8, true, .12);
          partBall(group, mats.black, side * 1.32, 5.05, 3.65, .38, .52, .2, 8);
          const brow = partBox(group, mats.black, side * 1.6, 6.45, 3.45, 2.2, .48, .42, false);
          brow.rotation.z = side * .36;
        }
        partBox(group, mats.black, 0, 3.55, 3.55, 2.1, .28, .28, false);
        animators.push(clock => {
          group.position.y = y + Math.abs(Math.sin(clock * 4.8 + phase)) * 1.0;
          group.rotation.z = Math.sin(clock * 4.8 + phase) * .09;
        });
      }

      function addShellback(x, y, distance, scale = 1, facing = 1, phase = 0) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        group.rotation.y = facing < 0 ? Math.PI : 0;
        scene.add(group);
        partBox(group, mats.greenDark, -1.9, .9, 1.0, 2.2, 1.3, 2.8, true, .22);
        partBox(group, mats.greenDark, 1.9, .9, 1.0, 2.2, 1.3, 2.8, true, .22);
        partBall(group, mats.shell, 0, 5.5, 0, 4.5, 4.1, 3.9, 12, true, .3);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(4.25, .72, 6, 16), mats.white);
        rim.position.set(0, 5.5, 1.2);
        group.add(rim);
        partBall(group, mats.shellDark, -1.5, 6.1, 3.2, .95, .95, .32, 8);
        partBall(group, mats.shellDark, 1.3, 5.0, 3.35, .8, .8, .3, 8);
        partBall(group, mats.yellow, 0, 9.0, 2.2, 2.5, 2.35, 2.2, 10, true, .24);
        for (const side of [-1, 1]) {
          partBall(group, mats.white, side * .85, 9.65, 4.2, .55, .68, .22, 8, true, .1);
          partBall(group, mats.black, side * .85, 9.55, 4.45, .24, .34, .12, 8);
        }
        partBox(group, mats.orange, 0, 8.35, 4.45, 1.4, .45, .5, true, .1);
        animators.push(clock => {
          group.position.y = y + Math.abs(Math.sin(clock * 4.2 + phase)) * .8;
          group.rotation.z = Math.sin(clock * 4.2 + phase) * .08;
        });
      }

      function addMushroom(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBox(group, mats.white, 0, 3.2, 0, 2.7, 6.4, 2.7, true, .24);
        partBall(group, mats.red, 0, 8.2, 0, 5.0, 3.5, 4.6, 12, true, .3);
        for (const [sx, sy, sz, ss] of [[-1.8, 8.3, 4.25, .9], [1.7, 8.6, 4.05, .82], [0, 7.4, 4.6, .74], [0, 10.1, 1.2, .7]]) {
          partBall(group, mats.white, sx, sy, sz, ss, ss, ss * .36, 8);
        }
      }

      function addVillageHouse(x, y, distance, scale = 1, roofMaterial = mats.red) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBox(group, brickMat, 0, 7, 0, 17, 14, 13, true, .3);
        partBox(group, mats.black, 0, 5.5, 6.7, 4.2, 7, .55, false);
        partBox(group, mats.yellow, -5, 8, 6.75, 3.2, 3.2, .5, true, .12);
        partBox(group, mats.yellow, 5, 8, 6.75, 3.2, 3.2, .5, true, .12);
        partBall(group, roofMaterial, 0, 16, 0, 11, 5.2, 8.8, 10, true, .3);
        partBox(group, questionMat, 0, 22, 0, 5.2, 5.2, 5.2, true, .22);
        partBox(group, mats.greenDark, 0, 25.5, 0, 3.4, 2.2, 3.4, true, .16);
      }

      function addHill(x, y, distance, width, height, length, material, spotMaterial = null) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        scene.add(group);
        partBall(group, material, 0, height * .36, 0, width * .5, height * .5, length * .5, 12, true, .38);
        if (spotMaterial) {
          for (const [sx, sy, ss] of [[-width * .16, height * .3, 2.4], [width * .12, height * .46, 2.0], [-width * .05, height * .58, 1.6]]) {
            partBall(group, spotMaterial, sx, sy, length * .46, ss, ss * .7, .5, 8);
          }
        }
      }

      function addBush(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBall(group, mats.greenLight, 0, 2.6, 0, 3.4, 2.6, 2.8, 8, true, .24);
        partBall(group, mats.green, -3.1, 2.1, 0, 2.8, 2.2, 2.5, 8, true, .22);
        partBall(group, mats.green, 3.1, 2.1, 0, 2.8, 2.2, 2.5, 8, true, .22);
      }

      function addCactus(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBox(group, mats.green, 0, 9, 0, 3.2, 18, 3.2, true, .26);
        partBox(group, mats.green, -4.4, 11, 0, 5.8, 2.8, 2.8, true, .22);
        partBox(group, mats.green, -6.7, 14, 0, 2.8, 8, 2.8, true, .22);
        partBox(group, mats.green, 4.2, 9.6, 0, 5.4, 2.8, 2.8, true, .22);
        partBox(group, mats.green, 6.1, 12.3, 0, 2.8, 7, 2.8, true, .22);
        partBall(group, mats.gold, 0, 18.4, 0, 1.3, .8, 1.3, 8);
      }

      function addTorch(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBox(group, mats.brownDark, 0, 6, 0, 1.4, 12, 1.4, true, .2);
        partBox(group, mats.orange, 0, 14, 0, 2.6, 3.4, 2.6, true, .2);
        partBox(group, mats.yellow, 0, 15.2, 0, 1.4, 2.2, 1.4, false);
        flare(scene, 0xff4b20, 22 * scale, x, y + 16 * scale, -distance);
      }

      function addLava(x, y, distance, width, length) {
        addBox(mats.lava, x, y, distance, width, 1.8, length, true, .3);
        addBox(mats.lavaGlow, x, y + 1.1, distance, width * .22, .3, length * .65, false);
        flare(scene, 0xff4a18, 34, x, y + 4, -distance);
      }

      function addCastle(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partBox(group, brickMat, 0, 7, 0, 18, 14, 14, true, .34);
        partBox(group, brickMat, -7, 13, 0, 6, 12, 6, true, .3);
        partBox(group, brickMat, 7, 13, 0, 6, 12, 6, true, .3);
        partBox(group, mats.black, 0, 4.5, 7.2, 4.5, 7, .5, false);
        for (const bx of [-6, -2, 2, 6]) partBox(group, brickMat, bx, 14.8, 0, 3.4, 3, 14.4, true, .22);
        for (const tx of [-7, 7]) partBox(group, brickMat, tx, 20, 0, 7, 3, 7, true, .24);
      }

      function addFlag(x, y, distance, scale = 1) {
        const group = new THREE.Group();
        group.position.set(x, y, -distance);
        group.scale.setScalar(scale);
        scene.add(group);
        partCylinder(group, mats.white, 0, 14, 0, .55, .55, 28, 8, true);
        partBall(group, mats.gold, 0, 28, 0, 1.0, 1.0, 1.0, 8, true, .14);
        partBox(group, mats.green, 5, 23, 0, 9, 6, .75, true, .22);
      }

      function addDiorama(east, alt, distance, seedIndex, facing = 1, cover = false, compact = false) {
        const baseY = alt - 25;
        const top = baseY + 3.5;
        const count = compact ? 5 : 7;
        for (let block = 0; block < count; block++) {
          brickBlock(east + (block - (count - 1) / 2) * 9.2, baseY, distance + (block % 2 ? 2 : -2), 8.7, 8.7, false);
        }
        for (let block = 1; block < count - 1; block += 2) {
          brickBlock(east + (block - (count - 1) / 2) * 9.2, baseY - 7.4, distance, 8.4, 7, false);
        }
        for (let block = 0; block < 3; block++) {
          brickBlock(east + 30 + (block - 1) * 9.5, alt + 12, distance + 14, 8.6, 8.6, block === 1);
        }
        if (!compact) brickBlock(east - 36, alt + 5, distance + 12, 8.6, 8.6, true);
        addPipe(east - (cover ? 18 : 26), top, distance + 4, cover ? 14 : 18, true, seedIndex * .9);
        addVillageHouse(east + (cover ? 24 : 42), baseY, distance + 24, compact ? .72 : .9, index === 2 ? mats.shell : mats.red);
        if (!compact) addVillageHouse(east - 48, baseY - 2, distance + 34, .7, index === 1 ? mats.gold : mats.redDark);
        addMushroom(east - (cover ? 4 : 8), top, distance + 9, cover ? .95 : 1.0);
        addBush(east + (cover ? 6 : -38), top, distance + 2, .95);
        if (!cover) {
          addCrawler(east + 11, top, distance - 1, 1.08, facing, seedIndex * 1.3);
          addShellback(east + 27, top, distance + 4, 1.02, facing, seedIndex * 1.1);
        } else {
          addBush(east + 34, top, distance + 3, 1.0);
        }
        const coins = compact ? 4 : 6;
        for (let coin = 0; coin < coins; coin++) {
          const ratio = coins === 1 ? 0 : coin / (coins - 1);
          addCoin(east - 30 + ratio * 60, alt + 24 + Math.sin(ratio * Math.PI) * 7, distance + 20, .9);
        }
        for (let coin = 0; coin < 4; coin++) addCoin(east - 18 + coin * 12, alt - 10, distance - 8, .72);
        if (!compact) {
          const hillX = east + (seedIndex % 2 ? 52 : -52);
          addHill(hillX, baseY - 6, distance + 44, 50, 30, 28, mats.hill, index === 0 ? mats.hillDark : null);
        }
        if (index === 1) {
          addCactus(east + 38, top, distance + 10, compact ? .88 : 1.05);
          addHill(east - 46, baseY - 9, distance + 55, 34, 18, 22, basic('#d08a47'), null);
        }
        if (index === 2) {
          addLava(east, baseY - 9, distance + 8, compact ? 48 : 64, 18);
          addTorch(east + 18, top, distance + 12, .9);
          addTorch(east - 42, top, distance + 8, .8);
        }
        if (!compact && (seedIndex === 0 || seedIndex === 2)) {
          addCastle(east + 50, baseY - 2, distance + 32, .72);
          addFlag(east - 52, top, distance + 12, .72);
        } else if (cover) {
          addFlag(east + 44, top, distance + 20, .68);
        }
      }

      for (let gateIndex = 0; gateIndex < Math.min(5, level.gates.length); gateIndex++) {
        const gate = level.gates[gateIndex];
        addDiorama(gate.east, gate.alt, gate.distance, gateIndex, 1, false, false);
        if (preview && gateIndex < 5) {
          addDiorama(gate.east + (gateIndex % 2 ? -34 : 34), gate.alt - 2, gate.distance - 55, gateIndex + 4, 1, false, true);
        }
      }
      if (preview) {
        addDiorama(22, 86, 98, 0, -1, true, false);
        addHill(48, 58, 68, 58, 38, 34, mats.hill, index === 0 ? mats.hillDark : null);
        const flyBase=52;
        addHill(68,36,172,82,35,150,mats.hill,index===0?mats.hillDark:null);
        addHill(-72,36,172,82,35,150,mats.hill,index===0?mats.hillDark:null);
        addDiorama(31,flyBase+27,236,7,-1,true,false);
        addDiorama(-42,flyBase+25,174,5,1,true,true);
        for(let block=0;block<7;block++) brickBlock(-9+block*9.4,flyBase+57+Math.sin(block*.9)*2,126,8.5,8.5,block===2||block===4);
        addHill(-35,50,146,38,26,28,mats.hill,index===0?mats.hillDark:null);
        addHill(60,47,196,40,27,30,mats.hill,index===0?mats.hillDark:null);
        addPipe(-27,74,146,24,true,2.6);
        addPipe(57,72,196,22,true,1.4);
        addCrawler(39,flyBase+9,235,1.25,-1,1.2);
        addCrawler(21,flyBase+9,231,1.14,-1,2.4);
        addShellback(55,flyBase+9,238,1.18,-1,.8);
        addMushroom(-68,flyBase+12,194,.95);
        addHill(79,38,298,58,36,36,mats.hill,index===0?mats.hillDark:null);
        addCastle(79,64,298,1.18);
        addFlag(-10,flyBase,310,1.12);
        const keepEast=center(585)+54;
        addHill(keepEast,40,585,58,38,40,mats.hill,index===0?mats.hillDark:null);
        addCastle(keepEast,68,585,1.16);
        addFlag(center(552)-46,flyBase-4,552,.98);
        for(let block=0;block<5;block++){
          const blockEast=center(548)+(block-2)*9.6;
          brickBlock(blockEast,106+Math.sin(block*1.1)*2.4,548,8.8,8.8,block===1||block===3);
        }
        for(let coin=0;coin<10;coin++){
          const ratio=coin/9;
          addCoin(center(528)-38+ratio*76,116+Math.sin(ratio*Math.PI)*18,528+Math.sin(ratio*Math.PI)*24,1.06);
        }
        for(let coin=0;coin<13;coin++){
          const ratio=coin/12;
          addCoin(-48+ratio*112,flyBase+29+Math.sin(ratio*Math.PI)*28,156+ratio*74,.9);
        }
        for(let coin=0;coin<8;coin++) addCoin(-28+coin*8.4,flyBase+18+Math.sin(coin*.8)*4,114,.68);
        for(let house=0;house<9;house++) {
          const side=house%2?-1:1;
          const hx=side*(54+(house%4)*11.5),hd=106+house*16,hg=58+((house*7)%5)*2.6;
          addVillageHouse(hx,hg,hd,.68+((house*7)%5)*.06,house%3===0?mats.gold:mats.red);
        }
        for(let house=0;house<7;house++) {
          const side=house%2?-1:1,hd=478+house*22,hx=center(hd)+side*(58+(house%3)*10),hg=48+((house*5)%4)*4;
          addVillageHouse(hx,hg,hd,.72+((house*3)%4)*.07,house%3===0?mats.gold:mats.red);
          addCrawler(hx+side*12,hg+4,hd-4,1.08,-side,house*1.1);
        }
      }

      const goalD = level.strip + 28;
      const goalX = center(goalD) + 100;
      const goalY = groundAt(goalX, goalD);
      addBox(brickMat, goalX, goalY + 15, goalD, 29, 30, 22, true, .34);
      for (const dx of [-13, 13]) addBox(brickMat, goalX + dx, goalY + 24, goalD, 7, 47, 8, true, .28);
      addBox(questionMat, goalX, goalY + 37, goalD, 8, 8, 8, true, .26);
      addFlag(goalX - 28, goalY, goalD, 1.25);
      if (index === 2) {
        for (let segment = 0; segment < 8; segment++) {
          const lavaDistance = 390 + segment * 180;
          const lavaEast = center(lavaDistance) + Math.sin(segment * 2.1) * 55;
          const lavaY = groundAt(lavaEast, lavaDistance);
          addBox(mats.lava, lavaEast, lavaY + 1, lavaDistance, 42, 2, 150, false);
          addBox(mats.lavaGlow, lavaEast + (segment % 2 ? 7 : -7), lavaY + 2.2, lavaDistance + 14, 5, .25, 62, false);
        }
        for (const [cx, cd] of [[center(1160) - 135, 1160], [center(2320) + 145, 2320]]) {
          const cy = groundAt(cx, cd);
          const wall = basic('#30243a');
          addBox(wall, cx, cy + 24, cd, 48, 48, 24, true, .35);
          for (const dx of [-19, -6, 7, 20]) addBox(wall, cx + dx, cy + 48 + (Math.abs(dx) % 3) * 5, cd, 8, 18, 13, true, .25);
          for (const dx of [-13, 13]) {
            addBox(mats.lavaGlow, cx + dx, cy + 21, cd - 13, 3, 12, .7, false);
            flare(scene, 0xff5125, 18, cx + dx, cy + 25, -cd - 13);
          }
        }
        for (let torch = 0; torch < 5; torch++) {
          const tx = center(900 + torch * 470), td = 900 + torch * 470, ty = groundAt(tx, td);
          addTorch(tx, ty, td, .9);
        }
      }
      // Instanced brick/? block rows and coin arcs fill the open upper sky around the route.
      const blockDummy=new THREE.Object3D();
      const brickMatrices=[],questionMatrices=[];
      function pushBlock(list,x,y,distance,size,height=size,turn=0){
        blockDummy.position.set(x,y,-distance);
        blockDummy.scale.set(size,height,size);
        blockDummy.rotation.set(0,turn,0);
        blockDummy.updateMatrix();
        list.push(blockDummy.matrix.clone());
      }
      for(let gateIndex=0;gateIndex<Math.min(5,level.gates.length);gateIndex++){
        const gate=level.gates[gateIndex];
        for(const [rowIndex,rowEast] of [[0,gate.east-96],[1,gate.east-24],[2,gate.east+18]]){
          const rowAlt=gate.alt+48+(gateIndex%2)*6;
          const rowDistance=gate.distance+48+rowIndex*12;
          for(let block=0;block<4;block++){
            const list=(block+rowIndex+gateIndex)%3===1?questionMatrices:brickMatrices;
            pushBlock(list,rowEast+(block-1.5)*9.4,rowAlt+Math.sin(block*.9+gateIndex)*1.4,rowDistance,8.3,8.3,0);
          }
        }
        if(gateIndex<4){
          const highDistance=gate.distance+94;
          for(let block=0;block<3;block++){
            const list=block===1?questionMatrices:brickMatrices;
            pushBlock(list,gate.east-38+(block-1)*9.4,gate.alt+64+(gateIndex%2)*5,highDistance,8.2,8.2,0);
          }
        }
        for(const side of [-1,1]){
          const arcCenter=gate.east+(side<0?-78:16);
          for(let coin=0;coin<8;coin++){
            const ratio=coin/7;
            addCoin(arcCenter+side*Math.sin(ratio*Math.PI)*13,gate.alt+31+Math.sin(ratio*Math.PI)*21,gate.distance+30+ratio*46,.62);
          }
        }
      }
      // Ground-level block clusters repeat the classic brick/? silhouette across the banks.
      for(let cluster=0;cluster<125;cluster++){
        const distance=rng()*3280-50;
        const side=rng()<.5?-1:1;
        const east=center(distance)+side*(76+rng()*190);
        const alt=height(east,distance);
        if(alt<1.5||alt>165) continue;
        const size=5.1+rng()*2.8;
        for(let block=0;block<4;block++){
          const list=block===2&&rng()<.55?questionMatrices:brickMatrices;
          pushBlock(list,east+(block-1.5)*size*1.04+(rng()-.5)*1.4,alt+size*.5+(block%2?size*.9:0),distance+(rng()-.5)*4,size,size,0);
        }
      }
      if(brickMatrices.length){
        const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),brickMat,brickMatrices.length);
        brickMatrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);
      }
      if(questionMatrices.length){
        const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),questionMat,questionMatrices.length);
        questionMatrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;scene.add(mesh);
      }
      height.update = clock => animators.forEach(animate => animate(clock));
    }
    platformProps();
    function scatterDenseGround() {
      function sampleBank(minOffset=62,maxOffset=420) {
        for(let attempt=0;attempt<9;attempt++){
          const distance=rng()*3560-80;
          const side=rng()<.5?-1:1;
          const spread=minOffset+Math.pow(rng(),1.22)*(maxOffset-minOffset);
          const east=center(distance)+side*spread+(rng()-.5)*34;
          const alt=height(east,distance);
          const runway=abs(east)<98&&distance>level.strip-105&&distance<level.strip+525;
          if(alt>1.6&&alt<242&&!runway) return {east,distance,alt,side};
        }
        return null;
      }
      const treeGreens=index===2
        ? ['#1c7054','#2c9a65','#77cf68']
        : index===1
          ? ['#197b3a','#37aa4b','#8bd44f']
          : ['#0f7b2e','#20a33b','#72dc46'];
      // Thousands of instanced voxel trees with trunks and three saturated green cube tiers.
      for(let count=0;count<4200;count++){
        const place=sampleBank(62,335);if(!place) continue;
        const scale=.62+rng()*1.02,turn=rng()*.65;
        const trunkHeight=5.4*scale+rng()*2.8;
        put('box','#78431f',place.east,place.alt+trunkHeight*.5,place.distance,1.55*scale,trunkHeight,1.55*scale,turn);
        put('box',treeGreens[0],place.east,place.alt+trunkHeight+1.15*scale,place.distance,5.4*scale,2.5*scale,5.4*scale,turn+.16);
        put('box',treeGreens[1],place.east+(rng()-.5)*.9,place.alt+trunkHeight+3.15*scale,place.distance,3.9*scale,2.35*scale,3.9*scale,turn-.24);
        put('box',treeGreens[2],place.east+(rng()-.5)*.7,place.alt+trunkHeight+4.9*scale,place.distance,2.35*scale,2.05*scale,2.35*scale,turn+.42);
      }
      // Voxel flower dots, mushrooms, fences and pipes blanket both banks.
      const flowerTints=['#ffe94a','#ff5868','#fff9e6','#ff9ce6','#6de8ff'];
      for(let count=0;count<3000;count++){
        const place=sampleBank(52,280);if(!place) continue;
        const size=1.6+rng()*1.8;
        put('box',flowerTints[floor(rng()*flowerTints.length)],place.east,place.alt+size*.42,place.distance,size,size*.82,size,rng()*.7);
      }
      const capTints=index===2?['#e95d91','#b978ff','#ffd166']:index===1?['#e95a43','#ffb84a','#ffdb6e']:['#e93141','#ff5362','#ffbf3d'];
      for(let count=0;count<950;count++){
        const place=sampleBank(54,255);if(!place) continue;
        const scale=.72+rng()*1.05;
        put('box','#fff4de',place.east,place.alt+1.35*scale,place.distance,1.35*scale,2.7*scale,1.35*scale,rng()*.5);
        put('ball',capTints[floor(rng()*capTints.length)],place.east,place.alt+3.6*scale,place.distance,2.95*scale,1.55*scale,2.95*scale,rng()*.5);
      }
      for(let count=0;count<180;count++){
        const place=sampleBank(66,270);if(!place) continue;
        const across=rng()<.5,spacing=1.9,posts=4;
        for(let post=0;post<posts;post++){
          const east=place.east+(across?post*spacing:0),distance=place.distance+(across?0:post*spacing);
          const ground=height(east,distance);if(ground<1.2) continue;
          put('box','#f8e4ad',east,ground+1.75,distance,.58,3.5,.58);
        }
        if(across) put('box','#f4d58d',place.east+spacing*1.5,place.alt+2.35,place.distance,spacing*3.4,.42,.55);
        else put('box','#f4d58d',place.east,place.alt+2.35,place.distance+spacing*1.5,.55,.42,spacing*3.4);
      }
      for(let count=0;count<120;count++){
        const place=sampleBank(60,245);if(!place) continue;
        const scale=.72+rng()*.8,pipeHeight=12+scale*10,pipeWidth=4.6+scale*2.1;
        put('tube','#1db849',place.east,place.alt+pipeHeight*.5,place.distance,pipeWidth,pipeHeight,pipeWidth);
        put('tube','#61e36e',place.east,place.alt+pipeHeight+.9,place.distance,pipeWidth*1.3,2.3,pipeWidth*1.3);
      }
      // Goombas, Koopas and compact village houses keep the lower frame busy everywhere.
      for(let count=0;count<180;count++){
        const place=sampleBank(48,175);if(!place) continue;
        const scale=1.15+rng()*.95,turn=rng()*.6;
        put('ball','#9b5725',place.east,place.alt+2.25*scale,place.distance,2.15*scale,1.9*scale,2.1*scale,turn);
        put('ball','#f2c693',place.east,place.alt+2.15*scale,place.distance-1.25*scale,1.35*scale,1.02*scale,.72*scale,turn);
        for(const side of [-1,1]) put('box','#4b2618',place.east+side*1.05*scale,place.alt+.52*scale,place.distance-.1*scale,1.28*scale,1.02*scale,1.55*scale,turn);
      }
      for(let count=0;count<130;count++){
        const place=sampleBank(48,185);if(!place) continue;
        const scale=1.05+rng()*.9,turn=rng()*.5;
        put('ball','#25b657',place.east,place.alt+2.35*scale,place.distance,2.35*scale,1.9*scale,2.65*scale,turn);
        put('ball','#f8e6ad',place.east,place.alt+1.65*scale,place.distance-1.35*scale,1.45*scale,.72*scale,1.3*scale,turn);
        put('ball','#f4d33b',place.east,place.alt+4.15*scale,place.distance-1.25*scale,1.28*scale,1.2*scale,1.25*scale,turn);
        for(const side of [-1,1]) put('box','#d99b24',place.east+side*1.05*scale,place.alt+.48*scale,place.distance-.15*scale,1.2*scale,.95*scale,1.5*scale,turn);
      }
      const wallTints=['#fff0c8','#ffe2ae','#f8d6c0','#e9f0dc'];
      const roofTints=index===2?['#8d3d9b','#bd3f72','#563a88']:index===1?['#d95d34','#b83f35','#e58b3c']:['#d7432d','#b52f37','#ea6a35'];
      for(let count=0;count<150;count++){
        const place=sampleBank(82,310);if(!place) continue;
        const scale=.56+rng()*.8,wallWidth=10*scale,wallHeight=8*scale,wallDepth=7.6*scale,roofHeight=4.6*scale;
        put('box',wallTints[floor(rng()*wallTints.length)],place.east,place.alt+wallHeight*.5,place.distance,wallWidth,wallHeight,wallDepth);
        put('roof',roofTints[floor(rng()*roofTints.length)],place.east,place.alt+wallHeight+roofHeight*.35,place.distance,wallWidth*1.08,roofHeight,wallDepth*1.12,Math.PI/4);
        put('box','#ffbf45',place.east-wallWidth*.27,place.alt+wallHeight*.62,place.distance-wallDepth*.51,1.8*scale,1.8*scale,.25,0);
        put('box','#ffbf45',place.east+wallWidth*.27,place.alt+wallHeight*.62,place.distance-wallDepth*.51,1.8*scale,1.8*scale,.25,0);
        put('box','#69351f',place.east,place.alt+wallHeight*.27,place.distance-wallDepth*.51,1.9*scale,3.5*scale,.32,0);
      }
    }
    scatterDenseGround();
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
    put('box','#fff1cc',castleEast,castleGround+11,castleDistance,30,22,22);
    put('box','#fff1cc',castleEast-17,castleGround+18,castleDistance,10,36,10);
    put('box','#fff1cc',castleEast+17,castleGround+18,castleDistance,10,36,10);
    put('box','#fff1cc',castleEast,castleGround+22,castleDistance,10,24,10);
    put('roof','#ef3448',castleEast-17,castleGround+40,castleDistance,9,12,9,Math.PI/4);
    put('roof','#ef3448',castleEast+17,castleGround+40,castleDistance,9,12,9,Math.PI/4);
    put('roof','#ef3448',castleEast,castleGround+38,castleDistance,9,11,9,Math.PI/4);
    put('box','#5e2227',castleEast,castleGround+8,castleDistance-11.5,7,12,.8);
    for(const dx of [-10,10]) put('box','#ffd23f',castleEast+dx,castleGround+15,castleDistance-11.2,3,5,.7);
    if(preview) {
      const gate=level.gates[2];
      const propEast=gate.east+82,propDistance=gate.distance+5,propGround=height(propEast,propDistance);
      const pipeMat=new THREE.MeshLambertMaterial({color:0x00d52a});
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
      previewAnimators.push(clock=>{ block.position.y=block.userData.bobBase+Math.sin(clock*2.3)*2.5;block.rotation.y=clock*.35; });
    }
    for (const [shape,items] of batches) {
      const mesh = new THREE.InstancedMesh(shapes[shape],new THREE.MeshLambertMaterial({toneMapped:false}),items.length);
      items.forEach(([matrix,tint],idx) => {
        mesh.setMatrixAt(idx,matrix);
        mesh.setColorAt(idx,tint);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    const previousUpdate=height.update;
    height.update=clock=>{
      if(previousUpdate) previousUpdate(clock);
      previewAnimators.forEach(animate=>animate(clock));
      spinningCoins.forEach((coin,coinIndex)=>{coin.rotation.y=clock*2.6+coinIndex*.43;coin.rotation.x=Math.sin(clock*1.8+coinIndex)*.08;});
    };
    return height;
  }
  Mail.buildTerrain = buildTerrain;
})();
