extends SceneTree
# Coats in the cold, skirts, dresses and short sleeves when it is warm. Every
# season dresses the same figure anew and puts the old clothes away.
const Wardrobe=preload("res://npc/garderobe.gd")
func _initialize(): run.call_deferred()
func run():
	var seen={}
	for time in 4:
		for id in 12:
			for look in 6:
				var n=load("res://npc/person.gd").new()
				root.add_child(n)
				n.build(id)
				Wardrobe.dress(n,look,time)
				var kind=Wardrobe.cut(n.small(),look,time)
				assert((n.garment!=null)==(kind!=""),str([id,look,time]))
				if kind!="": seen[kind]=true
				var cloth=n.fabric
				assert(cloth.get_shader_parameter("summer")==(time==Wardrobe.SUMMER))
				assert((cloth.get_shader_parameter("style")==5)==(kind=="Mantel"))
				if time==Wardrobe.SUMMER: assert(kind!="Mantel" and cloth.get_shader_parameter("style") in [0,1,3])
				if kind in ["Rock","Kleid"]: assert(n.small() and cloth.get_shader_parameter("slim"))
				# The piece shares the paint of the body, so every pose reaches it.
				if n.garment:
					assert(n.garment.material_override==cloth)
					var box=n.garment.get_aabb()
					assert(box.position.y>.3 and box.end.y<1.1,str(box))
				n.free()
	assert(seen.size()==3)
	var b=load("res://npc/person.gd").new()
	root.add_child(b)
	b.build(3)
	var before=["style","coat","jeans"].map(func(k): return b.fabric.get_shader_parameter(k))
	var count=b.get_child_count()
	for time in [3,0,1,2,3,1,0]:
		Wardrobe.dress(b,3,time)
		assert(b.get_child_count()<=count+1)
	Wardrobe.dress(b,3,0)
	assert(["style","coat","jeans"].map(func(k): return b.fabric.get_shader_parameter(k))==before and b.garment==null)
	# In the game the calendar decides, staff keep their uniform.
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var coats=func(): return g.passers.filter(func(a): return "garment" in a and a.garment and a.garment.name.begins_with("Mantel")).size()
	g.state.day=22
	for k in 3: g._process(.02)
	assert(coats.call()>=g.passers.size()/2,str(coats.call()))
	g.state.day=8
	for k in 3: g._process(.02)
	assert(coats.call()==0)
	for a in g.team.staff: assert(a.garment==null and a.wearing==-1)
	# Companions, shoppers and guests of the branches follow the same calendar.
	var late=load("res://npc/person.gd").new()
	root.add_child(late)
	late.build(4)
	late.walk(.02,0.)
	assert(late.wearing==Wardrobe.SUMMER and late.fabric.get_shader_parameter("summer"))
	# A colour chosen by hand stays, that is a uniform or a player.
	var guard=load("res://npc/person.gd").new()
	root.add_child(guard)
	guard.build(18)
	guard.fabric.set_shader_parameter("coat",Color("273b52"))
	guard.walk(.02,0.)
	assert(guard.garment==null and guard.fabric.get_shader_parameter("coat")==Color("273b52"))
	print("GARDEROBE OK ",seen.keys())
	quit()
