"""裁剪 CC BY-SA 4.0 法国喷泉扫描，并构建与扫描坐标一致的碰撞代理。"""
import argparse
import gzip
from pathlib import Path

import numpy as np

CENTER_X = 0.65
CENTER_Z = 5.25
WORLD_X = -7.5
WORLD_Z = 6.0
GROUND_Y = 3.48
LIMIT = 110_000


def prepare(source: Path, output: Path) -> None:
    """保留原始椭球方向与尺度，输出浏览器可直接加载的低阶 PLY 和代理单元。"""
    with source.open('rb') as file:
        header = []
        while (line := file.readline().strip()) != b'end_header':
            if not line:
                raise ValueError('PLY 文件头不完整')
            header.append(line)
        offset = file.tell()
    properties = [line.split()[-1].decode() for line in header if line.startswith(b'property float ')]
    count = int(next(line for line in header if line.startswith(b'element vertex ')).split()[-1])
    raw = np.memmap(source, mode='r', dtype='<f4', offset=offset, shape=(count, len(properties)))
    index = {key: number for number, key in enumerate(properties)}
    x, y, z = raw[:, 0] - CENTER_X, GROUND_Y - raw[:, 1], CENTER_Z - raw[:, 2]
    y = y - x * 0.073 - z * 0.107
    radius = np.hypot(x, z)
    candidates = np.flatnonzero((radius < 4.1) & (y > -0.045) & (y < 4.55) & (raw[:, index['opacity']] > -2.2))
    rng = np.random.default_rng(807)
    chosen = np.sort(rng.choice(candidates, min(LIMIT, candidates.size), replace=False))
    fields = ['x', 'y', 'z', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity',
              'scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3']
    out = raw[np.ix_(chosen, [index[key] for key in fields])].copy()
    out[:, 0] = x[chosen] + WORLD_X
    out[:, 1] = y[chosen] + 0.045
    out[:, 2] = z[chosen] + WORLD_Z
    out[:, 7:10] += np.log(1.22)
    out[:, 10:14] = out[:, [11, 10, 13, 12]] * [-1, 1, -1, 1]
    out[:, 3:6] = out[:, 3:6] * 0.83 + [0.12, 0.11, 0.035]
    output.mkdir(parents=True, exist_ok=True)
    with (output / 'fountain.ply.gz').open('wb') as file, gzip.GzipFile(fileobj=file, mode='wb', mtime=0, compresslevel=5) as writer:
        lines = ['ply', 'format binary_little_endian 1.0', f'element vertex {len(out)}',
                 *[f'property float {field}' for field in fields], 'end_header', '']
        writer.write('\n'.join(lines).encode())
        writer.write(out.astype('<f4').tobytes())
    import json
    proxies = []
    for px in np.arange(-3.5, 4, 1):
        for pz in np.arange(-3.5, 4, 1):
            inside = (abs(x[chosen]-px) < .5) & (abs(z[chosen]-pz) < .5) & (y[chosen] > .27)
            heights = y[chosen][inside]
            if len(heights) >= 150 and np.hypot(px, pz) < 3.55:
                proxies.append([WORLD_X + px, WORLD_Z + pz, round(float(np.percentile(heights, 85)), 2)])
    (output / 'fountain-collision.json').write_text(json.dumps(proxies), encoding='utf-8')
    print(f'{len(out):,} 个高斯，{len(proxies)} 个碰撞单元')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    prepare(args.source, args.output)
