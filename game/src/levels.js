(() => {
  const levels = [
    {
      name: 'Mushroom Meadow', target: 650, radius: 32, time: 84, wind: 0.7,
      path: [[0,85],[26,77],[76,100],[52,81],[-18,66],[-64,86],[-8,104]],
      sky: ['#5c94fc','#5c94fc','#a9e9ff','#ffe58f'],
      sun: [0.39,0.205,-1], water: ['#0b8fce','#42d8e6'],
      fog: '#5c94fc', light: '#fff1b6', ambient: '#efffff',
      rock: ['#55794e','#7eaa53','#a7c96b'], grass: ['#16843c','#35ad45','#8bd34a']
    },
    {
      name: 'Copper Dune Run', target: 950, radius: 27, time: 78, wind: 2,
      path: [[0,83],[-48,65],[-93,84],[-51,116],[31,93],[78,64],[48,75],[-33,103],[-73,81]],
      sky: ['#f47b42','#ff9c4b','#ffc56c','#ffe08a'],
      sun: [0.34,0.143,-1], water: ['#3d3d70','#8e90c6'],
      fog: '#ffad62', light: '#ffb17a', ambient: '#ffe1f2',
      rock: ['#6d3e46','#b86a45','#f2ad5e'], grass: ['#5b3d46','#a05f43','#e5a55b']
    },
    {
      name: 'Cinder Crown Keep', target: 1200, radius: 23, time: 76, wind: 3.6,
      path: [[0,84],[52,111],[101,80],[32,61],[-52,96],[-87,108],[-30,84],[61,64],[84,82],[25,68],[0,48]],
      sky: ['#6b2d73','#b84756','#ff8650','#ffe18a'],
      sun: [-0.32,0.24,-1], water: ['#2c245f','#667fce'],
      fog: '#d86a5e', light: '#ffb071', ambient: '#ffe1da',
      rock: ['#3a315f','#6e5b8a','#ad8eb4'], grass: ['#472f63','#725677','#c79094']
    }
  ];
  for (const level of levels) {
    level.gates = level.path.map(([east,alt], index) => ({ east, alt, distance: 270 + index * 235 }));
    level.strip = level.gates.at(-1).distance + 435;
  }
  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }
  function texture(width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(canvas);
    map.anisotropy = 4;
    return map;
  }
  const glow = texture(128,128, context => {
    const gradient = context.createRadialGradient(64,64,0,64,64,64);
    for (const [stop,alpha] of [[0,1],[.08,.94],[.19,.47],[.42,.16],[1,0]]) {
      gradient.addColorStop(stop, `rgba(255,255,255,${alpha})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0,0,128,128);
  });
  function flare(parent, color, size, east, alt, depth) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      color, map: glow, blending: THREE.AdditiveBlending, depthWrite: false,
      transparent: true, toneMapped: false, fog: false
    }));
    sprite.scale.setScalar(size);
    sprite.position.set(east,alt,depth);
    parent.add(sprite);
    return sprite;
  }
  window.Mail = { levels, random, texture, flare, glow, clamp: THREE.MathUtils.clamp };
})();
