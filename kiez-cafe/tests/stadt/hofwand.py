"""Arched courtyard window, climbing plant on a trellis and wall lantern.
Blender 4.3, millimetres, wall plane is z=0, front looks to +z.
Run: KIEZ_OUT=/tmp/barista python hofwand.py, then hofwand_import.gd in Godot."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
random.seed(14)
stone,frame,pane,shutter,brass,clay="d9ccb2","2f3b3a","4d6470","2f5b51","c99b55","a4553a"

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

def arch(w,h,n=14):
    r=w/2
    return [(-r,0),(r,0)]+[(r*m.cos(m.pi*i/n),h-r+r*m.sin(m.pi*i/n)) for i in range(n+1)]

# Window: opening 1100 x 2050 with voussoirs, keystone, sill, shutters.
def window():
    w,h=1100,2050
    r=w/2
    prism(arch(w,h),6,22,pane)
    for side in (-1,1): box(side*(r+75),(h-r)/2,30,150,h-r,76,stone,8)
    for i in range(9):
        a0,a1=m.pi*i/9+.012,m.pi*(i+1)/9-.012
        big=190 if i==4 else 150
        q=[(rr*m.cos(a),h-r+rr*m.sin(a)) for rr,a in ((r,a0),(r+big,a0),(r+big,(a0+a1)/2),(r+big,a1),(r,a1),(r,(a0+a1)/2))]
        prism(q,0,88 if i==4 else 68,stone,8)
    box(0,-55,70,w+380,110,190,stone,14)
    for x in (-r+28,r-28): box(x,(h-r)/2,34,56,h-r,40,frame,5)
    box(0,28,34,w-60,56,40,frame,5)
    box(0,h/2,36,46,h-50,42,frame,5)
    for y in (h-r,720): box(0,y,37,w-60,44,42,frame,5)
    last=None
    for i in range(15):
        a=m.pi*i/14
        p=((r-28)*m.cos(a),h-r+(r-28)*m.sin(a),34)
        if last: rod(last,p,24,frame,8)
        last=p
    for side in (-1,1):
        x=side*(r+75+75+235)
        box(x,(h-r)/2+20,26,440,h-r-20,40,shutter,8)
        for k in range(17):
            box(x,120+k*((h-r-190)/16),52,350,46,16,shutter,4,angle=.42)
        for y in (190,h-r-150): box(x-side*225,y,40,26,60,46,ink,4)
        box(side*(r+75+75+455),(h-r)*.45,40,20,90,30,ink,4)
    # Flower box with geraniums.
    box(0,55,185,w-160,170,190,clay,18)
    for i in range(34):
        x=random.uniform(-430,430)
        y=random.uniform(150,270)
        z=random.uniform(120,270)
        leaf((x,y,z),random.uniform(60,95),random.choice(("4c7a45","3c6639","5d8a4e")))
    for i in range(20):
        x,y,z=random.uniform(-430,430),random.uniform(230,330),random.uniform(140,270)
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.034,location=v(x,y,z))
        finish(b.context.object,random.choice(("c4453a","d9604c","e9a08e")))
    save("Hoffenster")

leaves={}
def leaf(at,size,c):
    # Folded ivy leaf with five points, tilted at random and facing outwards.
    shape=[(0,-.5),(.34,-.42),(.5,-.05),(.28,.08),(.22,.36),(0,.55),(-.22,.36),(-.28,.08),(-.5,-.05),(-.34,-.42)]
    yaw,pitch,roll=random.uniform(-.7,.7),random.uniform(-.75,.1),random.uniform(-.8,.8)+m.pi
    pts,faces=leaves.setdefault(c,([],[]))
    base=len(pts)
    def place(x,y,z):
        x,y=x*m.cos(roll)-y*m.sin(roll),x*m.sin(roll)+y*m.cos(roll)
        y,z=y*m.cos(pitch)-z*m.sin(pitch),y*m.sin(pitch)+z*m.cos(pitch)
        x,z=x*m.cos(yaw)+z*m.sin(yaw),-x*m.sin(yaw)+z*m.cos(yaw)
        return v(at[0]+x*size,at[1]+y*size,at[2]+z*size)
    pts.append(place(0,-.05,.13))
    for x,y in shape: pts.append(place(x,y,0))
    faces.extend((base,base+1+i,base+1+(i+1)%10) for i in range(10))

def flush():
    for c,(pts,faces) in leaves.items():
        mesh=b.data.meshes.new("Laub")
        mesh.from_pydata(pts,[],faces)
        o=b.data.objects.new("Laub",mesh)
        b.context.collection.objects.link(o)
        b.context.view_layer.objects.active=o
        finish(o,c)
    leaves.clear()

old_save=save
def save(name):
    flush()
    old_save(name)

def trellis():
    w,h=2300,4300
    for i in range(6): box(-w/2+i*w/5,h/2+260,34,38,h,26,"6b4a34",4)
    for i in range(10): box(0,420+i*(h-240)/9,56,w+90,34,22,"7b573d",4)
    box(0,190,190,w*.62,380,380,clay,26)
    box(0,372,190,w*.62+50,46,420,clay,14)
    box(0,384,190,w*.62-60,30,320,"3a2a20",2)
    stems=[]
    for k in range(7):
        x=-600+k*200
        last=(x,380,170)
        points=[last]
        drift=random.uniform(-.9,.9)
        height=random.uniform(.62,1)*h
        for j in range(1,12):
            y=380+height*j/11
            last=(x+drift*(y-380)*.24+110*m.sin(j*1.3+k),y,66+22*m.sin(j*2.1+k))
            points.append(last)
        tube(points,11,"5a4433")
        stems.append(points)
    for points in stems:
        for j in range(1,len(points)):
            for n in range(15):
                f=random.random()
                p=[points[j-1][i]*(1-f)+points[j][i]*f for i in range(3)]
                spread=190*(1-.35*j/len(points))
                q=(max(-w/2-40,min(w/2+40,p[0]+random.gauss(0,spread))),p[1]+random.gauss(0,110),random.uniform(75,170))
                leaf(q,random.uniform(110,190),random.choice(("3f6a3f","4f7d47","2f5636","648f4f","3a6440")))
    save("Spalier")

def lantern():
    lathe(0,0,0,[(0,-70),(62,-70),(70,-60),(70,60),(62,70),(0,70)],ink,24)
    tube([(0,10,0),(0,120,120),(0,150,260),(0,90,330)],13,ink)
    rod((0,95,330),(0,20,330),9,brass,12)
    lathe(0,-20,330,[(0,56),(30,50),(140,6),(150,-6),(140,-10),(0,-6)],ink,32)
    lathe(0,-260,330,[(92,0),(118,226)],"fff0cf",32)
    lathe(0,-276,330,[(0,-12),(40,-10),(98,8),(98,20),(0,20)],ink,32)
    for k in range(4):
        a=m.tau*k/4+m.pi/4
        rod((95*m.cos(a),-262,330+95*m.sin(a)),(122*m.cos(a),-30,330+122*m.sin(a)),6,ink,8)
    save("Wandlaterne")
window(); trellis(); lantern()
