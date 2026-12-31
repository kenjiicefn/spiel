extends RefCounted

const Fit=preload("res://laden/einbau.gd")
const PASS=Rect2(6.32,-.69,4.27,.94)
const BAR="res://produkte/milchbar.gd"

var ducts=[]
var backsplash=Node3D.new()
var tiles=Node3D.new()
var counter=Node3D.new()
var room=Node3D.new()
var annex=Node3D.new()

func refresh(s):
	annex.visible=s.level and s.get("rear_kitchen",false)
	tiles.visible=!annex.visible
	backsplash.visible=s.machines.has(true)
	room.position=Vector3(-13.6,0,-10) if annex.visible else Vector3.ZERO
	for k in 2: places[k]=place(s,k)
	counter.transform=room.transform.affine_inverse()*frame(1,places[1]) if annex.visible else Transform3D.IDENTITY
	for slot in ducts.size():
		var i=[0,1,5][slot]
		var hood=ducts[slot]
		hood.visible=s.machines[i]
		var p=s.sites[i]
		hood.position=Vector3(p.x,0,p.y)-room.position

	label_zones(s)

# The oven with the grill and the milk bar are the two built-in blocks of the
# rear kitchen. They stand with their back to a wall. Placements live in
# state.fixtures under FIRST_BLOCK plus this index as [centre, quarter turn].
const FIRST_BLOCK=24
const TITLE=["Ofen und Grill","Milchbar"]
const HOMES=[[Vector2(-.76,-7.465),3],[Vector2(-2.53,-5.64),2]]
# Centre of the models in their own space and half their footprint.
const MIDDLE=[Vector2(3.045,-4.3),Vector2(8.45,-.22)]
const HALF=[Vector2(1.24,.65),Vector2(1.91,.29)]
# Distance of the centre from the four walls: back, left, front, right.
const WALL=[[-14.2,-8.24,-6.1,-.76],[-14.62,-8.58,-5.64,-.42]]
# Shelf and pans on the side walls.
const RACKS=Vector2(-13.8,-10.)
const DOORWAY=Vector2(-5.95,-4.45)
var places=HOMES.duplicate(true)

static func place(s,k):
	return s.get("fixtures",{}).get(FIRST_BLOCK+k,HOMES[k])

static func frame(k,spot):
	var turn=Basis(Vector3.UP,spot[1]*PI/2.)
	return Transform3D(turn,Vector3(spot[0].x,0,spot[0].y)-turn*Vector3(MIDDLE[k].x,0,MIDDLE[k].y))

static func span(k,turn):
	return Vector2(HALF[k].y,HALF[k].x) if posmod(turn,2) else HALF[k]

# The nearest wall decides which way a block faces.
static func snap(k,raw):
	var wall=WALL[k]
	var gaps=[raw.y-wall[0],raw.x-wall[1],wall[2]-raw.y,wall[3]-raw.x]
	var turn=gaps.find(gaps.min())
	var spot=raw.snapped(Vector2.ONE*.05)
	if turn%2: spot.x=wall[turn]
	else: spot.y=wall[turn]
	return [spot,turn]

func placement_error(g,k,point,turn,people):
	if !annex.visible: return "Erst die Hinterküche eröffnen"
	if absf((point.x if turn%2 else point.y)-WALL[k][turn])>.01: return "Mit dem Rücken an eine Wand stellen"
	var half=span(k,turn)
	if point.x-half.x< -8.95 or point.x+half.x> -.05 or point.y-half.y< -14.95 or point.y+half.y> -5.3: return "Mehr Platz zur Ecke lassen"
	if turn%2 and point.y+half.y>RACKS.x and point.y-half.y<RACKS.y: return "Wandregal im Weg"
	if turn==2 and point.x+half.x>DOORWAY.x and point.x-half.x<DOORWAY.y: return "Tür freihalten"
	var gap=(point-places[1-k][0]).abs()-half-span(1-k,places[1-k][1])
	if gap.x<0. and gap.y<0.: return TITLE[1-k]+" im Weg"
	if k==0 and (g.state.jobs[2]>0. or g.state.jobs[3]>0.): return "Gerät arbeitet noch"
	for who in people:
		var d=(who-point).abs()-half
		if d.x<.3 and d.y<.3: return "Jemand steht im Weg"
	return ""

# One hanging sign per row names the work done there and follows the devices.
const ZONE=["BACKEN","BACKEN","KALTES","TEIG","KALTES","GRILL"]
const ROWS=[-13.96,-10.3]
var zones=[]
func label_zones(s):
	if zones.is_empty() or !annex.visible: return
	# Devices side by side form a row. The two longest rows get the signs.
	var order=range(6).filter(func(i): return s.machines[i])
	order.sort_custom(func(a,b): return s.sites[a].y<s.sites[b].y)
	var rows=[]
	for i in order:
		if rows.is_empty() or s.sites[i].y-s.sites[rows.back().back()].y>.6: rows.append([])
		rows.back().append(i)
	while rows.size()>2:
		var least=0
		for k in rows.size():
			if rows[k].size()<rows[least].size(): least=k
		rows.remove_at(least)
	for row in 2:
		var found=rows[row] if row<rows.size() else []
		if !found.is_empty():
			var middle=Vector2.ZERO
			for i in found: middle+=s.sites[i]/found.size()
			zones[row][0].position=Vector3(middle.x,2.93,middle.y+1.12)
		found.sort_custom(func(a,b): return s.sites[a].x<s.sites[b].x)
		var names=[]
		for i in found:
			if !ZONE[i] in names: names.append(ZONE[i])
		var text="   /   ".join(names)
		zones[row][0].visible=text!=""
		for label in zones[row][1]:
			if label.text!=text: label.text=text

func hang_zones(city):
	for row in 2:
		var hanger=Node3D.new()
		annex.add_child(hanger)
		hanger.position=Vector3(-5.25,2.93,ROWS[row]+1.12)
		Fit.put(hanger,"Zonenschild")
		var labels=[]
		for side in 2:
			var text=city.signpost("",0,0,0,.15,PI*side)
			text.reparent(hanger,false)
			text.position=Vector3(0,0,.047*(1-2*side))
			labels.append(text)
		zones.append([hanger,labels])
	# Wall fittings stay above the walkable floor and close to the tiles.
	for item in [["Pfannenwand",-8.925,-11.9,PI/2],["Vorratswand",-.075,-11.9,-PI/2]]:
		var path="res://laden/blender/%s.scn"%item[0]
		var wall=load(path).instantiate()
		annex.add_child(wall)
		wall.position=Vector3(item[1],0,item[2])
		wall.rotation.y=item[3]

func blocked(p):
	var local=(room.transform*counter.transform).affine_inverse()*Vector3(p.x,0,p.y)
	return PASS.has_point(Vector2(local.x,local.z))

func inside(p):
	return annex.visible and p.x> -8.67 and p.x< -.34 and p.y< -5.49 and p.y> -14.67

func build(city):
	city.wing.right.add_child(room)
	city.add_child(annex)
	annex.visible=false
	Fit.put(annex,"Hinterkueche")
	Fit.put(annex,"Kuechenleiste",Vector3(-8.835,-.11,-7.75),PI/2)
	for z in [-6.4,-9.6,-12.9]:
		city.wing.light(annex,Vector3(-4.5,2.88,z))
	for z in [-6.4,-9.6,-12.9]:
		city.wing.light(annex,Vector3(-1.88,2.81,z))
	hang_zones(city)
	room.add_child(backsplash)
	Fit.put(backsplash,"Kuechenfliesen")
	# Keep both approaches and the aisle to the gallery stairs clear.

	room.add_child(tiles)
	Fit.put(tiles,"Kuechenboden")
	for slot in 3:
		var hood=preload("res://laden/Abzug.scn").instantiate()
		room.add_child(hood)
		ducts.append(hood)
	room.add_child(counter)
	Fit.put(counter,"Durchreiche")
	var title=city.signpost("M I L C H B A R",8.45,2.71,-.12,.19)
	title.reparent(counter,false)
	if ResourceLoader.exists(BAR):
		load(BAR).build(counter,Vector3(8.45,1.083,-.22))
