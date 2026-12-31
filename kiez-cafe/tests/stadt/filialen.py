"""Small street scenes of the branches, partners and the rival for the office.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/stadt/filialen.py [Name ...]
then from projekt: godot --headless -s ../tests/stadt/filialen_import.gd
Millimetres, front towards +Z, the origin lies on the pavement in the middle."""
import sys, os
here=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,os.path.join(here,"..","produkte"))
from formen import *
R=random.Random(5)
stone,paving,glow,leaf,trunk="cfc4ae","a9a295","f3c983","5d8a4a","6b4a30"

def ground(w=5200,d=4200,c=paving):
    box(0,-60,300,w,120,d,c,30)
    for i in range(int(w/650)):
        for j in range(int(d/650)): box(-w/2+325+i*650+(w%650)/2,4,300-d/2+325+j*650+(d%650)/2,632,10,632,"%02x%02x%02x"%tuple(int(int(c[k:k+2],16)*R.uniform(.94,1.05)) for k in(0,2,4)),4)
def cup(x,y,z,s,c=ivory):
    """The sign of the café: a cup on a round board."""
    rod((x,y,z),(x,y,z+40*s),230*s,green,48); rod((x,y,z+38*s),(x,y,z+48*s),205*s,"17564a",48)
    lathe(x-10*s,y-95*s,z+75*s,[(0,0),(62*s,0),(92*s,60*s),(98*s,125*s),(90*s,125*s),(80*s,60*s),(0,12*s)],c,32)
    tube([(x+80*s,y+10*s,z+75*s),(x+140*s,y+5*s,z+75*s),(x+130*s,y-55*s,z+75*s),(x+70*s,y-58*s,z+75*s)],13*s,c)
    lathe(x-10*s,y-112*s,z+75*s,[(0,0),(135*s,0),(150*s,14*s),(0,14*s)],c,32)
def window(x,y,z,w,h,c,bars=2,warm=glow,goods=True):
    box(x,y,z-120,w,h,20,warm,2)
    for s in(-1,1): box(x+s*(w/2+25),y,z,60,h+110,120,c,8); box(x,y+s*(h/2+25),z,w+110,60,120,c,8)
    for i in range(1,bars): box(x-w/2+w*i/bars,y,z+5,34,h,70,c,5)
    if not goods: return
    # Goods behind the pane.
    for i in range(int(w/210)):
        px=x-w/2+130+i*210
        lathe(px,y-h/2+20,z-60,[(0,0),(52,0),(60,90),(54,170),(0,176)],["b8733f","efe3cc","2f6b5a","d8aa62"][i%4],16)
    box(x,y-h/2+12,z-60,w,24,110,wood,4); box(x,y+h*.12,z-70,w,16,60,wood,3)
    for i in range(int(w/170)): box(x-w/2+100+i*170,y+h*.12+45,z-70,90,70,40,["763721","d9b98a","a63a2a","efe3cc"][(i*3+1)%4],8)
def door(x,z,c,w=820,h=2050):
    box(x,h/2,z-90,w,h,20,glow,2)
    for s in(-1,1): box(x+s*(w/2),h/2,z,80,h+60,130,c,8)
    box(x,h+30,z,w+160,80,130,c,8); box(x,180,z,w,360,70,c,10); box(x,h-60,z,w,120,70,c,8)
    rod((x+w*.33,950,z+50),(x+w*.33,1250,z+50),16,gold); box(x,20,z+260,w+260,40,420,stone,8)
def awning(x,y,z,w,d,a,e,n=None):
    n=n or int(w/210); step=w/n
    for i in range(n):
        c=a if i%2 else e
        box(x-w/2+step*(i+.5),y-d*.21,z+d/2,step+2,26,d*1.08,c,4,angle=.42)
        rod((x-w/2+step*i+6,y-d*.43,z+d),(x-w/2+step*(i+1)-6,y-d*.43,z+d),14,c); lathe(x-w/2+step*(i+.5),y-d*.43-110,z+d,[(0,0),(step*.32,10),(step*.48,60),(step*.48,112),(0,112)],c,12)
def lamp(x,y,z):
    tube([(x,y,z),(x,y+110,z+90),(x,y+90,z+230),(x,y+20,z+260)],14,ink); lathe(x,y-120,z+260,[(120,0),(110,60),(40,130),(0,140)],ink,32); lathe(x,y-126,z+260,[(0,0),(70,0),(74,24),(0,40)],"ffe2ac",24)
def table(x,z,c=wood):
    lathe(x,0,z,[(0,0),(210,0),(215,20),(40,50),(34,700),(0,700)],ink,24); lathe(x,700,z,[(0,0),(330,0),(340,14),(330,34),(0,34)],c,40)
    lathe(x+60,734,z+40,[(0,0),(70,0),(76,8),(36,10),(44,80),(38,80),(0,14)],ivory,20)
    for s in(-1,1):
        X=x+s*520; lathe(X,440,z,[(0,0),(200,0),(206,18),(0,34)],c,28); box(X+s*185,730,z,26,330,330,c,12)
        for a in range(4): rod((X+130*m.cos(a*m.pi/2+.78),440,z+130*m.sin(a*m.pi/2+.78)),(X+180*m.cos(a*m.pi/2+.78),0,z+180*m.sin(a*m.pi/2+.78)),14,ink,10)
        for e in(-1,1): rod((X+s*185,450,z+e*130),(X+s*185,880,z+e*130),12,ink,10)
def crown(x,y,z,r,c=leaf,n=26):
    for i in range(n):
        a=i*2.39996; t=1-2*(i+.5)/n; q=(1-t*t)**.5; s=R.uniform(.38,.52)*r
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=s*.001,location=v(x+q*r*.72*m.cos(a),y+t*r*.62,z+q*r*.72*m.sin(a)))
        o=b.context.object; o.rotation_euler=(R.random()*3,R.random()*3,0); o.scale=(1,1,.8)
        for p in o.data.vertices: p.co*=R.uniform(.9,1.1)
        finish(o,["4f7a40","5d8a4a","6d9a54","487239"][i%4])
def tree(x,z,h=2300,r=850): tube([(x,0,z),(x+40,h*.5,z),(x-20,h,z+30)],85,trunk); [tube([(x,h*.72,z),(x+s*250,h+100,z+s*60)],38,trunk) for s in(-1,1)]; crown(x,h+r*.55,z,r)
def pot(x,z,c="a85f3e"): lathe(x,0,z,[(0,0),(150,0),(210,330),(225,340),(225,380),(190,380),(185,340),(0,340)],c,28); crown(x,560,z,240,n=14)
def frame(w,h,d,c,z0=0):
    """Hollow house: back, sides and a front with room for window and door."""
    box(0,h/2,z0-d/2,w,h,d-260,c,14)
def board(x,y,z,w,c,trim): box(x,y,z,w,330,70,c,16); box(x,y,z+34,w-60,270,10,trim,6); box(x,y,z+40,w-100,230,10,c,4)

def westend():
    ground(); frame(4200,3700,1500,"d9bd92")
    for x in(-2020,2020): box(x,1850,-20,170,3700,120,stone,10)
    box(0,2720,40,4300,150,220,stone,20); box(0,3700,30,4400,170,320,stone,24); box(0,250,0,4240,500,60,stone,10)
    window(-640,1300,10,2100,1500,green,3); door(1160,10,green)
    awning(-640,2450,60,2300,900,ivory,"2f6b5a"); board(0,2560,70,3000,green,gold); cup(1950,3120,100,1.1)
    for x in(-1300,0,1300):
        window(x,3240,-10,640,620,ivory,2,"dfe9ea",False)
    pot(1850,560); pot(-1900,560); table(-900,1500); lamp(560,2500,80)
def bahnhof():
    ground(c="9aa0a0"); frame(4300,2500,1500,"a5553f")
    # Arched hall behind the kiosk, clock and train board.
    for i in range(13):
        a=m.pi*i/12; q=m.pi*(i+1)/12
        if i<12:
            for z in(-1300,-650,-60): rod((2150*m.cos(a),2500+1350*m.sin(a),z),(2150*m.cos(q),2500+1350*m.sin(q),z),52,steel,14)
        rod((2150*m.cos(a),2500+1350*m.sin(a),-1300),(2150*m.cos(a),2500+1350*m.sin(a),-60),30,steel,12)
    for i in range(1,8): x=-2150+i*537; y=1350*max(0,1-(x/2150)**2)**.5; rod((x,2500,-1200),(x,2500+y,-1200),26,steel,10)
    box(0,2520,20,4400,140,240,ink,16)
    rod((0,3150,-40),(0,3150,60),390,ink,48); rod((0,3150,58),(0,3150,72),340,ivory,48)
    for i in range(12): a=i*m.tau/12; rod((270*m.sin(a),3150+270*m.cos(a),72),(310*m.sin(a),3150+310*m.cos(a),72),12,ink,8)
    rod((0,3150,80),(120,3270,80),15,ink,8); rod((0,3150,84),(-40,3390,84),10,"a63a2a",8)
    window(-700,1450,10,2300,1050,ink,3); box(-700,860,240,2500,70,520,wood,14); box(-700,430,120,2400,780,260,"3a4245",16); door(1300,10,ink)
    awning(-700,2280,60,2500,700,"d8aa62",ink); cup(1950,2050,60,.9)
    for i in range(5): box(-1700+i*130,930,330,90,70,90,["efe3cc","b8733f"][i%2],10)
    # Suitcases waiting for the train.
    for x,c in((700,"a63a2a"),(1000,"2f6b5a")): box(x,330,1200,240,520,360,c,50); tube([(x-70,590,1200),(x-60,900,1200),(x+60,900,1200),(x+70,590,1200)],12,steel); [rod((x+s*80,40,1200),(x+s*110,40,1200),42,black) for s in(-1,1)]
def universitaet():
    ground(); frame(4300,2500,1500,"d8d2c2")
    for k in range(3): box(0,30+k*0,500-k*120,4500-k*140,60+k*100,420,stone,14)
    for x in(-1900,-700,700,1900):
        lathe(x,150,330,[(0,0),(190,0),(190,70),(150,90),(140,1200),(128,2280),(170,2320),(190,2400),(0,2400)],stone,32)
        for i in range(16): a=i*m.tau/16; rod((x+139*m.cos(a),260,330+139*m.sin(a)),(x+126*m.cos(a),2420,330+126*m.sin(a)),11,ivory,6)
    box(0,2640,60,4500,240,860,stone,18)
    # Gable from three stepped blades, the sign sits inside.
    for i in range(9): box(0,2790+i*85,60,4400-i*470,90,800-i*10,"e2dcca",8)
    cup(0,3060,470,1.); window(-650,1330,-90,900,1400,"763721",2); window(650,1330,-90,900,1400,"763721",2); door(0,-60,"763721",620)
    # Bicycle rack.
    for i in range(4): tube([(1150+i*260,0,1500),(1150+i*260,480,1500),(1150+i*260,480,1850),(1150+i*260,0,1850)],22,steel)
    for i in range(2):
        x=1150+i*520; [rod((x-14,330,z),(x+14,330,z),320,black,32) for z in(1350,2200)]; [rod((x-18,330,z),(x+18,330,z),285,"9aa0a0",32) for z in(1350,2200)]
        tube([(x,330,1350),(x,820,1480),(x,790,1950),(x,330,2200)],20,["a63a2a","2f6b5a"][i]); box(x,900,1980,150,60,250,black,20); rod((x-230,960,1430),(x+230,960,1430),16,ink)
    table(-1300,1500); pot(-2100,1000,ink)
def buero():
    ground(c="b9bdbd"); frame(4200,5200,1500,"52646b")
    for j in range(5):
        y=560+j*1000
        for i in range(6):
            x=-1750+i*700
            if j==0: continue
            box(x,y+60,-128,620,820,20,"f3c983" if (i*3+j*5)%7<2 else "a9c6d0",4)
        box(0,y+520,-110,4260,90,70,steel,8)
    for i in range(7): box(-2100+i*700,2900,-110,60,4500,90,steel,8)
    window(-700,1000,10,2500,1500,ink,4); door(1250,10,ink); box(0,1980,420,4400,110,1100,ink,20); box(0,1930,420,4200,14,960,glow,4)
    for x in(-2000,2000): rod((x,0,860),(x,1930,860),52,steel)
    cup(0,2330,700,1.1); rod((0,2040,720),(0,2110,720),24,ink); table(-1100,1500,ivory); lathe(1750,0,1300,[(0,0),(320,0),(360,520),(330,520),(300,460),(0,460)],ink,40); crown(1750,900,1300,430,n=20)
def stadtpark():
    ground(c="8aa268")
    for i in range(7): lathe(-300+i*120,0,2150-i*230,[(0,0),(300,0),(290,16),(0,18)],"d6c7a2",20)
    # Octagonal wooden pavilion with a shingled tent roof.
    lathe(0,0,-250,[(0,0),(1750,0),(1750,120),(0,120)],"8a5a37",8)
    for i in range(8):
        a=i*m.tau/8; b0=(1560*m.sin(a),-250+1560*m.cos(a)); q=a+m.tau/8; b1=(1560*m.sin(q),-250+1560*m.cos(q))
        rod((b0[0],120,b0[1]),(b0[0],2350,b0[1]),62,ivory,20); rod((b0[0],2300,b0[1]),(b1[0],2300,b1[1]),58,ivory,16)
        if i not in(0,7): rod((b0[0],900,b0[1]),(b1[0],900,b1[1]),40,wood,14); [rod((b0[0]+(b1[0]-b0[0])*t/7,130,b0[1]+(b1[1]-b0[1])*t/7),(b0[0]+(b1[0]-b0[0])*t/7,900,b0[1]+(b1[1]-b0[1])*t/7),20,ivory,10) for t in range(1,7)]
    for j in range(10): lathe(0,2380+j*118,-250,[(1900-j*180,0),(1905-j*180,34),(1690-j*180,150),(1680-j*180,110)],["2f6b5a","286050"][j%2],8)
    lathe(0,3540,-250,[(0,0),(120,0),(90,90),(30,130),(60,220),(0,300)],gold,24)
    lathe(0,120,-350,[(0,0),(900,0),(900,860),(960,870),(960,930),(0,930)],wood,8); cup(0,620,560,.9)
    for i in range(6): lathe(-600+i*240,1050,-350+(300 if i in(1,2,3,4) else 0),[(0,0),(60,0),(70,120),(0,130)],["b8733f",ivory,"2f6b5a"][i%3],16)
    tree(-2050,-1150,2500,1000); tree(2100,-1250,2100,820); table(-1500,1500); table(1500,1650)
    for i in range(18): x=R.choice([-1,1])*R.uniform(1500,2450); z=R.uniform(-300,2200); lathe(x,8,z,[(0,0),(14,0),(10,90),(44,120),(0,140)],["f3c983","d97a6a",ivory][i%3],8)
def altstadt():
    ground(c="97897a"); frame(3900,2500,1500,"efe3cc")
    beam="4b3223"
    box(0,3350,-560,4300,1700,1560,"efe3cc",14)
    for y in(2560,3340,4160): box(0,y,230,4380,150,150,beam,10)
    for x in(-2110,-1300,-430,430,1300,2110): box(x,3350,232,140,1700,130,beam,10)
    for x,s in((-1700,1),(1700,-1)): rod((x-330*s,2640,240),(x+330*s,3280,240),58,beam,8); rod((x+330*s,3400,240),(x-330*s,4100,240),58,beam,8)
    for x in(-865,0,865): window(x,3760,250,520,600,beam,2,goods=False)
    for x in(-1700,-560,560,1700): rod((x,2150,60),(x,2520,330),70,beam,8)
    # Steep gable with tiles.
    for j in range(13):
        w=4700-j*350; box(0,4300+j*150,-560,w-240,150,1500,"efe3cc",6)
        for s in(-1,1): box(s*w/2,4300+j*150,-560,300,170,1800,["a4492f","93402a"][j%2],16)
    for s in(-1,1): rod((s*1900,4260,215),(s*150,5900,215),66,beam,8)
    window(0,4760,230,560,620,beam,2,goods=False); box(0,6230,-560,300,120,1840,"93402a",30)
    window(-700,1300,10,1900,1400,"8c2f26",4); door(1100,10,"8c2f26"); awning(-700,2350,60,2050,780,"8c2f26",ivory)
    for i in range(30): box(-1880+i*130,150,30,122,R.uniform(180,300),70,["8d8377","a0968a","7c7369"][i%3],24)
    tube([(1650,2350,100),(1700,2500,500),(1650,2420,800)],22,ink); rod((1650,2420,780),(1650,2250,780),8,ink); cup(1650,1980,740,1.)
    pot(-1850,600); pot(1800,560); table(-700,1600); lamp(420,2350,60)
def kaffeewerk():
    ground(c="8f8f8c"); frame(4300,3300,1500,"3a3d40")
    for j in range(16): box(0,140+j*205,-128,4320,6,16,"55595c",1)
    for x in(-2060,2060): box(x,1650,0,130,3300,130,"d0662e",8)
    box(0,3330,-300,4500,130,1500,"2a2c2e",10); window(-650,1330,10,2300,1700,"d0662e",2); door(1250,10,"d0662e")
    box(0,2720,120,4100,420,120,"d0662e",10)
    # Their sign is a cog wheel with a bean, not a cup.
    rod((1500,2720,170),(1500,2720,240),250,"2a2c2e",40)
    for i in range(10): a=i*m.tau/10; box(1500+270*m.cos(a),2720+270*m.sin(a),205,90,90,70,"2a2c2e",10)
    rod((1500,2720,236),(1500,2720,250),150,"d0662e",32); lathe(1500,2630,255,[(0,0),(60,40),(70,90),(60,140),(0,180)],"4b2c1c",20)
    for i in range(3): box(-1550+i*620,2720,185,470,190,20,ivory,8); 
    for x in(-1300,300): tube([(x,3390,-300),(x,3900,-300),(x+200,4050,-300)],120,steel)
    for i in range(3): lathe(-1500+i*620,0,1450,[(0,0),(230,0),(236,260),(228,290),(236,560),(0,566)],["d0662e","55595c"][i%2],32)
jobs={"Westend":westend,"Bahnhof":bahnhof,"Universitaet":universitaet,"Buero":buero,"Stadtpark":stadtpark,"Altstadt":altstadt,"Kaffeewerk":kaffeewerk}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): R.seed(sum(map(ord,n))); jobs[n](); save(n)
