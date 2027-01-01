extends RefCounted

var TABLES = [Vector2(-4, 1.32), Vector2(4, 1.32), Vector2(-4, 4.37), Vector2(4, 4.37), Vector2(8, 1.32), Vector2(10.6, 1.32), Vector2(8, 4.37), Vector2(10.6, 4.37), Vector2(3, 7.23), Vector2(7, 7.23), Vector2(10, 7.23)]
var angles=[0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.]
const Leisure=preload("res://npc/tischzeit.gd")
var cards=[]
var dishes = []
var remains=[]
var meals=[]
var fruit_plates=preload("res://npc/fruchtteller.gd").new()
var designs=[]
var companions=preload("res://npc/begleitung.gd").new()
var paths = preload("res://npc/wege.gd").new()
func setup(city):
	paths.city = city
	var library=Node3D.new()
	library.hide()
	city.add_child(library)
	for id in 20:
		var template=preload("res://produkte/teller.gd").make(id)
		if template.get_child_count()>1:
			# Keep the porcelain saucer on the table.
			var vessel=Node3D.new()
			vessel.name="Vessel" if id in [0,1,16,17] else "Portion"
			template.add_child(vessel)
			for part in template.get_children().slice(1,-1):
				part.reparent(vessel,false)
		if id in [0,1]:
			var spoon=preload("res://npc/blender/loeffel.scn").instantiate()
			spoon.position=Vector3(0,.018,.083)
			template.add_child(spoon)
		library.add_child(template)
		designs.append(template)
	for i in 4:
		TABLES.append(Vector2.INF)
		angles.append(0.)
	for p in TABLES:
		var n = Node3D.new()
		city.add_child(n)
		# Fixed expansion and patio tables never pass through the furniture editor.
		if p.is_finite(): n.position=Vector3(p.x,top(p),p.y-.29)
		cards.append(Leisure.make(city,cards.size()))
		dishes.append(n)
		meals.append(null)
		var variants=[]
		for model in [preload("res://npc/atelier/teller.scn"),preload("res://npc/atelier/kaffee.scn"),preload("res://npc/atelier/shake.scn"),preload("res://npc/atelier/eis.scn")]:
			var used=model.instantiate()
			n.add_child(used)
			variants.append(used)
		remains.append(variants)
		n.visible = false
# The bistro tables on the terrace are a hand lower than the ones inside.
static func top(p): return .738 if p.y>7. and p.x<90. else .785

func reachable_table(j):
	if !is_instance_valid(paths.city): return true
	var seat=chair(j)
	if seat.x>90:
		if !paths.city.wing.stairs.visible: return false
		if paths.path([Vector2.ZERO,Vector2(10.96,-2.87)]).size()<2: return false
		var gate=seat-Vector2(0,.68).rotated(-angles[j])
		return paths.path([Vector2(110.82,-2.87),gate,seat],true).size()>1
	return paths.path([Vector2.ZERO,chair_gate(j),seat],true).size()>1

func record(s,item,origin=Vector2.ZERO,second=-1):
	if is_instance_valid(paths.city): paths.refresh(s,TABLES,angles)
	var seated_at=s.time+(3.8 if origin!=Vector2.ZERO else 0.)
	var seat = -1
	var occupied=s.get("sitting",{}).values()
	var index = ((s.sold+s.get("lost",0)) - 1) % 12
	var order=range(TABLES.size()).map(func(k): return posmod(index*3+k,TABLES.size()))
	# In the rain and in winter the tables on the street fill up last.
	if s.get("weather",0)==2 or floori((s.get("day",1)-1)/7.)%4==3:
		order=order.filter(func(j): return j not in [8,9,10])+[8,9,10].filter(func(j): return j in order)
	for j in order:
		if j >= 4 and j < 8 and !s.level: continue
		if not TABLES[j].is_finite(): continue
		if j in [8,9,10] and !s.terrace: continue
		if ("table%d"%j) in occupied: continue
		if s.tables[j] < 0 and reachable_table(j):
			seat = j
			# The way up to the gallery takes longer than nine seconds.
			if chair(j).x>90: seated_at=s.time+CLIMB
			s.tables[j] = seated_at
			if !s.has("table_orders"): s.table_orders={}
			s.table_orders[j]=[seated_at,item]
			if second>=0: companions.reserve(s,j,self,seated_at,second)
			break
	s.visits[index] = [seated_at, seat, item]
	# Keep the departure route stable if the table is moved after cleaning.
	if seat>=11: s.visits[index].append([chair(seat),angles[seat]])
	if origin!=Vector2.ZERO:
		if seat<11: s.visits[index].append([Vector2.ZERO,0.])
		s.visits[index].append(origin)
func tip(s):
	return 3 + s.skills[15] + s.bath.min()

func clean(s, j):
	if s.tables[j] < 0 or s.time - s.tables[j] < 23.0: return "Dieser Tisch ist noch nicht frei"
	s.tables[j] = -1.0
	s.get("table_orders",{}).erase(j)
	s.sales += tip(s)
	s.money += tip(s)
	s.cleared += 1
	return "Tisch %d frei   ·   %d € Trinkgeld" % [j + 1, tip(s)]
# Compress only the seated portion. Walking paths keep their original speed.
func visit_clock(age,j):
	if age<=9. or j<0: return age
	var length=9.+posmod(j*7,4)
	return 9.+(age-9.)*12./length if age<9.+length else age+12.-length

func update_dishes(s):
	paths.refresh(s,TABLES,angles)
	companions.sync(s,self)
	for j in dishes.size():
		var age=visit_clock(s.time-s.tables[j],j)
		fruit_plates.update(j,s,age,dishes[j],angles[j])
		var used=s.tables[j]>=0
		dishes[j].visible=used and age>=21.
		var item=-1
		var ticket=s.get("table_orders",{}).get(j,[])
		if used and ticket.size()==2 and ticket[0]==s.tables[j]:
			item=ticket[1]
		elif used and age>=9.:
			for visit in s.visits:
				if !visit.is_empty() and visit[1]==j and visit[0]==s.tables[j]:
					item=visit[2]
					break
		if dishes[j].visible:
			var kind=1 if item in [0,1] else (2 if item in [16,17] else 0)
			if item in [12,13]: kind=3
			dishes[j].rotation.y=angles[j]
			for k in remains[j].size(): remains[j][k].visible=k==kind
		if age<9. or age>=21.: item=-1
		Leisure.sync(cards[j],self,j,s,item>=0)
		if meals[j] and meals[j].get_meta("id")!=item:
			meals[j].queue_free()
			meals[j]=null
		if item<0: continue
		if !meals[j]:
			meals[j]=designs[item].duplicate(0)
			meals[j].set_meta("id",item)
			dishes[j].get_parent().add_child(meals[j])
		meals[j].position=dishes[j].position
		if item in [0,1,16,17]: meals[j].get_node("Vessel").transform=Transform3D.IDENTITY
		else:
			var portion=meals[j].get_node("Portion")
			var t=age-9.
			# One bite, a reading break, then finish the serving.
			var left=1.-.44*smoothstep(.58,.78,t)-.56*smoothstep(8.18,8.38,t)
			portion.visible=left>.001
			portion.scale=Vector3(maxf(.01,left),1.,.72+.28*left)
			portion.position.x=-.048*(1.-left)
		meals[j].rotation.y=angles[j]
func chair(j):
	return TABLES[j] - Vector2(0, 0.766).rotated(-angles[j])
func chair_gate(j):
	var seat=chair(j)
	var back=seat-Vector2(0,.68).rotated(-angles[j])
	if !is_instance_valid(paths.city) or paths.city.allowed(back): return back
	# On the terrace the window can occupy the space behind the chair.
	# Approach along the row, staying on the same side of the glass.
	for side in [-1,1]:
		var gate=seat+Vector2(side*1.04,0).rotated(-angles[j])
		if paths.city.allowed(gate) and paths.path([Vector2.ZERO,gate,seat],true).size()>1: return gate
	return back

func via(j):
	var seat = chair(j)
	if j in [8,9,10]: return [Vector2.ZERO, Vector2(1.34, 0.73), Vector2(0.59, 4.83), Vector2(0, 6.42), Vector2(0.38, 8.94), Vector2(seat.x - 1.18, 8.94), Vector2(seat.x - 1.18, seat.y), seat]
	var s = sign(seat.x)
	if j in [5, 7]: return [Vector2.ZERO, Vector2(1.55, 0.18), Vector2(5.76, 0.05), Vector2(9.26, - 0.12), Vector2(9.26, seat.y), seat]
	return [Vector2.ZERO, Vector2(1.5 * s, 0.22), Vector2((abs(seat.x) - 1.21) * s, 0.05), Vector2((abs(seat.x) - 1.21) * s, seat.y), seat]
# Share of the way after some seconds, with a soft first or last step.
# The arrival time stays the same.
const STEP=.55
static func glide(time,duration,start,stop):
	if duration<=2.*STEP: return clampf(time/maxf(.01,duration),0.,1.)
	time=clampf(time,0.,duration)
	var speed=1./(duration-.5*STEP*(int(start)+int(stop)))
	if start and time<STEP: return .5*speed*time*time/STEP
	if stop and time>duration-STEP:
		var rest=duration-time
		return 1.-.5*speed*rest*rest/STEP
	return speed*(time-(.5*STEP if start else 0.))

func on_path(points, t):
	var length = 0.0
	for i in range(1, points.size()): length += points[i - 1].distance_to(points[i])
	var progress = clampf(t, 0.0, 1.0) * length
	for i in range(1, points.size()):
		var side = points[i] - points[i - 1]
		if side.length_squared()<.000001: continue
		if progress <= side.length() or i == points.size() - 1:
			var direction=side.normalized()
			var t_seg=clampf(progress/side.length(),0.,1.)
			# Shorten strides on either side of a bend without changing arrival time.
			if i>1:
				var entry=(points[i-1]-points[i-2]).normalized()
				progress-=.32*minf(1.,1.-entry.dot(direction))*side.length()*t_seg*(1.-t_seg)*(1.-t_seg)
			if i+1<points.size():
				var departure=(points[i+1]-points[i]).normalized()
				progress+=.32*minf(1.,1.-departure.dot(direction))*side.length()*t_seg*t_seg*(1.-t_seg)
			return [points[i - 1] + direction * progress, atan2(side.x, side.y)]
		progress -= side.length()
	return [points.back(), 0.0]
const CLIMB=17.
# One steady pace for the café, the stairs and the gallery.
func upstairs_pose(age,seat,angle,origin):
	var approach=[Vector2.ZERO,Vector2(2,-.18),Vector2(4,-.53),Vector2(10.96,-.53),Vector2(10.96,-2.87)]
	if age<9 and origin!=Vector2.ZERO:
		approach=[origin,Vector2(0,origin.y)]+approach.slice(1)
	var top=[Vector2(110.82,-2.87),seat-Vector2(0,.68).rotated(-angle),seat]
	if age>=9 and age<21: return [seat,angle,0.,clampf(minf(age-9,21-age)*3,0.,1.)]
	var steps=[Vector2(10.96,-2.87),Vector2(12.75,-2.87),Vector2(12.75,2.28),Vector2(14.25,2.28),Vector2(14.25,-2.87),Vector2(10.82,-2.87)]
	var parts=[paths.path(approach),steps,paths.path(top,true)]
	var lengths=parts.map(length)
	var pause=GRAB if origin==Vector2.ZERO else 0.
	var t=glide(age+CLIMB-pause,9.+CLIMB-pause,true,true) if age<9 else 1.-glide(age-21.,CLIMB+8.,true,false)
	var walked=clampf(t,0.,1.)*(lengths[0]+lengths[1]+lengths[2])
	var part=0
	while part<2 and walked>lengths[part]:
		walked-=lengths[part]
		part+=1
	var step=on_path(parts[part],walked/maxf(.01,lengths[part]))
	# The upper flight belongs to the gallery floor.
	if part==1 and (step[0].x>=13.5 or walked>13.): step[0].x+=100.
	return [step[0],step[1]+(PI if age>=21 else 0.),1.,0.]

const PACE=1.6
# Take the order from the counter before walking off.
const GRAB=.45
# The street lanes belong to the arrivals in viertel.gd.
var plan_data=load("res://spielsystem/viertel.gd").get_script_constant_map()
var lines=plan_data.get("LINES",[])
var walk_speed=plan_data.get("WALK",1.5)

static func length(line):
	var total=0.
	for i in range(1,line.size()): total+=line[i-1].distance_to(line[i])
	return total

# Position and heading after walking the given distance along a line.
static func along(line,distance):
	for i in range(1,line.size()):
		var side=line[i]-line[i-1]
		if distance<side.length(): return [line[i-1]+side.normalized()*distance,atan2(side.x,side.y)]
		distance-=side.length()
	return [line.back(),0.]

# Took the order away and still walks home with it. Guests who gave up
# waiting carry a marker in their visit and leave with empty hands.
func homeward(s,i):
	var visit=s.visits[i]
	if visit.is_empty() or visit[1]>=0 or visit.size()>5: return false
	var since=s.time-visit[0]-6.
	if since< -6.: return false
	if since<0.: return true
	var trip=s.get("travel",{}).get(i,[])
	if rides(trip) and transit():
		var wait=back_at_kerb(s,i)
		if !is_finite(wait): return false
		return bus_board(s,wait)<.8 if trip[2]<0 else wait<30.
	if !trip.is_empty(): return since<40.
	if s.get("coming",{}).has(i) and s.minute<1200.:
		var back=outside(s,i)
		if back.size()==4 and back[0].x<17. and back[0].x>= -2.2-since*1.4: return false
	return since*1.4<(length(shop_way(i)) if shops.has(i) else 68.)

# Some guests go on into a shop next door instead of walking out of sight.
var shops=plan_data.get("SHOPS",{})
func shop_way(i):
	var door=lines[shops[i]][0]
	return [Vector2(-2.2,7.71),Vector2(door.x,7.71),door]

# The shop floor lies one step above the pavement.
func threshold(step):
	if step[0].y>6.8 or step[0].x> -20.: return [step[0],step[1],1.,0.]
	return [step[0],step[1],1.,0.,false,[.1*smoothstep(6.8,6.45,step[0].y),1.]]

# Guests who come by car or bus. They ride along, get out over the kerb and
# take the same way back.
static func rides(trip): return !trip.is_empty() and (trip[2]>=0 or trip[0].y>10.)

func transit():
	var city=paths.city
	if !is_instance_valid(city) or city.get("transit")==null or !city.transit.has_method("passenger"): return null
	return city.transit

const STAND=10.0
func curb(trip):
	if trip[2]<0: return Vector2(trip[0].x,9.62)
	var x=transit().passenger(trip[2],50.)[0].x
	for z in [9.,9.2,9.4,9.6]:
		if paths.city.allowed(Vector2(x,z)): return Vector2(x,z)
	return trip[0]

# Seconds from the stop of the vehicle to the first free step on the pavement.
func alighting(trip): return .33 if trip[2]<0 else 1.95+(STAND-curb(trip).y)/1.4

# Height of the bus floor, the folding step and the road along the way out.
static func bus_step(z):
	var age=(10.22-z)/1.83
	return .27*(1.-smoothstep(.06,.32,age))+.14*(1.-smoothstep(-.28,-.04,age))

func in_car(s,trip):
	var left=s.get("parking_until",[0.,0.,0.,0.])[trip[2]]-s.time
	var seat=transit().passenger(trip[2],left)
	return [seat[0],seat[1],0.,1.,left<=0.,[seat[2]-.41,.88]]

func alight(s,trip):
	var age=s.time-trip[1]
	var spot=curb(trip)
	if trip[2]<0:
		if age<-.41: return [Vector2(spot.x,10.97),PI,0.,0.,true]
		var z=maxf(spot.y,10.22-1.83*age)
		return [Vector2(spot.x,z),PI,float(z>spot.y),0.,false,[bus_step(z),1.]]
	if age<0.: return in_car(s,trip)
	if age<1.95:
		var seat=in_car(s,trip)
		return step_out(seat,smoothstep(.35,1.15,age),smoothstep(1.05,1.95,age))
	return [Vector2(spot.x,maxf(spot.y,STAND-(age-1.95)*1.4)),PI,float(age<alighting(trip)),0.]

# Turn on the seat towards the door, then stand up and out of the car.
func step_out(seat,turn,rise):
	var z=lerpf(seat[0].y-.12*turn,STAND,rise)
	return [Vector2(seat[0].x,z),lerp_angle(seat[1],PI,turn),0.,1.-rise,false,[seat[5][0]*(1.-rise),lerpf(.88,1.,rise)]]

# Seconds since the guest is back at the kerb, or INF while there is no way back.
func back_at_kerb(s,i):
	var trip=s.get("travel",{}).get(i,[])
	var visit=s.visits[i]
	if !rides(trip) or visit.is_empty() or trip[1]>visit[0]: return INF
	var loft=visit.size()>3 and visit[3][0].x>90
	var since=visit_clock(s.time-visit[0],visit[1])-(52. if loft else (29. if visit[1]>=0 else 6.))
	return since-maxf(2.,(absf(trip[0].x+2.2)+2.)/1.35)

# Seconds since getting into the bus. Its doors are free for new riders once
# everybody has left it.
func bus_board(s,wait):
	var period=60. if s.get("district",0)&64 else 90.
	var arrived=s.time-wait
	var opening=floorf(arrived/period)*period+12.2
	if arrived+.3>opening+1.6: opening+=period
	return s.time-maxf(opening,arrived+.3)

func board(s,trip,wait):
	var spot=curb(trip)
	if trip[2]<0:
		var u=bus_board(s,wait)/.8
		var z=lerpf(spot.y,10.97,clampf(u,0.,1.))
		return [Vector2(spot.x,z),0.,float(u>0. and u<1.),0.,u>=1.,[bus_step(z) if u>0. else 0.,1.]]
	var seat=in_car(s,trip)
	if wait<1.05: return [Vector2(spot.x,lerpf(spot.y,STAND,clampf((wait-.3)/.75,0.,1.))),0.,float(wait>.3),0.,seat[4]]
	if wait<1.7: return [Vector2(spot.x,STAND),lerp_angle(0.,-PI,smoothstep(1.05,1.65,wait)),0.,0.,seat[4]]
	if wait<3.2:
		var pose=step_out(seat,1.-smoothstep(2.4,3.1,wait),1.-smoothstep(1.7,2.5,wait))
		pose[4]=seat[4]
		return pose
	return seat

# How far the front door of a parked car is open.
func car_door(s,bay):
	var key=-1
	for i in s.get("travel",{}):
		if s.travel[i][2]==bay and (key<0 or s.travel[i][1]>s.travel[key][1]): key=i
	if key<0: return 0.
	var age=s.time-s.travel[key][1]
	var open=smoothstep(0.,.55,age)*(1.-smoothstep(2.6,3.2,age))
	var wait=back_at_kerb(s,key)
	if is_finite(wait): open=maxf(open,smoothstep(0.,.5,wait)*(1.-smoothstep(3.05,3.6,wait)))
	return open

# On the way to the waiting spot, or already standing there.
func outside(s,i):
	var trip=s.get("travel",{}).get(i,[])
	if rides(trip):
		return alight(s,trip) if transit() else [trip[0],0.,0.,0.,s.time<trip[1]]
	var coming=s.get("coming",{}).get(i,[])
	if lines.is_empty(): return [trip[0] if !trip.is_empty() else Vector2(0,6.65),0.,0.,0.]
	var line=lines[i%4 if coming.is_empty() else coming[1]]
	if !coming.is_empty():
		if s.time<coming[0]: return [line[0],0.,0.,0.,true]
		var distance=(s.time-coming[0])*walk_speed
		# Slow down over the last step before the waiting spot.
		var brake=walk_speed*STEP
		var late=distance-length(line)+.5*brake
		if late<brake:
			if late>0.: distance-=.5*late*late/brake
			return threshold(along(line,distance))
	# Look at the café while waiting.
	var view=Vector2(0,5.5)-line.back()
	return [line.back(),atan2(view.x,view.y),0.,0.]

# When the guest stands at the kerb or at the waiting spot.
func reached(s,i):
	var trip=s.get("travel",{}).get(i,[])
	if rides(trip) and transit()!=null: return trip[1]+alighting(trip)
	var coming=s.get("coming",{}).get(i,[])
	if coming.is_empty() or lines.is_empty(): return -INF
	return coming[0]+length(lines[coming[1]])/walk_speed+STEP*.5

# Finish the walk exactly at the order time, starting from the waiting spot.
func enter(s,i,arrival,target,heading):
	# Whoever is still on the street when the turn comes walks up first.
	var ready=reached(s,i)
	if s.time<ready or arrival-ready<1.5: return outside(s,i)
	if s.time>=arrival: return [target,heading,0.,0.]
	var place=outside(s,i)
	var spot=place[0]
	var trip=s.get("travel",{}).get(i,[])
	var ride=rides(trip) and transit()!=null
	if !trip.is_empty(): spot=curb(trip) if ride else trip[0]
	var route=paths.path([spot,Vector2(0,6.65)]).duplicate()
	if route.size()<2: return place
	var inside=paths.path([Vector2(0,6.65),target])
	if inside.size()<2: return place
	route.append_array(inside.slice(1))
	# Walk a little faster if the order is due soon.
	var duration=minf(length(route)/PACE,arrival-ready)
	if arrival-s.time>duration: return place
	var step=on_path(route,glide(duration-(arrival-s.time),duration,true,true))
	return [step[0],step[1],1.,0.]

# Height above the ground and size, kept from the last pose.
var places={}
func ride_place(i): return places.get(i,[0.,1.])

func pose(s,i,clock):
	var result=stance(s,i,clock)
	if result.size()>5: places[i]=result[5]
	else: places.erase(i)
	return result

func stance(s, i, clock):
	var slot = posmod(i - (s.sold+s.get("lost",0)), 12)
	var z = s.time - s.last
	var queued=slot<4 and preload("res://spielsystem/lounge.gd").item(s,slot)>=0
	var arrival=s.arrive+slot
	var trip=s.get("travel",{}).get(i,[])
	# Coming on foot this time, but still on the way home in the car or bus.
	var next=s.get("coming",{}).get(i,[])
	if next.size()>2 and s.time<next[0]: trip=next[2]
	if queued and s.open:
		var lounge=preload("res://spielsystem/lounge.gd")
		var station=lounge.active(s,slot)
		if !station.is_empty():
			return enter(s,i,arrival,lounge.customer(station),PI+station[2]*PI/2.)
		var counter=s.get("fixtures",{}).get(11,[Vector2(-.4,-1)])[0]
		var second=s.get("interior",0)&1 and lounge.second_till(s)
		var point=s.get("fixtures",{}).get(19,[counter+Vector2(2.8,0)])[0]-Vector2(.75,-1.03) if second else counter+Vector2(.4,1.03)
		return enter(s,i,arrival,point,PI)
	var visit = s.visits[i]
	if !visit.is_empty():
		var age = s.time - visit[0]
		var j = visit[1]
		age=visit_clock(age,j)
		var origin=visit[4] if visit.size()>4 else Vector2.ZERO
		var loft=visit.size()>3 and visit[3][0].x>90
		if origin!=Vector2.ZERO and !loft:
			if age<0.:
				var pickup=on_path(paths.path([origin,Vector2(0,origin.y),Vector2.ZERO]),(age+3.8)/3.5)
				return [pickup[0],pickup[1],1. if age<-.3 else 0.,0.]
			origin=Vector2.ZERO
		if origin==Vector2.ZERO and age>=(-CLIMB if loft else 0.) and age<(-CLIMB if loft else 0.)+GRAB: return [Vector2.ZERO,PI,0.,0.]
		var path = []
		var exit_path = [Vector2.ZERO, Vector2(-1.6, 0.81), Vector2( - 0.59, 5.53), Vector2( - 0.42, 6.66), Vector2(-2.2, 7.71)]
		var left=21.+CLIMB+8. if loft else 29.
		if j >= 0 and age < left:
			if visit.size()>3 and visit[3][0].x>90:
				return upstairs_pose(age,visit[3][0],visit[3][1],origin)
			if !TABLES[j].is_finite() or TABLES[j].x>90:
				return [Vector2(-2.2,7.71),-PI/2,1.,0.]
			path = via(j)
			var gate=chair_gate(j)
			var approach=paths.path([path.front(),gate,path.back()],true)
			if approach.size()==1:
				# Never snap into an inaccessible chair when the walk timer expires.
				var fallback=paths.path(exit_path)
				var step=on_path(fallback,glide(age-GRAB,6.-GRAB,true,false))
				return [step[0],step[1],1. if age<6. and fallback.size()>1 else 0.,0.]
			var duration = 8.5 if j >= 4 else 4.8
			if age < duration:
				var entry = on_path(approach,glide(age-GRAB,duration-GRAB,true,true))
				return [entry[0], entry[1], 1.0, 0.0]
			if age < 21.0:
				return [chair(j), angles[j], 0.0, clampf(minf((age-duration)*2.,(21.-age)*1.7), 0.0, 1.0)]
			path.reverse()
			if j < 8 or j>=11:
				path.pop_back()
				path.append(Vector2(1.58 * sign(TABLES[j].x), 3.2))
				path.append(Vector2(0.0, 6.65))
			else: path.resize(4)
			path.append(Vector2(-2.2, 7.71))
			path.reverse()
			path.insert(path.size()-1,chair_gate(j))
			path = paths.path(path,true).duplicate()
			if path.size()==1: return [chair(j),angles[j],0.,1.]
			path.reverse()
			var leaving = on_path(path,glide(age-21.,8.,true,false))
			return [leaving[0], leaving[1], 1.0, 0.0]
		if j < 0 and age < 6:
			if origin!=Vector2.ZERO: exit_path=[origin,Vector2(0,origin.y),Vector2(0,6.65),Vector2(-2.2,7.71)]
			var exit = on_path(paths.path(exit_path),glide(age-GRAB,6.-GRAB,true,false) if origin==Vector2.ZERO else age/6.)
			return [exit[0], exit[1], 1.0, 0.0]
		# The stair return ends at the counter. Walk to the pavement before
		# switching to the street loop, just like guests on the ground floor.
		if loft and age<left+6.:
			var exit=on_path(paths.path(exit_path),(age-left)/6.)
			return [exit[0],exit[1],1.,0.]
		var since = age - (left+6. if loft else (left if j >= 0 else 6.0))
		if rides(trip):
			var ride=transit()!=null
			# Already on the way to the next visit.
			if ride and trip[1]>visit[0]: return outside(s,i)
			var back=paths.path([Vector2(-2.2,7.71),curb(trip) if ride else trip[0]])
			var duration=maxf(2.,(absf(trip[0].x+2.2)+2.)/1.35)
			if back.size()<2: return [Vector2(-2.2,7.71),0.,0.,0.]
			if since<duration:
				var step=on_path(back,glide(since,duration,false,true))
				return [step[0],step[1],1.,0.]
			var wait=since-duration
			if ride: return board(s,trip,wait)
			var period=60. if s.get("district",0)&64 else 90.
			var phase=fposmod(s.time-wait,period)
			var boarding=trip[2]>=0 or phase<11. or phase+wait>=period
			return [trip[0],0.,0.,0.,boarding and wait>=.5]
		# Walk home along the pavement and out of sight at the end of the street.
		var far=since*1.4
		if shops.has(i):
			if far<length(shop_way(i)):
				return threshold(along(shop_way(i),far))
			return outside(s,i) if s.get("coming",{}).has(i) and s.minute<1200. else [lines[shops[i]][0],0.,0.,0.,true]
		var home=-2.2-far
		# Expected again already: turn round where both ways meet.
		var back=outside(s,i) if s.get("coming",{}).has(i) and s.minute<1200. else []
		var met=back.size()==4 and back[0].x<17. and back[0].x>=home
		if far<68. and !met: return [Vector2(home,7.71),-PI*.5,1.,0.]
	if (s.get("coming",{}).has(i) or (visit.is_empty() and trip.size()==3 and slot<=6)) and s.minute<1200.: return outside(s,i)
	if slot==0 and s.minute<1200.: return outside(s,i)
	return [Vector2(-48,7.71),0.,0.,0.,true]

# People who only pass by. They keep to the pavement opposite the café and
# leave through the town gate or below the railway, out of the player's reach.
# Those next to the shops stop twice on their way and look into a window.
const STROLL=1.17
const LINGER=10.5
const WINDOWS=[[45.3,-14.4],[-4.6,-28.9],[45.3,-26.3],[-2.4,-19.2],[-14.4,-40.4]]
func passer(i,clock):
	var spot=floori(i/2.)
	if i%2: return [Vector2(wrapf(clock*STROLL+spot*(142./5.),-71.,71.),19.8),PI*.5,1.,0.]
	var round=142./STROLL+2.*LINGER
	var t=fposmod(clock+spot*round/5.,round)
	var x=71.-t*STROLL
	for at in WINDOWS[spot]:
		if x>=at: break
		var rest=at-x-LINGER*STROLL
		if rest<0.: return [Vector2(at,21.38),0.,0.,0.]
		x+=LINGER*STROLL
	# A flat curve off the lane and back on, no corner.
	var z=20.35
	var drift=0.
	for at in WINDOWS[spot]:
		var near=1.-absf(x-at)/2.1
		if near<=0.: continue
		z+=1.03*smoothstep(0.,1.,near)
		drift=1.03*6.*near*(1.-near)/2.1*(1. if x>at else -1.)
	return [Vector2(x,z),atan2(-1.,drift),1.,0.]

# A sale can call a guest forward early, or free a till at once. Let the body
# walk there at a brisk pace instead of jumping to the timetable.
var chase={}
func follow(i,from,goal,dt):
	if goal.size()>5: return goal
	var gap=from.distance_to(goal[0])
	if gap<=maxf(.12,dt*2.6):
		chase.erase(i)
		return goal
	if dt<=0. or (from.x>90)!=(goal[0].x>90) or gap>30.: return goal
	var plan=chase.get(i,[])
	if plan.is_empty() or plan[1].distance_to(goal[0])>.3 or plan[2]+dt*2.3>=length(plan[0]):
		var way=paths.solve([from,goal[0]],goal[3]>0.)
		if way.size()<2:
			chase.erase(i)
			# The open pavement needs no planner.
			var street=from.x<-2. and goal[0].x<-2. and minf(from.y,goal[0].y)>6.4 and maxf(from.y,goal[0].y)<9.4
			if gap>1.2 and !street: return goal
			# Too close to furniture for the planner. Close the short gap directly.
			var near=from.move_toward(goal[0],dt*2.3)
			return [near,atan2(goal[0].x-from.x,goal[0].y-from.y),1.,0.]
		plan=[way,goal[0],0.]
		chase[i]=plan
	plan[2]+=dt*2.3
	if plan[2]>=length(plan[0]):
		chase.erase(i)
		return goal
	var step=along(plan[0],plan[2])
	return [step[0],step[1],1.,0.]
