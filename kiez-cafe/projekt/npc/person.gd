extends Node3D
var phase = 0.0
var fabric = ShaderMaterial.new()
var motion = 0.0
var seated = 0.0
var eyebrows=[]
func build(i):
	var female = i % 2 == 1
	var body = MeshInstance3D.new()
	body.mesh = preload("res://female.obj") if female else preload("res://male.obj")
	fabric.shader = preload("res://tailor.gdshader")
	fabric.set_shader_parameter("shoulder_height",1.22 if female else 1.33)
	var hair = ["392922", "302120", "a86a38", "69382b", "211c1a", "4b382d"][i % 6]
	fabric.set_shader_parameter("hair", Color(hair))
	fabric.set_shader_parameter("skin", Color(["bb805d", "dd9f7f", "88523d", "ce9171", "eabc94"][i % 5]))
	fabric.set_shader_parameter("coat", Color(["97724c", "366953", "773835", "dcc6ac", "394968", "584458", "946136"][i % 7]))
	fabric.set_shader_parameter("jeans", Color(["232531", "404a58", "33302a"][i % 3]))
	body.material_override = fabric
	add_child(body)
	var g = preload("res://kern/crafts.gd").new(self)
	for side in [-1,1]:
		var ear=Vector3(side*.079,1.486 if female else 1.625,.023)
		g.ball(ear,Vector3(.023,.049,.034),fabric.get_shader_parameter("skin"))
	if female:
		g.ball(Vector3(0, 1.55, 0.029), Vector3(0.191, 0.155, 0.204), hair)
		g.ball(Vector3(0, 1.493, - 0.026), Vector3(0.17, 0.18, 0.116), hair)
		if i % 4 == 1:
			g.ball(Vector3(0, 1.557, - 0.086), Vector3(0.117, 0.115, 0.115), hair)
		else:
			for s in [-1, 1]:
				g.ball(Vector3(s * 0.078, 1.437, 0.018), Vector3(0.056, 0.274, 0.139), hair)
	else:
		g.ball(Vector3(0, 1.699, 0.032), Vector3(0.19, 0.132, 0.209), hair)
		g.ball(Vector3(0, 1.64, - 0.023), Vector3(0.171, 0.158, 0.121), hair)
		if i % 4 == 0:
			# The scanned lip mesh extends from 1.584 to 1.601 m.
			for side in [-1,1]:
				g.shape("ball",Vector3(.019*side,1.61,.14),Vector3(.042,.009,.014),hair,Vector3(0,side*.44,-side*.11))
				g.shape("ball",Vector3(.034*side,1.557,.098),Vector3(.038,.036,.023),hair,Vector3(0,side*.42,0))
			g.ball(Vector3(0,1.549,.107),Vector3(.082,.038,.033),hair)
	var top = 1.6 if female else 1.744
	if i % 5 == 1:
		g.ball(Vector3(0, top - 0.036, 0.028), Vector3(0.203, 0.149, 0.22), "324353")
		g.ball(Vector3(0, top - 0.065, 0.126), Vector3(0.189, 0.018, 0.144), "253748")
	if i % 3 == 2 and i not in [5, 8]:
		g.ball(Vector3(0, top - 0.489, - 0.174), Vector3(0.334, 0.464, 0.185), "5c4030")
		for side in [-1, 1]: g.rod(Vector3(side * 0.114, top - 0.295, 0.053), Vector3(side * 0.152, top - 0.367, - 0.197), 0.038, "4f3424")
	if i % 4 == 3:
		g.shape("tube", Vector3(0, top - 0.244, 0.038), Vector3(0.21, 0.089, 0.224), "ad5b37")
	# Match the eye positions of the two imported meshes.
	var face = preload("res://kern/crafts.gd").new(self,true)
	var eye = Vector3(0,1.498 if female else 1.64,.103 if female else .123)
	for side in [-1,1]:
		var center = eye+Vector3.RIGHT*side*.03
		var brow=Node3D.new()
		add_child(brow)
		brow.position=center+Vector3(0,.02,-.004)
		var detail=preload("res://kern/crafts.gd").new(brow)
		detail.rod(Vector3(-side*.018,-.002,.003),Vector3(side*.007,.003,0),.0055,hair)
		detail.rod(Vector3(side*.007,.003,0),Vector3(side*.021,0,-.005),.0037,hair)
		eyebrows.append(brow)

		if i%4==2:
			var rim=center+Vector3(side*.004,0,.011)
			for k in 12:
				var a = TAU*k/12.
				var b = TAU*(k+1)/12.
				face.rod(rim+Vector3(cos(a)*.027,sin(a)*.022,0),rim+Vector3(cos(b)*.027,sin(b)*.022,0),.0037,"47352e")
			face.rod(rim+Vector3(side*.027,0,0),Vector3(side*.093,eye.y,.021),.004,"47352e")
		if i%5==3:
			face.ball(Vector3(side*.081,eye.y-.026,.031),Vector3.ONE*.013,"dbad68")
	if i%4==2: face.rod(eye+Vector3(-.009,.004,.011),eye+Vector3(.009,.004,.011),.004,"bd9556")
	if i%4==3:
		for row in 4:
			face.shape("tube",Vector3(0,top-.268+.019*row,.038),Vector3(.222,.014,.235),"dc975a" if row%2 else "8d4030")
	if i%3==2 and i not in [5,8]:
		var pocket=Vector3(0,top-.535,-.26)
		face.box(pocket,Vector3(.23,.145,.045),"925738")
		face.box(pocket+Vector3(0,.04,-.026),Vector3(.225,.012,.008),"cb9351")
		face.box(pocket+Vector3(.081,.022,-.033),Vector3(.012,.036,.009),"b4c1be")
	# Rib-knit hats and individual locks follow the same head as the face.
	if i%6==0:
		var wool=["86383b","234a42","33435d"][int(i/6)%3]
		face.ball(Vector3(0,top-.004,.005),Vector3(.228,.173,.241),wool)
		face.shape("tube",Vector3(0,top-.037,.004),Vector3(.223,.051,.23),wool)
		for j in 34:
			var a=j*TAU/34
			var edge=Vector3(sin(a)*.11,top-.038,.004+cos(a)*.114)
			face.rod(edge-Vector3.UP*.021,edge+Vector3.UP*.021,.008,wool)
		face.box(Vector3(.015,top-.038,.124),Vector3(.048,.029,.006),"cb9351")
		face.ball(Vector3(0,top+.084,0),Vector3.ONE*.064,wool)
	elif i%5!=1:
		for j in 11:
			var a=(j-5)*.167
			var loc=Vector3(sin(a)*.095,top-.031+.009*sin(j*2.7),.018+cos(a)*.081)
			face.shape("ball",loc,Vector3(.041,.074,.044),Color(hair).lightened(.025*(j%3)),Vector3(-.25,a,-.34))
	if i%3==1:
		# A folded pocket square on the jacket, above the elbow.
		face.box(Vector3(.089,top-.48,.147),Vector3(.066,.022,.021),"e6d3ac",Vector3(0,0,.14))
	face.finish()
	phase = i * 1.72
	scale = Vector3(1.0 + 0.046 * (i % 4), 1.0 + 0.017 * (i % 5), 1.0)
	g.shade(0, 0, 0.98, 0.69)
# Track actual displacement instead of advancing the feet from a walking flag.
var previous_ground=Vector2.INF
var heading=0.
var cadence=0.
func walk(dt, speed):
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
	var travel=0. if reset or dt<=0 or speed<=0 else distance
	var rate=travel/maxf(.0001,dt)
	cadence=lerpf(cadence,rate,1.-exp(-15.*dt))
	var strength=clampf(.36+.38*cadence,.45,1.14) if rate>.018 else 0.
	motion=move_toward(motion,strength,dt*5.5)*(1.-seated)
	# One cycle is two steps. The planted foot moves opposite to travel.
	var length=1.28*scale.y*clampf(.36+.38*rate,.45,1.14)
	phase=fposmod(phase+TAU*minf(travel/length,dt*1.72),TAU)
	fabric.set_shader_parameter("stride", Vector2(sin(phase), cos(phase))*motion)
	position.y+=.004+.014*motion*pow(sin(phase),2)
	rotation.z=.013*motion*cos(phase)
	rotation.x=-.018*motion

func sit(amount):
	# Ease hips, arms and knees together at both ends of a seating transition.
	amount=smoothstep(0.,1.,amount)
	if seated != amount:
		seated = amount
		fabric.set_shader_parameter("seated", seated)
		get_child(-1).visible = seated < 0.1
	position.y -= seated * (0.855 * scale.y - 0.562)

const Lounge=preload("res://spielsystem/lounge.gd")
var bite
var takeaway
func interact(s,i,guests):
	if bite: bite.hide()
	if takeaway: takeaway.hide()
	pose_hand(Vector4.ZERO)
	var incident=s.get("table_incident",[])
	var guest=s.visits[i]
	var reaction=0.
	if incident.size()==2 and !guest.is_empty() and guest[1]==incident[0] and s.get("disturbed",{}).get(incident[0],-1.)==guest[0]:
		var remaining=incident[1]-s.time
		reaction=smoothstep(0.,.35,remaining)*smoothstep(0.,.23,3.5-remaining)
	for brow in eyebrows:
		brow.rotation.z=signf(brow.position.x)*reaction*.39
	if reaction>0:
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
		var check_watch=smoothstep(.35,.8,sin(age*1.64))
		pose_hand(Vector4(.04,1.15,.29,check_watch))
	if s.open and slot<4 and age>=0. and age<2.16:
		var id=Lounge.item(s,slot)
		if id>=0 and !Lounge.active(s,slot).is_empty():
			var group=0 if id in [0,1,16,17] else (2 if id in [12,13] else (3 if id in [3,18,19] else 1))
			var xy=Vector2(.119-.238*(group%2),1.571-.188*int(group/2)) if age<.72 else Vector2(.179,1.143)
			var tap=sin(PI*fmod(age,.72)/.72)
			pose_hand(Vector4(xy.x/scale.x,xy.y/scale.y,.738/scale.z,smoothstep(0.,.75,tap)))
			return
	var visit=s.visits[i]
	if visit.is_empty(): return
	var elapsed=s.time-visit[0]
	if elapsed>=0 and elapsed<(9. if visit[1]>=0 else 6.):
		if !takeaway or takeaway.get_meta("dish")!=visit[2]:
			if takeaway: takeaway.queue_free()
			takeaway=guests.designs[visit[2]].duplicate(0)
			takeaway.set_meta("dish",visit[2])
			get_child(0).add_child(takeaway)
		takeaway.show()
		var grip=Vector3(.194,.997+.012*sin(phase),.397)
		if visit[1]>=0:
			grip=grip.lerp(to_local(guests.dishes[visit[1]].global_position),smoothstep(8.48,9.,elapsed))
		takeaway.position=grip
		pose_hand(Vector4(grip.x,grip.y-.025,grip.z-.046,1.))
		return
	if seated<.99 or visit[1]<0: return
	age=guests.visit_clock(s.time-visit[0],visit[1])-9.
	if age<0. or age>=11.5: return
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
	var t=fmod(age,3.8)
	var lift=smoothstep(.6,1.48,t)*(1.-smoothstep(2.,2.94,t))
	var drink=visit[2] in [0,1,16,17]
	var mouth=1.44 if i%2 else 1.58
	var start=to_local(meal.global_position)
	var end=Vector3(.012,mouth,.16)
	if drink:
		var tall=visit[2]>=16
		end+=Vector3(0,-.19 if tall else -.11,.047)
		var vessel=meal.get_node("Vessel")
		vessel.global_position=to_global(start.lerp(end,lift))
		vessel.rotation.x=-.44*lift
		start+=Vector3(.085,.083,0)
		end+=Vector3(.085,.08,-.035)
	else:
		start+=Vector3(.03,.065,0)
		if !bite:
			bite=Node3D.new()
			get_child(0).add_child(bite)
			var c=preload("res://kern/crafts.gd").new(bite)
			c.ball(Vector3.ZERO,Vector3(.055,.042,.044),"be702e")
			c.ball(Vector3(-.011,.008,0),Vector3(.04,.033,.04),"f5d399")
		bite.visible=t>.58 and t<1.78
		bite.position=start.lerp(end,lift)
		bite.scale=Vector3.ONE*(1.-.94*smoothstep(1.48,1.78,t))
	var hand=start.lerp(end,lift)
	pose_hand(Vector4(hand.x,hand.y,hand.z,smoothstep(0.,.57,t)*(1.-smoothstep(3.,3.8,t))))

# The imported mesh already includes fingers. Drive that hand directly.
func pose_hand(target):
	var h=fabric.get_shader_parameter("shoulder_height")
	var shoulder=Vector3(.18*h,h,0.)
	var delta=Vector3(target.x,target.y,target.z)-shoulder
	var palm=shoulder+delta.limit_length(.53*h)
	target=Vector4(palm.x,palm.y,palm.z,clampf(target.w,0.,1.))
	fabric.set_shader_parameter("reach",target)
