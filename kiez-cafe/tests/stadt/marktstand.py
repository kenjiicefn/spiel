"""Flower stall, honey stall and a pavement table for the market square.
Blender 4.3, millimetres, customer side looks to +z.
Run: KIEZ_OUT=/tmp/barista python marktstand.py [names], then marktstand_import.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
random.seed(8)
oak,dark,cream,brass,green="8d5a36","20282b","f3e6c8","c99b55","2c5b50"
leaf=["5f7f35","7c9a45","46692f"]
flower=["d9576a","f0c24b","f6ebd6","b86bb0","e8833a"]

def cloth(pts,c):
    n=len(pts)//2
    mesh=b.data.meshes.new("Stoff")
    top=[v(*p) for p in pts]; low=[v(p[0],p[1]-14,p[2]) for p in pts]
    faces=[(i,i+1,n+i+1,n+i) for i in range(n-1)]
    k=len(pts)
    faces+=[tuple(k+i for i in f[::-1]) for f in faces]
    mesh.from_pydata(top+low,[],faces)
    o=b.data.objects.new("Stoff",mesh); b.context.collection.objects.link(o); b.context.view_layer.objects.active=o; finish(o,c)

def booth(stripe,sign):
    for x in (-1120,1120):
        for z,h in ((-560,2430),(560,2230)): box(x,h/2,z,64,h,64,oak,8)
        box(x,2330,0,50,60,1180,oak,6)
    for z,h in ((-560,2400),(560,2200)): box(0,h,z,2300,60,50,oak,6)
    # Striped roof with a scalloped valance.
    for i in range(12):
        x=-1260+i*210; c=cream if i%2 else stripe
        cloth([(x,2500,-760),(x,2470,-200),(x,2370,380),(x,2210,860),(x+210,2500,-760),(x+210,2470,-200),(x+210,2370,380),(x+210,2210,860)],c)
        for z,y in ((862,2130),(-762,2420)):
            box(x+105,y,z,208,150,12,c,4)
            rod((x+105,y-75,z-6),(x+105,y-75,z+6),104,c,20)
    # Counter with planks, name board and wheels.
    box(0,840,360,2180,50,500,oak,10); box(0,840,-430,2180,40,260,oak,10)
    for i in range(9): box(-1000+i*250,460,590,238,700,26,stripe if i%2 else green,8)
    box(0,120,0,2240,60,1160,dark,8)
    for x in (-760,760):
        for z in (-620,620):
            rod((x,240,z-26),(x,240,z+26),240,oak,30); rod((x,240,z-32),(x,240,z+32),205,dark,30); rod((x,240,z-40),(x,240,z+40),46,brass,16)
            for k in range(8): a=m.tau*k/8; rod((x,240,z),(x+215*m.cos(a),240+215*m.sin(a),z),16,oak,8)
    # The name stands on the edge of the awning and leaves the face below free.
    box(0,2330,800,1500,240,40,dark,14); [box(0,2330+k*122,800,1510,8,46,brass,2) for k in (-1,1)]
    for s in (-1,1): rod((s*600,2215,800),(s*600,2110,800),14,brass,10); rod((s*600,2400,785),(s*600,2235,420),9,brass,8)
    for x in (-700,0,700):
        rod((x,2380,120),(x,2150,120),6,dark,6); lathe(x,2030,120,[(0,0),(46,24),(56,70),(30,110),(0,124)],"ffd890",16); lathe(x,2110,120,[(120,0),(40,70),(0,80)],green,18)

def bouquet(x,y,z,r,c,h=300):
    lathe(x,y,z,[(0,0),(r*.72,0),(r,h*.72),(r*.92,h*.72),(r*.7,20),(0,20)],"9aa7a6",18)
    for k in range(13):
        a=k*2.4; q=r*1.5*m.sqrt(k/13)
        p=(x+q*m.cos(a),y+h+110-q*.35+(k*29)%50,z+q*m.sin(a))
        rod((x+q*.4*m.cos(a),y+h*.5,z+q*.4*m.sin(a)),p,5,leaf[k%3],5)
        lathe(p[0],p[1]-12,p[2],[(0,0),(30,12),(44,34),(28,50),(0,40)],flower[(c+(k%4==0))%5],9)
        if k%2: tube([(x,y+h*.6,z),(p[0],y+h*.95,p[2]),(p[0]+40*m.cos(a),y+h*.9,p[2]+40*m.sin(a))],10,leaf[(k+1)%3])

def flowers():
    booth("d98a96","")
    for i in range(6): bouquet(-880+i*350,866,330+(i%2)*90,96,i)
    for i in range(5): bouquet(-860+i*430,0,890+(i%2)*60,120,i+2,380)
    for i in range(5): lathe(-860+i*430,860,-430,[(0,0),(70,0),(96,150),(84,150),(0,140)],"b85d3f",16); [tube([(-860+i*430,1000,-430),(-860+i*430+60*m.cos(k*1.2),1180,-430+50*m.sin(k*1.2)),(-860+i*430+130*m.cos(k*1.2),1230+k*20,-430+80*m.sin(k*1.2))],10,leaf[k%3]) for k in range(6)]
    for i in range(3): rod((560+i*22,1010,560),(700+i*22,900,520),16,"b98d59",10)
    save("Blumenstand")

def honey():
    booth("d9a03a","")
    # Honey pyramid, cheese wheels, loaves and preserves.
    for row,n in enumerate((6,5,4)):
        for i in range(n):
            x,y=-560+(i-(n-1)/2)*128,866+row*132
            lathe(x,y,380,[(0,0),(52,0),(56,14),(56,96),(44,108),(0,108)],["d98f22","e8b04a","b86a18"][(i+row)%3],18)
            lathe(x,y+106,380,[(48,0),(50,4),(50,20),(0,22)],cream,18); box(x,y+54,437,62,44,4,cream,1)
    for i,(x,z,r,h) in enumerate(((250,380,190,110),(250,380,150,96),(640,330,170,120))):
        y=866+(110 if i==1 else 0)
        lathe(x,y,z,[(0,0),(r-10,0),(r,14),(r,h-14),(r-12,h),(0,h)],["e6b64c","f0d58c","c9853a"][i],36)
    box(660,1000,330,150,110,10,"f0d58c",4)
    for i in range(5):
        x=300+i*160
        box(930 if False else x,880,540,140,24,90,oak,4) if i<0 else None
    for i in range(6):
        x=-880+i*350
        lathe(x,860,-430,[(0,0),(80,0),(84,20),(84,150),(66,176),(66,196),(0,196)],["8b2f3a","5f7f35","d9643b"][i%3],18)
        lathe(x,1054,-430,[(76,0),(78,4),(78,26),(0,28)],["a8452f",cream][i%2],18)
    # Straw skep and open crates in front.
    prof=[]
    for i in range(9): r=190*m.cos(i/9*m.pi/2)**.6; prof+=[(r,i*34),(r+14,i*34+17)]
    lathe(960,866,400,prof+[(0,316)],"c9a05a",26); rod((960,900,590),(960,900,604),34,dark,16)
    for s in (-1,1):
        x=s*640
        box(x,170,850,620,240,400,"b98d59",10); box(x,280,850,560,30,340,"4d3724",0)
        for k in range(28): lathe(x-230+(k%7)*76,290+(k//14)*26,730+((k//7)%4)*78,[(0,0),(34,10),(44,40),(30,72),(0,78)],["b8322c","e0903a"][s>0],10)
    save("Honigstand")

def seat():
    lathe(0,0,0,[(0,0),(250,0),(250,24),(60,60),(30,120),(26,680),(120,710),(0,712)],dark,28)
    lathe(0,710,0,[(0,0),(400,0),(412,12),(412,28),(400,38),(0,38)],oak,40); lathe(0,714,0,[(412,0),(420,10),(412,20)],brass,40)
    lathe(-150,748,90,[(0,0),(70,0),(76,10),(0,12)],cream,22); lathe(-150,758,90,[(0,0),(30,0),(42,50),(36,50),(28,8),(0,8)],cream,20)
    lathe(120,748,-60,[(0,0),(38,0),(46,60),(26,120),(30,130),(0,130)],"5d8f86",18)
    for k in range(6): a=k*1.05; rod((120,860,-60),(120+70*m.cos(a),980+k*6,-60+60*m.sin(a)),4,leaf[k%3],5); lathe(120+70*m.cos(a),975+k*6,-60+60*m.sin(a),[(0,0),(22,10),(26,26),(0,34)],flower[k%5],8)
    for s in (-1,1):
        x=s*690
        for dz in (-1,1):
            rod((x-s*170,0,dz*180),(x+s*170,440,dz*180),13,green,10); rod((x+s*210,0,dz*180),(x-s*170,440,dz*180),13,green,10); rod((x+s*150,440,dz*180),(x+s*230,860,dz*180),13,green,10)
        for i in range(6): box(x-s*170+s*i*66,450,0,54,20,400,"c98f3d",6)
        for i in range(3): box(x+s*(178+i*14),620+i*84,0,18,62,400,"c98f3d",6)
        rod((x+s*150,440,-180),(x+s*150,440,180),10,green,8)
    save("Marktsitz")

def locker():
    """Delivery locker, 760 wide, flap and parcel doors to +z."""
    box(0,60,0,800,120,420,dark,14)
    box(0,680,0,760,1130,380,green,34)
    box(0,1262,0,820,50,450,"d8aa62",18)
    # Arched crown with a parcel badge.
    for i in range(13):
        a=m.pi*(i+.5)/13
        box(330*m.cos(a),1290+150*m.sin(a),0,96,60,360,green,10)
    box(0,1340,0,620,110,330,green,10); box(0,1400,0,420,70,330,green,10)
    rod((0,1370,166),(0,1370,184),82,cream,32); box(0,1366,190,74,58,14,"b98d59",4); box(0,1366,198,14,58,4,cream,0)
    # Drop flap, name board, parcel doors.
    box(0,1130,192,640,190,16,"366d60",14); box(0,1160,204,520,46,14,dark,8)
    box(0,1112,208,520,60,18,"d8aa62",10); rod((-190,1090,226),(190,1090,226),9,"d8aa62",10)
    box(0,935,196,600,120,14,dark,12)
    for j,(y,h) in enumerate(((720,250),(420,290))):
        for s in (-1,1):
            box(s*170,y,194,320,h,18,"366d60",12); box(s*170,y,205,270,h-50,8,"2f6155",8)
            rod((s*60,y-30,212),(s*60,y+30,212),10,"d8aa62",10); rod((s*250,y+h*.28,206),(s*250,y+h*.28,214),13,cream,14)
    box(0,214,196,680,20,10,"d8aa62",4)
    # One parcel waits on the plinth.
    box(-500,150,60,240,200,230,"b98d59",8); box(-500,151,60,50,204,234,"dcc8a0",0)
    save("Lieferkasten")

jobs={"Lieferkasten":locker,"Blumenstand":flowers,"Honigstand":honey,"Marktsitz":seat}
for name in sys.argv[1:] or jobs: jobs[name]()
