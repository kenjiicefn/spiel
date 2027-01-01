extends SceneTree
# Guests and passers-by carry bags, put them down when seated and never wear
# headphones over a cap. Staff and the player stay without.
const Person=preload("res://npc/person.gd")
func _initialize(): run.call_deferred()
func figure(i,role=-1):
	var p=Person.new()
	root.add_child(p)
	p.build(i,role)
	return p
func run():
	var seen={}
	for i in 36:
		var p=figure(i)
		for look in 9:
			p.pack(look)
			p.pack(look)
			var vest=p.fabric.get_shader_parameter("style")==4
			var cap=p.get_node("Cloth").get_aabb().end.y>(1.5 if p.small() else 1.6)
			for piece in p.luggage:
				seen[String(piece.name).left(5)]=true
				var ears=String(piece.name).begins_with("Kopfhoerer")
				assert(!(vest and !ears) and !(cap and ears) and p.face_parts.has(piece)==ears)
				assert(String(piece.name).contains("1" if p.small() else "0"))
			p.seated=0.
			p.carry_luggage()
			for piece in p.luggage: assert(piece.visible)
			p.seated=1.
			p.carry_luggage()
			for piece in p.luggage: assert(piece.visible==p.face_parts.has(piece))
		if p.fabric.get_shader_parameter("style")==4: seen.Weste=true
		p.queue_free()
	assert(seen.size()==4,str(seen.keys()))
	for role in [13,17,18]:
		var p=figure(3,role)
		p.pack(0)
		assert(p.luggage.is_empty())
		p.queue_free()
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	for i in 5: g._process(.05)
	var loaded=g.passers.filter(func(p): return "luggage" in p and !p.luggage.is_empty()).size()
	assert(loaded>=2,str(loaded))
	print("GEPAECK OK  ",loaded," von ",g.passers.size())
	quit()
