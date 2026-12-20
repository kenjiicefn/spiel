extends RefCounted

# A complaint belongs to a visit. Two people on the same table still cause one complaint.
static func check(g,s):
	if !g.host: return
	if g.jump_speed==0 and g.jump_height>.75:
		contact(g,s,g.pos,g.jump_height)
	if !g.online: return
	for peer in g.poses:
		if peer==1 or s.sitting.has(peer): continue
		var pose=g.poses[peer]
		if pose.size()>=3 and pose[2]>.75: contact(g,s,pose[0],pose[2])

static func contact(g,s,point,height):
	if !point.is_finite() or !is_finite(height): return
	for visit in s.visits:
		if visit.is_empty(): continue
		var j=visit[1]
		if j<0 or j>=g.guests.TABLES.size() or s.tables[j]<0 or visit[0]!=s.tables[j]: continue
		if point.distance_squared_to(g.guests.TABLES[j])>.53*.53: continue
		var age=g.guests.visit_clock(s.time-visit[0],j)
		var arrival=9. if point.x>90 else (8.5 if j>=4 else 4.8)
		if age<arrival+.3 or age>=20.8: continue
		if s.get("disturbed",{}).get(j,-1.)==visit[0]: return
		var floor_height=g.city.support(point)
		if !is_finite(floor_height) or !is_equal_approx(height,floor_height): return
		if !s.has("disturbed"): s.disturbed={}
		s.disturbed[j]=visit[0]
		s.table_incident=[j,s.time+3.5]
		s.complaints+=1
		s.ratings+=1
		s.stars_total+=1
		return
