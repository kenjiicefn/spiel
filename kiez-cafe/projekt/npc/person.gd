extends Node3D
var phase = 0.0
var fabric = ShaderMaterial.new()
var motion = 0.0
var seated = 0.0
var lowered=0.
var lean=0.
# Idle hands lie on the table, or on the lap in armchairs without one.
var on_lap=false
var eyebrows=[]
var face_parts={}
var gaze=0.
# Blender/Kiezkaffee, 33e96d0. Shared geometry, per-person shader state.
const CAST=["Benno","Frida","Cem","Yara","Hannes","Malin","Ravi","Ida","Theo","Esra","Anton","Vera","Mika","Noa","Sam","Jule","Fahrer","Spielerin","Spieler"]
# Shader style, trousers, shoes. Seven sets against twelve figures avoid twins.
const OUTFITS=[[0,"293a4b","2b211c"],[1,"33383d","d9d4c8"],[2,"6d5b45","4a2d1d"],[4,"4a5140","d9d4c8"],[3,"2b3038","20201f"],[4,"7d6f58","5a3420"],[2,"31455c","26211f"]]
# Quilted vests over the jumper, set 4.
const VESTS=["24413c","7d3a2c","2a3a55","6a5a35","4b2f45"]
# People in the street share the faces of the guests, so they dress and dye
# differently. Per figure: jumper and hair, empty keeps the own hair.
const STREET=[["7b8f6d","5b3a24"],["4d6a78","2c1c16"],["b9785a",""],["8f4a3a",""],["6b7a4a",""],["2f4a63","3a2418"],["b98a3e",""],["5d4468","9c4a26"],["3f7a7d","16100f"],["a9573f",""],["37404a","a88255"],["cbb998","2b1a16"]]
static var library={}
static var paints={}

# Hair, brows and clothes use a fixed Blender palette. Player customization
# duplicates its own overrides before recolouring them.
static func paint_for(tone,strands=false):
	var key=[tone,strands]
	if !paints.has(key):
		var paint=StandardMaterial3D.new()
		paint.albedo_color=tone
		paint.roughness=.77
		paint.cull_mode=BaseMaterial3D.CULL_DISABLED
		if strands:
			# Grey strands darken the tone, so it starts a little lighter.
			paint.albedo_color=Color(tone).lightened(.06)
			paint.albedo_texture=preload("res://npc/straehnen.res")
			paint.roughness=.7
			paint.metallic_specular=.22
			paint.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		paints[key]=paint
	return paints[key]

static func vest_for(jumper,i):
	# The next colour that stands out from the jumper.
	for k in VESTS.size():
		var tone=Color(VESTS[(i+k)%VESTS.size()])
		var wool=Color(jumper)
		if absf(wrapf(tone.h-wool.h,-.5,.5))>.14 or wool.s<.25: return tone
	return Color(VESTS[0])

# Warm lamps push deep skin tones towards orange, so these start calmer.
static func natural(tone):
	var deep=1.-smoothstep(.6,.88,tone.v)
	return Color.from_hsv(tone.h,tone.s*(1.-.2*deep),tone.v*(1.-.03*deep))

var shadow

func build(i,role=-1):
	var id=role if role>=0 else i%12
	if !library.has(id): library[id]=load("res://npc/atelier/%d.scn"%id)
	var model=library[id].instantiate()
	set_meta("atelier",CAST[id])
	var palette=model.get_meta("palette")
	if role<0 and i>=24:
		palette=palette.duplicate()
		palette[1]=Color(STREET[id][0])
		if STREET[id][1]!="": palette[4]=Color(STREET[id][1])
	fabric.shader=preload("res://tailor.gdshader")
	fabric.set_shader_parameter("shoulder_height",1.22 if id%2 else 1.33)
	for key in ["skin","coat","jeans","hair"]:
		fabric.set_shader_parameter(key,palette[{"skin":0,"coat":1,"jeans":2,"hair":4}[key]])
	fabric.set_shader_parameter("skin",natural(Color(palette[0])))
	var outfit=OUTFITS[i%OUTFITS.size()]
	# Named staff and players keep their own trousers.
	if role<0 and i>=0:
		fabric.set_shader_parameter("jeans",Color(outfit[1]))
		fabric.set_shader_parameter("style",outfit[0])
		if outfit[0]==4: fabric.set_shader_parameter("vest",vest_for(palette[1],i))
	fabric.set_shader_parameter("shoe",Color(outfit[2]))
	# Body remains child zero for held meals. Brows rotate around their own centres.
	model.move_child(model.get_node("Body"),0)
	for part in model.get_children():
		part.owner=null
		model.remove_child(part)
		add_child(part)
		if part.name in ["Body","Cloth"]: part.material_override=fabric
		elif fabric.shader.code.contains("uniform float look_yaw"):
			face_parts[part]=part.position
		if part.name in ["Hair","Brow0","Brow1"]:
			part.material_override=paint_for(palette[4],part.name=="Hair")
			if part.name in ["Brow0","Brow1"]:
				part.visibility_range_end=9.
				part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	model.free()
	eyebrows=[get_node("Brow0"),get_node("Brow1")]
	phase=i*1.72
	calm=.34+.1*(i%5)
	feeling=calm
	fabric.set_shader_parameter("mood",feeling)
	scale=Vector3(1.+.046*(i%4),1.+.017*(i%5),1.)
	preload("res://kern/crafts.gd").new(self).shade(0,0,.98,.69)
	shadow=get_child(-1)
	if id>=12 and id<=16: load("res://npc/schuerze.gd").fit(self)
	private=role<0
	jumper=fabric.get_shader_parameter("coat")

# The face follows what happens to the guest, slowly enough to be read.
var calm=.5
var feeling=.3
var speaking=0.
func express(goal,talking,dt=INF):
	var next=move_toward(feeling,goal,dt*1.6)
	if feeling!=next:
		feeling=next
		fabric.set_shader_parameter("mood",feeling)
	next=move_toward(speaking,talking,dt*5.)
	if speaking!=next:
		speaking=next
		fabric.set_shader_parameter("talk",speaking)

# Track actual displacement instead of advancing the feet from a walking flag.
var previous_ground=Vector2.INF
var heading=0.
var cadence=0.
var last_height=INF
var ground_height=0.
var shadow_height=INF
var sink=0.
var settle=0.
# Only the two bone shader lifts the feet while the pelvis sinks.
var jointed=null
var previous_stride=Vector2.INF
# The cloth of the uniform, see schuerze.gd.
var apron
var previous_reaction=-1.

# Never accumulate animation offsets if a route only updates X and Z.
func height_pose(bounce):
	if position.y!=last_height: ground_height=position.y
	position.y=ground_height-lowered*(.855*scale.y-.562)+bounce
	if shadow and shadow_height==INF: shadow_height=shadow.position.y
	if shadow: shadow.position.y=shadow_height+maxf(0.,-bounce)/scale.y
	last_height=position.y

# Something worth a look, in the world. Set anew every frame by whoever knows.
var notice=null
# Head: x turn, y nod, z tilt. The eyes are quicker and get there first.
var head=Vector3.ZERO
var eyes=Vector2.ZERO
var lift=0.
# Standing people shift their weight from one leg to the other.
var poise=0.
var clock=0.
const NEAR=11.
const NECK=.2

func attend(lead,dt):
	clock+=dt
	var goal=Vector3(lead,0.,0.)
	var look=Vector2.ZERO
	var stance=0.
	var raise=0.
	var viewer=get_viewport().get_camera_3d() if is_inside_tree() else null
	if dt<=0. or viewer==null or global_position.distance_squared_to(viewer.global_position)>NEAR*NEAR:
		notice=null
	else:
		var hand=fabric.get_shader_parameter("reach")
		var busy=hand is Vector4 and hand.w>.01
		var own=phase_seed()
		var still=1.-smoothstep(.02,.2,motion)
		var spot=notice
		# A short look at whoever comes close, then back to their own business.
		if spot==null and fposmod(clock+own*9.,8.4)<2.6: spot=viewer.global_position
		var seen=false
		if spot!=null and !busy:
			var to=global_transform.affine_inverse()*spot-Vector3(0.,eye_height(),0.)
			var flat=Vector2(to.x,to.z).length()
			var side=atan2(to.x,to.z)
			if flat>.35 and flat<(4.5 if notice!=null else 2.9) and absf(side)<1.25:
				seen=true
				goal.x=clampf(side*.82,-.78,.78)
				goal.y=clampf(-atan2(to.y,flat)*.8,-.3,.34)
				look=Vector2(clampf((side-head.x)*.0062,-.0034,.0034),clampf(atan2(to.y,flat)*.004,-.0016,.0016))
				raise=.0016
		if !seen and !busy and still>.5 and absf(lead)<.02:
			# Let the eyes wander, seldom the same way twice.
			var beat=floorf(clock/3.7+own*5.)
			var pick=fposmod(sin(beat*12.9898+own*78.2)*43758.5,1.)
			if pick>.42: goal=Vector3((pick-.71)*1.5,.09*sin(beat*2.3),.05*sin(beat*1.7))
		if speaking>.02 and !busy:
			goal.y+=.055*speaking*sin(clock*3.1+own*6.)*sin(clock*1.3)
			goal.z+=.045*speaking*sin(clock*1.7+own*4.)
			raise+=.0032*speaking*maxf(0.,sin(clock*2.3+own*5.))
		if !busy and seated<.01: stance=clampf(1.7*sin(clock*.52+own*20.),-1.,1.)*.0115*still
		notice=null
	raise+=.0035*maxf(0.,feeling-.55)-.0045*maxf(0.,-feeling)
	var ease=1.-exp(-(22. if absf(lead)>.02 else 5.5)*dt) if dt>0. else 1.
	var next=head.lerp(goal,ease)
	if next.length_squared()<.00000001: next=Vector3.ZERO
	poise=lerpf(poise,stance,1.-exp(-2.2*dt)) if dt>0. else 0.
	if eyes.distance_squared_to(look)>.00000001:
		eyes=eyes.lerp(look,1.-exp(-16.*dt)) if dt>0. else look
		fabric.set_shader_parameter("eyes",eyes)
	var up=lerpf(lift,raise,1.-exp(-9.*dt)) if dt>0. else raise
	if head.distance_squared_to(next)<.00000001 and absf(up-lift)<.00005: return
	head=next
	lift=up
	gaze=head.x
	fabric.set_shader_parameter("look_yaw",gaze)
	fabric.set_shader_parameter("nod",Vector2(head.y,head.z))
	var turn=Basis(Vector3.UP,head.x)*Basis(Vector3.RIGHT,head.y)*Basis(Vector3.BACK,head.z)
	var pivot=Vector3(0.,eye_height()-NECK,0.)
	for part in face_parts:
		if !is_instance_valid(part): continue
		var place=face_parts[part]
		var own_turn=Basis.IDENTITY
		if part in eyebrows:
			place.y+=lift
			own_turn=Basis(Vector3.BACK,signf(place.x)*maxf(previous_reaction,0.)*.39)
		part.transform=Transform3D(turn*own_turn,pivot+turn*(place-pivot))

func eye_height(): return 1.498 if small() else 1.64
func phase_seed(): return fposmod(get_index()*.618+scale.x*7.,1.)

var walk_step=0.
func walk(dt, speed):
	if wearing!=Wardrobe.now: change()
	walk_step=dt
	var ground=Vector2(position.x,position.z)
	var distance=ground.distance_to(previous_ground)
	var reset=!previous_ground.is_finite() or distance>maxf(.95,dt*9.)
	previous_ground=ground
	var target=rotation.y
	if reset:
		heading=target
		cadence=0.
		motion=0.
	else:
		var delta=angle_difference(heading,target)
		var turn=clampf(delta*(1.-exp(-14.*dt)),-6.8*dt,6.8*dt)
		heading=wrapf(heading+turn,-PI,PI)
	rotation.y=heading
	if !face_parts.is_empty(): attend(clampf(angle_difference(heading,target)*.65,-.48,.48),0. if reset else dt)
	var travel=0. if reset or dt<=0 or speed<=0 else distance
	var rate=travel/maxf(.0001,dt)
	cadence=lerpf(cadence,rate,1.-exp(-15.*dt))
	var strength=clampf(.36+.38*cadence,.45,1.14) if rate>.018 else 0.
	motion=move_toward(motion,strength,dt*(5.5 if strength>0. else 3.6))*(1.-seated)
	# One cycle is two steps. The planted foot moves opposite to travel.
	var length=1.28*scale.z*clampf(.36+.38*rate,.45,1.14)
	phase=fposmod(phase+TAU*minf(travel/length,dt*1.72),TAU)
	var stride=Vector2(sin(phase),cos(phase))*motion if motion>0. else Vector2.ZERO
	if previous_stride!=stride:
		fabric.set_shader_parameter("stride",stride)
		if apron: apron.set_shader_parameter("stride",stride)
		previous_stride=stride
	# Lower the pelvis just enough for the leading leg to reach the floor.
	var leg=.75 if small() else .775
	if jointed==null: jointed=fabric.shader!=null and fabric.shader.code.contains("uniform float sink")
	var reach=0. if !jointed else maxf(0.,.32*stride.length()-.025)
	var next_sink=maxf(0.,leg-sqrt(leg*leg-reach*reach)-.005*stride.length())*sin(phase)*sin(phase)
	if sink!=next_sink:
		sink=next_sink
		fabric.set_shader_parameter("sink",sink)
	var halt=motion*(1.-motion) if rate<=.018 else 0.
	if settle!=halt:
		settle=halt
		fabric.set_shader_parameter("settle",settle)
	height_pose(.004-sink*scale.y)
	rotation.z=.013*stride.y+poise
	rotation.x=-.018*motion

var bending=null
func idle_palm():
	if !bending:
		var palm=resting_palm()
		return palm+Vector3(0,.53,.86)*maxf(0.,1.26-palm.y)
	var h=.05 if small() else 0.
	return Vector3(.125,.965-h,.27) if on_lap else Vector3(.17,1.085,.375)

func sit(amount):
	if wearing!=Wardrobe.now: change()
	# Ease hips, arms and knees together at both ends of a seating transition.
	amount=smoothstep(0.,1.,amount)
	if seated != amount:
		seated = amount
		fabric.set_shader_parameter("seated", seated)
		if bending==null: bending=fabric.shader!=null and fabric.shader.code.contains("uniform float lowered")
		if bending:
			# Weight moves forward over the feet before the pelvis goes down.
			lowered=smoothstep(.22,1.,seated)
			lean=.34*sin(PI*seated)
			fabric.set_shader_parameter("lowered",lowered)
			fabric.set_shader_parameter("lean",lean)
			fabric.set_shader_parameter("rest_hand",idle_palm())
			rotation.x=lean
		else: lowered=seated
		shadow.visible = seated < 0.1
	height_pose(0.)

const Lounge=preload("res://spielsystem/lounge.gd")
const Timing=preload("res://kern/terminalzeit.gd")
var bite
var bite_type=-1
const BITES=[
	preload("res://npc/blender/brot.scn"),
	preload("res://npc/blender/croissant.scn"),
	preload("res://npc/blender/panino.scn"),
	preload("res://npc/blender/kakao.scn"),
	preload("res://npc/blender/torte.scn"),
	preload("res://npc/blender/waffel.scn"),
	preload("res://npc/blender/milcheis.scn"),
	preload("res://npc/blender/mokkaeis.scn")
]
const BITE_FOR={2:1,3:2,4:3,5:3,6:4,7:3,9:2,10:5,11:5,12:6,13:7,18:2,19:2}
# Guests open an umbrella under open sky and fold it away at the door.
const SHADES=["31594e","a5442f","2f4a63","d0a24c","6d3f55"]
# Guests and passers-by wear knitwear in winter, dyed per person.
const KNITS=["a5442f","2f4a63","d0a24c","31594e","6d3f55","d8cfbd","3a3d42"]
const Model=preload("res://npc/modell.gd")
static var yarns={}
var knitwear=[]
var bundled=false
func bundle(cold):
	if bundled==cold: return
	bundled=cold
	for piece in knitwear:
		face_parts.erase(piece)
		piece.queue_free()
	knitwear.clear()
	var id=CAST.find(get_meta("atelier"))
	if !cold or id<0 or id>11: return
	var look=posmod(get_index()*5+id,7)
	var size=1 if small() else 0
	# Whoever has a cap already keeps it.
	var covered=get_node("Cloth").get_aabb().end.y>(1.5 if size else 1.6)
	if look!=3: knitwear.append(Model.put(self,"Schal%d"%size,Vector3.ZERO,yarn(look)))
	if !covered and look%3!=1:
		var hat=Model.put(self,"Strickmuetze%d"%size,Vector3.ZERO,yarn(look+(2 if look%2 else 0)))
		knitwear.append(hat)
		face_parts[hat]=hat.position
	for piece in knitwear: piece.visibility_range_end=32.

# What people carry through the day: a backpack, a shoulder bag or headphones.
# Seated guests put their bags down. Staff and players have none.
var luggage=[]
var packed=-1
func pack(look):
	look=posmod(look,9)
	if packed==look: return
	packed=look
	for piece in luggage:
		face_parts.erase(piece)
		remove_child(piece)
		piece.queue_free()
	luggage.clear()
	var id=CAST.find(get_meta("atelier"))
	if id<0 or id>11: return
	var size=1 if small() else 0
	var kinds=[["Rucksack"],[],["Tasche"],[],["Kopfhoerer"],["Rucksack"],["Tasche"],["Kopfhoerer","Rucksack"],[]][look]
	# Straps would vanish under the thick quilting.
	var vest=fabric.get_shader_parameter("style")==4
	for kind in kinds:
		var head_piece=kind=="Kopfhoerer"
		if vest and !head_piece: continue
		# Headphones do not fit over a cap.
		if head_piece and get_node("Cloth").get_aabb().end.y>(1.5 if size else 1.6): continue
		var piece=Model.put(self,"%s%d"%[kind,size],Vector3.ZERO,yarn(look+id))
		piece.visibility_range_end=32.
		luggage.append(piece)
		if head_piece: face_parts[piece]=piece.position

# The chest turns against the hips while walking, see tailor.gdshader.
func carry_luggage():
	for piece in luggage:
		if face_parts.has(piece):
			piece.visible=!bundled
			continue
		piece.visible=seated<.02
		piece.rotation.y=.085*previous_stride.x if previous_stride.is_finite() else 0.

static func yarn(k):
	var tone=Color(KNITS[posmod(k,KNITS.size())])
	if !yarns.has(tone):
		var wool=StandardMaterial3D.new()
		wool.vertex_color_use_as_albedo=true
		wool.vertex_color_is_srgb=true
		wool.albedo_color=tone
		wool.roughness=.95
		wool.metallic_specular=.15
		yarns[tone]=wool
	return yarns[tone]

# Coat, skirt or dress, see garderobe.gd.
const Wardrobe=preload("res://npc/garderobe.gd")
var garment
var wearing=-1
var own_style=null
# Staff, players and everybody with an apron keep what they have on.
var private=false
var jumper=null
func change():
	# A jumper somebody chose by hand is a uniform or a player's own colour.
	if !private or apron or (own_style==null and fabric.get_shader_parameter("coat")!=jumper):
		wearing=Wardrobe.now
		return
	Wardrobe.dress(self,get_index()*5+CAST.find(get_meta("atelier")),Wardrobe.now)
	bundle(Wardrobe.now==Wardrobe.WINTER)

var umbrella
var raised=0.
func shelter(s,open_air,dt):
	Wardrobe.now=Wardrobe.season(s)
	var winter=Wardrobe.now==Wardrobe.WINTER
	if wearing!=Wardrobe.now: change()
	pack(get_index()*7+CAST.find(get_meta("atelier")))
	carry_luggage()
	var raining=s.get("weather",0)==2 and !winter
	raised=move_toward(raised,1. if raining and open_air else 0.,dt*2.4)
	if raised<=0.:
		if umbrella: umbrella.hide()
		return false
	if umbrella==null:
		umbrella=preload("res://npc/blender/Schirm.scn").instantiate()
		get_child(0).add_child(umbrella)
		for part in umbrella.find_children("*","MeshInstance3D",true,false):
			for k in part.mesh.get_surface_count():
				var mat=part.mesh.surface_get_material(k)
				if mat.metallic>.5 or absf(mat.albedo_color.s)>.02 or mat.albedo_color.v<.4: continue
				var cloth=mat.duplicate()
				cloth.albedo_color=Color(SHADES[posmod(get_index(),SHADES.size())])
				cloth.roughness=.5
				cloth.cull_mode=BaseMaterial3D.CULL_BACK
				part.set_surface_override_material(k,cloth)
	umbrella.show()
	var grip=Vector3(.2,1.2 if !small() else 1.09,.27)
	umbrella.position=grip
	umbrella.rotation=Vector3(-.09,0,.1)
	var open=smoothstep(.25,1.,raised)
	umbrella.scale=Vector3(lerpf(.12,1.,open),1.,lerpf(.12,1.,open))
	fabric.set_shader_parameter("grip_tool",true)
	pose_hand(Vector4(grip.x,grip.y-.02,grip.z-.045,smoothstep(0.,.4,raised)))
	return true

func outdoors():
	return position.y<1. and (position.z>6.35 or position.x>12.3)

var takeaway
# Drinks and ice cream leave in a paper cup, everything else in a bag.
const TOGO=[preload("res://npc/blender/MitnehmBecher.scn"),preload("res://npc/blender/MitnehmTuete.scn")]
const CUPS=[0,1,12,13,16,17]
var togo
var togo_kind=-1
func carry_home(item,elapsed):
	var kind=0 if item in CUPS else 1
	if togo_kind!=kind:
		if togo: togo.queue_free()
		togo=TOGO[kind].instantiate()
		togo_kind=kind
		get_child(0).add_child(togo)
	var taken=smoothstep(.12,.6,elapsed)
	togo.visible=elapsed>=.16
	var sway=sin(phase)*motion
	var rest=resting_palm()
	var palm=Vector3(.19,1.02+.01*sway,.33) if kind==0 else Vector3(rest.x+.02,rest.y+.03,rest.z+.03+.05*sway)
	palm=Vector3(.17,1.12,.43).lerp(palm,taken)
	togo.position=palm+(Vector3(-.012,-.055,.052) if kind==0 else Vector3(0,.004,.03))
	togo.rotation=Vector3(-.12*sway,0,0) if kind==1 else Vector3.ZERO
	fabric.set_shader_parameter("grip_tool",true)
	pose_hand(Vector4(palm.x,palm.y,palm.z,smoothstep(0.,.24,elapsed)))
# Bus floor, step and car seat. The low cabin of a car needs a smaller figure.
var full=null
func riding(place):
	if full==null: full=scale
	var size=full*place[1]
	if scale!=size: scale=size
	position.y+=place[0]

func interact(s,i,guests):
	want=calm
	says=0.
	act(s,i,guests)
	express(want,says,walk_step)

# Table partners take turns, nobody talks over the other or with a full mouth.
static func chat(s,j,first):
	var turn=fposmod(s.time*.19+j*.37,1.)
	return 1. if (turn<.44 if first else turn>.5 and turn<.94) else 0.

# Eyes of whoever sits on the other side of a table.
func across(table):
	notice=Vector3(2.*table.x-global_position.x,global_position.y+eye_height()-.04,2.*table.y-global_position.z)

var want=.3
var says=0.
func act(s,i,guests):
	if guests.has_method("ride_place"): riding(guests.ride_place(i))
	fabric.set_shader_parameter("grip_tool",false)
	fabric.set_shader_parameter("pointing",0.)
	if bite: bite.hide()
	if takeaway: takeaway.hide()
	if togo: togo.hide()
	pose_hand(Vector4.ZERO)
	var home=guests.homeward(s,i)
	var carrying=home or (!s.visits[i].is_empty() and s.visits[i][1]>=0 and s.time-s.visits[i][0]>=0. and s.time-s.visits[i][0]<9.)
	if shelter(s,outdoors() and seated<.01 and !carrying,walk_step): return
	var incident=s.get("table_incident",[])
	var guest=s.visits[i]
	var reaction=0.
	if incident.size()==2 and !guest.is_empty() and guest[1]==incident[0] and s.get("disturbed",{}).get(incident[0],-1.)==guest[0]:
		var remaining=incident[1]-s.time
		reaction=smoothstep(0.,.35,remaining)*smoothstep(0.,.23,3.5-remaining)
	if previous_reaction!=reaction:
		for brow in eyebrows:
			brow.rotation.z=signf(brow.position.x)*reaction*.39
		previous_reaction=reaction
	if reaction>0:
		want=-.75
		says=.8*reaction
		# Pause the meal, lean back and raise a palm towards the table.
		var beat=sin((incident[1]-s.time)*6.)
		fabric.set_shader_parameter("impatience",reaction)
		rotation.x=-reaction*(.092+.021*beat)
		pose_hand(Vector4(.15,1.31+.045*beat,.34,reaction))
		return
	var slot=posmod(i-(s.sold+s.get("lost",0)),12)
	var age=s.time-s.arrive-slot
	var restless=s.open and slot==0 and age>3 and s.waiting>24.
	fabric.set_shader_parameter("impatience",clampf((s.waiting-24.)/24.,0.,1.) if restless else 0.)
	if restless:
		want=-.55
		var check_watch=smoothstep(.35,.8,sin(age*1.64))
		pose_hand(Vector4(.04,1.15,.29,check_watch))
	if s.open and slot<4 and age>=0. and age<Timing.PAYMENT:
		var id=Lounge.item(s,slot)
		var station=Lounge.active(s,slot)
		if id>=0 and !station.is_empty():
			point_at_kiosk(station,id,age)
			return
		if slot==0 and age>.35 and age<2.6:
			want=maxf(calm,.62)
			says=1.
			if is_inside_tree() and get_viewport().get_camera_3d(): notice=get_viewport().get_camera_3d().global_position
	var visit=s.visits[i]
	if visit.is_empty(): return
	var elapsed=s.time-visit[0]
	# The way up to the gallery starts earlier, the plate comes along from the counter.
	var head=guests.CLIMB if visit.size()>3 and visit[3][0].x>90. else 0.
	# From an order terminal it is a few steps to the counter first.
	if head>0. and visit.size()>4 and visit[4]!=Vector2.ZERO: head-=2.6
	if home:
		carry_home(visit[2],elapsed)
		return
	if visit[1]<0: return
	if elapsed>=-head and elapsed<9.:
		want=.95
		if !takeaway or takeaway.get_meta("dish")!=visit[2]:
			if takeaway: takeaway.queue_free()
			takeaway=guests.designs[visit[2]].duplicate(0)
			takeaway.set_meta("dish",visit[2])
			get_child(0).add_child(takeaway)
		# Reach over the counter, take the plate and pull it in.
		var taken=smoothstep(.12,.55,elapsed+head)
		takeaway.visible=elapsed+head>=.16
		var grip=Vector3(.17,1.13,.47).lerp(Vector3(.194,.997+.012*sin(phase),.397),taken)
		grip=grip.lerp(to_local(guests.dishes[visit[1]].global_position),smoothstep(8.48,9.,elapsed))
		takeaway.position=grip
		pose_hand(Vector4(grip.x,grip.y-.025,grip.z-.046,smoothstep(0.,.24,elapsed+head)))
		return
	if visit[1]<0: return
	age=guests.visit_clock(s.time-visit[0],visit[1])-9.
	if age<0. or age>=11.5: return
	want=maxf(calm,.7)
	# The hand that put the plate down stays there until the first bite.
	var placed=to_local(guests.dishes[visit[1]].global_position)+Vector3(0,-.025,-.046)
	if seated<.99:
		if age<1. and placed.length()<1.4: pose_hand(Vector4(placed.x,placed.y,placed.z,1.))
		return
	var meal=guests.meals[visit[1]]
	if !meal or meal.get_meta("id")!=visit[2] or s.tables[visit[1]]!=visit[0]: return
	# Pause between bites to type or trace a line in the open book.
	if age>=3.8 and age<7.6 and visit[1]<guests.cards.size():
		var prop=guests.cards[visit[1]][1]
		if prop.visible:
			var phase_time=age-3.8
			var keys=visit[1]%2==0
			var dx=.063*sin(phase_time*3.) if keys else .12*pingpong(phase_time*.87,1.)-.06
			var hand_pos=to_local(prop.to_global(Vector3(dx,.055+.017*sin(phase_time*23.) if keys else .084,-.062)))
			var blend=smoothstep(.0,.54,phase_time)*(1.-smoothstep(3.21,3.8,phase_time))
			pose_hand(Vector4(hand_pos.x,hand_pos.y,hand_pos.z,blend))
			return
	# Two reaches, even if a reading prop is hidden or the visit lasts longer.
	var t=fmod(age,3.8)
	var resting=age>=11.4 or (age>=3.8 and age<7.6)
	if s.get("parties",{}).has(visit[1]) and seated>.99 and (resting or t<.4 or t>2.7):
		says=chat(s,visit[1],true)
		across(guests.TABLES[visit[1]])
	if resting: return
	var lift=smoothstep(.6,1.48,t)*(1.-smoothstep(2.,2.94,t))
	var drink=visit[2] in [0,1,16,17]
	var mouth=1.44 if i%2 else 1.58
	var start=to_local(meal.global_position)
	var end=Vector3(.012,mouth,.16)
	if drink:
		var tall=visit[2]>=16
		var vessel=meal.get_node("Vessel")
		# Anchor the Blender straw tip or near rim to the lips in world space.
		# Keep the vessel rigid even for guests with different body scales.
		var small=fabric.get_shader_parameter("shoulder_height")<1.28
		var lips=to_global(Vector3(0.,1.457 if small else 1.593,.126 if small else .151))
		var contact=Vector3(.061,.272,-.016) if tall else Vector3(0,.16,-.069)
		var grip=Vector3(.051,.078,.024) if tall else Vector3(.1,.081,0)
		var tilt=-.14 if tall else -.49
		var angle=tilt*smoothstep(.22,.96,lift)
		var axes=meal.global_basis.orthonormalized()*Basis(Vector3.RIGHT,angle)
		var base=meal.global_position.lerp(lips-axes*contact,lift)
		base.y+=.047*sin(PI*lift)
		vessel.global_transform=Transform3D(axes,base)
		var palm=to_local(vessel.to_global(grip))
		var hold=smoothstep(.05,.56,t)*(1.-smoothstep(3.,3.72,t))
		if age<.56:
			palm=placed.lerp(palm,hold)
			hold=1.
		fabric.set_shader_parameter("grip_tool",hold>.5 and age>.3)
		pose_hand(Vector4(palm.x,palm.y,palm.z,hold))
		return
	else:
		start+=Vector3(.03,.065,0)
		var kind=BITE_FOR.get(visit[2],0)
		if bite_type!=kind:
			if bite: bite.queue_free()
			bite_type=kind
			bite=BITES[kind].instantiate()
			get_child(0).add_child(bite)
		bite.visible=t>.58 and t<1.78
		bite.position=start.lerp(end,lift)
		bite.rotation.z=-.34*lift
		bite.scale=Vector3.ONE*(1.-.94*smoothstep(1.48,1.78,t))
	var hand=start.lerp(end,lift)
	hand+=Vector3(.034,-.042,-.007)
	var hold=smoothstep(0.,.57,t)*(1.-smoothstep(3.,3.8,t))
	if age<.57:
		hand=placed.lerp(hand,hold)
		hold=1.
	pose_hand(Vector4(hand.x,hand.y,hand.z,hold))

# World position of the touched tile or cart button, on the glass in front of the guest.
func kiosk_target(station,id,age):
	var group=0 if id in [0,1,16,17] else (2 if id in [12,13] else (3 if id in [3,18,19] else 1))
	var spot=Vector3(-.119+.238*(group%2),1.571-.188*int(group/2),.097) if age<Timing.STEP else Vector3(-.179,1.143,.097)
	return Vector3(station[1].x,0,station[1].y)+Basis(Vector3.UP,station[2]*PI*.5)*spot

const LEAN=.11
const TURN=.4

var late=false
func point_at_kiosk(station,id,age):
	# The arm waits for the end of the turn.
	var tap=Timing.touch(age)
	if age<Timing.STEP*.5: tap=smoothstep(.3,.8,age)
	var place=kiosk_target(station,id,age)
	# Lean in and bring the right shoulder forward when reaching across the body.
	# Still hurrying to the screen: skip this touch and join in with the next.
	if Vector2(position.x,position.z).distance_to(Lounge.customer(station))>.15: late=true
	elif tap<=.001: late=false
	if late: tap=0.
	rotation.x=LEAN*tap
	# Arriving guests finish their turn first, the screen is only touched later.
	var facing=PI+station[2]*PI*.5
	rotation.y=facing+angle_difference(facing,heading)*(1.-smoothstep(.1,.45,age))
	rotation.y-=tap*TURN*smoothstep(.2,-.12,to_local(place).x)
	fabric.set_shader_parameter("pointing",smoothstep(.05,.55,tap))
	var target=to_local(place)
	# Move the palm until the index finger meets the target.
	var grip=target
	for step in 24: grip+=.6*(target-fingertip(grip))
	pose_hand(Vector4(grip.x,grip.y,grip.z,tap))

# These measurements and the elbow match tailor.gdshader.
func shoulder_point():
	var h=fabric.get_shader_parameter("shoulder_height")
	return Vector3(.18*h,h,0.)

func small(): return fabric.get_shader_parameter("shoulder_height")<1.28
func resting_palm(): return Vector3(.195,.784,.061) if small() else Vector3(.224,.846,.106)
func arm_stretch():
	var hand=fabric.get_shader_parameter("reach")
	return Vector3(hand.x,hand.y,hand.z).distance_to(shoulder_point())/resting_palm().distance_to(shoulder_point())

func fingertip(grip=null):
	if grip==null:
		var hand=fabric.get_shader_parameter("reach")
		grip=Vector3(hand.x,hand.y,hand.z)
	var shoulder=shoulder_point()
	var palm=resting_palm()
	var axis=grip-shoulder
	var direction=axis.normalized()
	var pole=Vector3(.35,-1.,-.63)
	var bend=(pole-direction*pole.dot(direction)+Vector3(.0001,0,0)).normalized()
	var bones=maxf(1.01*shoulder.distance_to(palm),1.004*axis.length())
	var elbow=shoulder+.5*axis+bend*sqrt(maxf(.0004,.25*(bones*bones-axis.length_squared())))
	var along=(grip-elbow).normalized()
	var lateral=Vector3.RIGHT if absf(along.x)<=.995 else Vector3.BACK
	var right=(lateral-along*lateral.dot(along)).normalized()
	var offset=(Vector3(.1605,.708,.109) if small() else Vector3(.1863,.7485,.1706))-palm
	return grip+Basis(right,-along,right.cross(-along))*offset

# For staff whose task changes from one moment to the next: the arm rises,
# changes its target and sinks again at a human speed.
var hand_goal=Vector4.ZERO
func ease_hand(target,dt,speed=3.6):
	var weight=move_toward(hand_goal.w,target.w,dt*speed)
	if target.w>0.:
		# Once it holds a tool the palm stays on it.
		var near=Vector3(hand_goal.x-target.x,hand_goal.y-target.y,hand_goal.z-target.z).length()<.07
		var follow=1. if near or hand_goal.w<=.02 else 1.-exp(-7.*dt)
		hand_goal=hand_goal.lerp(target,follow)
	hand_goal.w=weight
	pose_hand(hand_goal)

# The imported mesh already includes fingers. Drive that hand directly.
# The hand travels on an arc from its resting place, so the arm keeps its length.
func pose_hand(target):
	hand_goal=target
	var h=fabric.get_shader_parameter("shoulder_height")
	var shoulder=shoulder_point()
	var delta=(Vector3(target.x,target.y,target.z)-shoulder).limit_length(.53*h)
	var amount=clampf(target.w,0.,1.)
	if amount<1.:
		var rest=resting_palm()
		rest=rest.lerp(idle_palm(),seated)-shoulder
		delta=rest.slerp(delta,amount) if delta.length_squared()>.0001 else rest
	var palm=shoulder+delta
	fabric.set_shader_parameter("reach",Vector4(palm.x,palm.y,palm.z,smoothstep(0.,.2,amount)))
