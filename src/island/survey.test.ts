import {expect,test} from '@jest/globals';
import {restoreSurvey,roomCells,roomDoors,roomVisibility,vaultParent,ROOMS,type RoomId} from './survey';

test('种子在八站产生可达的两条路线，双印才暴露实体暗门',()=>{
 const anchors=new Set<RoomId>();
 for(let seed=0;seed<64;seed++)for(let stage=0;stage<8;stage++){
  const cells=roomCells(seed,stage),site=restoreSurvey(undefined,stage,false,stage).stations[stage]!;
  anchors.add(vaultParent(cells));
  expect(new Set(Object.values(cells).map(c=>c.join(','))).size).toBe(8);
  expect(roomDoors('entry',site,cells).map(d=>d.to)).toEqual(expect.arrayContaining(['relay','watch']));
  for(const side of ['watch','relay'] as const){
   const only={...site,[side]:true};
   expect(roomDoors(side,only,cells).find(d=>d.to==='split')?.open).toBe(true);
   expect(roomVisibility('vault',only,cells)).toBe('fog');
   expect(roomDoors('split',only,cells).find(d=>d.to==='field')?.open).toBe(true);
   expect(roomDoors('field',only,cells).find(d=>d.to==='arena')?.open).toBe(false);
  }
  const both={...site,relay:true,watch:true,frontClear:true,visited:[...ROOMS.filter(id=>id!=='vault')]};
  expect(roomVisibility('vault',both,cells)).toBe('edge');
  const reached=new Set<RoomId>(['entry']),pending:RoomId[]=['entry'];
  while(pending.length){
   for(const door of roomDoors(pending.pop()!,both,cells)){
    if(door.open&&!reached.has(door.to)){reached.add(door.to);pending.push(door.to);}
   }
  }
  expect(reached.size).toBe(8);
  for(const room of ROOMS)for(const d of roomDoors(room,both,cells)){
    expect(Math.abs(d.dx)+Math.abs(d.dz)).toBe(1);
    expect(roomDoors(d.to,both,cells).some(back=>back.to===room&&back.dx===-d.dx&&back.dz===-d.dz)).toBe(true);
  }
 }
 expect(anchors.size).toBe(3);
});

test('首站、第五份样本的旧档和读档后室内位置保持各自的雾界',()=>{
 const blank=restoreSurvey(undefined,0,false,0);
 const cells=roomCells(7,0);
 expect(ROOMS.filter(id=>roomVisibility(id,blank.stations[0]!,cells)!=='fog')).toEqual(['entry','relay','watch']);
 expect(blank.stations[1]!.visited).toEqual([]);
 const old=restoreSurvey(undefined,5,true,5);
 expect(old.stations[4]!.visited).toContain('arena');expect(old.stations[5]!.relay).toBe(true);
 expect(old.stations[5]!.looted).toBe(false);expect(old.stations[6]!.visited).toEqual([]);
 old.inside='watch';expect(restoreSurvey(old,5,true,5).inside).toBeNull();
 old.inside='relay';expect(restoreSurvey(old,5,true,5)).toEqual(old);
});
