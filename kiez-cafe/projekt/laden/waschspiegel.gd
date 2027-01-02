extends Node3D
# Mirrors above the basins of one washroom share one reflection. The staff room
# in the cellar has one, the guest washroom two.
# It is drawn only while somebody in the room looks towards the wall.
const Fit=preload("res://ausbau/einbau.gd")
# Centres of the panes, plane of the glass and floor area, in room coordinates.
var panes=[-10.435,-9.305]
var wall=5.197
var area=Rect2(-11.84,-.82,5.84,6.0)
const SIZE=Vector2(.807,1.038)
const HEIGHT=1.774
var wide=1.13+SIZE.x
var view=SubViewport.new()
var eye=Camera3D.new()
# The own figure stands in this room, see update_reflection in main.gd.
var inside=false

static func build(room,team):
	var mirror=load("res://laden/waschspiegel.gd").new()
	mirror.name="Waschspiegel"
	if team:
		mirror.panes=[8.64]
		mirror.wall=-5.123
		mirror.area=Rect2(6.,-9.78,3.42,4.65)
		mirror.wide=SIZE.x
	room.add_child(mirror)

func _ready():
	add_to_group("waschspiegel")
	add_child(view)
	view.add_child(eye)
	view.size=Vector2i(720,386) if panes.size()>1 else Vector2i(384,494)
	view.render_target_update_mode=SubViewport.UPDATE_DISABLED
	eye.keep_aspect=Camera3D.KEEP_WIDTH
	# The panes themselves live on layer 20 and never see each other.
	eye.set_cull_mask_value(20,false)
	for i in panes.size():
		var pane=Fit.put(self,"Spiegelglas",Vector3(panes[i],HEIGHT,wall),PI)
		pane.name="Spiegel%d"%i
		pane.scale=Vector3(SIZE.x,SIZE.y,1)
		pane.layers=1<<19
		var mat=ShaderMaterial.new()
		mat.shader=preload("res://laden/waschspiegel.gdshader")
		mat.set_shader_parameter("reflection",view.get_texture())
		mat.set_shader_parameter("part",Vector2((panes[i]-panes[0])/wide,SIZE.x/wide))
		pane.material_override=mat

# Whether the wall with the mirrors can be in the picture of this camera.
func seen(at,ahead): return within(at) and ahead.z>-.55

# The guest washroom is also seen from the cafe, through its doorway.
const DOOR=-6.
const GAP=Vector2(2.06,3.64)
func through(at,ahead):
	if panes.size()<2 or at.x<=DOOR or at.x>2. or at.y<0. or at.y>3.: return false
	for x in [panes[0]-SIZE.x*.5,panes[-1]+SIZE.x*.5]:
		var z=lerpf(at.z,wall,(at.x-DOOR)/(at.x-x))
		var way=Vector2(x-at.x,wall-at.z).normalized()
		if z>GAP.x and z<GAP.y and way.dot(Vector2(ahead.x,ahead.z))>.4: return true
	return false

func within(at): return area.has_point(Vector2(at.x,at.z)) and at.y>0. and at.y<3.

func _process(_dt):
	var cam=get_viewport().get_camera_3d()
	if !cam: return
	# The rooms are moved but never turned, so depth stays along z.
	var at=to_local(cam.global_position)
	inside=is_visible_in_tree() and within(at)
	var ahead=-cam.global_basis.z
	var on=is_visible_in_tree() and (seen(at,ahead) or through(at,ahead))
	view.render_target_update_mode=SubViewport.UPDATE_ALWAYS if on else SubViewport.UPDATE_DISABLED
	if !on: return
	var middle=Vector3((panes[0]+panes[-1])*.5,HEIGHT,wall)
	var away=middle.z-at.z
	eye.global_transform=Transform3D(Basis.IDENTITY,to_global(Vector3(at.x,at.y,middle.z+away)))
	eye.set_frustum(wide,Vector2(middle.x-at.x,middle.y-at.y),away,26.)
