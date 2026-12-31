extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var s=g.state
	var shop=g.shops
	assert(shop.displays.size()==36)
	g.pos=Vector2(17.1,-19.75)
	for i in 177: g.pos=g.stride(Vector2(0,-.05))
	print("Feinkost ",g.pos)
	assert(g.pos.x>316 and g.pos.y< -28.46)
	for i in 64: g.pos=g.stride(Vector2(.05,0))
	assert(g.pos.x>320)
	for i in 64: g.pos=g.stride(Vector2(-.05,0))
	for i in 177: g.pos=g.stride(Vector2(0,.05))
	assert(g.pos.x<18 and g.pos.y> -19.8)
	s.money=5000
	var old_matcha=s.winter.stock[2]
	assert(shop.checkout(1,shop.Deli.TILL+Vector2(0,1.3),[106])=="")
	assert(s.winter.stock[2]==old_matcha+10 and s.money==4976)
	assert(shop.checkout(1,shop.Deli.TILL,[106,106,106,106,106,106,100])!="")
	assert(s.money==4976)
	g.pos=Vector2(0,7.6)
	for target in [17,18]:
		g.guide.calculate(target)
		assert(g.guide.route.size()>4)
	# Walk up to the end of the rack, then take a step back.
	g.pos=Vector2(21.95,-21.3)
	for i in 80: g.pos=g.stride(Vector2(0,-.02))
	print("Kopfregal ",g.pos)
	g.pos.y+=.65
	g.yaw=0.
	for level in 4:
		g.pitch=atan2(.28+.449*level-1.64,.91)
		shop.update(.01)
		assert(shop.selected==100+level)
		shop.take()
	shop.update(.01)
	assert(shop.cart.size()==4 and shop.goods[2][3].visible)
	g.menu("marktkorb")
	g.screens.Shopping.adjust(g.screens,101,1)
	assert(shop.cart.count(101)==2)
	g.screens.Shopping.adjust(g.screens,101,-1)
	assert(shop.cart.count(101)==1)
	g.resume()
	shop.reset()
	for x in shop.CENTRES:
		g.pos=Vector2(x,22.)
		for i in 48: g.pos=g.stride(Vector2(0,.05))
		assert(g.pos.y>24.3)
		for i in 70: g.pos=g.stride(Vector2(-.05,0))
		assert(absf(g.pos.x-x+3.5)<.05)
		for i in 174: g.pos=g.stride(Vector2(0,.05))
		print("Treppe ",g.pos)
		assert(g.pos.x>300 and g.pos.y>32.8)
		for i in 174: g.pos=g.stride(Vector2(0,-.05))
		assert(g.pos.x<300 and g.pos.y<24.5)
	g.pos=Vector2(-3.75,3.32)
	g.yaw=0.
	var key=InputEventKey.new()
	key.pressed=true
	key.keycode=KEY_X
	for id in [6,10012,10014]:
		g.build.begin(g,id)
		g.build.handle(g,key)
		assert(s.fixtures.has(20000+id))
		assert(!g.build.model(g,id).visible)
		g.build.begin(g,id)
		assert(g.build.held==id)
		g.build.finish(g)
	assert(!g.guests.TABLES[0].is_finite())
	g.build.begin(g,6)
	g.build.reach=2.
	g.build.place(g)
	print("Platzierung ",g.build.reason)
	assert(g.guests.TABLES[0].is_finite())
	g.build.finish(g)
	s.money=5000
	var old=s.pantry[0]
	assert(shop.checkout(1,Vector2(24,-27),[100,100])=="")
	assert(s.pantry[0]==old+16 and s.money==4986)
	assert(shop.checkout(1,Vector2.ZERO,[26])!="")
	assert(shop.checkout(1,shop.tills[1],[26,100])!="")
	assert(shop.checkout(1,shop.tills[1],[26,27])=="")
	assert(s.money==4461 and g.build.count(s,26)==1)
	s.roles[2]=6
	assert(shop.checkout(2,shop.tills[1],[28])!="")
	s.cargo=[20,0,0,0]
	s.courier_until=s.time+10
	g._process(.01)
	assert(shop.van.visible and g.team.courier_box.visible)
	var b=g.build
	b.buy(g,32)
	b.buy(g,33)
	var k=s.extra.size()-1
	assert(s.extra[k][0]==33)
	s.extra[k-1][1]=Vector2(3.,1.)
	b.held=k+10
	assert(b.snap_module(s,Vector2(4.,1.))==Vector2(4.125,1.))
	b.held=-1
	var sample=b.extras[k]
	b.stain(sample,2)
	var mesh=sample.find_children("*","MeshInstance3D",true,false)[0]
	var paints=0
	for i in mesh.mesh.get_surface_count():
		if mesh.get_surface_override_material(i): paints+=1
	assert(paints>0)
	var plan=load("res://ausbau/ausbau.gd").new()
	if plan.has_method("equipment"):
		s.level=true
		s.machines[1]=true
		s.jobs[10]=2.
		plan.equipment(g,1,false)
		assert(s.machines[1])
		s.jobs[10]=0.
		plan.equipment(g,1,false)
		assert(!s.machines[1] and plan.stored(s,1))
		var restored=bytes_to_var(var_to_bytes(s))
		assert(plan.stored(restored,1) and !restored.machines[1])
		g.menu("machines")
		g.resume()
		var saved_money=s.money
		plan.purchase(g,1)
		assert(!s.machines[1] and s.money==saved_money)
		plan.equipment(g,1,true)
		assert(s.machines[1] and !plan.stored(s,1))
	print("EINKAUF OK")
	quit()
