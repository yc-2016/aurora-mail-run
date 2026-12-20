(() => {
  const { texture, flare } = Mail;
  const gold = '#ffbd20', red = '#ed2638', white = '#fffdf5', ink = '#173b62';
  function mailMark(context, left, top, size) {
    context.save();
    context.translate(left,top);
    context.scale(size,size);
    context.fillStyle = ink;
    context.beginPath();
    context.arc(0,0,66,0,Math.PI*2);
    context.fill();
    context.strokeStyle = white;
    context.lineWidth = 5;
    context.strokeRect(-38,-24,76,48);
    context.beginPath();
    context.moveTo(-38,-24);
    context.lineTo(0,3);
    context.lineTo(38,-24);
    context.stroke();
    context.restore();
  }
  function wingPaint(context,width,height) {
    context.fillStyle=gold;
    context.fillRect(0,0,width,height);
    context.fillStyle='#ffcb34';
    context.fillRect(0,0,width,26);
    for (const side of [-1,1]) {
      context.save();
      context.translate(side<0 ? 0 : width,0);
      context.scale(-side,1);
      context.transform(1,0,-.33,1,55,0);
      for (const [start,span,paint] of [[-120,260,red],[140,42,white],[182,35,red],[217,13,white]]) {
        context.fillStyle=paint;
        context.fillRect(start,0,span,height);
      }
      context.restore();
    }
    context.fillStyle='#52210055';
    for (let rib=106;rib<width;rib+=112) {
      context.fillRect(rib,12,2,height);
      for (let rivet=22;rivet<height;rivet+=23) context.fillRect(rib+6,rivet,3,3);
    }
    context.fillRect(0,196,width,4);
    context.fillRect(0,24,width,2);
    context.fillStyle=ink;
    context.font='900 154px Arial';
    context.fillText('AM-07',1210,170,526);
    mailMark(context,515,111,1.21);
  }
  function planeModel(scene) {
    const root = new THREE.Group();
    scene.add(root);
    const paint = (color,options={}) => new THREE.MeshStandardMaterial({
      color,roughness:.43,metalness:.09,side:THREE.DoubleSide,...options
    });
    const yellow = paint(gold), crimson = paint(red), ivory = paint(white);
    const dark = paint(ink), metal = paint('#8194a0',{metalness:.68});
    const glass = new THREE.MeshPhongMaterial({
      color:0x11324b,specular:0x9fe5ff,shininess:85,emissive:0x041221,
      transparent:true,opacity:.91,side:THREE.DoubleSide
    });
    function add(geometry,material,east=0,alt=0,depth=0,parent=root) {
      const mesh = new THREE.Mesh(geometry,material);
      mesh.position.set(east,alt,depth);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function box(material,east,alt,depth,width,height,length,parent=root) {
      return add(new THREE.BoxGeometry(width,height,length),material,east,alt,depth,parent);
    }
    function oval(material,east,alt,depth,width,height,length,parent=root) {
      const mesh = add(new THREE.SphereGeometry(1,24,16),material,east,alt,depth,parent);
      mesh.scale.set(width,height,length);
      return mesh;
    }
    function rod(material,start,end,radius,parent=root) {
      const origin = new THREE.Vector3(...start);
      const vector = new THREE.Vector3(...end).sub(origin);
      const mesh = add(new THREE.CylinderGeometry(radius,radius,vector.length(),10),material,0,0,0,parent);
      mesh.position.copy(origin).addScaledVector(vector,.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vector.normalize());
      return mesh;
    }
    function skin(points,uvs,indices,material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return add(geometry,material);
    }
    const sections = [
      [-3.76,.72,.69,-.04],[-3.57,.91,.85,-.04],[-2.8,.94,.91,-.06],
      [-2.4,.91,.94,-.09],[-1.42,.97,1,-.08],[.1,1,1.07,-.04],
      [1,.93,1.04,-.03],[1.84,.77,.83,.03],[3.6,.49,.55,.18],
      [5.47,.26,.33,.31],[6.06,.12,.19,.36],[6.21,.01,.02,.36]
    ];
    const shell = texture(1024,512,(context,width,height) => {
      context.fillStyle=white;
      context.fillRect(0,0,width,height);
      context.fillStyle=red;
      context.fillRect(0,0,112,height);
      context.fillRect(0,209,width,94);
      for (const side of [-1,1]) {
        context.save();
        context.translate(0,side===1 ? 0 : height);
        context.scale(1,side);
        context.transform(1,-.054,0,1,0,0);
        context.fillStyle=white;
        context.fillRect(130,131,width,65);
        context.fillStyle=red;
        context.fillRect(130,141,width,39);
        context.fillStyle=red;
        context.fillRect(130,183,width,12);
        context.restore();
      }
      context.fillStyle='#59221166';
      for (const start of [28,99,221,482,611,821]) context.fillRect(start,0,2,height);
    });
    shell.encoding = THREE.sRGBEncoding;
    const body = [], coords = [], faces = [];
    sections.forEach(([depth,width,height,center],row) => {
      for (let seg=0;seg<=32;seg++) {
        const angle = seg/32*Math.PI*2;
        body.push(Math.sin(angle)*width,center+Math.cos(angle)*height,depth);
        coords.push((depth+3.76)/9.97,1-seg/32);
        const vertex = row*33+seg;
        if (row && seg) faces.push(vertex-34,vertex-1,vertex,vertex-34,vertex,vertex-33);
      }
    });
    skin(body,coords,faces,paint(0xffffff,{map:shell}));
    oval(glass,0,.82,-.4,.974,.96,2.11);
    oval(crimson,0,1.62,.02,.82,.16,1.18);
    for (const side of [-1,1]) {
      rod(yellow,[side*.77,.56,-1.89],[side*.65,1.57,-1.13],.075);
      rod(yellow,[side*.97,.53,.2],[side*.79,1.53,.1],.075);
      rod(yellow,[side*.76,.49,1.37],[side*.69,1.53,.7],.07);
      rod(dark,[side*.65,-.69,.13],[side*5.36,1.52,-1.29],.064);
      rod(dark,[side*.65,-.69,.13],[side*5.36,1.52,.42],.048);
      rod(metal,[side*.7,-.59,.12],[side*2.7,.28,-.48],.072);
      box(dark,side*.972,.17,.22,.07,.07,.32);
      oval(dark,side*.845,-.15,-3.22,.11,.44,.28);
      rod(metal,[side*.69,-.54,-2.61],[side*.91,-.79,-2.24],.13);
    }
    rod(yellow,[0,.78,-2.44],[0,1.71,-1.28],.054);
    oval(crimson,0,-.88,.18,.69,.49,1.82);
    box(dark,0,-1.16,.22,.95,.24,1.64);
    const cap = new THREE.Group();
    root.add(cap);
    oval(crimson,0,1.56,-.28,.72,.34,.73,cap);
    oval(ivory,0,1.67,-.29,.69,.12,.7,cap);
    oval(crimson,0,1.43,-.82,.48,.09,.53,cap);
    oval(ivory,0,1.55,-.82,.42,.07,.47,cap);
    box(dark,0,1.91,-.17,.9,.09,.19,cap);
    const bag = paint('#c77a32');
    const bagTrim = paint('#f4bd55');
    oval(bag,.76,-.05,.76,.47,.53,.55);
    box(bagTrim,.76,.01,.39,.52,.13,.13);
    box(bagTrim,.76,-.43,.75,.3,.1,.07);
    for (const side of [-1,1]) {
      oval(crimson,side*.78,-1.36,-1.1,.38,.2,.64);
      oval(ivory,side*.78,-1.47,-.84,.39,.16,.39);
    }
    const wingMap = texture(2048,256,wingPaint);
    wingMap.encoding = THREE.sRGBEncoding;
    const wingMaterial = paint(0xffffff,{map:wingMap,roughness:.53});
    function wing(span,chord,alt,depth,material) {
      const points = [],uvs = [],indices = [];
      const profile = [[0,0],[.045,.061],[.25,.094],[.62,.069],[.99,.013],[1,-.014],[.31,-.041],[.06,-.035],[0,0]];
      const cross = [-1,-.99,-.947,-.8,-.4,0,.4,.8,.947,.99,1];
      cross.forEach((value,row) => {
        const edge = Math.abs(value);
        const scale = 1-.17*edge**3-.22*edge**49;
        profile.forEach(([along,rise],seg) => {
          points.push(value*span,alt+edge*.2+rise*chord*scale,depth+(along-.5)*scale*chord+edge**2*.28);
          uvs.push((value+1)*.5,1-along);
          const current = row*9+seg;
          if (row && seg) indices.push(current-10,current-9,current,current-10,current,current-1);
        });
      });
      skin(points,uvs,indices,material);
      for (const side of [-1,1]) oval(crimson,side*span,alt+.23,depth+.28,.1,chord*.05,chord*.32);
    }
    wing(6.95,2.62,1.55,-.65,wingMaterial);
    wing(3.12,1.51,.49,4.97,crimson);
    for (const side of [-1,1]) {
      box(ivory,side*2.33,.725,5.13,.34,.047,1.37).rotation.y=side*.19;
      rod(dark,[side*.4,.66,5.54],[side*2.87,.78,5.71],.022);
      rod(dark,[side*2.4,1.76,.22],[side*7.63,1.863,.31],.021);
    }
    const shape = new THREE.Shape();
    shape.moveTo(3.26,.5);
    shape.lineTo(4.79,2.52);
    shape.quadraticCurveTo(5.18,2.91,5.88,2.7);
    shape.lineTo(6.11,.42);
    shape.closePath();
    const fin = add(new THREE.ExtrudeGeometry(shape,{depth:.125,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),crimson,.063,0,0);
    fin.rotation.y=-Math.PI/2;
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(.31,32),ivory);
    emblem.position.set(.19,1.73,5.03);
    emblem.rotation.y=-Math.PI/2;
    root.add(emblem);
    for (const side of [-1,1]) {
      const stripe = box(ivory,.125*side,1.58,5.14,.017,.24,1.8);
      stripe.rotation.x=-.25;
      box(yellow,.126*side,1.28,5.06,.02,.09,1.93).rotation.x=-.25;
      rod(dark,[side*.117,.61,5.7],[side*.117,2.68,5.59],.015);
    }
    rod(dark,[0,1.05,1.23],[0,2.01,1.7],.027);
    rod(dark,[0,2,1.69],[0,2.64,5.34],.009);
    const gear = new THREE.Group();
    root.add(gear);
    gear.position.y=-.62;
    for (const side of [-1,1]) {
      rod(dark,[side*.54,0,-1.73],[side*1.41,-1.26,-1.1],.097,gear);
      rod(metal,[side*.61,0,.06],[side*1.41,-1.26,-1.1],.078,gear);
      oval(dark,side*1.42,-1.26,-1.1,.24,.55,.55,gear);
      oval(metal,side*1.63,-1.26,-1.1,.045,.24,.24,gear);
    }
    rod(dark,[0,.84,5.24],[0,-.19,5.66],.062,gear);
    oval(dark,0,-.25,5.66,.14,.27,.27,gear);
    const prop = new THREE.Group();
    root.add(prop);
    prop.position.z=-3.96;
    oval(dark,0,0,-3.78,.74,.71,.22);
    oval(crimson,0,0,-4.04,.36,.36,.46);
    for (const side of [-1,1]) {
      oval(dark,0,side*1.09,0,.127,1.19,.041,prop);
      oval(yellow,0,side*2.12,0,.083,.15,.043,prop);
    }
    add(new THREE.CircleGeometry(2.26,48),paint(0xd8efff,{opacity:.108,transparent:true,depthWrite:false}),0,0,-3.99);
    const lamps = [];
    for (const [east,alt,depth,tint] of [[-8.3,1.83,-.59,0xff1010],[8.3,1.83,-.59,0x04ff99],[0,2.74,5.77,0xffffff]]) {
      oval(new THREE.MeshBasicMaterial({color:tint,toneMapped:false}),east,alt,depth,.11,.094,.129);
      lamps.push(flare(root,tint,1.85,east,alt,depth+.11));
    }
    function animate(clock,speed,extension) {
      prop.rotation.z = clock*(36+speed*.17);
      gear.scale.y = .012+.988*extension;
      gear.scale.x = .27+.73*extension;
      gear.visible = extension>.03;
      lamps[2].material.opacity = .24+.76*Math.max(0,Math.cos(clock*5))**14;
      lamps[0].material.opacity=.22+.78*Math.max(0,Math.cos(clock*3.8))**12;
      lamps[1].material.opacity=.22+.78*Math.max(0,Math.cos(clock*3.8+Math.PI))**12;
    }
    return {root,animate};
  }
  Mail.planeModel=planeModel;
})();
