(() => {
  let context, master, engine, motor, hiss, noise;
  let silent=false, warning=0;
  function unlock() {
    if (context) {
      if (context.state==='suspended') context.resume();
      return;
    }
    if (!window.AudioContext) return;
    context = new AudioContext();
    master=context.createGain();
    master.gain.value=silent ? 0 : .42;
    master.connect(context.destination);
    engine=context.createGain();
    engine.gain.value=0;
    engine.connect(master);
    motor=context.createOscillator();
    motor.type='triangle';
    motor.connect(engine);
    motor.start();
    noise=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
    const samples=noise.getChannelData(0);
    for (let index=0;index<samples.length;index++) samples[index]=Math.random()*2-1;
    const wind=context.createBufferSource();
    wind.buffer=noise;
    wind.loop=true;
    hiss=context.createBiquadFilter();
    hiss.type='lowpass';
    wind.connect(hiss).connect(engine);
    wind.start();
  }
  function tone(frequency, delay=.0, duration=.18, volume=.3, type='sine') {
    if (!context) return;
    const start=context.currentTime+delay;
    const source=frequency ? context.createOscillator() : context.createBufferSource();
    if (frequency) {
      source.type=type;
      source.frequency.value=frequency;
    } else source.buffer=noise;
    const gain=context.createGain();
    gain.gain.setValueAtTime(.001,start);
    gain.gain.linearRampToValueAtTime(volume,start+.012);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration);
    source.connect(gain).connect(master);
    source.start(start);
    source.stop(start+duration);
  }
  function mix(state) {
    if (!context) return;
    const live=state.mode==='play';
    const now=context.currentTime;
    motor.frequency.setTargetAtTime(33+state.throttle*42+state.speed*.28,now,.095);
    engine.gain.setTargetAtTime(live ? .12+state.throttle*.13 : 0,now,.085);
    hiss.frequency.setTargetAtTime(150+state.speed*13,now,.1);
    if (live && state.stall && now>warning) {
      tone(320,0,.2,.11,'square');
      warning=now+.52;
    }
  }
  function mute() {
    silent=!silent;
    if (master) master.gain.setTargetAtTime(silent ? 0 : .42,context.currentTime,.02);
    return silent;
  }
  Mail.audio={
    unlock,mix,mute,
    click:() => tone(590,0,.09,.19),
    pass:streak => {
      const base=490*2**(Math.min(streak,9)/12);
      tone(base,0,.28);
      tone(base*1.5,.075,.41);
    },
    miss:() => tone(153,0,.34,.22,'triangle'),
    clear:() => [523,659,784,1046,1318].forEach((note,index) => tone(note,index*.118,.64)),
    crash:() => { tone(0,0,.72,.56); tone(53,0,.98,.79,'triangle'); }
  };
})();
