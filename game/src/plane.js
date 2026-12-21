(() => {
  const { texture } = Mail;
  const basic = (color, options = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
  const srgbBasic = (color, options = {}) => {
    const material = basic(color, { fog: false, ...options });
    material.color.convertSRGBToLinear();
    return material;
  };
  const outlineMat = srgbBasic('#1d1428', { side: THREE.BackSide });
  const red = srgbBasic('#e3000f'), redDark = srgbBasic('#a81218'), redBright = srgbBasic('#ff3b30');
  const ivory = srgbBasic('#fff8ea'), white = srgbBasic('#ffffff'), ink = srgbBasic('#1b1524');
  const blue = srgbBasic('#2868df'), blueDark = srgbBasic('#1748a8'), yellow = srgbBasic('#ffd12c');
  const skin = srgbBasic('#ffc58a'), noseSkin = srgbBasic('#ffad67');
  const brown = srgbBasic('#8c4b24'), brownDark = srgbBasic('#4d2817'), metal = srgbBasic('#76839a');
  const eyeBlue = srgbBasic('#2f7ff0'), black = srgbBasic('#17111d');
  const cockpitBlue = srgbBasic('#203253');

  function capLogo() {
    const map = texture(128, 128, (context, width, height) => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#fffdf0';
      context.beginPath();
      context.arc(64, 64, 49, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e62433';
      for (const [x, y, w, h] of [
        [30, 30, 15, 68], [83, 30, 15, 68],
        [44, 30, 17, 15], [67, 30, 17, 15],
        [44, 44, 15, 18], [69, 44, 15, 18],
        [57, 58, 14, 22]
      ]) context.fillRect(x, y, w, h);
    });
    map.magFilter = THREE.NearestFilter;
    map.minFilter = THREE.NearestFilter;
    map.encoding = THREE.sRGBEncoding;
    return map;
  }

  function planeModel(scene) {
    const root = new THREE.Group();
    scene.add(root);
    const sphereCache = new Map();

    function partBox(parent, material, x, y, z, width, height, depth, outline = true, edge = .14) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      if (outline) {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(width + edge, height + edge, depth + edge), outlineMat);
        rim.position.set(x, y, z);
        parent.add(rim);
      }
      return mesh;
    }

    function sphereGeometry(segments) {
      if (!sphereCache.has(segments)) {
        sphereCache.set(segments, new THREE.SphereGeometry(1, segments, Math.max(6, segments - 2)));
      }
      return sphereCache.get(segments);
    }

    function partBall(parent, material, x, y, z, rx, ry, rz, segments = 8, outline = true, edge = .11) {
      const geometry = sphereGeometry(segments);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(rx, ry, rz);
      parent.add(mesh);
      if (outline) {
        const rim = new THREE.Mesh(geometry, outlineMat);
        rim.position.set(x, y, z);
        rim.scale.set(rx + edge, ry + edge, rz + edge);
        parent.add(rim);
      }
      return mesh;
    }

    function partCylinder(parent, material, x, y, z, radiusTop, radiusBottom, height, segments = 10, outline = true) {
      const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      if (outline) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop + .09, radiusBottom + .09, height + .1, segments), outlineMat);
        rim.position.set(x, y, z);
        parent.add(rim);
      }
      return mesh;
    }

    // Short, round-fat chibi fuselage. Nose points toward -Z.
    partBall(root, red, 0, .18, .18, 1.78, 1.42, 2.38, 12, true, .16);
    partBall(root, white, 0, -.62, .14, 1.68, .86, 2.28, 12, true, .13);
    partBall(root, white, 0, .12, -2.02, 1.58, 1.46, .42, 12, true, .12);
    partBall(root, red, 0, .08, -2.72, 1.34, 1.36, 1.44, 12, true, .14);
    partBall(root, redBright, 0, .42, -2.86, .84, .68, .84, 8, false);

    // Round open cockpit tub and chunky rim, sized for the smaller pilot.
    partBall(root, cockpitBlue, 0, 1.18, -.56, 1.16, .48, 1.16, 12, false);
    const cockpitRimOutline = new THREE.Mesh(new THREE.TorusGeometry(1.24, .22, 8, 20), outlineMat);
    cockpitRimOutline.rotation.x = Math.PI / 2;
    cockpitRimOutline.position.set(0, 1.55, -.56);
    root.add(cockpitRimOutline);
    const cockpitRim = new THREE.Mesh(new THREE.TorusGeometry(1.24, .14, 8, 20), white);
    cockpitRim.rotation.x = Math.PI / 2;
    cockpitRim.position.set(0, 1.55, -.56);
    root.add(cockpitRim);

    // Chunky red/white stubby wings with dark voxel outlines.
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(0, .02, -.04);
      wing.rotation.z = -side * .045;
      root.add(wing);
      partBall(wing, red, side * 3.35, 0, 0, 2.35, .58, 1.48, 12, true, .1);
      partBall(wing, white, side * 5.18, 0, 0, .52, .58, 1.48, 12, true, .08);
      partBall(wing, white, side * 3.35, .38, -.66, 1.95, .12, .28, 10, false);
      partBall(wing, redDark, side * 3.35, -.4, .02, 1.95, .1, 1.18, 10, false);
    }

    // Big chibi tail with a tall red/white fin.
    partBall(root, red, 0, .72, 2.36, 2.65, .42, .76, 12, true, .1);
    partBall(root, white, -2.42, .72, 2.36, .48, .44, .77, 10, true, .08);
    partBall(root, white, 2.42, .72, 2.36, .48, .44, .77, 10, true, .08);
    partBall(root, red, 0, 1.72, 2.42, .42, 1.2, .72, 12, true, .1);
    partBall(root, white, 0, 1.88, 2.18, .45, .16, .24, 8, false);
    partBall(root, yellow, -.36, 1.98, 2.42, .1, .38, .38, 8, false);
    partBall(root, yellow, .36, 1.98, 2.42, .1, .38, .38, 8, false);

    // Brown shoe-like landing gear.
    const shoes = new THREE.Group();
    root.add(shoes);
    for (const side of [-1, 1]) {
      partBox(shoes, metal, side * .92, -.9, .22, .28, .86, .34, true, .08).rotation.z = side * .26;
      partBox(shoes, brown, side * 1.62, -1.23, .45, 1.16, .78, 1.86, true, .14);
      partBox(shoes, brownDark, side * 1.62, -1.2, -.64, 1.24, .52, .82, true, .12);
      partBox(shoes, brownDark, side * 1.62, -1.62, .42, 1.3, .22, 2.04, true, .1);
      partBox(shoes, ivory, side * 1.62, -1.56, .47, 1.22, .08, .25, false);
    }

    // Big chunky two-blade propeller.
    const propeller = new THREE.Group();
    propeller.position.set(0, .08, -4.54);
    root.add(propeller);
    partBall(propeller, red, 0, 0, 0, .48, 1.92, .28, 12, true, .08);
    partBall(propeller, white, 0, 1.55, 0, .5, .48, .3, 10, true, .07);
    partBall(propeller, white, 0, -1.55, 0, .5, .48, .3, 10, true, .07);
    partBox(propeller, redDark, 0, 0, .2, .92, .92, .22, true, .1);
    partBall(propeller, yellow, 0, 0, -.28, .42, .42, .3, 8, true, .08);

    // Layered engine flame so speed and crisis shots read clearly from the chase camera.
    const flames = new THREE.Group();
    flames.position.set(0, .02, 2.95);
    root.add(flames);
    const flameOuter = basic('#ff5b1f', { transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameMid = basic('#ffae2e', { transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameCore = basic('#fff3a1', { transparent: true, opacity: .96, blending: THREE.AdditiveBlending, depthWrite: false });
    partBall(flames, flameOuter, 0, 0, .9, 1.05, .74, 2.25, 8, false);
    partBall(flames, flameMid, 0, 0, .35, .74, .52, 1.62, 8, false);
    partBall(flames, flameCore, 0, 0, -.06, .43, .33, .96, 8, false);

    // Proportionate open-cockpit pilot, seated inside the round cockpit, facing -Z.
    const pilot = new THREE.Group();
    const pilotSeatY = .42;
    pilot.scale.setScalar(.54);
    pilot.position.set(0, pilotSeatY, -.56);
    root.add(pilot);
    partBox(pilot, blue, 0, 2.06, 0, 2.08, 1.55, 1.18, true, .14);
    partBox(pilot, red, 0, 2.72, 0, 2.48, .52, 1.32, true, .14);
    partBox(pilot, blue, 0, 2.12, -.64, 1.18, 1.0, .16, true, .08);
    partBox(pilot, blue, 0, 2.12, .7, 1.52, 1.26, .15, true, .08);
    for (const side of [-1, 1]) {
      partBox(pilot, blue, side * .72, 2.42, .68, .3, 1.18, .15, true, .07);
      partBall(pilot, yellow, side * .34, 2.44, -.76, .16, .16, .1, 8, true, .06);
      partBall(pilot, yellow, side * .72, 2.8, .77, .17, .17, .1, 8, false);
    }

    // Chibi head: 1.44 wide vs 3.56 fuselage body (~40%).
    partBall(pilot, skin, 0, 3.74, -.08, 1.56, 1.46, 1.42, 10, true, .14);
    partBall(pilot, skin, -1.53, 3.72, -.04, .31, .42, .28, 8, true, .08);
    partBall(pilot, skin, 1.53, 3.72, -.04, .31, .42, .28, 8, true, .08);

    // Blue eyes, brows, big round nose, thick black mustache.
    for (const side of [-1, 1]) {
      partBall(pilot, white, side * .55, 4.02, -1.36, .33, .46, .19, 8, true, .06);
      partBall(pilot, eyeBlue, side * .55, 3.99, -1.52, .19, .28, .1, 8, false);
      partBall(pilot, black, side * .55, 3.98, -1.61, .09, .17, .06, 8, false);
      const brow = partBox(pilot, black, side * .57, 4.6, -1.36, .58, .15, .15, false);
      brow.rotation.z = side * .14;
    }
    partBall(pilot, noseSkin, 0, 3.48, -1.68, .57, .52, .64, 10, true, .1);
    for (const side of [-1, 1]) {
      const stache = partBox(pilot, black, side * .5, 2.98, -1.52, .9, .34, .32, true, .08);
      stache.rotation.z = side * .19;
      partBall(pilot, black, side * .94, 3.06, -1.48, .24, .24, .2, 8, false);
    }
    partBox(pilot, black, 0, 3.02, -1.57, .42, .26, .28, false);

    // Red cap with white circle + red M on both front and back.
    partBall(pilot, red, 0, 4.97, -.06, 1.66, .73, 1.52, 10, true, .14);
    partBox(pilot, redDark, 0, 4.68, -1.25, 2.02, .23, .88, true, .12);
    partBox(pilot, ivory, 0, 4.73, -.06, 2.56, .16, 2.32, false);
    const logoMap = capLogo();
    const logoMaterial = basic(0xffffff, { map: logoMap, transparent: true, alphaTest: .08, side: THREE.DoubleSide, fog: false });
    const frontLogo = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), logoMaterial);
    frontLogo.position.set(0, 5.12, -1.78);
    frontLogo.rotation.y = Math.PI;
    pilot.add(frontLogo);
    const backLogo = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), logoMaterial);
    backLogo.position.set(0, 5.08, 1.56);
    pilot.add(backLogo);

    // Red shirt arms with white gloves; right arm waves overhead.
    const leftArm = new THREE.Group();
    leftArm.position.set(-1.28, 2.7, 0);
    leftArm.rotation.z = -.26;
    pilot.add(leftArm);
    partBox(leftArm, red, -.08, -.5, -.02, .64, 1.16, .68, true, .12);
    partBall(leftArm, white, -.12, -1.14, -.12, .44, .4, .44, 8, true, .1);

    const waveArm = new THREE.Group();
    waveArm.position.set(1.28, 2.74, 0);
    waveArm.rotation.z = -.52;
    pilot.add(waveArm);
    partBox(waveArm, red, 0, .68, 0, .64, 1.42, .68, true, .12);
    partBall(waveArm, white, 0, 1.52, 0, .48, .46, .46, 8, true, .1);
    partBall(waveArm, white, .27, 1.47, -.06, .21, .25, .22, 8, false);

    // Small wingtip nav lamps.
    for (const side of [-1, 1]) {
      partBall(root, side < 0 ? redBright : srgbBasic('#54f7b0'), side * 5.72, .12, -.04, .16, .16, .16, 8, true, .06);
    }

    function animate(clock, speed, extension) {
      propeller.rotation.z = clock * (24 + speed * .22);
      const flicker = .88 + Math.sin(clock * 29) * .12 + Math.sin(clock * 17 + 1.7) * .06;
      flames.scale.set(.82 + speed * .004, .86 + Math.sin(clock * 26) * .07, (1 + speed * .006) * flicker);
      flames.visible = speed > 7;
      pilot.position.y = pilotSeatY + Math.sin(clock * 2.2) * .025;
      waveArm.rotation.z = -.52 + Math.sin(clock * 7.4) * .34;
      waveArm.rotation.x = .08 + Math.sin(clock * 5.3) * .1;
      leftArm.rotation.z = -.26 + Math.sin(clock * 2.4) * .04;
      shoes.position.y = -.08 * (1 - extension) + Math.sin(clock * 3.1) * .025;
      shoes.rotation.x = extension * .04;
    }

    return { root, animate };
  }

  Mail.planeModel = planeModel;
})();
