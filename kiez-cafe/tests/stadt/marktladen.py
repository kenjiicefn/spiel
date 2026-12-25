"""Own fittings for orchard, bakery and roastery. Blender 4.3, millimetres.
From projekt: KIEZ_OUT=<folder> blender -b -P ../tests/stadt/marktladen.py
then KIEZ_OUT=<folder> godot --headless -s ../tests/stadt/marktladen_import.gd
Every fitting stays inside the old gondola footprint of 770 x 5170 mm."""
import os,sys
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"../produkte"))
from formen import *
rng=random.Random(31)
oak,dark,slat,label="b98450","5b3a26","c99a63","f6ecd6"
soft={}
def paint(rough):
    if rough not in soft:
        mat=b.data.materials.new("Natur%d"%int(rough*100))
        mat.use_nodes=True
        node=mat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
        shader=mat.node_tree.nodes.get('Principled BSDF')
        mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value=rough
        soft[rough]=mat
    return soft[rough]

class Pile:
    """Collects many organic bodies in one mesh with painted vertices."""
    def __init__(self,rough):self.p=[];self.c=[];self.f=[];self.rough=rough
    def body(self,at,profile,color,n=12,yaw=0.,tilt=0.,roll=0.,stretch=1.,ripple=0.):
        # Profile rows are radius and height. Tilt first, then yaw.
        base=len(self.p)
        for row,(r,h) in enumerate(profile):
            for j in range(n):
                t=m.tau*j/n
                k=r*(1+ripple*m.cos(5*t)+rng.uniform(-.01,.01))
                x,y,z=k*m.cos(t)*stretch,h,k*m.sin(t)
                y,z=y*m.cos(tilt)-z*m.sin(tilt),y*m.sin(tilt)+z*m.cos(tilt)
                x,y=x*m.cos(roll)-y*m.sin(roll),x*m.sin(roll)+y*m.cos(roll)
                x,z=x*m.cos(yaw)+z*m.sin(yaw),-x*m.sin(yaw)+z*m.cos(yaw)
                self.p.append(v(at[0]+x,at[1]+y,at[2]+z))
                shade=color(row/(len(profile)-1),t)
                # Godot shows these vertex colours without another conversion.
                self.c.append(tuple(min(255,max(0,a))/255 for a in shade)+(1.,))
                if row:
                    a=base+(row-1)*n+j;d=base+(row-1)*n+(j+1)%n
                    self.f.append((a,a+n,d+n,d))
    def done(self):
        mesh=b.data.meshes.new("Natur")
        mesh.from_pydata(self.p,[],self.f);mesh.update()
        attr=mesh.color_attributes.new(name="Color",type='FLOAT_COLOR',domain='POINT')
        for i,c in enumerate(self.c):attr.data[i].color=c
        for f in mesh.polygons:f.use_smooth=True
        o=b.data.objects.new("Natur",mesh);b.context.collection.objects.link(o)
        mesh.materials.append(paint(self.rough))

def crate(x,y,z,w,h,d,lean,side):
    # Open slatted box. Lean tips the front edge toward the aisle.
    def at(dx,dy,dz):
        c,s=m.cos(lean),m.sin(lean)
        return (x+side*(dx*c+dy*s),y-dx*s+dy*c,z+dz)
    def board(dx,dy,dz,bw,bh,bd,c):
        p=at(dx,dy,dz)
        b.ops.mesh.primitive_cube_add(size=1,location=v(*p))
        o=b.context.object;o.dimensions=v(bw,bh,-bd)
        b.ops.object.transform_apply(location=False,rotation=False,scale=True)
        o.rotation_euler.y=side*lean
        finish(o,c)
    for i in range(3):board((i-1)*w*.31,6,0,w*.29,9,d,slat)
    for s in [-1,1]:
        for level in [.32,.8]:
            board(s*w*.49,h*level,0,9,h*.34,d,slat)
            board(0,h*level,s*d*.49,w,h*.34,9,slat)
        for t in [-1,1]:board(s*w*.455,h*.52,t*d*.462,16,h,16,dark)
    return at

apple=[(4,7),(20,0),(33,13),(37,34),(31,55),(16,65),(4,59)]
orange=[(2,0),(21,5),(34,20),(37,37),(30,57),(14,68),(2,69)]
pear=[(3,2),(21,2),(33,18),(33,36),(24,57),(14,78),(10,92),(2,95)]
lemon=[(2,0),(9,5),(24,17),(29,37),(24,57),(9,69),(2,76)]
cabbage=[(4,0),(44,7),(75,40),(80,75),(62,112),(28,130),(3,133)]
def red(h,t):return (198+34*m.sin(t),32+88*max(0,m.sin(t))**4,24) if h>.1 else (120,80,30)
def orn(h,t):return (247,130+22*h,18)
def grn(h,t):return (134+46*h,158+16*m.sin(t),48)
def yel(h,t):return (246,206+14*h,52)
def cab(h,t):return (92+70*h,142+50*h,66+30*h)
kinds=[(apple,red),(orange,orn),(pear,grn),(lemon,yel),(cabbage,cab)]
# Orchard bench. Two tiers of crates face each aisle.
fruit=Pile(.42)
box(0,60,0,610,120,5080,dark,5)
box(0,390,0,300,560,5060,oak,6)
for s in [-1,1]:
    for k in range(6):box(s*215,240,(k-2.5)*1000,150,250,50,oak,4)
    box(s*372,205,0,12,60,5150,green,3)
for tier in range(2):
    for s in [-1,1]:
        for k in range(5):
            z=(k-2)*1015
            x=s*[232,108][tier]
            y=[372,735][tier]
            place=crate(x,y,z,[282,212][tier],118,960,.3,s)
            kind=(k*2+tier*3+(s>0))%5
            shape,tone=kinds[kind]
            rows,cols,step=([3,12,78] if kind<4 else [1,6,155])
            if tier:rows=2 if kind<4 else 1
            for a in range(rows):
                for q in range(cols):
                    for layer in range(2 if kind<4 and (a+q)%2 else 1):
                        p=place((a-(rows-1)/2)*80+rng.uniform(-6,6),18+layer*50,(q-(cols-1)/2)*step+rng.uniform(-7,7))
                        fruit.body(p,shape,tone,10,rng.uniform(0,6),rng.uniform(-.6,.6),rng.uniform(-.5,.5))
            box(s*[381,222][tier],[352,712][tier],z,6,72,250,ink,2)
            for line in range(2):box(s*[384.6,225.6][tier],[364,724][tier]-line*24,z,1,8,[170,110][line],label,0)
# Chalk rail and lamps of the bench.
for z in [-2450,2450]:rod((0,650,z),(0,1500,z),17,ink,14)
box(0,1500,0,46,46,4960,ink,8)
for k in range(5):
    lathe(0,1330,(k-2)*1015,[(12,170),(24,146),(74,60),(116,8),(110,6),(68,54),(6,130)],green,28)
    lathe(0,1338,(k-2)*1015,[(0,0),(34,10),(38,34),(18,62),(0,66)],"fff0c4",16)
fruit.done()
save("Obstbank")

# Bakery rack. Sloping boards with loaves, rolls, pretzels and baguettes.
bread=Pile(.78)
def crust(h,t):
    ridge=.5+.5*m.sin(t*2+h*7)
    return (150+58*h+20*ridge,84+58*h+16*ridge,34+34*h)
def rye(h,t):return (112+84*max(0,h-.45),66+82*max(0,h-.45),36+74*max(0,h-.45))
def flour(h,t):
    cut=max(0,m.cos(2*t))**10
    return (170+58*h*(1-cut)+38*cut,106+76*h*(1-cut)+60*cut,54+80*h*(1-cut)+48*cut)
loaf=[(4,0),(74,3),(98,26),(94,56),(66,84),(30,97),(3,100)]
roll=[(3,0),(29,2),(39,17),(34,36),(17,47),(2,49)]
stick=[(3,0),(17,12),(27,60),(29,180),(28,330),(28,440),(18,494),(3,506)]
for z in [-2540,-850,850,2540]:box(0,890,z,704,1780,44,oak,8)
box(0,62,0,690,124,5080,dark,5)
box(0,900,0,26,1720,5060,"8c5c36",3)
box(0,1788,0,760,54,5170,dark,9)
for s in [-1,1]:
    for level in range(4):
        y=250+level*395
        for bay in range(3):
            z=(bay-1)*1692
            p=crate(s*186,y,z,324,62,1560,.2,s)
            what=(bay+level+(s>0))%4
            if level==0:what=3
            if what==0:
                for q in range(7):bread.body(p(rng.uniform(-8,8),12,(q-3)*212),loaf,flour if q%3 else rye,16,rng.uniform(0,6),0,0,1.18)
            elif what==1:
                for a in range(3):
                    for q in range(16):bread.body(p((a-1)*88,12,(q-7.5)*92+rng.uniform(-7,7)),roll,crust,10,rng.uniform(0,6),0,0,1.25)
            elif what==2:
                for a in range(2):
                    for q in range(8):bread.body(p((a-.5)*138,14,(q-3.5)*184),[(3,0),(48,4),(62,22),(52,44),(20,58),(3,60)],rye if a else crust,14,rng.uniform(-.2,.2),0,0,1.5)
            else:
                for a in range(4):
                    for q in range(3):bread.body(p((a-1.5)*68,38+(a%2)*8,(q-1)*516-250),stick,crust,9,0,m.pi/2,0,1.,0.)
            box(s*362,y+2,z,5,58,300,ink,2)
            for line in range(2):box(s*365,y+13-line*19,z,1,7,[190,120][line],label,0)
        # Warm light under every board above.
        if level:box(s*330,y-34,0,13,9,5000,"ffe9b4",1)
bread.done()
save("Brotregal")

# Roaster at the entrance side, bean silos behind it.
beans=Pile(.36)
def roast(h,t):return (84+22*m.sin(t*9+h*40),53+13*m.sin(t*7),34)
def light(h,t):return (132+22*m.sin(t*9+h*40),84+16*m.sin(t*7),46)
box(0,60,0,690,120,5120,dark,5)
box(0,505,850,700,770,3380,"3a2a22",8)
for s in [-1,1]:
    for k in range(34):box(s*356,505,-790+k*99.4,14,740,86,["8a5836","7d4e30","9a6843"][k*5%3],0)
    box(s*366,868,850,10,10,3380,gold,2)
box(0,912,850,752,44,3420,ivory,9)
for k in range(8):
    z=-600+k*415
    for s in [-1,1]:
        x=s*188
        box(x,1000,z,190,130,170,ink,12)
        tube([(x+s*96,1010,z),(x+s*140,1000,z),(x+s*150,962,z)],17,steel)
        box(x+s*110,1046,z,50,16,70,gold,4)
        lathe(x,1062,z,[(96,0),(100,8),(100,520),(96,528)],glass,24)
        beans.body((x,1064,z),[(2,0),(90,1),(93,6),(93,230+110*((k*3+(s>0))%4)),(60,262+110*((k*3+(s>0))%4)),(2,270+110*((k*3+(s>0))%4))],light if (k+(s>0))%3==0 else roast,24)
        lathe(x,1590,z,[(0,40),(30,40),(36,18),(106,12),(106,0),(0,0)],ink,24)
        box(x+s*103,1230,z,3,110,130,label,1)
        for line in range(3):box(x+s*105,1262-line*24,z,1,[13,7,7][line],[90,74,52][line],["7a3b28",ink,ink][line],0)
# Drum roaster, axis along the aisle.
box(0,250,-1790,600,260,1080,ink,16)
for z in [-2190,-1400]:box(0,560,z,420,430,70,"8c2f26",14)
rod((0,900,-2230),(0,900,-1360),268,"a5392d",48)
for z in [-2235,-1355]:rod((0,900,z-16),(0,900,z+16),288,ink,48)
rod((0,900,-1338),(0,900,-1322),180,steel,40)
rod((0,900,-1326),(0,900,-1312),96,glass,32)
rod((0,900,-1330),(0,900,-1318),104,gold,32)
for i in range(12):rod((262*m.sin(i*m.tau/12),900+262*m.cos(i*m.tau/12),-1336),(262*m.sin(i*m.tau/12),900+262*m.cos(i*m.tau/12),-1318),11,gold,10)
lathe(0,1180,-1590,[(60,0),(64,110),(188,330),(196,344),(182,344),(56,116),(52,0)],steel,36)
beans.body((0,1420,-1590),[(2,0),(120,2),(146,40),(80,62),(2,74)],light,24)
tube([(0,1130,-2090),(0,1500,-2090),(0,1760,-2100),(0,2060,-2160)],66,steel)
lathe(0,440,-1140,[(0,0),(230,0),(296,24),(300,110),(286,110),(282,34),(0,30)],steel,48)
beans.body((0,474,-1140),[(2,0),(270,1),(272,18),(180,34),(60,28),(2,30)],roast,40)
rod((0,440,-1140),(0,560,-1140),16,gold,16)
for a in range(3):
    t=a*m.tau/3
    rod((0,520,-1140),(236*m.cos(t),520,-1140+236*m.sin(t)),9,gold,10)
box(0,300,-1140,180,300,180,ink,10)
rod((272,1010,-1500),(300,1010,-1500),52,ivory,24)
rod((272,1010,-1660),(300,1010,-1660),40,ivory,24)
beans.done()
save("Roestbar")

# Sacks of green coffee on pallets, with a tasting ledge above.
jute=Pile(.95)
def cloth(h,t):
    weave=9*m.sin(t*38)*m.sin(h*60)
    print_=1 if .3<h<.62 and abs(m.cos(t))>.93 else 0
    return (186+weave-82*print_,150+weave-96*print_,100+weave-62*print_)
raw=Pile(.6)
def green_bean(h,t):return (150+18*m.sin(t*9+h*40),150+16*m.sin(t*7),96)
sack=[(4,0),(150,4),(182,50),(192,190),(184,330),(168,410),(176,446),(170,470),(140,440)]
for k in range(4):
    z=(k-1.5)*1270
    for s in [-1,1]:box(s*270,40,z,90,80,1180,oak,4)
    for q in range(9):box(0,92,z+(q-4)*132,720,24,104,slat,3)
    for s in [-1,1]:
        for q in range(3):
            x,zz=s*184+rng.uniform(-3,3),z+(q-1)*392
            jute.body((x,104,zz),sack,cloth,28,rng.uniform(-.3,.3)+(0 if s>0 else m.pi),0,0,.94,.02)
            raw.body((x,520,zz),[(2,0),(130,2),(146,20),(90,48),(2,58)],roast if (k+q)%2 else green_bean,20,0,0,0,.94)
for z in [-2520,-840,840,2520]:box(0,900,z,40,1700,52,ink,6)
box(0,1190,0,420,34,5160,oak,8)
box(0,1650,0,420,34,5160,oak,8)
for s in [-1,1]:box(s*204,1218,0,8,30,5150,gold,2)
for level in range(2):
    for k in range(17):
        for s in [-1,1]:
            z=-2320+k*290
            y=[1208,1668][level]
            if (k+level)%3:
                h=[210,176][(k+level)%2]
                box(s*102,y+h/2,z,128,h,84,["7a3b28","244b41","c7853d","314e63"][(k*3+level+(s>0))%4],10)
                box(s*167,y+h*.5,z,2,h*.42,62,label,1)
                box(s*102,y+h+6,z,120,16,14,"d8aa62",3)
            else:
                lathe(s*102,y,z,[(0,0),(46,0),(52,10),(52,150),(40,166),(40,176),(0,176)],glass,20)
                raw.body((s*102,y+4,z),[(2,0),(46,1),(48,8),(48,112),(20,124),(2,126)],roast if k%2 else green_bean,16)
                lathe(s*102,y+172,z,[(0,26),(40,24),(44,12),(44,0),(0,0)],oak,20)
jute.done();raw.done()
save("Kaffeelager")
