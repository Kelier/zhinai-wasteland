import { useLayoutEffect, useRef } from 'react';
import { PATRONS } from './pool';

type Dot = readonly [number, number];
const PAPER = '#f5e2b5',
  INK = '#111c25',
  DARK = '#25303a';
/** 使用整数采样的线刻、三色套印与网点底纹，绘制主神肖像及每张契印的器物。 */
export function printPlate(
  canvas: HTMLCanvasElement,
  god: number,
  tier: number,
  large: boolean,
  branch = 0,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const c: CanvasRenderingContext2D = context;
  const p = PATRONS[god],
    w = canvas.width,
    h = canvas.height;
  const dot = (x: number, y: number, color: string, n = 1) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), n, n);
  };
  const line = (a: Dot, b: Dot, col: string, n = 1) => {
    const len = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1));
    for (let i = 0; i <= len; i++)
      dot(a[0] + ((b[0] - a[0]) * i) / len, a[1] + ((b[1] - a[1]) * i) / len, col, n);
  };
  const poly = (arr: readonly Dot[], col: string, border?: string) => {
    c.fillStyle = col;
    c.beginPath();
    for (const [i, [x, y]] of arr.entries()) i ? c.lineTo(x, y) : c.moveTo(x, y);
    c.closePath();
    c.fill();
    if (border) arr.forEach((a, i) => line(a, arr[(i + 1) % arr.length], border));
  };
  const circle = (x: number, y: number, r: number, col: string, n = 1) => {
    for (let i = 0; i < 240; i++) {
      const a = (i * Math.PI) / 120;
      dot(x + Math.cos(a) * r, y + Math.sin(a) * r, col, n);
    }
  };
  const rect = (x: number, y: number, ww: number, hh: number, col: string) => {
    c.fillStyle = col;
    c.fillRect(x, y, ww, hh);
  };
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, w, h);
  /** 器物纹章在袖章、签卡与处决横幅间共享同一版心。 */
  function relic(x: number, y: number, scale: number): void {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    switch (god) {
      case 0:
        poly(
          [
            [-13, -1],
            [-3, -15],
            [11, -12],
            [16, -3],
            [2, 16],
            [-8, 10],
          ],
          p.ink,
          INK,
        );
        poly(
          [
            [-13, -1],
            [-3, -15],
            [-3, -2],
          ],
          PAPER,
        );
        poly(
          [
            [-3, -2],
            [11, -12],
            [2, 16],
          ],
          p.shadow,
        );
        line([-10, 0], [13, -3], INK);
        line([-3, -2], [2, 14], p.light);
        break;
      case 1:
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6;
          line(
            [Math.cos(a) * 11, Math.sin(a) * 11],
            [Math.cos(a) * (j % 2 ? 14 : 18), Math.sin(a) * (j % 2 ? 14 : 18)],
            p.ink,
            2,
          );
        }
        for (let r = 7; r <= 11; r++) circle(0, 0, r, p.ink);
        for (let r = 0; r < 8; r++) circle(3, -2, r, DARK);
        line([-7, 7], [0, 11], PAPER, 2);
        break;
      case 2:
        poly(
          [
            [-13, 9],
            [-11, 5],
            [-9, 3],
            [-8, -9],
            [-4, -13],
            [5, -13],
            [9, -8],
            [10, 4],
            [14, 9],
          ],
          p.ink,
          INK,
        );
        poly(
          [
            [0, -11],
            [5, -9],
            [6, 3],
            [9, 6],
            [-1, 6],
          ],
          p.shadow,
        );
        rect(-13, 8, 27, 3, PAPER);
        rect(-3, 12, 7, 3, p.ink);
        circle(0, -14, 3, p.ink);
        break;
      case 3:
        line([-8, 12], [8, -9], p.light, 3);
        circle(9, -12, 4, p.ink, 2);
        poly(
          [
            [-15, 2],
            [-11, 8],
            [-7, 9],
            [4, 7],
            [6, 2],
            [6, 12],
            [-7, 17],
            [-14, 10],
          ],
          p.ink,
          INK,
        );
        line([-1, -7], [9, 1], PAPER, 2);
        break;
      case 4:
        poly(
          [
            [-11, 3],
            [-15, -3],
            [-4, -14],
            [7, -12],
            [12, -7],
            [0, 4],
          ],
          p.ink,
          INK,
        );
        poly(
          [
            [-12, -3],
            [-4, -12],
            [5, -11],
            [-2, -4],
          ],
          p.light,
        );
        line([1, 0], [12, 12], p.shadow, 5);
        line([2, 0], [13, 11], p.ink, 2);
        rect(-13, 12, 18, 3, PAPER);
        rect(-10, 9, 11, 2, p.ink);
        break;
      case 5:
        poly(
          [
            [-5, -14],
            [6, -14],
            [5, -9],
            [6, -6],
            [12, 3],
            [11, 11],
            [7, 15],
            [-7, 15],
            [-12, 10],
            [-12, 3],
            [-5, -7],
          ],
          p.shadow,
          p.ink,
        );
        poly(
          [
            [-10, 4],
            [-5, 2],
            [0, 6],
            [6, 3],
            [10, 4],
            [9, 10],
            [5, 13],
            [-5, 13],
            [-10, 9],
          ],
          p.ink,
        );
        rect(-6, -15, 13, 3, PAPER);
        line([-7, -3], [-9, 2], PAPER, 2);
        dot(3, 6, PAPER, 2);
        break;
    }
    c.restore();
  }
  if (!large) {
    relic(w / 2, h / 2, 0.96);
    return;
  }
  rect(0, 0, w, h, INK);
  rect(3, 3, w - 6, h - 6, DARK);
  for (let y = 4; y < h - 4; y += 2)
    for (let x = 4 + (y % 4); x < w - 4; x += 4) if ((x * 41 + y * 73) % 29 < 8) dot(x, y, '#38424a');
  const cx = 96,
    cy = 58;
  for (const r of [44, 47, 49]) circle(cx, cy, r, r === 47 ? p.shadow : '#445158');
  for (let j = 0; j < 64; j++) {
    const a = (j * Math.PI) / 32,
      rr = j % 8 ? 49 : 53;
    line(
      [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr],
      [cx + Math.cos(a) * 51, cy + Math.sin(a) * 51],
      j % 4 ? p.shadow : p.ink,
    );
  }
  // 远景是井架、矿脊、管排、船灯与架空索；每尊都有自己的地平线。
  for (let j = 0; j < 33; j++) {
    const x = 3 + j * 7,
      high = 7 + ((j * 29 + god * 11) % 16),
      y = 113 - high;
    rect(x, y, 6, high, '#34414a');
    if (j % 4 === god % 4) {
      rect(x + 2, y - 7, 2, 7, p.shadow);
      dot(x + 2, y - 9, p.ink);
    }
    if (j % 2) line([x, y + 2], [x + 5, y + 2], p.shadow);
  }
  for (let j = 0; j < 7; j++) line([4, 119 + j * 2], [205, 111 + j * 3], j % 2 ? p.shadow : INK);
  // 手刻侧面犬首：眼窝、下唇、鼻梁、耳软骨及颈部排线分别套色。
  c.save();
  c.translate(24, 7);
  const long = [12, 11, -5, 5, 6, -1][god],
    ear = [0, -2, 10, 5, -8, 9][god],
    muzzle = 111 + long;
  poly(
    [
      [7, 107],
      [19, 88],
      [35, 71],
      [42, 50],
      [39, 28 + ear],
      [32, 12 + ear],
      [49, 17 + ear],
      [62, 28],
      [75, 24],
      [83, 19],
      [90, 17],
      [90, 35],
      [99, 41],
      [105, 53],
      [muzzle + 9, 57],
      [muzzle + 12, 63],
      [muzzle + 5, 69],
      [muzzle - 5, 70],
      [muzzle - 8, 76],
      [83, 78],
      [73, 89],
      [70, 105],
      [44, 114],
    ],
    INK,
    p.ink,
  );
  poly(
    [
      [11, 105],
      [27, 85],
      [39, 72],
      [46, 50],
      [43, 31],
      [38, 18 + ear],
      [54, 25],
      [62, 35],
      [77, 29],
      [86, 25],
      [86, 39],
      [96, 44],
      [102, 54],
      [muzzle + 8, 59],
      [muzzle + 6, 64],
      [99, 66],
      [93, 74],
      [80, 75],
      [68, 92],
      [65, 106],
      [41, 111],
    ],
    p.shadow,
  );
  poly(
    [
      [33, 84],
      [44, 66],
      [46, 52],
      [56, 38],
      [68, 36],
      [78, 40],
      [87, 39],
      [96, 46],
      [95, 51],
      [86, 54],
      [77, 55],
      [67, 67],
      [60, 78],
      [42, 89],
    ],
    p.ink,
  );
  poly(
    [
      [82, 48],
      [93, 46],
      [100, 55],
      [muzzle + 7, 59],
      [muzzle + 4, 63],
      [100, 62],
      [90, 58],
      [80, 59],
    ],
    p.ink,
  );
  poly(
    [
      [75, 47],
      [86, 43],
      [94, 46],
      [87, 47],
      [81, 51],
    ],
    INK,
  );
  rect(85, 46, 4, 2, p.light);
  poly(
    [
      [muzzle + 5, 56],
      [muzzle + 12, 58],
      [muzzle + 12, 63],
      [muzzle + 7, 65],
      [muzzle + 2, 60],
    ],
    INK,
  );
  dot(muzzle + 8, 58, PAPER, 2);
  line([98, 67], [muzzle + 5, 66], INK, 2);
  line([92, 71], [101, 69], p.light);
  poly(
    [
      [41, 20 + ear],
      [55, 28],
      [60, 39],
      [54, 44],
      [47, 36],
    ],
    INK,
  );
  line([44, 24 + ear], [54, 34], p.ink);
  for (let j = 0; j < 13; j++) {
    const x = 24 + j * 2.9,
      y = 96 - j * 0.87;
    line([x, y], [x + 10, y - 13 + (j % 3)], j % 4 ? p.shadow : p.light);
  }
  for (let j = 0; j < 7; j++) line([63 + j * 3.2, 55 + (j % 2)], [55 + j * 3.3, 66 + (j % 2)], p.shadow);
  poly(
    [
      [30, 91],
      [54, 88],
      [74, 78],
      [83, 78],
      [72, 89],
      [49, 99],
      [27, 101],
    ],
    '#bf9867',
    INK,
  );
  for (let j = 0; j < 5; j++) dot(35 + j * 9, 95 - j * 2, PAPER, 2);
  if (god === 0) {
    line([71, 46], [93, 44], p.light, 2);
    poly(
      [
        [78, 43],
        [88, 42],
        [90, 48],
        [79, 52],
      ],
      p.shadow,
      p.light,
    );
  }
  if (god === 1) {
    for (let j = 0; j < 3; j++)
      poly(
        [
          [43 - j * 3, 61 + j * 7],
          [18 - j * 5, 52 + j * 5],
          [31, 63 + j * 7],
        ],
        p.ink,
      );
  }
  if (god === 2) {
    poly(
      [
        [36, 39],
        [42, 34],
        [54, 48],
        [58, 67],
        [50, 79],
        [39, 77],
      ],
      p.shadow,
      INK,
    );
    line([44, 47], [49, 69], p.ink, 2);
  }
  if (god === 3) {
    circle(61, 45, 4, p.light);
    line([59, 49], [53, 69], p.light);
    dot(51, 70, p.light, 3);
  }
  if (god === 4) {
    poly(
      [
        [48, 37],
        [38, 2],
        [54, 23],
        [57, 37],
      ],
      p.ink,
      INK,
    );
    line([46, 14], [51, 29], p.light);
  }
  if (god === 5) {
    poly(
      [
        [54, 43],
        [59, 49],
        [55, 64],
        [48, 77],
        [40, 73],
        [43, 57],
      ],
      p.ink,
      INK,
    );
    for (let j = 0; j < 3; j++) line([47 + j * 2, 56], [44 + j * 2, 68], p.shadow);
  }
  c.restore();
  const rx = 174,
    ry = 75;
  circle(rx, ry, 26, p.shadow);
  circle(rx, ry, 23, p.ink);
  relic(rx, ry, 1.05);
  for (let k = 0; k < tier; k++) {
    const x = 151 + k * 9;
    poly(
      [
        [x, 110],
        [x + 3, 106],
        [x + 6, 110],
        [x + 3, 114],
      ],
      k + 1 === tier ? PAPER : p.ink,
    );
  }
  for (let j = 0; j < 4; j++)
    rect(155 + j * 11, 32, 7, j === branch ? 4 : 1, j === branch ? p.light : p.shadow);
  for (const [x, y, s] of [
    [12, 15, 3],
    [145, 24, 2],
    [188, 46, 2],
    [19, 78, 1],
    [139, 96, 2],
  ]) {
    line([x - s, y], [x + s, y], p.light);
    line([x, y - s], [x, y + s], p.light);
  }
  for (const x of [2, w - 12]) {
    line([x, 2], [x + 9, 2], p.ink);
    line([x, h - 3], [x + 9, h - 3], p.ink);
  }
}
/** 在原始分辨率刻印，浏览器只做最近邻放大。 */
export function Plate({
  god,
  tier = 1,
  large = false,
  branch = 0,
}: {
  god: number;
  tier?: number;
  large?: boolean;
  branch?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) printPlate(ref.current, god, tier, large, branch);
  }, [god, tier, large, branch]);
  return (
    <canvas
      className={large ? 'div-plate' : 'div-relic'}
      aria-label={PATRONS[god].name + ' · ' + PATRONS[god].relic}
      role="img"
      ref={ref}
      width={large ? 212 : 40}
      height={large ? 132 : 40}
    />
  );
}
