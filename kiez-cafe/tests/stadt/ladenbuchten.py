"""Five more small shops for the depot lane, in the frame of "Ladenbucht" from stadtrand.py:
toys, clocks, hats, soap and instruments. Blender 4.3, millimetres, front looks to +z.
Run: KIEZ_OUT=/tmp/barista python tests/stadt/ladenbuchten.py [names], then from projekt
KIEZ_OUT=/tmp/barista godot --headless -s ../tests/stadt/stadtrand_import.gd -- Ladenbucht1 ..."""
import sys, os
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,os.path.join(HERE,"..","produkte"))
from formen import *
FONT=os.path.join(HERE,"..","..","projekt","fonts","nunito.ttf")
stone,oak,warm,cream,brass,dark="d9ccb2","7a4a2c","ffd890","f3e6c8","c99b55","20282b"
def mesh_(pts,faces,c,r=0):
    q=b.data.meshes.new("Teil"); q.from_pydata([v(*p) for p in pts],[],faces); o=b.data.objects.new("Teil",q); b.context.collection.objects.link(o); b.context.view_layer.objects.active=o; finish(o,c,r); return o
def prism(outline,z0,z1,c,r=0):
    n=len(outline); mesh_([(x,y,z) for z in(z0,z1) for x,y in outline],[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c,r)
def ball(x,y,z,rx,ry,rz,c,n=16,k=9):
    pts=[(x,y-ry,z)]+[(x+rx*m.sin(m.pi*j/k)*m.cos(m.tau*i/n),y-ry*m.cos(m.pi*j/k),z+rz*m.sin(m.pi*j/k)*m.sin(m.tau*i/n)) for j in range(1,k) for i in range(n)]+[(x,y+ry,z)]
    at=lambda j,i: 1+(j-1)*n+i%n; end=len(pts)-1
    o=mesh_(pts,[(0,at(1,i),at(1,i+1)) for i in range(n)]+[(at(j,i),at(j+1,i),at(j+1,i+1),at(j,i+1)) for j in range(1,k-1) for i in range(n)]+[(end,at(k-1,i+1),at(k-1,i)) for i in range(n)],c)
    for f in o.data.polygons: f.use_smooth=True
def disc(x,y,z,r,t,c,n=24): rod((x,y,z),(x,y,z+t),r,c,n)
def letters(word,x,y,z,size,c,deep=12):
    q=b.data.curves.new("Schrift","FONT"); q.body=word; q.size=size*.001; q.extrude=deep*.0005; q.align_x="CENTER"; q.align_y="CENTER"; q.resolution_u=2
    if os.path.exists(FONT): q.font=b.data.fonts.load(FONT,check_existing=True)
    o=b.data.objects.new("Schrift",q); b.context.collection.objects.link(o); o.location=v(x,y,z); o.rotation_euler.x=m.pi/2; b.context.view_layer.objects.active=o; finish(o,c)
# Seen from the pavement: small parts do without a chamfer.
import formen
def rod(p,q,r,c,n=12):
    p,q=v(*p),v(*q); b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=(q-p).length,location=(p+q)/2); o=b.context.object; o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler(); finish(o,c)
def box(x,y,z,w,h,d,c,r=2): formen.box(x,y,z,w,h,d,c,r if min(w,h,d)>40 and r>3 else 0)
# The bay stands proud of the wall so that the display has real depth.
def shop(name,sign,paint,light,back,cloth,goods):
    w,h=1960,2440
    for s in(-1,1): box(s*(w/2+65),h/2,50,130,h,180,stone,12); box(s*1045,1220,-105,130,2440,140,stone,0); box(s*960,1400,40,60,1800,90,paint,8)
    box(0,h+90,70,w+380,180,240,stone,18); box(0,2530,-105,2220,180,140,stone,0); box(0,1330,-120,1960,2150,30,back,4)
    box(0,250,30,1960,500,120,paint,12); [box(x,250,96,560,340,20,light,16) for x in(-640,0,640)]
    box(0,2350,30,1960,180,110,paint,10); box(0,1960,44,1960,50,80,paint,8); box(0,2262,-20,1800,24,60,warm,4)
    # Half blind with the name, easy to read below the awning.
    box(0,2064,58,1800,150,16,light,4); letters(sign,0,2064,70,140,cream)
    for y,z in((520,-40),(1010,-70),(1480,-80)): box(0 if y<600 or goods!=music else 550,y,z,1840 if y<600 or goods!=music else 740,34,130 if y>600 else 170,oak,6)
    goods()
    for i in range(12):
        x=-1100+i*200; c=cloth[i%2]
        mesh_([(xx,y,z) for xx in(x,x+200) for y,z in((2560,60),(2590,60),(2240,1010),(2210,1000))],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],c)
        prism([(x+2,2215)]+[(x+2+196*k/8,2130-62*m.sin(m.pi*k/8)) for k in range(9)]+[(x+198,2215)],997,1011,c)
    for s in(-1,1): rod((s*1080,2050,60),(s*1080,2215,985),12,dark,8)
    save(name)
def toys():
    R=["c8453a","e2aa3a","2f6f86","5d9a52","d97a3a"]
    # Wooden railway, bricks, teddy bears, tops and a kite.
    for i in range(3):
        x=-700+i*210; box(x,610,-30,180,70,90,R[i],10); box(x+(0 if i else -40),680,-30,70 if i==0 else 150,90 if i==0 else 40,80,R[(i+2)%5],8); [disc(x+d,570,14,30,16,dark,16) for d in(-55,55)]
    lathe(-650,640,-30,[(0,0),(18,0),(18,70),(30,84),(30,100),(0,100)],brass,14)
    for i in range(7): k=[0,1,2,0,1,0,3][i]; box([40,120,200,80,160,120,290][i],570+[0,0,0,76,76,152,0][i],-20,72,72,72,R[i%5],6)
    for x,c in((480,"a8713c"),(740,"d8b07a")):
        ball(x,640,-30,82,95,70,c); ball(x,785,-25,68,62,60,c); [ball(x+s*52,840,-30,25,26,16,c,12,7) for s in(-1,1)]; ball(x,770,32,30,24,22,"f0dcb4",12,7); [ball(x+s*25,798,32,8,9,6,dark,8,5) for s in(-1,1)]; ball(x,778,54,9,7,6,dark,8,5); [ball(x+s*88,690,10,28,58,30,c,12,7) for s in(-1,1)]; [ball(x+s*50,568,30,36,32,60,c,12,7) for s in(-1,1)]; box(x,716,34,70,18,20,R[0],6)
    for i in range(5): x=-760+i*170; lathe(x,1028,-70,[(0,0),(9,26),(62,78),(66,92),(40,112),(10,118),(10,160),(0,164)],R[i],22); lathe(x,1028,-70,[(62.5,78),(69,84),(67,94),(62,98)],cream,22)
    for i,c in enumerate(("c8453a","2f6f86","e2aa3a")): box(210+i*200,1125,-75,150,190,60,c,6); box(210+i*200,1125,-43,112,112,6,cream,4); disc(210+i*200,1125,-40,34,6,R[(i+3)%5],20)
    for i in range(4): lathe(-720+i*130,1497,-80,[(0,0),(40,0),(46,60),(34,104),(0,106)],R[i],18); ball(-720+i*130,1640,-80,36,38,36,"efc9a0",14,8); lathe(-720+i*130,1664,-80,[(38,0),(34,24),(0,44)],R[(i+1)%5],16)
    prism([(300,1870),(470,1720),(300,1510),(130,1720)],-60,-46,"c8453a"); prism([(300,1870),(300,1510),(130,1720)],-46,-42,"e2aa3a"); tube([(300,1510,-50),(380,1540,-40),(470,1510,-40),(600,1560,-40)],6,cream); [box(390+i*80,1530+12*(i%2),-38,40,26,8,R[i+1],4) for i in range(3)]
    ball(760,1610,-70,112,112,60,"2f6f86",20,11); [box(760,1610+d,-14,90,16,12,cream,4) for d in(-40,40)]
def clocks():
    W=["6b3f26","8a5a34","4a2c1e","2f4a46"]
    def face(x,y,z,r,rim,a=10,b_=2):
        disc(x,y,z,r,26,rim,32); disc(x,y,z+24,r*.86,6,"f7efdb",32)
        for i in range(12): t=m.tau*i/12; disc(x+r*.7*m.sin(t),y+r*.7*m.cos(t),z+29,r*(.07 if i%3==0 else .04),4,dark,8)
        for t,l,w in((m.tau*a/12,.42,.06),(m.tau*b_/12,.62,.045)): rod((x,y,z+34),(x+r*l*m.sin(t),y+r*l*m.cos(t),z+34),r*w,dark,6)
    # Mantel clocks below, alarm clocks in the middle, round wall clocks on top.
    for i,x in enumerate((-700,-350,0)):
        c=W[i]; box(x,565,-30,270,56,120,c,10); prism([(x+105*m.cos(m.pi*k/12)*(1 if k else 1),690+105*m.sin(m.pi*k/12)) for k in range(13)]+[(x-105,590),(x+105,590)],-80,10,c,6); face(x,700,8,76,brass,[10,3,7][i],[2,9,0][i])
    for x in(350,640):
        box(x,850,-60,200,620,110,W[1] if x<500 else W[2],10); prism([(x-130,1160),(x+130,1160),(x,1250)],-110,10,W[1] if x<500 else W[2],6); face(x,1040,-6,80,brass,1,8); box(x,800,-3,120,300,8,dark,4); rod((x,930,6),(x,760,6),5,brass,8); disc(x,740,2,38,12,brass,24)
    for i in range(5):
        x=-780+i*190; c=["c8453a","e2aa3a","2f6f86","5d9a52","e9dfc8"][i]; face(x,1122,-85,66,c,i*2+1,i*3); [ball(x+s*40,1198,-72,24,20,24,brass,12,7) for s in(-1,1)]; [rod((x+s*36,1062,-72),(x+s*52,1030,-72),9,brass,8) for s in(-1,1)]
    for i in range(4): face(-690+i*330,1670,-100,[128,104,128,110][i],[W[0],brass,"2f4a46",W[1]][i],[10,4,8,1][i],[2,10,5,7][i])
    x=700; box(x,1690,-70,210,190,90,W[0],8); prism([(x-150,1770),(x+150,1770),(x,1900)],-120,0,W[2],6); face(x,1680,-26,60,cream,11,3); box(x,1808,-4,46,50,10,dark,3); ball(x,1806,8,14,14,20,"e2aa3a",10,6); [lathe(x+s*50,1505,-60,[(0,0),(14,6),(17,40),(8,62),(0,62)],brass,12) for s in(-1,1)]; [rod((x+s*50,1560,-60),(x+s*50,1600,-60),3,brass,6) for s in(-1,1)]
def hats():
    def stand(x,y,z,h): lathe(x,y,z,[(0,0),(48,0),(50,10),(12,26),(10,h),(38,h+14),(0,h+40)],oak,18)
    def hat(x,y,z,c,band,brim=1.5,top=86,r=78,dent=True): lathe(x,y,z,[(0,0),(r*brim,0),(r*brim+5,7),(r*brim,13),(r,14),(r*.95,top*.7),(r*.84,top),(r*.5,top-(14 if dent else -3)),(0,top-(18 if dent else -6))],c,28); lathe(x,y+14,z,[(r+.5,0),(r+4,3),(r+2,26),(r,28)],band,28)
    for i,(c,q,br) in enumerate((("3b3f42","c8453a",1.5),("c9a46c","2f6f86",1.75),("5b6b4a",dark,1.5),("7a2f38",cream,1.6),("e4d3a6","2c5b50",1.85))): x=-740+i*370; h=[90,150,90,150,90][i]; stand(x,537,-20,h); hat(x,537+h+14,-20,c,q,br)
    # Caps and berets, then top hats and bowlers, boxes on the highest board.
    for i,c in enumerate(("7c6a55","2f4a5c","a8713c","c8453a")): x=-700+i*250; stand(x,1027,-70,60); lathe(x,1095,-70,[(0,0),(62,0),(66,14),(112,34),(104,58),(40,74),(0,76)],c,26); (box(x,1106,20,104,10,80,c,5) if i<3 else rod((x,1168,-70),(x,1186,-70),7,c,8))
    for i in range(2): x=390+i*300; stand(x,1027,-70,40); hat(x,1080,-70,["20282b","6b3f26"][i],["8a8f92","20282b"][i],1.35,[170,96][i],70,i==1)
    for i in range(4):
        x=-690+i*300; c=["e9c9b4","2c5b50","e2aa3a","d9ccb2"][i]; lathe(x,1497,-80,[(0,0),(108,0),(108,104),(114,106),(114,146),(0,150)],c,30); lathe(x,1530,-80,[(108.5,0),(111,2),(111,18),(108.5,20)],cream if i!=3 else "c8453a",30)
        if i%2==0: lathe(x,1648,-80,[(0,0),(82,0),(82,74),(88,76),(88,108),(0,112)],["2c5b50","","c8453a",""][i],28)
    x=560; stand(x+40,1497,-80,120); hat(x+40,1640,-80,"efe2c2","c8453a",2.,80); [ball(x+40+50*m.cos(a),1670+8*(i%2),-80+92*m.sin(a)+6,20,18,14,["d97a8a","e2aa3a","c8453a"][i%3],10,6) for i,a in enumerate((.9,1.25,1.6,1.95))]
def soap():
    P=["d98fa0","a7bf8a","e6cf8e","9db7cf","c7a3c9","e9dcc6"]
    for i in range(6):
        x=-760+i*300; [box(x+(-52 if j%2 else 52)*(j<4),562+[0,0,58,58,116][j],-20,98,52,110,P[(i+j)%6],14) for j in range(5)]; box(x,540,-20,230,8,140,cream,2)
    for i in range(8):
        x=-800+i*210; c=P[i%6]
        if i%2: lathe(x,1028,-70,[(0,0),(46,0),(50,8),(50,120),(20,150),(18,176),(0,178)],c,22); lathe(x,1204,-70,[(0,0),(22,0),(22,20),(8,26),(8,48),(0,48)],dark,16); rod((x,1250,-70),(x,1246,-20),7,dark,8); box(x,1092,-18,62,56,6,cream,2)
        else: lathe(x,1028,-70,[(0,0),(64,0),(68,10),(68,96),(60,108),(0,108)],"f6f0e2",24); lathe(x,1136,-70,[(0,0),(66,0),(66,22),(0,28)],c,24); box(x,1084,0,70,40,6,c,2)
    # Bath salts, a tower of towels, brushes and hanging bundles of lavender.
    for i in range(4): x=-730+i*190; lathe(x,1497,-80,[(0,0),(66,0),(74,20),(74,150),(50,182),(50,196),(0,196)],P[(i*2+1)%6],24); lathe(x,1693,-80,[(0,0),(54,0),(54,18),(16,30),(22,54),(0,62)],oak,20)
    for i in range(6): box(180,1520+i*48,-75,250,44,130,[cream,"9db7cf","d98fa0"][i%3],18)
    for i in range(5):
        x=430+i*95; rod((x,1900,-60),(x,1950,-60),4,dark,6)
        for k in range(9): a=k*.7; rod((x+6*m.cos(a),1890,-60+6*m.sin(a)),(x+30*m.cos(a),1700-10*(k%3),-60+26*m.sin(a)),4,"7f9a62",5); ball(x+32*m.cos(a),1660-10*(k%3),-60+28*m.sin(a),11,40,11,["8a6fb8","a58bd0"][k%2],8,6)
        box(x,1850,-60,34,20,34,cream,6)
def music():
    def violin(x,y,z,s,c,neck=dark):
        out=[(0,0),(62,12),(88,58),(70,106),(44,136),(52,176),(72,216),(58,262),(0,284)]; pts=[(x+p*s,y+q*s) for p,q in out]+[(x-p*s,y+q*s) for p,q in out[::-1][1:-1]]
        prism(pts,z,z+46*s,c,8*s); box(x,y+390*s,z+38*s,24*s,330*s,24*s,neck,4*s); box(x,y+80*s,z+50*s,56*s,10*s,18*s,oak,2); ball(x,y+568*s,z+36*s,20*s,26*s,20*s,c,12,7); [rod((x+d*s,y+40*s,z+58*s),(x+d*s*.6,y+545*s,z+54*s),1.6,cream,5) for d in(-9,-3,3,9)]; [rod((x+e*34*s,y+120*s,z+47*s),(x+e*28*s,y+170*s,z+47*s),4*s,dark,6) for e in(-1,1)]; [rod((x-28*s,y+(520+i*18)*s,z+36*s),(x+28*s,y+(520+i*18)*s,z+36*s),5*s,brass,8) for i in(0,1)]
    def guitar(x,y,z,c):
        out=[(0,0),(96,16),(138,80),(128,150),(88,200),(92,250),(112,300),(86,352),(0,366)]; prism([(x+p,y+q) for p,q in out]+[(x-p,y+q) for p,q in out[::-1][1:-1]],z,z+72,c,10); disc(x,y+232,z+70,44,5,dark,28); disc(x,y+232,z+69,52,4,cream,28); box(x,y+560,z+62,38,430,22,oak,5); box(x,y+812,z+56,62,110,20,dark,8); box(x,y+92,z+76,96,16,12,dark,3); [rod((x+d,y+92,z+84),(x+d*.8,y+800,z+76),1.8,cream,5) for d in(-13,-5,5,13)]; [rod((x-44,y+780+i*32,z+56),(x+44,y+780+i*32,z+56),6,brass,8) for i in range(3)]
    for x,c in((-740,"c98a45"),(-380,"7a2f28"),(-20,"e0b672")): guitar(x,540,-60,c)
    # Drum and trumpet beside the guitars, violins on the boards to the right.
    lathe(390,540,-20,[(0,0),(118,0),(124,6),(124,22),(114,26),(114,150),(124,154),(124,170),(118,176),(0,176)],"c8453a",32); [rod((390+120*m.cos(a),556,-20+120*m.sin(a)),(390+120*m.cos(a+.26),702,-20+120*m.sin(a+.26)),4,brass,6) for a in [m.tau*i/12 for i in range(12)]]; [rod((340+i*40,720,-40),(430+i*40,728,50),7,cream,8) for i in range(2)]
    lathe(740,540,-20,[(0,0),(92,0),(96,8),(60,30),(28,110),(20,200),(0,200)],brass,26); lathe(740,736,-20,[(0,0),(24,0),(24,90),(0,90)],brass,18); tube([(740,800,-20),(840,800,-20),(850,700,-20),(780,690,-20)],11,brass); [rod((716+i*24,760,0),(716+i*24,810,0),8,cream,8) for i in range(3)]
    for i,c in enumerate(("a5562e","7a3a22","c98a45")): violin(330+i*210,1030,-100,.68,c)
    for i in range(4): x=330+i*145; lathe(x,1497,-80,[(0,0),(58,0),(60,6),(60,70),(58,76),(0,76)],["c8453a","2f6f86","5d9a52","e2aa3a"][i],22); [ball(x+e*16,1640,-80+10*e,26,34,26,["e2aa3a","c8453a"][i%2],12,7) for e in(-1,1)]; [rod((x+e*16,1572,-80),(x+e*16,1610,-80+10*e),6,oak,8) for e in(-1,1)]
    for i in range(6): box(300+i*96,1830,-98,78,104,6,cream,2); [box(300+i*96,1800+j*18,-93,58,4,4,dark,0) for j in range(4)]
jobs={"Ladenbucht1":lambda:shop("Ladenbucht1","Spielzeug","2f5d73","3f7891","e9cf9a",("f3e6c8","c8453a"),toys),"Ladenbucht2":lambda:shop("Ladenbucht2","Uhrmacher","4a2c1e","6b4630","2f4a46",("e9dfc8","2f4a46"),clocks),
 "Ladenbucht3":lambda:shop("Ladenbucht3","Hüte & Mützen","7a2f38","93454c","d9b98a",("f0dfc4","7a2f38"),hats),"Ladenbucht4":lambda:shop("Ladenbucht4","Seifen","5f7d6a","7d9a84","efe6d2",("f6f0e2","8fae9a"),soap),"Ladenbucht5":lambda:shop("Ladenbucht5","Musikhaus","26343a","3a4d55","a5683c",("e6aa35","26343a"),music)}
for name in sys.argv[1:] or jobs: jobs[name]()
