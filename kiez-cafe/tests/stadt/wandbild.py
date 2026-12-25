"""Painted gable at the depot lane, 1200 x 1200 for a 12 x 12 metre wall.
Run: python wandbild.py out.png (Pillow)."""
import sys, os, math as m, random
from PIL import Image, ImageDraw, ImageFont
random.seed(4)
K=2; N=1200*K
im=Image.new("RGB",(N,N),"#1f4a47"); d=ImageDraw.Draw(im)
P=lambda pts:[(x*K,y*K) for x,y in pts]
def disc(x,y,r,c,ry=None):
    ry=ry or r; d.ellipse([(x-r)*K,(y-ry)*K,(x+r)*K,(y+ry)*K],fill=c)
# Sunrise with broad rays.
cx,cy=600,560
for i in range(24):
    a=m.tau*i/24
    d.polygon(P([(cx,cy),(cx+1400*m.cos(a),cy+1400*m.sin(a)),(cx+1400*m.cos(a+m.tau/48),cy+1400*m.sin(a+m.tau/48))]),fill="#285a54")
for r,c in ((430,"#d9853b"),(372,"#e9a546"),(310,"#f4c66a")): disc(cx,cy,r,c)
# Roofline of the quarter.
x=0
while x<1200:
    w=random.randint(84,132); h=random.randint(150,290)
    c=random.choice(["#8d4534","#a65a3c","#6d3a33","#b9764a"])
    d.rectangle([x*K,(860-h)*K,(x+w)*K,1000*K],fill=c)
    if random.random()<.6: d.polygon(P([(x-6,860-h),(x+w/2,800-h),(x+w+6,860-h)]),fill="#33474d")
    else: d.rectangle([(x-4)*K,(850-h)*K,(x+w+4)*K,(864-h)*K],fill="#ecd9b0")
    for i in range(int(w//30)):
        for j in range(int(h//48)):
            d.rectangle([(x+10+i*30)*K,(880-h+j*48)*K,(x+26+i*30)*K,(908-h+j*48)*K],fill="#f7d98c" if random.random()<.45 else "#2f4a50")
    x+=w
# Cup, saucer and coffee surface.
disc(600,936,360,"#dcc9a0",50); disc(600,926,342,"#f6ebd0",42)
d.arc([775*K,590*K,975*K,815*K],-100,120,fill="#f6ebd0",width=46*K)
left=[(338,560),(346,650),(372,745),(420,835),(478,900)]
d.polygon(P(left+[(1200-a,y) for a,y in left[::-1]]),fill="#f6ebd0")
d.polygon(P([(720,560),(862,560),(854,650),(828,745),(780,835),(722,900),(660,900),(706,760)]),fill="#e3d0a6")
disc(600,560,262,"#fff7e2",50); disc(600,562,238,"#5b3020",40)
# Linden leaf poured into the crema.
d.polygon(P([(600,530),(690,548),(716,566),(664,586),(600,598),(536,586),(484,566),(510,548)]),fill="#e7bb7f")
d.line(P([(600,532),(600,598)]),fill="#5b3020",width=5*K)
for s in (-1,1):
    for q in (548,564,580): d.line(P([(600,q+6),(600+s*64,q-4)]),fill="#5b3020",width=4*K)
# Steam as three ribbons.
for x0,h,c in ((500,300,"#f6ebd0"),(600,380,"#fff7e2"),(700,300,"#f6ebd0")):
    a=[];q=[]
    for i in range(61):
        t=i/60; w=21*m.sin(m.pi*t)**.7+1
        x=x0+38*m.sin(t*7+x0); y=505-h*t
        a.append((x-w,y)); q.append((x+w,y))
    d.polygon(P(a+q[::-1]),fill=c)
# Linden branches at both sides.
def leaf(x,y,a,s,c):
    pts=[]
    for i in range(25):
        t=i/24*m.tau; r=s*(1-.55*m.sin(t/2)**6)
        px,py=r*.62*m.sin(t),-r*m.cos(t)
        pts.append((x+px*m.cos(a)-py*m.sin(a),y+px*m.sin(a)+py*m.cos(a)))
    d.polygon(P(pts),fill=c)
    d.line(P([(x-s*.9*m.sin(a)*-1,y-s*.9*m.cos(a)),(x-s*.38*m.sin(a),y+s*.38*m.cos(a))]),fill="#24453c",width=3*K)
for s in (-1,1):
    for i in range(26):
        t=i/25
        x=600+s*(560-150*m.sin(t*3)); y=60+t*620
        leaf(x+random.randint(-36,36),y,random.uniform(-1.3,1.3)+s*.8,random.randint(38,60),random.choice(["#7fa04a","#a5b84e","#567d43","#c9c65d"]))
# Lettering on a ribbon.
d.polygon(P([(90,1000),(1110,1000),(1150,1068),(1110,1136),(90,1136),(50,1068)]),fill="#a8442f")
d.line(P([(104,1016),(1096,1016)]),fill="#f3cf86",width=5*K); d.line(P([(104,1120),(1096,1120)]),fill="#f3cf86",width=5*K)
f=ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../projekt/fonts/fredoka.ttf"),96*K)
d.text((600*K,1066*K),"LINDENVIERTEL",font=f,fill="#fff3d6",anchor="mm")
im.resize((1200,1200),Image.LANCZOS).save(sys.argv[1])
