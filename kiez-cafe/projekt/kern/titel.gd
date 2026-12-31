extends RefCounted
# The title shows the café that was played last: its furniture, size, season and
# weather, always in the blue hour. It is a picture only. Nothing here is saved
# and start() builds the state from the file again.
const DUSK=1136.
const SHOT=[Vector3(-3.6,1.72,11.9),Vector3(1.2,2.72,4.)]
const SWAY=Vector3(.7,.09,.28)

# The most recently written save, or -1.
static func latest(profiles):
	var best=-1
	var newest=0
	for i in profiles.SLOT_COUNT:
		var path=profiles.filename(i)
		if !FileAccess.file_exists(path): continue
		var time=FileAccess.get_modified_time(path)
		if time>newest and !profiles.load_slot(i).is_empty():
			newest=time
			best=i
	return best

static func stage(g):
	var i=latest(g.Profiles)
	var old=g.Profiles.load_slot(i)
	g.restore(old)
	var s=g.state
	if old.is_empty():
		# A new player sees what the café can become.
		s.merge({"level":true,"terrace":true,"strings":true,"oven":true},true)
		s.projects[1]=true
	g.Service.init(s)
	g.Hygiene.reset(s)
	s.minute=DUSK
	s.evening=true
	s.open=true
	s.arrive=s.time+1e6
	s.shipment=-1
	for i_visit in s.visits.size(): s.visits[i_visit]=[]
	for key in ["coming","travel","hands","sitting"]:
		if s.get(key) is Dictionary: s[key]={}

static func step(g,dt):
	if !g.staged:
		g.staged=true
		stage(g)
	g.state.time+=dt
	var t=g.tick*.11
	g.cam.position=SHOT[0]+SWAY*Vector3(sin(t),sin(t*.7),cos(t*.8))
	g.cam.look_at(SHOT[1])
