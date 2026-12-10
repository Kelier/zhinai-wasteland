import {expect,test} from '@jest/globals';
import { ISLAND_GATES } from '../expedition';
import { ZONES } from '../rules';
import { surfaceStage } from './surface';

test('七条地理边界双向衔接，南极调制台始终归属于第八站',()=>{
  for(const [i,seam] of ISLAND_GATES.slice(0,-1).entries()){
    expect(surfaceStage(seam+.01)).toBe(i);
    expect(surfaceStage(seam)).toBe(i+1);
    expect(surfaceStage(seam-.01)).toBe(i+1);
  }
  expect(surfaceStage(-420)).toBe(7);
  expect(surfaceStage(94)).toBe(0);
});

test('每个站点的出生地、守卫场和样本点都位于对应实战地区',()=>{
  for(const [i,zone] of ZONES.entries()){
    for(const point of [zone.checkpoint,zone.position,zone.sample])expect(surfaceStage(point[2])).toBe(i);
  }
});

import { fieldAt,fieldBeat,groundPoint,PROVINCES,provincePaths,REGION_DEPTH } from './regions';

test('八处奇观、八种环境规则和二十四个分区各有独立标识',()=>{
  expect(new Set(PROVINCES.map(p=>p.wonder)).size).toBe(8);
  expect(new Set(PROVINCES.map(p=>p.event)).size).toBe(8);
  expect(new Set(PROVINCES.flatMap(p=>p.quarters)).size).toBe(24);
  expect(new Set(PROVINCES.map(p=>JSON.stringify(p.routes))).size).toBe(8);
  for(const [i,p] of PROVINCES.entries()){
    const graph=new Map<string,Set<string>>();
    for(const route of p.routes)route.slice(1).forEach((to,j)=>{
      const from=route[j];
      if(!graph.has(from))graph.set(from,new Set());
      if(!graph.has(to))graph.set(to,new Set());
      graph.get(from)!.add(to);graph.get(to)!.add(from);
    });
    const seen=new Set(['entry']);
    for(const node of seen)for(const next of graph.get(node)??[])seen.add(next);
    expect(seen.size).toBe(Object.keys(p.nodes).length+1);
    expect(provincePaths(i).flat().every(point=>point.every(Number.isFinite))).toBe(true);
    if(i)expect(ZONES[i-1].position[2]-ZONES[i].position[2]).toBe(REGION_DEPTH);
  }
});

test('每关两处实物范围使用与预警同步的危险窗口',()=>{
  for(const [stage,p] of PROVINCES.entries()){
    p.flows.forEach((flow,index)=>{
      const [x,,z]=groundPoint(stage,flow);expect(fieldAt(stage,x,z)).toBe(index);
    });
    if(stage!==7){
      expect(fieldBeat(stage,0,p.warning*.5)).toBe('warning');
      expect(fieldBeat(stage,0,p.warning+p.duration*.5)).toBe('active');
      expect(fieldBeat(stage,0,p.period-.01)).toBe('quiet');
    }else expect(fieldBeat(stage,0,17.4)).toBe('active');
  }
});
