extends RefCounted

# Seat IDs stay stable while furniture is moved. Coordinates use the game's
# floor plan, including the offset of the upstairs room.
static func seats(g):
	var s=g.state
	var result={}
	if s.get("winter",{}).get("fit",0)&32 and s.projects[1]:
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
		if key in g.state.get("sitting",{}).values(): continue
		var offset=options[key][0]-g.pos
		var distance=offset.length()
		if distance>1.85: continue
		var score=offset.normalized().dot(aim)-.14*distance
		if score>best and reachable(g,g.pos,options[key][0]):
			result=key
			best=score
	return result
