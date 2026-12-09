"""在整数像素格上刻出三张双色套印的远征邮票，打包为首页与设置共用的图集。"""
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

WIDTH, HEIGHT = 112, 40
TARGET = Path(__file__).resolve().parents[1] / "src/assets/contract-prints.png"


def shore():
    """绘制低潮时的灯塔、横扫水面的光束和月牙。"""
    ink, shade, sea, tide, glow, moon = "#182d39", "#254c58", "#39737b", "#68a9a3", "#bbd5aa", "#f4e9c4"
    plate = Image.new("RGB", (WIDTH, HEIGHT), shade)
    d = ImageDraw.Draw(plate)
    d.ellipse((22, 2, 37, 17), fill=glow)
    d.ellipse((26, -1, 40, 14), fill=shade)
    for x, y in [(5, 8), (14, 3), (44, 9), (53, 3), (68, 6), (101, 4), (8, 15)]:
        d.point((x, y), fill=glow)
    d.polygon([(0, 17), (69, 8), (70, 11), (0, 26)], fill=sea)
    d.polygon([(22, 18), (69, 9), (69, 10)], fill=tide)
    d.polygon([(0, 26), (15, 23), (24, 23), (40, 27), (51, 25), (82, 24), (90, 19), (101, 21), (111, 17), (111, 39), (0, 39)], fill=ink)
    d.rectangle((0, 29, 111, 39), fill=sea)
    water(d, 10, 29, tide, shade)
    d.polygon([(42, 34), (58, 28), (64, 28), (67, 25), (78, 25), (79, 27), (84, 27), (89, 31), (111, 33), (111, 39), (66, 39)], fill=ink)
    d.polygon([(62, 29), (66, 26), (75, 26), (81, 29), (78, 29), (73, 28)], fill=tide)
    d.polygon([(66, 26), (69, 12), (75, 12), (78, 26)], fill=glow)
    d.polygon([(73, 13), (75, 13), (77, 26), (74, 26)], fill=sea)
    d.polygon([(68, 17), (75, 15), (76, 19), (68, 22)], fill=ink)
    d.rectangle((67, 11, 76, 12), fill=ink)
    d.rectangle((69, 8, 74, 10), fill=moon)
    d.line((72, 8, 72, 10), fill=shade)
    d.polygon([(66, 7), (71, 3), (73, 3), (77, 7)], fill=ink)
    d.point((72, 2), fill=moon)
    d.rectangle((71, 23, 72, 26), fill=ink)
    d.polygon([(5, 36), (13, 34), (25, 36), (21, 38), (9, 38)], fill=ink)
    return plate


def water(draw, seed, top, light, dark):
    """用间隔不等的断线刻出潮纹，保留大片完整的暗面。"""
    rng = Random(seed)
    for y in range(top + 1, HEIGHT, 2):
        x = rng.randrange(6)
        while x < WIDTH:
            length = rng.randrange(2, 11)
            draw.line((x, y, x + length, y), fill=rng.choice((light, dark)))
            x += length + rng.randrange(3, 13)


def passage():
    """绘制背向落日的废弃邮轮，烟囱、吊索和甲板窗分别落在不同色阶。"""
    sky, sun, honey, ember, rust, ink = "#c77847", "#ffe3a0", "#eaa55e", "#9a5342", "#633c38", "#2a3037"
    plate = Image.new("RGB", (WIDTH, HEIGHT), sky)
    d = ImageDraw.Draw(plate)
    d.rectangle((0, 20, 111, 29), fill=honey)
    d.ellipse((62, 1, 89, 28), fill=sun)
    for x, y, length in [(0, 6, 24), (12, 8, 28), (92, 9, 14), (45, 11, 12), (80, 19, 27)]:
        d.line((x, y, x + length, y), fill=honey)
    d.polygon([(0, 28), (9, 21), (14, 22), (24, 15), (36, 22), (45, 19), (64, 27), (96, 23), (104, 19), (111, 20), (111, 39), (0, 39)], fill=ember)
    d.rectangle((0, 29, 111, 39), fill=rust)
    water(d, 42, 29, honey, ember)
    d.polygon([(16, 24), (50, 25), (95, 21), (85, 29), (69, 32), (30, 33)], fill=ink)
    d.line([(19, 25), (52, 26), (92, 22)], fill=sun)
    d.line([(32, 31), (62, 30), (81, 28)], fill=ember)
    d.polygon([(35, 24), (35, 19), (60, 18), (61, 16), (76, 15), (79, 21)], fill=rust)
    d.line([(34, 18), (60, 17), (61, 15), (76, 14)], fill=sun)
    for x in range(39, 75, 4):
        y = 20 - (x - 39) // 15
        d.rectangle((x, y, x+1, y+1), fill=sun)
    for x, y in [(45, 13), (54, 12)]:
        d.polygon([(x, 18), (x-1, y), (x+3, y), (x+4, 18)], fill=ink)
        d.line((x, y+2, x+2, y+2), fill=honey)
    d.line((27, 10, 28, 24), fill=ink)
    d.line([(15, 24), (27, 11), (40, 19)], fill=rust)
    d.line((26, 10, 32, 10), fill=sun)
    d.line((79, 9, 80, 21), fill=ink)
    d.line([(69, 16), (79, 10), (91, 21)], fill=rust)
    d.line([(36, 12), (31, 11), (28, 8), (16, 7)], fill=ember)
    return plate


def blackout():
    """绘制断电风暴中的输电塔，断裂的导线与白热电弧交错。"""
    night, cloud, haze, coral, bone, ink = "#3b303e", "#633e50", "#965255", "#e77c67", "#ffe0ae", "#232b36"
    plate = Image.new("RGB", (WIDTH, HEIGHT), night)
    d = ImageDraw.Draw(plate)
    d.polygon([(0, 7), (19, 9), (28, 4), (47, 6), (62, 2), (73, 4), (88, 0), (111, 0), (111, 16), (92, 17), (75, 14), (57, 18), (32, 15), (16, 19), (0, 17)], fill=cloud)
    d.polygon([(0, 26), (20, 21), (37, 23), (57, 16), (74, 20), (92, 16), (111, 20), (111, 39), (0, 39)], fill=haze)
    d.polygon([(74, 1), (82, 1), (72, 9), (78, 8), (66, 20), (71, 18), (58, 34), (62, 21), (59, 22), (67, 12), (62, 13)], fill=coral)
    d.polygon([(76, 1), (80, 1), (68, 11), (75, 9), (63, 22), (68, 19), (59, 31), (64, 19), (62, 20), (70, 10), (65, 12)], fill=bone)
    d.line([(69, 12), (81, 13), (78, 16), (87, 17)], fill=coral)
    d.polygon([(0, 31), (17, 25), (30, 30), (45, 25), (62, 32), (82, 23), (98, 28), (111, 24), (111, 39), (0, 39)], fill=cloud)
    for x, y, s in [(92, 17, 1), (35, 3, 2)]:
        for side in [-1, 1]:
            d.line([(x, y), (x+side*s, y+4*s), (x+side*2*s, y+9*s), (x+side*4*s, y+16*s)], fill=ink, width=s)
            for level, width in [(4, 4), (7, 6)]:
                d.line([(x, y+(level-2)*s), (x+side*width*s, y+level*s), (x, y+level*s)], fill=ink)
                d.line((x+side*width*s, y+level*s, x+side*width*s, y+(level+1)*s), fill=ink)
        for level in [8, 11]:
            d.line((x-2*s, y+level*s, x+3*s, y+(level+3)*s), fill=ink)
            d.line((x+2*s, y+level*s, x-3*s, y+(level+3)*s), fill=ink)
    d.line([(0, 12), (9, 14), (15, 14), (27, 11)], fill=ink)
    d.line([(47, 17), (53, 20), (58, 21)], fill=ink)
    d.line([(87, 24), (78, 26), (73, 25)], fill=ink)
    d.polygon([(0, 34), (13, 33), (19, 36), (32, 32), (48, 34), (59, 37), (73, 31), (90, 32), (111, 30), (111, 39), (0, 39)], fill=ink)
    for x, y in [(8, 33), (50, 32), (60, 33), (66, 30), (80, 32), (107, 30)]:
        d.line((x, y, x+2, y), fill=coral)
    return plate


if __name__ == "__main__":
    atlas = Image.new("RGB", (WIDTH, HEIGHT * 3))
    for index, plate in enumerate((shore(), passage(), blackout())):
        atlas.paste(plate, (0, index * HEIGHT))
    atlas.save(TARGET, optimize=True)
