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
		if p.is_finite(): n.position=Vector3(p.x,.785,p.y-.29)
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
	for k in TABLES.size():
		var j = posmod(index * 3 + k, TABLES.size())
		if j >= 4 and j < 8 and !s.level: continue
		if not TABLES[j].is_finite(): continue
		if j in [8,9,10] and !s.terrace: continue
		if ("table%d"%j) in occupied: continue
		if s.tables[j] < 0 and reachable_table(j):
			seat = j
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
func upstairs_pose(age,seat,angle,origin):
	var approach=[Vector2.ZERO,Vector2(2,-.18),Vector2(4,-.53),Vector2(10.96,-.53),Vector2(10.96,-2.87)]
	if age<9 and origin!=Vector2.ZERO:
		approach=[origin,Vector2(0,origin.y)]+approach
	var top=[Vector2(110.82,-2.87),seat-Vector2(0,.68).rotated(-angle),seat]
	if age>=9 and age<21: return [seat,angle,0.,clampf(minf(age-9,21-age)*3,0.,1.)]
	var t=age if age<9 else (29-age)*9./8.
	var step
	if t<3.:
		step=on_path(paths.path(approach),t/3.)
	elif t<6.:
		step=on_path([Vector2(10.96,-2.87),Vector2(12.75,-2.87),Vector2(12.75,2.28),Vector2(14.25,2.28),Vector2(14.25,-2.87),Vector2(10.82,-2.87)],(t-3.)/3.)
		if step[0].x>=13.5 or step[0].y< -2.8 and t>5.: step[0].x+=100.
	else:
		step=on_path(paths.path(top,true),(t-6.)/3.)
	return [step[0],step[1]+(PI if age>=21 else 0.),1.,0.]

func pose(s, i, clock):
	var slot = posmod(i - (s.sold+s.get("lost",0)), 12)
	var z = s.time - s.last
	var queued=slot<4 and preload("res://spielsystem/lounge.gd").item(s,slot)>=0
	var arrival=s.arrive+slot
	var trip=s.get("travel",{}).get(i,[])
	if slot==0 and s.open and !trip.is_empty() and s.time<trip[1]:
		return [trip[0],0.,0.,0.,true]
	if slot==0 and s.open and !trip.is_empty() and s.time>=trip[1] and arrival-s.time>5.:
		var route=paths.path([trip[0],Vector2(0,6.65)])
		var step=on_path(route,(s.time-trip[1])/maxf(.1,arrival-5.-trip[1]))
		return [step[0],step[1],1.,0.]
	if queued and s.open and arrival-s.time<=5.:
		var station=preload("res://spielsystem/lounge.gd").active(s,slot)
		if !station.is_empty():
			var spot=preload("res://spielsystem/lounge.gd").customer(station)
			var approach=paths.path([Vector2(0,6.65),Vector2(0,spot.y),spot])
			if approach.size()==1: return [approach.front(),PI,0.,0.]
			if s.time>=arrival: return [spot,PI+station[2]*PI/2.,0.,0.]
			var route=on_path(approach,1.-(arrival-s.time)/5.)
			return [route[0],route[1],1.,0.]
		var counter=s.get("fixtures",{}).get(11,[Vector2(-.4,-1)])[0]
		var second=s.get("interior",0)&1 and preload("res://spielsystem/lounge.gd").second_till(s)
		var point=s.get("fixtures",{}).get(19,[counter+Vector2(2.8,0)])[0]-Vector2(.75,-1.03) if second else counter+Vector2(.4,1.03)
		var approach=paths.path([Vector2(0,6.65),point])
		var step=on_path(approach,1.-(arrival-s.time)/5.)
		return [step[0],step[1],1. if s.time<arrival else 0.,0.]
	var visit = s.visits[i]
	if !visit.is_empty():
		var age = s.time - visit[0]
		var j = visit[1]
		age=visit_clock(age,j)
		var origin=visit[4] if visit.size()>4 else Vector2.ZERO
		if origin!=Vector2.ZERO:
			if age<0.:
				var pickup=on_path(paths.path([origin,Vector2(0,origin.y),Vector2.ZERO]),(age+3.8)/3.5)
				return [pickup[0],pickup[1],1. if age<-.3 else 0.,0.]
			origin=Vector2.ZERO
		var path = []
		var exit_path = [Vector2.ZERO, Vector2(-1.6, 0.81), Vector2( - 0.59, 5.53), Vector2( - 0.42, 6.66), Vector2(-2.2, 7.71)]
		if j >= 0 and age < 29.0:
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
				var step=on_path(fallback,age/6.)
				return [step[0],step[1],1. if age<6. and fallback.size()>1 else 0.,0.]
			var duration = 8.5 if j >= 4 else 4.8
			if age < duration:
				var entry = on_path(approach, age / duration)
				return [entry[0], entry[1], 1.0, 0.0]
			if age < 21.0:
				return [chair(j), angles[j], 0.0, clampf(minf(age - duration, 21.0 - age) * 2.8, 0.0, 1.0)]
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
			var leaving = on_path(path, (age - 21.0) / 8.0)
			return [leaving[0], leaving[1], 1.0, 0.0]
		if j < 0 and age < 6:
			if origin!=Vector2.ZERO: exit_path=[origin,Vector2(0,origin.y),Vector2(0,6.65),Vector2(-2.2,7.71)]
			var exit = on_path(paths.path(exit_path), age / 6.0)
			return [exit[0], exit[1], 1.0, 0.0]
		# The stair return ends at the counter. Walk to the pavement before
		# switching to the street loop, just like guests on the ground floor.
		var loft=visit.size()>3 and visit[3][0].x>90
		if loft and age<35.:
			var exit=on_path(paths.path(exit_path),(age-29.)/6.)
			return [exit[0],exit[1],1.,0.]
		var since = age - (35. if loft else (29.0 if j >= 0 else 6.0))
		if !trip.is_empty():
			var destination=trip[0] if trip[0].y>9. else Vector2(trip[0].x,9.82)
			var back=paths.path([Vector2(-2.2,7.71),destination])
			var duration=maxf(2.,(absf(trip[0].x+2.2)+2.)/1.35)
			if back.size()<2: return [Vector2(-2.2,7.71),0.,0.,0.]
			if since<duration:
				var step=on_path(back,since/duration)
				return [step[0],step[1],1.,0.]
		# Continue from the destination, never jump back to the café door.
			if since<duration+34. or trip[2]>=0 or trip[0].y>10.:
				var wait=since-duration
				if trip[2]>=0 or trip[0].y>10.:
					var period=60. if s.get("district",0)&64 else 90.
					var phase=fposmod(s.time-wait,period)
					var boarding=trip[2]>=0 or phase<11. or phase+wait>=period
					return [trip[0],0.,0.,0.,boarding and wait>=.5]
				var direction=signf(trip[0].x)
				return [destination+Vector2(direction*wait*1.23,0),direction*PI*.5,1.,0.]
			return [trip[0],0.,0.,0.,true]
		if since < 26:
			# Stay on the inside of the bus shelter and clear the recycling bin.
			return [Vector2(-2.2 - since * 1.23, 7.71), - PI * 0.5, 1.0, 0.0]
	var direction = 1 if i % 2 else -1
	# Keep opposing pedestrian traffic on separate pavements, outside the
	# terrace, tree pits and transit shelters (including the upgraded district).
	var x=wrapf(clock*1.17+floori(i/2.)*(82./6.),-41.,41.)*direction
	var lane=20.19 if direction>0 else 9.82
	return [Vector2(x,lane),direction*PI*.5,1.,0.]
