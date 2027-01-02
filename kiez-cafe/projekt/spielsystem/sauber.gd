extends RefCounted
const Concept=preload("res://spielsystem/konzept.gd")
const Workshop=preload("res://spielsystem/werkstatt.gd")

const HOME=Vector2(4.12,-7.72)
static func init(s):
	s.merge({"care":0,"care_count":0,"care_pos":HOME,"care_job":[],"care_path":[],"care_until":0.,"stars":[1,1,1,1],"crumbs":[],"silent_jobs":{}})

static func hire(s,actor):
	if actor!=1: return "Nur im Hostbüro"
	if s.care:
		s.care=3-s.care
		s.care_job=[]
		return "Jule macht Pause" if s.care==2 else "Jule ist im Dienst"
	var fee=140+20*s.stars[3]
	if s.money<fee: return "Zu wenig Geld"
	s.money-=fee
	s.expenses+=fee
	s.care=1
	return "Jule übernimmt Boden und Tische"

# Places beside everything dirty, nearest wish first. Searching a way takes a few
# milliseconds, so the running game tries one of them per frame.
static var chances=[]
static func look_around(g,s):
	chances=[]
	for point in s.crumbs:
		if s.get("cleaner",0)==3 and point==s.crumbs.front(): continue
		beside(point,-1)
	for j in s.tables.size():
		var p=g.guests.TABLES[j]
		if s.tables[j]<0 or s.time-s.tables[j]<23. or !p.is_finite() or p.x>90: continue
		beside(p,j)

static func beside(target,table):
	for j in 8: chances.append([table,target,target+Vector2.RIGHT.rotated(j*PI/4.)*(.46 if table<0 else 1.07)])

static func assign(g,s):
	var paths=g.team.routes
	while !chances.is_empty():
		var chance=chances.pop_front()
		var spot=chance[2]
		if !g.city.allowed(spot): continue
		var route=paths.solve([s.care_pos,spot],false)
		var clear=!route.is_empty()
		for i in range(1,route.size()):
			if !paths.clear_line(route[i-1],route[i]): clear=false
		if clear:
			s.care_job=[chance[0],chance[1]]
			s.care_path=route
			s.care_until=0.
			chances=[]
			return true
		if !g.beat.every_step: return false
	return false

static func step(g,s,dt):
	if s.care!=1: return
	if !g.city.allowed(s.care_pos): s.care_pos=HOME
	var wage=1+int(s.stars[3]>=4)
	if !s.open or s.money<wage:
		s.care_job=[]
		idle(g,s,dt)
		return
	if s.care_job.is_empty():
		if chances.is_empty():
			if s.time<s.care_until:
				idle(g,s,dt)
				return
			s.care_until=s.time+1.
			look_around(g,s)
		var wanted=!chances.is_empty()
		if !assign(g,s) and chances.is_empty():
			# Nothing dirty is in reach right now, so look again a little later.
			if wanted: s.care_until=s.time+4.
			idle(g,s,dt)
		return
	var index=s.care_job[0]
	var point=s.care_job[1]
	if (index<0 and !s.crumbs.has(point)) or (index>=0 and (s.tables[index]<0 or s.time-s.tables[index]<23.)):
		s.care_job=[]
		return
	if !s.care_path.is_empty():
		var p=s.care_pos.move_toward(s.care_path.front(),dt*(1.3+.23*s.stars[3])*(1.35 if Concept.talent(s,3,0,0) else 1.))
		if !g.guests.paths.clear_line(s.care_pos,p):
			s.care_job=[]
			return
		s.care_pos=p
		if p.is_equal_approx(s.care_path.front()): s.care_path.pop_front()
		return
	if s.care_until==0.: s.care_until=s.time+(3.-.32*s.stars[3])*(.8 if Workshop.installed(s,27) else 1.)*(.7 if Concept.talent(s,3,0,1) else 1.)
	if s.time<s.care_until: return
	if index<0: s.crumbs.erase(point)
	else: g.guests.clean(s,index)
	s.money-=wage
	s.payroll+=wage
	s.care_count+=1
	s.strain[3]+=1
	s.care_job=[]
	s.care_until=s.time+1.

static func idle(g,s,dt):
	var lounge=Vector2(9.5,-11.45)
	var target=lounge if s.get("break_room",0)>0 and g.city.get("lounge_room")!=null and g.city.allowed(lounge) else HOME
	if s.care_pos.is_equal_approx(target):
		s.care_path=[]
		return
	var nav=g.team.routes
	if s.care_path.is_empty() or s.care_path.back()!=target or s.get("care_layout",0)!=nav.layout.hash():
		# With the way home blocked, look again after a while and not every frame.
		if g.team.care_wait>0.:
			g.team.care_wait-=dt
			return
		s.care_path=nav.solve([s.care_pos,target],false)
		s.care_layout=nav.layout.hash()
	if s.care_path.is_empty():
		g.team.care_wait=4.
		return
	var next=s.care_pos.move_toward(s.care_path.front(),dt*1.72)
	if !nav.clear_line(s.care_pos,next):
		s.care_path=[]
		return
	s.care_pos=next
	if next.is_equal_approx(s.care_path.front()): s.care_path.pop_front()
