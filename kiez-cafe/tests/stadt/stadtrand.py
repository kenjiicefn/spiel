"""City edge and depot lane: east gate, elevated railway, train, ground floor
bays and upstairs windows. Blender 4.3, millimetres, front looks to +z.
Run: KIEZ_OUT=/tmp/barista python stadtrand.py [names], then stadtrand_import.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
import formen
# Large structures seen from afar: chamfer only what is big enough to show it.
full=formen.finish
def coarse(o,c,r=0):
    full(o,c)
    if r>=12:
        mod=o.modifiers.new("Fase","BEVEL")
        mod.width=r*.001
        mod.segments=1
random.seed(21)
# "a4543b" becomes brickwork in the game, see mauer.gdshader.
brick,stone,iron,pane,copper,slate="a4543b","d9ccb2","26403c","4d6470","5d9483","3e4a52"
brass,dark,yellow,cream,warm,oak="c99b55","20282b","e6aa35","f3e6c8","ffd890","7a4a2c"
leaf=["5f7f35","7c9a45","46692f"]

def prism(outline,z0,z1,c,r=0):
    n=len(outline)
    pts=[v(x,y,z) for z in (z0,z1) for x,y in outline]
    faces=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    mesh=b.data.meshes.new("Prisma")
    mesh.from_pydata(pts,[],faces)
    o=b.data.objects.new("Prisma",mesh)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    finish(o,c,r)

def opening(x0,x1,top,cx,w,h,z0,z1,c,n=20):
    """Wall from x0 to x1 with one round arch of width w and crown height h."""
    r=w/2
    bow=[(cx+r*m.cos(a),h-r+r*m.sin(a)) for a in [m.pi*i/n for i in range(n+1)]]
    prism([(x0,0),(x0,top),(x1,top),(x1,0),(cx+r,0)]+bow+[(cx-r,0)],z0,z1,c)

def ring(cx,w,h,z0,z1,band,c,n=17,key=True):
    r=w/2
    for i in range(n):
        a0,a1=m.pi*i/n+.006,m.pi*(i+1)/n-.006
        far=band*1.35 if key and i==n//2 else band
        front=z1+(50 if key and i==n//2 else 0)
        q=[(cx+rr*m.cos(a),h-r+rr*m.sin(a)) for rr,a in ((r-20,a0),(r+far,a0),(r+far,a1),(r-20,a1))]
        prism(q,z0,front,c)

def both(f):
    for s in (-1,1): f(s)

def lancet(x,y,w,h,z,s):
    """Tall blind window with stone frame on face s."""
    box(x,y+h/2,z+s*10,w,h,40,pane,4)
    for dx in (-1,1): box(x+dx*(w/2+45),y+h/2,z+s*40,90,h+60,110,stone,10)
    box(x,y+h+60,z+s*50,w+260,130,150,stone,12)
    box(x,y-50,z+s*70,w+280,100,200,stone,12)
    box(x,y+h/2,z+s*36,40,h,30,dark,3)
    box(x,y+h*.62,z+s*36,w,40,30,dark,3)

def gate():
    d=2300
    opening(-4300,4300,9400,0,7600,6900,-d,d,brick,28)
    for s in (-1,1):
        ring(0,7600,6900,s*d-90 if s<0 else d-60,s*d+60 if s<0 else d+90,430,stone,23)
        box(0,7750,s*(d+60),8600,170,160,stone,20)
        box(0,9330,s*(d+90),8900,240,240,stone,30)
        for i in range(11): box(-4000+i*800,9110,s*(d+60),230,240,170,stone,14)
        for x in (-2500,2500): lancet(x,8000,560,860,s*d,s)
        # Clock between the windows.
        for rr,c,t in ((620,stone,60),(520,cream,95)):
            rod((0,8480,s*d),(0,8480,s*(d+t)),rr,c,48)
        for i in range(12):
            a=m.tau*i/12
            o=(430*m.sin(a),8480+430*m.cos(a))
            rod((o[0],o[1],s*(d+90)),(o[0],o[1],s*(d+112)),26 if i%3 else 42,dark,10)
        for a,l,w in ((-1.05,270,44),(.62,390,30)):
            prism([(-w/2*m.cos(a),8480+w/2*m.sin(a)),(w/2*m.cos(a),8480-w/2*m.sin(a)),(l*m.sin(a),8480+l*m.cos(a))],s*(d+95) if s>0 else -(d+125),s*(d+125) if s>0 else -(d+95),dark)
    # Battlements over the arch.
    for i in range(9):
        for s in (-1,1): box(-3600+i*900,9800,s*(d-120),520,720,330,brick,10); box(-3600+i*900,10190,s*(d-120),600,90,410,stone,16)
    for s in (-1,1):
        x=s*5450
        # Round tower with string courses, slit windows and a copper spire.
        lathe(x,0,0,[(0,0),(1560,0),(1560,900),(1430,1040),(1390,1050)],stone,40)
        lathe(x,1040,0,[(1390,0),(1390,10900)],brick,40)
        for y in (4300,7700,10700): lathe(x,y,0,[(1390,0),(1490,40),(1490,190),(1390,240)],stone,40)
        lathe(x,11700,0,[(1390,0),(1660,260),(1660,1250),(0,1250)],brick,40)
        lathe(x,11900,0,[(1640,0),(1730,40),(1730,150),(1640,190)],stone,40)
        lathe(x,12950,0,[(1660,0),(1830,40),(1830,170),(1500,420),(820,2300),(170,4700),(0,4900)],copper,40)
        for i in range(12):
            a=m.tau*(i+.5)/12
            rod((x+1530*m.sin(a),13360,1530*m.cos(a)),(x+170*m.sin(a),17640,170*m.cos(a)),34,"47796a",6)
        rod((x,17700,0),(x,18900,0),36,brass,10)
        lathe(x,18050,0,[(0,0),(170,90),(210,210),(170,330),(0,420)],brass,20)
        for y in (2100,5500,8900):
            for a in (0,m.pi,s*m.pi/2):
                o=(x+1395*m.sin(a),1395*m.cos(a))
                if a in (0,m.pi): box(o[0],y+500,o[1],330,1150,130,pane,8); [box(o[0]+dx*215,y+500,o[1],100,1250,210,stone,12) for dx in (-1,1)]; box(o[0],y+1140,o[1],560,130,240,stone,16); box(o[0],y-130,o[1],580,110,280,stone,16)
        for i in range(10):
            a=m.tau*i/10
            box(x+1500*m.sin(a),12330,1500*m.cos(a),300,560,300,pane,20)
        # Foot passage and end pier.
        o=s*7900
        opening(*sorted((s*6700,s*10400)),6300,o,2100,3900,-1700,1700,brick,18)
        for k in (-1,1):
            ring(o,2100,3900,k*1700-60 if k<0 else 1650,k*1700+50 if k<0 else 1760,260,stone,13)
            box(s*8550,6200,k*1760,3800,220,200,stone,24)
            box(s*8550,4650,k*1730,3700,130,120,stone,16)
            lancet(o,4870,520,900,k*1700,k)
        for i in range(5):
            for k in (-1,1): box(s*(6950+i*800),6640,k*1580,440,560,260,brick,10); box(s*(6950+i*800),6950,k*1580,510,80,330,stone,14)
        # Wrought lantern.
        for k in (-1,1):
            q=(s*4180,4650,k*2560)
            box(q[0],q[1]+520,k*2430,60,60,320,dark,8)
            box(q[0],q[1]+500,q[2],340,60,340,dark,14)
            box(q[0],q[1]+250,q[2],240,420,240,warm,10)
            for dx in (-1,1):
                for dz in (-1,1): box(q[0]+dx*130,q[1]+250,q[2]+dz*130,28,450,28,dark,4)
            box(q[0],q[1]+20,q[2],310,40,310,dark,10)
    save("Osttor")

def railway():
    """Runs along x, the road passes below between x=-8000 and 8000."""
    d=3000
    deck=5700
    for s in (-1,1):
        # Riveted plate girder with stiffeners.
        z=s*d
        box(0,deck+240,z,16600,1180,60,iron,8)
        for y in (deck-350,deck+830): box(0,y,z,16700,80,360,iron,12)
        for i in range(17):
            box(-8000+i*1000,deck+240,z+s*70,50,1100,120,iron,6)
        for i in range(56):
            for y in (deck-240,deck+720): rod((-8150+i*296,y,z+s*28),(-8150+i*296,y,z+s*58),24,iron,6)
        # Hartung columns on the kerbs.
        for x in (-4150,4150):
            lathe(x,0,z*.86,[(0,0),(330,0),(330,240),(240,320),(190,420),(150,900),(165,2500),(140,4400),(230,4560),(230,4700),(330,4860),(330,4990),(0,5000)],iron,20)
            lathe(x,1000,z*.86,[(155,0),(210,30),(210,90),(155,120)],brass,20)
            for k in (-1,1): tube([(x,4350,z*.86),(x+k*330,4700,z*.86),(x+k*900,5280,z*.86)],62,iron)
        # Railing on top.
        for i in range(34): box(-8250+i*500,deck+1350,z,36,960,36,iron,4)
        for y in (1330,1810): box(0,deck+y,z,16700,50,60,iron,8)
    for x in (-4150,4150): box(x,5120,0,420,260,5700,iron,14)
    for i in range(17): box(-8000+i*1000,deck-180,0,180,330,5900,"33504a",6)
    box(0,deck+40,0,16600,140,5900,"4a4d4c",0)
    # Masonry viaduct on both sides, shops below the arches.
    for s in (-1,1):
        for j in range(3):
            x=s*(8300+4100+j*8200)
            opening(x-4100,x+4100,deck+500,x,5900,4700,-d,d,brick,26)
            for k in (-1,1):
                ring(x,5900,4700,k*d-80 if k<0 else d-60,k*d+60 if k<0 else d+80,380,stone,19)
                box(x,deck+560,k*(d+70),8200,240,420,stone,26)
                box(x,deck+1050,k*(d-90),8200,900,280,brick,0)
                box(x,deck+1550,k*(d-90),8200,130,420,stone,20)
                box(x+s*4100,2700,k*(d+80),820,5400,190,brick,0)
                box(x+s*4100,5420,k*(d+100),960,200,260,stone,20)
                box(x+s*4100,220,k*(d+110),980,440,300,stone,24)
                # Glazed front with door, warm when seen from afar.
                z=k*(d-700)
                r=2950
                prism([(x-r,0),(x+r,0)]+[(x+r*m.cos(m.pi*i/20),4700-r+r*m.sin(m.pi*i/20)) for i in range(21)],z-30,z+30,[pane,warm,pane][j])
                box(x,1750+300,z+k*50,5900,110,90,dark,8)
                for i in range(-3,4): box(x+i*840,2300 if abs(i)<3 else 1700,z+k*50,70,4600 if abs(i)<2 else (3900 if abs(i)==2 else 3000),80,dark,6)
                box(x,260,z+k*60,5850,520,90,oak,10)
                box(x,2320,z+k*130,3600,420,70,["7c3b2c",iron,slate][j],14)
    # Track.
    for i in range(82):
        box(-32400+i*800,deck+170,0,260,130,2500,"5b4636",8)
    for s in (-1,1): box(0,deck+290,s*718,66000,140,70,steel,10)
    for i in range(5):
        x=-32000+i*16000
        for s in (-1,1): box(x,deck+2900,s*2700,130,4700,130,iron,12)
        box(x,deck+5200,0,130,150,5500,iron,12)
    rod((-33000,deck+4900,0),(33000,deck+4900,0),14,dark,6)
    save("Hochbahn")

def train():
    """One carriage, 13 metres along x, floor on the rails at y=0."""
    L=12600
    def hull(z,y0,y1,c,l=L): box(0,(y0+y1)/2,0,l,y1-y0,z*2,c,120)
    hull(1290,560,1500,yellow)
    hull(1270,1440,2560,dark)
    hull(1290,2480,2820,yellow)
    box(0,2900,0,L-160,260,2200,"b9b4a4",110)
    for x in (-3600,0,3600): box(x,3090,0,1700,200,1300,"8f8d82",50)
    box(0,1420,0,L+16,60,2606,cream,10)
    for s in (-1,1):
        z=s*1285
        for x in (-4700,-3300,-900,900,3300,4700):
            box(x,1990,z,1180,860,30,warm if abs(x)<4000 else "9fc0c4",60)
            box(x,2260,z+s*14,1120,34,18,dark,4)
        for x in (-2100,2100):
            for k in (-1,1):
                box(x+k*340,1590,z+s*12,640,1950,40,"f0b946",40)
                box(x+k*340,1980,z+s*26,440,900,24,"9fc0c4",50)
            box(x,1590,z+s*34,26,1950,12,dark,2)
        for x in (-4400,4400):
            box(x,470,z*.72,2700,220,120,dark,20)
            for k in (-1,1): rod((x+k*900,400,z*.5),(x+k*900,400,z*.64),400,"3a4043",28)
            for k in (-1,1): rod((x+k*900,400,z*.64),(x+k*900,400,z*.67),330,steel,28)
        # Cab ends.
        x=s*(L/2)
        for k in (-1,1):
            box(x+s*6,1980,k*620,40,860,1020,"9fc0c4",60)
            rod((x-s*20,1050,k*880),(x+s*50,1050,k*880),130,cream,24)
            rod((x-s*20,1050,k*560),(x+s*40,1050,k*560),75,"b13b2b",20)
        box(x+s*14,2640,0,40,230,1250,dark,20)
        box(x+s*30,2640,0,30,150,1100,warm,14)
        rod((x-s*100,560,0),(x+s*300,560,0),110,dark,16)
    for x in (-1200,1200):
        for k in (-1,1): rod((x,3000,k*520),(x*-.1,3900,k*520),26,dark,8)
    rod((0,3900,-800),(0,3900,800),40,dark,10)
    save("Bahnwagen")

def frame(w,h,c=stone,t=130):
    for s in (-1,1): box(s*(w/2+t/2),h/2,50,t,h,180,c,12)
    box(0,h+90,70,w+2*t+120,180,240,c,18)

def door():
    frame(1500,2560)
    box(0,2585,190,2000,60,420,slate,14)
    box(0,60,190,1700,120,420,stone,16)
    box(0,1330,10,1500,2420,40,dark,4)
    for s in (-1,1):
        x=s*365
        box(x,1180,44,690,2060,70,"2c5b50",10)
        box(x,1560,84,470,1080,20,pane,20)
        box(x,1560,96,24,1080,16,"2c5b50",3)
        for y in (330,740): box(x,y,86,470,330,26,"366d60",16)
        rod((s*70,1080,110),(s*70,1420,110),17,brass,12)
        for y in (1090,1410): rod((s*70,y,70),(s*70,y,112),13,brass,10)
    box(0,2390,44,1420,290,40,warm,10)
    for i in range(-3,4): box(i*200,2390,70,26,290,20,dark,3)
    # Bell panel, number plate, lamp, potted box trees.
    box(-890,1400,150,150,420,30,brass,10)
    for i in range(5): box(-890,1530-i*68,168,96,34,10,cream,4)
    box(890,1760,150,230,230,24,"284a7c",14)
    box(890,1760,164,150,30,8,cream,2); box(890,1700,164,150,30,8,cream,2)
    lathe(890,2060,235,[(0,0),(75,30),(100,120),(75,220),(0,250)],warm,20)
    box(890,2330,190,50,40,140,dark,6)
    save("Hauseingang")

def workshop():
    frame(1960,2560,"b9a88c")
    box(0,1230,-10,1960,2460,40,dark,4)
    for i in range(17): box(0,90+i*146,34,1930,138,46,"6d8487",20)
    for i in (9,10): 
        for x in (-660,-220,220,660): box(x,90+i*146,62,330,100,14,"b7d0d1",14)
    for s in (-1,1): box(s*955,1270,60,60,2420,90,dark,8)
    box(0,2480,70,1960,190,150,dark,20)
    box(0,150,86,420,50,60,brass,12)
    # Buffer stones, protective stripes, bulkhead lamp.
    for s in (-1,1):
        lathe(s*1000,0,250,[(0,0),(120,0),(120,360),(90,460),(0,500)],stone,20)
        for i in range(4): box(s*1050,300+i*170,148,120,80,12,yellow if i%2 else dark,2)
    box(0,2900,190,520,60,200,dark,12)
    lathe(0,2700,260,[(0,0),(110,30),(130,120),(60,190),(0,190)],warm,20)
    save("Werkstatttor")

def shop():
    # The bay stands proud of the wall so that the display has real depth.
    frame(1960,2440)
    for s in (-1,1): box(s*1045,1220,-105,130,2440,140,stone,0)
    box(0,2530,-105,2220,180,140,stone,0)
    box(0,1330,-120,1960,2150,30,"6a4a35",4)
    box(0,250,30,1960,500,120,"2c5b50",12)
    for x in (-640,0,640): box(x,250,96,560,340,20,"366d60",16)
    box(0,2350,30,1960,180,110,"2c5b50",10)
    for x in (-960,0,960): box(x,1400,40,60,1800,90,"2c5b50",8)
    box(0,1960,44,1960,50,80,"2c5b50",8)
    box(0,2262,-20,1800,24,60,warm,4)
    # Display: plants, crockery and hanging lamps instead of a printed picture.
    for y,z in ((520,-40),(1010,-70),(1480,-80)): box(0,y,z,1840,34,130 if y>600 else 170,oak,6)
    for i in range(7):
        x=-780+i*260
        lathe(x,538,-30,[(0,0),(50,0),(74,130),(80,130),(80,150),(60,150),(0,140)],[brass,"b85d3f",cream][i%3],18)
        for k in range(9):
            a=k*2.4
            tube([(x,680,-30),(x+50*m.cos(a),800,-30+28*m.sin(a)),(x+105*m.cos(a),760+k*15,-30+45*m.sin(a))],9,leaf[k%3])
        if i%2: lathe(x,1028,-70,[(0,0),(44,0),(60,30),(66,120),(60,120),(52,30),(0,20)],["e8dcc0","5d8f86","c65f45"][i%3],18)
        else: box(x,1140,-70,150,220,90,["2f5d73","c98f3d","8b3a2c"][i%3],8)
        lathe(x,1498,-80,[(0,0),(56,0),(56,150),(40,180),(40,210),(0,210)],["d9b46d","6d8f55","efe3c9"][(i+1)%3],18)
    # Fabric awning in folded strips.
    for i in range(12):
        x=-1100+i*200
        c="efe2c2" if i%2 else "a94e37"
        prism_side=[(2560,60),(2590,60),(2240,1010),(2210,1000)]
        pts=[v(xx,y,z) for xx in (x,x+200) for y,z in prism_side]
        mesh=b.data.meshes.new("Stoff"); mesh.from_pydata(pts,[],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
        o=b.data.objects.new("Stoff",mesh); b.context.collection.objects.link(o); b.context.view_layer.objects.active=o; finish(o,c)
        box(x+100,2130,1004,196,170,14,c,6)
    for s in (-1,1): rod((s*1080,2050,60),(s*1080,2215,985),12,dark,8)
    save("Ladenbucht")

def window(name,curtain,shutters):
    w,h=1100,1620
    box(0,h/2,-30,w,h,30,pane,4)
    for s in (-1,1):
        box(s*(w/2+60),h/2,40,120,h,150,stone,10)
        box(s*(w/2-28),h/2,10,56,h,60,cream,5)
        if curtain:
            for i in range(4): box(s*(w/2-90-i*52),h/2,-8,46,h-80,18+8*(i%2),curtain,8)
        if shutters:
            box(s*(w/2+320),h/2,60,420,h-30,50,shutters,8)
            for i in range(13): box(s*(w/2+320),130+i*113,92,330,70,22,shutters,6)
    box(0,h/2,14,56,h,60,cream,5)
    for y in (28,h-28,h*.68): box(0,y,14,w-60,50,56,cream,5)
    box(0,h+75,60,w+380,150,210,stone,16)
    box(0,h+80,110,190,200,210,stone,16)
    box(0,-45,90,w+360,90,270,stone,16)
    save(name)

def bed():
    """Raised street bed, 1110 x 690, with lavender, grasses and box balls."""
    w,d=1110,690
    for s in (-1,1):
        for i in range(4):
            box(0,62+i*124,s*(d/2-16),w,114,32,"8d5a36",8)
            box(s*(w/2-16),62+i*124,0,32,114,d-64,"8d5a36",8)
        for k in (-1,1): box(s*(w/2-46),250,k*(d/2-46),70,500,70,"26403c",8)
    for s in (-1,1): box(0,512,s*(d/2-24),w+40,36,76,"26403c",10); box(s*(w/2-24),512,0,76,36,d-60,"26403c",10)
    box(0,455,0,w-70,40,d-70,"3b2a20",0)
    for x,z,r in ((-330,90,150),(350,-90,170),(60,170,105)):
        profile=[(0,-r*.75)]+[(r*m.sin(m.pi*(.2+.8*i/9)),-r*m.cos(m.pi*(.2+.8*i/9))) for i in range(9)]+[(0,r)]
        lathe(x,475+r*.75,z,profile,"4f7440",18)
        for i in range(70):
            a=i*2.4; u=1-1.6*i/70; q=m.sqrt(max(0,1-u*u))
            p=(x+r*q*m.cos(a),475+r*.75+r*u,z+r*q*m.sin(a))
            rod(p,(p[0]+22*q*m.cos(a),p[1]+22*u,p[2]+22*q*m.sin(a)),13,leaf[i%3],5)
    for i in range(46):
        x,z=random.uniform(-130,240),random.uniform(-270,30)
        h=random.randint(210,360); dx,dz=random.uniform(-70,70),random.uniform(-60,60)
        rod((x,470,z),(x+dx,470+h,z+dz),4,"6f8a52",5)
        rod((x+dx*.8,470+h*.8,z+dz*.8),(x+dx*1.15,470+h*1.15,z+dz*1.15),13,["7b62a8","9279bd","65508f"][i%3],6)
    for i in range(34):
        a=i*2.4; x,z=-380+40*m.cos(a),-170+40*m.sin(a)
        tube([(x,470,z),(x+60*m.cos(a),760+i*3,z+50*m.sin(a)),(x+170*m.cos(a),740+i*4,z+110*m.sin(a))],5,["a9b765","c3bf7a","8a9c4d"][i%3])
    save("Hochbeet")

jobs={"Hochbeet":bed,"Osttor":gate,"Hochbahn":railway,"Bahnwagen":train,"Hauseingang":door,"Werkstatttor":workshop,"Ladenbucht":shop,
 "Fensterhell":lambda:window("Fensterhell","eadfc6",None),"Fensterladen":lambda:window("Fensterladen",None,"35614f")}
for name in sys.argv[1:] or jobs:
    formen.finish=finish=coarse if name in ("Hochbeet","Osttor","Hochbahn","Bahnwagen") else full
    jobs[name]()
