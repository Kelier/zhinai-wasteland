import { useEffect, useRef } from 'react';
import { IsometricCamera, Vector3 } from '../native';
import { Ink } from './effects';
import { PATRONS } from './pool';
import { Trial } from './simulation';

/** 在印刷校样中直接回放所选神系的真实判定与轨迹；两版使用同一组靶标。 */
export function ProofStrip({
  god,
  branch,
  tier,
  pact,
  quiet,
}: {
  god: number;
  branch: number;
  tier: number;
  pact: number;
  quiet: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const c = canvas.getContext('2d');
    if (!c) return;
    const cam = new IsometricCamera();
    cam.aspect = canvas.width / canvas.height;
    cam.follow(new Vector3(0, 0.1, 0), 6.8, 1, true, 0, 42, 21);
    const preview = document.createElement('canvas');
    preview.width = canvas.width;
    preview.height = canvas.height;
    const ink = new Ink(preview, cam),
      g = new Trial(),
      pal = PATRONS[god];
    const project = (x: number, z: number, y = 0) => {
      const v = new Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
      return [Math.round(((v.x + 1) * canvas.width) / 2), Math.round(((1 - v.y) * canvas.height) / 2)];
    };
    const line = (a: number[], b: number[], col: string) => {
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.stroke();
    };
    const aim = { x: 0.65, z: -1 };
    function reset(): void {
      g.start(god, branch);
      g.tier = tier;
      g.pact = pact;
      g.charge = 100;
      g.position = { x: -2.3, z: 1.35 };
      for (const [i, f] of g.foes.entries()) {
        f.x = i * 1.82 - 0.4;
        f.z = -1 + (i % 2) * 1.3;
        f.hp = f.max = 300;
        f.delay = 99;
      }
      g.aim = aim;
      g.direction = { x: 0.79, z: -0.62 };
    }
    let id = 0,
      frame = 0,
      prev = 0;
    function draw(): void {
      if (!canvas || !c) return;
      const w = canvas.width,
        h = canvas.height;
      c.fillStyle = '#14232b';
      c.fillRect(0, 0, w, h);
      for (let i = -14; i <= 14; i++) {
        line(project(i, -9), project(i, 9), '#2e4347');
        line(project(-14, i), project(14, i), '#2e4347');
      }
      for (const f of g.foes) {
        const [x, y] = project(f.x, f.z, 0.38);
        c.fillStyle = '#101a22';
        c.fillRect(x - 4, y - 4, 9, 8);
        c.fillStyle = f.flash > 0 ? '#ffe8b2' : '#ac9679';
        c.fillRect(x - 3, y - 3, 7, 4);
        c.fillStyle = '#f5ba75';
        c.fillRect(x - 1, y - 2, 3, 1);
        c.fillRect(x - 3, y + 2, 2, 2);
        c.fillRect(x + 2, y + 2, 2, 2);
      }
      const [x, y] = project(g.position.x, g.position.z, 0.3);
      c.fillStyle = '#dbc178';
      c.fillRect(x - 2, y - 4, 4, 7);
      c.fillRect(x - 3, y, 6, 2);
      c.fillStyle = pal.ink;
      c.fillRect(x + 1, y - 4, 2, 2);
      ink.draw(g, quiet);
      c.drawImage(preview, 0, 0);
      for (const px of [3, w - 11]) {
        c.fillStyle = '#839487';
        c.fillRect(px, 3, 8, 1);
        c.fillRect(px, h - 4, 8, 1);
      }
    }
    const input = { dx: 0, dz: 0, aim, fire: false, cast: false, blade: false, dash: false, seal: false };
    function advance(): void {
      if (frame === 0) reset();
      if (frame === 3) g.cast();
      if (frame === 8 && tier === 5) g.verdict();
      for (let i = 0; i < 3; i++) g.update(1 / 60, input);
      frame = (frame + 1) % 47;
    }
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      if (t - prev < 50) return;
      prev = t;
      advance();
      draw();
    };
    reset();
    for (let k = 0; k < (tier === 5 ? 16 : 7); k++) advance();
    draw();
    if (!quiet) id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [god, branch, tier, pact, quiet]);
  return (
    <canvas
      className="proof-strip"
      width={252}
      height={56}
      ref={ref}
      role="img"
      aria-label="当前所选祝福的实战像素轨迹校样"
    />
  );
}
