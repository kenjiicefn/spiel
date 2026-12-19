extends RefCounted

# A single batched surface for the foam, sized to a 60 mm radius.
static func make(parent,milk):
	var layer=Node3D.new()
	parent.add_child(layer)
	var a=preload("res://kern/crafts.gd").new(layer,true)
	var rng=RandomNumberGenerator.new()
	rng.seed=83
	for i in 48:
		var theta=rng.randf()*TAU
		var radius=rng.randf_range(.046,.057)
		var d=rng.randf_range(.0007,.003)
		a.ball(Vector3(cos(theta)*radius,.0003,sin(theta)*radius),Vector3(d,.0008,d),"e7b577" if i%3 else "995328")
	if milk:
		for side in [-1,1]:
			for j in 7:
				var previous=Vector3(0,.0007,.033-.009*j)
				for k in range(1,10):
					var u=k/9.
					var p=Vector3(side*(.039-.0038*j)*u,.0007,previous.z)
					p.z=.033-.009*j-.013*u*u+.003*sin(u*PI)
					a.rod(previous,p,.001+.0048*sin(u*PI),"fff3d9")
					previous=p
		a.rod(Vector3(0,.0009,.041),Vector3(0,.0009,-.041),.0025,"fff3d9")
	else:
		for j in 2:
			for k in 21:
				var t=.24*k
				var p=Vector3(sin(t+j*PI),0,cos(t+j*PI))*(.047-.00155*k)
				a.ball(p,Vector3(.007,.001,.006),"be743d")
	a.finish()
	return layer
