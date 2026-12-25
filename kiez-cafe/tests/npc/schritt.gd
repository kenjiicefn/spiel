extends SceneTree
# The planted foot must stay where it touched the floor, at any frame rate.
# The formula mirrors "plant" in tailor.gdshader.
func _initialize(): run.call_deferred()

func foot(a,side):
	var stride=a.previous_stride
	var amp=stride.length()
	if amp<.0001 or side*stride.y>.001: return INF
	return a.position.x+asin(clampf(side*stride.x/amp,-1.,1.))*2./PI*amp*.32*a.scale.z

func run():
	var People=load("res://npc/person.gd")
	var worst=0.
	for id in [0,4,9,11]:
		var a=People.new()
		root.add_child(a)
		a.build(id)
		for fps in [30,60,120]:
			for speed in [.7,1.2,1.55,2.1]:
				a.previous_ground=Vector2.INF
				a.position=Vector3.ZERO
				a.rotation.y=PI/2.
				a.walk(0.,0.)
				var planted=[INF,INF]
				for frame in fps*4:
					a.position.x+=speed/fps
					a.position.y=0.
					a.rotation.y=PI/2.
					a.walk(1./fps,1.)
					assert(a.position.y<=.0041 and a.position.y>-.09,str(a.position.y))
					if frame<fps: continue
					for k in 2:
						var spot=foot(a,1 if k else -1)
						if is_finite(spot) and is_finite(planted[k]): worst=maxf(worst,absf(spot-planted[k]))
						# Remember where this contact began.
						if !is_finite(spot) or !is_finite(planted[k]): planted[k]=spot
				# Coming to a halt the legs return to rest without a jump.
				var before=a.motion
				for frame in fps:
					a.position.y=0.
					a.walk(1./fps,0.)
					assert(before-a.motion<=3.61/fps+.0001)
					before=a.motion
				assert(a.motion==0. and a.sink==0. and a.settle==0.)
				assert(absf(a.position.y-.004)<.0001)
		a.queue_free()
	# Metres a planted foot may drift during one contact.
	assert(worst<.004,str(worst))
	print("SCHRITT OK  größte Drift %.1f mm"%(worst*1000.))
	await process_frame
	quit()
