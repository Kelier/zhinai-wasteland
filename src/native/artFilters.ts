/** 色卡顺序对应黑位、暗部、中间偏亮部和纸白，在显示空间指定。 */
export const ART_FILTERS = {
  original: { mode: 0, name: '原画', detail: '沿用当前场景的光色', colors: ['#172733', '#526166', '#9c9582', '#edddbd'] },
  woodcut: { mode: 1, name: '盐纸木刻', detail: '炭黑、盐白与六阶网点', colors: ['#181d26', '#585c5c', '#c8bd9f', '#fff0cd'] },
  film: { mode: 2, name: '锈港胶片', detail: '青绿暗部与琥珀色灯光', colors: ['#10252c', '#43605d', '#c68e65', '#ffe3ae'] },
  phosphor: { mode: 3, name: '深井磷屏', detail: '绿磷余辉与隔行扫描纹', colors: ['#071a1a', '#22604e', '#8aba76', '#e8f4af'] },
  neon: { mode: 4, name: '夜航霓虹', detail: '紫黑阴影、青光与玫红灯芯', colors: ['#151428', '#553e78', '#4fb5c4', '#ffddf1'] },
} as const;

export type FilterPreset = keyof typeof ART_FILTERS;
export interface ArtFilter {
  preset: FilterPreset;
  strength: number;
}
export const DEFAULT_ART_FILTER: Readonly<ArtFilter> = { preset: 'original', strength: 100 };

/** 容忍旧版、手动修改和超出范围的存档，同时保留玩家选择的零强度。 */
export function restoreArtFilter(raw: unknown): ArtFilter {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ART_FILTER };
  const preset = 'preset' in raw && typeof raw.preset === 'string' && Object.hasOwn(ART_FILTERS, raw.preset)
    ? raw.preset as FilterPreset : DEFAULT_ART_FILTER.preset;
  const strength = 'strength' in raw && typeof raw.strength === 'number' && Number.isFinite(raw.strength)
    ? Math.round(Math.max(0, Math.min(100, raw.strength))) : DEFAULT_ART_FILTER.strength;
  return { preset, strength };
}

/** 将界面色样转换成 GPU 色带，第四个分量留给 vec4 数组的对齐。 */
export function filterRamp(preset: FilterPreset): Float32Array {
  return Float32Array.from(ART_FILTERS[preset].colors.flatMap(hex => {
    const rgb = Number.parseInt(hex.slice(1), 16);
    return [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 1];
  }));
}
