extends SceneTree
# The wall around the staff washroom door: free opening, closed beside and above.

func _initialize():
	var faces=load("res://ausbau/modelle/Kellerwand.res").get_faces()
	# Gate at z -5.73 in the frame of the cellar node, see bad.gd.
	var hits=func(box):
		var n=0
		for i in range(0,faces.size(),3):
			if box.intersects(AABB(faces[i],Vector3.ZERO).expand(faces[i+1]).expand(faces[i+2])): n+=1
		return n
	assert(hits.call(AABB(Vector3(5.9,.05,-6.28),Vector3(.2,2.5,1.1)))==0)
	for closed in [AABB(Vector3(5.9,.5,-6.5),Vector3(.2,2.,.1)),AABB(Vector3(5.9,.5,-5.),Vector3(.2,2.,.1)),AABB(Vector3(5.9,2.7,-6.),Vector3(.2,.2,.5))]:
		assert(hits.call(closed)>0)
	print("KELLERTUER OK")
	quit()
