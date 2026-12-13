export function soundscape(){
  let ctx,air,fx;
  function start(){
    ctx=new AudioContext();
    air=ctx.createGain();fx=ctx.createGain();
    air.connect(ctx.destination);fx.connect(ctx.destination);
    const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
    const noise=buffer.getChannelData(0);
    for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
    for(const [hz,speed] of [[330,.081],[1050,.23]]){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      src.loop=true;src.buffer=buffer;
      filter.type='bandpass';filter.frequency.value=hz;
      const lfo=ctx.createOscillator(),amount=ctx.createGain();
      amount.gain.value=hz*.42;lfo.frequency.value=speed;
      lfo.connect(amount).connect(filter.frequency);
      src.connect(filter).connect(air);
      src.start();lfo.start();
    }
  }
  function update(s){
    if(!s.sound||document.hidden){ctx?.suspend();return;}
    if(!ctx)start();
    ctx.resume();
    air.gain.setTargetAtTime(s.ambient*.12,ctx.currentTime,.15);
    fx.gain.setTargetAtTime(s.effects*.36,ctx.currentTime,.03);
  }
  function tone(hz,length=.45,delay=0){
    if(!ctx||ctx.state!=='running')return;
    const t=ctx.currentTime+delay;
    for(const k of [1,2.01]){
      const src=ctx.createOscillator(),g=ctx.createGain();
      src.frequency.value=hz*k;
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(k===1?.62:.12,t+.008);
      g.gain.exponentialRampToValueAtTime(.0001,t+length);
      src.connect(g).connect(fx);
      src.start(t);src.stop(t+length+.01);
    }
  }
  return {update,tone};
}
