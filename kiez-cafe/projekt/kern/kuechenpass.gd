extends RefCounted

# A batch changes owner exactly once. Stock only counts goods at the front.
const Plate=preload("res://produkte/teller.gd")
const DROP=Vector2(.42,-2.02)
var dishes={}
var rack
const RACK_ORIGIN=Vector3(2.72,1.06,-3.615)

static func plate_point(g,id):
	if id<8:
		return g.city.appliances.to_global(RACK_ORIGIN+Vector3((id-4.5)*.288,.002,0))
	var tray=g.city.wing.output[int((id-8)/2)][id%2]
	return tray.get_child(0).global_position

static func source(g,id):
	if id>=8: return g.state.sites[int((id-8)/2)]+Vector2(0,1.04)
	return g.city.station_point(Vector2(2.72,-2.95))

static func complete(g,id):
	var s=g.state
	var before=s.stock[id]
	g.Service.complete(s,id)
	if id<2 or !s.get("rear_kitchen",false) or !s.level: return
	if !s.has("outbox"): s.outbox=[]
	s.outbox.append([id,s.stock[id]-before,0])
	s.stock[id]=before

static func pending(s,id):
	for batch in s.get("outbox",[]):
		if batch[0]==id: return true
	return false

static func deliver(s,batch):
	if !s.outbox.has(batch): return
	s.stock[batch[0]]+=batch[1]
	s.outbox.erase(batch)

static func interact(g,peer,p,id):
	var s=g.state
	for batch in s.get("outbox",[]):
		if batch[2]!=peer: continue
		if id==-1:
			batch[2]=0
			s.hands.erase(peer)
			return "Zurück am Küchenpass"
		if id!=-2 or p.distance_to(g.POINTS[3])>2.65 or p.y> -1.53: return "Hinter der Theke abstellen"
		s.hands.erase(peer)
		deliver(s,batch)
		return "An der Ausgabe bereit"
	if id<2 or p.y>=-5.49 or p.x>=0: return ""
	if s.hands.has(peer) or s.carrier==peer or s.trash_owner==peer: return "Hände belegt"
	for batch in s.get("outbox",[]):
		if batch[0]==id and batch[2]==0 and source(g,id).distance_to(p)<1.9:
			s.hands[peer]=id
			batch[2]=peer
			return "Zur Theke tragen · E abstellen"
	return ""

func update(g):
	var s=g.state
	if !is_instance_valid(rack):
		rack=preload("res://kern/Ofenpass.scn").instantiate()
		g.city.appliances.add_child(rack)
		rack.position=RACK_ORIGIN
	rack.visible=s.get("rear_kitchen",false) and s.level
	var keep={}
	for batch in s.get("outbox",[]):
		var id=batch[0]
		var owner=batch[2]
		if owner>0 or (owner==0 and id>=8): continue
		var key=Vector2i(id,owner)
		if keep.has(key): continue
		keep[key]=true
		if !dishes.has(key):
			var obj=Plate.make(id)
			dishes[key]=obj
			g.add_child(obj)
		var dish=dishes[key]
		if owner<0:
			var actor=g.team.staff[-owner-1]
			dish.position=actor.to_global(Vector3(.18,1.08,.41))
			dish.rotation.y=actor.rotation.y
		else:
			dish.position=plate_point(g,id)
	for key in dishes.keys():
		if !keep.has(key):
			dishes[key].queue_free()
			dishes.erase(key)
