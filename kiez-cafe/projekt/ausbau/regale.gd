extends RefCounted
# Six shelf bays and four pallets of the storage hall. Each one keeps its boxes
# and labels and can be moved on its own. Placements live in state.fixtures.
const FIRST=40
const BAY=Vector2(.5,.705)
const PALLET=Vector2(.6,.645)
const HOMES=[Vector2(.62,-14.9),Vector2(.62,-16.31),Vector2(.62,-17.72),Vector2(5.38,-14.9),Vector2(5.38,-16.31),Vector2(5.38,-17.72),
	Vector2(1,-19.37),Vector2(1,-21.09),Vector2(5,-19.37),Vector2(5,-21.09)]
const HALL=Rect2(.08,-22.55,5.84,11.75)
# The door to the depot, the office, the arrival from the cellar, the charging
# robot and the crate wall at the end of the ramp.
const GOALS=[Vector2(4.48,-10.6),Vector2(5.4,-12.2),Vector2(4.9,-11.65),Vector2(5.3,-10.9),Vector2(3,-22.6)]
var pieces=[]
var placements=HOMES.map(func(p): return [p,0])

func _init(parent):
	for home in HOMES:
		var node=Node3D.new()
		parent.add_child(node)
		pieces.append(node)

# The parts are built at their place in the hall. Hang them around the centre
# of their bay once everything is mounted.
func centre():
	for k in pieces.size():
		var home=Vector3(HOMES[k].x,0,HOMES[k].y)
		for part in pieces[k].get_children(): part.position-=home
		pieces[k].position=home

func refresh(s):
	var plan=s.get("fixtures",{})
	for k in pieces.size():
		var place=plan.get(FIRST+k,[HOMES[k],0])
		if placements[k]==place: continue
		placements[k]=place.duplicate()
		pieces[k].position=Vector3(place[0].x,0,place[0].y)
		pieces[k].rotation.y=place[1]*PI/2.

static func title(k): return "Regal %d"%(k+1) if k<6 else "Palette %d"%(k-5)

static func span(k,turn):
	var half=BAY if k<6 else PALLET
	return Vector2(half.y,half.x) if turn%2 else half

func allowed(p,without=-1):
	for k in pieces.size():
		if k==without: continue
		var d=(p-placements[k][0]).abs()
		var half=span(k,placements[k][1])+Vector2.ONE*.26
		if d.x<half.x and d.y<half.y: return false
	return true

# Flush with the wall and in line with the next piece.
func snap(k,turn,raw):
	var half=span(k,turn)
	var best=raw.snapped(Vector2.ONE*.05)
	for side in [HALL.position.x+.04+half.x,HALL.end.x-.04-half.x]:
		if absf(raw.x-side)<.25: best.x=side
	for j in pieces.size():
		if j==k: continue
		var other=placements[j][0]
		var reach=half+span(j,placements[j][1])
		var d=raw-other
		if absf(d.x)<.25 and absf(absf(d.y)-reach.y)<.25: best=Vector2(other.x,other.y+reach.y*signf(d.y))
		elif absf(d.y)<.25 and absf(absf(d.x)-reach.x)<.25: best=Vector2(other.x+reach.x*signf(d.x),other.y)
	return best

func placement_error(k,point,turn,people):
	var half=span(k,turn)
	if !HALL.has_point(point-half) or !HALL.has_point(point+half): return "Zu nah an der Wand"
	for j in pieces.size():
		if j==k: continue
		var gap=(point-placements[j][0]).abs()
		var reach=half+span(j,placements[j][1])
		if gap.x<reach.x-.02 and gap.y<reach.y-.02: return title(j)+" im Weg"
	for who in people:
		if absf(who.x-point.x)<half.x+.3 and absf(who.y-point.y)<half.y+.3: return "Jemand steht im Weg"
	var open=func(p):
		var d=(p-point).abs()
		return p.x>.36 and p.x<5.64 and p.y> -22.9 and p.y< -10.4 and allowed(p,k) and !(d.x<half.x+.26 and d.y<half.y+.26)
	for goal in GOALS:
		if !open.call(goal): return "Tür und Rampe freihalten"
	var start=Vector2i((GOALS[0]/.2).round())
	var seen={start:true}
	var queue=[start]
	while !queue.is_empty():
		var cell=queue.pop_back()
		for step in [Vector2i.UP,Vector2i.DOWN,Vector2i.LEFT,Vector2i.RIGHT]:
			var next=cell+step
			if seen.has(next): continue
			seen[next]=open.call(Vector2(next)*.2)
			if seen[next]: queue.append(next)
	for goal in GOALS:
		if !seen.get(Vector2i((goal/.2).round()),false): return "Laufweg durch die Halle freihalten"
	return ""
