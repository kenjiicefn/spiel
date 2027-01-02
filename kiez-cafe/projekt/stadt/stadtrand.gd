extends Node3D
# Both ends of the main street and the shop fronts along the depot lane.
# West: elevated railway with a passing train. East: the old town gate.
const FOLDER="res://stadt/rand/%s.scn"
const WEST=-70.6
const EAST=70.4
const TRACK=5.94
# A train every 40 seconds, each lasts about 12 seconds.
const HEADWAY=40.
const SPEED=15.
# Depot lane: wall x and outward direction, block centres, bays of 2.4 m.
const LANE=[[16.,1],[32.,-1]]
const BLOCKS=[-1.,-13.,-25.]
const BAYS=["Hauseingang","Ladenbucht","Werkstatttor","Ladenbucht","Hauseingang","Werkstatttor","Ladenbucht"]
# No two shops of the lane sell the same, see tests/stadt/ladenbuchten.py.
const TRADES=["Ladenbucht1","Ladenbucht2","Ladenbucht","Ladenbucht5","Ladenbucht3","Ladenbucht4"]
var train=Node3D.new()
var sound=AudioStreamPlayer3D.new()
var brick=ShaderMaterial.new()
var plain=ShaderMaterial.new()
# Goods stand under the shop lights after dark.
var wares=ShaderMaterial.new()
var glowing=[]
var evening=null
var night=Node3D.new()

static func build(city):
	var edge=load("res://stadt/stadtrand.gd").new()
	edge.name="Stadtrand"
	city.add_child(edge)
	edge.setup(city)
	return edge

func setup(city):
	brick.shader=preload("res://stadt/mauer.gdshader")
	for paint in [plain,wares]: paint.shader=preload("res://stadt/lack.gdshader")
	place("Hochbahn",Transform3D(Basis(Vector3.UP,PI*.5),Vector3(WEST,0,14)))
	place("Osttor",Transform3D(Basis(Vector3.UP,-PI*.5),Vector3(EAST,0,14)))
	# The gate has a clock on both sides, the bridge one above the sign.
	for face in [[Vector3(EAST,0,14),-PI*.5,Vector3(0,8.48,2.412),2.],[Vector3(EAST,0,14),PI*.5,Vector3(0,8.48,2.412),2.],[Vector3(-67.44,5.94,14),PI*.5,Vector3(0,1.02,.31),1.5]]:
		var dial=Node3D.new()
		add_child(dial)
		dial.transform=Transform3D(Basis(Vector3.UP,face[1]),face[0])
		preload("res://stadt/viertel.gd").clock(city,dial,face[2],face[3])
	add_child(train)
	for j in 3:
		var wagon=load(FOLDER%"Bahnwagen").instantiate()
		train.add_child(wagon)
		wagon.position.x=(j-1)*13.1
		prepare(wagon)
	train.rotation.y=PI*.5
	train.position=Vector3(WEST,TRACK,14)
	train.hide()
	train.add_child(sound)
	sound.stream=preload("res://audio/verkehr2.wav")
	sound.pitch_scale=.55
	sound.max_distance=90.
	sound.unit_size=14.
	var fronts={}
	var shops=0
	for wall in LANE:
		var turn=Basis(Vector3.UP,PI*.5*wall[1])
		for b in BLOCKS.size():
			for k in 5:
				var z=BLOCKS[b]-4.8+k*2.4
				# The painted gable hides the first block on the right.
				if wall[0]>24. and z>-6.6: continue
				# The staircase to the delicatessen is plastered up to its ceiling.
				var stairs=wall[0]<24. and b==2
				# The outside stair of the depot starts at the last block.
				var kind="Fensterhell" if b==2 else BAYS[(b*5+k+(3 if wall[1]<0 else 0))%BAYS.size()]
				var shop=kind=="Ladenbucht"
				if shop:
					kind=TRADES[shops%TRADES.size()]
					shops+=1
				if !stairs: add(fronts,kind,Transform3D(turn,Vector3(wall[0]+(.045 if b==2 else (.17 if shop else .02))*wall[1],.65 if b==2 else 0.,z)))
				for level in [1,2,3]:
					if stairs and level<3: continue
					add(fronts,"Fensterladen" if b==1 else "Fensterhell",Transform3D(turn,Vector3(wall[0]+.045*wall[1],.65+3.*level,z)))
	for x in [0,48]:
		var way=signi(24-x)
		for level in 3:
			for k in 6:
				add(fronts,"Fensterhell",Transform3D(Basis(Vector3.UP,PI*.5*way),Vector3(x+way*6.045,.74+3.*level,35+k*2)))
	for trade in city.displays: fronts["Auslage"+trade]=city.displays[trade]
	for kind in fronts:
		# Split long rows so that each stretch is culled and simplified by itself.
		var stretch={}
		for at in fronts[kind]:
			var key="%d|%d"%[floori(at.origin.x/24.),floori(at.origin.z/20.)]
			if !stretch.has(key): stretch[key]=[]
			stretch[key].append(at)
		for key in stretch: many(kind,stretch[key])
	mural()
	for item in city.branch.models+city.rival.models: prepare(item)
	# Bulbs on the market follow the same evening switch.
	var square=city.get_node_or_null("Marktplatz")
	if square:
		for model in square.get_children():
			if model.scene_file_path!="" and !model.scene_file_path.ends_with("Hoffenster.scn"): prepare(model)
	light_up(city)

func add(fronts,kind,place_at):
	if !fronts.has(kind): fronts[kind]=[]
	fronts[kind].append(place_at)

func place(kind,at):
	var model=load(FOLDER%kind).instantiate()
	add_child(model)
	model.transform=at
	prepare(model)

# Brick surfaces share one shader, lamps and lit panes switch on in the evening.
func prepare(model):
	for item in model.find_children("*","MeshInstance3D",true,false):
		item.mesh=dressed(item.mesh,false)

func dressed(mesh,lit_window,display=false):
	mesh=mesh.duplicate()
	for i in mesh.get_surface_count():
		var paint=mesh.surface_get_material(i)
		var tone=paint.resource_name
		if tone.begins_with("a4543b"): mesh.surface_set_material(i,brick)
		elif tone.begins_with("cbe6ed"):
			# Shop glass: clear, only the reflection shows.
			var clear=paint.duplicate()
			clear.albedo_color.a=.045
			clear.roughness=.06
			mesh.surface_set_material(i,clear)
		elif tone.begins_with("ffd890") or (lit_window and tone.begins_with("4d6470")):
			var glow=paint.duplicate()
			glow.emission=Color("ffc877")
			glow.emission_energy_multiplier=1.4
			mesh.surface_set_material(i,glow)
			glowing.append(glow)
		elif tone=="lack": mesh.surface_set_material(i,wares if display else plain)
	return mesh

func many(kind,places):
	var model=load(FOLDER%kind).instantiate()
	var item=model.find_children("*","MeshInstance3D",true,false)[0]
	var upstairs=kind.begins_with("Fenster")
	var display=kind.begins_with("Auslage")
	for group in 2 if upstairs else 1:
		var chosen=[]
		for i in places.size():
			if !upstairs or (i*7%5<2)==(group==1): chosen.append(places[i])
		if chosen.is_empty(): continue
		var multi=MultiMesh.new()
		multi.transform_format=MultiMesh.TRANSFORM_3D
		multi.mesh=dressed(item.mesh,group==1,display or kind.begins_with("Ladenbucht"))
		multi.instance_count=chosen.size()
		for i in chosen.size(): multi.set_instance_transform(i,chosen[i]*item.transform)
		var node=MultiMeshInstance3D.new()
		node.name=kind+("Hell" if group==1 else "")
		node.multimesh=multi
		# The renderer does not hand transforms back without a window.
		node.set_meta("places",chosen)
		if upstairs or display: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(node)
	model.free()

# Lit flats, light pools below lamps and shop fronts, headlights on the cars.
# Real lights are limited to eight per surface, so these are additive decals.
func light_up(city):
	night.name="Abendlicht"
	add_child(night)
	night.hide()
	var flat=QuadMesh.new()
	flat.size=Vector2(1.48,1.79)
	var warm=StandardMaterial3D.new()
	warm.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	warm.vertex_color_use_as_albedo=true
	flat.material=warm
	var tones=["e8b366","f0c684","d99a55","c9b48e"]
	scatter("Wohnungen",flat,city.panes,func(i): return Color(tones[(i*3+i/5)%4]))
	var round=QuadMesh.new()
	round.size=Vector2(9.4,9.4)
	round.orientation=PlaneMesh.FACE_Y
	round.material=halo()
	var spots=city.lamp_spots.map(func(p): return Transform3D(Basis.IDENTITY,p))
	scatter("Laternenlicht",round,spots,func(_i): return Color("ffc37a")*.62)
	var wash=QuadMesh.new()
	wash.size=Vector2(4.6,4.2)
	wash.material=round.material
	scatter("Wandlicht",wash,city.wall_spots,func(_i): return Color("ffb866")*.42)
	var front=QuadMesh.new()
	front.size=Vector2(12.6,5.2)
	front.orientation=PlaneMesh.FACE_Y
	front.material=round.material
	spots=city.front_spots.map(func(p): return Transform3D(Basis.IDENTITY,p+Vector3.UP*.004))
	# The glazed front of the café shines across the terrace.
	for x in [-1.6,3.6,8.8]: spots.append(Transform3D(Basis.IDENTITY,Vector3(x,.054,8.2)))
	scatter("Ladenlicht",front,spots,func(_i): return Color("ffb765")*.46)
	for car in city.cars:
		var shell=car.find_child("Karosserie",true,false).mesh
		for i in shell.get_surface_count():
			var paint=shell.surface_get_material(i)
			if paint is ShaderMaterial and paint not in tails: tails.append(paint)
			elif paint.resource_name.begins_with("ffd890") and paint not in glowing:
				paint.emission=Color("ffe2a8")
				paint.emission_energy_multiplier=1.5
				glowing.append(paint)
		var beam=MeshInstance3D.new()
		var pool=QuadMesh.new()
		pool.size=Vector2(7.2,3.3)
		pool.orientation=PlaneMesh.FACE_Y
		var tint=round.material.duplicate()
		tint.albedo_color=Color(.4,.37,.3)
		pool.material=tint
		beam.mesh=pool
		beam.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		beam.position=Vector3(5.1,.03,0)
		beam.name="Scheinwerfer"
		car.add_child(beam)
		beams.append(beam)

var beams=[]
var tails=[]
func halo():
	var fade=Gradient.new()
	fade.offsets=PackedFloat32Array([0.,.35,.7,1.])
	fade.colors=PackedColorArray([Color.WHITE,Color(.55,.55,.55),Color(.14,.14,.14),Color.BLACK])
	var texture=GradientTexture2D.new()
	texture.gradient=fade
	texture.fill=GradientTexture2D.FILL_RADIAL
	texture.fill_from=Vector2(.5,.5)
	texture.fill_to=Vector2(1.,.5)
	texture.width=128
	texture.height=128
	var paint=StandardMaterial3D.new()
	paint.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	paint.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	paint.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	paint.vertex_color_use_as_albedo=true
	paint.albedo_texture=texture
	paint.disable_fog=true
	return paint

func scatter(title,mesh,places,tone):
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_colors=true
	multi.mesh=mesh
	multi.instance_count=places.size()
	for i in places.size():
		multi.set_instance_transform(i,places[i])
		multi.set_instance_color(i,tone.call(i))
	var node=MultiMeshInstance3D.new()
	node.name=title
	node.multimesh=multi
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	night.add_child(node)

func mural():
	var wall=MeshInstance3D.new()
	wall.name="Wandbild"
	var plane=QuadMesh.new()
	plane.size=Vector2(11.,11.)
	wall.mesh=plane
	wall.rotation.y=-PI*.5
	wall.position=Vector3(29.985,6.3,.05)
	var paint=ShaderMaterial.new()
	paint.shader=brick.shader
	paint.set_shader_parameter("painted",true)
	paint.set_shader_parameter("motif",load("res://stadt/rand/Wandbild.png"))
	wall.material_override=paint
	add_child(wall)

func _process(_dt):
	var game=get_parent().get_parent()
	var state=game.get("state") if game else null
	if typeof(state)!=TYPE_DICTIONARY: return
	if evening!=state.get("evening",false):
		evening=state.get("evening",false)
		for glow in glowing:
			glow.emission_enabled=evening
		wares.set_shader_parameter("glow",.62 if evening else 0.)
		night.visible=evening
		for node in get_parent().night_only: node.visible=evening
		for beam in beams: beam.visible=evening
		for paint in tails: paint.set_shader_parameter("tail",1.1 if evening else 0.)
	step(state.get("time",0.))
	var volume=game.sound.get("traffic_volume") if game.get("sound") else 0.
	# Heard on the western half of the street, never inside the shops.
	var here=game.get("pos")
	var outside=here!=null and here.y>6.05 and here.y<21.55 and here.x<12.
	if train.visible and outside and volume!=null and volume>0. and game.get("playing"):
		sound.volume_db=-11.+linear_to_db(volume)
		if !sound.playing: sound.play()
	elif sound.playing: sound.stop()

func _exit_tree(): sound.stop()

func step(time):
	var along=fposmod(time,HEADWAY)*SPEED-90.
	train.visible=along<90.
	train.position.z=14.+along*(1. if int(time/HEADWAY)%2 else -1.)
