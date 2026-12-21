extends SceneTree
func _initialize():
	for i in 19:
		var actor=preload("res://npc/person.gd").new()
		actor.build(i,i)
		assert(actor.eyebrows.size()==2 and actor.eyebrows[0].position.x<0.)
		var body=actor.get_child(0)
		assert(body.name=="Body" and body.mesh.get_aabb().size.y>1.5)
		var uv=Array(body.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV])
		assert(uv.any(func(v):return v.y<.1) and uv.any(func(v):return v.y>.9))
		actor.sit(1.)
		var height=actor.position.y
		for frame in 200:
			actor.sit(1.)
			actor.walk(1./60.,0.)
		assert(is_equal_approx(actor.position.y,height+.004))
		actor.sit(0.)
		for frame in 200: actor.walk(1./60.,0.)
		assert(is_equal_approx(actor.position.y,.004))
		actor.position.y=3.65
		actor.sit(1.)
		assert(is_equal_approx(actor.position.y,height+3.65))
		assert(actor.eyebrows[0].material_override==actor.eyebrows[1].material_override)
		assert(!actor.shadow.visible)
		actor.free()
	print("ATELIER CAST OK")
	quit()
