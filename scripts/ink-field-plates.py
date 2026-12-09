"""用双底色实机渲染分离外形，在固定像素网格套印八站地貌和深井机房。"""
from pathlib import Path
import math,random,sys
from PIL import Image,ImageDraw,ImageChops,ImageFilter
S=Path(sys.argv[1]); OUT=Path(sys.argv[2]); W,H=200,160
INK=(17,26,36)
SCHEMES=[('243542','397071','e6ac69'),('262f40','437479','c59166'),('302e3d','62735b','d1be84'),('24374b','487d91','c1cda1'),('3a3445','736657','e3c794'),('392e39','8b5247','f5a068'),('303746','657771','e1a96b'),('2e394f','698494','e6d7a5')]
def rgb(h):return tuple(bytes.fromhex(h))
def mix(a,b,t):return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def backdrop(i):
    """以地点剪影、双色网点和景深分层绘制每张图版的纸底。"""
    r=random.Random(610+i); kind=i//4 if i<32 else (i-32)%8
    base,mid,light=map(rgb,SCHEMES[kind]); im=Image.new('RGB',(W,H),base); d=ImageDraw.Draw(im)
    for y in range(H):
        col=mix(mid,base,min(.92,max(.12,abs(87-y)/100)))
        d.line((0,y,W,y),fill=col)
    sx=139 if i%2 else 65
    for y in range(11,116):
        for x in range(W):
            q=((x-sx)/51)**2+((y-65)/51)**2
            if q<1 and ((x+y)%4==0 or q<.83 and y%3!=1):im.putpixel((x,y),mix(mid,light,.27 if y<74 else .18))
    far=mix(base,mid,.42); near=mix(base,INK,.27); rim=mix(mid,light,.27)
    def poly(pts,c):d.polygon(pts,fill=c)
    def line(pts,c,width=1):d.line(pts,fill=c,width=width)
    # 背景地平线始终低于主体上缘，让细长的翼、缆线和桅杆显形。
    for j in range(22):
        x=r.randrange(W);y=r.randrange(20,76);line([(x,y),(x+r.randrange(2,12),y)],mix(mid,light,.15))
    if i>=32:
        for x in [-5,32,164,201]:
            d.rectangle((x,16,x+5,124),fill=far);line([(x-18,18),(x+5,42),(x+5,46),(x-18,22)],far,2)
        for y in [90,95,110]:line([(0,y),(32,y),(38,y-6),(173,y-6),(181,y),(201,y)],far,2)
        for x in range(4,200,22):d.rectangle((x,94,x+8,95),fill=rim)
    elif kind==0:
        poly([(0,93),(19,78),(39,77),(46,83),(65,85),(76,98),(0,107)],far)
        poly([(153,92),(159,71),(168,79),(178,69),(190,68),(201,56),(201,109)],far)
        for x,y in [(16,89),(181,81)]:
            line([(x,y),(x+2,y-25)],near,2);poly([(x+3,y-23),(x+15,y-9),(x+2,y-10)],far)
        for j in range(32):
            x=r.randrange(W);y=r.randrange(98,130);line([(x,y),(x+r.randrange(3,13),y)],rim)
    elif kind==1:
        poly([(-4,85),(50,91),(85,89),(73,103),(6,110)],far)
        for x in [8,15,29,42]:d.rectangle((x,80,x+6,91),fill=far)
        for x in [14,175]:line([(x,98),(x,44),(x+23,60),(x+23,66)],near);line([(x-7,64),(x+12,64)],far,2)
    elif kind==2:
        for x in range(0,W,5):
            y=r.randrange(77,103);h=r.randrange(12,38)
            line([(x,y+28),(x+3,y),(x+2,y-h)],far);d.ellipse((x-3,y-h-4,x+2,y-h+3),fill=far)
    elif kind==3 or kind==7:
        for j in range(8):
            x=j*29-16;y=r.randrange(43,84);poly([(x-24,111),(x,y),(x+7,y+11),(x+26,110)],far)
            line([(x-8,y+21),(x,y),(x+4,y+9)],rim)
        if kind==3:
            for x in range(157,176,3):line([(x,80),(x-3,114)],rim)
    elif kind==4:
        for x in [-2,151]:
            d.rectangle((x,65,x+51,114),fill=far);d.rectangle((x-2,63,x+52,65),fill=near)
            for a in range(4):
                for b in range(2):d.rectangle((x+3+a*11,72+b*15,x+8+a*11,78+b*15),fill=mid)
    elif kind==5:
        for x in [3,17,160,183]:poly([(x-8,110),(x,69),(x+3,44+r.randrange(20)),(x+10,95),(x+19,113)],far)
        line([(0,108),(25,103),(42,109),(64,106)],light,2)
    elif kind==6:
        for x in range(-5,210,23):
            line([(x,101),(x+2,58),(x+15,56)],far,2);line([(x+2,62),(x+24,59)],far)
        for y in [105,113]:line([(0,y+8),(200,y-7)],rim,2)
    # 压暗近景，海滩为破浪线，深井为反复刻度的金属地台。
    pts=[(x,125+r.randrange(-4,4)) for x in range(-4,208,6)];poly(pts+[(W,H),(0,H)],near)
    for j in range(145):
        x=r.randrange(W);y=r.randrange(125,H);line([(x,y),(x+r.randrange(1,7),y-1 if j%5==0 else y)],mix(near,mid,r.choice([.2,.34,.46])))
    d.ellipse((42,125,163,138),fill=mix(near,INK,.66))
    return im
def specimen(i):
    """弱轮廓用暗油墨收边，实体保留环境色与冷暖明暗；不把模型简化成通用剪影。"""
    a,b=[Image.open(S/f'{i}-{j}.png').convert('RGB') for j in range(2)]
    diff=ImageChops.difference(a,b); dif=diff.split(); mask=ImageChops.lighter(ImageChops.lighter(*dif[:2]),dif[2]).point(lambda x:255 if x<9 else 0)
    box=mask.getbbox()
    if not box:raise RuntimeError(f'空轮廓 {i}')
    a=a.crop(box);mask=mask.crop(box);scale=min(172/a.width,119/a.height)
    size=(max(1,round(a.width*scale)),max(1,round(a.height*scale)))
    mask=mask.resize(size,Image.Resampling.NEAREST);a=a.resize(size,Image.Resampling.NEAREST)
    # 以有限套色替代胶质连续高光，二阶细节留给铆钉和壳面接缝。
    pal=a.quantize(colors=20,method=Image.Quantize.MEDIANCUT).convert('RGB')
    result=backdrop(i);temp=Image.new('L',(W,H));pos=((W-size[0])//2,133-size[1]);temp.paste(mask,pos)
    outline=temp.filter(ImageFilter.MaxFilter(3))
    result.paste(INK,(0,0,W,H),outline)
    col=Image.new('RGB',size);pa=pal.load();out=col.load()
    for y in range(size[1]):
        for x in range(size[0]):
            c=pa[x,y];l=(c[0]*.28+c[1]*.57+c[2]*.15)/255
            c=tuple(round(max(0,min(255,(v-107)*1.11+115))) for v in c)
            # 冷色底墨、暖色壳面分版，保留原始网格上的铆钉高光。
            warm=max(0,min(1,(c[0]-c[2])/58))
            c=tuple(round(max(0,min(255,v+warm*k))) for v,k in zip(c,(15,1,-16)))
            c=mix(c,(26,39,59),max(0,.34-l*.6))
            if y>0 and x>0 and mask.getpixel((x,y)) and (not mask.getpixel((x,y-1)) or not mask.getpixel((x-1,y))):
                c=mix(c,(240,208,161),.29 if l>.35 else .12)
            if .28<l<.56 and (x+2*y)%9==0:c=mix(c,INK,.17)
            out[x,y]=c
    result.paste(col,pos,mask)
    return result.resize((400,320),Image.Resampling.NEAREST)
for stem,start,cols,rows in [('field-plates',0,4,8),('deep-plates',32,3,6)]:
    atlas=Image.new('RGB',(cols*400,rows*320))
    for j in range(cols*rows):atlas.paste(specimen(start+j),(j%cols*400,j//cols*320))
    atlas.save(OUT/(stem+'.webp'),lossless=True,method=6)
    print(stem,atlas.size,flush=True)
