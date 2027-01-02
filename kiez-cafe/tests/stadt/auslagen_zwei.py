"""A second display for every trade, so that the four windows of a shop differ.
Measures, frame and helpers of auslagen.py.
Run: KIEZ_OUT=/tmp/barista python auslagen_zwei.py [names], then auslagen_import.gd -- Buch2 ..."""
import sys
names=sys.argv[1:]
from auslagen import *
random.seed(71)
# Behind glass small parts do without a chamfer, which saves most of the triangles.
import formen
def box(x,y,z,w,h,d,c,r=2): formen.box(x,y,z,w,h,d,c,r if min(w,h,d)>45 and r>3 else 0)
red,blue,green,gold,steel2="a8452f","2f5d73","6d8f55","e0ad3c","aab4b2"
def prism(points,z0,z1,c):
    """Flat shape between two depths."""
    n=len(points); verts=[v(x,y,z) for z in (z0,z1) for x,y in points]
    faces=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    mesh=b.data.meshes.new("Form"); mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new("Form",mesh); b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o; o.select_set(True)
    b.ops.object.mode_set(mode="EDIT"); b.ops.mesh.select_all(action="SELECT"); b.ops.mesh.normals_make_consistent(inside=False); b.ops.object.mode_set(mode="OBJECT")
    finish(o,c)
def pot(x,y,z,r,h,c,n=18): lathe(x,y,z,[(0,0),(r*.66,0),(r,h),(r*.86,h),(0,h*.9)],c,n)
def vase(x,y,z,s,c): lathe(x,y,z,[(0,0),(40*s,0),(70*s,70*s),(62*s,130*s),(24*s,190*s),(34*s,220*s),(0,214*s)],c,20)
def plinth(x,z,w,h,c="e8dcc0"): box(x,404+h/2,z,w,h,w*.8 if w<240 else 170,c,6)
def sign(word_y,c,lines=(300,200),x=0,w=520,h=300):
    """Card without readable words: a coloured field and bars."""
    box(x,word_y,60,w,h,14,cream,6); box(x,word_y+h*.2,68,w*.8,h*.3,4,c,1)
    for i,l in enumerate(lines): box(x,word_y-h*.1-i*h*.18,68,l,h*.07,4,dark,0)
def frame(x,y,z,w,h,c,inner): box(x,y,z,w,h,18,c,4); box(x,y,z+10,w-46,h-46,4,inner,0)

def fashion2():
    case("b9a78c","2c3a3e",True)
    # Rail with shirts, shelf with bags, shoes on plinths.
    rod((-960,1960,120),(140,1960,120),13,brass,10)
    for s in (-930,110): rod((s,404,120),(s,1960,120),13,brass,10)
    for i in range(8):
        x=-840+i*122; c=[cream,red,blue,gold,green,"394b52","d98fa0","5d8f86"][i]
        tube([(x,1960,120),(x,1925,120)],6,brass); box(x,1905,120,34,16,150,oak,6)
        box(x,1610,120,40,580,178,c,14); box(x+2,1700,212,30,240,26,c,10)
        for k in range(4): box(x,1790-k*90,211,12,10,6,brass,2)
    for i,c in enumerate((red,gold,blue)):
        y=(720,1160,1600)[i]; box(630,y,95,640,26,170,oak,4)
        for q in range(2):
            x=480+q*300; d=[c,"5b3a2a"][q]
            lathe(x,y+13,110,[(0,0),(104,0),(112,20),(92,170),(84,176),(0,176)],d,22); tube([(x-56,y+180,110),(x-40,y+270,110),(x+40,y+270,110),(x+56,y+180,110)],9,"5b3a2a"); box(x,y+120,212,34,34,8,brass,4)
    for i,x in enumerate((-780,-420,-60)):
        h=(90,150,60)[i]; plinth(x,140,260,h)
        for q in (-1,1):
            c=[red,"5b3a2a",blue][i]
            box(x+q*58,404+h+18,150,66,30,190,c,12); box(x+q*58,404+h+52,90,62,70,80,c,16); box(x+q*58,404+h+8,70,54,18,40,dark,3)
    save("AuslageMode2")

def books2():
    case("5b4030","2c3a3e",True)
    # Stepped table with stacks, one open book on a stand, globe and reading lamp.
    for i in range(3): box(0,404+70+i*120,60+(2-i)*52,1900-i*420,140+i*0,60 if i else 180,oak,6)
    for i in range(7):
        x=-840+i*280; n=3+(i*5)%4; y=548
        for k in range(n): h=random.randint(28,46); box(x+random.randint(-10,10),y+h/2,175,random.randint(170,210),h-3,120,random.choice(pal+[red,"394b52"]),4); y+=h
        if i%2: box(x,y+110,170,150,210,30,pal[i%6],4); box(x,y+150,187,100,30,4,cream,1)
    shelf(1500,80,150); shelf(1060,70,130)
    for i in range(9):
        x=-880+i*220; c=(pal+[red,"394b52",gold])[i]
        box(x,1513+130,96,160,260,26,c,4); rod((x,1670,110),(x,1670,114),36,cream if i%2 else brass,20); box(x,1570,110,96,16,4,cream,1)
    lathe(-640,1073,90,[(0,0),(70,0),(70,14),(14,30),(14,70),(0,70)],oak,22); lathe(-640,1140,90,[(0,0),(60,16),(104,60),(120,120),(104,180),(60,224),(0,240)],"5d8f86",26)
    for k in range(6): a=k*1.1; rod((-640+112*m.cos(a),1230+40*m.sin(k*2),90+30),(-640+118*m.cos(a),1232+40*m.sin(k*2),90+60),26,green,10)
    for s in (-1,1): box(60+s*98,1160,80,190,150,12,cream,4)
    for s in (-1,1):
        for k in range(5): box(60+s*98,1200-k*24,88,140,6,2,"8d8a80",0)
    rod((640,1073,90),(640,1290,90),10,brass,10); lathe(640,1073,90,[(0,0),(80,0),(80,14),(0,18)],brass,22); lathe(640,1280,90,[(130,0),(120,0),(60,110),(40,120),(56,120),(140,0)],green,24); lathe(640,1270,90,[(0,0),(40,16),(44,50),(0,90)],warm,14)
    save("AuslageBuch2")

def records2():
    case("5b3a2a","274b63")
    # Guitar, headphones, radio and a wall of singles.
    for i in range(4):
        for k in range(3):
            x,y=-860+k*190,1980-i*200; rod((x,y,20),(x,y,32),84,dark,30); rod((x,y,30),(x,y,37),34,[red,gold,"5d8f86",cream][(i+k)%4],20)
    gx=120; rod((gx,900,70),(gx,900,120),205,"b5702f",34); rod((gx,1160,70),(gx,1160,120),150,"b5702f",30); box(gx,1040,95,230,200,48,"b5702f",20); rod((gx,1060,118),(gx,1060,124),52,dark,24); box(gx,1500,112,46,620,26,oak,4); box(gx,1860,108,80,130,24,dark,8); box(gx,860,126,120,24,10,dark,3)
    for q in range(4): rod((gx-15+q*10,870,136),(gx-15+q*10,1900,128),2.4,steel2,5)
    rod((gx,404,100),(gx,700,90),16,dark,10); box(gx,412,110,260,16,180,dark,6)
    for i,(y,c) in enumerate(((1060,red),(1560,green))):
        box(670,y-16,100,560,26,180,oak,4); box(670,y+110,100,440,220,130,c,26); rod((570,y+110,160),(570,y+110,172),74,"d9c7a0",28); box(770,y+150,168,160,60,8,cream,4)
        for q in (-1,1): rod((770+q*44,y+70,160),(770+q*44,y+70,186),24,brass,18)
        rod((830,y+220,100),(890,y+430,100),4,steel2,8)
    for i,x in enumerate((-720,-360)):
        pot(x,404,140,100,160,dark); lathe(x,560,140,[(0,0),(70,10),(92,80),(80,160),(0,200)],"e0c3a0",22)
        tube([(x+104*m.cos(a),640+120*m.sin(a),140) for a in [m.pi*k/10 for k in range(11)]],12,[red,blue][i]); [rod((x+q*92,640,140),(x+q*124,640,140),52,[red,blue][i],22) for q in (-1,1)]
    for k in range(9): box(560+k*36,500,150,24,190,180,random.choice(pal),2)
    box(700,490,246,380,170,10,"b98d59",4)
    save("AuslagePlatten2")

def flowers2():
    case("e3d8c0","3c5a34",True)
    # Ladder of pots, a big bouquet and a wreath.
    for s in (-1,1): rod((-620+s*300,404,60),(-620+s*300,1900,60),22,oak,8)
    for j,y in enumerate((700,1080,1460)):
        box(-620,y,120,640,24,150,oak,4)
        for i in range(4):
            x=-850+i*154; pot(x,y+12,130,56,100,["b85d3f",cream,"5d8f86"][(i+j)%3])
            for k in range(8): a=k*2.4; tube([(x,y+100,130),(x+40*m.cos(a),y+170+k*6,130+30*m.sin(a)),(x+92*m.cos(a),y+150-(k%3)*20,130+46*m.sin(a))],9,leaf[k%3]) if j!=1 else (rod((x,y+100,130),(x+44*m.cos(a),y+190+k*5,130+36*m.sin(a)),4,leaf[k%3],5),lathe(x+44*m.cos(a),y+180+k*5,130+36*m.sin(a),[(0,0),(22,8),(26,24),(0,40)],["d9576a","f0c24b","b86bb0","f6ebd6"][i],8))
    box(300,620,140,700,430,180,"8d5a36",8); [box(300,500+k*130,232,700,8,6,"6b4226",1) for k in range(3)]
    lathe(300,836,140,[(0,0),(90,0),(120,140),(84,330),(104,360),(0,350)],"5d8f86",26)
    for k in range(40):
        r=15*m.sqrt(k); a=k*2.4; q=(300+r*2.7*m.cos(a),1400-r*1.3+(k*31)%50,140+r*.9*m.sin(a)); tube([(300,1180,140),(300+r*m.cos(a),1290,140+r*.4*m.sin(a)),q],4,leaf[k%3])
        lathe(q[0],q[1]-16,q[2],[(0,0),(32,12),(40,36),(20,50),(0,38)],["d9576a","f6ebd6","e8833a","f0c24b"][k%4],9)
    for k in range(34): a=m.tau*k/34; tube([(300+190*m.cos(a),1990+190*m.sin(a),60),(300+236*m.cos(a+.16),1990+236*m.sin(a+.16),90),(300+276*m.cos(a+.1),1990+276*m.sin(a+.1),70)],13,leaf[k%3])
    for k in range(9): a=m.tau*k/9; lathe(300+214*m.cos(a),1974+214*m.sin(a),96,[(0,0),(24,10),(28,30),(0,44)],["d9576a","f6ebd6","f0c24b"][k%3],9)
    for i in range(3): x=780+i*96; pot(x,404,130,42,[240,300,190][i],[steel2,"8fa6a2",steel2][i],16); [tube([(x,640,130),(x+20*m.cos(k*2.4),780,130),(x+60*m.cos(k*2.4),900+k*18,130+20*m.sin(k*2.4))],6,leaf[k%3]) for k in range(6)]
    save("AuslageBlumen2")

def paper2():
    case("cdb58d","7b3b33",True)
    # Rolls of gift paper, gift boxes, pen stand, calendar and globe of letters.
    for i in range(8):
        x=-930+i*88; h=900+(i*37)%5*60; c=(pal+[red,gold])[i]; rod((x,420,70),(x,420+h,50),36,c,18); [rod((x,420+h*t,70-20*t),(x,440+h*t,70-20*t),38,cream,18) for t in (.25,.5,.75)]
    box(-620,1110,120,700,20,16,brass,4); box(-620,660,130,700,20,16,brass,4)
    y=404
    for i,(w,h,c) in enumerate(((420,210,red),(330,170,"5d8f86"),(240,140,gold),(150,110,cream))):
        box(180,y+h/2,140,w,h,190-i*26,c,6); box(180,y+h/2,140,36,h+2,194-i*26,[gold,cream,red,red][i],1); y+=h
    for s in (-1,1): lathe_o=[(180,y,140),(180+s*70,y+70,150),(180+s*110,y+20,150),(180,y,140)]; tube(lathe_o,12,red)
    shelf(1420,90,170)
    for i in range(6): x=-180+i*210; frame(x,1433+120,90,170,230,[oak,cream][i%2],pal[i]); box(x,1433+90,104,90,10,3,cream,0)
    for x,c in ((560,blue),(840,green)):
        lathe(x,404,140,[(0,0),(100,0),(100,16),(0,20)],dark,24); rod((x,404,140),(x,1250,140),10,brass,10)
        for j in range(4):
            for q in range(3): a=q*1.2-1.2; box(x+m.sin(a)*78,560+j*190,140+m.cos(a)*64,108,150,10,[c,cream,gold,red][(j+q)%4],2); box(x+m.sin(a)*82,560+j*190,148+m.cos(a)*66,70,10,4,dark,0)
    frame(-180,1960,40,360,420,oak,cream); box(-180,2090,54,290,80,4,red,0); [box(-300+(k%6)*48,1990-(k//6)*50,54,34,34,3,"b9ab8e" if k%6<5 else red,0) for k in range(24)]
    save("AuslagePapier2")

def lamps2():
    case("3c3a4a","5b3a2a",True)
    # A tree of bulbs on the left, desk lamps on steps, a paper moon.
    for i in range(7):
        x=-880+i*120; y=1260+(i*53)%4*190; rod((x,2300,110),(x,y+120,110),4,dark,6); rod((x,y+80,110),(x,y+124,110),18,brass,14); lathe(x,y-60,110,[(0,0),(40,16),(56,60),(44,110),(20,144),(0,146)],warm,18)
    for x,y,t in ((300,1760,"fff0cf"),(560,1560,"f6d9a0"),(820,1820,"fff0cf")):
        rod((x,2300,130),(x,y+220,130),5,dark,6)
        for k in range(9): lathe(x,y+k*25,130,[(112*m.sin(m.pi*(k+.12)/9.2),0),(112*m.sin(m.pi*(k+.55)/9.2)+4,12),(112*m.sin(m.pi*(k+1)/9.2),25)],t,26)
    for i,(x,h,c) in enumerate(((-640,120,red),(-140,260,blue),(360,160,gold),(800,340,green))):
        plinth(x,140,300,h); y=404+h; lathe(x,y,140,[(0,0),(84,0),(84,18),(20,30),(0,30)],dark,24)
        tube([(x,y+20,140),(x-70,y+220,140)],9,brass); tube([(x-70,y+220,140),(x+70,y+380,140)],9,brass); rod((x-70,y+220,120),(x-70,y+220,160),18,dark,12)
        lathe(x+90,y+270,150,[(110,0),(102,0),(60,90),(26,120),(40,126),(70,96)],c,26); lathe(x+90,y+262,150,[(0,0),(36,10),(44,40),(0,80)],warm,14)
    save("AuslageLampen2")

def tools2():
    case("6f5840","36464a")
    # Workbench with a vice, toolbox, paint cans and ladders on the wall.
    box(-280,760,130,1240,60,220,oak,6)
    for x in (-820,260): box(x,570,130,80,330,180,oak,6)
    box(-280,530,120,1000,24,150,oak,4)
    box(-640,850,150,150,120,110,blue,14); box(-640,930,150,230,50,80,steel2,8); rod((-800,860,170),(-500,860,170),14,steel2,12)
    box(-180,880,130,420,180,150,red,10); box(-180,985,130,424,34,154,"8b3a2c",8); tube([(-290,1000,130),(-270,1060,130),(-90,1060,130),(-70,1000,130)],12,steel2); [box(-180+q*130,960,210,40,40,10,brass,4) for q in (-1,1)]
    for i in range(5): x=130+i*58; rod((x,792,150),(x,930+(i*37)%70,150),14,[gold,red,blue,green,cream][i],10); rod((x,930,150),(x,1060+(i*37)%70,150),5,steel2,6)
    for i in range(5):
        x=-700+i*200; lathe(x,543,130,[(0,0),(76,0),(76,170),(80,176),(0,176)],steel2,24); lathe(x,576,130,[(77,0),(78,0),(78,100),(77,100)],pal[i],24)
    for s in (-1,1): box(620+s*170,1290,70,50,1720,40,"c98f3d",6)
    for k in range(7): box(620,600+k*240,80,320,40,46,"d9a85c",6)
    for i,(x,l) in enumerate(((-860,420),(-660,520),(-460,360))): box(x,1900-l/2,50,110 if i<2 else 60,l,8,steel2,2); lathe(x,1905,50,[(0,0),(50,20),(50,120),(0,140)],oak,14)
    for i in range(6): x=-240+i*110; rod((x,1900,50),(x,1620-(i*41)%90,50),11,steel2,10); rod((x,1900,40),(x,1900,64),34,steel2,16); rod((x,1620-(i*41)%90,40),(x,1620-(i*41)%90,64),26,steel2,16)
    box(-330,1270,26,1100,40,20,oak,4); [lathe(-780+k*180,1290,70,[(0,0),(44,0),(44,110),(38,120),(0,124)],["c98f3d","5d8f86",cream,red,"2f5d73"][k%5],16) for k in range(6)]
    save("AuslageWerkzeug2")

def art2():
    case("e6ddca","5b3a2a")
    # One large landscape, an easel with a portrait and three ceramics.
    frame(-330,1560,26,1180,800,brass,"bcd3d6"); box(-330,1330,40,1130,290,4,green,0); rod((-60,1720,40),(-60,1720,46),110,gold,36)
    for i in range(5): x=-700+i*185; prism([(x-180,1380),(x+180,1380),(x+20,1560+(i*47)%120)],44,48,["5d8f86","3f6f66","7ba39a"][i%3])
    for i in range(3): box(-700+i*330,1290,50,14,120,4,"5b3a2a",0); lathe(-700+i*330,1330,48,[(0,0),(46,30),(30,110),(0,150)],"46692f",10)
    for a,c in (((430,404,200),(660,1760,70)),((890,404,200),(660,1760,70)),((660,404,30),(660,1600,60))): rod(a,c,15,oak,8)
    box(660,860,170,420,30,70,oak,4); frame(660,1180,140,420,580,oak,"d8b79a"); lathe(660,1000,148,[(0,0),(130,0),(120,110),(40,170),(0,170)],blue,18); rod((660,1270,150),(660,1270,162),82,"e9c19c",26); rod((660,1310,148),(660,1310,158),96,"5b3a2a",26)
    for i,(x,h,s,c) in enumerate(((-760,200,1.5,red),(-360,320,1.1,"5d8f86"),(40,150,1.8,cream))): plinth(x,150,250,h); vase(x,404+h,150,s,c)
    save("AuslageBilder2")

def lobby2():
    case("2f4a44","3a2a24",True)
    # Seating corner with suitcases, a tall mirror and a key board.
    box(-520,560,120,820,130,210,"b0623a",36); box(-520,790,50,820,400,80,"b0623a",36)
    for s in (-1,1): box(-520+s*420,660,120,110,330,210,"b0623a",36)
    for q in range(4): rod((-820+q*200,830,92),(-820+q*200,830,100),14,brass,12)
    box(-660,730,130,220,200,80,gold,40)
    frame(-520,1620,26,620,820,brass,"b9d3d6"); lathe(-520,2030,40,[(0,0),(60,10),(40,70),(0,120)],brass,16)
    y=404
    for w,h,c in ((420,300,"7a4a2c"),(360,230,red),(260,170,"2f5d73")):
        box(330,y+h/2,140,w,h,170,c,18); [box(330+s*w*.32,y+h/2,140,26,h+3,174,"c99b55",3) for s in (-1,1)]; box(330,y+h-20,230,70,24,16,brass,5); y+=h+4
    tube([(270,y,140),(280,y+50,140),(380,y+50,140),(390,y,140)],10,"5b3a2a")
    box(790,1560,40,400,700,40,oak,8)
    for i in range(4):
        for k in range(3): x,yy=670+k*120,1800-i*160; rod((x,yy,60),(x,yy,90),9,brass,8); rod((x,yy-14,84),(x,yy-90,84),8,brass,8); rod((x,yy-96,78),(x,yy-96,92),20,[red,green,cream][(i+k)%3],12)
    pot(800,404,130,110,190,"b85d3f",22)
    for k in range(12): a=k*2.4; tube([(800,580,130),(800+70*m.cos(a),860+k*12,130+40*m.sin(a)),(800+210*m.cos(a)*.9,900+k*14,130+90*m.sin(a))],13,leaf[k%3])
    rod((60,404,130),(60,1700,130),12,brass,10); lathe(60,404,130,[(0,0),(120,0),(120,14),(0,20)],brass,24); lathe(60,1560,130,[(170,0),(160,0),(100,210),(110,210)],"f3dfb8",26); lathe(60,1600,130,[(0,0),(44,16),(50,60),(0,110)],warm,14)
    save("AuslageLobby2")

def parcels2():
    case("c8b48c","a8782c")
    # Letter boxes, scale and a cart full of parcels.
    for i in range(4):
        for k in range(4): x,y=-830+k*230,1990-i*210; box(x,y,60,210,190,90,["d9a441","c8912f"][(i+k)%2],6); box(x,y+34,107,130,16,6,dark,2); box(x,y-34,107,90,30,4,cream,1); rod((x+70,y-34,104),(x+70,y-34,112),9,steel2,10)
    box(-500,1120,110,820,36,190,oak,5); box(-500,770,110,780,20,160,oak,4); [box(-500+s*380,760,110,40,700,160,oak,4) for s in (-1,1)]
    box(-700,1180,120,260,80,150,steel2,10); rod((-700,1215,120),(-700,1235,120),120,"d8dedc",28); rod((-700,1180,190),(-700,1180,200),34,cream,20); box(-700,1290,120,170,110,110,"b98d59",5); box(-700,1290,120,30,112,112,cream,0)
    for i in range(6): box(-420+i*50,1220,110,36,170,120,[cream,"d8c5a0",red][i%3],2)
    for i in range(3): box(-760+i*250,860,110,210,150,140,["b98d59","a87a48","c9a06a"][i],5); box(-760+i*250,860,182,26,152,4,cream,0)
    box(-500,520,120,360,220,160,"a87a48",6); box(-500,520,202,40,222,4,red,0)
    # Cart.
    box(560,560,130,700,30,200,blue,8); [rod((560+s*260,470,q),(560+s*260,470,q+26),62,dark,22) for s in (-1,1) for q in (50,190)]; rod((900,570,130),(930,1330,130),15,blue,10); tube([(930,1330,60),(960,1360,130),(930,1330,200)],15,dark)
    for x,y,w,h,c in ((380,690,300,230,"b98d59"),(710,670,300,190,"a87a48"),(430,900,230,190,"c9a06a"),(700,860,260,190,cream),(560,1070,200,150,"d9a441")): box(x,y,130,w,h,170,c,6); box(x,y,217,30,h+2,4,red if c==cream else cream,0); box(x+w*.28,y+h*.22,217,60,44,4,cream if c!=cream else dark,0)
    for k in range(3): x=300+k*260; frame(x,1700,26,220,300,oak,[blue,red,green][k]); rod((x,1740,38),(x,1740,44),50,cream,20); box(x,1620,40,130,16,4,cream,0)
    save("AuslagePakete2")

def cinema2():
    case("20323a","20282b")
    # Old projector, a stack of film cans, one wide poster and a clapper.
    frame(-360,1640,34,1100,820,brass,"17323d"); rod((-620,1780,46),(-620,1780,54),120,"f0d58c",36)
    for i in range(9): h=150+(i*71)%5*60; box(-860+i*122,1240+h/2,50,100,h,8,["0f2028","1e3a44"][i%2],0); [box(-880+i*122+(q%2)*40,1280+q*44,56,16,20,4,"f0d58c",0) for q in range(int(h//60))]
    prism([(-420,1420),(-160,1420),(-230,1560),(-350,1560)],58,66,red); [rod((-360+q*140,1410,60),(-360+q*140,1410,70),34,cream,18) for q in (0,1)]
    box(-360,1960,56,760,40,6,cream,0)
    for k in range(11):
        for y in (1180,2100): lathe(-860+k*100,y-10,66,[(0,0),(16,8),(16,24),(0,32)],warm,10)
    for a in (-200,0,200): rod((560,980,130),(560+a,404,130+(60 if a else -60)),16,oak,8)
    box(560,1090,130,440,210,150,"33454a",14); rod((340,1100,130),(240,1100,130),54,steel2,24); rod((246,1100,130),(236,1100,130),44,warm,22)
    for x,r in ((430,170),(720,140)): rod((x,1330+r*.3,110),(x,1330+r*.3,140),r,steel2,32); [rod((x+r*.56*m.cos(a),1330+r*.3+r*.56*m.sin(a),138),(x+r*.56*m.cos(a),1330+r*.3+r*.56*m.sin(a),146),r*.24,dark,14) for a in [m.tau*k/5 for k in range(5)]]
    for i in range(6): rod((-700,420+i*46,140),(-700,460+i*46,140),[190,190,160,190,150,120][i],[steel2,"8fa09e"][i%2],30)
    box(-240,560,150,420,260,24,dark,6); box(-240,715,150,424,50,26,dark,4)
    for k in range(5): box(-410+k*86,715,165,42,52,4,cream,0)
    for k in range(3): box(-240,620-k*66,164,360,6,3,cream,0)
    for i in range(3): x=60+i*90; lathe(x,404,170,[(0,0),(32,0),(42,130),(0,130)],[red,cream,red][i],16); [lathe(x+14*m.cos(k*2.4),530+(k*13)%26,170+14*m.sin(k*2.4),[(0,0),(16,6),(18,22),(0,30)],"f7e3a6",7) for k in range(7)]
    save("AuslageKino2")

def bikes2():
    case("a9b8a6","7b3b33",True)
    # Frames and wheels on the wall, helmets, a stand with one bike being repaired.
    for i,(x,y,r) in enumerate(((-760,1840,230),(-330,1900,190),(820,1880,200))):
        tube([(x+r*m.cos(m.tau*k/24),y+r*m.sin(m.tau*k/24),50) for k in range(25)],16,dark); tube([(x+(r-22)*m.cos(m.tau*k/24),y+(r-22)*m.sin(m.tau*k/24),50) for k in range(25)],7,steel2); rod((x,y,36),(x,y,66),24,steel2,14)
        for k in range(12): a=m.tau*k/12; rod((x,y,50),(x+(r-22)*m.cos(a),y+(r-22)*m.sin(a),50),2.4,steel2,4)
    def bare(x,y,c):
        p=dict(h=(x+210,y+150),s=(x-130,y+160),b=(x-60,y-90),r=(x-290,y-70),d=(x+190,y+90))
        for a,q in (("h","s"),("d","b"),("s","b"),("b","r"),("s","r"),("h","d")): rod((*p[a],70),(*p[q],70),17,c,10)
        rod((p["d"][0],p["d"][1],70),(p["d"][0]+70,y-80,70),13,steel2,10); rod((p["s"][0],p["s"][1],70),(p["s"][0]-14,y+230,70),11,steel2,10); box(p["s"][0]-20,y+240,70,150,34,70,"5b3a2a",14); tube([(p["h"][0],p["h"][1]+20,20),(p["h"][0]+30,p["h"][1]+70,70),(p["h"][0],p["h"][1]+20,130)],11,dark)
    bare(240,1900,red)
    rod((-60,404,110),(-60,1330,110),22,steel2,12); lathe(-60,404,110,[(0,0),(200,0),(200,20),(0,26)],dark,28); box(-60,1340,110,90,60,60,dark,8)
    bare(-20,1230,blue)
    for s in (-330,300): x,y=s-20,1130; tube([(x+250*m.cos(m.tau*k/24),y-20+250*m.sin(m.tau*k/24),90) for k in range(25)],18,dark); rod((x,y-20,76),(x,y-20,106),24,steel2,14); [rod((x,y-20,90),(x+240*m.cos(a),y-20+240*m.sin(a),90),2.4,steel2,4) for a in [m.tau*k/12 for k in range(12)]]
    for i,c in enumerate((gold,red,"5d8f86",cream)): x=(-840,-600,560,820)[i]; h=(240,120,160,280)[i]; plinth(x,140,210,h); lathe(x,404+h,140,[(0,0),(104,0),(112,30),(96,100),(54,146),(0,160)],c,24); [box(x+q*44,404+h+104,214,18,80,12,dark,6) for q in (-1,0,1)]
    save("AuslageRad2")

def hall2():
    case("d5cbb4","5b2f2f")
    # Model of the bridge, old photographs, the coat of the town and a flag.
    for i in range(3):
        for k in range(2): x,y=-800+i*330,1960-k*330; frame(x,y,26,290,270,oak,"cbb48d"); box(x,y-50,42,230,60,3,"8a6b48",0); [box(x-70+q*60,y+(q*29)%40,42,44,90,3,["6b5236","a58a62"][q%2],0) for q in range(3)]
    prism([(330,2110),(790,2110),(790,1720),(560,1500),(330,1720)],30,46,red); prism([(366,2074),(754,2074),(754,1736),(560,1548),(366,1736)],46,54,cream); tube([(430,1760,62),(500,1880,62),(560,1900,62),(620,1880,62),(690,1760,62)],18,blue); rod((560,1990,54),(560,1990,66),46,gold,24); [box(450+k*110,1710,60,26,90,10,blue,2) for k in range(3)]
    box(-240,640,130,1420,60,220,oak,8); [box(-240+s*620,510,130,90,220,190,oak,6) for s in (-1,1)]
    box(-240,690,130,1340,30,200,green,4); box(-240,708,130,1340,8,90,"4f8fae",0)
    tube([(-860,800,130),(-240,1060,130),(380,800,130)],20,red)
    for k in range(13): x=-840+k*100; t=(x+240)/620; rod((x,780,130),(x,800+260*(1-t*t),130),8,red,6)
    box(-240,785,130,1340,24,110,"5a6063",4); [box(-240+s*600,760,130,60,120,120,"b9ab8e",6) for s in (-1,1)]
    for i,x in enumerate((-620,-300,80)): box(x,815,130,130,40,50,[gold,"5d8f86",red][i],14); box(x,845,130,70,30,44,cream,10)
    rod((760,404,130),(760,1480,130),14,brass,10); lathe(760,404,130,[(0,0),(130,0),(130,18),(0,24)],dark,24); lathe(760,1480,130,[(0,0),(26,10),(20,50),(0,70)],brass,14)
    for k in range(6): box(606+(-1)**k*6,1400-k*90,150+k%2*8,300-k*12,92,16,[red,cream,blue][k//2],6)
    save("AuslageRathaus2")

pairs=dict(Mode2=fashion2,Buch2=books2,Platten2=records2,Blumen2=flowers2,Papier2=paper2,Lampen2=lamps2,Werkzeug2=tools2,Bilder2=art2,Lobby2=lobby2,Pakete2=parcels2,Kino2=cinema2,Rad2=bikes2,Rathaus2=hall2)
if __name__=="__main__":
    for name in names or pairs: pairs[name]()
