extends RefCounted

# Seat IDs stay stable while furniture is moved. Coordinates use the game's
# floor plan, including the offset of the upstairs room.
static func seats(g):
	var s=g.state
	var result={}
	if s.get("winter",{}).get("fit",0)&32 and s.projects[1]:
		var salon=g.city.wing.salon
		if salon.get("placements")!=null:
			# The two outer chairs belong to the reading guests.
			for side in [-1,1]:
				var place=salon.placements[1 if side<0 else 2]
				result["salon%d"%side]=[place[0],place[1]*PI/2.]
		else:
			for side in [-1,1]: result["salon%d"%side]=[Vector2(100.+side*2.07,-11.19),0.]
	for j in g.guests.TABLES.size():
		var p=g.guests.TABLES[j]
		if !p.is_finite(): continue
		if j>=4 and j<8 and !s.level: continue
		if j>=8 and j<11 and !s.terrace: continue
		var party=s.get("parties",{}).get(j,[])
		var angle=g.guests.angles[j]
		var offset=g.guests.chair(j)-p
		if s.tables[j]<0:
			result["table%d"%j]=[p+offset,angle+PI]
		if party.is_empty() or s.time-party[0]>=22.: result["other%d"%j]=[p-offset,angle]
	for k in s.extra.size():
		var piece=s.extra[k]
		if piece[1]==null or piece[0] not in [7,15,16,18]: continue
		var angle=piece[2]*PI/2.
		var count=3 if piece[0]==16 else (2 if piece[0]==15 else 1)
		for i in count:
			var local=Vector2((i-(count-1)*.5)*.643,-.273 if count==3 else .042)
			result["seat%d-%d"%[k,i]]=[piece[1]+local.rotated(-angle),angle+PI]
	# Use the actual display positions and the same scale as the showroom.
	if g.shops:
		for item in g.shops.displays:
			var kind=item[1]
			if kind not in [7,15,16,18]: continue
			var count={7:1,15:2,16:3,18:1}[kind]
			var scale_factor=.93/1.19 if kind==16 else 1.
			for i in count:
				var offset=Vector2((i-(count-1)*.5)*.643,-.273 if count==3 else .042)
				result["probe%d-%d"%[kind,i]]=[item[0]-offset*scale_factor,0.,.097-.45*(1.-scale_factor),kind,item[0]]
	return result

static func can_try(g,origin,seat):
	if origin.distance_to(seat[0])>2. or !g.shops.clear(origin): return false
	var delta=origin-seat[4]
	# Approach from the aisle in front, never across a neighbouring plinth.
	return delta.y<-.78 and absf(delta.x)<1.07 and absf(origin.x-seat[0].x)<.82

static func trial(g):
	if g.target!=-11 or g.shops.counter>=0 or g.shops.selected not in [7,15,16,18]: return ""
	var options=seats(g)
	var best=INF
	var result=""
	for key in options:
		var seat=options[key]
		if seat.size()<5 or seat[3]!=g.shops.selected or key in g.state.sitting.values(): continue
		var distance=g.pos.distance_squared_to(seat[0])
		if distance<best and can_try(g,g.pos,seat):
			result=key
			best=distance
	return result

# Ignore the chair itself, but never reach through a wall or shop window.
static func reachable(g,origin,seat):
	var distance=origin.distance_to(seat)
	if distance>2.: return false
	var steps=maxi(1,ceili(distance/.08))
	for i in range(1,steps):
		var point=origin.lerp(seat,float(i)/steps)
		if seat.x>90. and seat.y< -10. and g.city.wing.salon.has_method("seat_path"):
			if !g.city.wing.gallery.visible or !g.city.wing.salon.seat_path(point,seat): return false
		elif !g.city.allowed(point,.99): return false
	return true

static func focus(g,aim,best):
	var result=""
	var options=seats(g)
	for key in options:
		if key.begins_with("probe"): continue
		if key in g.state.get("sitting",{}).values(): continue
		var offset=options[key][0]-g.pos
		var distance=offset.length()
		if distance>1.85: continue
		var score=offset.normalized().dot(aim)-.14*distance
		if score>best and reachable(g,g.pos,options[key][0]):
			result=key
			best=score
	return result

static func dining_seat(key):
	return key.begins_with("table") or key.begins_with("other")

static func points_at_menu(g,aim):
	if g.pitch>-.24: return false
	for center in g.guests.TABLES:
		if !center.is_finite(): continue
		var distance=g.pos.distance_to(center)
		if distance>1.82 or distance<.1: continue
		var delta=center-g.pos
		if delta.dot(aim)<=0 or absf(delta.cross(aim))>.39: continue
		if absf(.85+tan(g.pitch)*delta.dot(aim))>.46: continue
		# Stop at the near edge so the table itself does not obstruct the card.
		if reachable(g,g.pos,center-delta.normalized()*.58): return true
	return false
