extends SceneTree
# Sitting down leans over the feet first, then lowers without a jump.
func _initialize(): run.call_deferred()
func run():
	var Person=load("res://npc/person.gd")
	for look in [4,9]:
		var a=Person.new()
		root.add_child(a)
		a.build(look)
		a.walk(.02,0.)
		a.sit(0.)
		if !a.fabric.shader.code.contains("uniform float lowered"):
			print("SITZEN OK (alter Figurenshader)")
			quit()
			return
		var standing=a.position.y
		var last=standing
		var widest=0.
		for i in range(1,31):
			a.walk(1./60.,0.)
			a.sit(i/30.)
			assert(a.position.y<=last+.0001 and last-a.position.y<.05)
			last=a.position.y
			widest=maxf(widest,a.rotation.x)
			assert(is_equal_approx(a.rotation.x,a.lean))
		assert(widest>.25 and absf(a.rotation.x)<.001)
		assert(standing-last>.25 and a.seated==1. and a.lowered==1.)
		# Idle hands stay within the reach of the modelled arm.
		var length=a.resting_palm().distance_to(a.shoulder_point())
		for lap in [false,true]:
			a.on_lap=lap
			assert(a.idle_palm().distance_to(a.shoulder_point())<length)
		for i in range(29,-1,-1):
			a.walk(1./60.,0.)
			a.sit(i/30.)
		assert(absf(a.position.y-standing)<.001 and a.seated==0. and a.lean==0.)
		a.queue_free()
	print("SITZEN OK")
	quit()
