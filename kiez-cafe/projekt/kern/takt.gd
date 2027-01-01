extends RefCounted
# Spends the time of a frame where somebody is looking. Displays change a few
# times per second at most, and people behind the camera or far away do not need
# every single step. What is left out is added to the next step, nobody gets slower.
const DISPLAY=.03
const UNSEEN=.05
const FAR=26.
const NEAR=5.
var saved={"anzeigen":.016}
var eye=Vector3.ZERO
var ahead=Vector3.FORWARD
var edge=-1.
# A game stepped by hand, as in the tests, shows every change in the same step.
# The test of this file sets live to watch the saving.
var live=false
var every_step=false

# Time since this part had its last turn, or 0 if it still has to wait.
func due(key,dt,every):
	if every_step: return dt
	var sum=saved.get(key,0.)+dt
	if sum<every-.0005:
		saved[key]=sum
		return 0.
	saved[key]=0.
	return sum

# Once per frame. Turning quickly must not show frozen people, so the edge is wide.
func look(cam):
	eye=cam.global_position
	ahead=-cam.global_basis.z
	var size=cam.get_viewport().get_visible_rect().size
	edge=cos(minf(PI,atan(tan(deg_to_rad(cam.fov)*.5)*maxf(1.,size.x/maxf(1.,size.y)))+.2))

func seen(spot):
	var way=spot-eye
	var far=way.length()
	return far<NEAR or (far<FAR and way.dot(ahead)>edge*far)

# Step for a figure at this place: every frame in sight, otherwise now and then.
func step(key,spot,dt): return due(key,dt,0. if seen(spot) else UNSEEN)
