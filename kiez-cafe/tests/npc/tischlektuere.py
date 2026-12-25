"""Table reading props: laptop, open book, folded newspaper, sketchbook, menu tent.
Blender 4.3, millimetres. The guest sits on the -z side, y=0 is the table top.
Run: KIEZ_OUT=/tmp/barista python tischlektuere.py, then tischlektuere_import.gd."""
import sys, os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","produkte"))
from formen import *
random.seed(7)
metal,dark,ink2="b4bfbd","22302f","3a4644"

def solid(pts,faces,c,r=0,turn=None):
    if turn: pts=[turn(p) for p in pts]
    mesh=b.data.meshes.new("Teil")
    mesh.from_pydata([v(*p) for p in pts],[],faces)
    mesh.validate()
    o=b.data.objects.new("Teil",mesh)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    b.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    b.ops.object.mode_set(mode="EDIT")
    b.ops.mesh.select_all(action="SELECT")
    b.ops.mesh.normals_make_consistent(inside=False)
    b.ops.object.mode_set(mode="OBJECT")
    finish(o,c,r)

def prism(outline,z0,z1,c,r=0,turn=None):
    n=len(outline)
    solid([(x,y,z) for z in (z0,z1) for x,y in outline],
        [tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c,r,turn)

def plate(x,z,w,d,y0,y1,rad,c,r=0,turn=None,k=6):
    # Rounded rectangle lying flat, extruded upwards.
    o=[]
    for cx,cz,a0 in ((x+w/2-rad,z+d/2-rad,0),(x-w/2+rad,z+d/2-rad,90),(x-w/2+rad,z-d/2+rad,180),(x+w/2-rad,z-d/2+rad,270)):
        for i in range(k+1):
            a=m.radians(a0+90*i/k)
            o.append((cx+rad*m.cos(a),cz+rad*m.sin(a)))
    n=len(o)
    solid([(px,y,pz) for y in (y0,y1) for px,pz in o],
        [tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],c,r,turn)

def laptop():
    plate(0,0,320,216,3,15,14,metal,2)
    for x in (-130,130):
        for z in (-84,84): plate(x,z,26,12,0,4,5,dark)
    plate(0,28,286,96,14.6,15.6,6,ink2)
    for row in range(5):
        wide=row==0
        for col in range(3 if wide else 13):
            if wide: x,w=((-107,58),(0,142),(107,58))[col]
            else: x,w=(col-6)*21.4,18.2
            plate(x,-9+row*18.4,w,15,15,18.4,3,dark,0,None,2)
    plate(0,-66,112,68,14.8,15.7,6,"9ba7a5")
    hinge,lean=(17,104),.25
    def lid(p):
        # Local plate coordinates: x, depth over the lid, height above its inner side.
        x,y,z=p
        return (x,hinge[0]+z*m.cos(lean)+y*m.sin(lean)*-1,hinge[1]+z*m.sin(lean)+y*m.cos(lean))
    plate(0,107,320,214,0,7,14,metal,1.5,lid)
    plate(0,108,310,203,-1,.6,10,dark,0,lid)
    plate(0,110,292,182,-1.6,0,4,"f2f6f3",0,lid)
    plate(0,192,292,18,-2,0,3,"2f7d6b",0,lid)
    for i in range(3): plate(-134+i*11,192,6,6,-2.5,0,2.9,("f4bd6f","72ebc0","e0714f")[i],0,lid,3)
    plate(-104,101,62,146,-2,0,4,"dbe7e1",0,lid)
    for i in range(6): plate(-106,160-i*21,42,5,-2.5,0,2,"7f9992",0,lid,2)
    for i in range(7): plate(36-random.uniform(0,26),166-i*10,150-random.uniform(0,40),4,-2.5,0,1.9,"556662",0,lid,2)
    for i,h in enumerate((22,40,31,55,47,66)): plate(-34+i*30,30+h/2,19,h,-2.5,0,3,"2f7d6b" if i<5 else "da812a",0,lid,2)
    rod((-120,17,104),(-60,17,104),5,dark)
    rod((60,17,104),(120,17,104),5,dark)
    save("Tischlaptop")

def curve(x,side):
    # Page height of an open book at distance x from the spine.
    t=x/150.
    return 6+17*m.sin(m.pi*min(1,t)**.55)*(1-.55*t)

def page(side,x0,x1,z0,z1,lift,thick,c,n=12):
    xs=[x0+(x1-x0)*i/n for i in range(n+1)]
    top=[(side*x,curve(x,side)+lift) for x in xs]
    low=[(side*x,max(3.,curve(x,side)+lift-thick)) for x in reversed(xs)]
    prism(top+low,z0,z1,c)

def book():
    for side in (-1,1):
        plate(side*78,0,150,222,0,4,5,"8f3a2f",.8)
        page(side,1,146,-104,104,0,30,"f3e6c8")
        for i in range(4): page(side,1,146-i*1.4,-104+i*.6,104-i*.6,.5+i*.35,.4,("fff4da","f0e2c0")[i%2])
        for i in range(17):
            if side>0 and i<2: continue
            end=random.uniform(70,96) if i in (7,16) else 128
            page(side,16,end if side>0 else 132-(0 if end>120 else 30),84-i*10.4,86.2-i*10.4,2,.5,"857763",8)
    page(1,34,108,72,80,2,.6,"5a4a3a",8)
    plate(0,0,9,222,0,7,3,"8f3a2f")
    tube([(4,12,96),(9,20,20),(6,21,-60),(12,17,-112),(20,3,-134)],1.6,"c99b55")
    save("Tischbuch")

def newspaper():
    # Folded once, the upper half bulges a little over the fold.
    def fold(x,z): return 3.2+5.5*m.exp(-((z-112)/34)**2)+1.6*m.sin((x+160)/320*m.pi)
    def sheet(x0,x1,z0,z1,lift,c,nx=10,nz=10):
        pts=[];faces=[]
        for layer in (0,1):
            for j in range(nz+1):
                for i in range(nx+1):
                    x=x0+(x1-x0)*i/nx;z=z0+(z1-z0)*j/nz
                    pts.append((x,(fold(x,z)+lift) if layer else max(0,fold(x,z)+lift-1.4),z))
        w=nx+1;s=w*(nz+1)
        for j in range(nz):
            for i in range(nx):
                a=j*w+i
                faces+=[(a,a+1,a+w+1,a+w),(s+a,s+a+w,s+a+w+1,s+a+1)]
        rim=[i for i in range(w)]+[j*w+nx for j in range(1,nz+1)]+[nz*w+i for i in range(nx-1,-1,-1)]+[j*w for j in range(nz-1,0,-1)]
        for i in range(len(rim)):
            a,c2=rim[i],rim[(i+1)%len(rim)]
            faces.append((a,c2,s+c2,s+a))
        solid(pts,faces,c)
    for i in range(4): sheet(-160+i*1.5,160-i*2.2,-118+i*2.6,118,-1.8+i*.9,("e4dcc8","ece5d3","e4dcc8","f1ebdc")[i])
    top=1.1
    # The headline is at the far edge for the guest, the text runs towards the seat.
    sheet(-140,140,84,100,top+.25,"26302e",10,2)
    sheet(-140,140,76,78,top+.25,"26302e",10,1)
    sheet(-140,-8,2,66,top+.25,"8fa6a0",6,5)
    sheet(-126,-60,8,38,top+.5,"5d7a72",4,3)
    sheet(-70,-24,8,54,top+.5,"d9a25c",4,4)
    for col in range(4):
        x=-140+col*71.5
        for i in range(17 if col>1 else 10):
            z=(66 if col>1 else -10)-i*9.6
            if z<-106: break
            sheet(x,x+(62 if i%6!=5 else 38),z-3.2,z,top+.3,"7d7a70",3,1)
    save("Tischzeitung")

def sketchbook():
    plate(0,0,226,166,0,3,6,"3b4d62",.6)
    for i in range(5): plate(2,-1,216-i*.7,156-i*.7,3+i*1.1,3.9+i*1.1,4,("f7f1e2","ebe3d0")[i%2])
    y=9
    for i in range(19):
        x=-99+i*11
        ring=[(x,y-4+9*m.cos(a),80+9*m.sin(a)) for a in [m.tau*k/12 for k in range(13)]]
        tube(ring,1.1,"9aa5a3")
    # Drawing of a steaming cup, upright for the guest on the -z side.
    line="42505a"
    def pen(points,r=1.0): tube([(-x,y-.4,z) for x,z in points],r,line)
    pen([(-46,22),(-41,-14),(-28,-32),(12,-32),(25,-14),(30,22)],1.2)
    pen([(-8+38*m.cos(a),22+8*m.sin(a)) for a in [m.tau*k/20 for k in range(21)]],1.2)
    pen([(29,12),(46,10),(47,-8),(24,-14)],1.2)
    pen([(-62,-38),(-30,-43),(16,-43),(48,-38)],1.2)
    for x in (-24,-6,12): pen([(x,36),(x+6,45),(x-3,53),(x+4,62)],.9)
    for i in range(9): pen([(18-i*2.2,14-i*4.4),(24-i*2.4,8-i*4)],.6)
    a,bb=(84,11,-52),(54,11,38)
    rod(a,bb,3.6,"d99a3c",6)
    d=[(bb[i]-a[i])/95 for i in range(3)]
    tip=[a[i]-d[i]*9 for i in range(3)]
    rod(tip,a,1.6,"2b3230",8)
    rod([bb[i]+d[i]*1 for i in range(3)],[bb[i]+d[i]*7 for i in range(3)],3.9,"c86a5c",12)
    save("Tischskizze")

def tent():
    plate(0,0,232,118,0,20,16,"7d4a2f",4)
    plate(0,0,206,58,19,21.5,8,"4f2d1c")
    for side in (-1,1):
        def lean(p,side=side):
            x,z,q=p[0],p[2],p[1]
            a=.177
            return (x*side,20+z*m.cos(a)+q*m.sin(a)*0,side*(46+q*m.cos(a)-z*m.sin(a)))
        plate(0,127,196,254,-4,3,12,"1d4a3c",1.2,lean)
        for y in (24,230): plate(0,y,160,4,2.5,4.6,1.9,"dbab63",0,lean,3)
    rod((-92,268,0),(92,268,0),5,"dbab63",16)
    save("Tischaufsteller")
laptop(); book(); newspaper(); sketchbook(); tent()
