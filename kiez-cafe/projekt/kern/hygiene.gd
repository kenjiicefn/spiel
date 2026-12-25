extends RefCounted

# Gameplay coordinates include the cellar's -200 m offset.
const FIXTURES=[
	Vector2(-10.83,-.12),Vector2(-8.95,-.12),Vector2(-7.07,-.12),
	Vector2(-188.64,-18.45),Vector2(-191.62,-19.40),
	Vector2(-188.71,-14.76),Vector2(-193.91,-19.56)]
const BASINS=[Vector2(-10.435,4.93),Vector2(-9.305,4.93)]
const DOORS=["team_bath_open","cellar_open"]

static func set_door(s,i,opened):
	if i<3: s.wc_open[i+1]=opened
	else: s[DOORS[i-3]]=opened

static func reset(s):
	for i in s.get("wc_users",{}): set_door(s,i,true)
	s.wc_users={}
	s.wc_hands={}
	s.wc_since={}
	if !s.has("wc_dirty"): s.wc_dirty={}

static func inside(i,p):
	if i<3: return absf(p.x-FIXTURES[i].x)<.81 and p.y<1.25 and p.y>-.82
	if i==3: return p.x> -189.65 and p.x< -187. and p.y< -14.1 and p.y> -19.2
	return p.x> -195.5 and p.x< -190.5 and p.y< -16.73 and p.y> -20.

static func occupied_by(s,id):
	var slot=s.get("wc_users",{}).find_key(id)
	return -1 if slot==null else slot

static func seat(i):
	return [FIXTURES[i]+Vector2(0,.085),PI,-.075]

static func focus(s,p,aim):
	if p.x> -6.: return -1
	for i in FIXTURES.size():
		if i in [4,6] and !s.bath[0]: continue
		var delta=FIXTURES[i]-p
		if delta.length()>1.62: continue
		# Inside a narrow cubicle the door behind the player must not win.
		if delta.normalized().dot(aim)<(.05 if i<3 else .55): continue
		if inside(i if i<5 else i-2,p): return i
	for basin in BASINS:
		var delta=basin-p
		if p.y>3.4 and delta.length()<1.5 and delta.normalized().dot(aim)>.62: return 7
	return -1

static func hint(s,i,id):
	if i>=5: return "Hände waschen"
	if s.wc_users.has(i): return "Spülen und aufstehen" if s.wc_users[i]==id else "Besetzt"
	return "WC reinigen" if s.wc_dirty.has(i) else "Hinsetzen und WC benutzen"

static func release(s,i):
	s.wc_users.erase(i)
	s.wc_since.erase(i)
	set_door(s,i,true)

static func leave(s,id):
	s.get("wc_hands",{}).erase(id)
	for i in s.get("wc_users",{}).keys():
		if s.wc_users[i]==id: release(s,i)

static func update(g):
	var s=g.state
	if !s.has("wc_users"): return
	for i in s.wc_users.keys():
		var id=s.wc_users[i]
		var p=g.pos if id==1 else g.poses.get(id,[Vector2.INF])[0]
		if !inside(i,p) or s.time-s.wc_since[i]>30.: release(s,i)

static func use(g,id,i):
	var s=g.state
	if !g.host or i<0 or i>7: return ""
	if id!=1 and !g.poses.has(id): return ""
	var p=g.pos if id==1 else g.poses[id][0]
	var point=FIXTURES[i] if i<7 else BASINS[int(p.x> -9.87)]
	var current=occupied_by(s,id)
	if current>=0 and current!=i: return "Erst spülen"
	if current!=i and focus(s,p,p.direction_to(point))!=i: return "Näher herantreten"
	if i>=5:
		s.wc_hands.erase(id)
		return "Hände gewaschen"
	if s.wc_users.has(i):
		if s.wc_users[i]!=id: return "Besetzt"
		release(s,i)
		s.wc_dirty[i]=true
		return "Gespült · Hände waschen"
	if s.wc_dirty.has(i):
		s.wc_dirty.erase(i)
		s.wc_hands[id]=true
		return "WC sauber · Hände waschen"
	if id in s.wc_users.values(): return "Erst spülen"
	for peer in g.poses.keys()+[1]:
		if peer==id: continue
		var other=g.pos if peer==1 else g.poses[peer][0]
		if inside(i,other): return "Besetzt"
		if i<3:
			var d=(other-g.city.doors.centres[i+1]).abs()
			if d.x<.79 and d.y<.32: return "Türbereich belegt"
		elif (g.city.wing.bath.second if i==3 else g.city.wing.bath.control).occupied(other):
			return "Türbereich belegt"
	s.wc_users[i]=id
	s.wc_since[i]=s.time
	s.wc_hands[id]=true
	set_door(s,i,false)
	return "WC belegt · E zum Spülen"
