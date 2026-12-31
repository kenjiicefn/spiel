extends Node
# Showing a spot and short calls between the people in a room. Only numbers and
# positions travel, every screen writes the words in its own language.
const Kit=preload("res://interface/modell.gd")
const CALLS=["Ich übernehme das","Komm bitte zur Theke","Uns fehlt Ware","Danke dir!"]
const SHOW=0
const REACH=24.
const LASTS=7.
const PAUSE=.7
const HINT="Mausrad drücken   ·   Stelle zeigen      1 bis 4   ·   Zuruf an alle"
var g
var pins={}
var bubbles={}
var last={}
var company=false
var pulled=false
static var faces={}

func ready_to_call():
	return g!=null and g.playing and g.online and g.page=="" and !g.lesson.active and !g.build.active

func _unhandled_input(e):
	if !ready_to_call(): return
	var kind=-1
	if e is InputEventMouseButton and e.pressed and e.button_index==MOUSE_BUTTON_MIDDLE: kind=SHOW
	elif e is InputEventJoypadMotion and e.axis==JOY_AXIS_TRIGGER_LEFT:
		var down=e.axis_value>.55
		if down and !pulled: kind=SHOW
		pulled=down
	elif e is InputEventKey and e.pressed and !e.echo and e.keycode>=KEY_1 and e.keycode<KEY_1+CALLS.size() and !g.controls.keys.has(e.keycode): kind=e.keycode-KEY_1+1
	if kind<0: return
	get_viewport().set_input_as_handled()
	call_out(kind)

func call_out(kind):
	var spot=Vector3.ZERO
	if kind==SHOW:
		var from=g.cam.global_position
		var ray=-g.cam.global_basis.z
		var hit=look_at_spot(from,ray)
		if hit==null: return
		spot=hit
	if g.host: accept(1,kind,spot)
	else: ask.rpc_id(1,kind,spot)

@rpc("any_peer","reliable")
func ask(kind:int,spot:Vector3):
	var peer=multiplayer.get_remote_sender_id()
	if g!=null and g.host and g.playing and g.poses.has(peer): accept(peer,kind,spot)

# The host passes a call on, at most one every moment per person.
func accept(peer,kind,spot):
	if kind<0 or kind>CALLS.size() or !spot.is_finite(): return false
	var now=Time.get_ticks_msec()*.001
	if now-last.get(peer,-9.)<PAUSE: return false
	var pose=g.poses.get(peer)
	if kind==SHOW and pose!=null and Vector2(spot.x,spot.z).distance_to(at(pose))>REACH+4.: return false
	last[peer]=now
	if g.online: heard.rpc(peer,kind,spot)
	heard(peer,kind,spot)
	return true

func at(pose):
	var p=g.Ausbau.world(pose[0])
	return Vector2(p.x,p.z)

@rpc("authority","reliable")
func heard(peer:int,kind:int,spot:Vector3):
	if g==null or kind<0 or kind>CALLS.size() or !spot.is_finite(): return
	if kind==SHOW:
		drop(pins,peer)
		var pin=Node3D.new()
		g.add_child(pin)
		pin.position=spot
		Kit.put(pin,"Hinweisnadel").cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		Kit.put(pin,"Hinweisring").cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		pins[peer]=[pin,LASTS]
	else:
		drop(bubbles,peer)
		var plate=Node3D.new()
		g.add_child(plate)
		Kit.put(plate,"Zurufblase").cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var words=Label3D.new()
		words.font=preload("res://fonts/nunito.ttf")
		words.font_size=64
		words.text=tr(CALLS[kind-1])
		words.outline_size=0
		words.modulate=Color("173a37")
		var room=words.font.get_string_size(words.text,HORIZONTAL_ALIGNMENT_LEFT,-1,64).x
		words.pixel_size=minf(.0024,.88/room)
		words.position=Vector3(0,.25,.024)
		words.double_sided=false
		plate.add_child(words)
		plate.hide()
		bubbles[peer]=[plate,LASTS]
	if !mine(peer):
		g.sound.play("letter",.4)
		g.message(who(peer)+"   ·   "+(tr("zeigt dir eine Stelle") if kind==SHOW else tr(CALLS[kind-1])))
	elif kind!=SHOW: g.message(tr("Zuruf")+"   ·   "+tr(CALLS[kind-1]))

func mine(peer): return peer==(multiplayer.get_unique_id() if g.online else 1)

func who(peer):
	if peer==1: return tr("Gastgeber")
	var others=g.poses.keys().filter(func(id): return id>1)
	others.sort()
	return tr("Mitspieler") if others.size()<2 else tr("Mitspieler")+" %d"%(others.find(peer)+1)

static func drop(list,peer):
	if list.has(peer):
		if is_instance_valid(list[peer][0]): list[peer][0].queue_free()
		list.erase(peer)

func step(dt):
	if g==null: return
	if !g.playing or !g.online:
		for list in [pins,bubbles]:
			for peer in list.keys(): drop(list,peer)
		company=false
		last.clear()
		return
	# Say once per visit that calls exist.
	var others=!g.remote.is_empty()
	if others and !company and g.page=="" and g.timer<=0.:
		company=true
		g.message(HINT)
	elif !others: company=false
	for list in [pins,bubbles]:
		for peer in list.keys():
			list[peer][1]-=dt
			if list[peer][1]<=0. or (peer!=1 and !g.poses.has(peer) and !mine(peer)): drop(list,peer)
	var eye=g.cam.global_position
	for peer in pins:
		var pin=pins[peer][0]
		var age=LASTS-pins[peer][1]
		var size=clampf(pin.position.distance_to(eye)*.16,.8,2.4)*minf(1.,age*6.)*minf(1.,pins[peer][1]*4.)
		pin.scale=Vector3.ONE*maxf(size,.01)
		pin.get_child(0).position.y=.05+.05*sin(age*4.)
		pin.get_child(0).rotation.y=age*1.4
		pin.get_child(1).scale=Vector3.ONE*(.6+.7*fposmod(age*.8,1.))
	for peer in bubbles:
		var plate=bubbles[peer][0]
		plate.visible=g.remote.has(peer) and is_instance_valid(g.remote[peer])
		if !plate.visible: continue
		var head=g.remote[peer].global_position+Vector3.UP*(1.55 if g.state.get("sitting",{}).has(peer) else 1.98)
		plate.position=head
		var gap=eye-head
		plate.rotation.y=g.cam.global_rotation.y
		plate.scale=Vector3.ONE*clampf(Vector2(gap.x,gap.z).length()*.17,.75,2.6)

# Name and distance above each pin, held at the edge while it is out of view.
func draw(u):
	if g==null or g.page!="": return
	for peer in pins:
		var pin=pins[peer][0]
		var point=pin.global_position+Vector3.UP*.55*pin.scale.y
		var local=g.cam.global_transform.affine_inverse()*point
		var spot=Vector2(720,240)
		if local.z<-.1: spot=g.cam.unproject_position(point)-g.ui.offset
		else: spot=Vector2(1440. if local.x>0. else 0.,430)
		spot=Vector2(clampf(spot.x,150,1290),clampf(spot.y-44,120,560))
		var words=(tr("Deine Stelle") if mine(peer) else who(peer))+"   ·   %d m"%roundi(pin.global_position.distance_to(g.cam.global_position))
		var w=u.look.wide(words,17)+36.
		u.look.glass(Rect2(spot.x-w*.5,spot.y,w,36),14)
		u.look.put(words,spot.x,spot.y+24,17,u.look.GOLD if mine(peer) else u.look.PAPER,0.,1)

# The first visible surface along the view, otherwise the floor.
func look_at_spot(from,ray):
	var best=REACH
	var feet=g.Ausbau.world(g.pos).y+(g.jump_height if g.Ausbau.Stairs.inside(g.pos) else 0.)
	if ray.y<-.02: best=minf(best,(from.y-feet)/-ray.y)
	var found=best<REACH
	for id in RenderingServer.instances_cull_ray(from,from+ray*REACH,g.get_world_3d().scenario):
		var node=instance_from_id(id)
		if !(node is MeshInstance3D) or node.mesh==null or !node.is_visible_in_tree() or node.is_in_group("sky"): continue
		var back=node.global_transform.affine_inverse()
		var start=back*from
		var step=back.basis*ray
		var box=node.get_aabb()
		# The mesh is only looked at if its box is nearer than the best hit.
		var enter=box.intersects_segment(start,start+step*best)
		if enter==null: continue
		if !faces.has(node.mesh): faces[node.mesh]=node.mesh.generate_triangle_mesh()
		if faces[node.mesh]==null: continue
		var hit=faces[node.mesh].intersect_ray(start,step.normalized())
		if hit.is_empty(): continue
		var gap=(node.global_transform*hit.position).distance_to(from)
		if gap>.35 and gap<best:
			best=gap
			found=true
	return from+ray*(best-.02) if found else null
