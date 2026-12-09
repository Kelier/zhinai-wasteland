import {expect,test} from '@jest/globals';
import {ARSENAL} from '../loadout/arsenal';
import {Vector3} from '../native';
import {Counterplay,crossfire,drawPrimer,handContact,HAND_FORMS,handStrike} from './counterplay';
import {PHASES,type Phase} from './ordnance';

test('空闪只接武器闪击，擦过真实攻击只能给一份有期限的回响',()=>{
  const stance=new Counterplay();stance.dash(5);expect(stance.consume(5.4,true)).toEqual({dash:true,perfect:false});
  stance.dash(7);expect(stance.graze(7.22)).toBe(true);expect(stance.graze(7.23)).toBe(false);
  expect(stance.consume(9,false).perfect).toBe(true);expect(stance.consume(9,true).perfect).toBe(false);
  stance.dash(11);expect(stance.graze(11.31)).toBe(false);expect(stance.consume(12,true).dash).toBe(false);
  stance.dash(15);stance.graze(15.1);expect(stance.consume(18,true).perfect).toBe(false);
  stance.dash(20);stance.graze(20.1);stance.clear();expect(stance.consume(0,true)).toEqual({dash:false,perfect:false});
});
test('十种两相配方顺序无关，成功即耗尽印记，四秒后只能重新落印',()=>{
  const names=new Set<string>();
  for(const first of Object.keys(PHASES) as Phase[])for(const second of Object.keys(PHASES) as Phase[]){
    const result=crossfire({phase:first,until:10},second,9);
    if(first===second){expect(result.primer?.phase).toBe(first);continue;}
    expect(result.recipe?.name).toEqual(crossfire({phase:second,until:10},first,9).recipe?.name);
    expect(result.primer).toBeUndefined();names.add(result.recipe!.name);
  }
  expect(names.size).toBe(10);expect(crossfire({phase:'water',until:8},'fire',9).recipe).toBeUndefined();
});
test('五种元素印记和十二把衔口武器均产生可辨认的动作',()=>{
  const moves=new Set<string>(),styles=new Set<string>();
  for(const w of ARSENAL)if(w.slot==='melee'){
    const strike=handStrike(w,0,{dash:true,perfect:true});moves.add(strike.name);styles.add(HAND_FORMS[w.id].style);
    expect(strike.force).toBeGreaterThan(handStrike(w,0,{dash:false,perfect:false}).force);
  }
  const traces=new Set<string>();for(const phase of Object.keys(PHASES) as Phase[]){
    const vertices:number[][]=[];drawPrimer(phase,new Vector3(),(a,b)=>vertices.push([...a.toArray(),...b.toArray()]));traces.add(JSON.stringify(vertices));
  }
  expect(moves.size).toBe(12);expect(styles.size).toBe(5);expect(traces.size).toBe(5);
});
test('宽弧能扫中侧方、窄刺不能，锤轮按前置圆盘判定',()=>{
  const side=new Vector3(1.35,0,1.4),ahead=new Vector3(0,0,1);
  expect(handContact('crescent',side,ahead,2.6,1.4,.1)).toBe(true);
  expect(handContact('thrust',side,ahead,2.6,1.4,.1)).toBe(false);
  expect(handContact('impact',new Vector3(.7,0,1.3),ahead,2.6,1,.1)).toBe(true);
  expect(handContact('impact',new Vector3(1.9,0,0),ahead,2.6,1,.1)).toBe(false);
});
