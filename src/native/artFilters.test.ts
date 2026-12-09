import { describe, expect, it } from '@jest/globals';
import { ART_FILTERS, DEFAULT_ART_FILTER, filterRamp, restoreArtFilter, type FilterPreset } from './artFilters';

describe('实景滤镜', () => {
  it('旧存档与无法识别的预设回到原画', () => {
    for (const value of [undefined, null, {}, 3, { preset: '__proto__', strength: NaN }]) {
      expect(restoreArtFilter(value)).toEqual(DEFAULT_ART_FILTER);
    }
  });
  it('跨会话保留零强度，对异常值限制范围', () => {
    expect(restoreArtFilter({ preset: 'woodcut', strength: 0 })).toEqual({ preset: 'woodcut', strength: 0 });
    expect(restoreArtFilter({ preset: 'neon', strength: 999 }).strength).toBe(100);
    expect(restoreArtFilter({ preset: 'film', strength: -3 }).strength).toBe(0);
  });
  it('每种色卡都给着色器提供四个从暗到亮的显示色', () => {
    for (const preset of Object.keys(ART_FILTERS) as FilterPreset[]) {
      const ramp = filterRamp(preset);
      expect(ramp).toHaveLength(16);
      let previous = -1;
      for (let at = 0; at < ramp.length; at += 4) {
        const light = ramp[at] * .2126 + ramp[at + 1] * .7152 + ramp[at + 2] * .0722;
        expect(light).toBeGreaterThan(previous);
        expect(ramp[at + 3]).toBe(1);
        previous = light;
      }
    }
  });
});
