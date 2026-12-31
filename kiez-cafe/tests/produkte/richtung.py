"""One station on the counter for each direction of the café.
Run from kiez-cafe: KIEZ_OUT=/tmp/barista python tests/produkte/richtung.py [Name ...]
then from projekt: godot --headless --script ../tests/produkte/import.gd -- --richtung
Millimetres, origin on the counter, front towards +Z (the guests), 900 x 330."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from formen import *
R=random.Random(9); kraft,paper="b98a5a","f3ead8"
def cup(x,y,z,h,r,c,lid=None):
    lathe(x,y,z,[(0,0),(r*.72,0),(r,h),(r+3,h+2),(r+2,h+5),(r-3,h+3),(r*.68,6),(0,6)],c,28)
    if c!=kraft: lathe(x,y,z,[(r*.83,h*.32),(r*.86,h*.32),(r*.95,h*.7),(r*.92,h*.7)],kraft,28)
    if lid: lathe(x,y+h+3,z,[(r+5,0),(r+5,8),(r-3,10),(r-6,20),(0,20)],lid,28); box(x,y+h+22,z+r*.5,14,3,5,black,1)
def base(c,trim):
    box(0,13,0,900,26,330,c,8); box(0,28,0,880,6,312,trim,2)
def togo():
    wood="a8723f"
    base(wood,ink)
    # Three open towers of cups, sleeves, lids and folded bags.
    for i,(h,r,c) in enumerate(((66,33,green),(86,38,paper),(108,42,green))):
        x=-370+i*112
        for s in(-1,1):
            for e in(-1,1): rod((x+s*46,30,-60+e*46),(x+s*46,470+i*30,-60+e*46),4,steel,10)
        lathe(x,474+i*30,-60,[(44,0),(58,0),(58,8),(44,8)],gold,28)
        n=int((430+i*30)/24)
        for k in range(n): lathe(x,34+k*24,-60,[(r*.74,0),(r*.98,24),(r+3,24),(r+3,28),(r-2,28),(r*.7,3)],c,24)
    for i in range(3):
        x=-20+i*96; box(x,130,-70,88,200,120,ink,8); box(x,232,-8,64,3,3,gold,1)
        for k in range(9): lathe(x,232+k*9,-70,[(30+i*3,0),(38+i*2,0),(38+i*2,6),(30+i*2,9),(0,9)],[black,paper,black][i],24)
    for i in range(12): box(300+i*8,150,-60,6,236-(i%3)*6,170,kraft,1)
    for s in(-1,1): box(345+s*58,90,-60,6,120,190,wood,2)
    # Finished orders in a carrier, ready to go.
    box(250,62,90,240,8,140,kraft,3); box(250,48,90,250,30,150,kraft,6)
    for s in(-1,1): cup(250+s*56,56,92,108,41,green if s>0 else paper,black)
    tube([(250,66,90),(250,230,90),(250,250,90)],7,kraft); tube([(214,250,90),(250,282,90),(286,250,90)],8,kraft)
    for i in range(3): cup(-330+i*120,32,92,[66,86,108][i],[33,38,42][i],[green,paper,green][i],black)
    for i in range(14): rod((60+R.uniform(-22,22),36,96+R.uniform(-22,22)),(60+R.uniform(-34,34),190,96+R.uniform(-34,34)),2.6,kraft,6)
    lathe(60,34,96,[(0,0),(34,0),(38,96),(34,96),(30,6),(0,6)],glass,28)
    save("Becherstation")
def filterbar():
    base("3b2a20",gold)
    # Wooden bridge with three brass rings, drippers and glass servers.
    for s in(-1,1): box(-140+s*290,170,-30,26,290,150,wood,8)
    box(-140,322,-30,640,24,180,wood,8)
    for i in range(3):
        x=-330+i*190
        lathe(x,330,-20,[(50,0),(68,0),(68,12),(50,12)],gold,40)
        lathe(x,300,-20,[(14,0),(20,0),(76,108),(82,110),(82,116),(72,114)],[ivory,"b8733f",ivory][i],40)
        for k in range(12): a=k*m.tau/12; rod((x+18*m.cos(a),310,-20+18*m.sin(a)),(x+72*m.cos(a+.5),408,-20+72*m.sin(a+.5)),1.6,ivory,6)
        lathe(x,328,-20,[(0,0),(26,0),(62,66),(0,70)],"3c2016",32); lathe(x,336,-20,[(28,0),(72,86),(74,86),(30,0)],paper,40)
        rod((x,250,-20),(x,302,-20),1.8,"6d3c1c",8)
        lathe(x,36,-20,[(0,0),(62,0),(70,14),(66,80),(40,128),(44,168),(41,168),(36,128),(62,80),(66,14),(0,4)],glass,40)
        lathe(x,40,-20,[(0,0),(60,0),(66,14),(63,[52,74,34][i]),(0,[52,74,34][i])],"3a1a0c",40)
        lathe(x,150,-20,[(44,0),(48,0),(48,18),(44,18)],wood,32); tube([(x+42,196,-20),(x+94,180,-20),(x+92,90,-20),(x+62,78,-20)],7,black)
        box(x,30,84,120,8,60,ink,3)
    # Swan neck kettle on its heater, scale and jars.
    lathe(300,32,-30,[(0,0),(92,0),(96,8),(92,24),(0,24)],ink,40); lathe(300,56,-30,[(0,0),(84,0),(88,10),(66,140),(58,150),(0,152)],"b8733f",48); lathe(300,206,-30,[(0,0),(56,0),(52,10),(10,16),(12,34),(0,40)],"b8733f",32)
    tube([(222,82,-30),(170,96,-30),(178,190,-30),(140,232,-30),(112,214,-30)],8,"b8733f"); tube([(356,196,-30),(420,214,-30),(424,110,-30),(382,84,-30)],10,wood)
    box(200,46,100,170,26,120,ink,8); box(200,60,96,140,4,84,steel,2); box(200,46,162,60,14,3,"66d2b1",1)
    cup0=(200,62,96); lathe(*cup0,[(0,0),(26,0),(40,20),(46,62),(42,62),(36,22),(0,6)],ivory,32); lathe(200,112,96,[(0,0),(42,0),(0,1)],"3a1a0c",28)
    for i in range(3):
        x=350+i*42-i*0; z=104; lathe(x-20,34,z,[(0,0),(19,0),(19,70),(14,76),(0,76)],["432015","6e3a1c","8a5a37"][i],20); lathe(x-20,110,z,[(0,0),(16,0),(16,14),(0,16)],gold,20)
    save("Filterbar")
def loaf(x,y,z,l,r,c,axis="x",cuts=3,flour=True):
    n=14; ring=20; vs=[];fs=[]
    for i in range(n+1):
        t=i/n; q=m.sin(m.pi*min(max(t,.015),.985))**.42
        for k in range(ring):
            a=m.tau*k/ring; h=r*q*max(m.sin(a),-.55); w=r*q*1.12*m.cos(a)
            p=(x+(t-.5)*l,y+r*.55+h,z+w) if axis=="x" else (x+w,y+r*.55+h,z+(t-.5)*l); vs.append(v(*p))
            if i: j=i*ring+k; o=i*ring+(k+1)%ring; fs.append((j-ring,o-ring,o,j) if axis=="x" else (j,o,o-ring,j-ring))
    fs.append(tuple(range(ring))); fs.append(tuple(n*ring+k for k in reversed(range(ring))))
    me=b.data.meshes.new("Brot"); me.from_pydata(vs,[],fs); o=b.data.objects.new("Brot",me); b.context.collection.objects.link(o)
    for f in me.polygons: f.use_smooth=True
    finish(o,c)
    for i in range(cuts):
        t=(i+1)/(cuts+1)-.5; s=r*.62*(1-abs(t)*.5); d=l*.09
        A,B=((x+t*l*.84-d,z-s),(x+t*l*.84+d,z+s)) if axis=="x" else ((x-s,z+t*l*.84-d),(x+s,z+t*l*.84+d))
        yy=y+r*1.44; tube([(A[0],yy-r*.2,A[1]),((A[0]+B[0])/2,yy+r*.05,(A[1]+B[1])/2),(B[0],yy-r*.2,B[1])],r*.09,"f0d9a8" if flour else "7a3d18")
def brotregal():
    wood="a8723f"
    base(wood,"6a452b")
    for s in(-1,1): box(s*432,300,-60,24,540,190,wood,8)
    for y in(206,392): box(0,y,-60,850,18,180,wood,5); box(0,y+22,24,850,26,8,gold,3)
    box(0,572,-60,900,24,200,wood,8); [box(0,y,-148,850,22,10,wood,3) for y in(236,262,424,450)]
    for i,x in enumerate((-310,-105,105,310)): loaf(x,402,-60,176,[52,46,54,48][i],["9a5626","b8743a","7c421e","a8622e"][i],cuts=3+i%2)
    for i in range(4): loaf(-330+i*70,216,-60,150,33,["c4843f","b8743a"][i%2],"z",3,False)
    for i in range(3): loaf(30+i*150,216,-60,134,46,["8c4d24","b06a30","9a5626"][i],cuts=2)
    # Basket of baguettes, rolls on a board.
    lathe(-300,34,40,[(0,0),(92,0),(116,120),(122,126),(116,130),(108,124),(86,8),(0,8)],"a8763f",36)
    for j in range(5): lathe(-300,48+j*20,40,[(97+j*4,0),(103+j*4,4),(97+j*4,8)],"8a5a2c",36)
    for i in range(6):
        a=i*m.tau/6; x,z=-300+46*m.cos(a),40+46*m.sin(a); X,Z=-300+74*m.cos(a),30+60*m.sin(a)
        rod((x,46,z),(X,340,Z),21,["c4843f","b06a30","d0954e"][i%3],16); b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.021,location=v(X,340,Z)); finish(b.context.object,["c4843f","b06a30","d0954e"][i%3])
        for k in range(4): t=.45+k*.13; px,py,pz=x+(X-x)*t,46+294*t,z+(Z-z)*t; rod((px-14,py-8,pz+17),(px+14,py+8,pz+17),3,"f0d9a8",6)
    box(120,42,70,460,18,150,"8a5a37",6)
    for i in range(10): loaf(-60+(i%5)*88,50,34+int(i/5)*72,70,27,["d0954e","b06a30","c4843f"][i%3],cuts=1)
    save("Brotregal")
jobs={"Becherstation":togo,"Filterbar":filterbar,"Brotregal":brotregal}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n]()
