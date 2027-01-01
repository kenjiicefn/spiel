extends SceneTree
# Street furniture never stands inside other street furniture: trees, lamps,
# bins, benches, flower beds and market stalls keep a gap at walking height.
const KIT=["Baum0","Baum1","Baum2","Laterne","Muelleimer","Mast","Pflanzkasten","Kinoplakat","Poller","Lastenrad","Kistenstapel0","Kistenstapel1","Klappschild0","Klappschild1","Topfpflanze"]
const SCENES={"parkbank":"Bank","Hochbeet":"Beet","Blumenstand":"Stand","Honigstand":"Stand"}
func _initialize(): run.call_deferred()

# Outline on the ground of all points between knee and head, once per model.
static func outline(mesh):
	var flat=PackedVector2Array()
	for s in mesh.get_surface_count():
		for v in mesh.surface_get_arrays(s)[Mesh.ARRAY_VERTEX]:
			if v.y>.12 and v.y<1.7: flat.append(Vector2(v.x,v.z))
	return Geometry2D.convex_hull(flat) if flat.size()>2 else flat

static func foot(points,t):
	if points.is_empty(): return Rect2()
	var first=t*Vector3(points[0].x,0,points[0].y)
	var area=Rect2(first.x,first.z,0,0)
	for v in points:
		var q=t*Vector3(v.x,0,v.y)
		area=area.expand(Vector2(q.x,q.z))
	return area

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var things=[]
	var counted={}
	for n in g.city.find_children("*","MultiMeshInstance3D",true,false):
		var kind=str(n.name).get_slice("_",0)
		if !(kind in KIT) or !n.has_meta("orte") or str(n.name).ends_with("_fern") or str(n.name).ends_with("_weit"): continue
		var points=outline(n.multimesh.mesh)
		for t in n.get_meta("orte"):
			things.append([kind,foot(points,n.global_transform*t)])
			counted[kind]=counted.get(kind,0)+1
	for n in g.city.find_children("*","Node3D",true,false):
		var file=n.scene_file_path.get_file().get_basename()
		if !(file in SCENES): continue
		var area=Rect2()
		for m in n.find_children("*","MeshInstance3D",true,false):
			if m.mesh==null: continue
			var part=foot(outline(m.mesh),m.global_transform)
			if part.size==Vector2.ZERO: continue
			area=part if area.size==Vector2.ZERO else area.merge(part)
		things.append([SCENES[file],area])
		counted[SCENES[file]]=counted.get(SCENES[file],0)+1
	for kind in ["Laterne","Muelleimer","Bank","Beet","Stand"]: assert(counted.get(kind,0)>1,kind+" fehlt")
	var clashes=[]
	for i in things.size():
		for j in range(i+1,things.size()):
			var a=things[i]
			var b=things[j]
			# The poles of the light chain rise right behind their tubs.
			if [a[0],b[0]]==["Mast","Topfpflanze"]: continue
			var both=a[1].intersection(b[1])
			if both.size.x>.03 and both.size.y>.03: clashes.append([a[0],b[0],both.get_center().snapped(Vector2.ONE*.1),both.size.snapped(Vector2.ONE*.01)])
	if !clashes.is_empty(): print(clashes)
	assert(clashes.is_empty())
	print("GEDRAENGE OK ",things.size()," Dinge")
	g.queue_free()
	quit()
