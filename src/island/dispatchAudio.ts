/** 给码头电报配音。收报的两短一长、行进时的沙砾声、回执的下行三音共用开场时钟。 */
export function scoreDispatch(ctx:BaseAudioContext,output:AudioNode):GainNode{
  const bus=ctx.createGain(),start=ctx.currentTime+.035;
  bus.gain.value=.84;bus.connect(output);
  /** 以短促包络塑造电台载波，避开持续的高频声。 */
  function note(at:number,freq:number,end:number,seconds:number,level:number,wave:OscillatorType):void{
    const osc=ctx.createOscillator(),volume=ctx.createGain(),t=start+at;
    osc.type=wave;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+seconds);
    volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(level,t+Math.min(.045,seconds*.2));
    volume.gain.exponentialRampToValueAtTime(.0001,t+seconds);osc.connect(volume).connect(bus);osc.start(t);osc.stop(t+seconds+.02);
  }
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=noise.getChannelData(0);
  let seed=707;
  for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;samples[i]=seed/2147483648-1;}
  /** 一份循环噪声分别通过窄带滤波，做海风、电台开关和碎沙脚步。 */
  function rustle(at:number,seconds:number,filter:BiquadFilterType,frequency:number,level:number,attack:number):void{
    const source=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),volume=ctx.createGain(),t=start+at;
    source.buffer=noise;source.loop=true;eq.type=filter;eq.frequency.value=frequency;
    volume.gain.setValueAtTime(.0001,t);volume.gain.linearRampToValueAtTime(level,t+attack);
    volume.gain.exponentialRampToValueAtTime(.0001,t+seconds);
    source.connect(eq).connect(volume).connect(bus);source.start(t,at%1.8);source.stop(t+seconds+.02);
  }
  rustle(.02,8.9,'lowpass',650,.115,2.6);
  note(.08,110,109.3,5.4,.045,'sine');note(.57,164.8,162.5,6.2,.024,'sine');
  rustle(.29,.32,'bandpass',1750,.13,.02);
  for(const [at,f,d] of [[.42,659,.09],[.59,659,.09],[.85,988,.26]])note(at,f,f*.99,d,.077,'triangle');
  for(const [i,at] of [3.02,3.54,3.92,4.27,4.60,4.91,5.22,5.53,5.86,6.23,6.62,7.15].entries()){
    rustle(at,.13,'bandpass',i%2?1050:820,.12,.014);
    note(at,108,70,.095,.058,'sine');
  }
  for(const [at,f] of [[7.96,784],[8.21,659],[8.59,494]])note(at,f,f*.995,.28,.075,'triangle');
  return bus;
}
