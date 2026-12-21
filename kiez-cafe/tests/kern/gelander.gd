extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	for fps in [10,15,30,60,120]:
		g.reset_position()
		var key=InputEventKey.new()
		key.keycode=KEY_SPACE
		key.pressed=true
		for surface in [.56,.86,.88,.92]:
			g.support_height=surface
			g.jump_height=surface
			for repeat in 2:
				g._input(key)
				var peak=surface
				for frame in fps:
					g.jump_step(1./fps)
					peak=maxf(peak,g.jump_height)
				assert(peak>surface+.98 and g.jump_height==surface and g.jump_speed==0.)
		g.reset_position()
		g.pos=Vector2(113.73,-.6)
		assert(g.stride(Vector2(-.08,0))==g.pos and g.vault_remaining==0.)
		g.jump_height=.98
		g.pos=g.stride(Vector2(-.08,0))
		assert(g.vault_remaining>0.)
		var prev=g.Ausbau.world(g.pos).y+g.jump_height
		for i in fps:
			g.move_frame(Vector2.ZERO,1./fps)
			var y=g.Ausbau.world(g.pos).y+g.jump_height
			assert(absf(y-prev)<maxf(.5,14./fps),str([fps,prev,y]))
			prev=y
		assert(g.pos.x<13.29 and g.city.allowed(g.pos) and g.jump_height==0.)
		g.reset_position()
		var r=Rect2(g.pos-Vector2(.2,.2),Vector2(.4,.4))
		assert(g.city.allowed(g.pos))
		g.city.extra_bounds.append(r)
		g.city.portable[r]=.86
		g.jump_height=.86
		g.update_support()
		assert(g.support_height==.86)
		g.city.extra_bounds.erase(r)
		g.city.portable.erase(r)
		g.move_frame(Vector2.ZERO,1./fps)
		assert(g.jump_height<.86 and g.jump_speed<0.)
		for frame in fps: g.jump_step(1./fps)
		assert(g.jump_height==0. and g.jump_speed==0.)
		g.pos=Vector2(12.7,-2.5)
		for leg in [Vector2(0,4.7),Vector2(1.5,0),Vector2(0,-4.7),Vector2(0,4.7),Vector2(-1.5,0),Vector2(0,-4.7)]:
			var frames=ceili(leg.length()*fps/3.)
			for frame in frames:
				var previous=g.Ausbau.world(g.pos)
				g.move_frame(leg/frames,1./fps)
				assert(g.city.allowed(g.pos))
				assert(g.Ausbau.world(g.pos).distance_to(previous)<3.7/fps)
			if leg.x!=0: assert((g.pos.x>90)==(leg.x>0))
			if leg.y<0:
				assert(is_equal_approx(g.Ausbau.world(g.pos).y,4.6 if g.pos.x>90 else 0.))
		assert(g.pos.distance_to(Vector2(12.7,-2.5))<.003)
		g.pos=Vector2(-193,-15)
		g.support_height=.92
		g.jump_height=.92
		g.jump_step(1./fps)
		assert(g.jump_height==0. and g.support_height==0.)
	print("GELAENDER OK")
	quit()
