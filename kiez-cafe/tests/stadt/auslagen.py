"""One display per trade for the shop fronts on the main street.
Blender 4.3, millimetres, 2100 x 2380, back wall z=0, glass at z=250.
Run: KIEZ_OUT=/tmp/barista python auslagen.py [names], then auslagen_import.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
random.seed(33)
warm,oak,dark,cream,brass="ffd890","7a4a2c","20282b","f3e6c8","c99b55"
pal=["2f5d73","c98f3d","8b3a2c","5d8f86","e8dcc0","6d8f55"]
leaf=["5f7f35","7c9a45","46692f"]

def case(back,base):
    box(0,1190,8,2100,2380,16,back,0)
    box(0,190,130,2100,380,240,base,8)
    box(0,390,130,2100,28,250,oak,5)
    box(0,2350,130,2100,60,240,dark,4)
    box(0,2312,130,1960,16,120,warm,4)
    for s in (-1,1): box(s*1030,1190,130,40,2380,240,dark,4)
    box(0,1370,250,2040,1960,6,glass,0)

def shelf(y,z=95,d=170): box(0,y,z,1980,26,d,oak,4)

def paper():
    case("d8c5a0","274b63")
    for y in (900,1420): shelf(y)
    for i in range(11):
        c=random.choice(pal); x=-880+i*176
        h=random.randint(190,300)
        box(x,404+h/2,110,130,h,34,c,5); box(x,404+h*.68,129,84,h*.2,4,cream,1)
        for k in range(random.randint(2,5)): box(x,924+k*24,95,140,20,120,random.choice(pal),4)
    for i in range(5):
        x=-800+i*400
        lathe(x,1433,95,[(0,0),(52,0),(56,120),(48,120),(46,8),(0,8)],pal[i],18)
        for k in range(6):
            a=k*1.05
            q=(x+30*m.cos(a),1445,95+30*m.sin(a)); w=(x+64*m.cos(a),1660+k*8,95+50*m.sin(a))
            rod(q,w,7,random.choice(pal),8)
        box(x+190,1530,60,190,170,12,cream,4); box(x+190,1530,68,140,16,4,pal[i],1)
    save("AuslagePapier")

def lamps():
    case("2d3f43","5b3a2a")
    for i,(x,h) in enumerate(((-720,520),(-240,800),(260,610),(730,900))):
        rod((x,2300,130),(x,2300-h,130),7,brass,8)
        c=pal[(i*2+1)%6]
        lathe(x,2300-h-210,130,[(0,150),(150,0),(160,0),(96,130),(34,210),(0,220)] if i%2 else [(30,220),(110,180),(140,90),(130,0),(120,0),(128,90),(98,170),(0,205)],c,28)
        lathe(x,2300-h-190,130,[(0,0),(40,20),(52,60),(36,100),(0,112)],warm,18)
    # Lounge chair and side table.
    box(-420,560,130,560,120,200,"b8562f",40); box(-420,790,60,560,420,70,"b8562f",40)
    for s in (-1,1): box(-420+s*290,640,130,50,260,190,oak,12)
    rod((330,404,130),(330,720,130),16,brass,12); lathe(330,720,130,[(0,0),(210,0),(210,24),(0,24)],oak,32)
    lathe(330,744,130,[(0,0),(50,0),(66,70),(40,150),(30,220),(38,240),(0,240)],"e8dcc0",22)
    for k in range(7): tube([(330,980,130),(330+60*m.cos(k*2.4),1130,130+30*m.sin(k*2.4)),(330+190*m.cos(k*2.4),1180+k*18,130+50*m.sin(k*2.4))],8,leaf[k%3])
    save("AuslageLampen")

def tools():
    case("8a6b48","36464a")
    for i in range(9):
        for k in range(12): rod((-880+i*220,900+k*120,14),(-880+i*220,900+k*120,20),9,"4d3724",6)
    for i,x in enumerate((-820,-600,-380)):
        l=[520,430,560][i]
        rod((x,1500-l/2,40),(x,1500+l/2,40),20,[oak,"a8452f",oak][i],10)
        box(x,1500+l/2,46,[190,60,150][i],60,56,steel,10)
    for i in range(6):
        x=-120+i*105; r=150+i*24
        rod((x,1900-r,34),(x,1900,34),13,steel,10); rod((x,1900,28),(x,1900,42),30,steel,12); rod((x,1900-r,28),(x,1900-r,42),25,steel,12)
    # Saw, tool boxes, paint tins.
    mesh=b.data.meshes.new("Blatt"); q=[(-120,1240),(520,1330),(520,1400),(-120,1450)]
    mesh.from_pydata([v(x,y,z) for z in (30,36) for x,y in q],[],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    o=b.data.objects.new("Blatt",mesh); b.context.collection.objects.link(o); b.context.view_layer.objects.active=o; finish(o,steel)
    box(-190,1345,36,170,230,40,oak,26)
    for i,x in enumerate((-650,60)):
        box(x,540,130,480,250,190,["a8452f","2f5d73"][i],16); box(x,672,130,496,40,200,dark,8)
        rod((x-130,780,130),(x+130,780,130),14,steel,10); [rod((x+s*130,690,130),(x+s*130,780,130),10,steel,8) for s in (-1,1)]
    for i in range(4):
        x=520+(i%2)*220+(90 if i>1 else 0)*(i==2); y=404+(i//2)*176
        if i==3: continue
        lathe(x,y,130,[(0,0),(86,0),(86,166),(78,172),(0,168)],["e0ad3c","5d8f86","c65f45"][i],24)
    save("AuslageWerkzeug")

def picture(x,y,w,h,kind,z=36):
    box(x,y,z,w+70,h+70,30,brass if kind%2 else oak,8); box(x,y,z+16,w,h,8,cream,0)
    f=z+22
    if kind%3==0:
        box(x,y-h*.22,f,w,h*.5,4,"5d8f86",0); rod((x+w*.14,y+h*.2,f-2),(x+w*.14,y+h*.2,f+4),w*.18,"d9643b",28); box(x,y-h*.36,f+3,w,h*.2,4,"274b45",0)
    elif kind%3==1:
        for i in range(4): box(x-w*.3+i*w*.2,y+random.uniform(-.1,.1)*h,f+i,w*.24,h*random.uniform(.4,.8),4,pal[(i+kind)%6],0)
    else:
        for r,c in ((.38,"2f5d73"),(.27,"e0ad3c"),(.15,"a8452f")): rod((x,y,f-2),(x,y,f+4+(.4-r)*20),min(w,h)*r,c,30)

def art():
    case("e6dcc6","3a2f2a")
    picture(-560,1560,700,900,0); picture(300,1720,560,560,1); picture(780,1240,330,430,5); picture(180,1090,420,330,3)
    # Easel with brushes in front.
    for s in (-1,1): rod((-620+s*170,404,190),(-620+s*30,1010,120),14,oak,8)
    lathe(620,404,140,[(0,0),(60,0),(66,150),(56,150),(52,8),(0,8)],"5d8f86",20)
    for k in range(8): rod((620+20*m.cos(k),420,140),(620+90*m.cos(k*.8),700+k*12,140+40*m.sin(k)),6,random.choice([oak,brass]),8)
    for k in range(6): lathe(-120+k*110,404,150,[(0,0),(34,0),(34,90),(14,104),(14,130),(0,130)],pal[k],14)
    save("AuslageBilder")

def lobby():
    case("5a2b2c","3a2a24")
    for s in (-1,1):
        for i in range(9): box(s*(960-i*34),1340,40+24*(i%2),30,1900,40,"a33c36",14)
        tube([(s*990,1500,110),(s*820,1290,120),(s*690,1480,110)],22,brass)
    # Chandelier.
    rod((0,2300,130),(0,1950,130),10,brass,10)
    lathe(0,1890,130,[(0,0),(46,20),(56,60),(20,110),(0,120)],brass,20)
    for k in range(8):
        a=m.tau*k/8; x,z=300*m.cos(a),70*m.sin(a)
        tube([(0,1930,130),(x*.6,1850,130+z*.6),(x,1930,130+z)],9,brass)
        lathe(x,1935,130+z,[(0,0),(22,8),(28,40),(14,86),(0,96)],warm,12)
    # Reception with bell, keys and flowers.
    box(0,650,110,1100,500,160,oak,14); box(0,910,120,1180,36,200,"efe3cf",10)
    for i in range(5): box(-420+i*210,650,196,150,360,14,"8d5a36",10)
    lathe(-330,928,140,[(0,0),(60,0),(60,10),(54,40),(20,64),(0,66)],brass,22)
    lathe(300,928,130,[(0,0),(46,0),(64,80),(38,160),(46,180),(0,180)],"5d8f86",20)
    for k in range(9): rod((300,1090,130),(300+130*m.cos(k*2.4),1250+k*9,130+50*m.sin(k*2.4)),6,leaf[k%3],6); lathe(300+130*m.cos(k*2.4),1240+k*9,130+50*m.sin(k*2.4),[(0,0),(34,16),(38,40),(0,52)],["f0c8b8","e8dcc0","d9643b"][k%3],10)
    save("AuslageLobby")

def fashion():
    case("cdb8a0","2c3a3e")
    for i,(x,c,sk) in enumerate(((-620,"a8452f","2c3a3e"),(20,"2f5d73","e0ad3c"),(650,"6d8f55",None))):
        rod((x,404,120),(x,1050,120),14,brass,10); lathe(x,404,120,[(0,0),(130,0),(130,16),(0,20)],dark,24)
        lathe(x,1190,120,[(0,0),(130,6),(118,120),(150,300),(168,410),(120,470),(48,500),(44,560),(0,566)],cream,24)
        # Coat with collar, sleeves and hem.
        lathe(x,1010 if sk is None else 1170,120,[(210 if sk is None else 158,0),(200 if sk is None else 150,20),(136,330 if sk is None else 170),(168,560 if sk is None else 400),(184,600 if sk is None else 440),(90,680 if sk is None else 520)],c,26)
        for s in (-1,1): tube([(x+s*150,1600,120),(x+s*236,1400,130),(x+s*220,1150,150)],46,c)
        if sk: lathe(x,860,120,[(230,0),(224,10),(140,330),(0,330)],sk,26)
        lathe(x,1660,120,[(70,0),(92,20),(80,60),(50,50)],pal[(i*2+1)%6],20)
        for k in range(4): lathe(x,1250+k*85,266,[(0,0),(10,2),(10,12),(0,14)],brass,8) if False else None
    rod((-960,2080,110),(960,2080,110),12,brass,10)
    save("AuslageMode")

def parcels():
    case("e0b83c","274b63")
    for y in (920,1450): shelf(y)
    for row,y in enumerate((404,933,1463)):
        x=-930
        while x<800:
            w=random.randint(190,390); h=random.randint(170,400)
            box(x+w/2,y+h/2,100,w-22,h,150,random.choice(["b98d59","a97c4b","c79f6c"]),6)
            box(x+w/2,y+h/2,177,44,h-2,5,"dcc8a0",0)
            box(x+w*.7,y+h*.68,178,w*.3,h*.22,6,"fbf6e8",1)
            x+=w
    # Post horn.
    rod((600,1980,30),(600,1980,40),170,"274b63",36)
    tube([(520,1980,54),(560,2040,54),(650,2020,54),(650,1930,54),(560,1920,54),(520,1980,54)],16,"f2c84c")
    lathe(700,1950,54,[(16,0),(20,40),(60,80),(52,80),(0,40)],"f2c84c",16)
    save("AuslagePakete")

def cinema():
    case("3d1f25","20282b")
    for i,x in enumerate((-660,0,660)):
        box(x,1370,34,560,1240,30,brass,10); box(x,1370,52,500,1180,10,["274b63","a8452f","2c5b50"][i],0)
        if i==0: rod((x,1500,54),(x,1500,62),170,"f0d58c",36); box(x,1010,62,420,60,6,cream,0); box(x,920,62,300,30,6,cream,0); [box(x-140+k*95,1210+((k*37)%90),62,70,240+((k*53)%160),8,"14252f",0) for k in range(4)]
        if i==1:
            for k in range(9): a=m.tau*k/9; rod((x,1480,60),(x+190*m.cos(a),1480+190*m.sin(a),60),14,"f0d58c",8)
            rod((x,1480,56),(x,1480,72),86,cream,30); box(x,1010,62,380,70,6,cream,0)
        if i==2:
            for k in range(3): rod((x-120+k*120,1420,58),(x-120+k*120,1640-k*60,58),46,["d9643b",cream,"e0ad3c"][k],20)
            box(x,1010,62,400,50,6,cream,0); box(x,930,62,260,30,6,cream,0)
        for k in range(8):
            for y in (790,1950): lathe(x-245+k*70,y,60,[(0,0),(16,8),(16,24),(0,32)],warm,10)
    # Popcorn and film reels.
    for x in (-300,320):
        rod((x,590,150),(x,590,180),180,steel,36)
        for k in range(5): a=m.tau*k/5; rod((x+100*m.cos(a),590+100*m.sin(a),176),(x+100*m.cos(a),590+100*m.sin(a),186),44,dark,18)
    lathe(0,404,140,[(0,0),(90,0),(130,260),(0,260)],"a8452f",20)
    for k in range(34): a=k*2.4; r=18*m.sqrt(k); lathe(r*m.cos(a),650+random.randint(0,34),140+r*.8*m.sin(a),[(0,0),(26,10),(28,34),(0,48)],"f7e3a6",7)
    save("AuslageKino")

def bikes():
    case("b9c4bd","26403c")
    def bike(x,y,c):
        for s in (-1,1):
            w=x+s*420
            tube([(w+290*m.cos(m.tau*i/12),y+290*m.sin(m.tau*i/12),120) for i in range(13)],20,dark)
            tube([(w+266*m.cos(m.tau*i/12),y+266*m.sin(m.tau*i/12),120) for i in range(13)],8,steel)
            for k in range(14): a=m.tau*k/14; rod((w,y,120),(w+262*m.cos(a),y+262*m.sin(a),120),2.4,steel,4)
            rod((w,y,90),(w,y,150),26,steel,14)
        seat,head,ped=(x-160,y+470,120),(x+290,y+490,120),(x-60,y-20,120)
        for a,d in ((seat,ped),(ped,(x-420,y,120)),((x-420,y,120),seat),(seat,head),(ped,head),(head,(x+420,y,120))): rod(a,d,17,c,14)
        rod(head,(x+275,y+610,120),13,steel,10); tube([(x+275,y+610,60),(x+330,y+640,40),(x+240,y+620,20)],13,dark); tube([(x+275,y+610,180),(x+330,y+640,200),(x+240,y+620,220)],13,dark)
        rod(seat,(x-180,y+560,120),12,steel,10); box(x-180,y+580,120,220,44,110,oak,20)
        rod((x-60,y-20,140),(x-60,y-20,152),78,steel,26)
    bike(0,710,"c65f45"); bike(0,1610,"2f8078")
    for s in (-1,1): rod((s*420,2300,60),(s*420,1900,110),5,steel,6)
    save("AuslageRad")

def produce():
    case("cfc0a0","3c5a34")
    for j,(y,z) in enumerate(((560,150),(960,110),(1360,80))):
        for i in range(4):
            x=-740+i*494
            box(x,y,z,470,130,190,"b98d59",6); box(x,y+6,z,440,132,160,"4d3724",0)
            c=["c8452f","e0903a","7c9a45","e4c04a","7b3f63","8fae4e"][(i+j*2)%6]
            for k in range(15): lathe(x-180+(k%5)*90,y+66+(k//10)*30,z-50+((k//5)%2)*80,[(0,0),(36,12),(46,42),(34,76),(0,86)],c,12)
    for i in range(5):
        x=-760+i*380
        rod((x,2300,120),(x,2120,120),5,oak,6)
        for k in range(7): lathe(x+30*m.cos(k*2.4),1880+k*32,120+26*m.sin(k*2.4),[(0,0),(28,14),(30,44),(0,64)],["efe3cf","a8452f"][i%2],10)
    save("AuslageMarkt")

def hall():
    case("dcd2ba","6a5136")
    for s in (-1,1):
        for i in range(7): box(s*(960-i*40),1340,40+20*(i%2),34,1900,36,"efe3cf",14)
        rod((s*430,404,120),(s*430,2050,120),14,brass,10); lathe(s*430,2050,120,[(0,0),(30,30),(0,80)],brass,14)
        for k,c in enumerate(("274b63","e8dcc0","a8452f")): tube([(s*430,1990-k*160,120),(s*430-s*170,1900-k*160,150),(s*430-s*250,1690-k*170,130)],62,c)
    # City model on a plinth.
    box(0,480,130,900,150,220,oak,12)
    for i in range(12):
        x=-370+i*68; h=90+((i*47)%130)
        box(x,556+h/2,110+((i*31)%50),58,h,60,["c98f3d","b85d3f","e8dcc0"][i%3],3); 
        if i%2: lathe(x,556+h,110+((i*31)%50),[(42,0),(0,60)],"3e4a52",4)
    save("AuslageRathaus")

def books():
    case("6a4a35","2c3a3e")
    for y in (860,1300,1740): shelf(y,80,140)
    for y in (404,873,1313,1753):
        x=-960
        while x<930:
            if random.random()<.12:
                w=150; box(x+w/2,y+120,110,w,230,30,random.choice(pal),4); box(x+w/2,y+170,127,w*.6,36,4,cream,1); x+=w+24; continue
            w=random.randint(26,52); h=random.randint(210,320)
            box(x+w/2,y+h/2,80,w-3,h,130,random.choice(pal+["a8452f","394b52"]),3)
            if random.random()<.5: box(x+w/2,y+h*.75,146,w-8,14,3,brass,0)
            x+=w
    save("AuslageBuch")

def records():
    case("33454a","5b3a2a")
    for i in range(3):
        for k in range(5):
            x=-790+k*395; y=1960-i*430; c=pal[(i*2+k)%6]
            box(x,y,30,330,330,14,c,3)
            if (i+k)%3==0: rod((x,y,38),(x,y,43),110,cream,28); rod((x,y,42),(x,y,46),54,dark,24)
            elif (i+k)%3==1: [box(x-90+q*60,y,40,30,200-q*30,6,cream,0) for q in range(4)]
            else: box(x,y+60,40,240,50,6,cream,0); rod((x,y-60,38),(x,y-60,43),70,brass,24)
    # Turntable and crates in front.
    box(-420,470,140,520,120,200,oak,14); rod((-480,530,140),(-480,546,140),88,dark,36); rod((-480,546,140),(-480,549,140),30,"a8452f",24)
    tube([(-250,560,90),(-270,600,110),(-420,570,170)],9,steel)
    for x in (180,640):
        box(x,500,140,380,190,190,"b98d59",8)
        for k in range(9): box(x-150+k*37,640,140,26,170,170,random.choice(pal),2)
    save("AuslagePlatten")

def flowers():
    case("dfe0cc","3c5a34")
    for y,z in ((760,80),(1240,70)): shelf(y,z,140)
    for row,(y,z,r) in enumerate(((404,150,86),(773,80,62),(1253,70,58))):
        n=(7,9,9)[row]
        for i in range(n):
            x=-900+i*1800/(n-1); h=r*2
            lathe(x,y,z,[(0,0),(r*.66,0),(r*.92,h),(r*.8,h),(0,h*.9)],["b85d3f","5d8f86",cream][(i+row)%3],16)
            c=["d9576a","f0c24b","f6ebd6","b86bb0","e8833a"][(i*2+row)%5]
            for k in range(11 if row==0 else 7):
                a=k*2.4; q=(x+r*.9*m.sqrt(k/9)*m.cos(a),y+h+r*1.5+(k*37)%60,z+r*.6*m.sqrt(k/9)*m.sin(a))
                rod((x,y+h*.9,z),q,4,leaf[k%3],5)
                lathe(q[0],q[1]-10,q[2],[(0,0),(26,10),(34,30),(18,40),(0,30)],c,8)
                if k%2: tube([(x,y+h,z),(q[0]+20,y+h+r,q[2]+20),(q[0]+50*m.cos(a),y+h+r*.8,q[2]+26)],8,leaf[(k+1)%3])
    for x in (-700,0,700):
        rod((x,2300,130),(x,2090,130),4,oak,6)
        lathe(x,1960,130,[(0,0),(80,20),(110,110),(100,120),(0,100)],"8d5a36",18)
        for k in range(12): a=k*.52; tube([(x,2070,130),(x+120*m.cos(a),2060,130+60*m.sin(a)),(x+150*m.cos(a),1800-(k*53)%160,130+70*m.sin(a))],8,leaf[k%3])
    save("AuslageBlumen")

jobs=dict(Buch=books,Platten=records,Blumen=flowers,Papier=paper,Lampen=lamps,Werkzeug=tools,Bilder=art,Lobby=lobby,Mode=fashion,Pakete=parcels,Kino=cinema,Rad=bikes,Markt=produce,Rathaus=hall)
for name in sys.argv[1:] or jobs: jobs[name]()
