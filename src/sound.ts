import {threatSignal} from './threats/signals';
import { scoreDispatch } from './island/dispatchAudio';
import { weaponReport } from './combat/ordnance';
import type { Gun } from './loadout/arsenal';
import { scoreStep,SHORE_THEMES } from './arrangement';

type Cue = 'valveEcho' | 'watchEcho' | 'signal' | 'rifle' | 'scatter' | 'hit' | 'critical' | 'dash' | 'jump' | 'grapple' | 'reload' | 'damage' | 'shield' | 'clear' | 'dead' | 'warn' | 'blast' | 'pickup' | 'win' | 'melee' | 'impact' | 'shatter' | 'upgrade' | 'chamber' | 'shutter' | 'cleave' | 'stepMetal' | 'stepStone' | 'land';

/** 生成与游戏事件绑定的合成音效、海风和状态音乐。 */
export class AudioSystem {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private bed: GainNode | null = null;
  private transmission:GainNode|null=null;
  private nextNote = 0;

  /** 已解锁的音频设备播放收报和出发声部，沿用玩家选择的总音量。 */
  dispatch():void{
    this.stopDispatch();
    if(this.context&&this.output)this.transmission=scoreDispatch(this.context,this.output);
  }

  /** 玩家提前出发或重播时结束旧声部。 */
  stopDispatch():void{
    this.transmission?.disconnect();this.transmission=null;
  }
  private beat = 0;
  private region=-1;
  volume = .53;

  /** 由浏览器认可的玩家输入打开音频。 */
  async enable(): Promise<void> {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.output = context.createGain();
      this.output.gain.value = this.volume;
      const compressor = context.createDynamicsCompressor();
      this.output.connect(compressor).connect(context.destination);
      this.noise = context.createBuffer(1,context.sampleRate*3,context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
      const wind = context.createBufferSource(); wind.buffer=this.noise; wind.loop=true;
      const filter=context.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=360;
      this.bed=context.createGain(); this.bed.gain.value=.062;
      wind.connect(filter).connect(this.bed).connect(this.output);
      wind.start();
    }
    await this.context.resume();
  }

  /** 切换到升降机另一端时，释放岸上环境和音乐声部。 */
  close():void {
    if(this.context)void this.context.close().catch(()=>{});
    this.context=null;this.output=null;this.noise=null;this.bed=null;
  }

  /** 枪口音色使用实际装备的衰减和声部。 */
  shot(gun:Gun):void{weaponReport(this.context,this.output,gun);}

  /** 设置全局混音音量。 */
  setVolume(value: number): void {
    this.volume=value;
    if(this.context&&this.output) this.output.gain.setTargetAtTime(value,this.context.currentTime,.075);
  }

  /** 依据群落与招式强度演奏预警，限制同一时刻的同音叠加。 */
  signal(stage:number,tier:number):void{
    if(!this.context)return;
    const now=this.context.currentTime;if(tier<2&&now<this.signalAt)return;
    this.signalAt=now+.15;
    for(const n of threatSignal(stage,tier))this.tone(n.frequency,n.frequency*n.glide,n.duration,n.gain,n.wave,n.offset);
  }
  private signalAt=0;

  /** 生成一个带包络和滑音的声部。 */
  private tone(from: number,to: number,duration: number,volume: number,type: OscillatorType = 'triangle',delay = 0): void {
    if(!this.context||!this.output) return;
    const start=this.context.currentTime+Math.max(0,delay);
    const oscillator=this.context.createOscillator();
    const envelope=this.context.createGain();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(from,start);
    oscillator.frequency.exponentialRampToValueAtTime(to,start+duration);
    envelope.gain.setValueAtTime(.001,start);
    envelope.gain.exponentialRampToValueAtTime(volume,start+Math.min(.022,duration*.25));
    envelope.gain.exponentialRampToValueAtTime(.001,start+duration);
    oscillator.connect(envelope).connect(this.output);
    oscillator.start(start); oscillator.stop(start+duration+.01);
  }

  /** 为机械爆裂和脚步合成短噪声。 */
  private air(duration: number,frequencies: number,volume:number): void {
    if(!this.context||!this.output||!this.noise) return;
    const start=this.context.currentTime;
    const source=this.context.createBufferSource();
    source.buffer=this.noise;
    const low=this.context.createBiquadFilter();
    low.type='lowpass'; low.frequency.value=frequencies;
    const gain=this.context.createGain();
    gain.gain.setValueAtTime(volume,start); gain.gain.exponentialRampToValueAtTime(.001,start+duration);
    source.connect(low).connect(gain).connect(this.output);
    source.start(start,Math.random()); source.stop(start+duration+.02);
  }

  /** 播放战斗、移动或结算反馈。 */
  play(cue: Cue): void {
    switch(cue) {
      case 'valveEcho': this.tone(223,119,.22,.062,'triangle');this.tone(371,190,.16,.034,'triangle',.16);break;
      case 'watchEcho': this.tone(510,458,.12,.048,'sine');this.tone(510,458,.11,.035,'sine',.23);break;
      case 'rifle': this.tone(230,66,.13,.16,'sawtooth'); this.air(.066,2600,.29); break;
      case 'scatter': this.tone(139,33,.28,.26,'square'); this.air(.23,1250,.42); break;
      case 'hit': this.tone(176,74,.105,.17,'triangle'); this.tone(820,383,.067,.12); this.air(.08,3100,.21); break;
      case 'stepStone': this.air(.07,860,.10);this.tone(67,41,.07,.06,'triangle');break;
      case 'stepMetal': this.air(.06,1850,.075);this.tone(448,238,.10,.078);break;
      case 'land': this.air(.14,930,.17);this.tone(93,37,.15,.105);break;
      case 'cleave': this.air(.23,3450,.29);this.tone(230,56,.21,.17,'sawtooth');break;
      case 'melee': this.air(.155,2650,.27); this.tone(158,79,.13,.14,'triangle'); break;
      case 'impact': this.tone(122,43,.185,.31); this.tone(759,330,.084,.16,'square'); this.air(.115,2100,.30); break;
      case 'shatter': this.tone(116,35,.245,.34,'triangle'); this.air(.18,2600,.32); this.tone(965,220,.16,.12,'triangle',.023); break;
      case 'chamber': this.tone(634,560,.058,.135,'square'); this.tone(410,200,.082,.115,'triangle',.043); break;
      case 'shutter': this.air(.54,820,.31);this.tone(53,91,.54,.20,'sawtooth');this.tone(392,494,.33,.13,'sine',.28);break;
      case 'upgrade': [330,496,659,880].forEach((note,i)=>this.tone(note,note,.31,.14,'triangle',i*.069)); break;
      case 'critical': this.tone(1050,790,.15,.14); this.tone(780,410,.16,.12,'square',.022); break;
      case 'dash': this.air(.24,700,.29); this.tone(63,187,.16,.13); break;
      case 'jump': this.tone(116,213,.091,.08); break;
      case 'grapple': this.tone(210,670,.25,.11,'triangle'); break;
      case 'reload': this.air(.13,1900,.25); this.tone(520,225,.09,.11,'square',.08); break;
      case 'damage': this.tone(113,52,.29,.26,'sawtooth'); this.air(.13,1250,.2); break;
      case 'shield': this.tone(778,232,.3,.19,'triangle'); break;
      case 'clear': [330,440,554,659].forEach((note,i)=>this.tone(note,note,.37,.13,'triangle',i*.095)); break;
      case 'dead': [277,210,125].forEach((note,i)=>this.tone(note,note*.8,.58,.17,'triangle',i*.11)); break;
      case 'signal': this.tone(380,710,.13,.105,'triangle');this.tone(710,303,.26,.10,'triangle',.12);this.air(.16,2650,.055);break;
      case 'warn': this.tone(477,641,.30,.14,'triangle'); this.tone(594,470,.19,.13,'square',.33); break;
      case 'blast': this.air(.47,920,.49); this.tone(101,28,.55,.32,'sawtooth'); break;
      case 'pickup': this.tone(430,813,.18,.12); break;
      case 'win': [262,330,392,523,659,784].forEach((note,i)=>this.tone(note,note,.7,.11,'triangle',i*.094)); break;
    }
  }

  /** 岸线、广场、机械车间和核心区共用远征主题，但拥有独立的配器节奏。 */
  music(active:boolean,combat:boolean,boss:boolean,stage:number):void{
    if(!this.context||!this.bed||this.context.state!=='running')return;
    const now=this.context.currentTime;
    this.bed.gain.setTargetAtTime(active?(combat?.036:.066):.018,now,.34);
    if(!active)return;
    const theme=SHORE_THEMES[stage]!;
    if(this.region!==stage){this.region=stage;this.beat=0;}
    if(this.nextNote<now-.12)this.nextNote=now+.018;
    while(this.nextNote<now+.13){
      const offset=this.nextNote-now;
      this.nextNote+=scoreStep(theme,this.beat++,boss?2:combat?1:0,(note,duration,amp,wave,delay,slide=1)=>{
        const frequency=440*2**((note-69)/12);
        this.tone(frequency,frequency*slide,duration,amp,wave,offset+delay);
      });
    }
  }
}
