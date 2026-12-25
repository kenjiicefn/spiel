extends RefCounted

const DARK="183832"
const BRASS="d2a569"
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
	counter.rotation.y=PI if annex.visible else 0.
	counter.position=Vector3(19.52,0,4.14) if annex.visible else Vector3.ZERO
	room.position=Vector3(-13.6,0,-10) if annex.visible else Vector3.ZERO
	for slot in ducts.size():
		var i=[0,1,5][slot]
		var hood=ducts[slot]
		hood.visible=s.machines[i]
		var p=s.sites[i]
		hood.position=Vector3(p.x,0,p.y)-room.position

	label_zones(s)

# One hanging sign per row names the work done there and follows the devices.
const ZONE=["BACKEN","BACKEN","KALTES","TEIG","KALTES","GRILL"]
const ROWS=[-13.96,-10.3]
var zones=[]
func label_zones(s):
	if zones.is_empty() or !annex.visible: return
	for row in 2:
		var found=[]
		for i in 6:
			if s.machines[i] and absf(s.sites[i].y-ROWS[row])<.6: found.append(i)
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
		var m=preload("res://produkte/barista.gd").new(hanger)
		m.casing(Vector3.ZERO,Vector3(2.5,.36,.07),.03,BRASS,.55)
		m.casing(Vector3.ZERO,Vector3(2.45,.31,.082),.02,DARK,.15)
		var g=preload("res://kern/crafts.gd").new(hanger,true)
		for x in [-1.08,1.08]: g.rod(Vector3(x,.17,0),Vector3(x,.98,0),.012,BRASS)
		g.finish()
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
	var shell=preload("res://kern/crafts.gd").new(annex,true)
	for x in [-8.99,-.01]:
		shell.box(Vector3(x,2,-10),Vector3(.12,4,10),"31594e")
		for y in [.12,1.04]:
			shell.box(Vector3(x,y,-10),Vector3(.16,.05,10),BRASS)
	shell.box(Vector3(-7.5,2,-5),Vector3(3,4,.14),"38584e")
	shell.box(Vector3(-4.5,2,-15),Vector3(9,4,.14),"38584e")
	shell.box(Vector3(-4.5,3.98,-10),Vector3(9,.16,10),"e0daca")
	shell.box(Vector3(-4.5,-.086,-10),Vector3(9,.16,10),"776e60")
	for i in 18:
		for j in 20:
			shell.box(Vector3(-8.75+.5*i,.005,-14.75+.5*j),Vector3(.496,.014,.496),"756f64" if (i+j)%2 else "817b70")
	for z in [-6.4,-9.6,-12.9]:
		for x in [-6.75,-2.25]:
			shell.box(Vector3(x,3.83,z),Vector3(3.91,.1,.23),DARK)
			shell.box(Vector3(x,3.77,z),Vector3(3.8,.025,.15),"ffefca",Vector3.ZERO,true)
		city.wing.light(annex,Vector3(-4.5,2.88,z))
	var trim=preload("res://produkte/barista.gd").new(annex)
	trim.casing(Vector3(-5.15,3.02,-4.78),Vector3(1.59,.48,.082),.034,BRASS,.55)
	trim.casing(Vector3(-5.15,3.02,-4.734),Vector3(1.53,.42,.032),.019,DARK,.15)
	var sign_text=city.signpost("HINTERKÜCHE",-5.15,3.02,-4.707,.178)
	sign_text.reparent(annex,false)
	shell.box(Vector3(-5.15,3.21,-4.708),Vector3(1.39,.012,.014),"ffebbb",Vector3.ZERO,true)
	# Washable splashbacks, stainless skirting and a continuous service rail.
	for side in [-1,1]:
		var x=-4.5+side*4.38
		shell.box(Vector3(x-side*.032,3.,-10),Vector3(.034,1.76,9.91),DARK)
		for i in 20:
			for j in 9:
				shell.box(Vector3(x,.23+.22*j,-14.75+i*.5),Vector3(.055,.212,.492),["2e5a56","366661","40736a"][(i+j*2)%3])
		for y in [.083,2.14,3.79]:
			shell.box(Vector3(x-side*.057,y,-10),Vector3(.083,.066,9.96),BRASS if y>2 else "abb5b3")
	for i in 18:
		for j in 10:
			shell.box(Vector3(-8.75+i*.5,.135+.255*j,-14.906),Vector3(.493,.247,.043),"39655e" if (i+j)%2 else "42736a")
	for z in [-6.4,-9.6,-12.9]:
		city.wing.light(annex,Vector3(-1.88,2.81,z))
	hang_zones(city)
	# Inside lining hides the sliding door pocket and the old cafe plaster.
	shell.box(Vector3(-2.2,2,-5.34),Vector3(4.32,3.98,.061),DARK)
	for i in 16:
		for j in 10:
			shell.box(Vector3(-4.2+i*.253,.131+j*.256,-5.39),Vector3(.248,.249,.048),"38685f" if (i+j)%3 else "41736a")
	# Keep the entire lining outside the jamb, including the end strips.
	for x in [-8.39,-7.46,-6.53]:
		shell.box(Vector3(x,1.68,-5.128),Vector3(.87,2.95,.104),DARK)
		for j in 9:
			shell.box(Vector3(x-.36+.09*j,1.68,-5.201),Vector3(.057,2.91,.068),"996043")
	for y in [.18,3.25]:
		shell.box(Vector3(-7.46,y,-5.25),Vector3(2.81,.049,.107),BRASS)
	shell.finish()
	room.add_child(backsplash)
	var a=preload("res://kern/crafts.gd").new(backsplash,true)
	var m
	# Keep both approaches and the aisle to the gallery stairs clear.

	room.add_child(tiles)
	var floor_art=preload("res://kern/crafts.gd").new(tiles,true)
	for i in 12:
		for j in 10:
			floor_art.box(Vector3(6.25+.5*i,.005,-4.75+.5*j),Vector3(.496,.014,.496),"756f64" if (i+j)%2 else "817b70")
	floor_art.finish()
	for i in 24:
		for j in 12:
			a.box(Vector3(6.125+.25*i,1.04+j*.124,-4.826),Vector3(.246,.12,.042),["47756c","39665f","416c64"][(i*7+j*j)%3])
	a.finish()
	for slot in 3:
		var hood=preload("res://laden/Abzug.scn").instantiate()
		room.add_child(hood)
		ducts.append(hood)
	room.add_child(counter)
	a=preload("res://kern/crafts.gd").new(counter,true)
	m=preload("res://produkte/barista.gd").new(counter)
	a.box(Vector3(8.45,.52,-.22),Vector3(3.75,1,.36),DARK)
	for j in 50:
		a.box(Vector3(6.61+j*.075,.53,-.02),Vector3(.053,.91,.05),"98613c")
	m.casing(Vector3(8.45,1.04,-.22),Vector3(3.81,.085,.54),.018,"ebddc2",.06)
	for x in [6.62,10.28]:
		a.box(Vector3(x,2.46,-.22),Vector3(.1,2.9,.13),DARK)
		for y in [1.14,2.29]: a.box(Vector3(x,y,-.22),Vector3(.115,.05,.15),BRASS)
	a.box(Vector3(8.45,2.635,-.22),Vector3(3.76,.53,.18),DARK)
	a.box(Vector3(8.45,2.36,-.22),Vector3(3.78,.045,.22),BRASS)
	a.box(Vector3(8.45,2.33,-.22),Vector3(3.55,.018,.067),"ffdeb1",Vector3.ZERO,true)
	var title=city.signpost("M I L C H B A R",8.45,2.71,-.12,.19)
	title.reparent(counter,false)
	a.finish()
	if ResourceLoader.exists(BAR):
		load(BAR).build(counter,Vector3(8.45,1.083,-.22))
