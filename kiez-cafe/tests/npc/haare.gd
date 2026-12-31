extends SceneTree
# Hair is one combed shape with strands, the collar covers the neck of the body
# and no point of the clothes is lit from a wrong side.
const Rim=preload("res://../tests/npc/halsrand_import.gd")
const Light=preload("res://../tests/npc/normalen_import.gd")
const Fringe=preload("res://../tests/npc/pony_import.gd")
func _initialize():
	for id in 19:
		var scene=load("res://npc/atelier/%d.scn"%id).instantiate()
		var a=scene.get_node("Hair").mesh.surface_get_arrays(0)
		assert(a[Mesh.ARRAY_INDEX].size()/3<=4950)
		assert(a[Mesh.ARRAY_TEX_UV]!=null and a[Mesh.ARRAY_TEX_UV].size()==a[Mesh.ARRAY_VERTEX].size())
		var spread=Rect2(a[Mesh.ARRAY_TEX_UV][0],Vector2.ZERO)
		for p in a[Mesh.ARRAY_TEX_UV]: spread=spread.expand(p)
		assert(spread.size.x>4. and spread.size.y>.5)
		var body=scene.get_node("Body").mesh
		var b=body.surface_get_arrays(0)
		var out=0
		for i in b[Mesh.ARRAY_VERTEX].size():
			if b[Mesh.ARRAY_TEX_UV][i].y<.5: continue
			var place=Rim.outward(b[Mesh.ARRAY_VERTEX][i],id%2)
			if place[0]>1. and place[0]<1.35 and place[2]>.009: out+=1
		assert(out==0,"%d: %d Punkte vor dem Kragen"%[id,out])
		assert(Light.wrong(body).is_empty(),"%d: falsches Licht"%id)
		if id%2:
			var faces=Fringe.skin(scene)
			for p in a[Mesh.ARRAY_VERTEX]:
				if !Fringe.inner(p): continue
				var z=Fringe.forehead(faces,p.x,p.y)
				assert(z<0. or p.z>z+.0025 or p.z<z-.004,"%d: Pony sticht durch die Stirn"%id)
		scene.free()
	var person=load("res://npc/person.gd").new()
	assert(person.paint_for(Color.BROWN,true).albedo_texture!=null)
	assert(person.paint_for(Color.BROWN).albedo_texture==null)
	person.free()
	print("HAARE OK")
	quit()
