type Voice='triangle'|'sine'|'square'|'sawtooth';
interface Note{frequency:number;glide:number;duration:number;wave:Voice;offset:number;gain:number}
const TIMBRES:readonly (readonly [number,number,Voice,number])[]=[
  [193,.63,'square',.072],[286,.78,'sine',.24],[102,1.45,'triangle',.20],[721,.66,'sine',.12],
  [506,.99,'triangle',.105],[82,.52,'sawtooth',.19],[345,1.06,'square',.084],[624,1.35,'sine',.22],
];
/** 八个栖息地各自保留钳响、钟声、囊鸣、翼哨等音色；一至三拍告知招式强度。 */
export function threatSignal(stage:number,tier:number):Note[]{
  const [frequency,glide,wave,duration]=TIMBRES[stage];
  return Array.from({length:tier+1},(_,i)=>({frequency:frequency*[1,1.25,1.5][i],glide,wave,duration,
    offset:i*(duration*.66+.055),gain:(wave==='square'||wave==='sawtooth'?.048:.10)*(1+i*.16)}));
}
