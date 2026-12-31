extends SceneTree
# Finds out which models show the back of a sheet anywhere, by looking at them
# with rays from eight sides. Closed models need no back faces, which saves the
# card a third of the work. Open ones (lamp shades, leaves, cloth) carry the
# mark "offen". Run it last after importing a model:
#   godot --headless -s ../tests/kern/rueckseiten.gd -- res://laden/modelle/Pendel.res ...
const Lean=preload("schattennetz.gd")
const Bundle=preload("buendeln.gd")
const CLOSED=preload("res://kern/lack.tres")
const OPEN=preload("res://kern/lack_offen.tres")
const SIDES=[Vector3(1,.3,.2),Vector3(-1,.3,.2),Vector3(.2,.3,1),Vector3(.2,.3,-1),Vector3(.2,1,.1),Vector3(.2,-1,.1),Vector3(1,-.6,1),Vector3(-1,-.6,-1)]
const GRID=26

const ROOM=4.
# In a whole room the rays miss a lamp shade, so its loose parts are looked at
# one by one. Equal parts count once.
static func parts(mesh):
	var faces=mesh.get_faces()
	var ids={}
	var link=[]
	var at=PackedInt32Array()
	for point in faces:
		var key=Vector3i((point*2000.).round())
		if !ids.has(key):
			ids[key]=link.size()
			link.append(link.size())
		at.append(ids[key])
	for t in range(0,at.size(),3):
		var a=Lean.root(link,at[t])
		link[Lean.root(link,at[t+1])]=a
		link[Lean.root(link,at[t+2])]=a
	var piles={}
	for t in range(0,at.size(),3):
		var r=Lean.root(link,at[t])
		if !piles.has(r): piles[r]=[]
		piles[r].append(t)
	var list=[]
	var known={}
	for pile in piles.values():
		var edges={}
		for t in pile:
			for e in 3:
				var a=at[t+e]
				var b=at[t+(e+1)%3]
				var key=Vector2i(mini(a,b),maxi(a,b))
				edges[key]=edges.get(key,0)+1
		if edges.values().all(func(n): return n>1): continue
		var points=PackedVector3Array()
		for t in pile: points.append_array([faces[t],faces[t+1],faces[t+2]])
		var box=AABB(points[0],Vector3.ZERO)
		for point in points: box=box.expand(point)
		# Panels on a wall are flat, nobody gets behind them.
		if box.size.length()<.15 or box.size[box.size.min_axis_index()]<.03: continue
		var sort=[pile.size(),(box.size*50.).round()]
		if known.has(sort): continue
		known[sort]=true
		var arrays=[]
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX]=points
		var part=ArrayMesh.new()
		part.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
		list.append(part)
	return list

static func open(mesh):
	if seen_behind(mesh): return true
	return mesh.get_aabb().size.length()>ROOM and parts(mesh).any(func(part): return part.get_aabb().size.length()<2.5 and seen_behind(part,40))

static func seen_behind(mesh,limit=2):
	var faces=mesh.get_faces()
	var tree=mesh.generate_triangle_mesh()
	if tree==null: return true
	var box=mesh.get_aabb()
	var r=box.size.length()*.5+.01
	var behind=0
	for side in SIDES:
		var way=side.normalized()
		var u=way.cross(Vector3.UP if absf(way.y)<.8 else Vector3.RIGHT).normalized()
		var v=way.cross(u)
		for i in GRID:
			for j in GRID:
				var from=box.get_center()-way*r+(u*(i-GRID*.5+.5)+v*(j-GRID*.5+.5))/(GRID*.5)*r
				var hit=tree.intersect_ray(from,way)
				if hit.is_empty(): continue
				var k=hit.face_index*3
				if (faces[k+2]-faces[k]).cross(faces[k+1]-faces[k]).normalized().dot(way)>.02: behind+=1
	return behind>limit

func _initialize():
	for path in OS.get_cmdline_user_args():
		var resource=load(path)
		var meshes=Bundle.meshes(resource) if resource else []
		if meshes.is_empty(): continue
		var loose=meshes.any(open)
		var changed=false
		for mesh in meshes:
			if resource is ArrayMesh and mesh.has_meta("offen")!=loose:
				if loose: mesh.set_meta("offen",true)
				else: mesh.remove_meta("offen")
				changed=true
			for i in mesh.get_surface_count():
				var paint=mesh.surface_get_material(i)
				if paint in [CLOSED,OPEN]:
					var right=OPEN if loose else CLOSED
					if paint!=right:
						mesh.surface_set_material(i,right)
						changed=true
				elif paint is StandardMaterial3D and !loose and paint.cull_mode==BaseMaterial3D.CULL_DISABLED and paint.transparency==BaseMaterial3D.TRANSPARENCY_DISABLED:
					paint.cull_mode=BaseMaterial3D.CULL_BACK
					changed=true
		if changed: print("SEITEN ",path," ","offen" if loose else "zu"," ",ResourceSaver.save(resource,path,ResourceSaver.FLAG_COMPRESS))
	quit()
