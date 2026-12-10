export const TIERS = ['印记', '刻印', '神授', '合签', '神临'] as const;
export const NUMERALS = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'] as const;
export interface Patron {
  name: string;
  domain: string;
  ink: string;
  light: string;
  shadow: string;
  relic: string;
  ultimate: string;
  verdict: string;
}
export const PATRONS: readonly Patron[] = [
  {
    name: '折镜灵缇',
    domain: '弹道 · 折光',
    ink: '#7dd8c6',
    light: '#eff8c9',
    shadow: '#31566b',
    relic: '碎棱镜',
    ultimate: '千镜闭合',
    verdict: '重放最近留下的光路，交线上的敌人受到裁决。',
  },
  {
    name: '逐日惠比特',
    domain: '疾行 · 残影',
    ink: '#efb65b',
    light: '#fff0a4',
    shadow: '#824b44',
    relic: '蚀日轮',
    ultimate: '日蚀追猎',
    verdict: '日轮熄灭，沿最近一次次突进的路径追回猎物。',
  },
  {
    name: '守井獒',
    domain: '守护 · 反震',
    ink: '#a9cb82',
    light: '#eff1ad',
    shadow: '#465e54',
    relic: '铜井钟',
    ultimate: '井底鸣钟',
    verdict: '由近及远敲响三圈井钟，外圈敌人稍后受击。',
  },
  {
    name: '牵星猎犬',
    domain: '钩索 · 牵引',
    ink: '#bba6ed',
    light: '#f3ddff',
    shadow: '#554770',
    relic: '三爪锚',
    ultimate: '群星坠井',
    verdict: '最近三个锚点合成星网，三角网内的敌人受到裁决。',
  },
  {
    name: '炉心杜宾',
    domain: '兵装 · 炉印',
    ink: '#f18a61',
    light: '#ffe1a1',
    shadow: '#833e46',
    relic: '落锻模',
    ultimate: '终炉落印',
    verdict: '向所有尚未褪去的炉印落锤，红印附近一并受冲击。',
  },
  {
    name: '渡潮水犬',
    domain: '地脉 · 相变',
    ink: '#80c8ee',
    light: '#ddf9f1',
    shadow: '#365776',
    relic: '潮汐瓶',
    ultimate: '五相归潮',
    verdict: '灌入第一个潮池，水波沿彼此相接的潮池传播。',
  },
];
export type Pattern =
  | 'mirror'
  | 'pierce'
  | 'fan'
  | 'focus'
  | 'graze'
  | 'ghost'
  | 'lunge'
  | 'return'
  | 'ward'
  | 'store'
  | 'quake'
  | 'siphon'
  | 'pull'
  | 'exchange'
  | 'wire'
  | 'anchor'
  | 'maul'
  | 'relay'
  | 'salvo'
  | 'heat'
  | 'seed'
  | 'conduct'
  | 'frost'
  | 'delta';
export interface Branch {
  pattern: Pattern;
  name: string;
  steps: readonly [string, string, string];
  rules: readonly [string, string, string];
}
type Row = readonly [Pattern, string, string, string, string, string, string, string];
const ROWS: readonly Row[] = [
  [
    'mirror',
    '折射',
    '镜背',
    '双折',
    '立镜',
    '折射束可在围墙折返一次。',
    '折返两次，折点留下亮芯。',
    '终点竖起临时镜；普攻触镜会再折向近敌。',
  ],
  [
    'pierce',
    '贯穿',
    '透页',
    '穿孔',
    '叠底片',
    '束线贯穿一路上的单位。',
    '追加一条平行细束。',
    '第三条并行束补齐盲区。',
  ],
  [
    'fan',
    '分弹',
    '开扇',
    '五棱',
    '万花筒',
    '向身前放三道镜束。',
    '分成五道，扇面扩宽。',
    '七束在外沿开成扇冠。',
  ],
  [
    'focus',
    '聚焦',
    '针孔',
    '重描',
    '灼点',
    '三片镜叶收拢 0.28 秒，放出沿准线加速贯穿的光炮。',
    '在准星处引起一次小型爆裂。',
    '爆裂后再延迟引爆地面印记。',
  ],
  [
    'graze',
    '擦身',
    '借步',
    '离日',
    '追晷',
    '穿过敌群划出一道短日痕。',
    '突进时获得护盾。',
    '擦过敌人后，残影回扫原路。',
  ],
  [
    'ghost',
    '残影',
    '拓影',
    '双曝',
    '逐帧',
    '突进后残影沿原路追击。',
    '追加第二道延迟残影。',
    '第三道残影补上最终一击。',
  ],
  [
    'lunge',
    '疾冲',
    '奔犬',
    '越垣',
    '日矛',
    '直冲一段，沿途造成伤害。',
    '突进距离延长。',
    '落点向前追加一束长矛。',
  ],
  [
    'return',
    '回身',
    '返照',
    '返锋',
    '落日回环',
    '突进后向身后发出短反击。',
    '回击距离加长。',
    '两道侧刃跟着回击展开。',
  ],
  [
    'ward',
    '护盾',
    '铜衣',
    '叠甲',
    '反照壁',
    '铸造护盾，同时震退身边敌人。',
    '护盾容量提高。',
    '护盾替你受击时反震附近敌人。',
  ],
  [
    'store',
    '承压',
    '蓄钟',
    '重砣',
    '逆鸣',
    '敲钟时将已损生命的一部分折算为伤害。',
    '敲钟后获得护盾。',
    '晚半拍再敲一次蓄压钟。',
  ],
  [
    'quake',
    '反震',
    '井纹',
    '复鸣',
    '三迭井',
    '脚下发出一圈冲击。',
    '第二圈打到更远处。',
    '第三圈覆盖井台边缘。',
  ],
  ['siphon', '汲取', '饮露', '回泉', '满井', '敲中敌人时恢复生命。', '扩大吸收半径。', '命中同时补充护盾。'],
  [
    'pull',
    '牵引',
    '抛钩',
    '收缆',
    '并网',
    '将瞄准处最近的敌人拉向自己。',
    '同时牵引两名。',
    '三根钩索同时回收。',
  ],
  [
    'exchange',
    '换位',
    '定标',
    '换星',
    '错轨',
    '跃向准星，把落点附近敌人往原位置拉。',
    '交换路径也会造成伤害。',
    '起点与落点各发生一次短爆。',
  ],
  [
    'wire',
    '架索',
    '单索',
    '并索',
    '锁星',
    '从脚下到准星张开一道伤害索。',
    '两侧追加平行边索。',
    '收索时三线再次生效。',
  ],
  [
    'anchor',
    '落锚',
    '锚点',
    '双坠',
    '三星砧',
    '在准星处落下一枚重锚。',
    '左右两枚小锚紧随。',
    '最后以大锚覆盖三处落点。',
  ],
  [
    'maul',
    '重击',
    '锻点',
    '炉沿',
    '地火砧',
    '正前方锤印造成重击。',
    '边缘多出两枚小锤印。',
    '主印再落一锤，击退范围扩大。',
  ],
  [
    'relay',
    '枪刃',
    '刀信',
    '弹契',
    '缄火',
    '短斩后立即向前打一枪。',
    '弹着处引发爆裂。',
    '接下来的三次普攻附带炉火。',
  ],
  ['salvo', '异膛', '对膛', '三联', '轮铳', '两束炮线并排打击。', '中央再补一束炮线。', '三束尾端依次炸开。'],
  [
    'heat',
    '过热',
    '浮炭',
    '烧结',
    '熔芯',
    '烙下炉印，随后炸开。',
    '余烬造成第二次伤害。',
    '第三拍扩大为熔炉。',
  ],
  [
    'seed',
    '注相',
    '点水',
    '双池',
    '泉眼',
    '在准星处留下可连通的潮池。',
    '远侧追加第二个潮池。',
    '井泉回涌，所有已连通的池再次生效。',
  ],
  [
    'conduct',
    '传导',
    '跳弧',
    '串珠',
    '雷汐',
    '潮电从准星向最近的敌人跳跃。',
    '可跳至三名敌人。',
    '最多连五名，末端生成潮池。',
  ],
  [
    'frost',
    '相变',
    '盐霜',
    '冻港',
    '碎冰',
    '小片盐霜令敌人减速。',
    '扩大霜区，延长减速。',
    '霜区延迟碎裂，追加范围伤害。',
  ],
  [
    'delta',
    '扩域',
    '分汊',
    '漫滩',
    '三角洲',
    '两股水脉在前方分流，各留潮池。',
    '在分汊中央开出第三池。',
    '三池次第涌潮，留下第二次伤害。',
  ],
];
export const BRANCHES: readonly Branch[] = ROWS.map(([pattern, name, a, b, c, x, y, z]) => ({
  pattern,
  name,
  steps: [a, b, c],
  rules: [x, y, z],
}));
export interface Pact {
  name: string;
  gods: readonly [number, number];
  rule: string;
}
export const PACTS: readonly Pact[] = [
  { name: '碎镜返潮', gods: [0, 1], rule: '施术时残影向前再打出一束镜光。' },
  { name: '万线风暴', gods: [0, 5], rule: '施术后电弧再接两名近敌。' },
  { name: '不落的灯', gods: [1, 2], rule: '施术同时获得护盾并留下日痕。' },
  { name: '坠星断层', gods: [2, 3], rule: '施术后在准星处追加一次重锚震波。' },
  { name: '捕鲸信号', gods: [3, 4], rule: '施术时用一根赤索将近敌拉向准星。' },
  { name: '沸海', gods: [4, 5], rule: '施术后将准星附近化成延迟爆发的蒸汽池。' },
  { name: '彗尾', gods: [1, 4], rule: '施术时沿瞄准方向补一道灼热长轨。' },
  { name: '双印覆潮', gods: [3, 5], rule: '施术时冻结准星附近敌人并留下潮池。' },
  { name: '照井', gods: [0, 2], rule: '从玩家身边送出四束十字镜光。' },
  { name: '泉灯', gods: [2, 5], rule: '施术时恢复少量生命并在脚下留池。' },
];
export const CARD_COUNT = BRANCHES.length * 3 + PACTS.length + PATRONS.length;

/** 返回主神可签的跨系契约，两个参与者均可作为主神。 */
export function availablePacts(god: number): number[] {
  return PACTS.flatMap((p, i) => (p.gods.includes(god) ? [i] : []));
}
/** 按神、线路与品阶取出印名及真正对应的动作描述。 */
export function entry(god: number, branch: number, tier: number, pact: number) {
  const line = BRANCHES[god * 4 + branch],
    patron = PATRONS[god];
  return tier === 5
    ? { name: patron.ultimate, text: patron.verdict }
    : tier === 4
      ? { name: PACTS[pact].name, text: PACTS[pact].rule }
      : { name: line.steps[tier - 1], text: line.rules[tier - 1] };
}
