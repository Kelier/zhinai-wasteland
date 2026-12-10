import {
  Scene,
  Color,
  FogExp2,
  DirectionalLight,
  HemisphereLight,
  AmbientLight,
  IsometricCamera,
  Vector3,
  PointLight,
  Mesh,
} from '../native';
import { DistrictBuilder } from '../island/builder';
import { Physics } from '../physics';
import { createRenderer } from '../render';
import { actorShadow } from '../actors';
import { animateCourier, createCourier, sizeCourier, toolTip } from '../courier';
import { createThreat, type EnemyRig } from '../threats/models';
import { assembleColossus } from '../decks/colossus';
import { MACHINE_PARTS, machineInks } from '../decks/machinery';
import { THEMES } from '../decks/layout';
import { weaponSpec } from '../loadout/arsenal';
import { strikePose, STRIKE_CHAIN } from '../combatMotion';
import { DeckScore } from '../decks/score';
import { PATRONS } from './pool';
import { bladeAngle, BLADE_LIFE } from './attackGeometry';
import { circuitPose } from '../combat/circuitMotion';
import { skillSpec } from '../loadout/skills';

// 与签谱中同一主神的四路逐项对应，镜束抵肩、日痕沉髋、星索收腕。
const CAST_SCORES = [
  ['hit-conduit', 'critical-pressure', 'hit-stride', 'critical-overdrive'],
  ['dash-stride', 'dash-conduit', 'dash-overdrive', 'dash-reset'],
  ['hurt-shield', 'hurt-pressure', 'melee-pressure', 'secure-repair'],
  ['hit-draw', 'dash-draw', 'critical-draw', 'secure-draw'],
  ['melee-overdrive', 'melee-draw', 'hit-overdrive', 'kill-pressure'],
  ['secure-frost', 'secure-conduit', 'critical-frost', 'melee-frost'],
].map((row) => row.map((id) => skillSpec(id)!));
const VERDICT_SCORES = [
  'critical-overdrive',
  'dash-reset',
  'secure-pressure',
  'kill-draw',
  'melee-overdrive',
  'secure-frost',
].map((id) => skillSpec(id)!);
import { Trial, type Point } from './simulation';

import {WARDEN_FLOORS as FORGES} from './guardian';
/** 建造独立的神谕邮局试印月台，共用正式游戏的原生材质、奶蛙骨架和敌人模型。 */
export class Stage {
  readonly camera = new IsometricCamera();
  private readonly pixel;
  private readonly scene = new Scene();
  private readonly frog = createCourier();
  private readonly shadow = actorShadow(0.68, 0.48);
  private readonly units = new Map<number, { rig: EnemyRig; shadow: Mesh }>();
  private readonly lamp = new PointLight(0x9cdece, 0, 8);
  readonly score = new DeckScore();
  private canSound = false;
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly game: Trial,
  ) {
    this.pixel = createRenderer(canvas);
    Object.assign(this.pixel.atmosphere, {
      ao: true,
      bloom: true,
      volume: true,
      tilt: false,
      reflections: true,
      wet: 0.47,
      pixelInk: true,
      exposure: 1.32,
      grain: true,
    });
    this.scene.background = new Color(0x141e2a);
    this.scene.fog = new FogExp2(0x2b414b, 0.009);
    this.scene.add(new HemisphereLight(0xffd5aa, 0x637988, 0.88), new AmbientLight(0x82929b, 0.27));
    const sun = new DirectionalLight(0xffdeb2, 1.22);
    sun.position.set(-0.72, 1, 0.54);
    this.scene.add(sun);
    const b = new DistrictBuilder(this.scene, new Physics()),
      index = FORGES[game.god],
      inks = machineInks(index),
      glow = parseInt(PATRONS[game.god].ink.slice(1), 16);
    // 堤岸边的铆接饰面、分拣格、盐蚀水线和货台投影共同给人物提供尺度参照。
    b.block(0x29383c, [0, -1.16, 0], [80, 0.28, 64], 20);
    b.block(0x3d5354, [0, -0.54, 0], [18.2, 1.02, 13.9], 17);
    for (let x = 0; x < 6; x++)
      for (let z = 0; z < 5; z++) {
        const px = -7.5 + x * 3,
          pz = -5.43 + z * 2.71;
        b.block(
          [0x76807a, 0x697772, 0x79817b][(x + z * 2) % 3],
          [px, -0.056, pz],
          [2.96, 0.13, 2.67],
          (x + z) % 6 === 0 ? 16 : 10,
        );
        for (const end of [-1, 1])
          b.block(0x566460, [px + end * 1.34, 0.021, pz + 1.17], [0.09, 0.025, 0.12], 14);
      }
    for (const s of [-1, 1]) {
      b.block(0x625948, [s * 8.62, 0.06, 0], [0.25, 0.1, 13.55], 18);
      b.block(0x7e7059, [0, 0.04, s * 6.52], [17.4, 0.07, 0.2], 18);
      for (let i = 0; i < 21; i++) {
        b.block(0xae9964, [-8.03 + i * 0.8, 0.09, s * 6.46], [0.38, 0.06, 0.35], 14, [0, -0.42, 0]);
      }
      for (let i = 0; i < 6; i++) {
        const pz = -5.9 + i * 2.35;
        b.block(0x374f53, [s * 8.93, 0.46, pz], [0.18, 0.88, 0.2], 14);
        b.tube(glow, [s * 8.93, 0.92, pz], [0.2, 0.08, 0.23]);
      }
      b.block(0x6f807c, [s * 8.93, 0.67, 0], [0.1, 0.09, 12.5], 16);
    }
    for (let j = 0; j < 18; j++) {
      const px = (j % 9) * 1.45 - 6,
        pz = j < 9 ? -3.45 : 3.43;
      b.block(0xacaa88, [px, 0.029, pz], [0.55, 0.026, 0.08], 10);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      b.block(0x8d997f, [Math.cos(a) * 2.55, 0.029, Math.sin(a) * 2.55], [2.75, 0.028, 0.095], 10, [
        0,
        -a + Math.PI / 2,
        0,
      ]);
    }
    for (const x of [-7.8, -4.7, 4.3, 7.8]) {
      b.block(0x35454c, [x, 1.45, -7.44], [1.5, 3.45, 1.13], 14);
      b.block(0xb18859, [x, 3.23, -7.44], [1.75, 0.2, 1.34], 18);
      for (let j = 0; j < 5; j++) b.block(0x938876, [x, 1.25 + j * 0.31, -6.85], [1.15, 0.13, 0.12], 16);
    }
    b.sign('神 谕 邮 局', 'SIXDOG   /   PROVING YARD', [0, 2.43, -7.65], 5.75, '#bcd0a3', true);
    for (const s of [-1, 1]) {
      b.block(0x615d52, [s * 2.45, 1.3, -7.62], [0.28, 3.45, 0.31], 14);
      for (const p of MACHINE_PARTS[index])
        b.block(
          inks[p.ink],
          [s * 10.32 + p.at[0] * 0.19, 0.13 + p.at[1] * 0.24, -4.4 + p.at[2] * 0.19],
          [p.size[0] * 0.19, p.size[1] * 0.24, p.size[2] * 0.19],
          p.ink === 2 ? -2 : 14,
        );
    }
    b.lamp([-5, 3.4, -6.9], 0xfbb478, 8, 10);
    b.lamp([5.25, 3.51, -6.94], glow, 11, 10);
    for (let j = 0; j < 8; j++) {
      const px = j * 3.6 - 12.6;
      b.block(0x3c5355, [px, -0.2, -11.8], [2.14, 2.26 + (j % 3) * 0.9, 2.0], 17);
      b.block(0x66736c, [px, 1 + (j % 3) * 0.46, -11.8], [2.4, 0.22, 2.26], 7);
    }
    b.commit();
    sizeCourier(this.frog, this.shadow, 1.47);
    this.scene.add(this.shadow, this.frog.root, this.lamp);
    this.resize();
  }
  /** 由实际的用户手势启动音乐。 */
  sound(): void {
    if (this.canSound) return;
    this.canSound = true;
    this.score.volume = 0.32;
    void this.score.start(THEMES[FORGES[this.game.god]]).catch(() => {});
  }
  /** 根据窗口横纵比保留整个有效场地。 */
  resize(): void {
    const w = this.canvas.clientWidth || 900,
      h = this.canvas.clientHeight || 600;
    this.pixel.resize(w, h, 820, 1);
    this.camera.aspect = w / h;
    this.camera.follow(new Vector3(0, 0.4, -0.15), Math.max(12.3, 24 / (w / h)), 1, true, 0, 33, 30);
  }
  /** 从真实相机的地面投影取得准星坐标。 */
  aim(x: number, y: number): Point {
    const r = this.camera.pointAtHeight({ x, y }, 0.15);
    return { x: r.x, z: r.z };
  }
  /** 将模型、武器与接触闪光同步至战斗模拟。 */
  draw(quiet = false): void {
    const g = this.game;
    for (const [id, u] of this.units)
      if (!g.foes.some((f) => f.id === id)) {
        this.scene.remove(u.rig.root, u.shadow);
        this.units.delete(id);
      }
    for (const f of g.foes) {
      let u = this.units.get(f.id);
      if (!u) {
        const rig = f.elite
          ? assembleColossus(THEMES[FORGES[g.god]])
          : createThreat(f.id % 3 === 0 ? 'heavy' : 'can', (g.god + (f.id % 2)) % 8);
        u = { rig, shadow: actorShadow(f.elite ? 1.15 : 0.62) };
        this.units.set(f.id, u);
        this.scene.add(rig.root, u.shadow);
      }
      const kick = Math.sin(Math.PI * Math.min(1, f.flash / 0.16)) * (f.elite ? 0.12 : 0.3);
      u.rig.root.position.set(
        f.x + f.recoilDirection.x * kick,
        kick * 0.45,
        f.z + f.recoilDirection.z * kick,
      );
      u.rig.root.rotation.z = -f.recoilDirection.x * kick * 0.55;
      u.rig.root.rotation.x = f.recoilDirection.z * kick * 0.55;
      u.rig.root.rotation.y = Math.atan2(g.position.x - f.x, g.position.z - f.z);
      u.rig.posture?.(g.clock, 1.5, f.warn > 0 ? 1 : 0, f.flash);
      u.rig.setFlash(f.flash > 0.108);
      u.shadow.position.set(f.x, 0.048, f.z);
    }
    const pos = g.position;
    this.shadow.position.set(pos.x, 0.058, pos.z);
    this.frog.root.position.set(pos.x, 0, pos.z);
    const swing = g.marks.find((m) => m.kind === 'sweep');
    const face = swing ? { x: swing.b.x - swing.a.x, z: swing.b.z - swing.a.z } : g.direction;
    this.frog.root.rotation.y = Math.atan2(-face.x, -face.z);
    const stroke = g.slash > 0 ? strikePose(STRIKE_CHAIN[0], (0.36 - g.slash) * 1.23) : null;
    if (stroke && swing)
      stroke.turn = -bladeAngle(swing.age) * Math.min(1, swing.age / 0.075, (BLADE_LIFE - swing.age) / 0.07);
    const finaleAge = g.clock - g.finale;
    // 神临另用一拍完整动作，神授出手后才恢复常态。姿势走原有握把和脚底反解。
    const casting = g.castWait > 0 || finaleAge < 1.05;
    const circuit = casting
      ? finaleAge < 1.05
        ? circuitPose(VERDICT_SCORES[g.god], finaleAge * 0.87)
        : circuitPose(CAST_SCORES[g.god][g.branch], (1.24 - g.castWait) * (g.tier === 1 ? 1.5 : 1.05))
      : undefined;
    const hammer = !!stroke || (g.god === 4 && casting);
    animateCourier(
      this.frog,
      g.clock,
      { speed: g.speed, recoil: g.recoil, dash: g.dashTime > 0.08, strike: stroke, circuit },
      weaponSpec(stroke ? 'sickle' : hammer ? 'slug-hammer' : 'fizz')!,
    );
    this.lamp.position.set(pos.x, 1.8, pos.z);
    this.lamp.color.setHex(parseInt(PATRONS[g.god].ink.slice(1), 16));
    this.lamp.intensity = g.clock - g.finale < 1 ? 16 : 2 + g.recoil * 5;
    // 第一拍照亮实际接触点。减闪沿用相同落点并降低照度。
    for (let i = g.marks.length - 1; i >= 0; i--) {
      const m = g.marks[i];
      if ((m.kind !== 'hit' && m.kind !== 'flash') || m.age > 0.16) continue;
      this.lamp.position.set(m.a.x, 1.2, m.a.z);
      this.lamp.color.setHex(m.god < 0 ? 0xffcf88 : parseInt(PATRONS[m.god].light.slice(1), 16));
      this.lamp.intensity = (quiet ? 5 : 19) * (1 - m.age / 0.16) ** 2;
      break;
    }
    if (quiet) this.lamp.intensity = Math.min(this.lamp.intensity, 5);
    this.pixel.draw(this.scene, this.camera, g.clock, new Vector3(pos.x, 0.62, pos.z));
    // 渲染器已更新骨骼矩阵。首次显示时锁存枪口，拖尾不会被下一帧的手腕带走。
    if (!hammer)
      for (const m of g.marks) {
        if (m.god !== -1 || m.kind !== 'beam' || m.muzzle) continue;
        const tip = toolTip(this.frog);
        m.muzzle = { x: tip.x, y: tip.y, z: tip.z };
      }
  }
  /** 释放当前场景全部显存和音频节点。 */
  dispose(): void {
    this.score.close();
    this.pixel.renderer.dispose();
  }
}
