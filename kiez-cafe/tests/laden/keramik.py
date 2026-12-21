"""Aus projekt: blender -b --python-exit-code 1 -P ../tests/laden/keramik.py
Dann godot --headless --script ../tests/laden/keramik_import.gd mit gleichem KIEZ_OUT.
Profile in mm. Y ist die Höhe im Spiel.
"""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"produkte"))
from formen import b,m,v,box,rod,lathe,save,finish,materials,steel,gold,ivory
ink="132c30"
rust="96532e"

def section(name,profile,c,power=1):
    verts=[]
    faces=[]
    def polar(x):
        return m.copysign(abs(x)**power,x)
    for j,(rx,rz,h) in enumerate(profile):
        for k in range(80):
            a=m.tau*k/80
            verts.append(v(rx*polar(m.sin(a)),h,rz*polar(m.cos(a))))
            if j:
                i=j*80+k
                l=j*80+(k+1)%80
                faces.append((i-80,l-80,l,i))
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new(name,mesh)
    b.context.collection.objects.link(o)
    for f in mesh.polygons:
        f.use_smooth=True
    finish(o,c)
    shader=materials[c].node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.18 if name in ('Wasser','Porzellan') else .28
    if name=='Lichtring':
        shader.inputs['Emission Color'].default_value=(1,.55,.18,1)
        shader.inputs['Emission Strength'].default_value=1.6
    save(name+str(t))

for t in range(1,4):
    ceramic=['cabc94','edf4f3',ivory][t-1]
    trim=[rust,steel,gold][t-1]
    seat=['73432c','fafafa',ink][t-1]
    power=[1,.88,.75][t-1]
    if t==1:
        section('Sockel',[(0,0,1),(164,231,1),(166,232,18),(153,204,36),(112,144,75),(101,137,156),(139,182,214)],ceramic)
    base=[(0,0,143),(83,118,144),(128,174,157),(184,236,215),(216,282,296)] if t<3 else [(0,0,128),(158,208,128),(195,263,153),(211,281,194),(224,294,302)]
    section('Porzellan',base+[(230,306,365),(234,312,404),(234,312,438),(231,309,450),(217,295,457),(186,258,457),(173,247,446),(166,240,395),(143,202,326),(90,127,254),(71,94,224),(0,0,219)],ceramic,power)
    section('Wasser',[(116,162,283),(113,159,285),(0,0,285)],'64989c' if t>1 else '77908b',power)
    section('Sitz',[(211,287,462),(231,306,468),(233,309,482),(224,303,495),(198,281,498),(169,246,496),(158,232,486),(161,237,467),(180,259,462),(211,287,462)],seat,power)
    section('Deckel',[(0,0,-15),(210,287,-15),(231,309,-6),(230,309,8),(220,294,15),(0,0,15)],seat,power)
    if t==3:
        section('Messingband',[(232,310,389),(235,313,391),(235,313,403),(233,311,405)],gold,power)
        section('Lichtring',[(158,209,127),(171,225,132),(183,246,143)],'ffc580',power)
        section('Intarsie',[(198,270,16),(205,277,16)],gold,power)
    if t==1:
        for d in (-1,1):
            rod((138*d,24,44),(138*d,41,44),16,rust,6)
        rod((-413,0,-527),(-413,1820,-527),37,"756646")
        for y in (160,560,1350):
            rod((-413,y-22,-527),(-413,y+22,-527),44,rust)
            box(-413,y,-574,31,23,93,steel)
        rod((-413,1820,-527),(-413,1820,-640),37,rust)
        rod((-413,730,-527),(-200,730,-527),34,rust)
        rod((0,290,-473),(0,700,-473),86,"8e8266")
        rod((0,290,-480),(0,290,-245),86,"8e8266")
        box(0,858,-503,525,377,216,ceramic,42)
        box(0,1060,-503,552,40,242,"928469",14)
        rod((-195,984,-380),(-112,955,-358),23,steel)
        for i in range(12):
            h=24+74*abs(m.sin(i*12.3))
            box(-170+31*i,1035-h/2,-394,8,h,4,"a28b60")
    else:
        box(0,310,-446,390,278,336,ceramic,61)
        box(0,1206,-576,310,185,35,trim,16)
        box(0,1206,-551,294,167,17,ink,8)
        for d in (-1,1):
            r=54 if d<0 else 37
            rod((64*d,1206,-545),(64*d,1206,-526),r,trim,40)
            rod((64*d,1206,-526),(64*d,1206,-523),r-6,ceramic,40)
    for d in (-1,1):
        rod((110*d,478,-230),(110*d,520,-324),30,trim)
        rod((74*d,505,-323),(146*d,505,-323),36,trim)
        rod((145*d,505,-323),(149*d,505,-323),18,ink)
        for z in (-153,153):
            box(d*155,460,z,26,10,37,ink,4)
    rod((631,730,-612),(631,730,-411),18,trim)
    rod((631,730,-411),(436,730,-411),16,trim)
    rod((631,730,-610),(631,730,-575),44,trim)
    radius=94 if t>1 else 43
    rod((458,730,-411),(595,730,-411),radius,ivory,40)
    for d in (-1,1):
        x=526+d*69
        rod((x,730,-411),(x+d*3,730,-411),28,"ad8458")
    box(527,655,-411+radius,136,160,5,ivory)
    if t>1: box(532,850,-493,255,23,246,trim,9)
    if t==3:
        for d in (-1,1):
            for i in range(5):
                box(d*(382+54*i),1400,-578,44,2770,61,"854830" if i%2 else "ac6942",6)
        box(0,1400,-605,638,2770,55,ink,6)
        box(0,1514,-452,1230,63,307,ink,10)
        box(0,1509,-295,1235,10,12,gold)
        lathe(-380,1546,-440,[(0,0),(74,0),(103,150),(99,156),(0,156)],ivory)
        for i in range(17):
            a=i*2.4
            b.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=v(-380+67*m.sin(a),1770+46*m.cos(i),-440+67*m.cos(a)))
            leaf=b.context.object
            leaf.scale=(.035,.012,.136)
            leaf.rotation_euler=(.52+.19*(i%3),0,a)
            finish(leaf,["4c8358","285f46","91ae63"][i%3])
        lathe(374,1546,-440,[(0,0),(63,0),(63,131),(26,155),(26,188),(0,188)],"653b24")
        for i in range(5):
            rod((374,1710,-440),(374+(i-2)*41,1964-12*i,-440+35*m.sin(i)),5,gold)
    save('Armaturen'+str(t))
