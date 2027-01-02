extends Node3D
const Craft = preload("res://kern/crafts.gd")
const Modell=preload("res://npc/modell.gd")
const Human = preload("res://npc/person.gd")
var staff = []
var parcel = Node3D.new()
var carry = Node3D.new()
var tools3d=preload("res://produkte/geraete.gd").new()
var grill = Node3D.new()
var stock = []
var bars = []
const Desk=preload("res://kern/ausgabe.gd")
var served = []
var vip = Node3D.new()
var line=Node3D.new()
var routes=preload("res://npc/wege.gd").new()
var plans=[{}, {}, {}, {}, {}, {}]
var pace=[0.,0.,0.,0.,0.,0.]
var held = Node3D.new()
var driver = Human.new()
var courier_box = Node3D.new()
var packets = []

func crate(node):
	node.add_child(preload("res://npc/blender/Paket.scn").instantiate())
	if node==parcel: Craft.new(node).shade(0,0,1.67,1.22)
var specials=[]
var brew_heads=[]
var parallel_heads=[]
func _ready():
	setup_care()
	add_child(line)
	routes.city=get_parent()
	routes.service=true
	for j in 4:
		var plate=Node3D.new()
		add_child(plate)
		plate.position=Desk.shelf(4+j)
		preload("res://stadt/viertel.gd").pastry(plate,j)
		specials.append(plate)
	for i in 2:
		var head=preload("res://produkte/extraction.gd").new()
		add_child(head)
		head.position=Vector3([-2.7,.15][i],1.309,-4.186)
		head.setup(i==1)
		brew_heads.append(head)
		for side in [-1,1]:
			var extra=preload("res://produkte/extraction.gd").new()
			add_child(extra)
			extra.position=head.position+Vector3(.39*side,0,0)
			extra.setup(i==1)
			parallel_heads.append(extra)
	line.add_child(grill)
	for n in [parcel, carry, vip]: add_child(n)
	add_child(driver)
	driver.build(18,16)
	driver.fabric.set_shader_parameter("two_hands",true)
	driver.fabric.set_shader_parameter("coat", Color("d8943b"))
	add_child(held)
	add_child(courier_box)
	crate(held)
	crate(courier_box)
	courier_box.scale = Vector3.ONE * 0.66
	crate(parcel)
	parcel.scale=courier_box.scale
	parcel.rotation.y=PI
	parcel.position = Vector3(-1.72, 0.012, 6.68)
	crate(carry)
	carry.scale = Vector3.ONE * 0.66
	for i in 3:
		var actor = Human.new()
		add_child(actor)
		actor.build([8, 5, 10][i],12+i)
		var h = 1.0 if i != 1 else 0.92
		# Apron, straps and rivets are part of the imported uniform.
		Modell.put(actor,"Namensschild",Vector3(0,1.24*h,.194))
		var tag=Label3D.new()
		tag.text=["MIKA","NOA","SAM"][i]
		tag.font=preload("res://fonts/nunito.ttf")
		tag.font_size=64
		tag.pixel_size=.00039
		tag.position=Vector3(0,1.24*h,.2)
		tag.outline_size=0
		tag.modulate=Color("19322e")
		actor.add_child(tag)
		staff.append(actor)
	tools3d.make_grill(grill)
	var bag=preload("res://produkte/barista.gd").new(self).pouch()
	for i in 4:
		var row = []
		for j in 5:
			var pack = Node3D.new()
			add_child(pack)
			pack.position = Vector3(1.296 + j * 0.21, 0.165 + i * 0.46, -9.29)
			row.append(pack)
			preload("res://laden/interior.gd").stock(pack,i,j,bag)
		packets.append(row)
	Modell.put(vip,"Lichtleiste",Vector3(-.4,3.709,-4.442))
	for i in 4:
		var n = Node3D.new()
		add_child(n)
		served.append(n)
		n.position = Desk.shelf(i)
		Modell.put(n,"Teller" if i<3 else "Toastteller",Vector3.ZERO,null if i<3 else Modell.bakery())
		var props=preload("res://produkte/barista.gd").new(n)
		if i<2: props.cup(Vector3(0,.01,0),true,i==1)
		elif i==2: props.pastry(Vector3(0,.01,0),.15)
		var bar = Node3D.new()
		(self if i<2 else line).add_child(bar)
		bars.append(bar)
		bar.position = Vector3([-2.7, 0.15, 2.43, 3.09][i], 1.525, -4.033)
		Modell.put(bar,"Balken")

func update(s, b, dt, w):
	var offset=s.get("fixtures",{}).get(11,[Vector2(-.4,-1)])[0]-Vector2(-.4,-1)
	for i in 4:
		specials[i].position=Desk.shelf(4+i)+Vector3(offset.x,0,offset.y)
		served[i].position=Desk.shelf(i)+Vector3(offset.x,0,offset.y)
	var city=get_parent()
	if city.has_method("station_point"): line.transform=city.appliances.transform
	routes.refresh(s,[],[])
	security(s,dt)
	update_care(s,dt)
	update_lift(s,dt)
	express_line(s,offset,dt)
	for j in 4: specials[j].visible=s.stock[j+4]>0
	for k in parallel_heads.size():
		var machine=int(k/2)
		var extra=parallel_heads[k]
		var ready=s.on_tray[machine]
		var count=s.get("tray_count",[1,1])[machine] if ready else s.batch[machine]
		extra.visible=count>k%2+1
		if extra.visible: extra.animate(s.jobs[machine],s.lengths[machine],s.time,ready)
	for i in 2:
		var full=s.on_tray[i] if s.has("on_tray") else s.stock[i]>0
		if !full and s.jobs[i]<=0: brew_heads[i].remaining=0.
		brew_heads[i].animate(s.jobs[i],s.lengths[i],s.time,full)
	var t = s.time - s.pickup if s.pickup >= 0 else -1.0
	var leg=b.trip(s)
	carry.visible = t>=0. and s.get("parcel_loaded",t>=leg)
	parcel.visible = s.shipment >= 0 and s.time >= s.arrival and !carry.visible and s.carrier == 0
	grill.visible = s.oven
	tools3d.heat(s)
	vip.visible = s.tips

	for j in 4:
		for k in 5: packets[j][k].visible = s.pantry[j] > k * 2
		served[j].visible = s.stock[j] > 0
		bars[j].visible = j!=3 and s.jobs[j] > 0
		bars[j].scale.x = maxf(0.01, s.jobs[j] / ((2.0 if j < 2 else 4.0) * (0.5 if s.fast else 1.0)))
	var game=city.get_parent()
	var orders=s.get("outbox",[])
	var courier=1 if s.crew[1]==1 and s.get("duty",[true,true,true])[1] else 2
	var task=[]
	if game.get("dispatch")!=null:
		for batch in orders:
			if batch[2]<=0:
				task=batch
				if batch[2]<0: courier=-batch[2]-1
				break
	for i in 3:
		var a = staff[i]
		var active = s.crew[i] == 1 and (!s.has("duty") or s.duty[i])
		var goal = Vector3( - 0.59+offset.x, 0, -1.92+offset.y)
		if i==2 and s.get("interior",0)&1 and preload("res://spielsystem/lounge.gd").second_till(s): goal=Vector3(city.b_center.x-.75,0,city.b_center.y-.92) if city.get("b_center")!=null else Vector3(1.65+offset.x,0,-1.92+offset.y)
		var angle = 0.0
		if i==0:
			goal=b.ROUTE.back() if t>=0 and !carry.visible else b.ROUTE.front()
		elif i==1:
			var pending=game.needs()
			if pending>=0: w=pending
			if game.host and active and s.get("rear_kitchen",false) and (w>=2 or a.position.z< -5.49) and s.open and s.time>=s.arrive:
				s.kitchen_open=true
			var slot=2 if w>=4 else w
			goal=(Transform3D.IDENTITY if slot<2 else line.transform)*Vector3([-2.7,.15,2.72,3.8][slot],0,-3.18)
			angle=PI if slot<2 else PI+line.rotation.y
			if w>=8:
				goal=preload("res://ausbau/ausbau.gd").world(s.sites[int((w-8)/2)])+Vector3.BACK*.9
				angle=PI
		var transporting=i==courier and !task.is_empty()
		if transporting:
			var carrying=task[2]<0
			active=active or carrying
			var station=game.dispatch.DROP if carrying else game.dispatch.source(game,task[0])
			goal=game.Ausbau.world(station)
			if game.host and active and !s.get("kitchen_open",false) and (a.position.z< -5. or !carrying):
				s.kitchen_open=true
		var before=a.position
		if active:
			if !a.visible or !a.has_meta("started"):
				a.position=b.ROUTE.front() if i==0 else Vector3(-.59+i*.84,0,-2.14)
				a.set_meta("started",true)
				plans[i]={}
			var due=-1.
			if i==0 and t>=0:
				var duration=b.trip(s)
				due=maxf(0.,duration*(2. if carry.visible else 1.)-t)
			if i!=0 or !carry.visible or t>=leg+.42:
				follow(a,i,Vector2(goal.x,goal.z),dt,1.47+.112*s.stars[i],due)
		var moving=Vector2(a.position.x-before.x,a.position.z-before.z).length()>.0001
		var grasp=0.
		if i==0 and t>=0.:
			if carry.visible:
				grasp=smoothstep(0.,.42,t-leg)
			elif a.position.distance_to(b.ROUTE.back())<.18:
				angle=atan2(parcel.position.x-a.position.x,parcel.position.z-a.position.z)
				grasp=smoothstep(leg-.46,leg,t)
		if moving: angle=atan2(a.position.x-before.x,a.position.z-before.z)
		a.rotation.y = angle
		a.visible = active
		if active:
			a.position.y = 0
			a.walk(dt, 1 if moving else 0)
		if i>0:
			var work=active and s.open and !moving and !transporting and a.position.distance_to(goal)<.32 and (s.waiting>0 or s.jobs.any(func(t): return t>0))
			var cycle=s.time*(3.7 if i==1 else 2.8)
			var grip=Vector3(.16+.12*cos(cycle),1.17+.083*sin(cycle*2.),.48+.071*sin(cycle))
			var hand=Vector4(grip.x,grip.y,grip.z,.94) if work else Vector4.ZERO
			if transporting and active and task[2]<0: hand=Vector4(.18,1.05,.37,1.)
			a.ease_hand(hand,dt)
			if work: a.rotation.y+=.088*sin(cycle)
		if transporting and active:
			if game.host and a.position.distance_to(goal)<.28:
				if task[2]==0: task[2]=-i-1
				else: game.dispatch.deliver(s,task)
		if i==0:
			a.fabric.set_shader_parameter("two_hands",true)
			var bend=(1.-grasp if carry.visible else grasp)
			a.rotation.x+=.32*bend
			a.pose_hand(Vector4(.245,1.03-.42*bend,.34,1. if carry.visible else grasp))
		if i == 0 and carry.visible:
			angle=a.rotation.y
			carry.position = a.position + Vector3(0.363 * sin(angle), 0.84, 0.363 * cos(angle))
			carry.position=parcel.position.lerp(carry.position,grasp)
			carry.rotation.y=lerp_angle(parcel.rotation.y,angle,grasp)

func way_out(pos):
	for ring in range(1,9):
		for k in 16:
			var spot=pos+Vector2.from_angle(TAU*k/16.)*ring*.2
			if routes.city.allowed(spot): return spot
	return null

func follow(actor,i,goal,dt,limit,due=-1.):
	var pos=Vector2(actor.position.x,actor.position.z)
	var plan=plans[i]
	# A closed crossing may clear without any furniture moving.
	var stale=plan.get("goal")!=goal or plan.get("layout")!=routes.layout
	if !stale and plan.path.is_empty() and !pos.is_equal_approx(goal):
		# A door or a colleague clears soon. After three failed searches the pauses grow.
		plan.retry=plan.get("retry",minf(6.4,.8*pow(2.,maxi(0,plan.get("tries",0)-2)))+i*.07)-dt
		stale=plan.retry<=0.
		if stale: routes.floor_cells.clear()
	if stale:
		var path=routes.solve([pos,goal],false)
		# A failed search must never fall back to walking through a partition.
		if path.size()>1: path.pop_front()
		var tries=plan.get("tries",0)+1 if path.is_empty() and plan.get("goal")==goal and plan.get("layout")==routes.layout else 0
		plan={"goal":goal,"layout":routes.layout,"path":path,"tries":tries}
		plans[i]=plan
		# Somebody put a table where this person stands: step out of it.
		if tries>1 and !routes.city.allowed(pos):
			var free=way_out(pos)
			if free!=null:
				actor.position=Vector3(free.x,actor.position.y,free.y)
				plans[i]={}
				return
	if plan.path.is_empty():
		pace[i]=0.
		return
	var remaining=pos.distance_to(goal)
	# Match the scheduled handoff to the actual detour around furniture.
	if due>=0.:
		var length=0.
		var last=pos
		for point in plan.path:
			length+=last.distance_to(point)
			last=point
		limit=clampf(length/maxf(.1,due-.56),1.2,2.85)
	var desired=minf(limit,sqrt(7.5*remaining))
	# Ease off before a sharp bend. Scheduled deliveries keep their arrival time.
	if due<0. and plan.path.size()>1:
		var into=plan.path[0]-pos
		var bend=1.-into.normalized().dot((plan.path[1]-plan.path[0]).normalized())
		if bend>.15: desired=minf(desired,sqrt(pow(limit*(1.-.45*minf(1.,bend)),2.)+5.*into.length()))
	pace[i]=move_toward(pace[i],desired,dt*4.6)
	var step=dt*pace[i]
	while step>0. and !plan.path.is_empty():
		var target=plan.path.front()
		var next=pos.move_toward(target,step)
		if i in [4,5] and express_people.size()>=2:
			var other=express_people[5-i]
			if other.visible:
				var peer=Vector2(other.position.x,other.position.z)
				if next.distance_squared_to(peer)<.56*.56 and next.distance_squared_to(peer)<pos.distance_squared_to(peer):
					pace[i]=0.
					return
		if !routes.clear_line(pos,next):
			plan.path.clear()
			pace[i]=0.
			return
		step-=pos.distance_to(next)
		pos=next
		actor.position=Vector3(next.x,0,next.y)
		if next.is_equal_approx(target): plan.path.pop_front()
		else: break

func goods_in_transit(s, cam, players, local, dt):
	var eta = s.courier_until - s.time - 9.0
	var bulk=s.get("cargo",[]).reduce(func(n,v): return n+v,0)>=20 and get_parent().get("retail")!=null
	driver.visible=absf(eta)<5.2 if bulk else eta<12. and eta> -9.
	courier_box.visible=driver.visible and eta>0 and (!bulk or eta<4.4)
	if driver.visible:
		var distance=absf(eta)
		if bulk:
			var progress=clampf(distance/4.3,0.,1.)
			var corner=Vector3(-5.45,0,9.3)
			driver.position=Vector3(-1.79,0,7.44).lerp(corner,minf(progress*1.3,1.)).lerp(Vector3(-5.46,0,10.96),smoothstep(.77,1.,progress))
			var heading=lerp_angle(2.04,PI,smoothstep(.71,.84,progress))
			driver.rotation.y=lerp_angle(PI,heading if eta>0 else heading-PI,smoothstep(0.,.39,distance))
		else:
			var approach=distance*distance if distance<.5 else distance-.25
			driver.position=Vector3(-1.79-approach*1.72,0,7.44)
			driver.rotation.y=lerp_angle(PI,sign(eta)*PI*.5,smoothstep(.23,.71,distance))
		driver.walk(dt,1.)
		var lowering=1.-smoothstep(0.,.48,eta)
		var lifting=1.-smoothstep(3.96,4.4,eta) if bulk else 1.
		var base=.76+.13*lifting
		driver.rotation.x+=.32*lowering*smoothstep(-.43,0.,eta)
		courier_box.position=driver.position+Vector3(0,base,.398).rotated(Vector3.UP,driver.rotation.y)
		courier_box.position=courier_box.position.lerp(parcel.position,lowering)
		courier_box.rotation.y=lerp_angle(driver.rotation.y,parcel.rotation.y,lowering)
		var grasp=smoothstep(-.32,.08,eta)*(1.-smoothstep(4.4,4.86,eta) if bulk else 1.)
		driver.pose_hand(Vector4(.239,base+.19-.46*lowering,.386,grasp))
	var owner_id=s.carrier if s.carrier else s.trash_owner
	local=owner_id==multiplayer.get_unique_id()
	held.visible = owner_id > 0
	if local:
		held.scale = Vector3.ONE * 0.48
		held.rotation = cam.rotation
		held.position = cam.global_transform * Vector3(0.139, - 0.493, - 0.64)
	elif players.has(owner_id):
		var player = players[owner_id]
		held.scale = Vector3.ONE * 0.66
		held.rotation = player.rotation
		held.position = player.global_transform * Vector3(0, 0.866, 0.388)
	else: held.hide()

var jule=Human.new()
var mop=Node3D.new()
var vacuum=Node3D.new()
# Helpers without a name wear the uniform of the team, which follows every step,
# with a jumper, hair and skin of their own.
static func uniform(actor,i,role,jumper,hair,skin):
	actor.build(i,role)
	actor.fabric.set_shader_parameter("coat",Color(jumper))
	actor.fabric.set_shader_parameter("hair",Color(hair))
	actor.fabric.set_shader_parameter("skin",actor.natural(Color(skin)))
	for part in ["Hair","Brow0","Brow1"]: actor.get_node(part).material_override=actor.paint_for(Color(hair),part=="Hair")

var cloth
var wiping=0.
var flat_shadow=null
const TABLE_TOP=.774
func setup_care():
	add_child(jule)
	jule.build(21,15)
	jule.hide()
	jule.fabric.set_shader_parameter("coat",Color("247b79"))
	jule.add_child(vacuum)
	Modell.put(vacuum,"Sauger")
	cloth=preload("res://npc/blender/Lappen.scn").instantiate()
	add_child(cloth)
	cloth.hide()
	jule.add_child(mop)
	Modell.put(mop,"Wischmopp")

# Seconds until Jule looks for her way home again, see sauber.gd.
var care_wait=0.
func update_care(s,dt):
	jule.visible=s.get("care",0)==1 and (!s.has("duty") or s.duty[3])
	if !jule.visible:
		cloth.hide()
		return
	var p=s.care_pos
	var travel=p-Vector2(jule.position.x,jule.position.z)
	jule.position=Vector3(p.x,0,p.y)
	jule.rotation.x=0.
	var working=!s.care_job.is_empty()
	var walking=working and !s.care_path.is_empty()
	var table=working and !walking and s.care_job[0]>=0
	if working:
		var dir=(s.care_path.front() if walking else s.care_job[1])-p
		if dir.length()>.01: jule.rotation.y=atan2(dir.x,dir.y)
	elif travel.length_squared()>.00000001: jule.rotation.y=atan2(travel.x,travel.y)
	jule.walk(dt,1.)
	if table and wiping==0.:
		# Face the table first, then bend.
		var facing=s.care_job[1]-p
		if absf(angle_difference(jule.rotation.y,atan2(facing.x,facing.y)))>.12: table=false
	wipe(s,dt,table)
	if wiping>0. or (working and !walking and s.care_job[0]>=0):
		vacuum.hide()
		mop.hide()
		if wiping==0.: jule.ease_hand(Vector4.ZERO,dt)
		return
	var wave=sin(s.time*6.) if working and !walking else 0.
	vacuum.visible=s.get("cleaner",0)>=2
	vacuum.position=Vector3(.19+wave*.044,.045,.745+wave*.135)
	vacuum.rotation.y=wave*.19
	mop.visible=!vacuum.visible
	mop.position=Vector3(.19+wave*.15,.045,.51+wave*.105)
	jule.fabric.set_shader_parameter("grip_tool",true)
	if vacuum.visible:
		# Follow the narrow handle, including rotation, instead of the motor.
		var grip=vacuum.transform*Vector3(0,.99,-.347)
		jule.ease_hand(Vector4(grip.x+.035,grip.y,grip.z,1.),dt)
		return
	var handle=mop.transform*Vector3(.032,.815,-.18)
	jule.ease_hand(Vector4(handle.x,handle.y,handle.z,1.),dt)

# Bend over the table and draw circles with the cloth. The feet stay in place:
# the figure tilts around the floor while hips and knees take up the angle.
func wipe(s,dt,table):
	wiping=move_toward(wiping,float(table),dt*2.6)
	cloth.visible=wiping>.35
	var fabric=jule.fabric
	var bend=smoothstep(0.,1.,wiping)
	var capable=fabric.shader!=null and fabric.shader.code.contains("uniform float lowered")
	if capable:
		fabric.set_shader_parameter("seated",.5*bend)
		fabric.set_shader_parameter("lowered",0.)
		fabric.set_shader_parameter("lean",.43*bend)
		jule.rotation.x=.43*bend
		jule.position-=Vector3(sin(jule.rotation.y),0,cos(jule.rotation.y))*.36*bend
	# The contact shadow belongs to the floor, not to the tilted body.
	if flat_shadow==null: flat_shadow=jule.shadow.transform
	if wiping>0.:
		var upright=Transform3D(Basis(Vector3.UP,jule.rotation.y).scaled(jule.scale),Vector3(s.care_pos.x,0,s.care_pos.y))
		jule.shadow.transform=jule.transform.affine_inverse()*upright*flat_shadow
	elif jule.shadow.transform.basis!=flat_shadow.basis: jule.shadow.transform=flat_shadow
	if wiping<=0.: return
	fabric.set_shader_parameter("grip_tool",false)
	var forward=Vector3(sin(jule.rotation.y),0,cos(jule.rotation.y))
	var side=Vector3(forward.z,0,-forward.x)
	var turn=s.time*4.6
	var feet=Vector3(s.care_pos.x,0,s.care_pos.y)
	var palm=feet+forward*(.64+.05*sin(turn))+side*(.1+.14*cos(turn))+Vector3.UP*TABLE_TOP
	cloth.global_position=palm
	cloth.rotation=Vector3(0,jule.rotation.y+.25*cos(turn),0)
	var hand=jule.global_transform.affine_inverse()*(palm+Vector3.UP*.028)
	jule.pose_hand(Vector4(hand.x,hand.y,hand.z,bend))

var express_people=[]
func express_line(s,offset,dt):
	offset=s.get("fixtures",{}).get(19,[offset+Vector2(2.4,-1)])[0]-Vector2(2.4,-1)
	var queue=s.get("express",[])
	if express_people.is_empty() and queue.is_empty(): return
	if express_people.is_empty():
		for i in 3:
			var person=Human.new()
			add_child(person)
			# The third one works at the express till.
			if i==2: uniform(person,16,12,"5b6f8f","b98a55","d9a47c")
			else: person.build([6,9][i])
			person.hide()
			express_people.append(person)
	var clerk=express_people[2]
	clerk.visible=s.open and !queue.is_empty() and s.get("express_staff",false)
	if clerk.visible:
		clerk.position=Vector3(1.65+offset.x,0,-1.92+offset.y)
		clerk.ease_hand(Vector4(.18,1.18,.44,1.) if s.time>=queue[0][2] else Vector4.ZERO,dt)
	# Resolve arrivals in receipt order, including odd-numbered first guests.
	for i in 2:
		var old_guest=express_people[i]
		old_guest.visible=s.open and queue.any(func(entry):return entry[0]==old_guest.get_meta("receipt",-1))
	if !s.open: return
	for slot in mini(2,queue.size()):
		var i=queue[slot][0]%2
		var actor=express_people[i]
		var goal=Vector2(1.65,.03+slot*.73)+offset
		if actor.get_meta("receipt",-1)!=queue[slot][0]:
			var other=express_people[1-i]
			if other.visible and Vector2(other.position.x,other.position.z).distance_to(Vector2(0,6.65))<.73:
				continue
			actor.visible=true
			actor.previous_ground=Vector2.INF
			actor.set_meta("receipt",queue[slot][0])
			actor.position=Vector3(0,0,6.65)
			plans[4+i]={}
			pace[4+i]=0.
		var old=actor.position
		follow(actor,4+i,goal,dt,1.58)
		var d=actor.position-old
		var moving=Vector2(d.x,d.z).length()>.001
		actor.rotation.y=atan2(d.x,d.z) if moving else PI
		actor.position.y=0.
		actor.walk(dt,float(moving))

var runner
var delivery
func update_lift(s,dt):
	var w=s.get("winter",{})
	if !s.open or w.get("lift",[]).is_empty():
		if runner: runner.hide()
		return
	if !runner:
		runner=Human.new()
		add_child(runner)
		uniform(runner,12,14,"a0603c","1d1512","8a5a3c")
		delivery=Node3D.new()
		runner.add_child(delivery)
		delivery.position=Vector3(.09,1.02,.37)
	var job=w.lift.front()
	var p=w.get("porter",Vector2(1.71,-7.93))
	var carry=job[3]==1
	var before=runner.position
	runner.show()
	runner.position=Vector3(p.x,0,p.y)
	runner.rotation.y=0. if carry else (-PI/2 if p.y< -7.91 else PI)
	var travel=p-Vector2(before.x,before.z)
	if travel.length_squared()>.00000001: runner.rotation.y=atan2(travel.x,travel.y)
	runner.walk(dt,1.)
	if delivery.get_meta("dish",-1)!=job[1]:
		for child in delivery.get_children(): child.queue_free()
		delivery.set_meta("dish",job[1])
		delivery.add_child(preload("res://produkte/spezial.gd").make(job[1]))
	delivery.visible=carry
	runner.ease_hand(Vector4(.18,1.,.36,1.) if carry else Vector4(.24,1.09,.39,1.),dt)

var guard
func security(s,dt):
	if !s.get("security",0) or !s.get("guard_active",true):
		if guard: guard.hide()
		return
	if !guard:
		guard=Human.new()
		add_child(guard)
		guard.build(18)
		guard.fabric.set_shader_parameter("coat",Color("273b52"))
		Modell.put(guard,"Wachmarke")
	var entering=!guard.visible or !guard.has_meta("patrol")
	guard.show()
	var alert=s.time<s.get("safety_until",-1.)
	var stops=[Vector2(1.46,5.47),Vector2(1.2,.35),Vector2(-1.43,5.42),Vector2(-1.5,.4)]
	var index=int(s.time/12.)%stops.size()
	if alert: index=1
	var spot=stops[index]
	for j in stops.size():
		spot=stops[(index+j)%stops.size()]
		if routes.city.allowed(spot): break
	if !routes.city.allowed(spot):
		guard.hide()
		return
	if entering:
		guard.position=Vector3(spot.x,0,spot.y)
		guard.set_meta("patrol",true)
		plans[3]={}
		pace[3]=0.
	var before=guard.position
	follow(guard,3,spot,dt,1.12)
	var delta=guard.position-before
	var moving=delta.length_squared()>.000001
	guard.rotation.y=atan2(delta.x,delta.z) if moving else PI+.39*sin(s.time*.65)
	guard.position.y=0.
	guard.walk(dt,float(moving))
	guard.ease_hand(Vector4(-.1,1.33,.225,1.) if alert else Vector4.ZERO,dt)
