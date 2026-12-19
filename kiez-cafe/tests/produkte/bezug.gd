extends SceneTree

func _initialize():
	for milk in [true,false]:
		var head=preload("res://produkte/extraction.gd").new()
		root.add_child(head)
		head.setup(milk)
		for left in [1.8,1.,.3]:
			head.animate(left,2.,2.-left,false)
			for jet in head.jets:
				assert(jet.visible)
				assert(is_equal_approx((jet.position+jet.basis.y*.5).y,.06))
				assert(is_equal_approx((jet.position-jet.basis.y*.5).y,head.drink.position.y))
		head.animate(0.,2.,2.,true)
		assert(head.pattern.visible and !head.jets[0].visible)
		head.remaining=0.
		head.animate(0.,2.,3.,false)
		assert(!head.pattern.visible and !head.drink.visible)
		head.free()
	print("BEZUG OK")
	quit()
