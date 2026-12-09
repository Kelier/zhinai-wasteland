/** 模型以骨架单位制作，此处统一换算关卡米制下的蛙身、接触和装备尺寸。 */
export const COURIER_SCALE = .52;
export const COURIER_STANCE = {
  height: 2.055 * COURIER_SCALE,
  tuckedHeight: 1.70 * COURIER_SCALE,
  center: 1.00 * COURIER_SCALE,
  mouth: 1.811 * COURIER_SCALE,
  muzzle: 1.478 * COURIER_SCALE,
  radius: .49 * COURIER_SCALE,
  sole: .047 * COURIER_SCALE,
  shadowLift: .008,
} as const;
