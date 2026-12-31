extends Node3D
# The two mirrors above the basins of the guest washroom share one reflection.
# It is drawn only while somebody in the room looks towards the wall.
const Fit=preload("res://ausbau/einbau.gd")
const WALL=5.197
const AT=[-10.435,-9.305]
const SIZE=Vector2(.807,1.038)
const HEIGHT=1.774
const ROOM=Rect2(-11.84,-.82,5.84,6.0)
const WIDE=1.13+SIZE.x
var view=SubViewport.new()
var eye=Camera3D.new()
# The own figure stands in this room, see update_reflection in main.gd.
var inside=false

func _ready():
	name="Waschspiegel"
	add_child(view)
	view.add_child(eye)
	view.size=Vector2i(720,386)
	view.render_target_update_mode=SubViewport.UPDATE_DISABLED
	eye.keep_aspect=Camera3D.KEEP_WIDTH
	# The panes themselves live on layer 20 and never see each other.
	eye.set_cull_mask_value(20,false)
	for i in AT.size():
		var pane=Fit.put(self,"Spiegelglas",Vector3(AT[i],HEIGHT,WALL),PI)
		pane.name="Spiegel%d"%i
		pane.scale=Vector3(SIZE.x,SIZE.y,1)
		pane.layers=1<<19
		var mat=ShaderMaterial.new()
		mat.shader=preload("res://laden/waschspiegel.gdshader")
		mat.set_shader_parameter("reflection",view.get_texture())
		mat.set_shader_parameter("part",Vector2((AT[i]-AT[0])/WIDE,SIZE.x/WIDE))
		pane.material_override=mat

# Whether the wall with the mirrors can be in the picture of this camera.
static func seen(at,ahead):
	return within(at) and ahead.z>-.55

static func within(at): return ROOM.has_point(Vector2(at.x,at.z)) and at.y>0. and at.y<3.

func _process(_dt):
	var cam=get_viewport().get_camera_3d()
	if !cam: return
	var at=cam.global_position
	inside=is_visible_in_tree() and within(at)
	var on=inside and seen(at,-cam.global_basis.z)
	view.render_target_update_mode=SubViewport.UPDATE_ALWAYS if on else SubViewport.UPDATE_DISABLED
	if !on: return
	var middle=Vector3((AT[0]+AT[1])*.5,HEIGHT,WALL)
	var away=middle.z-at.z
	eye.global_transform=Transform3D(Basis.IDENTITY,Vector3(at.x,at.y,middle.z+away))
	eye.set_frustum(WIDE,Vector2(middle.x-at.x,middle.y-at.y),away,26.)
