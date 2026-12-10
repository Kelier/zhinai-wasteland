export type GuardianKind='ram'|'array'|'foundry'|'dredge'|'boss';
export type EnemyKind='can'|'drone'|'heavy'|GuardianKind;

export const GUARDIANS={
  ram:{name:'末班潜钟',hue:0xffb45c,height:2.64,width:1.3,depth:1.24,weakY:1.28,weakZ:.98},
  array:{name:'七孔泥肺',hue:0x7ff4e7,height:2.95,width:1.46,depth:1.30,weakY:1.87,weakZ:.88},
  foundry:{name:'地幔烧成窑',hue:0xfa8060,height:3.64,width:1.68,depth:1.36,weakY:2.32,weakZ:1.07},
  dredge:{name:'零点编组长',hue:0xe8d578,height:4.04,width:1.66,depth:1.31,weakY:2.10,weakZ:1.04},
  boss:{name:'第零号留样',hue:0xff9660,height:6.35,width:2.28,depth:2.17,weakY:3.67,weakZ:2.52},
} as const;

/** 判定参与区域首领机制的机械。 */
export function isGuardian(kind:EnemyKind):kind is GuardianKind{
  return Object.hasOwn(GUARDIANS,kind);
}
export type Mode = 'blessing' | 'menu' | 'play' | 'paused' | 'workshop' | 'dead' | 'transit' | 'complete';
export type WeaponIndex = 0 | 1;
export type Point = readonly [x: number, y: number, z: number];
export type UpgradeId = 'rate' | 'arc' | 'guard' | 'damage' | 'heal' | 'reload' | 'dash' | 'shield';
export type Grade = 'assist' | 'normal' | 'pressure';

export const PLAYER_START: Point = [0, 0, 83];
export const SHELL_LIMIT = 30;
export const WEAPONS = [
  { name: '气泡突击枪', label: 'RAPID FIZZ', capacity: 24, rate: 8, damage: 12, pellets: 1, range: 84, spread: 0.012, reload: .92, tint: 0xffc369, summary: '备弹无限，打空自动装填，适合移动射击。' },
  { name: '苏打霰弹炮', label: 'SODA BURST', capacity: 6, rate: 1.2, damage: 12, pellets: 6, range: 24, spread: 0.12, reload: 1.55, tint: 0x8fffe1, summary: '近距离打出六束能量，削弱重甲，击毁敌人回收炮弹。' },
] as const;

export const ZONES = [
  {name:'沙滩',tag:'SALT STRAND',material:'潮盐晶',specimen:'salt',color:'#e3ae71',position:[0,0,76],checkpoint:[0,0,83],sample:[1.6,0,74],clan:'失潮甲群',encounter:'浮标在沙上划出两道犁痕。剪蟹抬钳锁线时横移，再取回蒸盐泵的晶簇。',waves:[["can","drone"],["heavy","ram"]]},
  {name:'废弃邮轮',tag:'LAST LINER',material:'封舱蔗糖',specimen:'sugar',color:'#db9370',position:[0,0,54],checkpoint:[0,0,61],sample:[1.6,0,52],clan:'失压船班',encounter:'封舱糖藏在倾斜甲板下。注意潜钟的航标灯与深水缆钩。',waves:[["drone","can","heavy"],["ram"]]},
  {name:'毒气沼泽',tag:'FUME MARSH',material:'紫沼酸莓',specimen:'berry',color:'#accc65',position:[0,0,32],checkpoint:[0,0,39],sample:[1.6,0,30],clan:'泥肺浮岛',encounter:'酸莓长在会呼吸的泥岛边。气囊张开后，先看脚下的落点。',waves:[["can","heavy","drone"],["array"]]},
  {name:'悬崖瀑布',tag:'SPILLWAY',material:'岩隙泉水',specimen:'spring',color:'#7bd9db',position:[0,0,10],checkpoint:[0,0,17],sample:[1.6,0,8],clan:'风切翼群',encounter:'风仪逆着瀑布转动。让开俯冲线，趁铜翼回展时接近取水口。',waves:[["drone","heavy","can"],["array","drone"]]},
  {name:'教学楼',tag:'NIGHT SCHOOL',material:'可乐果标本',specimen:'kola',color:'#e4c28a',position:[0,0,-12],checkpoint:[0,0,-5],sample:[1.6,0,-14],clan:'夜校缺席册',encounter:'植物教室仍在点名。绕开交错的粉笔线，从标本柜取走可乐果。',waves:[["can","heavy","drone"],["ram","can"]]},
  {name:'岩浆地心研究所',tag:'MANTLE LAB',material:'地热焦糖晶',specimen:'cinder',color:'#ff8d57',position:[0,0,-34],checkpoint:[0,0,-27],sample:[1.6,0,-36],clan:'窑脊地层',encounter:'钻蠕游过结晶釜下方。红热的地缝会从近到远接连喷发。',waves:[["heavy","drone","can"],["foundry","can"]]},
  {name:'火车走廊',tag:'BLACKLINE',material:'矿泉气芯',specimen:'gas',color:'#eac365',position:[0,0,-56],checkpoint:[0,0,-49],sample:[1.6,0,-58],clan:'无终点编组',encounter:'检修线发出末班信号。横跨亮轨，在空轨上接近矿泉气芯。',waves:[["can","drone","heavy"],["dredge","drone"]]},
  {name:'南极 Worldlab',tag:'WORLDLAB',material:'极冰母液',specimen:'ice',color:'#92e6ec',position:[0,0,-78],checkpoint:[0,0,-71],sample:[1.6,0,-80],clan:'零度抄本',encounter:'冻柜中有一份从未登记的活样本。辨认冷阱落点，取回极冰母液。',waves:[["can","drone","heavy"],["boss"]]},
] as const satisfies readonly {name:string;tag:string;material:string;specimen:string;color:string;position:Point;checkpoint:Point;sample:Point;clan:string;encounter:string;waves:readonly (readonly EnemyKind[])[]}[];

export const REACTOR_STAGE=ZONES.length-1;
export const WRECK_STAGE=1;
export const SPAWNS:readonly (readonly Point[])[]=ZONES.map(({position:[,,z]})=>
  [[-4,0,z-1],[4,0,z-2],[0,0,z-5],[-2,0,z+3],[3,0,z+2],[0,0,z-3]]);

export const UPGRADES = [
  { id:'rate', name:'超压弹仓', glyph:'»', kind:'火力', metric:'射速 +40%', desc:'两把武器的射击间隔缩短，枪口呈琥珀色。' },
  { id:'arc', name:'连锁反应', glyph:'ϟ', kind:'元素', metric:'电弧 28 伤害', desc:'每次射击命中时，电弧跳向 6 米内一名无遮挡的敌人。' },
  { id:'guard', name:'气泡护盾', glyph:'◇', kind:'生存', metric:'闪避 +20 护盾', desc:'闪避时立即恢复护盾，并亮起护盾光环。' },
  { id:'damage', name:'双倍发酵', glyph:'✦', kind:'火力', metric:'武器伤害 +30%', desc:'子弹和近战同时增强，命中时迸出金色火花。' },
  { id:'heal', name:'草莓补给', glyph:'+', kind:'生存', metric:'生命上限 +25', desc:'安装即回复 60 点生命。' },
  { id:'reload', name:'快取弹匣', glyph:'⊙', kind:'火力', metric:'换弹时间 −35%', desc:'两把武器均受益，换弹进度会显示在准星下。' },
  { id:'dash', name:'闪电汽水', glyph:'↑', kind:'机动', metric:'闪避间隔 −33%', desc:'移速提高 15%，闪避留下青色残影。' },
  { id:'shield', name:'蓝莓装甲', glyph:'▤', kind:'生存', metric:'护盾上限 +35', desc:'安装即补满护盾。' },
] as const;

/** 取回与战斗参数绑定的芯片说明。 */
export function getUpgrade(id:UpgradeId): typeof UPGRADES[number] {
  return UPGRADES.find(upgrade=>upgrade.id===id)!;
}

/** 击毁机体时回收可携带的霰弹备弹，重装机体供给更多。 */
export function recoverShells(reserve:number, kind:EnemyKind):number {
  const recovered=kind==='heavy'||isGuardian(kind)?kind==='boss'?0:4:2;
  return Math.min(recovered,Math.max(0,SHELL_LIMIT-reserve));
}

/** 主武器始终可装填，副武器只能使用实际库存。 */
export function reloadRounds(weapon:WeaponIndex,ammo:number,reserve:number):number {
  const missing=Math.max(0,WEAPONS[weapon].capacity-ammo);
  return weapon===0?missing:Math.min(missing,Math.max(0,reserve));
}

export const ENEMY_HEALTH: Record<EnemyKind,number> = { can:176, drone:168, heavy:310, ram:510, array:610, foundry:690, dredge:740, boss:1200 };
export const DIFFICULTY = { assist:0.52, normal:1, pressure:1.42 } as const;
export const DASH_COOLDOWN = 1.2;
export const WALK_SPEED = 6.45;
export const RUN_SPEED = 8;
export const DASH_SPEED = 16;
export const JUMP_SPEED = Math.sqrt(2 * 22 * 1.8);

/** 按反应堆生命区间返回当前阶段。 */
export function bossPhase(hp: number, maximum: number): 1 | 2 | 3 {
  const fraction = hp / maximum;
  return fraction > .7 ? 1 : fraction > .35 ? 2 : 3;
}

/** 从未安装的芯片里无放回抽取三种强化。 */
export function rollUpgrades(installed: readonly UpgradeId[], random: () => number = Math.random, excluded: readonly UpgradeId[] = []): UpgradeId[] {
  const unowned = UPGRADES.filter(upgrade => !installed.includes(upgrade.id)).map(upgrade => upgrade.id);
  const pool = unowned.filter(id => !excluded.includes(id));
  for (const id of unowned) {
    if (pool.length >= 3) break;
    if (!pool.includes(id)) pool.push(id);
  }
  const offer: UpgradeId[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) offer.push(pool.splice(Math.floor(random() * pool.length), 1)[0]!);
  return offer;
}

/** 将局内秒数转换成计时器格式。 */
export function timeLabel(seconds: number): string {
  return `${Math.floor(seconds / 60).toString().padStart(2,'0')}:${Math.floor(seconds % 60).toString().padStart(2,'0')}`;
}
