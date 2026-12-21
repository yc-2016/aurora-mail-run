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
  function skyWorld(scene,level,index,seed) {
    const rng = random(seed*41+26);
    const sunDir = new THREE.Vector3(...level.sun).normalize();
    const time = { value:0 };
    const uniform = {
      sunDir:{ value:sunDir }, time,
      night:{ value:0 },
      horizon:{ value:new THREE.Color(level.fog) },
      zenith:{ value:new THREE.Color(level.sky[0]) },
      middle:{ value:new THREE.Color(level.sky[1]) },
      lower:{ value:new THREE.Color(level.sky[2]) },
      warm:{ value:new THREE.Color(level.sky[3]) },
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
    if(index!==0) scene.add(dome);
    const halo = flare(scene,index===2 ? 0x8cdfef : 0xffcf6f,1950,0,0,0);
    halo.material.opacity = .39;
    const clouds = [];
    const cloudPalette = index===2 ? ['#c8b8df','#fff0e6'] : index===1 ? ['#ffd0a1','#fff4df'] : ['#e8f4ff','#ffffff'];
    const cloudMaterials = cloudPalette.map(color => new THREE.MeshBasicMaterial({color,toneMapped:false,fog:false}));
    const cloudGeo = new THREE.BoxGeometry(1,1,1);
    for (let count=0;count<46;count++) {
      const angle = count*2.4;
      const height = .08+rng()**1.8*.51;
      const radius = 2400+rng()*1700;
      const size = radius*(.18+rng()*.49);
      const offset = new THREE.Vector3(Math.sin(angle)*radius,height*radius,-Math.cos(angle)*radius);
      if (offset.clone().normalize().distanceTo(sunDir)<.19) continue;
      const puff = new THREE.Group();
      const puffs = 5+Math.floor(rng()*4);
      for(let puffIndex=0;puffIndex<puffs;puffIndex++) {
        const block=new THREE.Mesh(cloudGeo,cloudMaterials[(puffIndex+count)%cloudMaterials.length]);
        const tall=size*(.105+rng()*.075);
        const wide=size*(.25+rng()*.14);
        block.scale.set(wide,tall,size*(.12+rng()*.06));
        block.position.set((puffIndex-(puffs-1)/2)*size*.2,(rng()-.28)*size*.085,(rng()-.5)*size*.04);
        puff.add(block);
      }
      puff.scale.setScalar(1.42);
      clouds.push({puff,offset});
      scene.add(puff);
    }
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
    scene.fog = new THREE.FogExp2(level.fog,index===1 ? .00113 : .00083);
    const fill = new THREE.HemisphereLight(level.ambient,0xd39885,index===2 ? .98 : 1.28);
    const light = new THREE.DirectionalLight(level.light,2.14);
    light.castShadow = true;
    light.shadow.mapSize.set(2048,2048);
    Object.assign(light.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:170});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias = .025;
    light.shadow.bias = -.00035;
    scene.add(fill,light,light.target);
    return (clock,camera,plane) => {
      time.value = clock;
      dome.position.copy(camera.position);
      halo.position.copy(camera.position).addScaledVector(sunDir,4280);
      clouds.forEach(({puff,offset}) => {
        puff.position.copy(camera.position).add(offset);
        puff.position.x += clock*2;
      });
      light.target.position.copy(plane.position);
      light.position.copy(plane.position).addScaledVector(sunDir,58);
      light.position.y+=52;
    };
  }
  Mail.skyWorld = skyWorld;
})();
