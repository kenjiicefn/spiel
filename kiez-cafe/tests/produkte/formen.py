"""Shared Blender 4.3 helpers, dimensions in millimetres."""
import bpy as b, math as m, os, random
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
out=os.environ.get("KIEZ_OUT","/tmp/barista")
os.makedirs(out,exist_ok=True)
steel,gold,ink,green,wood,ivory,black="c6d1d1","d8aa62","242a2c","114b43","763721","fff6e3","111619"
glass="cbe6ed"
materials={}
def v(x,y,z):
    return Vector((x,-z,y))*.001

def finish(o,c,r=0):
    if c not in materials:
        mat=b.data.materials.new(c)
        mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=tuple((a/255)**2.2 for a in bytes.fromhex(c))+(1,)
        shader.inputs['Metallic'].default_value=.79 if c in (gold,steel) else .08
        shader.inputs['Roughness'].default_value=.24 if c in (steel,glass,ivory) else .36
        if c==glass:
            shader.inputs['Alpha'].default_value=.18
            mat.surface_render_method='BLENDED'
        materials[c]=mat
    o.data.materials.append(materials[c])
    if r:
        mod=o.modifiers.new("Radius","BEVEL")
        mod.width=r*.001
        mod.segments=3
        o.modifiers.new("Normals","WEIGHTED_NORMAL")

def box(x,y,z,w,h,d,c,r=2,angle=0):
    b.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z))
    o=b.context.object
    o.dimensions=v(w,h,-d)
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.x=angle
    finish(o,c,min(r,min(w,h,d)*.45))

def rod(a,d,r,c,n=24):
    p,q=v(*a),v(*d)
    b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r*.001,depth=(q-p).length,location=(p+q)/2)
    o=b.context.object
    o.rotation_euler=(q-p).to_track_quat('Z','Y').to_euler()
    finish(o,c,min(.7,r*.12))

def lathe(x,y,z,profile,c,n=48):
    verts=[]
    faces=[]
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=m.tau*i/n
            verts.append(v(x+r*m.sin(a),y+h,z+r*m.cos(a)))
            if j:
                k=j*n+i
                l=j*n+(i+1)%n
                faces.append((k-n,l-n,l,k))
    mesh=b.data.meshes.new("Drehteil")
    mesh.from_pydata(verts,[],faces)
    o=b.data.objects.new("Profil",mesh)
    b.context.collection.objects.link(o)
    for f in mesh.polygons:
        f.use_smooth=True
    finish(o,c)

def tube(points,r,c):
    curve=b.data.curves.new("Bogen","CURVE")
    curve.dimensions='3D'
    curve.resolution_u=6
    curve.bevel_depth=r*.001
    curve.bevel_resolution=3
    spline=curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for pt,p in zip(spline.bezier_points,points):
        pt.co=v(*p)
        pt.handle_left_type=pt.handle_right_type='AUTO'
    o=b.data.objects.new("Rohr",curve)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    finish(o,c)

def save(name,custom_uv=False):
    b.ops.object.select_all(action="SELECT")
    if b.context.object is None:
        b.context.view_layer.objects.active=b.context.selected_objects[0]
    b.ops.object.convert(target="MESH")
    b.ops.object.join()
    o=b.context.object
    b.ops.object.origin_set(type="ORIGIN_CURSOR")
    b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o.name=name
    b.ops.object.mode_set(mode='EDIT')
    b.ops.mesh.select_all(action='SELECT')
    b.ops.mesh.remove_doubles(threshold=.000001)
    b.ops.mesh.normals_make_consistent(inside=False)
    if not custom_uv:
        b.ops.uv.cube_project(cube_size=1)
    b.ops.object.mode_set(mode='OBJECT')
    b.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',export_format='GLB',export_yup=True)
    b.ops.object.delete()
