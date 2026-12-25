extends "res://stadt/strassenraum.gd"

var passage=preload("res://laden/geheimgang.gd").new()
var kitchen=preload("res://laden/kueche.gd").new()
var winterbar=preload("res://laden/winterbar.gd").new()

# Openings in the brick wall: passage to the rear kitchen and store room.
const STYLE="res://spielsystem/ambiente.gd"
const DOORS=[Vector2(-5.9,-4.4),Vector2(4.28,5.72)]

func _ready():
	rng.seed = 58
	g = preload("res://kern/crafts.gd").new(self, true)
	var env = Environment.new()
	sky_env = env
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = ProceduralSkyMaterial.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("f5e8da")
	env.ambient_light_energy = 0.32
	env.fog_enabled = true
	env.fog_density = 0.004
	env.fog_sky_affect = 0.26
	env.sky.sky_material.sky_top_color = Color("3975ae")
	env.sky.sky_material.sky_horizon_color = Color("bad8e9")
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun = DirectionalLight3D.new()
	daylight = sun
	sun.rotation_degrees = Vector3(-32, -32, 0)
	sun.light_energy = 1.28
	sun.light_color = Color("ffebc8")
	sun.shadow_enabled = true
	sun.shadow_bias=.06
	# Below 2 the low sun draws rings on flat asphalt.
	sun.shadow_normal_bias=2.4
	sun.shadow_blur=1.24
	sun.directional_shadow_max_distance = 44
	# Two cascades cover this short range, four drew every object twice as often.
	sun.directional_shadow_mode=DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_split_1=.24
	add_child(sun)
	box(3, - 0.085, 0.5, 18, 0.14, 11, "503323")
	# Shares the plank hue, so the surface shader can close the joints under tiles.
	box(3,-.0425,.5,18,.075,11,"be8558")
	for i in 90:
		for j in 6:
			var start = maxf(-5.0, -5 + j * 2 - i % 2)
			var finish = minf(6.0, -3 + j * 2 - i % 2)
			box(-5.9 + i * 0.2, - 0.019, (start + finish) * 0.5, 0.196, 0.037, finish - start - 0.006, Color("be8558").darkened(rng.randf_range(0, 0.24)))
	box(3, 3.98, 0.5, 18, 0.16, 11, "3e3931")
	for segment in [[-5.,2.06],[3.64,6.]]:
		var z=(segment[0]+segment[1])*.5
		var width=segment[1]-segment[0]
		box(-6,2,z,.18,4,width,"305449")
		box(-5.82,.52,z,.16,1.04,width,"422b22")
		box(-5.7,1.04,z,.23,.053,width,W)
	box(-6,3.29,2.85,.18,1.42,1.58,"305449")
	box(-.05,2,-5,8.5,4,.2,"9c8270")
	box(-5.15,3.3,-5,1.7,1.4,.2,"9c8270")
	box(8.9,2,-5,6.2,4,.2,"9c8270")
	box(5,3.35,-5,1.6,1.3,.2,"9c8270")
	for x in [4.25,5.75]: box(x,1.36,-5,.11,2.72,.34,K)
	box(5,2.69,-5,1.61,.14,.34,K)
	box(5,2.92,-4.7,1.49,.34,.08,B)
	signpost("L A G E R",5,2.92,-4.642,.161)
	box(3,-.075,-7.65,6,.14,5.4,"766d60")
	for k in 6:
		for l in 5: box(k+.5,-.025,-5.5-l,.99,.05,.99,"afa89a")
	box(3,3.52,-7.55,6,.15,5.3,"efe5d2")
	box(0,1.77,-7.5,.18,3.55,5,"c5beb0")
	box(6,1.77,-8.1565,.18,3.55,3.687,"c5beb0")
	box(6,2.98,-5.6565,.18,.98,1.313,"c5beb0")
	pickup.build(self)
	doors.build(self)
	preload("res://laden/waschraum.gd").build(self,false)
	if !wing.bath.has_method("landing"): preload("res://laden/waschraum.gd").build(self,true)
	for z in [-6,-8.6]:
		box(3,3.32,z,3.6,.083,.176,"fff3cc",true)
		lamp(3,2.77,z,1.19,5.)
	for x in [.65,2.77]:
		if x<1:
			block(x,-7.54,.75,3.4)
			winterbar.build(self)
		else:
			add_child(dry_rack)
			var first=get_child_count()
			var old=g
			g=preload("res://kern/crafts.gd").new(dry_rack,true)
			preload("res://laden/lager.gd").rack(self,x)
			g.finish()
			g=old
			for piece in get_children().slice(first): piece.reparent(dry_rack,false)
	# Cut bricks at the door frames instead of leaving bare mortar beside them.
	for i in 27:
		for j in 43:
			var row=.074+i*.148
			var tone=Color("ae593c").darkened(rng.randf_range(0,.44))
			var from=-5.85+j*.42+i%2*.21-.2055
			var spans=[Vector2(from,from+.411)]
			for gap in DOORS if i<18 else []:
				var rest=[]
				for span in spans:
					for piece in [Vector2(span.x,minf(span.y,gap.x)),Vector2(maxf(span.x,gap.y),span.y)]:
						if piece.y-piece.x>.02: rest.append(piece)
				if gap==DOORS[0]:
					var inside=Vector2(maxf(from,gap.x),minf(from+.411,gap.y))
					if inside.y-inside.x>.02:
						passage.bricks.box(Vector3((inside.x+inside.y)*.5,row,-4.88),Vector3(inside.y-inside.x,.138,.07),tone)
				spans=rest
			for span in spans:
				box((span.x+span.y)*.5,row,-4.88,span.y-span.x,.138,.07,tone)
	for i in 16: box(-5.6 + i * 1.13, 3.845, 0.5, 0.103, 0.119, 11, W)
	for i in [-4, -2, 0, 2, 4, 8, 10]:
		for z in [-1.0, 2.8]:
			pole(i, 3.37, z, 0.021, 1.04, K)
			Interior.pendant(g,i,z)
			box(i, 2.67, z, 0.29, 0.02, 0.29, "ffda91", true)
	for x in [-3, 1, 5, 9]:
		lamp(x, 2.56, -1.7, 0.77, 5)
		lamp(x, 2.66, 3, 0.73, 4.6)
	for i in range(-5, 12, 2): box(i, 2, 6, 0.086, 4, 0.115, K)
	for x in [-3.5, 6.5]:
		var w = 5 if x < 0 else 11
		block(x, 6, w, 0.12)
		for y in [0.18, 3.0, 3.86]: box(x, y, 6, w, 0.117, 0.127, K)
	box(3, 4.3, 6, 18, 0.88, 0.36, B)
	exterior_title = signpost("K I E Z    /    K A F F E E", 0, 4.33, 6.2, 0.47)
	for x in [-4, 4, 8, 10.6]:
		for z in [1.32, 4.37]:
			if abs(x)==4:
				var group=Node3D.new()
				add_child(group)
				var batch=g
				g=preload("res://kern/crafts.gd").new(group,true)
				table(x,z)
				g.finish()
				g=batch
				furnishings.append(group)
			else:
				var batch=g
				var table_group=Node3D.new()
				wing.right.add_child(table_group)
				var number=4+int(x>9)+2*int(z>3)
				fixed_nodes[number]=table_group
				g=preload("res://kern/crafts.gd").new(table_group,true)
				table(x,z)
				g.finish()
				g=batch

	for x in [-5.47, 5.46, 11.38]: planter(Vector2(x,5.33),1.)
	block(1.71, -9.49, 1.22, 0.72)
	preload("res://laden/lager.gd").dock(self)
	board.build(self)
	build_line()
	display.build(self)
	assemble_counter()
	entrance = signpost("OFFEN", -1.92, 1.91, 6.102, 0.138, 0, "f8c56d")
	box(-1.92, 1.91, 6.08, 1.28, 0.4, 0.036, K)
	for a in [-2.4, -1.46]: pole(a, 2.52, 6.08, 0.015, 0.85, K)
	preload("res://laden/einrichtung.gd").room(self)
	lounge()
	city()
	g.finish()
	shop_mats = g.sight
	add_child(bulbs)
	g = preload("res://kern/crafts.gd").new(bulbs, true)
	for j in 3:
		g.fairy(Vector3(-5.78, 3.54, 0.59 + j * 2.35), Vector3(5.77, 3.54, 0.59 + j * 2.35), 19, 0.66)
	g.finish()
	bulbs.add_child(extension_lights)
	g=preload("res://kern/crafts.gd").new(extension_lights,true)
	for j in 3:
		var z=.59+j*2.35
		g.rod(Vector3(5.77,3.54,z),Vector3(5.77,3.9,z),.022,K)
		g.fairy(Vector3(5.77,3.54,z),Vector3(11.82,3.54,z),10,.43)
	g.finish()
	divider = Node3D.new()
	add_child(divider)
	g = preload("res://kern/crafts.gd").new(divider)
	box(6, 2, 0.5, 0.22, 4, 11, B)
	for i in 58: box(5.87, 2, -4.87 + i * 0.19, 0.06, 4, 0.068, "815338")
	wing.build(self)
	# Keep the serviceware above the work islands and clear of both doors.
	for j in 3:
		var bay=preload("res://laden/Servicewand.scn").instantiate()
		wing.right.add_child(bay)
		bay.position=Vector3(7.46+1.24*j,2.52,-4.85)
		service_bays.append(bay)
		bay.set_meta("service_bay",j)
	kitchen.build(self)
	passage.build(self)
	street_lighting()

var jumpable={}
var portable={}
var oven_base=Node3D.new()
var appliances=Node3D.new()

func build_line():
	add_child(appliances)
	appliances.add_child(oven_base)
	var steel=preload("res://produkte/barista.gd").new(oven_base)
	steel.casing(Vector3(3.045,.98,-4.43),Vector3(2.46,.064,.884),.018,"c4cac8",.65)
	for j in 4:
		var x=2.13+j*.61
		steel.casing(Vector3(x,.505,-4.43),Vector3(.605,.95,.78),.012,B,0.)
		steel.casing(Vector3(x,.51,-4.03),Vector3(.57,.84,.04),.009,"244b43",0.)
		steel.casing(Vector3(x,.81,-3.99),Vector3(.21,.02,.04),.008,"d2a569",.64)
	var cafe=g
	var model=detail
	g=preload("res://kern/crafts.gd").new(self,true)
	for id in 6: g.meshes["pack"+str(id)]=QuadMesh.new()
	detail=preload("res://produkte/barista.gd").new(self)
	box( .005, 0.49, -4.43, 8.49, 0.96, 0.78, B)
	box( .005, 0.98, -4.43, 8.55, 0.064, 0.884, C)
	for i in range(2,15):
		box(-4.75 + i * 0.61, 0.5, -4.02, 0.593, 0.85, 0.042, "244b43")
	for x in [-3.12, 3.14]:
		for y in [2.0, 2.58]:
			box(x, y, -4.65, 2.16, 0.064, 0.42, W)
			box(x, y - 0.04, -4.52, 2.06, 0.013, 0.024, "ffd27e", true)
			for i in 10:
				var h = rng.randf_range(0.18, 0.365)
				pole(x - .9045 + i * 0.201, y + h * 0.5 + 0.04, -4.61, 0.14, h, ["cdae82", "733f26", "f5e6ca", B][i % 4])
				pole(x - .9045 + i * 0.201, y + h + 0.04, -4.61, 0.15, 0.035, K)
	for x in [-2.7, 0.15]:
		detail.machine(x,g)
		box(x, 1.42, -4.62, 1.27, 0.64, 0.24, "777974")
		for a in [ - 0.39, 0, 0.39]:
			detail.group(Vector3(x+a,1.384,-4.2))
			detail.cup(Vector3(x+a,1.16,-4.186),a!=0,x>0)
			detail.cup(Vector3(x+a,1.696,-4.31))
		for s in [-1,1]:
			for i in 7: box(x+s*.626,1.313+.022*i,-4.066,.028,.009,.011,K)
	signpost("ESPRESSO", -2.7, 1.94, -4.49, 0.085)
	signpost("LATTE", 0.15, 1.94, -4.49, 0.085)
	for x in [-2.7, 0.15]:
		for j in 39: box(x - 0.57 + j * 0.03, 1.156, -4.24, 0.014, 0.009, 0.29, "aaadaf")
	for x in [-3.72, -1.31, 1.28]:
		pole(x, 1.039, -4.3, 0.378, 0.043, K)
		pole(x, 1.284, -4.38, 0.232, 0.476, "353536")
		detail.grinder(x,g)
		signpost("18.0 g",x,1.387,-4.111,.024,0,"ffda84")
		box(x, 1.38, -4.22, 0.13, 0.109, 0.21, K)
	for x in [-3.12, 3.14]:
		for y in [2.0, 2.58]:
			for i in 10:
				var a = x - .9045 + i * 0.201
				pole(a, y + 0.137, -4.61, 0.143, 0.098, "e9d8b8")
				g.shape("pack"+str(i%6),Vector3(a,y+.14,-4.536),Vector3(.089,.12,1),"ffffff")
	preload("res://laden/einrichtung.gd").line(self)
	g.finish()
	g=preload("res://kern/crafts.gd").new(appliances,true)
	detail=preload("res://produkte/barista.gd").new(appliances)
	var start=get_child_count()
	detail.mount(preload("res://laden/ofen/Etagenofen.scn"),Vector3(2.72,1.005,-4.05))
	for j in 2:
		var h=1.23+j*.409
		display.oven(self,h,j)
		glass(2.62,h-.026,-3.738,1.105,.218,.008)
	display.oven_panel(self)
	signpost("BACKOFEN",2.72,2.067,-4.49,.085)
	g.finish()
	g=cafe
	detail=model
	# Labels, glass and oven trays created by city helpers share the same transform.
	while get_child_count()>start: get_child(start).reparent(appliances,false)

func station_point(p):
	var v=appliances.transform*Vector3(p.x,0,p.y)
	return Vector2(v.x,v.z)

func support(p):
	if allowed(p): return 0.
	for h in [.56,.86,.88,.92]:
		if allowed(p,h): return h
	return INF

func allowed(p,clearance=0.):
	if get("retail")!=null and get("retail").is_inside_tree():
		if !get("retail").clear(p): return false
		if p.x>300: return true
	if wing.bath.has_method("landing"):
		if p.x< -180: return wing.bath.landing(p)
		if p.x>=6 and p.x<9.5 and p.y< -5 and p.y> -8.55: return false
	var local=appliances.transform.affine_inverse()*Vector3(p.x,0,p.y)
	if absf(p.x)<4.49 and absf(p.y+4.43)<.644: return false
	if local.x>1.57 and local.x<4.49 and absf(local.z+4.43)<.644: return false
	if absf(local.x-2.72)<.935 and absf(local.z+3.85)<.395: return false
	if passage.contains(p): return !wing.blocked(p)
	if wing.right.visible:
		if kitchen.blocked(p): return false
		if kitchen.annex.visible and p.y< -5.49 and p.x<0 and p.x> -9:
			return kitchen.inside(p) and !wing.blocked(p)
	if p.x< -90: return wing.bath.room.visible and absf(p.x+100)<2.13 and p.y> -0.65 and p.y<1.53
	if wing.stairs.visible and wing.Plan.Stairs.inside(p): return wing.Plan.Stairs.allowed(p)
	if p.x>90:
		if p.y< -4.42: return wing.gallery.visible and wing.salon.allowed(p)
		if !wing.gallery.visible or !wing.Plan.allowed_up(p): return false
		for rect in extra_bounds:
			if rect.has_point(p) and clearance<portable.get(rect,INF): return false
		return true
	if p.x>5.64 and p.x<11.1 and p.y< -9.95 and p.y> -14.45 and wing.get("office")!=null:
		return wing.store.visible and wing.office.allowed(p)
	if p.y<=-9.61 and p.x>0 and p.x<6: return wing.in_store(p)
	if doors.blocked(p) or wing.blocked(p): return false
	if p.x< -29 and !zones[0]: return false
	if p.x>36 and p.y<21.5 and !zones[1]: return false
	var main = abs(p.x) < 49 and p.y >= 6 and p.y < 21.55
	var market = p.x > 6.45 and p.x < 41.55 and p.y >= 21.5 and p.y < 45.55
	var lane = p.x > 16.33 and p.x < 31.67 and p.y > -29.52 and p.y <= 6
	var cafe = p.y > -4.7 and p.y <= 6 and p.x > -5.7 and p.x < (5.7 if divider.visible else 11.7)
	var depot=p.y< -5.3 and p.y> -9.61 and p.x>.32 and p.x<5.68
	var doorway=absf(p.x-5.)<.48 and absf(p.y+5.)<.54
	var guest_wc=(p.x> -11.49 and p.x< -6.31 and p.y>-.49 and p.y<4.96) or (abs(p.x+6.)<.47 and abs(p.y-2.85)<.5)
	var team_wc=(p.x>6.31 and p.x<9.08 and p.y> -9.43 and p.y< -5.34) or (abs(p.x-6.)<.49 and abs(p.y+5.73)<.32)
	if !(guest_wc or team_wc or main or market or lane or cafe or depot or doorway): return false
	if abs(p.y - 6) < 0.28 and abs(p.x) > 0.78 and (p.x < 16.33 or p.x > 31.67): return false
	if winterbar.lift.visible and absf(p.x-.68)<.57 and absf(p.y+5.65)<.52: return false
	if dry_rack.visible and Build.inside(p-rack_center,Vector2(.615,1.94)): return false
	if Build.inside(p-bar_center+Vector2(1.1,0),Vector2(2.94,.67)): return false
	if Build.inside(p-b_center,Vector2(1.28,.67)): return false
	for pot in pots:
		if pot.visible and clearance<1.36 and p.distance_squared_to(Vector2(pot.position.x,pot.position.z))<.21: return false
	for id in fixed_nodes:
		if clearance>=(.86 if id>=8 else .88): continue
		var node=fixed_nodes[id]
		if !node.visible or !node.has_meta("centre") or !(terrace.visible if id>=8 else wing.right.visible): continue
		if Build.inside(p-node.get_meta("centre"),node.get_meta("span")): return false
	for obj in objects:
		if obj.get_meta("placed",false) and p.distance_squared_to(Vector2(obj.position.x,obj.position.z))<.32: return false
	for rect in extra_bounds:
		if rect.has_point(p) and clearance<portable.get(rect,INF): return false
	for node in furnishings:
		if !node.visible: continue
		var centre=node.get_meta("centre",Vector2(100,100))
		if clearance<.88 and Build.inside(p-centre,node.get_meta("span",Vector2(.8,1.305))): return false
	for r in walls:
		if r.has_point(p) and clearance<jumpable.get(r,INF): return false
	return true

func lounge():
	for z in [-2.8, .4, 4.65]:
		box(-5.84, 2.1, z, 0.1, 1.9, 1.47, K)
		box(-5.78, 2.1, z, 0.028, 1.82, 1.39, C)
		if z < 0:
			board.talent_board(self)
			continue
		var art = MeshInstance3D.new()
		art.mesh = QuadMesh.new()
		art.mesh.size = Vector2(1.19, 1.46)
		art.rotation.y = PI / 2
		art.position = Vector3(-5.76, 2.15, z)
		var ink = ShaderMaterial.new()
		ink.shader = preload("res://print.gdshader")
		ink.set_shader_parameter("offset", z)
		art.material_override = ink
		add_child(art)
		for side in [-1,1]:
			box(-5.742,2.15,z+.62*side,.091,1.56,.058,"945e34")
			box(-5.742,2.15+.757*side,z,.091,.054,1.27,"945e34")
			box(-5.692,2.15,z+.62*side,.014,1.55,.014,"d4ab65")
		for i in 3:
			var d=.18+i*.06
			g.shape("ball",Vector3(-5.741,1.775+i*.076,z-.25+i*.23),Vector3(.096,d,.48),["173932","295548","496b51"][i],Vector3(-.25,0,0))
		box(-5.67, 3.21, z, 0.28, 0.053, 0.85, "987546")
		spot(-5.26, 3.18, z, -43, 90, 1.5)
	for i in 106:
		var z=-4.88+i*.103
		if abs(z-2.85)>.83: box(-5.71,.53,z,.065,1.01,.082,"82573c")
	for spot_pos in [Vector2(-5.24,-.38),Vector2(5.48,-1.62)]:
		planter(spot_pos,1.62)
	for x in [-3.5, 6.5]: glass(x, 1.54, 6, 5 if x < 0 else 11, 2.84, 0.012)
	for x in [-4, -2, 0, 2, 4]:
		for z in [-1, 2.8]:
			pole(x, 2.672, z, 0.44, 0.022, "bf8755")
			g.ball(Vector3(x, 2.666, z), Vector3(0.34, 0.064, 0.34), "ffedc5", true)
		spot(x, 2.64, -1, -89, 0, 1.65)
	for x in [-3.4, 2.6]:
		spot(x, 3.67, -3.93, -48, 0, 1.7)
		pole(x, 3.72, -3.93, 0.16, 0.29, K)
func spot(x, y, z, vertical, angle, energy):
	var l = SpotLight3D.new()
	l.position = Vector3(x, y, z)
	l.rotation_degrees = Vector3(vertical, angle, 0)
	l.spot_range = 4
	l.spot_angle = 38
	l.spot_angle_attenuation = 1.28
	l.light_color = Color("ffd19a")
	l.light_energy = energy
	add_child(l)

func business(s, b, w, food, order_name, total):
	extension_lights.visible=bool(s.level)
	for j in hands.size(): hands[j].rotation.z=-TAU*s.minute/[720.,60.][j]
	var hour=clampf((s.minute-480.)/720.,0.,1.)
	daylight.rotation_degrees=Vector3(-19.-sin(hour*PI)*32.,-44.+hour*96.,0)
	var cover=s.get("weather",0)
	# String lights go dark while the announced power cut lasts.
	var event=s.get("event",{})
	var dark=event.get("id",-1)==0 and event.get("stage",0)==1 and event.get("choice",-1)!=0
	var look = [cover,s.brand, s.theme, s.evening, s.strings, s.open, dark, s.get("wall",0), s.get("floor",0), s.get("logo",0), s.get("paper",0)]
	if look != last_look:
		last_look = look
		var paint=Vector3(-1,-1,-1)
		if ResourceLoader.exists(STYLE): paint=load(STYLE).paint(s)
		for mat in shop_mats:
			mat.set_shader_parameter("venue", s.theme)
			mat.set_shader_parameter("wall_paint",paint)
			mat.set_shader_parameter("floor_style",s.get("floor",0))
			mat.set_shader_parameter("paper_style",s.get("paper",0))
		daylight.light_energy = 0.17 if s.evening else [1.28,.88,.57][cover]
		daylight.light_color = Color("b1c9ff" if s.evening else "ffebc8")
		sky_env.ambient_light_color = Color("b9bfd7" if s.evening else "f5e8da")
		sky_env.ambient_light_energy = 0.24 if s.evening else 0.32
		sky_env.sky.sky_material.sky_top_color = Color("14172d" if s.evening else "3975ae")
		sky_env.sky.sky_material.sky_horizon_color = Color("b77562" if s.evening else "bad8e9")
		if cover>0 and !s.evening:
			sky_env.sky.sky_material.sky_top_color=Color("718aa3" if cover==1 else "495e73")
			sky_env.sky.sky_material.sky_horizon_color=Color("cfdae0" if cover==1 else "90a3b2")
			daylight.light_color=Color("d4e4ff")
		sky_env.fog_density=[.004,.006,.011][cover]
		sky_env.fog_light_color = Color("5d5364" if s.evening else "848484")
		for light in lights: light.visible = s.evening
		entrance.text = "OFFEN" if s.open else "GESCHLOSSEN"
		entrance.pixel_size = (0.138 if s.open else 0.093) / 84.0
		bulbs.visible = s.strings and !dark
		exterior_title.text = s.brand.to_upper()
		show_emblem(s.get("logo",0))
	desk.refresh(s,get_parent().shot)
	display.update(s,food)
	display.update_case(self,s,b,food)
	board.update(s,b,food)
	board.progress(s)
	refresh_tills(s,b,w,food,order_name,total)

# Medallion left of the shop name, motif chosen on the style page.
var emblem
func show_emblem(id):
	if id<=0:
		if emblem: emblem.hide()
		return
	if !emblem:
		emblem=preload("res://laden/blender/Zeichen.scn").instantiate()
		add_child(emblem)
	emblem.show()
	for part in emblem.find_children("*","MeshInstance3D",true,false):
		part.visible=part.name=="Scheibe" or part.name==["Tasse","Bohne","Croissant","Blatt","Stern","Herz"][id-1]
	# Measured with the font, the label bounds lag one frame behind a new name.
	var width=exterior_title.font.get_string_size(exterior_title.text,HORIZONTAL_ALIGNMENT_LEFT,-1,exterior_title.font_size).x*exterior_title.pixel_size
	emblem.position=Vector3(exterior_title.position.x-width*.5-.46,4.32,6.2)

func refresh_tills(s,b,w,food,order_name,total):
	var brand=s.brand.to_upper()
	desk.welcome(brand,s.open)
	var waiting=s.open and s.time>=s.arrive
	# The guest leaves the counter right after paying.
	if till_state[0] and !waiting and s.sold>till_state[1]: paid_until=s.time+3.
	till_state=[waiting,s.sold]
	var state="Geschlossen"
	if s.open: state="Bezahlt  ·  Vielen Dank!" if s.time<paid_until else "Bitte bestellen"
	var items=order_name.split(" + ") if waiting else []
	if waiting: state="Bitte bezahlen" if s.stock[w] else "Wird zubereitet"
	var screen=brand if s.open else "GESCHLOSSEN"
	if waiting: screen="%s\n%d €   /   %s"%[order_name.to_upper().replace(" + ","\n+ "),total,"BEREIT" if s.stock[w] else "BESTELLUNG"]
	till_two.visible=bool(s.get("interior",0)&1)
	var use_two=till_two.visible and preload("res://spielsystem/lounge.gd").second_till(s)
	if till_two.visible:
		var queue=s.get("express",[])
		if use_two:
			desk.other.show_data("KASSE B",screen,"EXPRESS")
			desk.receipt(desk.other,"KASSE B",items,total,state)
		elif queue.is_empty():
			desk.other.show_data("KASSE B","FREI","EXPRESS")
			desk.receipt(desk.other,"KASSE B",[],0,"Express" if s.open else "Geschlossen")
		else:
			var order=queue[0]
			var sum=b.income(s,order[1])
			desk.other.show_data("KASSE B","B%03d · Schlange %d\n%s · %d €"%[order[0],queue.size(),food[order[1]],sum],"EXPRESS")
			desk.receipt(desk.other,"KASSE B",[food[order[1]]],sum,"Bestellung B%03d"%order[0])
	if use_two:
		desk.till.show_data("KASSE A","FREI","BESTELLUNG")
		desk.receipt(desk.till,"KASSE A",[],0,"Bitte zu Kasse B")
	else:
		desk.till.show_data("KASSE A",screen,"BESTELLUNG" if s.open else "GESCHLOSSEN")
		desk.receipt(desk.till,"KASSE A",items,total,state)

# Only adjust the initial display layout in the unsaved showroom, once per setup.
# Keep the real placement data and the mesh in sync before sync_extra runs.
var service_bays=[]
var showroom_layout
func arrange(s,guests):
	for group in washlets:
		group[0].visible=!(s.get("interior",0)&2)
		group[1].visible=!group[0].visible
	winterbar.refresh(s)
	kitchen.refresh(s)
	for bay in service_bays: bay.visible=kitchen.annex.visible
	oven_base.visible=kitchen.annex.visible
	appliances.transform=Transform3D(Basis(Vector3.UP,-PI/2),Vector3(-5.06,0,-10.51)) if kitchen.annex.visible else Transform3D.IDENTITY
	passage.refresh(s)
	if get_parent().get("shot")==true and !is_same(showroom_layout,s.extra):
		showroom_layout=s.extra
		if s.extra.size()>=2 and s.extra[0]==[14,Vector2(-1.84,4.14),0,-1] and s.extra[1]==[14,Vector2(1.94,2.52),0,-1]:
			s.extra[0][1]=Vector2(-1.63,3.83)
			s.extra[1][1]=Vector2(1.63,3.83)
	zones=[s.permits[0],s.permits[1]]
	var key=str(s.level)+str(s.get("fixtures",{}))+str(s.layout)+str(zones)+str(s.furniture)+str(s.free_pos)+str(s.turns)+str(s.table_pos)+str(s.table_rot)
	if key==layout_key: return
	layout_key=key
	sync_fixed(s,guests)
	for i in objects.size():
		var loc=s.furniture[i]
		var n=objects[i]
		n.visible=loc>=0
		n.set_meta("placed",n.visible)
		if loc>=0:
			var pt=Catalog.point(s,i)
			n.position=Vector3(pt.x,0,pt.y)
			n.rotation.y=[PI,PI,PI/2,-PI/2,PI/2,-PI/2,0.][loc]+s.turns[i]*PI/2
	for j in 4:
		var index=[0,2,1,3][j]
		var side=-1 if j<2 else 1
		var point=Vector2(side*(4.+s.layout[index]*.25),1.32 if j%2==0 else 4.37)
		if index in [0,2]: point.x=-3.68-s.layout[index]*.25
		if s.table_pos[index]!=null: point=s.table_pos[index]
		var angle=s.table_rot[index]*PI/2
		furnishings[j].rotation.y=angle
		furnishings[j].position=Vector3(point.x,0,point.y)-Build.origin(index).rotated(Vector3.UP,angle)
		furnishings[j].set_meta("span",Build.span(s.table_rot[index]))
		guests.angles[index]=angle
		furnishings[j].set_meta("centre",point)
		furnishings[j].visible=!s.get("fixtures",{}).has(20006+index)
		guests.TABLES[index]=point if furnishings[j].visible else Vector2.INF
		guests.dishes[index].position=Vector3(point.x,.785,point.y)+Vector3(0,0,-.29).rotated(Vector3.UP,angle)
var till_state=[false,0]
var paid_until=-1.
var dry_rack=Node3D.new()
var rack_center=Vector2(2.77,-7.54)
var washlets=[]
var till_two=Node3D.new()
var fixed_nodes={}
var pots=[]
func planter(point,factor):
	var node=Node3D.new()
	add_child(node)
	var batch=g
	g=preload("res://kern/crafts.gd").new(node,true)
	plant(0,0,0,factor)
	for k in 2:
		g.shape("tube",Vector3.UP*(.33+.025*k)*factor,Vector3(.442,.012,.442)*factor,"cdab6b")
	g.finish()
	g=batch
	node.position=Vector3(point.x,0,point.y)
	node.set_meta("original",Vector2.ZERO)
	node.set_meta("home",point)
	pots.append(node)

var service_bar=Node3D.new()
var express_bar=Node3D.new()
var b_center=Vector2(2.4,-1)
var bar_center=Vector2(-.4,-1)
var board_mount=Node3D.new()

func assemble_counter():
	add_child(service_bar)
	add_child(express_bar)
	var first=get_child_count()
	var batch=g
	var form=detail
	g=preload("res://kern/crafts.gd").new(service_bar,true)
	detail=preload("res://produkte/barista.gd").new(service_bar)
	for half in 2:
		var x=-1.5 if half==0 else 2.4
		var width=5.6 if half==0 else 2.2
		var wood=g if half==0 else preload("res://kern/crafts.gd").new(express_bar,true)
		var top=detail if half==0 else preload("res://produkte/barista.gd").new(express_bar)
		wood.box(Vector3(x,.51,-1),Vector3(width-.08,1,.86),"47312a")
		for i in int(width*10):
			wood.box(Vector3(x-width*.5+.05+i*.1,.5,-.553),Vector3(.074,.94,.06),W)
		top.casing(Vector3(x,1,-1),Vector3(width,.086,1.02),.026,C,.03)
		for h in [.11,.89]: wood.box(Vector3(x,h,-.51),Vector3(width-.04,.016,.018),"cfa36a")
		wood.box(Vector3(x,.064,-.55),Vector3(width-.04,.085,.065),"202a2a")
		wood.box(Vector3(x,.94,-.506),Vector3(width-.04,.023,.02),"ffb65c",Vector3.ZERO,true)
		var count=11 if half==0 else 4
		for i in count:
			var foot=x+width*((i+.5)/count-.5)
			wood.rod(Vector3(foot,.145,-.521),Vector3(foot,.145,-.375),.027,"b49465")
		wood.rod(Vector3(x-width*.5+.12,.145,-.375),Vector3(x+width*.5-.12,.145,-.375),.041,"b49465")
		for side in [-1,1]:
			for i in 9:
				wood.box(Vector3(x+side*(width*.5-.03),.49,-1.4+i*.1),Vector3(.055,.9,.072),"93603c")
		if half: wood.finish()
	Interior.checkout(g,-.63,-1)
	desk.build(self,-.63)
	var start_b=get_child_count()
	desk.build(self,2.74)
	for child in get_children().slice(start_b): child.reparent(express_bar,false)
	for j in 3:
		box(-2.39, 1.06 + j * 0.24, -1, 2.28, 0.032, 0.69, K)
	for x in [-3.5, -1.28]:
		for z in [ - 0.69, -1.31]: pole(x, 1.3, z, 0.034, 0.51, K)
	express_bar.add_child(till_two)
	till_two.position=Vector3(1.65,1.044,-1)
	till_two.rotation.y=PI
	desk.other.mount(till_two,2,Vector3.ZERO)
	till_two.hide()
	preload("res://laden/einrichtung.gd").counter(self)
	glass(-2.39, 1.297, - 0.684, 2.19, 0.46, 0.012)
	for x in [-3.5, -1.28]: glass(x, 1.297, -1, 0.012, 0.46, 0.61)
	for j in 2:
		var y = 1.083 + j * 0.24
		box(-2.39, y + 0.197, - 0.72, 2.16, 0.009, 0.017, "ffdb99", true)
		if j==1:
			display.showcase(self)
			continue

	g.finish()
	g=batch
	detail=form
	for part in get_children().slice(first): part.reparent(service_bar,false)
	add_child(board_mount)
	for panel in board.panels:
		panel.reparent(board_mount,false)
		panel.position=Vector3.ZERO
	var rods=preload("res://kern/crafts.gd").new(board_mount,true)
	for x in [-1.76,1.76]:
		rods.rod(Vector3(x,.79,0),Vector3(x,1.2,0),.026,"bca374")
	rods.finish()
	board_mount.position=Vector3(-.4,2.88,-4.47)

func sync_fixed(s,guests):
	var plan=s.get("fixtures",{})
	for i in pots.size():
		var pot=pots[i]
		pot.visible=!plan.has(30014+i)
		var home=pot.get_meta("home")
		if s.level and home==Vector2(5.48,-1.62):
			home=Vector2(11.43,-4.12) if s.get("showroom_complete",false) else Vector2(11.42,-.33)
		var setting=plan.get(14+i,[home,0])
		pot.position=Vector3(setting[0].x,0,setting[0].y)
		pot.rotation.y=setting[1]*PI/2.
	var shelf=plan.get(13,[Vector2(2.77,-7.54),0])
	dry_rack.visible=shelf[0]!=null
	if dry_rack.visible:
		rack_center=shelf[0]
		dry_rack.rotation.y=PI if shelf[1]==2 else 0.
		dry_rack.position=Vector3(rack_center.x,0,rack_center.y)-dry_rack.basis*Vector3(2.77,0,-7.54)
	var pos=plan.get(11,[Vector2(-.4,-1),0])
	bar_center=pos[0]
	service_bar.position=Vector3(bar_center.x+.4,0,bar_center.y+1)
	b_center=plan.get(19,[bar_center+Vector2(2.8,0)])[0]
	express_bar.position=Vector3(b_center.x-2.4,0,b_center.y+1)
	var menu=plan.get(12,[Vector2(-.4,-4.47),0])
	board_mount.visible=!plan.has(30012)
	board_mount.position=Vector3(menu[0].x,2.88,menu[0].y)
	board_mount.rotation.y=menu[1]*PI/2
	for id in range(4,11):
		var origin=Vector2(8 if id%2==0 else 10.6,1.32 if id<6 else 4.37)
		if id>=8:
			var x=[3,7,10][id-8]
			origin=Vector2(x,7.23)
			var outdoor=terrace.get_node_or_null("Patio"+str(x))
			if !outdoor: continue
			fixed_nodes[id]=outdoor
		var node=fixed_nodes[id]
		# Seat guests parallel to the bar, leaving a continuous service aisle.
		var standard=[origin,0]
		if id in [4,5]: standard=[Vector2(7.27 if id==4 else 10.32,1.71),1]
		var loc=plan.get(id,standard)
		var target=loc[0]
		var angle=loc[1]*PI/2.
		node.set_meta("original",origin)
		node.set_meta("span",Build.span(loc[1]))
		node.set_meta("centre",target)
		node.rotation.y=angle
		node.position=Vector3(target.x,0,target.y)-Vector3(origin.x,0,origin.y).rotated(Vector3.UP,angle)
		guests.angles[id]=angle
		node.visible=!plan.has(30000+id)
		guests.TABLES[id]=target if node.visible else Vector2.INF
		guests.dishes[id].position=Vector3(target.x,.785,target.y)+Vector3(0,0,-.29).rotated(Vector3.UP,angle)
