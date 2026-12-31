extends SceneTree
# Lettering in the cafe and the cellar sits on a plate, a screen or a wall,
# never in mid-air, and nothing covers it. Signs outside this box partly hang on instanced shelves.
const PLACE=AABB(Vector3(-13,-6,-22),Vector3(26,10,28))

func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.05)
	for i in 3: await process_frame
	var parts=[]
	for m in root.find_children("*","MeshInstance3D",true,false):
		if m.is_visible_in_tree() and m.mesh: parts.append([m.global_transform*m.get_aabb(),m])
	var solid={}
	var seen=[]
	var loose=[]
	var covered=[]
	for l in root.find_children("*","Label3D",true,false):
		if !l.is_visible_in_tree() or l.text.strip_edges()=="" or l.billboard: continue
		var mid=(l.global_transform*l.get_aabb()).get_center()
		if !PLACE.has_point(mid): continue
		seen.append(l.text)
		var ahead=l.global_basis.z.normalized()
		var from=mid+ahead*.005
		var to=mid-ahead*.09
		var held=false
		for p in parts:
			if !p[0].grow(.02).intersects_segment(from,to): continue
			var mesh=p[1].mesh
			if !solid.has(mesh): solid[mesh]=mesh.generate_triangle_mesh()
			var back=p[1].global_transform.affine_inverse()
			if solid[mesh] and !solid[mesh].intersect_segment(back*from,back*to).is_empty():
				held=true
				break
		if !held: loose.append(l.text)
		var hidden=0
		for u in [-.35,0.,.35]:
			var spot=l.global_transform*(l.get_aabb().get_center()+Vector3(l.get_aabb().size.x*u,0,0))
			for p in parts:
				if !p[0].grow(.01).intersects_segment(spot+ahead*.1,spot+ahead*.002): continue
				var mesh=p[1].mesh
				if !solid.has(mesh): solid[mesh]=mesh.generate_triangle_mesh()
				var back=p[1].global_transform.affine_inverse()
				if solid[mesh] and !solid[mesh].intersect_segment(back*(spot+ahead*.1),back*(spot+ahead*.002)).is_empty():
					hidden+=1
					break
		if hidden>1: covered.append(l.text)
	for text in ["ESPRESSO","LATTE","BACKOFEN","ZUR TREPPE"]: assert(text in seen,text)
	assert(loose.is_empty(),str(loose))
	assert(covered.is_empty(),str(covered))
	print("SCHILDER OK ",seen.size())
	quit()
