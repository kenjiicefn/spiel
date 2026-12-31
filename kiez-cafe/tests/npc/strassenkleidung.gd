extends SceneTree
# Nobody meets a twin in the street: guests and passers-by never share both
# jumper and hair, and no two passers-by wear the same jumper.
const Human=preload("res://npc/person.gd")
func _initialize(): run.call_deferred()
func run():
	var looks={}
	var jumpers={}
	for i in range(0,12)+range(27,37):
		var n=Human.new()
		root.add_child(n)
		n.build(i)
		var coat=n.fabric.get_shader_parameter("coat").to_html()
		var key=str(n.get_meta("atelier"),coat)
		assert(!looks.has(key),str(key))
		looks[key]=true
		if i>=27:
			assert(!jumpers.has(coat),str(coat))
			jumpers[coat]=true
		var hair=n.get_node("Hair").material_override.albedo_color
		assert(n.get_node("Brow0").material_override.albedo_color.v<=hair.v+.01,str(i))
		n.free()
	assert(looks.size()==22 and jumpers.size()==10)
	print("STRASSENKLEIDUNG OK")
	quit()
