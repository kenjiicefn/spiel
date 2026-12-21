extends RefCounted

const NAMES=["Apfel","Orange","Birne"]
const PRICE=[1,2,2]
const USE=["Croissant oder Butterwaffel","Milcheis oder Milchshake","Muffin oder Mokkawaffel"]
const FIRST=108

static func aim(eye,ray,nearest):
	for side in [-1,1]:
		for i in 3:
			var x=24.+side*(2.33+i*1.21)
			var box=AABB(Vector3(x-.57,.98,-29.65),Vector3(1.14,[.27,.23,.3][i],.86))
			var hit=box.intersects_ray(eye,ray)
			if hit!=null and hit.distance_to(eye)<nearest: return FIRST+i
	return -1
