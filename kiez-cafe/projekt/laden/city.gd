extends "res://stadt/strassenraum.gd"

var passage=preload("res://laden/geheimgang.gd").new()
var kitchen=preload("res://laden/kueche.gd").new()
var winterbar=preload("res://laden/winterbar.gd").new()

const Fit=preload("res://laden/einbau.gd")
const STYLE="res://spielsystem/ambiente.gd"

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
	# Sunlit plaster keeps its colour. The mirrors undo the same curve.
	env.tonemap_white=1.9
	env.tonemap_exposure=1.16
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
	# Room shell from Blender, takes wall paint, floor and venue of the cafe.
	for part in ["Boden","Decke","Waende","Ziegelwand","Front"]: Fit.put(self,part,Vector3.ZERO,0.,true)
	Fit.put(self,"Lagerraum")
	pickup.build(self)
	doors.build(self)
	preload("res://laden/waschraum.gd").build(self,false)
	if !wing.bath.has_method("landing"): preload("res://laden/waschraum.gd").build(self,true)
	for z in [-6,-8.6]:
		lamp(3,2.77,z,1.19,5.)
	for x in [.65,2.77]:
		if x<1:
			block(x,-7.54,.75,3.4)
			winterbar.build(self)
		else:
			add_child(dry_rack)
			var first=get_child_count()
			preload("res://laden/lager.gd").rack(self,x)
			for piece in get_children().slice(first): piece.reparent(dry_rack,false)
	var hooks=[]
	for i in [-4, -2, 0, 2, 4, 8, 10]:
		for z in [-1.0, 2.8]: hooks.append(Vector3(i,2.67,z))
	Fit.rows(self,"Pendel",hooks,true)
	for x in [-3, 1, 5, 9]:
		lamp(x, 2.56, -1.7, 0.77, 5)
		lamp(x, 2.66, 3, 0.73, 4.6)
	for x in [-3.5, 6.5]:
		var w = 5 if x < 0 else 11
		block(x, 6, w, 0.12)
	exterior_title = signpost("K I E Z    /    K A F F E E", 0, 4.33, 6.2, 0.47)
	for x in [-4, 4, 8, 10.6]:
		for z in [1.32, 4.37]:
			if abs(x)==4:
				var group=Node3D.new()
				add_child(group)
				seating(group,x,z)
				furnishings.append(group)
			else:
				var table_group=Node3D.new()
				wing.right.add_child(table_group)
				var number=4+int(x>9)+2*int(z>3)
				fixed_nodes[number]=table_group
				seating(table_group,x,z)

	for x in [-5.47, 5.46, 11.38]: planter(Vector2(x,5.33),1.)
	block(1.71, -9.49, 1.22, 0.72)
	preload("res://laden/lager.gd").dock(self)
	board.build(self)
	build_line()
	display.build(self)
	assemble_counter()
	entrance = signpost("OFFEN", -1.92, 1.91, 6.102, 0.138, 0, "f8c56d")
	lounge()
	city()
	g.finish()
	shop_mats = g.sight+Fit.coats(true)
	add_child(bulbs)
	# The first string hangs behind the order monitors, not across them.
	var rows=[-.86,2.94,5.29]
	for z in rows: Fit.put(bulbs,"Lichterkette19",Vector3(-5.78,3.54+.24*int(z<0.),z))
	bulbs.add_child(extension_lights)
	for z in rows:
		var at=Vector3(5.77,3.54+.24*int(z<0.),z)
		Fit.put(extension_lights,"Kettenhalter",at)
		Fit.put(extension_lights,"Lichterkette10",at)
	divider = Node3D.new()
	add_child(divider)
	Fit.put(divider,"Trennwand")
	add_child(showcase)
	add_child(memories)
	memories.hide()
	add_child(ruin)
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
	Storeys.assign.call_deferred(self)

var showcase=preload("res://laden/schaufenster.gd").new()
var memories=preload("res://laden/andenken.gd").new()
var ruin=preload("res://laden/altbau.gd").new()
const Storeys=preload("res://laden/etagenlicht.gd")
# The place of a new lamp is known once its owner has put it there.
func lamp_added(node):
	if node is Light3D: Storeys.later.call_deferred(node.get_instance_id(),self)

var jumpable={}
var portable={}
var oven_base=Node3D.new()
var appliances=Node3D.new()

# Machines and grinders on the counter: espresso left, latte right. The first
# two grinders feed the left machine.
var brewers=[]
var mills=[]
var scales=[]
var line_key="[[0, 0], [0, 0], [1, 1]]"
# The drum roaster stands in the storage hall, its door towards the aisle.
const ROASTER=Rect2(.35,-13.2,1.75,1.1)
var roaster
# The station of the chosen direction stands on the counter between the tills.
const STATIONS=["","Becherstation","Filterbar","Brotregal"]
const STATION=Vector3(1.35,1.115,-.98)
var station
var station_kind=0
func refit_line(s):
	var kind=int(s.get("concept",0))
	if kind!=station_kind:
		station_kind=kind
		if is_instance_valid(station): station.queue_free()
		# The second till makes room for it.
		till_two.position.x=1.98 if kind else 1.65
		if kind: station=detail.mount(load("res://produkte/bar/%s.scn"%STATIONS[kind]),STATION)
	if s.get("roaster",0) and !is_instance_valid(roaster):
		roaster=detail.mount(load("res://produkte/bar/Roester.scn"),Vector3(ROASTER.position.x+.45,0,ROASTER.get_center().y))
		roaster.rotation.y=PI*.5
	elif !s.get("roaster",0) and is_instance_valid(roaster): roaster.queue_free()
	if !s.has("brewer"): return
	var key=str([s.brewer,s.mill,s.dose])
	if key==line_key: return
	line_key=key
	for unit in 2:
		var x=[-2.7,.15][unit]
		brewers[unit].queue_free()
		brewers[unit]=detail.machine(x,g,s.brewer[unit])
	for k in 3:
		var unit=int(k==2)
		mills[k].queue_free()
		mills[k]=detail.grinder([-3.72,-1.31,1.28][k],g,s.mill[unit])
		scales[k].text=["16.0 g","18.0 g","20.0 g"][s.dose[unit]]

func build_line():
	add_child(appliances)
	appliances.add_child(oven_base)
	Fit.put(oven_base,"Ofenunterbau")
	Fit.put(self,"Arbeitszeile")
	for part in ["Wandregal0","Wandregal1","Klopfbox"]: Fit.put(self,part)
	for x in [-2.7, 0.15]:
		brewers.append(detail.machine(x,g))
		Fit.put(self,"Maschinenblende",Vector3(x,0,0))
		for a in [ - 0.39, 0, 0.39]:
			detail.group(Vector3(x+a,1.384,-4.2))
			detail.cup(Vector3(x+a,1.16,-4.186),a!=0,x>0)
			detail.cup(Vector3(x+a,1.696,-4.31))
	Fit.put(self,"Geraeteschild",Vector3(-2.7,1.94,-4.49))
	signpost("ESPRESSO",-2.7,1.94,-4.486,.078)
	Fit.put(self,"Geraeteschild",Vector3(0.15,1.94,-4.49))
	signpost("LATTE",0.15,1.94,-4.486,.078)
	for x in [-3.72, -1.31, 1.28]:
		Fit.put(self,"Muehlenfuss",Vector3(x,0,0))
		mills.append(detail.grinder(x,g))
		scales.append(signpost("18.0 g",x,1.387,-4.111,.024,0,"ffda84"))
	var model=detail
	detail=preload("res://produkte/barista.gd").new(appliances)
	var start=get_child_count()
	detail.mount(preload("res://laden/ofen/Etagenofen.scn"),Vector3(2.72,1.005,-4.05))
	for j in 2:
		var h=1.23+j*.409
		display.oven(self,h,j)
		glass(2.62,h-.026,-3.738,1.105,.218,.008)
	display.oven_panel(self)
	Fit.put(self,"Geraeteschild",Vector3(2.62,2.1,-3.79))
	signpost("BACKOFEN",2.62,2.1,-3.786,.078)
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
	if p.x>1250: return get_parent().home.clear(p)
	if p.x>500: return get_parent().branches.clear(p)
	if stage.blocks(p): return false
	if is_instance_valid(roaster) and ROASTER.has_point(p): return false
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
	if held!=null: return !held_blocks(p)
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
	for r in walls_near(p):
		if r.has_point(p) and clearance<jumpable.get(r,INF): return false
	return true

# Nothing moves while a single route is searched. Between hold() and release()
# allowed() reads the obstacles below from tiles instead of asking every node.
var held=null
func hold():
	held={}
	# Same sums as below, the search grid touches table edges to the millimetre.
	var add=func(centre,span): tile(held,Rect2(centre-span,span*2.).grow(.01),[centre,span])
	if winterbar.lift.visible: add.call(Vector2(.68,-5.65),Vector2(.57,.52))
	if dry_rack.visible: add.call(rack_center,Vector2(.615,1.94))
	add.call(bar_center-Vector2(1.1,0),Vector2(2.94,.67))
	add.call(b_center,Vector2(1.28,.67))
	for id in fixed_nodes:
		var node=fixed_nodes[id]
		if node.visible and node.has_meta("centre") and (terrace.visible if id>=8 else wing.right.visible): add.call(node.get_meta("centre"),node.get_meta("span"))
	for node in furnishings:
		if node.visible: add.call(node.get_meta("centre",Vector2(100,100)),node.get_meta("span",Vector2(.8,1.305)))
	for rect in extra_bounds: tile(held,rect,rect)
	for pot in pots:
		if pot.visible: held_round(pot,.21)
	for obj in objects:
		if obj.get_meta("placed",false): held_round(obj,.32)

func held_round(node,squared):
	var centre=Vector2(node.position.x,node.position.z)
	tile(held,Rect2(centre,Vector2.ZERO).grow(sqrt(squared)+.01),[centre,squared])

func held_blocks(p):
	for item in held.get(Vector2i(floori(p.x/TILE),floori(p.y/TILE)),[]):
		if item is Rect2:
			if item.has_point(p): return true
		elif item[1] is Vector2:
			if Build.inside(p-item[0],item[1]): return true
		elif p.distance_squared_to(item[0])<item[1]: return true
	for r in walls_near(p):
		if r.has_point(p): return true
	return false

func release(): held=null

func tile(into,r,item):
	for x in range(floori(r.position.x/TILE),floori(r.end.x/TILE)+1):
		for y in range(floori(r.position.y/TILE),floori(r.end.y/TILE)+1):
			var id=Vector2i(x,y)
			if !into.has(id): into[id]=[]
			into[id].append(item)

# Walls sorted into tiles of two metres. A route search asks for thousands of
# spots and would otherwise walk through the whole list every time.
const TILE=2.
var tiles={}
var tiled=0
func walls_near(p):
	# Walls are only ever added, while the town is built.
	while tiled<walls.size():
		tile(tiles,walls[tiled],walls[tiled])
		tiled+=1
	return tiles.get(Vector2i(floori(p.x/TILE),floori(p.y/TILE)),[])

func lounge():
	for z in [-2.8, .4, 4.65]:
		if z < 0:
			board.talent_board(self)
			continue
		Fit.put(self,"Bild0" if z<1 else "Bild1",Vector3(-5.84,2.1,z))
		spot(-5.26, 3.18, z, -43, 90, 1.5)
	for spot_pos in [Vector2(-5.24,-.38),Vector2(5.48,-1.62)]:
		planter(spot_pos,1.62)
	for x in [-3.5, 6.5]: glass(x, 1.54, 6, 5 if x < 0 else 11, 2.84, 0.012)
	for x in [-4, -2, 0, 2, 4]:
		spot(x, 2.64, -1, -89, 0, 1.65)
	for x in [-3.4, 2.6]:
		spot(x, 3.67, -3.93, -48, 0, 1.7)
		Fit.put(self,"Strahler",Vector3(x,3.67,-3.93))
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

# Share of the warm evening light before and after the lamps come on.
# How far the sun climbs until early afternoon, from spring to winter. In summer
# it clears the roofs across the street, in winter it stays just above them.
const CLIMB=[41.,49.,37.,27.]
var sunset=0.
var dusk=0.
var overcast=0.
func business(s, b, w, food, order_name, total):
	extension_lights.visible=bool(s.level)
	for j in hands.size(): hands[j].rotation.z=-TAU*s.minute/[720.,60.][j%2]
	var hour=clampf((s.minute-480.)/720.,0.,1.)
	var cover=s.get("weather",0)
	# The sun sinks from four o'clock on. Fine steps keep the sky cheap to redraw.
	sunset=0. if s.evening else snappedf(smoothstep(960.,1110.,s.minute),.04)*(1. if cover==0 else .4)
	# After half past six the last glow fades. Lamps switched on early mean night.
	dusk=snappedf(1.-smoothstep(1110.,1200.,s.minute),.04) if s.evening and s.minute>=1110. else 0.
	daylight.rotation_degrees=Vector3(lerpf(-19.-sin(hour*PI)*CLIMB[preload("res://spielsystem/management.gd").season(s)],-12.,maxf(sunset,dusk)),-44.+hour*96.,0)
	# String lights go dark while the announced power cut lasts.
	var event=s.get("event",{})
	var dark=event.get("id",-1)==0 and event.get("stage",0)==1 and event.get("choice",-1)!=0
	var look = [cover,s.brand, s.theme, s.evening, sunset, dusk, s.strings, s.open, dark, s.get("wall",0), s.get("floor",0), s.get("logo",0), s.get("paper",0)]
	if look != last_look:
		last_look = look
		var paint=Vector3(-1,-1,-1)
		if ResourceLoader.exists(STYLE): paint=load(STYLE).paint(s)
		for mat in shop_mats:
			mat.set_shader_parameter("venue", s.theme)
			mat.set_shader_parameter("wall_paint",paint)
			mat.set_shader_parameter("floor_style",s.get("floor",0))
			mat.set_shader_parameter("paper_style",s.get("paper",0))
		daylight.light_energy = 0.17 if s.evening else [1.28,.62,.34][cover]
		# Clouds spread the light: weaker sun, softer shadows, more from the sky.
		daylight.shadow_opacity=1. if s.evening else [1.,.72,.45][cover]
		overcast=0. if s.evening else [0.,.07,.1][cover]
		daylight.light_color = Color("b1c9ff" if s.evening else "ffebc8")
		sky_env.sky.sky_material.sky_top_color = Color("14172d" if s.evening else "3975ae")
		sky_env.sky.sky_material.sky_horizon_color = Color("b77562" if s.evening else "bad8e9")
		if cover>0 and !s.evening:
			sky_env.sky.sky_material.sky_top_color=Color("718aa3" if cover==1 else "495e73")
			sky_env.sky.sky_material.sky_horizon_color=Color("cfdae0" if cover==1 else "90a3b2")
			daylight.light_color=Color("d4e4ff")
		# Every light runs through the same warm tones, first by day, then after dark.
		var glow=maxf(sunset,dusk)
		if glow>0.:
			var sky=sky_env.sky.sky_material
			daylight.light_energy=lerpf(daylight.light_energy,.52 if sunset>0. else .34,glow)
			daylight.light_color=daylight.light_color.lerp(Color("ff9d5e"),glow)
			sky.sky_top_color=sky.sky_top_color.lerp(Color("3f4a7c" if sunset>0. else "2e3260"),glow)
			sky.sky_horizon_color=sky.sky_horizon_color.lerp(Color("f2a071" if sunset>0. else "de8564"),glow)
		sky_env.fog_density=[.004,.006,.011][cover]
		sky_env.fog_light_color = Color("5d5364" if s.evening else "848484")
		for light in lights: light.visible = s.evening
		entrance.text = "OFFEN" if s.open else "GESCHLOSSEN"
		entrance.pixel_size = (0.138 if s.open else 0.093) / 84.0
		bulbs.visible = s.strings and !dark
		exterior_title.text = s.brand.to_upper()
		show_emblem(s.get("logo",0))
	skylight(s.evening,sunset)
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
	showcase.refresh(s)
	memories.refresh(s)
	ruin.refresh(s)
	for bay in service_bays: bay.visible=kitchen.annex.visible and !memories.visible
	oven_base.visible=kitchen.annex.visible
	appliances.transform=kitchen.frame(0,kitchen.places[0]) if kitchen.annex.visible else Transform3D.IDENTITY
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
var open_sky=-1.
var fixed_nodes={}
var pots=[]
# Table group from Blender, two cloth colours for the left and right half.
# Small vases, only there while the flowers from next door last.
func seating(parent,x,z):
	var vase=MeshInstance3D.new()
	vase.mesh=preload("res://stadt/filialen/Tischstrauss.res")
	vase.material_override=preload("res://kern/farbe.gd").coat(true)
	vase.position=Vector3(x+.1,.785,z+.24)
	vase.visible=false
	parent.add_child(vase)
	vase.add_to_group("posies")
	Fit.put(parent,"Tisch0" if x<0 else "Tisch1",Vector3(x,0,z))
	preload("res://kern/crafts.gd").new(parent).shade(x,z,2.7,3.8)

func glass(x,y,z,w,h,d): Fit.pane(self,Vector3(x,y,z),Vector3(w,h,d))

func planter(point,factor):
	var node=Node3D.new()
	add_child(node)
	Fit.put(node,"Pflanze").scale=Vector3.ONE*factor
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
	Fit.put(service_bar,"Theke0")
	Fit.put(express_bar,"Theke1")
	for part in ["Vitrine","Thekenset"]: Fit.put(service_bar,part)
	Fit.put(service_bar,"Kassenset",Vector3(-.63,1.043,-1))
	desk.build(self,-.63)
	var start_b=get_child_count()
	desk.build(self,2.74)
	for child in get_children().slice(start_b): child.reparent(express_bar,false)
	express_bar.add_child(till_two)
	till_two.position=Vector3(1.65,1.044,-1)
	till_two.rotation.y=PI
	desk.other.mount(till_two,2,Vector3.ZERO)
	till_two.hide()
	glass(-2.39, 1.297, - 0.684, 2.19, 0.46, 0.012)
	for x in [-3.5, -1.28]: glass(x, 1.297, -1, 0.012, 0.46, 0.61)
	glass(-2.39,1.569,-1,2.24,.012,.648)
	display.showcase(self)
	for part in get_children().slice(first): part.reparent(service_bar,false)
	add_child(board_mount)
	for panel in board.panels:
		panel.reparent(board_mount,false)
		panel.position=Vector3.ZERO
	Fit.put(board_mount,"Tafelstangen")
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

# Streets lie below the open sky: the main road, the lane to the depot and the
# market square with the narrow lanes beside its shops.
static func under_sky(p):
	if p.x>500: return false
	if p.z>=20.8 and p.z<36.3: return p.x>16.4 and p.x<31.6 or p.z>34.3 and p.x>7. and p.x<41.
	if p.z>=36.3 and p.z<46.: return p.x>7. and p.x<9.1 or p.x>38.9 and p.x<41.
	return p.z>8.7 and p.z<20.8 or p.x>18.6 and p.x<29.4 and p.z>-19. and p.z<=8.7

# Shade outdoors is brighter and cooler than a room. The eye adapts on the way
# through the door, the rooms keep their light.
func skylight(evening,warm=0.):
	var camera=get_viewport().get_camera_3d() if is_inside_tree() else null
	var goal=1. if camera and under_sky(camera.global_position) else 0.
	open_sky=goal if open_sky<0. else move_toward(open_sky,goal,get_process_delta_time()*1.6)
	sky_env.ambient_light_color=Color("b9bfd7" if evening else "f5e8da").lerp(Color("aab8e0" if evening else "dfe8f4"),open_sky)
	sky_env.ambient_light_color=sky_env.ambient_light_color.lerp(Color("e3c3c0"),warm*.6*open_sky)
	sky_env.ambient_light_energy=lerpf(.24 if evening else .32,.31 if evening else lerpf(.66,.42,warm)+overcast,open_sky)
