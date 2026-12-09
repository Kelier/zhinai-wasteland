import {threatSignal} from '../threats/signals';
import { weaponReport } from '../combat/ordnance';
import type { Gun } from '../loadout/arsenal';
import { scoreStep } from '../arrangement';
import type { DeckTheme } from './layout';

/** 与主题、战斗状态和房间尺寸绑定的合成轨道。 */
export class DeckScore {
  private context:AudioContext|null=null;
  private dry:GainNode|null=null;
  private wet:GainNode|null=null;
  private reverb:ConvolverNode|null=null;
  private mix:GainNode|null=null;
  private pulse=0;
  private next=0;
  private roomSize=0;
  private readonly impulses=new Map<number,AudioBuffer>();
  volume=.53;
  private theme:DeckTheme|null=null;

  /** 由实际玩家操作恢复浏览器音频权限。 */
  async start(theme:DeckTheme):Promise<void>{
    this.theme=theme;
    if(!this.context){
      const audio=new AudioContext();
      this.context=audio;
      this.mix=audio.createGain();this.mix.gain.value=this.volume;
      const compressor=audio.createDynamicsCompressor();
      compressor.threshold.value=-21;compressor.ratio.value=4;
      this.mix.connect(compressor).connect(audio.destination);
      this.dry=audio.createGain();this.dry.gain.value=.65;this.dry.connect(this.mix);
      this.wet=audio.createGain();this.wet.gain.value=.27;this.wet.connect(this.mix);
      this.reverb=audio.createConvolver();this.reverb.connect(this.wet);
      this.setRoom(7);
    }
    await this.context.resume();
  }

  private signalAt=0;
  /** 沿用地表群落的预警音型，经舱内实际混响发送。 */
  signal(stage:number,tier:number):void{
    if(!this.context)return;
    const now=this.context.currentTime;if(tier<2&&now<this.signalAt)return;
    this.signalAt=now+.15;
    for(const n of threatSignal(stage,tier))this.voice(69+12*Math.log2(n.frequency/440),n.duration,n.gain,n.wave,now+n.offset,0,n.glide);
  }
  /** 枪口音色使用实际装备的衰减和声部。 */
  shot(gun:Gun):void{weaponReport(this.context,this.dry,gun,this.reverb);}

  /** 不同房间生成不同衰减长度的立体脉冲响应。 */
  setRoom(size:number):void{
    if(!this.context||!this.reverb||Math.abs(size-this.roomSize)<.5)return;
    this.roomSize=size;
    const audio=this.context;
    const bucket=Math.round(size*2);
    this.wet?.gain.setTargetAtTime(.18+Math.min(.17,size*.01),audio.currentTime,.18);
    const cached=this.impulses.get(bucket);
    if(cached){this.reverb.buffer=cached;return;}
    const seconds=.31+Math.min(2.3,size*.095);
    const response=audio.createBuffer(2,Math.floor(seconds*audio.sampleRate),audio.sampleRate);
    for(let channel=0;channel<2;channel++){
      const samples=response.getChannelData(channel);
      let smoother=0;
      for(let i=0;i<samples.length;i++){
        smoother=(Math.random()-.5)*.60+smoother*.41;
        samples[i]=smoother*(1-i/samples.length)**2.7;
      }
    }
    this.impulses.set(bucket,response);
    this.reverb.buffer=response;
  }

  /** 叠加调谐声部、低通和动态包络。 */
  private voice(midi:number,duration:number,amp:number,kind:OscillatorType,start:number,detune=0,slide=1):void{
    if(!this.context||!this.dry||!this.reverb)return;
    const audio=this.context,osc=audio.createOscillator(),envelope=audio.createGain(),low=audio.createBiquadFilter();
    const frequency=440*2**((midi-69)/12);
    osc.type=kind;osc.detune.value=detune;
    osc.frequency.setValueAtTime(frequency,start);osc.frequency.exponentialRampToValueAtTime(frequency*slide,start+duration);
    low.type='lowpass';low.frequency.value=kind==='sawtooth'?760:2900;
    envelope.gain.setValueAtTime(.0001,start);
    envelope.gain.exponentialRampToValueAtTime(amp,start+Math.min(.11,duration*.23));
    envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(low).connect(envelope);
    envelope.connect(this.dry);envelope.connect(this.reverb);
    osc.start(start);osc.stop(start+duration+.01);
  }

  /** 由层的音阶、速度和敌情编排低音、弦乐和旋律。 */
  update(combat:boolean,boss:boolean):void{
    const audio=this.context,theme=this.theme;
    if(!audio||!theme||audio.state!=='running')return;
    const now=audio.currentTime;
    if(this.next>now+.13)return;
    if(this.next<now-.1)this.next=now+.018;
    while(this.next<now+.15){
      const start=Math.max(now+.005,this.next);
      this.next+=scoreStep(theme,this.pulse++,boss?2:combat?1:0,(note,duration,amp,wave,delay,slide=1)=>{
        this.voice(note,duration,amp,wave,start+delay,wave==='sawtooth'?-8:0,slide);
      });
    }
  }

  /** 让刀刃、碰撞和提示音跟随当前混响。 */
  cue(kind:'blade'|'cleave'|'shot'|'blast'|'reload'|'step'|'dash'|'hit'|'shatter'|'danger'|'pickup'|'gate'|'victory'|'hurt'):void{
    if(!this.context)return;
    const time=this.context.currentTime;
    if(kind==='shot'){this.voice(58,.11,.17,'square',time,0,.43);this.voice(75,.07,.10,'triangle',time,0,.53);}
    if(kind==='blast'){this.voice(47,.24,.24,'sawtooth',time,0,.37);this.voice(62,.17,.14,'square',time,0,.41);}
    if(kind==='reload'){this.voice(86,.075,.11,'triangle',time,0,.62);this.voice(73,.11,.09,'square',time+.052,0,.79);}
    if(kind==='step'){this.voice(41,.095,.085,'triangle',time,0,.52);this.voice(77,.062,.045,'square',time,0,.82);}
    if(kind==='dash')this.voice(52,.27,.12,'sine',time,0,1.8);
    if(kind==='cleave'){this.voice(50,.25,.17,'sawtooth',time,0,.42);this.voice(78,.20,.09,'triangle',time+.014,0,.57);}
    if(kind==='blade')this.voice(72,.18,.115,'triangle',time,0,.38);
    if(kind==='hit'||kind==='shatter'){
      this.voice(kind==='shatter'?43:52,.19,.21,'triangle',time,0,.44);
      this.voice(85,.09,.10,'square',time,0,.61);
      if(kind==='shatter')this.voice(76,.19,.14,'sawtooth',time+.021,0,.43);
    }
    if(kind==='danger')this.voice(74,.35,.11,'triangle',time,0,1.21);
    if(kind==='gate'){
      this.voice(33,.65,.19,'triangle',time,0,1.22);
      this.voice(64,.37,.12,'sine',time+.18,0,.85);
      this.voice(71,.41,.09,'sine',time+.27,0,.84);
    }
    if(kind==='pickup')this.voice(84,.31,.10,'sine',time,0,1.3);
    if(kind==='hurt')this.voice(44,.38,.16,'sawtooth',time,0,.59);
    if(kind==='victory')for(let i=0;i<4;i++)this.voice(57+[0,4,7,12][i],.73,.10,'triangle',time+i*.11);
  }

  /** 切换层时从主题起始点重新编排。 */
  change(theme:DeckTheme):void{this.theme=theme;this.pulse=0;}
  /** 恢复混响图和音频环境。 */
  close():void{if(this.context)void this.context.close().catch(()=>{});
    this.impulses.clear();}
}
