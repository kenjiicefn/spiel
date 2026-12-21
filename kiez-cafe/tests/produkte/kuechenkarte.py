"""Blender 4.3 from projekt
blender -b -t 3 -P ../tests/produkte/kuechenkarte.py
godot --headless --script ../tests/produkte/import.gd -- --karte
"""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from formen import *
rng=random.Random(741)
U=rng.uniform
sin,cos=m.sin,m.cos
cream,cocoa,jam,toast='ffebc1','48201a','b31332','c46c27'

def drop(x,y,z,rx,ry,rz,c,tilt=0,rough=0):
    b.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=v(x,y,z))
    o=b.context.object
    for p in o.data.vertices:
        p.co*=1+U(-rough,rough)
    for f in o.data.polygons:f.use_smooth=True
    o.scale=(rx*.001,rz*.001,ry*.001)
    o.rotation_euler.y=tilt
    finish(o,c)

def swirl(x,y,z,r,h):
    pts=[]
    for j in range(43):
        f=j/42
        t=f*m.tau*3.1
        pts.append((x+r*(1-f)*cos(t),y+h*f,z+r*(1-f)*sin(t)))
    tube(pts,r*.35,cream)
    for j,p in enumerate(b.context.object.data.splines[0].bezier_points):
        p.radius=1.1-.99*(j/42)**4

def cherry(x,y,z):
    drop(x,y,z,9,8,9,jam)
    tube([(x,y+5,z),(x+3,y+14,z),(x+10,y+19,z-4)],.8,'593922')

for mocha in (False,True):
    crust,ridge=('682d1b','a0592c') if mocha else ('bb5c18','edaa4b')
    box(0,8,0,154,16,136,crust,7)
    for k in range(8):
        box(-70+k*20,17,0,6,9,131,ridge,2.7)
        box(0,17,-63+k*18,147,8,6,ridge,2.7)
    for j in range(3):
        tube([(-68+i*8,22.7+sin(i*2),28*sin(.52*i)+j*21-21) for i in range(18)],1.9,cocoa if mocha else 'ad4d14')
    swirl(-33,27,-16,21,32)
    cherry(-33,59,-16)
    for x,z in [(24,19),(49,11),(31,-9)]:
        drop(x,31,z,11,10,11,'42231c' if mocha else '353454',rough=.05)
        if mocha:box(x,41,z,11,2,2,toast,.5)
        else:drop(x,41,z,3,1,3,'171830')
    save('Waffel'+str(int(mocha)))

for dark in (False,True):
    tone='3c2422' if dark else green
    lathe(0,0,0,[(0,0),(32,0),(34,4),(32,8),(21,13),(23,19),(49,45),(56,60),(56,66),(0,66)],tone)
    for r,h in [(32,6),(55,59),(56,64)]:
        lathe(0,0,0,[(r-1,h),(r+2,h),(r+2,h+2),(r-1,h+2)],gold)
    for j,(x,y,z) in enumerate([(-23,81,10),(22,83,10),(0,104,-17)]):
        flavor=([cream,'f9c9ae','fff1cd'],[cocoa,'ba7241','ddaa79'])[dark][j]
        drop(x,y,z,30,30,31,flavor,rough=.065)
        for k in range(10):
            t=m.tau*k/10
            drop(x+26*cos(t),y-6,z+26*sin(t),6,6,6,flavor,rough=.12)
        for k in range(7):
            a=U(0,6)
            drop(x+18*cos(a),y+23,z+18*sin(a),2.6,2,2,cocoa if dark else 'e7957a')
    for j in range(3):
        tube([(-39+i*5,89+26*sin(m.pi*i/16),j*7+6+4*sin(i*.57)) for i in range(17)],1.7,cocoa if dark else jam)
    box(32,125,-20,32,71,5,'cf8741',2,-.25)
    for j in range(7):
        box(32,99+9*j,-10-j*2.28,30,1.8,2,'945329',.4,-.25)
    cherry(-5,135,-14)
    save('Eis'+str(int(dark)))

for dark in (False,True):
    liquid='996142' if dark else 'f0b5aa'
    lathe(0,0,0,[(0,0),(38,0),(38,6),(22,14),(22,28),(32,42),(49,155),(49,160),(46,160),(29,44),(0,38)],glass)
    lathe(0,0,0,[(0,37),(29,43),(45,153),(0,153)],liquid)
    for y,r in [(8,34),(42,32),(157,49)]:
        lathe(0,0,0,[(r-2,y),(r+1,y),(r+1,y+3),(r-2,y+3)],steel)
    lathe(0,0,0,[(37,78),(41,78),(45,111),(38,111)],cocoa if dark else green)
    drop(0,95,43,9,14,2,gold,.46)
    tube([(-4,88,45),(1,95,45),(4,102,45)],1,green)
    swirl(0,158,0,35,52)
    for j in range(15):
        rod((20+j*2.7,146+j*7,-17),(20+(j+1)*2.7,153+j*7,-17),4.8,cream if j%2 else (cocoa if dark else jam),12)
    if dark:
        for i in range(18):
            a=i*2.3
            drop(21*cos(a),186+U(-5,4),21*sin(a),3,3,2,cocoa)
    else:cherry(-14,201,7)
    save('Shake'+str(int(dark)))

# Separate crust meshes allow the existing press animation to bind its toast shader.
for top in (False,True):
    box(0,0,0,159,23 if top else 19,109,'d99848',9)
    if top:
        for i in range(-4,5):
            box(i*16,11.4,0,5,1.7,96,'713415',.8)
        for j in range(38):
            drop(U(-66,66),12,U(-41,41),2.8,1,1.4,'ffdea0',U(-.3,.3))
    # Blistered crust on both long cut edges.
    for side in (-1,1):
        for j in range(13):
            drop(-65+j*10.6,U(-3,3),side*54,U(1.6,3.8),U(.65,1.8),.9,'9b5123' if j%3 else 'ffe4af')
    save('Kruste'+str(int(top)))
for j in range(12):
    a=j*m.tau/12
    drop(65*cos(a),1,46*sin(a),19,5,14,'558437' if j%2 else '759835',rough=.16)
for x in [-47,0,47]:
    rod((x,3,22),(x,10,22),32,'bb3019')
    rod((x,10,22),(x,11,22),25,'ed6233')
box(0,12,0,147,6,102,'ffc544',2)
for x in [-47,42]:drop(x,9,52,17,6,8,'ffbd38')
for i in range(9):
    drop(-58+i*14.5,10,49+U(-3,3),8,2,7,'306b31',U(-.45,.45))
save('Belag')
