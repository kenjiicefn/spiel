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
		assert(!actor.shadow.visible)
		actor.free()
	print("ATELIER CAST OK")
	quit()
