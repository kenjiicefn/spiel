"""From projekt: blender -b -t 4 -P ../tests/produkte/konditorei.py
godot --headless --script ../tests/produkte/import.gd -- --bakery
"""
import sys, os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from formen import *

rng=random.Random(286)
cream,berry,cocoa,crust="fff0c9","ae183c","46211a","bd6325"

def grid(name,rows,n,point,colours,shade,closed=False,uv=False):
    verts=[]
    faces=[]
    coords=[]
    for j in range(rows):
        for k in range(n):
            pos=point(j,k*m.tau/n)
            verts.append(v(*pos))
            coords.append((.5+pos[0]/1000,min(.99,.025+pos[1]*.00105)))
            if j:
                a=(j-1)*n+k
                d=(j-1)*n+(k+1)%n
                faces.append((a,d,d+n,a+n))
    if closed:
        faces.extend([tuple(reversed(range(n))),tuple(range((rows-1)*n,rows*n))])
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new(name,mesh)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    for c in colours:
        finish(o,c)
    for f in mesh.polygons:
        f.use_smooth=True
        f.material_index=shade(f.index//n,f.index%n)
    if uv:
        layer=mesh.uv_layers.new()
        for f in mesh.polygons:
            # The label reads the right way round on the back as well.
            back=f.index<(rows-1)*n and n//4<=f.index%n<3*n//4
            for i in f.loop_indices:
                x,y=coords[mesh.loops[i].vertex_index]
                layer.data[i].uv=(1-x if back else x,y)

def fruit(x,y,z,r,c):
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r*.001,location=v(x,y,z))
    o=b.context.object
    for face in o.data.polygons:
        face.use_smooth=True
    finish(o,c)
    return o

# Individual overlapping pastry folds, with browned edges and a flat underside.
def croissant(j,a):
    t=j/72-1
    u=t*1.38
    phase=(abs(t)*5.2+.22*m.cos(a)+.045*m.sin(3*a+u))%1
    r=49*(1-.98*abs(t))**.61*(.85+.14*phase+.03*m.sin(phase*25))
    return (104+r*m.cos(a))*m.sin(u),max(0,r*(.96+m.sin(a))),65-(104+r*m.cos(a))*m.cos(u)

def colour(j,k):
    a=k*m.tau/36
    u=(j+.5)/72-1
    phase=(abs(u)*5.2+.22*m.cos(a)+.045*m.sin(3*a+u*1.38))%1
    if phase<.08:return 0
    if phase>.92:return 3
    return 2 if m.sin(a)>.12 else 1

grid('Butterlagen',145,36,croissant,['a44a16','d67d29','ed9c37','ffcf72'],colour,True)
save("Croissant")

def donut(j,a,frost=False):
    wave=1.2*m.sin(7*a)+.7*m.cos(11*a)
    u=j*m.tau/28
    if frost:
        sag=.55*max(0,m.sin(9*a))**8+.28*max(0,m.cos(13*a))**4
        u=-.13-sag+(m.pi+.26+sag)*j/16
    r=34+wave+(2 if frost else 0)
    d=65+r*m.cos(u)
    return d*m.cos(a),max(0,30+r*.88*m.sin(u)),d*m.sin(a)

grid("Hefeteig",29,72,donut,[crust,"eca65a"],lambda j,k:int(j in [0,13,14,27]))
grid("Glasur",17,72,lambda j,a:donut(j,a,True),["e77891"],lambda j,k:0)
for i in range(44):
    a=i*2.4
    u=rng.uniform(.78,2.38)
    d=65+36*m.cos(u)
    x,y,z=d*m.cos(a),30+(36+1.2*m.sin(7*a)+.7*m.cos(11*a))*.88*m.sin(u),d*m.sin(a)
    dx,dz=4*m.cos(i),4*m.sin(i)
    rod((x-dx,y+1,z-dz),(x+dx,y+1,z+dz),1.6,[cream,cocoa,'83b697','ffd455'][i%4],8)
save("Donut")

def wrapper(j,a):
    r=57+12*j+2.7*m.cos(32*a)
    return r*m.cos(a),j*85,r*m.sin(a)
grid("Papier",2,128,wrapper,["af6841","804329"],lambda j,k:(k//2)%2,True)
def cap(j,a):
    u=j*m.pi/32
    r=(78+2*m.sin(7*a)+1.4*m.sin(13*a))*m.cos(u)
    return r*m.cos(a),81+56*m.sin(u)+2*m.sin(5*a)*m.cos(u),r*m.sin(a)
grid("Schokokuppel",17,56,cap,["834322"],lambda j,k:0,True)
for i in range(24):
    x,y,z=cap(3+i%12,i*2.4)
    fruit(x,y,z,6+i%3,cocoa)
save("Muffin")

for mocha in (False,True):
    if mocha:
        lathe(0,0,0,[(0,0),(78,0),(92,38),(91,43),(83,42),(79,12),(0,12)],crust)
        lathe(0,0,0,[(0,9),(79,9),(85,40),(80,44),(0,44)],cocoa)
        for i in range(42):
            a=i*m.tau/42
            fruit(87*m.sin(a),40,87*m.cos(a),5,crust)
        top=44
    else:
        for i in range(3):
            y=i*29
            lathe(0,y,0,[(0,0),(85,0),(89,4),(89,18),(86,20),(0,20)],'c78441')
            lathe(0,y,0,[(0,19),(90,19),(91,26),(88,29),(0,29)],cream)
        lathe(0,0,0,[(0,86),(91,86),(92,91),(87,95),(0,95)],berry)
        top=95
    for i in range(10):
        a=i*m.tau/10
        x,z=65*m.sin(a),65*m.cos(a)
        def swirl(j,u):
            t=j/12
            r=(16+2.4*m.cos(6*u-6*t))*(1-t**1.7)
            return x+r*m.cos(u)+5*t**3,top+22*t,z+r*m.sin(u)
        grid("Sahne",13,36,swirl,["d4a47b" if mocha else cream],lambda j,k:0,True)
        if mocha:
            for s in [-1,1]:
                o=fruit(x+3.4*s,top+19,z,6,"351911")
                o.scale=(.54,1.52,.83)
        else:
            fruit(x,top+22,z,9,berry)
            fruit(x*.7,top+5,z*.7,6,"39314f")
    save("Mokka" if mocha else "Beere")

# Normalized volume. Original pack textures map upright on the front.
rows=[(0,.84,.72),(.035,.96,.93),(.18,1,1),(.41,.97,1.02),(.66,.98,.89),(.81,.99,.54),(.91,1,.08),(.93,1,.04),(.945,1,.08),(.96,1,.04),(.98,1,.07),(1,1,.04)]
def pouch(j,a):
    t,w,d=rows[j]
    u,vv=m.sin(a),m.cos(a)
    x=m.copysign(abs(u)**.48,u)
    z=m.copysign(abs(vv)**.52,vv)
    fold=.14*abs(u)**14*m.sin(t*m.pi)
    wrinkle=.028*m.sin(x*21+j)*m.sin(t*m.pi)
    return 500*x*w*(1-fold),1000*t,500*(z*d+wrinkle)
grid("Roestbeutel",len(rows),48,pouch,["ffffff"],lambda j,k:0,True,True)
save("Beutel",True)

# Dessert plate with a foot ring, a recessed well and a fine brass trim.
lathe(0,0,0,[(0,3),(58,3),(60,0),(66,0),(69,3),(96,7),(111,15),(112,18),(110,19),(96,12),(78,9),(0,9)],ivory)
lathe(0,0,0,[(110,14),(112,15),(112.4,17),(111,17)],gold)
save("Tortenteller")
