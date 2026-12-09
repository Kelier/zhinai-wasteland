export interface MusicTheme { root:number; tempo:number; motif:readonly number[]; }
export type MusicVoice=(midi:number,seconds:number,volume:number,wave:OscillatorType,delay:number,slide?:number)=>void;
export const SHORE_THEMES:readonly MusicTheme[]=[
  {root:50,tempo:77,motif:[0,7,3,5,10,5,2,7]},
  {root:53,tempo:86,motif:[0,3,7,10,5,8,2,5]},
  {root:48,tempo:101,motif:[0,1,5,7,3,10,1,7]},
  {root:46,tempo:94,motif:[0,7,5,1,8,10,3,5]},
  {root:43,tempo:110,motif:[0,1,6,8,3,10,1,6]},
  {root:40,tempo:109,motif:[0,6,1,7,3,6,10,1]},
  {root:45,tempo:117,motif:[0,0,7,3,0,5,10,7]},
  {root:54,tempo:71,motif:[0,7,12,10,2,9,5,7]},
];
const CHORDS=[0,5,3,7] as const;
const ACCENTS=[1,.58,.73,.46] as const;

/** 编排低音、缓进和声、切分主旋律和冲突时的鼓点。 */
export function scoreStep(theme:MusicTheme,tick:number,level:number,emit:MusicVoice):number{
  const measure=Math.floor(tick/8),slot=tick%8;
  const root=theme.root+CHORDS[measure%4]!;
  const stress=ACCENTS[slot%4]!;
  const pace=60/(theme.tempo*(1+level*.09));
  const motif=theme.motif;
  const pitch=motif[(slot+measure*2)%motif.length]!;
  if(slot===0){
    emit(root-12,pace*3.75,.097,'triangle',0);
    emit(root+3,pace*3.58,.036,'sawtooth',.011);
    emit(root+7,pace*3.65,.032,'triangle',.052);
    emit(root+12,pace*3.40,.024,'sine',.16);
  }
  if(slot===4&&level>0)emit(root-10,pace*1.43,.074,'triangle',0);
  if(slot%2===0||level>0&&(slot===3||slot===7)){
    emit(theme.root+pitch+12,pace*(slot%2?0.37:1.16),(.040+level*.012)*stress,'sine',0);
    if((measure%4===1||level===2)&&slot%4===0)emit(theme.root+pitch+19,pace*.56,.021,'triangle',.105);
  }
  if(level>0){
    if(slot===0||slot===4||level===2&&slot===7)emit(40,pace*.56,.165,'sine',0,.42);
    if(slot===2||slot===6)emit(57,pace*.26,.081,'triangle',0,.51);
    if(slot%2===1)emit(86,pace*.133,.037*stress,'square',0,.68);
  }
  return pace*.5;
}
