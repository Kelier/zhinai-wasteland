import {
  BufferAttribute,
  CylinderGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from '../native';
import { paintBoss, type BossStroke } from '../threats/bossPrint';
import type { Beat } from '../threats/choreography';
import type { Stroke } from './counterplay';
const CAPACITY = 1900,
  UP = new Vector3(0, 1, 0),
  LIFE = 0.41;
interface Thread {
  a: Vector3;
  b: Vector3;
  color: number;
  width: number;
  life: number;
  total: number;
}
interface Mark {
  design: number;
  beat: Beat;
  hue: number;
  age: number;
  phase?: () => number;
  alive?: () => boolean;
  emblem: boolean;
}
/** 方铅笔的六个切面各留一档墨色，转折处显出暗腹和亮边。 */
function inkNib():CylinderGeometry{
  const nib=new CylinderGeometry(.37,.52,1,6);
  const position=nib.getAttribute('position'),tones=new Float32Array(position.count*3);
  const ramp=[.95,.76,.47,.35,.59,.84];
  for(let i=0;i<position.count;i++){
    const face=ramp[Math.floor(i/12)%6],end=i%12;
    const tone=end<6?face:end<9?.91:.40;
    tones.set([tone,tone,tone],i*3);
  }
  nib.setAttribute('color',new BufferAttribute(tones,3));return nib;
}
/** 世界空间实例池，近战拖尾、机构预警和着地墨屑一起参与场景的深度测试。 */
export class ArenaInk {
  readonly mesh = new InstancedMesh(
    inkNib(),
    new MeshBasicMaterial({ color: 0xffffff, vertexColors:true, emissive: 0x0a0806 }),
    CAPACITY,
  );
  private threads: Thread[] = [];
  private marks: Mark[] = [];
  private readonly palette = new Map<number, Color>();
  private readonly mid = new Vector3();
  private readonly delta = new Vector3();
  private readonly size = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly matrix = new Matrix4();
  /** 空池不进入绘制队列。 */
  constructor() {
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }
  /** 记录已结算刃尖经过的那一段，寿命以游戏时间计。 */
  readonly stroke: Stroke = (a, b, color, width, life) => {
    if (this.threads.length >= 540) this.threads.shift();
    this.threads.push({ a: a.clone(), b: b.clone(), color, width, life, total: life });
  };
  /** 预警绑定敌人当前的出招对象，硬直与死亡即时撤印。 */
  forecast(
    design: number,
    beat: Beat,
    hue: number,
    phase: () => number,
    alive: () => boolean,
    emblem = true,
  ): void {
    this.marks.push({ design, beat, hue, age: 0, phase, alive, emblem });
  }
  /** 释放由实际发招点调用，暂停时停在同一帧。 */
  release(design: number, beat: Beat, hue: number, emblem = true): void {
    this.marks.push({ design, beat, hue, age: 0, emblem });
  }
  /** 合并同帧色块。先写危险轮廓，再分配余下的实例给挥痕。 */
  update(dt: number): void {
    if (!this.marks.length && !this.threads.length && !this.mesh.visible) return;
    const mesh = this.mesh;
    mesh.count = 0;
    const draw: BossStroke = (a, b, hue, w) => {
      if (mesh.count >= CAPACITY || w <= 0.004) return;
      this.delta.copy(b).sub(a);
      const len = this.delta.length();
      if (len < 0.001) return;
      this.mid.copy(a).addScaledVector(this.delta, 0.5);
      this.rotation.setFromUnitVectors(UP, this.delta.multiplyScalar(1 / len));
      this.matrix.compose(this.mid, this.rotation, this.size.set(w, len + w * 0.20, w*.82));
      let color = this.palette.get(hue);
      if (!color) {
        color = new Color(hue);
        this.palette.set(hue, color);
      }
      mesh.setMatrixAt(mesh.count, this.matrix);
      mesh.setColorAt(mesh.count++, color);
    };
    this.marks = this.marks.filter((m) => {
      m.age += dt;
      const t = m.phase ? m.phase() : m.age / LIFE;
      if (t >= 1 || (m.alive && !m.alive())) return false;
      paintBoss(m.design, m.beat, t, !m.phase, m.hue, draw, m.emblem);
      return true;
    });
    this.threads = this.threads.filter((s) => {
      s.life -= dt;
      if (s.life <= 0) return false;
      draw(s.a, s.b, s.color, s.width * Math.min(1, (s.life / s.total) * 2.4));
      return true;
    });
    mesh.visible = mesh.count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  /** 切换关卡时撤去旧世界的墨迹。 */
  clear(): void {
    this.threads = [];
    this.marks = [];
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  /** 结束远征时回收专用实例池。 */
  dispose(): void {
    this.clear();
    this.palette.clear();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
/** 齐射只在每个同拍同源的第一个枪口叠加大型机构。 */
export function carriesEmblem(beats: readonly Beat[], beat: Beat): boolean {
  if (beat.type === 'pool') return beats.find((b) => b.type === 'pool' && b.delay === beat.delay) === beat;
  return (
    beats.find(
      (b) => b.type !== 'pool' && b.delay === beat.delay && b.start.distanceToSquared(beat.start) < 0.16,
    ) === beat
  );
}
