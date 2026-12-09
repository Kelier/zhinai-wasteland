import { expect,test } from '@jest/globals';
import { PHASES,type Phase } from './ordnance';
import { FIELD_RECIPES,fieldDamage,infuse,type Charge } from './reactions';
import { ElementField } from './field';
import { Physics } from '../physics';
import { Scene,Vector3 } from '../native';

/** 新地脉还没有第二相或冷却时间。 */
function fresh():Charge{return {second:null,until:0,coolUntil:0};}

test('所有元素排列都能还原同一配方，每种两相和三相配方均有名称',()=>{
  const phases=Object.keys(PHASES) as Phase[],pairs=new Set(),majors=new Set();
  for(const a of phases)for(const b of phases)for(const c of phases){
    if(new Set([a,b,c]).size!==3)continue;
    const state=fresh(),pair=infuse(a,state,b,2)!,major=infuse(a,state,c,3)!;
    expect(pair.major).toBe(false);expect(major.major).toBe(true);expect(major.radius).toBeGreaterThan(pair.radius);
    expect(infuse(a,fresh(),b,0)?.name).toBe(infuse(b,fresh(),a,0)?.name);
    expect(major.phases).toEqual(expect.arrayContaining([a,b,c]));pairs.add(pair.name);majors.add(major.name);
  }
  expect(pairs.size).toBe(10);expect(majors.size).toBe(10);expect(FIELD_RECIPES.length).toBe(20);
});
test('同相和重复弹丸不会刷新时窗，过期从两相重新累计，三相后必须等待回流',()=>{
  const state=fresh();expect(infuse('wood',state,'wood',10)).toBeNull();
  expect(infuse('wood',state,'fire',10)?.name).toBe('引藤燎原');
  expect(infuse('wood',state,'fire',14.99)).toBeNull();expect(state.until).toBe(15);
  expect(infuse('wood',state,'water',15)?.major).toBe(false);expect(infuse('wood',state,'fire',16)?.name).toBe('沸海花火');
  expect(infuse('wood',state,'earth',25.999)).toBeNull();expect(infuse('wood',state,'earth',26)?.major).toBe(false);
});
test('地脉不会隔墙受充或伤敌，火浪的余烬只补足一次原定伤害',()=>{
  const physics=new Physics(),field=new ElementField(new Scene(),physics,[['wood',0,0]]);
  physics.add([1.2,1,0],[.3,2,3]);field.touch(new Vector3(2,.8,0),'fire',0);expect(field.metrics.pairs).toBe(0);
  field.touch(new Vector3(0,.7,0),'fire',0);let near=0,covered=0,heard=0;
  const victims=()=>[{position:new Vector3(0,.865,.5),hit:(n:number)=>{near+=n;}},{position:new Vector3(2,.865,0),hit:(n:number)=>{covered+=n;}}];
  for(let i=0;i<100;i++)field.update(1/60,i/60,new Vector3(),victims,()=>{heard++;});
  const recipe=FIELD_RECIPES.find(r=>r.name==='引藤燎原')!;
  expect(near).toBe(fieldDamage(recipe,.5));expect(covered).toBe(0);expect(heard).toBe(1);
  expect(fieldDamage(recipe,recipe.radius)).toBe(0);field.dispose();
});
