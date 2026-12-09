export type PlayView='standard'|'shore'|'survey';

export const PLAY_VIEWS={
  standard:{label:'原版正交',azimuth:45,elevation:15,span:18.3,footOffset:0},
  shore:{label:'岸线横览',azimuth:110,elevation:15,span:17.45,footOffset:.087},
  survey:{label:'战场俯览',azimuth:110,elevation:34,span:16.04,footOffset:.027},
} as const;

/** 循环比较同一战场的三个构图，最后一档回到原有机位。 */
export function nextPlayView(view:PlayView):PlayView{
  if(view==='standard')return 'shore';
  return view==='shore'?'survey':'standard';
}
