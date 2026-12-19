extends RefCounted

const Plan=preload("res://ausbau/ausbau.gd")
const Stairs=Plan.Stairs
const GRAVITY=25.
const TAKEOFF=7.9
const COUNTER=Rect2(-4.44,-1.67,8.08,1.34)

# Height above the local floor. A negative value denotes solid architecture.
static func surface(city,p):
	if COUNTER.has_point(p): return -1.
	if city.allowed(p): return 0.
	if p.x< -90 or city.doors.blocked(p): return -1.
	if city.wing.stairs.visible and Stairs.inside(p):
		if absf(Stairs.local_x(p)-Stairs.MID)<=.215 and p.y>=Stairs.START and p.y<=Stairs.END+.18: return 1.04
		return -1.
	if p.x>90:
		if !city.wing.gallery.visible or !Plan.allowed_up(p): return -1.
	elif p.y< -4.7 or absf(p.y-6.)<.29: return -1.
	elif p.y<6. and (p.x<=-5.7 or p.x>=(5.7 if city.divider.visible else 11.7)): return -1.
	if city.wing.blocked(p): return 1.18
	if city.wing.right.visible and Rect2(6.32,-.69,4.27,.94).has_point(p): return 1.09
	if city.terrace.visible and absf(p.y-7.23)<1.26:
		for x in [3.,7.,10.]:
			if absf(p.x-x)<.8: return .84
	for rect in city.extra_bounds:
		if rect.has_point(p): return .88
	for obj in city.objects:
		if obj.get_meta("placed",false) and p.distance_squared_to(Vector2(obj.position.x,obj.position.z))<.32: return 1.05
	for node in city.furnishings:
		var centre=node.get_meta("centre",Vector2.INF)
		var span=node.get_meta("span",Vector2(.8,1.305))
		var delta=(p-centre).abs()
		if delta.x<=span.x and delta.y<=span.y: return .84
	for rect in city.walls:
		if !rect.has_point(p): continue
		# Fixed café tables, benches, street planters and low barriers.
		if rect.size.is_equal_approx(Vector2(1.6,2.61)): return .84
		if rect.size.is_equal_approx(Vector2(2.42,1.04)): return .87
		if rect.size.is_equal_approx(Vector2(3.03,1.88)): return .68
		if rect.size.is_equal_approx(Vector2(.99,.99)): return 1.
	return -1.

static func move_axis(g,d):
	if d==Vector2.ZERO: return
	var old=g.pos
	var q=old+d
	var airborne=g.jump_height>0 or g.jump_speed>0
	if !airborne:
		g.pos=Stairs.move_step(g.city,old,d)
		return
	if g.city.wing.stairs.visible and Stairs.inside(q):
		var x=Stairs.local_x(q)
		if q.y>Stairs.END+.18:
			if old.x<90 and x>=Stairs.MID: q.x+=100.
			elif old.x>90 and x<Stairs.MID: q.x-=100.
		elif q.y>=Stairs.START:
			# Crossing the centre handrails changes the floor coordinate range.
			if old.x>90 and x<Stairs.MID and Stairs.local_x(old)>=Stairs.MID: q.x-=100.
			elif old.x<90 and x>=Stairs.MID and Stairs.local_x(old)<Stairs.MID: q.x+=100.
	var floor_height=surface(g.city,q)
	if floor_height<0: return
	var height=g.jump_height+Plan.world(old).y-Plan.world(q).y
	if height+.001<floor_height and floor_height>0: return
	if absf(q.x-old.x)>90. and height<0: return
	g.pos=q
	g.jump_height=maxf(0.,height)

static func step(g,dt):
	if g.jump_height==0 and g.jump_speed==0: return
	var floor_height=maxf(0.,surface(g.city,g.pos))
	g.jump_height+=g.jump_speed*dt-GRAVITY*.5*dt*dt
	g.jump_speed-=GRAVITY*dt
	if g.jump_speed<=0 and g.jump_height<=floor_height:
		g.jump_height=floor_height
		g.jump_speed=0.
