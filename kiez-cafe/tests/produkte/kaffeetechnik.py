"""The bought machines and grinders of the coffee stations and the drum roaster.
Run from kiez-cafe with Blender 4.3 or the bpy module:
  KIEZ_OUT=/tmp/barista python tests/produkte/kaffeetechnik.py [Name ...]
then from projekt: godot --headless --script ../tests/produkte/import.gd -- --kaffeetechnik
Millimetres, +Z faces the barista, Y up. The brew heads, cups and dose labels of
the counter stay where they are, so every body keeps the same seats for them."""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from formen import *
copper,cream,pearl,red,smoke="b8733f","efe3cc","e9ecea","a63a2a","3a4245"

def feet(h=27):
    for s in(-1,1):
        for z in(-230,200): rod((530*s,0,z),(530*s,h,z),42,black)
def tray(body,trim):
    box(0,82,-30,1270,116,640,body,22); box(0,132,120,1180,18,340,black,6)
    for j in range(31): box((j-15)*38,142,120,24,4,326,steel,1.5)
    box(0,100,294,1190,5,6,trim)
def wand(s,c=steel):
    x=567*s
    rod((524*s,472,229),(524*s,434,229),22,c)
    tube([(524*s,438,229),(x,363,308),(x,242,338),(540*s,213,345)],8,c)
    rod((x,346,312),(x,275,330),15,ink); rod((540*s,216,345),(540*s,190,345),11,c)
def seats(c):
    for x in(-390,0,390): box(x,469,119,276,8,18,c)
def cuprail(c,y=684):
    for j in range(19): box((j-9)*55,y,-135,27,3,140,black)
    for s in(-1,1): tube([(575*s,y-4,-250),(575*s,y+48,-250),(575*s,y+52,20),(575*s,y,40)],7,c)
    rod((-575,y+49,-250),(575,y+49,-250),7,c)
def star(x,y,z,c,r=36):
    """Fluted steam valve on the front."""
    rod((x,y,z),(x,y,z+44),r*.55,steel)
    for i in range(6): a=m.tau*i/6; rod((x+r*.62*m.cos(a),y+r*.62*m.sin(a),z+34),(x+r*.62*m.cos(a),y+r*.62*m.sin(a),z+58),r*.42,c,16)
    rod((x,y,z+34),(x,y,z+60),r*.62,c); rod((x,y,z+59),(x,y,z+63),r*.36,gold)

def bottega():
    feet(); tray(copper,gold); seats(cream)
    box(0,303,-118,1160,336,20,steel,9)
    # A lying copper boiler with polished end caps carries the three levers.
    rod((-598,575,-20),(598,575,-20),108,cream,64)
    for x in(-560,-196,196,560): rod((x-11,575,-20),(x+11,575,-20),113,gold,64)
    for s in(-1,1):
        lathe_x(s*598,575,-20,s,[(108,0),(104,16),(84,34),(48,44),(0,47)],copper)
        rod((s*640,575,-20),(s*655,575,-20),17,gold)
        for z in(-190,130): tube([(560*s,140,z),(566*s,300,z*.96),(560*s,500,z*.45)],19,copper)
    box(0,655,-90,1130,40,300,copper,14); cuprail(gold)
    for x in(-390,0,390):
        # Spring column, fork and lever with a turned wooden grip.
        rod((x+118,560,170),(x+118,700,170),35,steel); rod((x+118,700,170),(x+118,722,170),41,gold)
        for i in range(6): lathe(x+118,712+i*13,170,[(0,0),(29-i,0),(31-i,4),(29-i,8),(0,8)],gold)
        for e in(-1,1): box(x+118+e*20,808,176,8,60,30,steel,4)
        rod((x+92,824,182),(x+144,824,182),9,gold)
        rod((x+118,816,176),(x+118,930,262),9,steel)
        a,b=(x+118,922,256),(x+118,1012,324)
        rod(a,b,17,wood); rod(b,(x+118,1019,329),19,gold); rod((x+118,914,250),(x+118,924,257),19,gold)
        box(x,604,96,170,26,8,gold,3)
    for s in(-1,1): wand(s,copper); star(548*s,520,150,wood,30)
    save("Siebtraeger1")

def lathe_x(x,y,z,s,prof,c,n=48):
    verts=[];faces=[]
    for j,(r,h) in enumerate(prof):
        for i in range(n):
            a=m.tau*i/n; verts.append(v(x+s*h,y+r*m.cos(a),z+r*m.sin(a)))
            if j: k=j*n+i; l=j*n+(i+1)%n; faces.append((k-n,l-n,l,k) if s<0 else (k,l,l-n,k-n))
    mesh=b.data.meshes.new("Kappe"); mesh.from_pydata(verts,[],faces); o=b.data.objects.new("Kappe",mesh); b.context.collection.objects.link(o)
    for f in mesh.polygons: f.use_smooth=True
    finish(o,c)

def tempo():
    feet(); tray(smoke,red); seats(smoke)
    box(0,303,-118,1160,336,20,smoke,9)
    # Low racing body: wedge, red stripe, vents and one screen per group.
    box(0,575,-28,1284,196,560,pearl,54); box(0,575,240,1250,150,42,pearl,18)
    box(0,508,262,1246,9,10,red,3); box(0,498,262,1246,5,8,ink,2)
    for s in(-1,1):
        box(645*s,575,-30,10,120,430,red,5); box(651*s,575,-30,6,72,360,ink,3)
        for i in range(9): box(655*s,551+i*6,-30,3,2.4,320,steel,1)
        box(616*s,322,-30,34,390,520,pearl,14); box(634*s,322,-30,5,300,420,smoke,2)
        wand(s); star(560*s,575,256,ink,28)
    cuprail(steel)
    for x in(-390,0,390):
        for e in(-1,1): box(x+e*166,585,264,58,66,8,black,6); box(x+e*166,598,269,44,16,2,"66d2b1",2); box(x+e*166,574,269,30,6,2,ivory,1)
    for i in range(3): box(-60+i*60,684,215,42,4,24,smoke,2)
    save("Siebtraeger2")

def aurora():
    feet(); tray(ink,gold); seats(ink)
    # Two glazed boilers glow through the frame.
    box(0,303,-218,1200,370,18,black,8)
    for y,c in((248,copper),(398,steel)):
        rod((-545,y,-128),(545,y,-128),62,c,48)
        for x in(-500,-170,170,500): rod((x-6,y,-128),(x+6,y,-128),65,gold,48)
        for s in(-1,1): rod((s*545,y,-128),(s*566,y,-128),44,gold,32)
    for x in(-260,60,330): tube([(x,310,-120),(x+12,330,-62),(x+36,460,-60),(x+36,500,-80)],8,copper)
    box(0,580,-10,1296,206,600,ink,60); box(0,580,266,1230,150,24,black,12)
    for y in(500,660): box(0,y,284,1210,6,7,gold,2)
    for s in(-1,1):
        # Arched gold side frames.
        tube([(640*s,30,-310),(652*s,330,-330),(652*s,640,-250),(652*s,712,0),(652*s,640,250),(652*s,330,322),(640*s,30,300)],15,gold)
        box(622*s,323,0,18,440,560,wood,12); box(633*s,323,0,5,360,470,black,2)
        wand(s,gold); star(556*s,580,280,wood,32)
    cuprail(gold)
    for x in(-390,0,390):
        for e in(-1,1): rod((x+e*160,590,276),(x+e*160,590,286),31,gold,32); rod((x+e*160,590,284),(x+e*160,590,289),26,ivory,32); box(x+e*160+e*6,598,290,3,22,2,red,1,.0)
    lathe_front(0,642,282,18)
    save("Siebtraeger3")
def volta():
    """Bean-to-cup automat: one calm cabinet, three bean windows, one wide screen."""
    feet(); tray(smoke,"66d2b1"); seats(smoke)
    box(0,303,-118,1160,336,20,smoke,9)
    for s in(-1,1): box(610*s,322,-30,48,400,540,green,20); box(635*s,322,-30,4,300,420,"0d3a33",2)
    box(0,590,-40,1290,236,560,green,46); box(0,474,-40,1180,16,500,steel,4)
    # Wide glass front with a slim light line and round dial keys.
    box(0,596,238,1190,166,12,black,10); box(0,508,240,1190,5,10,"66d2b1",2)
    for x in(-390,0,390):
        box(x,612,246,250,96,3,"1d3b37",4); rod((x-78,612,247),(x-78,612,251),31,"66d2b1",32); rod((x-78,612,250),(x-78,612,253),24,"1d3b37",32)
        for i in range(3): box(x+40,636-i*24,248,[120,92,106][i],9,3,ivory if i==0 else "66d2b1",2)
        for i in range(3): rod((x-40+i*40,542,244),(x-40+i*40,542,252),11,[steel,gold,steel][i],20)
    # Two clear hoppers stand between the cups, the cup rail keeps its height.
    rng=random.Random(11); cuprail(steel,704)
    for x in(-195,195):
        box(x,716,-120,150,18,190,ink,7); box(x,792,-120,132,138,172,glass,8); box(x,772,-120,114,94,152,"3c2016",10); box(x,868,-120,148,16,188,green,7); rod((x,876,-120),(x,890,-120),17,gold,24)
        for k in range(26): lathe(x+rng.uniform(-50,50),817,-120+rng.uniform(-68,68),[(0,0),(9,2),(8,7),(0,10)],rng.choice(["432015","572c19","693b23"]),6)
    for s in(-1,1): wand(s); star(560*s,420,232,ink,24)
    save("Siebtraeger4")

def corona():
    """Belle epoque showpiece: three domed boilers, enamel bands, a crown."""
    feet(); tray("5a1f24",gold); seats(gold)
    box(0,303,-118,1160,336,20,"5a1f24",9)
    for s in(-1,1):
        lathe(575*s,30,-60,[(0,0),(64,0),(66,16),(40,40),(30,90),(36,210),(30,330),(42,390),(62,408),(62,430),(0,430)],gold,40)
    box(0,486,-60,1290,30,520,gold,10); box(0,540,-60,1250,90,500,"5a1f24",26); box(0,590,-60,1290,16,520,gold,6)
    for j in range(25): rod(((j-12)*48,540,188),((j-12)*48,540,196),9,gold,12)
    box(0,632,-60,1230,76,470,"5a1f24",20); cuprail(gold,684)
    for x in(-390,0,390):
        for e in(-1,1): lathe_z(x+e*140,632,176,34)
    # Two slim domed boilers between the cups, each under its own crown.
    for x in(-195,195):
        lathe(x,670,-120,[(0,0),(84,0),(90,8),(90,18),(80,24),(80,104),(86,110),(86,120),(78,126),(72,148),(54,170),(28,182),(0,186)],copper,48)
        for y in(26,100): lathe(x,670+y,-120,[(80,0),(85,0),(86,4),(85,8),(80,8)],gold,48)
        y=852
        lathe(x,y,-120,[(26,0),(36,0),(39,14),(34,15),(31,4),(26,4)],gold,32)
        for i in range(6):
            a=i*m.tau/6; c,q=m.cos(a),m.sin(a); tube([(x+37*c,y+12,-120+37*q),(x+41*c,y+32,-120+41*q),(x+24*c,y+50,-120+24*q),(x,y+53,-120)],3,gold); lathe(x+38*c,y+14,-120+38*q,[(0,0),(5,4),(5,8),(0,12)],red,8)
        lathe(x,y+52,-120,[(0,0),(8,5),(8,11),(0,17)],gold,16)
    for s in(-1,1): wand(s,gold); star(560*s,540,190,wood,30)
    save("Siebtraeger5")
def lathe_z(x,y,z,r):
    """Enamel rosette with a gold rim on the front."""
    rod((x,y,z-4),(x,y,z+5),r,gold,36); rod((x,y,z+4),(x,y,z+8),r*.8,cream,36)
    for i in range(8): a=i*m.tau/8; rod((x+r*.45*m.cos(a),y+r*.45*m.sin(a),z+7),(x+r*.45*m.cos(a),y+r*.45*m.sin(a),z+10),r*.16,red,10)
    rod((x,y,z+7),(x,y,z+12),r*.2,gold,16)
def lathe_front(x,y,z,r):
    rod((x,y,z),(x,y,z+8),r,gold,6)

def beans(r0,r1,h,n,seed,cone=1.):
    rng=random.Random(seed); base=[]
    for c in["432015","572c19","693b23"]:
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.0105); o=b.context.object; finish(o,c); base.append(o)
    for j in range(n):
        t=(j+.5)/n; a=j*2.39996; y=8+h*t; r=(r0+(r1-r0)*t)-7
        o=rng.choice(base).copy(); b.context.collection.objects.link(o)
        o.location=v(r*m.sin(a),y,r*m.cos(a)); o.rotation_euler=(0,rng.uniform(-.8,.8),a); o.scale=(1.4,.86,1.04)
    for o in base: b.data.objects.remove(o,do_unlink=True)
def spout(c=steel):
    lathe(0,0,177,[(0,-196),(34,-196),(36,-212),(22,-262),(18,-262),(18,-197)],c)
    lathe(0,0,177,[(0,-459),(47,-459),(52,-448),(61,-333),(56,-332),(47,-446),(0,-446)],steel)
def display(c,trim):
    box(0,-140,214,150,118,34,c,12); box(0,-140,230,136,100,6,trim,3); box(0,-140,232,124,88,5,black,2)

def konus():
    lathe(0,0,0,[(0,-6),(82,-6),(86,0),(70,4),(0,4)],ink)
    lathe(0,0,0,[(70,4),(150,215),(146,215),(66,4)],glass); lathe(0,0,0,[(0,215),(155,215),(157,226),(120,240),(30,246),(26,262),(0,264)],wood)
    lathe(0,0,0,[(0,6),(68,6),(118,134),(0,140)],"3c2016"); beans(70,120,126,120,5)
    lathe(0,0,0,[(96,-44),(104,-40),(104,-10),(96,-6),(0,-6),(0,-44)],gold)
    for j in range(30): a=j*m.tau/30; rod((103*m.sin(a),-38,103*m.cos(a)),(103*m.sin(a),-12,103*m.cos(a)),3.4,ink,8)
    lathe(0,0,-30,[(121,-462),(124,-452),(130,-300),(131,-90),(122,-44),(0,-44)],copper,64)
    for y in(-446,-300,-96): lathe(0,0,-30,[(124,y),(135,y),(135,y+6),(124,y+6)],gold,64)
    box(0,-140,150,70,60,130,copper,14); display(wood,gold); spout(copper); save("Muehle1")
def praezision():
    lathe(0,0,0,[(92,0),(118,190),(114,190),(88,0)],glass); lathe(0,0,0,[(0,190),(122,190),(124,202),(0,208)],smoke)
    lathe(0,0,0,[(0,2),(88,2),(104,120),(0,126)],"3c2016"); beans(92,112,112,110,9)
    # Square tower with a large engraved grind wheel.
    box(0,-246,-34,256,434,262,pearl,34); box(0,-14,-10,232,34,250,smoke,12)
    lathe(0,0,0,[(0,-6),(124,-6),(128,-2),(128,14),(120,18),(0,18)],steel)
    for j in range(48):
        a=j*m.tau/48; h=9 if j%4==0 else 5; rod((126*m.sin(a),2-h/2,126*m.cos(a)),(126*m.sin(a),2+h,126*m.cos(a)),1.8,red if j==0 else ink,6)
    for i in range(7): box(129,-330+i*18,-34,5,8,150,smoke,2); box(-129,-330+i*18,-34,5,8,150,smoke,2)
    box(0,-140,150,84,70,120,pearl,14); display(smoke,steel); spout(); save("Muehle2")
def autograd():
    # Sealed black hopper with a window, screen and gold ring.
    lathe(0,0,0,[(0,0),(104,0),(116,14),(120,170),(112,196),(0,204)],ink,64); lathe(0,0,0,[(119,60),(124,60),(124,66),(119,66)],gold,64); lathe(0,0,0,[(119,150),(124,150),(124,156),(119,156)],gold,64)
    box(0,106,118,96,70,9,"3c2016",4)
    rng=random.Random(3)
    for j in range(40): lathe(rng.uniform(-40,40),rng.uniform(76,130),121,[(0,0),(6,3),(6,7),(0,10)],rng.choice(["432015","572c19","693b23"]),8)
    lathe(0,0,-28,[(0,-458),(122,-458),(126,-450),(126,-14),(112,0),(0,0)],ink,64)
    for y in(-438,-30): lathe(0,0,-28,[(125,y),(130,y),(130,y+5),(125,y+5)],gold,64)
    box(0,-140,150,90,84,130,ink,14); display(black,gold)
    for i in range(3): rod((-24+i*24,-212,206),(-24+i*24,-212,214),7,["66d2b1",gold,ivory][i],16)
    spout(gold); save("Muehle3")

def roester():
    # Drum roaster, 1.6 m tall. Origin on the floor, front towards +Z.
    for s in(-1,1):
        for z in(-300,300): rod((s*300,0,z),(s*300,60,z),34,black)
    box(0,360,-20,760,600,760,green,30); box(0,668,-20,790,26,790,gold,8)
    for i in range(8): box(0,190+i*22,362,420,9,6,ink,2)
    rod((0,960,-330),(0,960,300),285,ink,64)
    for z in(-300,-20,270): rod((0,960,z-10),(0,960,z+10),293,gold,64)
    rod((0,960,300),(0,960,338),270,steel,64); rod((0,960,336),(0,960,344),212,"2b1a12",48)
    rod((0,1010,340),(0,1010,356),92,gold,40); rod((0,1010,354),(0,1010,358),76,"7a4322",32)
    box(0,806,372,190,70,60,steel,10); tube([(-170,1060,352),(-215,1000,392),(-170,940,352)],11,wood)
    # Sampler, thermometer, hopper on top and chimney.
    rod((150,900,338),(150,900,430),13,steel); rod((150,900,420),(150,900,490),20,wood)
    rod((165,1090,336),(165,1090,352),44,gold,32); rod((165,1090,351),(165,1090,355),37,ivory,32); box(168,1098,356,4,40,2,red,1)
    lathe(0,1236,40,[(0,0),(70,0),(74,60),(205,250),(214,256),(206,262),(196,254),(62,64)],steel); lathe(0,1236,40,[(0,150),(130,150),(150,186),(0,204)],"9aa06a")
    tube([(0,1200,-250),(0,1720,-250),(0,1840,-330),(0,1860,-440),(0,1860,-780)],62,steel)
    rod((0,1480,-250),(0,1496,-250),70,gold,32); rod((0,1860,-560),(0,1860,-576),70,gold,32)
    # Cooling tray with stirring arms and beans.
    lathe(0,560,680,[(0,0),(300,0),(312,8),(312,96),(304,100),(298,94),(298,14),(0,14)],steel,64); lathe(0,560,680,[(311,60),(318,60),(318,72),(311,72)],gold,64)
    lathe(0,560,680,[(0,14),(296,14),(296,40),(200,52),(0,58)],"4a2617",48)
    rng=random.Random(8); base=[]
    for c in["432015","572c19","693b23"]:
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.013); o=b.context.object; finish(o,c); base.append(o)
    for j in range(260):
        r=286*((j+.5)/260)**.5; a=j*2.39996; o=rng.choice(base).copy(); b.context.collection.objects.link(o)
        o.location=v(r*m.sin(a),560+(56-14*(r/290)**2)+4,680+r*m.cos(a)); o.rotation_euler=(rng.uniform(-.4,.4),rng.uniform(-.4,.4),a); o.scale=(1.4,.9,.8)
    for o in base: b.data.objects.remove(o,do_unlink=True)
    rod((0,560,680),(0,690,680),18,gold)
    for i in range(3): a=i*m.tau/3+.4; rod((0,650,680),(270*m.sin(a),646,680+270*m.cos(a)),9,steel); box(180*m.sin(a),632,680+180*m.cos(a),30,34,30,gold,6)
    rod((0,60,680),(0,560,680),70,green,32); lathe(0,0,680,[(0,0),(190,0),(196,14),(180,40),(72,66),(0,66)],ink)
    box(395,900,120,30,230,180,ink,10); box(411,930,120,6,120,140,black,3); box(414,950,120,3,40,110,"66d2b1",2)
    for i in range(3): rod((408,830,70+i*50),(420,830,70+i*50),11,[red,gold,"66d2b1"][i],20)
    save("Roester")

jobs={"Siebtraeger1":bottega,"Siebtraeger2":tempo,"Siebtraeger3":aurora,"Siebtraeger4":volta,"Siebtraeger5":corona,"Muehle1":konus,"Muehle2":praezision,"Muehle3":autograd,"Roester":roester}
if __name__=="__main__":
    for n in sys.argv[1:] or list(jobs): jobs[n]()
