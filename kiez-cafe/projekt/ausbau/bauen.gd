extends RefCounted

const Lounge=preload("res://spielsystem/lounge.gd")
const Studio=preload("res://ausbau/wohnstudio.gd")
const Plan=preload("res://ausbau/ausbau.gd")
const Shop=preload("res://spielsystem/sortiment.gd")
const HEIGHT=[1.65,1.58,.99,1.53,1.79,.98,1.,1.,1.,1.]
var history=[]
var active=false
var extras=[]
var held=-1
var focus=-1
var turns=0
var finish_id=0
const FINISHES=["Original","Salbei","Kirschholz","Mitternachtsblau","Honig"]
const PAINT=["ffffff","81a389","ab5342","345172","d79a45"]

func finish_name():
	return FINISHES[finish_id]

const LACK=[preload("res://kern/lack.gdshader"),preload("res://kern/lack_offen.gdshader")]

func tinted(mat,id):
	if mat is ShaderMaterial and mat.shader in LACK:
		# All tones of the model in one surface, the shader picks the painted ones.
		var coat=mat.duplicate()
		var tone=Color(PAINT[id])
		coat.set_shader_parameter("finish",Vector3(tone.r,tone.g,tone.b))
		coat.set_shader_parameter("strength",.72 if id>0 else 0.)
		return coat
	if !(mat is StandardMaterial3D) or mat.emission_enabled or mat.metallic>.4: return null
	if mat.vertex_color_use_as_albedo and mat.albedo_color==Color.WHITE and !mat.albedo_texture:
		if id==0: return mat
		var fabric=ShaderMaterial.new()
		fabric.shader=preload("res://ausbau/stoff.gdshader")
		fabric.set_shader_parameter("finish_color",Color(PAINT[id]))
		fabric.set_shader_parameter("fabric_roughness",mat.roughness)
		return fabric
	var base=mat.get_meta("base_paint",mat.albedo_color)
	if base.v<.16 or base.v>.92 or base.a<1.: return null
	var paint=mat.duplicate()
	paint.set_meta("base_paint",base)
	paint.albedo_color=base if id==0 else base.lerp(Color(PAINT[id])*(.55+.45*base.v),.72)
	paint.albedo_color.a=1.
	return paint

func stain(node,id):
	for part in node.find_children("*","GeometryInstance3D",true,false):
		if part.material_override:
			var paint=tinted(part.material_override,id)
			if paint: part.material_override=paint
		elif part is MeshInstance3D and part.mesh:
			# Imported Blender models share a mesh. Override only this instance.
			for surface in part.mesh.get_surface_count():
				var paint=tinted(part.mesh.surface_get_material(surface),id)
				if paint: part.set_surface_override_material(surface,paint if id!=0 else null)

var reach=0.
var point=Vector2.ZERO
var reason=""
var ring
var marker
var source
var mini
var grip
var ghost
var saved_transform
var saved_visibility

static func label(id):
	return Shop.DECOR[id][0] if id<6 else "Tischgruppe %d"%(id-5)

static func span(turn):
	return Vector2(.8,1.305) if turn%2==0 else Vector2(1.305,.8)

static func origin(i):
	return Vector3(-4 if i%2==0 else 4,0,1.32 if i<2 else 4.37)

static func inside(v,bounds):
	return abs(v.x)<bounds.x and abs(v.y)<bounds.y

const FIX=10000
const COUNTER=10011
const EXPRESS=10019
const BOARD=10012
const RACK=10013
const SALON=10030

# Shelf bays and pallets of the storage hall.
const HALL=10040
const Regale=preload("res://ausbau/regale.gd")
static func in_hall(id):
	return id>=HALL and id<HALL+Regale.HOMES.size()

# Oven block and milk bar of the rear kitchen.
const BLOCKS=10024
const Kitchen=preload("res://laden/kueche.gd")
static func in_kitchen(id):
	return id==BLOCKS or id==BLOCKS+1

static func in_salon(id):
	return id>=SALON and id<SALON+6

static func model(g,id):
	if in_salon(id): return g.city.wing.salon.pieces[id-SALON]
	if in_hall(id): return g.city.wing.salon.bays.pieces[id-HALL]
	if in_kitchen(id): return g.city.appliances if id==BLOCKS else g.city.kitchen.counter
	if id==EXPRESS: return g.city.express_bar
	if id>=10014: return g.city.pots[id-10014]
	if id==RACK: return g.city.dry_rack
	if id==BOARD: return g.city.board_mount
	if id==COUNTER: return g.city.service_bar
	if id>=FIX: return g.city.fixed_nodes[id-FIX]
	if id>=10: return g.build.extras[id-10]
	return g.city.objects[id] if id<6 else g.city.furnishings[[0,2,1,3][id-6]]

static func copy_model(g,id):
	var pivot=Node3D.new()
	var copy=model(g,id).duplicate(0)
	copy.transform=Transform3D.IDENTITY
	if id>=6 and id<10: copy.position=-origin(id-6)
	if id==RACK: copy.position=Vector3(-2.77,0,7.54)
	elif id==EXPRESS: copy.position=Vector3(-2.4,0,1.)
	elif id==COUNTER: copy.position=Vector3(.4,0,1.)
	elif in_kitchen(id):
		var middle=Kitchen.MIDDLE[id-BLOCKS]
		copy.position=-Vector3(middle.x,0,middle.y)
		if id==BLOCKS: copy.add_child(g.team.line.duplicate(0))
	elif id>=FIX and id!=BOARD and !in_salon(id) and !in_hall(id):
		# Pieces that were never moved carry no mark yet.
		var pivot_at=copy.get_meta("original",Vector2.ZERO)
		copy.position=Vector3(-pivot_at.x,0,-pivot_at.y)
	copy.show()
	pivot.add_child(copy)
	for lamp in copy.find_children("*","Light3D",true,false): lamp.hide()
	for mesh in copy.find_children("*","GeometryInstance3D",true,false):
		mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return pivot

var online_origin=null
static func packable(id):
	return (id>=6 and id<10) or (id>=10004 and id<=10010) or id==BOARD or (id>=10014 and id<=10018)

func occupied(s,id):
	if id<6: return false
	if in_salon(id):
		return ("salon%d"%[-2,-1,1,2][id-SALON]) in s.get("sitting",{}).values() if id<SALON+4 else false
	var table=id-6
	if id>=COUNTER: return false
	if id>=FIX: table=id-FIX
	elif id>=10:
		var piece=s.extra[id-10]
		if piece[0]!=6:
			for key in s.get("sitting",{}).values():
				if key.begins_with("seat%d-"%(id-10)): return true
			return false
		table=piece[3]
	var seats=s.get("sitting",{}).values()
	return s.tables[table]>=0 or ("table%d"%table) in seats or ("other%d"%table) in seats

func begin(g,id=-1):
	var peer=g.multiplayer.get_unique_id()
	if !(g.scanner_allowed() if g.has_method("scanner_allowed") else g.can_manage(4)) or g.state.carrier==peer or g.state.trash_owner==peer:
		g.message("Scannerfreigabe und freie Hände erforderlich")
		return
	if id>=0 and id<6 and g.state.furniture[id]==-2: return
	if occupied(g.state,id):
		g.message("Dieser Platz ist noch belegt")
		return
	g.resume()
	active=true
	focus=-1
	g.timer=0
	if id<0: return
	reach=0.
	held=id
	finish_id=g.state.get("finishes",{}).get(str(id-10),0) if id>=10 else 0
	source=model(g,id)
	saved_transform=source.transform
	saved_visibility=source.visible
	turns=posmod(roundi(source.rotation.y/(PI/2)),4) if source.visible or id>=FIX or (id>=6 and id<10) else (g.state.extra[id-10][2] if id>=10 else g.state.turns[id])
	mini=copy_model(g,id)
	grip=Node3D.new()
	g.cam.add_child(grip)
	grip.add_child(mini)
	preload("res://ausbau/einbau.gd").put(grip,"Baugriff")
	for piece in grip.get_children():
		if piece is GeometryInstance3D: piece.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mini.scale=Vector3.ONE*(.079/HEIGHT[id] if id<6 else .053)
	grip.position=Vector3(.231,-.101,-.303)
	ghost=copy_model(g,id)
	g.city.add_child(ghost)
	source.hide()
	if id==BLOCKS: g.team.line.hide()
	ring=Node3D.new()
	# Draw the validation footprint in local space so it rotates with the ghost.
	var half=fixed_span(id,0) if id>=FIX else extent_for(g.state.extra[id-10][0] if id>=10 else mini(id,6),0)
	marker=StandardMaterial3D.new()
	marker.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	ring.position=Vector3(0,.024,half.y)
	for bar in [[Vector3.ZERO,Vector3(half.x*2,.008,.021)],[Vector3(0,0,-2*half.y),Vector3(half.x*2,.008,.021)],[Vector3(half.x,0,-half.y),Vector3(.021,.008,half.y*2)],[Vector3(-half.x,0,-half.y),Vector3(.021,.008,half.y*2)],[Vector3(0,0,-.06),Vector3(.07,.012,.12)]]:
		var edge=preload("res://ausbau/einbau.gd").put(ring,"Leiste",bar[0])
		edge.scale=bar[1]
		edge.material_override=marker
	ghost.add_child(ring)
	step(g)

func finish(g):
	drop_device()
	target_site=-1
	if is_instance_valid(beacon):
		beacon.queue_free()
		beacon=null
	if held>=0:
		source.transform=saved_transform
		source.visible=saved_visibility
		g.team.line.show()
		ghost.hide()
		grip.hide()
		ghost.queue_free()
		grip.queue_free()
		g.city.layout_key=""
		g.city.arrange(g.state,g.guests)
		sync_extra(g,true)
	held=-1
	active=false
	focus=-1

static func extent_for(type,turn):
	var half=Vector2(.42,.42)
	match type:
		6: return span(turn)
		9: half=Vector2(.58,.34)
		15: half=Vector2(.88,.52)
		16: half=Vector2(1.19,.9)
		17: half=Vector2(.49,.49)
		19,20,21: half=Vector2(.91,.26)
		22,26,27,28,29,30,31: half=Vector2(.83,.46)
		32,34,35,36,37: half=Vector2(.75,.375)
		33: half=Vector2(.375,.375)
	return Vector2(half.y,half.x) if turn%2 else half

func access_free(g,spot):
	# A terminal may move across its previous footprint.
	var previous=g.state.extra[held-10][1]
	if previous!=null:
		var boxes=g.city.extra_bounds
		for i in boxes.size():
			if boxes[i].get_center().is_equal_approx(previous):
				var old=boxes.pop_at(i)
				var free=g.city.allowed(spot)
				boxes.insert(i,old)
				return free
	return g.city.allowed(spot)

func validate(g):
	if occupied(g.state,held): return "Platz belegt"
	if in_salon(held):
		if point.x<94. or point.y> -5.: return "Im Lesesalon platzieren"
		return g.city.wing.salon.placement_error(held-SALON,point,turns,[g.pos]+g.poses.values().map(func(p):return p[0]))
	if in_hall(held):
		return g.city.wing.salon.bays.placement_error(held-HALL,point,turns,[g.pos]+g.poses.values().map(func(p):return p[0]))
	if in_kitchen(held):
		var k=held-BLOCKS
		var error=g.city.kitchen.placement_error(g,k,point,turns,[g.pos]+g.poses.values().map(func(p):return p[0]))
		return error if error!="" else Plan.block_error(g,k,[point,turns])
	if held==RACK:
		if turns%2: return "Regal längs stellen, damit beide Gänge frei bleiben"
		if point.x<2.35 or point.x>3.5 or point.y< -7.76 or point.y> -7.24: return "Im Lager zwischen den Gängen platzieren"
		if inside(point-g.pos,Vector2(.62,1.94)): return "Einen Schritt zurück"
		for pose in g.poses.values():
			if inside(point-pose[0],Vector2(.62,1.94)): return "Lagergang belegt"
		return ""
	if held==BOARD:
		var radius=fixed_span(held,turns)
		if point.x-radius.x< -5.58 or point.x+radius.x>5.58 or point.y-radius.y< -4.7 or point.y+radius.y>5.64: return "Mehr Abstand zur Wand lassen"
		return ""
	if held==EXPRESS:
		if turns!=0: return "Bedienseite zum Gastraum ausrichten"
		if point.x<g.city.bar_center.x+2.795 or point.x>4.22 or point.y< -1.5 or point.y> -1.: return "Rechts neben Kasse A platzieren"
		for who in [g.pos]+g.poses.values().map(func(p):return p[0]):
			if inside(point-who,Vector2(1.28,.67)): return "Jemand steht im Weg"
		return ""
	if held==COUNTER:
		if g.city.get("express_bar")!=null and point.x+2.795>g.city.b_center.x: return "Zuerst Kasse B nach rechts schieben"
		if turns!=0: return "Die Bedienseite muss zum Gastraum zeigen"
		if point.x<-.75 or point.x>1. or point.y< -1.5 or point.y> -1.: return "Theke zwischen Küche und Gastraum halten"
		for who in [g.pos]+g.poses.values().map(func(p):return p[0]):
			if inside(point-who,Vector2(4.04,.67)): return "Jemand steht im Weg"
		return ""
	if held>=10014:
		if point.x< -5.46 or point.x>(11.46 if g.state.level else 5.46) or point.y<.14 or point.y>5.47: return "Im Gastraum platzieren"
		if absf(point.x)<1.17 or (point.x< -4.55 and absf(point.y-2.85)<1.): return "Durchgang frei halten"
		for who in [g.pos]+g.poses.values().map(func(p):return p[0]):
			if who.distance_to(point)<.64: return "Jemand steht im Weg"
		for axis in [Vector2.ZERO,Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
			if !g.city.allowed(point+axis*.19): return "Mehr Abstand lassen"
		return ""
	if held>=FIX+8:
		var patio=fixed_span(held,turns)
		if point.x<2.4 or point.x>10.9 or point.y<6.+patio.y or point.y>9.-patio.y: return "Auf der Terrasse bleiben"
		for j in range(8,11):
			if held!=FIX+j and point.distance_to(g.guests.TABLES[j])<2.66: return "Abstand zum Schirm lassen"
		for who in [g.pos]+g.poses.values().map(func(p):return p[0]):
			if inside(point-who,patio): return "Jemand steht im Weg"
		return ""
	var planner=g.pos if online_origin==null else online_origin
	var upstairs=planner.x>90
	if upstairs and (held<10 or held>=FIX): return "Oben nur Zusatzmöbel aus dem Wohnstudio"
	if !upstairs and (planner.y>6 or planner.y< -4.7 or planner.x< -6 or planner.x>(12 if g.state.level else 6)):
		return "Geh in den Gastraum"
	var type=g.state.extra[held-10][0] if held>=10 and held<FIX else mini(6,held)
	var small=type<32 and type not in [6,15,16,17,19,20,21,22,26,27,28,29,30,31]
	var bounds=extent_for(type,turns)
	var annex=!upstairs and point.y<0 and point.x>6. and g.state.level and g.state.get("rear_kitchen",false)
	if annex:
		if point.x+bounds.x>9.75: return "Zugang zur Galerie freihalten"
		if type not in [7,8,11,15,16,17,18,23,24,25]: return "Hier nur Sitzmöbel, Couchtische, Lampen und Pflanzen"
		if point.x-bounds.x<6.05 or point.y-bounds.y< -4.58 or point.y+bounds.y>-.36: return "Mehr Platz zur Wand lassen"
	if point.x-bounds.x< -2.45 and abs(point.y-2.85)<bounds.y+.64: return "Zugang zum Gäste-WC freihalten"
	var front=Lounge.customer([type,point,turns])
	if type==14:
		if upstairs: return "Bestellterminals im Erdgeschoss platzieren"
		var rear=2*point-front
		if rear.y<.52 or rear.y>5.5 or abs(rear.x)<1.17 or !access_free(g,rear): return "Rückseite des Terminals freihalten"
		if front.y<.52 or front.y>5.5 or abs(front.x)<1.17 or !access_free(g,front): return "Platz vor dem Display lassen"
	for k in g.state.extra.size():
		var piece=g.state.extra[k]
		if held==10+k or piece[1]==null: continue
		var other=extent_for(piece[0],piece[2])
		if piece[0]==14 and inside(point-(2*piece[1]-Lounge.customer(piece)),bounds+Vector2.ONE*.26): return "Rückseite des Terminals freihalten"
		if piece[0]==14 and inside(point-Lounge.customer(piece),bounds+Vector2.ONE*.26): return "Terminalzugang freihalten"
		if type==14 and inside(front-piece[1],other+Vector2.ONE*.26): return "Zu wenig Platz vor dem Terminal"
		if inside(point-piece[1],bounds+other): return title(piece[0])+" im Weg"
	if upstairs:
		if !Plan.LOFT.has_point(point-bounds) or !Plan.LOFT.has_point(point+bounds): return "Zu nah an der Wand"
		if point.x+bounds.x>109 and point.y-bounds.y< -1.5: return "Treppenaufgang freihalten"
		if inside(point-g.pos,bounds+Vector2.ONE*.16): return "Einen Schritt zurück"
		for pose in g.poses.values():
			if inside(point-pose[0],bounds): return "Jemand steht im Weg"
		return ""
	if small and !annex:
		if !g.host: return Shop.placement_error(g,held,point)
		return Shop.check(g,held,point)
	var s=g.state
	var i=held-6
	if held<10 and s.tables[i]>=0: return "Tisch belegt"
	var extent=bounds
	if abs(point.x)<1.17+extent.x: return "Mittelgang freihalten"
	if point.x-extent.x< -6 or point.x+extent.x>(12 if s.level else 6) or (!annex and point.y<extent.y-.05) or point.y+extent.y>6:
		return "Mehr Platz zur Wand lassen"
	if inside(point-g.pos,extent): return "Einen Schritt zurück"
	for pose in g.poses.values():
		if inside(point-pose[0],extent): return "Jemand steht im Weg"
	for j in (8 if s.level else 4):
		if held!=FIX+j and (held>=10 or j!=i) and inside(point-g.guests.TABLES[j],extent+span(roundi(g.guests.angles[j]*2./PI))-Vector2.ONE*.17):
			return "Zu nah am anderen Tisch"
	for j in 6:
		if s.furniture[j]>=0 and inside(point-Shop.point(s,j),extent+Vector2.ONE*.16):
			return "Erst die Deko umstellen"
	for pot in g.city.pots:
		if !pot.visible: continue
		var spot=Vector2(pot.position.x,pot.position.z)
		if inside(point-spot,extent+Vector2.ONE*.15): return "Pflanze im Weg"
	return ""

var appliance=-1
var target_site=-1
var beacon
func socket_focus(g,dir,depth):
	target_site=-1
	if !g.state.level: return
	for i in 6:
		if appliance<0 and !g.state.machines[i]: continue
		var delta=g.state.sites[i]-g.pos
		var d=delta.dot(dir)
		if d<.2 or d>depth or absf(delta.cross(dir))>.68: continue
		var height=1.64+d*tan(g.pitch)
		if height<-.35 or height>2.05: continue
		var valid=true
		for k in range(1,ceili((delta.length()-.98)/.09)):
			if !g.city.allowed(g.pos+.09*k*delta.normalized()):
				valid=false
				break
		if valid:
			target_site=i
			depth=d
			focus=-1
	if target_site<0:
		if is_instance_valid(beacon): beacon.hide()
		return
	if !is_instance_valid(beacon):
		beacon=Label3D.new()
		beacon.billboard=BaseMaterial3D.BILLBOARD_ENABLED
		beacon.pixel_size=.0017
		beacon.font_size=42
		beacon.outline_size=14
		beacon.outline_modulate=Color("102c26")
		g.city.add_child(beacon)
	beacon.show()
	beacon.position=Plan.world(g.state.sites[target_site])+Vector3.UP*1.95
	var name=Plan.MACHINES[target_site][0] if g.state.machines[target_site] else "Freier Anschluss"
	beacon.modulate=Color("ffd785" if appliance<0 else "87ffc7")
	beacon.text=name+"\nE · "+("Versetzen   /   X · Einlagern" if appliance<0 else ("Abbrechen" if target_site==appliance else ("Plätze tauschen" if g.state.machines[target_site] else "Hier anschließen")))

func move_appliance(g):
	if appliance<0:
		appliance=target_site
		g.message("Neuen Platz anvisieren und E drücken   ·   ein anderes Gerät tauscht")
		return
	if target_site==appliance:
		drop_device()
		return
	var spot=g.state.sites[target_site] if target_site>=0 else device_point
	var error=Plan.site_error(g,appliance,spot)
	if error!="":
		g.message(error)
		return
	# A co-op guest only sends the wish, the host answers with its own message.
	var own=Plan.relocate(g,appliance,spot)
	drop_device()
	if own:
		g.sound.play("click",.65)
		g.message("Gerät angeschlossen")

# Preview of the picked device at the aimed spot. The device itself keeps
# standing and working where it is until the new place is confirmed.
var device
var device_mark
var device_point=Vector2.ZERO
var device_reason=""
func drop_device():
	appliance=-1
	if is_instance_valid(device): device.queue_free()
	device=null

func show_device(g,dir):
	if appliance<0 or !g.state.machines[appliance]:
		drop_device()
		return
	if !is_instance_valid(device):
		device=Node3D.new()
		g.city.add_child(device)
		var copy=g.city.wing.units[appliance].duplicate(0)
		device.add_child(copy)
		copy.position=-Plan.world(Plan.SITES[appliance])
		copy.show()
		for lamp in copy.find_children("*","Light3D",true,false): lamp.hide()
		for vapor in copy.find_children("*","CPUParticles3D",true,false): vapor.hide()
		device_mark=StandardMaterial3D.new()
		device_mark.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		for bar in [[Vector3(0,.024,.62),Vector3(1.5,.012,.03)],[Vector3(0,.024,-.62),Vector3(1.5,.012,.03)],[Vector3(.75,.024,0),Vector3(.03,.012,1.24)],[Vector3(-.75,.024,0),Vector3(.03,.012,1.24)],[Vector3(0,.024,.8),Vector3(.5,.012,.1)]]:
			var edge=preload("res://ausbau/einbau.gd").put(device,"Leiste",bar[0])
			edge.scale=bar[1]
			edge.material_override=device_mark
	device.visible=target_site<0
	if target_site>=0:
		device_reason="" if target_site==appliance else Plan.site_error(g,appliance,g.state.sites[target_site])
		return
	var distance=clampf(1.64/tan(clampf(-g.pitch,.38,1.22)),1.3,3.65)
	device_point=Plan.snap_site(g.state,appliance,g.pos+dir*distance)
	device.position=Plan.world(device_point)
	device_reason=Plan.site_error(g,appliance,device_point)
	device_mark.albedo_color=Color("69efb2" if device_reason=="" else "ff624b")

func snap_module(s,raw):
	var kind=s.extra[held-10][0]
	if kind<32: return raw
	var half=extent_for(kind,turns)
	var best=raw
	var distance=.24
	for k in s.extra.size():
		var neighbour=s.extra[k]
		if k==held-10 or neighbour[0]<32 or neighbour[1]==null: continue
		var span2=half+extent_for(neighbour[0],neighbour[2])
		for axis in [Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
			var edge=neighbour[1]+axis*span2
			var miss=edge.distance_to(raw)
			if miss<distance:
				distance=miss
				best=edge
	return best

func step(g):
	var dir=Vector2(-sin(g.yaw),-cos(g.yaw))
	if held<0:
		target_site=-1
		if is_instance_valid(beacon): beacon.hide()
		var best=4.26
		focus=-1
		for i in 10+g.state.extra.size():
			if i<6 and g.state.furniture[i]<0: continue
			var loc
			if i>=10:
				loc=g.state.extra[i-10][1]
				if loc==null: continue
			else: loc=Shop.point(g.state,i) if i<6 else g.guests.TABLES[i-6]
			var offset=loc-g.pos
			var distance=offset.dot(dir)
			var miss=abs(offset.cross(dir))
			var kind=g.state.extra[i-10][0] if i>=10 else mini(i,6)
			var angle=g.state.extra[i-10][2] if i>=10 else (g.state.table_rot[i-6] if i>=6 else 0)
			var half=extent_for(kind,angle)
			if !loc.is_finite() or (g.pos.x>90)!=(loc.x>90): continue
			var pad=half+Vector2.ONE*.055
			var bounds=AABB(Vector3(-pad.x,-1.,-pad.y),Vector3(pad.x*2.,2.,pad.y*2.))
			var hit=bounds.intersects_ray(Vector3(-offset.x,0,-offset.y),Vector3(dir.x,0,dir.y))
			if hit==null: continue
			var depth=(Vector2(hit.x,hit.z)+offset).length()
			var score=depth+.12*miss
			if score<best and distance>0.:
				best=score
				focus=i
		if g.pos.x>90. and g.pos.y< -5. and g.city.wing.salon.room.visible:
			var salon=g.city.wing.salon
			for k in salon.pieces.size():
				var offset=salon.placements[k][0]-g.pos
				var half=salon.piece_span(k,salon.placements[k][1])+Vector2.ONE*.055
				var hit=AABB(Vector3(offset.x-half.x,-1,offset.y-half.y),Vector3(half.x*2.,2.,half.y*2.)).intersects_ray(Vector3.ZERO,Vector3(dir.x,0,dir.y))
				if hit==null: continue
				var depth=Vector2(hit.x,hit.z).length()
				if depth<best:
					best=depth
					focus=SALON+k
		if g.pos.x>0. and g.pos.x<6. and g.pos.y< -9.7 and g.city.wing.salon.store_extension.is_visible_in_tree():
			var bays=g.city.wing.salon.bays
			for k in bays.pieces.size():
				var offset=bays.placements[k][0]-g.pos
				var half=Regale.span(k,bays.placements[k][1])
				var hit=AABB(Vector3(offset.x-half.x,-1,offset.y-half.y),Vector3(half.x*2.,2.,half.y*2.)).intersects_ray(Vector3.ZERO,Vector3(dir.x,0,dir.y))
				if hit==null: continue
				var depth=Vector2(hit.x,hit.z).length()
				if depth<best:
					best=depth
					focus=HALL+k
		if g.pos.x<0. and g.pos.x> -9. and g.pos.y< -5.49 and g.city.kitchen.annex.visible:
			for k in 2:
				var place=g.city.kitchen.places[k]
				var offset=place[0]-g.pos
				var half=Kitchen.span(k,place[1])
				var hit=AABB(Vector3(offset.x-half.x,-1,offset.y-half.y),Vector3(half.x*2.,2.,half.y*2.)).intersects_ray(Vector3.ZERO,Vector3(dir.x,0,dir.y))
				if hit==null: continue
				var depth=Vector2(hit.x,hit.z).length()
				if depth<best:
					best=depth
					focus=BLOCKS+k
		if g.city.has_method("sync_fixed") and g.pos.y< -5. and g.city.dry_rack.visible:
			var diff=g.city.rack_center-g.pos
			var rect=Rect2(diff-Vector2(.49,1.74),Vector2(.98,3.48))
			for j in 35:
				if rect.has_point(dir*j*.1):
					focus=RACK
					break
		if g.city.has_method("sync_fixed") and g.pos.x<12.5 and g.pos.y> -5.:
			for j in range(4,13)+([19] if g.city.get("express_bar")!=null else []):
				if j<8 and !g.state.level: continue
				if j>=8 and j<11 and !g.state.terrace: continue
				if j<11 and !g.city.fixed_nodes.has(j): continue
				if g.state.get("fixtures",{}).has(20000+FIX+j): continue
				if j==12 and g.pitch<.15: continue
				var anchor=g.city.b_center if j==19 else g.city.bar_center if j==11 else (Vector2(g.city.board_mount.position.x,g.city.board_mount.position.z) if j==12 else g.guests.TABLES[j])
				var offset=anchor-g.pos
				if j==11 and g.city.get("express_bar")!=null: offset.x-=1.1
				var angle=roundi(model(g,FIX+j).rotation.y*2./PI)
				var half=fixed_span(FIX+j,angle)
				if j==11 and g.city.get("express_bar")!=null: half.x=2.8
				var bounds=AABB(Vector3(-half.x,-1,-half.y),Vector3(2*half.x,2.,2*half.y))
				var hit=bounds.intersects_ray(Vector3(-offset.x,0,-offset.y),Vector3(dir.x,0,dir.y))
				if hit==null or offset.dot(dir)<0: continue
				var depth=(Vector2(hit.x,hit.z)+offset).length()
				if j==12 and depth<5.4:
					focus=BOARD
					return
				if depth<best:
					best=depth
					focus=FIX+j
		if g.city.get("pots")!=null:
			for k in g.city.pots.size():
				if !g.city.pots[k].visible: continue
				var p=g.city.pots[k].position
				var offset=Vector2(p.x,p.z)-g.pos
				var depth=offset.dot(dir)
				if depth>0 and depth<best and absf(offset.cross(dir))<.39:
					best=depth
					focus=10014+k
		socket_focus(g,dir,best)
		show_device(g,dir)
		return
	var distance=clampf(1.64/tan(clampf(-g.pitch,.38,1.22)),1.0,3.65)
	if reach!=0.: distance=reach
	point=(g.pos+dir*distance).snapped(Vector2.ONE*.25)
	if held>=10 and held<FIX: point=snap_module(g.state,point)
	elif in_hall(held): point=g.city.wing.salon.bays.snap(held-HALL,turns,g.pos+dir*distance)
	elif in_kitchen(held):
		var spot=Kitchen.snap(held-BLOCKS,g.pos+dir*distance)
		point=spot[0]
		turns=spot[1]
	reason=validate(g)
	ghost.position=Plan.world(point)+Vector3.UP*(2.88 if held==BOARD else 0.)
	ghost.rotation.y=turns*PI/2
	mini.rotation.y=ghost.rotation.y-g.yaw
	var factor=tan(deg_to_rad(g.cam.fov)*.5)/tan(deg_to_rad(69.)*.5)
	grip.scale=Vector3.ONE*factor
	grip.position=Vector3(.231*factor,(-.101+.0014*sin(g.tick*2.7))*factor,-.303)
	marker.albedo_color=Color("69efb2" if reason=="" else "ff624b")

func submit(g,action):
	var kind=g.state.extra[held-10][0] if held>=10 and held<FIX else -1
	g.request_build.rpc_id(1,action,held,point,turns,finish_id,kind)
	finish(g)
	active=true

func place(g):
	step(g)
	if reason!="":
		g.message(reason)
		return
	if !g.host:
		submit(g,"place")
		return
	if packable(held): g.state.get("fixtures",{}).erase(20000+held)
	if held>=FIX:
		if !g.state.has("fixtures"): g.state.fixtures={}
		if held==COUNTER and g.city.get("express_bar")!=null: g.state.fixtures[19]=[g.city.b_center,0]
		g.state.fixtures[held-FIX]=[point,turns]
	elif held>=10:
		remember(g)
		if !g.state.has("finishes"): g.state.finishes={}
		g.state.finishes[str(held-10)]=finish_id
		g.state.extra[held-10][1]=point
		g.state.extra[held-10][2]=turns
	elif held<6:
		g.state.furniture[held]=6
		g.state.free_pos[held]=point
		g.state.turns[held]=turns
	else:
		g.state.table_pos[held-6]=point
		g.state.table_rot[held-6]=turns
	g.save()
	finish(g)
	active=true
	g.sound.play("click",.65)
	g.message("Platziert")

func handle(g,e):
	if e is InputEventMouseMotion: return false
	var key=e.keycode if e is InputEventKey and e.pressed and !e.echo else 0
	var mouse=e.button_index if e is InputEventMouseButton and e.pressed else 0
	if key==KEY_X and held<0 and (appliance>=0 or target_site>=0):
		var machine=appliance if appliance>=0 else target_site
		Plan.switch_equipment(g,machine,false)
		drop_device()
		target_site=-1
		if is_instance_valid(beacon): beacon.hide()
	elif appliance>=0 and (key==KEY_ESCAPE or mouse==MOUSE_BUTTON_RIGHT): drop_device()
	elif key==KEY_Z and held<0: undo(g)
	elif key in [KEY_ESCAPE,KEY_B,KEY_V] or mouse==MOUSE_BUTTON_RIGHT:
		finish(g)
	elif key==KEY_TAB:
		finish(g)
		g.menu("atelier")
	elif key==KEY_E or mouse==MOUSE_BUTTON_LEFT:
		if held>=0: place(g)
		else:
			step(g)
			if target_site>=0 or appliance>=0: move_appliance(g)
			elif focus>=0: begin(g,focus)
			else: g.message("Bewegliches Möbel anvisieren · höchstens 4 m")
	elif held>=0:
		if key in [KEY_Q,KEY_T]:
			if reach==0.: reach=g.pos.distance_to(point)
			reach=clampf(reach+(.25 if key==KEY_T else -.25),.75,4.25)
			step(g)
		elif key==KEY_R or mouse in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			turns=posmod(turns+(-1 if mouse==MOUSE_BUTTON_WHEEL_DOWN else 1),4)
			step(g)
		elif key==KEY_F and held>=10 and held<FIX:
			finish_id=(finish_id+1)%FINISHES.size()
			stain(ghost,finish_id)
			stain(mini,finish_id)
			g.message("Oberfläche: "+finish_name())
		elif key==KEY_X and packable(held):
			if occupied(g.state,held):
				g.message("Platz belegt")
				return true
			if !g.host:
				submit(g,"store")
				return true
			if !g.state.has("fixtures"): g.state.fixtures={}
			g.state.fixtures[20000+held]=true
			finish(g)
			active=true
			g.save()
			g.message("Eingelagert   ·   M → Einrichtung → Möbel stellen")
		elif key==KEY_X and !g.host and (held==RACK or (held>=10 and held<FIX)):
			submit(g,"store")
		elif key==KEY_X and held==RACK:
			if !g.state.has("fixtures"): g.state.fixtures={}
			g.state.fixtures[13]=[null,0]
			finish(g)
			active=true
			g.save()
			g.message("Regal eingelagert   ·   M → Einrichtung → Möbel stellen")
		elif key==KEY_X and held>=10 and held<FIX:
			if occupied(g.state,held):
				g.message("Platz belegt")
				return true
			remember(g)
			g.state.extra[held-10][1]=null
			finish(g)
			active=true
			g.save()
		elif key==KEY_X and held<6:
			var id=held
			finish(g)
			g.send(110+7*id)
			active=true
	return true

var last_extra=""
func complete_showroom(s):
	if s.get("showroom_complete",false): return
	# Only real placements occupy a slot. The catalogue already unlocks
	# every variant by rank. Never synthesize unplaced purchases.
	Plan.install_kitchen(s)
	s.crew.fill(1)
	s.cleaner=3
	s.pricing=2
	s.showroom_complete=true

func sync_extra(g,force=false):
	# The furnished admin demo requests a forced sync after granting all projects.
	if force and g.shot and g.state.mastery==25 and g.state.machines.all(func(v): return v) and g.state.projects.all(func(v): return v):
		complete_showroom(g.state)
	var key=str(g.state.extra,g.state.get("finishes",{}))
	if held>=10 and !force: return
	if key==last_extra and !force: return
	last_extra=key
	for old in extras: old.queue_free()
	extras.clear()
	g.city.extra_bounds.clear()
	if g.city.has_method("station_point"): g.city.portable.clear()
	for i in range(11,15): g.guests.TABLES[i]=Vector2.INF
	for entry in g.state.extra:
		var type=entry[0]
		var point2=entry[1]
		var node=Node3D.new()
		g.city.add_child(node)
		extras.append(node)
		var art=Studio.make(type) if type>6 else model(g,type).duplicate(0)
		art.transform=Transform3D.IDENTITY
		if type==6: art.position=-origin(0)
		node.add_child(art)
		var paint_id=g.state.get("finishes",{}).get(str(extras.size()-1),0)
		if paint_id>0: stain(art,paint_id)
		art.show()
		node.visible=point2!=null
		if !node.visible: continue
		node.position=Plan.world(point2)
		node.rotation.y=entry[2]*PI/2.
		if type==16 and point2.x>6. and point2.x<10. and point2.y<0.:
			var centre=point2+Vector2(0,.61).rotated(-node.rotation.y)
			if Rect2(5.96,-4.65,3.84,4.65).encloses(Rect2(centre-Vector2.ONE*1.52,Vector2.ONE*3.04)):
				var rug=preload("res://ausbau/blender/wollteppich.scn").instantiate()
				node.add_child(rug)
				rug.position.z=.61
		var bounds=extent_for(type,entry[2])
		if type==6:
			bounds=span(entry[2])
			var j=entry[3]
			g.guests.TABLES[j]=point2
			g.guests.angles[j]=node.rotation.y
			g.guests.dishes[j].position=node.position+Vector3(0,.785,-.29).rotated(Vector3.UP,node.rotation.y)
		var rect=Rect2(point2-bounds,bounds*2)
		if type==21:
			for side in [-1,1]:
				var post=point2+Vector2(.75*side,0).rotated(-entry[2]*PI/2.)
				g.city.extra_bounds.append(Rect2(post-Vector2.ONE*.22,Vector2.ONE*.44))
		else: g.city.extra_bounds.append(rect)
		if g.city.has_method("station_point") and type in [6,7,13,15,16,17,18]:
			g.city.portable[rect]=.56 if type in [13,17,18] else .92

func title(type):
	if type>6: return Studio.ITEMS[type-7][0]
	return "Tisch mit zwei Stühlen" if type==6 else Shop.DECOR[type][0]

func price(type):
	if type>6: return Studio.ITEMS[type-7][1]
	return 55 if type==6 else Shop.DECOR[type][1]

func limit(s):
	return mini(4,1+floori(preload("res://ausbau/progress.gd").rank(s)/4.))

func count(s,type):
	var n=0
	for entry in s.extra:
		if entry[0]==type: n+=1
	return n

func buy_cart(g,items):
	# Retail has already validated each model, limit and the full price.
	for kind in items: buy(g,kind,true)
	sync_extra(g)

func buy(g,type,defer_sync=false):
	var s=g.state
	var n=count(s,type)
	if type==14 and preload("res://ausbau/progress.gd").rank(s)<Lounge.LEVEL: return
	if !g.host or n>=limit(s) or s.money<price(type): return
	g.biz.charge(s,price(type))
	var seat=-1
	if type==6:
		seat=11
		for j in range(11,15):
			if !s.extra.any(func(item): return item[0]==6 and item[3]==j):
				seat=j
				break
	s.extra.append([type,null,0,seat])
	if defer_sync: return
	sync_extra(g)
	g.save()
	g.screens.refresh()

func remember(g):
	history.push_back([g.state.extra,held-10,g.state.extra[held-10].duplicate(),g.state.get("finishes",{}).get(str(held-10),0)])
	if history.size()>12: history.pop_front()

func undo(g):
	if !g.host or history.is_empty(): return
	var op=history.back()
	if !is_same(op[0],g.state.extra):
		history.clear()
		return
	var entry=op[2]
	var id=op[1]
	if occupied(g.state,id+10):
		g.message("Tisch noch belegt")
		return
	if entry[1]!=null:
		held=id+10
		turns=entry[2]
		point=entry[1]
		var error=validate(g)
		held=-1
		if error!="":
			g.message(error)
			return
	history.pop_back()
	g.state.extra[id]=entry
	if !g.state.has("finishes"): g.state.finishes={}
	g.state.finishes[str(id)]=op[3]
	sync_extra(g,true)
	g.save()
	g.message("Letzte Änderung zurückgenommen")

func sell_stored(g,k):
	if !g.host:
		g.request_build.rpc_id(1,"sell",k+10,Vector2.ZERO,0,0,g.state.extra[k][0])
		return
	var s=g.state
	if !g.host or active or !s.get("sitting",{}).is_empty() or k<0 or k>=s.extra.size(): return
	var item=s.extra[k]
	if item[1]!=null or (item[0]==6 and s.tables[item[3]]>=0): return
	var value=floori(price(item[0])*.55)
	s.money+=value
	s.sales+=value
	s.cash+=value
	s.extra.remove_at(k)
	if s.has("finishes"):
		for j in range(k,s.extra.size()): s.finishes[str(j)]=s.finishes.get(str(j+1),0)
		s.finishes.erase(str(s.extra.size()))
	history.clear()
	sync_extra(g,true)
	g.save()
	g.screens.refresh()

static func fixed_span(id,angle):
	if in_salon(id): return preload("res://ausbau/salon.gd").piece_span(id-SALON,angle)
	if in_hall(id): return Regale.span(id-HALL,angle)
	if in_kitchen(id): return Kitchen.span(id-BLOCKS,angle)
	if id==EXPRESS: return Vector2(1.28,.67)
	if id>=10014: return Vector2.ONE*.39
	if id==RACK: return Vector2(.62,1.94)
	if id==BOARD: return Vector2(.16,2.32) if angle%2 else Vector2(2.32,.16)
	if id==COUNTER: return Vector2(4.04,.67)
	return span(angle)
