(() => {
  const { random, texture, flare } = Mail;
  function cloudMap(rng,index) {
    const palette = [
      ['#d9f3ff','#f5fbff','#ffffff'],
      ['#ffb080','#ffe1c1','#fff2d9'],
      ['#8cafd0','#cfdeef','#eef8ff']
    ][index];
    return texture(512,192, context => {
      const puffs = [];
      for (let count=0;count<64;count++) {
        const offset = rng()*2-1;
        const radius = (14+rng()*43)*(1-.73*Math.abs(offset));
        const base = 136+(rng()-.5)*12;
        const top = base-radius*(1.2+rng());
        puffs.push([256+offset*210,top,radius,base]);
      }
      puffs.sort((first,last) => first[1]-last[1]);
      for (const [left,top,radius,base] of puffs) {
        const color = context.createLinearGradient(left+radius*.38,top,left,base);
        color.addColorStop(0,palette[2]);
        color.addColorStop(.24,palette[1]);
        color.addColorStop(1,palette[0]);
        context.fillStyle = color;
        context.filter = 'blur(3px)';
        context.beginPath();
        context.ellipse(left,(top+base)*.5,radius*1.35,(base-top)*.57,0,0,Math.PI*2);
        context.fill();
      }
      context.filter = 'blur(6px)';
      context.fillStyle = palette[0];
      context.beginPath();
      context.ellipse(255,137,221,12,0,0,Math.PI*2);
      context.fill();
    });
  }
  function skyWorld(scene,level,index,seed,shot=null) {
    const rng = random(seed*41+26);
    const sunDir = new THREE.Vector3(...level.sun).normalize();
    const time = { value:0 };
    const crisisSunset=shot==='crisis'||shot==='cover';
    const skyColors=index===0&&!crisisSunset ? ['#2f6fe6','#5ea9ff','#a9ebff','#fff2a8'] : level.sky;
    const uniform = {
      sunDir:{ value:sunDir }, time,
      night:{ value:0 },
      horizon:{ value:new THREE.Color(level.fog) },
      zenith:{ value:new THREE.Color(skyColors[0]) },
      middle:{ value:new THREE.Color(skyColors[1]) },
      lower:{ value:new THREE.Color(skyColors[2]) },
      warm:{ value:new THREE.Color(skyColors[3]) },
      sea:{ value:new THREE.Color(level.water[0]) },
      shoal:{ value:new THREE.Color(level.water[1]) }
    };
    const vertexShader = `
      varying vec3 place;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        place=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`;
    const common = `
      varying vec3 place;
      uniform vec3 sunDir, horizon, zenith, middle, lower, warm, sea, shoal;
      uniform float time,night;
      float hash(vec2 cell){
        vec3 bits=fract(vec3(cell.xyx)*.1031);
        bits+=dot(bits,bits.yzx+33.33);
        return fract((bits.x+bits.y)*bits.z);
      }
      float noise(vec2 coord){
        vec2 cell=floor(coord);
        vec2 blend=fract(coord);
        blend=blend*blend*(3.-2.*blend);
        return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),blend.x),
          mix(hash(cell+vec2(0.,1.)),hash(cell+1.),blend.x),blend.y);
      }`;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(6400,52,36),new THREE.ShaderMaterial({
      uniforms:uniform, vertexShader, side:THREE.BackSide,depthWrite:false,
      fragmentShader:common+`
        void main(){
          vec3 ray=normalize(place-cameraPosition);
          float altitude=max(0.,ray.y);
          float separation=length(ray-sunDir);
          vec3 sky=mix(horizon,lower,smoothstep(0.,.11,altitude));
          sky=mix(sky,middle,smoothstep(.04,.34,altitude));
          sky=mix(sky,zenith,smoothstep(.19,.62,altitude));
          if(night>.5){
            vec2 field=ray.xz/(altitude+.04);
            vec2 star=field*56.;
            float dots=step(.994,hash(floor(star)))*(1.-smoothstep(.0,.21,length(fract(star)-.5)));
            sky+=vec3(.88,.96,1.)*dots*smoothstep(.1,.32,altitude);
            float arch=.39+.088*sin(ray.x*6.+time*.13)+.043*sin(ray.x*14.+time*.19);
            float curtain=exp(-abs(altitude-arch)*mix(29.,7.,step(arch,altitude)));
            curtain*=.5+.5*noise(vec2(ray.x*69.+time*.27,altitude*3.));
            sky+=mix(vec3(.015,.86,.54),vec3(.36,.14,.49),smoothstep(.32,.68,altitude))*curtain;
          }
          sky=mix(sky,warm,exp(-separation*2.7)*.89*(1.-night));
          sky+=mix(vec3(1.,.51,.19),vec3(.31,.43,.69),night)*exp(-separation*6.2)*.74;
          sky+=vec3(.6,.64,.53)*exp(-separation*16.);
          sky=mix(sky,vec3(1.,1.,.914),1.-smoothstep(.051,.053,separation));
          gl_FragColor=vec4(sky,1.);
        }`
    }));
    dome.renderOrder = -10;
    scene.add(dome);
    // Three hazy silhouette ridges give the horizon genuine depth.
    const ridgeGroup=new THREE.Group();
    scene.add(ridgeGroup);
    const ridgePalette=crisisSunset
      ? ['#7078c8','#8d5da7','#4f3072']
      : index===1
        ? ['#7d6e9d','#965371','#5c384d']
        : index===2
          ? ['#564d80','#41376a','#2a2248']
          : ['#86b8e6','#618fca','#456eae'];
    const ridgeSpecs=[[2500,520,.46,1.1],[1750,380,.62,2.7],[1180,265,.78,4.6]];
    ridgeSpecs.forEach(([radius,height,opacity,phase],layer)=>{
      const segments=180,vertices=[],indices=[];
      for(let step=0;step<=segments;step++){
        const angle=step/segments*Math.PI*2;
        const wave=.36+.25*Math.sin(angle*3+phase)+.18*Math.sin(angle*7+phase*1.9)
          +.13*Math.abs(Math.sin(angle*12+phase*.8))+.08*Math.sin(angle*19+phase*2.3);
        const top=height*(.4+wave*(layer===0?1.05:.92));
        const x=Math.sin(angle)*radius,z=-Math.cos(angle)*radius;
        vertices.push(x,-700,z,x,top,z);
        if(step<segments){
          const base=step*2;
          indices.push(base,base+1,base+2,base+1,base+3,base+2);
        }
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geometry.setIndex(indices);
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
        color:ridgePalette[layer],transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false,side:THREE.DoubleSide
      }));
      mesh.renderOrder=-9+layer;
      ridgeGroup.add(mesh);
    });
    const halo = flare(scene,index===2 ? 0x8cdfef : 0xffcf6f,1950,0,0,0);
    halo.material.opacity = .39;
    const cloudPalette = crisisSunset ? ['#ff9f76','#ffd0a6','#fff0d8'] : index===2 ? ['#c8b8df','#fff0e6'] : index===1 ? ['#ffd0a1','#fff4df'] : ['#e8f4ff','#ffffff'];
    const cloudMaterials = cloudPalette.map(color => new THREE.MeshBasicMaterial({color,toneMapped:false,fog:false}));
    const cloudGeo = new THREE.BoxGeometry(1,1,1);
    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);
    const cloudBatches = cloudMaterials.map(() => []);
    const cloudDummy = new THREE.Object3D();
    let cloudCount = 0;
    function addCloud(offset,size,scale=1) {
      const puffs = 5+Math.floor(rng()*4);
      const puffScale = 1.34*scale;
      for(let puffIndex=0;puffIndex<puffs;puffIndex++) {
        const tall=size*(.105+rng()*.075);
        const wide=size*(.25+rng()*.14);
        const deep=size*(.12+rng()*.06);
        const localX=(puffIndex-(puffs-1)/2)*size*.2;
        const localY=(rng()-.28)*size*.085;
        const localZ=(rng()-.5)*size*.04;
        cloudDummy.position.set(offset.x+localX*puffScale,offset.y+localY*puffScale,offset.z+localZ*puffScale);
        cloudDummy.scale.set(wide*puffScale,tall*puffScale,deep*puffScale);
        cloudDummy.rotation.set(0,0,0);
        cloudDummy.updateMatrix();
        cloudBatches[(puffIndex+cloudCount)%cloudMaterials.length].push(cloudDummy.matrix.clone());
      }
      cloudCount++;
    }
    for (let count=0;count<64;count++) {
      const frontBiased=count<38;
      const angle=frontBiased?(count%2?1:-1)*(.16+rng()*1.3):count*2.4+rng()*.5;
      const height=frontBiased?.09+rng()*.4:.08+rng()**.9*.52;
      const radius=2150+rng()*1450;
      const size=radius*(.12+rng()*.31);
      const offset = new THREE.Vector3(Math.sin(angle)*radius,height*radius,-Math.cos(angle)*radius);
      if (offset.clone().normalize().distanceTo(sunDir)<.16) continue;
      addCloud(offset,size);
    }
    // Deterministic corner clouds keep sky corners populated in the hero shots.
    for(const [east,alt,depth,scale] of [[-1420,720,-1600,.95],[1390,880,-1580,.9],[-840,1180,-2260,.8],[980,1280,-2290,.85]]){
      addCloud(new THREE.Vector3(east,alt,depth),390,scale);
    }
    cloudBatches.forEach((matrices,materialIndex)=>{
      if(!matrices.length) return;
      const mesh=new THREE.InstancedMesh(cloudGeo,cloudMaterials[materialIndex],matrices.length);
      matrices.forEach((matrix,instanceIndex)=>mesh.setMatrixAt(instanceIndex,matrix));
      mesh.instanceMatrix.needsUpdate=true;
      mesh.frustumCulled=false;
      cloudGroup.add(mesh);
    });
    // V-formation bird flocks drift across the warm upper sky.
    const birdMaterial=new THREE.MeshBasicMaterial({color:index===2?'#1a2149':'#252b57',side:THREE.DoubleSide,transparent:true,opacity:.86,depthWrite:false,fog:false,toneMapped:false});
    const flocks=[];
    function addFlock(offset,spread,phase) {
      const vertices=[];
      for(let bird=0;bird<7;bird++){
        const side=bird===0?0:(bird%2?1:-1),row=Math.ceil(bird/2);
        const bx=side*row*spread*.78,by=-row*spread*.18+(rng()-.5)*4;
        const span=spread*(.68-row*.035);
        vertices.push(bx,by,0,bx-span,by+span*.42,0,bx-span*.84,by+span*.15,0);
        vertices.push(bx,by,0,bx+span,by+span*.42,0,bx+span*.84,by+span*.15,0);
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      const mesh=new THREE.Mesh(geometry,birdMaterial);
      mesh.renderOrder=-4;mesh.frustumCulled=false;scene.add(mesh);
      flocks.push({mesh,offset,phase});
    }
    addFlock(new THREE.Vector3(-1040,470,-1680),29,.4);
    addFlock(new THREE.Vector3(930,560,-1760),25,2.1);
    addFlock(new THREE.Vector3(-790,810,-2360),33,4.3);
    addFlock(new THREE.Vector3(730,900,-2420),27,5.4);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(12000,12000),new THREE.ShaderMaterial({
      uniforms:uniform, vertexShader,
      fragmentShader:common+`
        void main(){
          vec3 ray=normalize(place-cameraPosition);
          float depth=length(place-cameraPosition);
          vec2 uv=place.xz*vec2(.115,.81);
          float small=noise(uv+vec2(time*.23,time*.94));
          float roll=noise(uv*.36-vec2(time*.36,time*.52));
          float chop=noise(uv*2.8+time*.72);
          float ripple=small*.52+roll*.37+chop*.11;
          float fresnel=pow(1.-abs(ray.y),3.);
          vec3 color=mix(sea,shoal,.21+.52*noise(place.xz/101.)+.36*(ripple-.5));
          color=mix(color,middle,.39*fresnel);
          vec3 reflection=reflect(ray,normalize(vec3((small-.5)*.16,1.,(roll-.5)*.41)));
          float shine=length(reflection-sunDir);
          vec3 sparkle=mix(vec3(1.,.61,.26),vec3(.31,.7,.98),night);
          color+=sparkle*exp(-shine*5.9)*.74;
          color+=sparkle*(exp(-shine*14.)+smoothstep(.56,.74,ripple)*exp(-shine*4.2))*1.74;
          color+=vec3(.19,.28,.32)*smoothstep(.72,.86,ripple);
          color=mix(color,horizon,1.-exp(-depth*.00076));
          gl_FragColor=vec4(color,1.);
        }`
    }));
    water.rotation.x = -Math.PI/2;
    scene.add(water);
    scene.fog = new THREE.FogExp2(level.fog,crisisSunset ? .00102 : index===1 ? .00113 : index===2 ? .00088 : .00083);
    const fill = new THREE.HemisphereLight(level.ambient,index===2?0x8b6ca7:0xd39885,crisisSunset ? 1.42 : index===2 ? .98 : 1.28);
    const light = new THREE.DirectionalLight(level.light,2.14);
    light.castShadow = true;
    light.shadow.mapSize.set(2048,2048);
    Object.assign(light.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:170});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias = .025;
    light.shadow.bias = -.00035;
    const rimLight = new THREE.DirectionalLight(crisisSunset?0xffa55f:index===2?0x8edfff:0xffc07a,crisisSunset?1.3:index===1?.68:index===2?.42:.36);
    scene.add(fill,light,light.target,rimLight,rimLight.target);
    return (clock,camera,plane) => {
      time.value = clock;
      dome.position.copy(camera.position);
      ridgeGroup.position.set(camera.position.x,camera.position.y-120,camera.position.z);
      halo.position.copy(camera.position).addScaledVector(sunDir,4280);
      cloudGroup.position.copy(camera.position);
      cloudGroup.position.x += clock*1.2;
      flocks.forEach(({mesh,offset,phase})=>{
        mesh.position.copy(camera.position).add(offset);
        mesh.position.x += Math.sin(clock*.24+phase)*32+clock*.5;
        mesh.position.y += Math.sin(clock*.38+phase)*9;
        mesh.quaternion.copy(camera.quaternion);
      });
      light.target.position.copy(plane.position);
      light.position.copy(plane.position).addScaledVector(sunDir,58);
      light.position.y+=52;
      rimLight.target.position.copy(plane.position);
      rimLight.position.copy(plane.position).add(new THREE.Vector3(-sunDir.x*49,24,-sunDir.z*43));
    };
  }
  Mail.skyWorld = skyWorld;
})();
