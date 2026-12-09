import { expect,test } from '@jest/globals';
import { checkpointStop,ISLAND_STOPS } from './camera';

const CHECKPOINTS:Array<[number|undefined,string]>=[
  [undefined,'沙滩'],[0,'沙滩'],[1,'废弃邮轮'],[2,'毒气沼泽'],[3,'悬崖瀑布'],[4,'教学楼'],[5,'岩浆地心研究所'],[6,'火车走廊'],[7,'南极 Worldlab'],
];

/** 读档后的预览地标和实际重生路段必须一致。 */
test.each(CHECKPOINTS)('从阶段 %s 返回 %s',(stage,name)=>{
  expect(ISLAND_STOPS[checkpointStop(stage)].name).toBe(name);
});
