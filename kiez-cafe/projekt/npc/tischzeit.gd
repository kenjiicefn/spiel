extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const GOLD="dbab63"
const PINE="184638"

static func make(city,id):
	var node=Node3D.new()
	city.add_child(node)
	var g=Craft.new(node,true)
	var base=Vector3(-.25,.006,.155)
	g.box(base,Vector3(.229,.02,.116),"925738")
	for side in [-1,1]:
		var rot=Vector3(-side*.177,0,0)
		var p=base+Vector3(0,.134,.024*side)
		g.box(p,Vector3(.192,.252,.007),PINE,rot)
		for y in [-.102,.098]:
			g.box(p+Vector3(0,y,side*(.005-y*.178)),Vector3(.159,.006,.002),GOLD,rot)
		var title=city.signpost("KIEZ\n\nEspresso\nLatte\nCroissant",0,0,0,.019)
		title.reparent(node,false)
		title.position=p+Vector3(0,0,.006*side)
		title.rotation=Vector3(-.177,PI if side<0 else 0.,0)
	g.finish()
	var prop=Node3D.new()
	node.add_child(prop)
	prop.position=Vector3(.225,.004,-.074)
	g=Craft.new(prop,true)
	if id%2==0:
		g.box(Vector3.UP*.009,Vector3(.32,.016,.212),"b4c1be")
		g.box(Vector3(0,.018,-.054),Vector3(.119,.002,.068),"899895")
		for row in 5:
			for col in 13:
				g.box(Vector3((col-6)*.022,.019,.004+.018*row),Vector3(.019,.004,.015),"263135")
		var lid=Vector3(0,.117,.127)
		var rot=Vector3(.21,0,0)
		g.box(lid,Vector3(.32,.21,.012),"b4c1be",rot)
		g.box(lid+Vector3(0,0,-.007),Vector3(.301,.192,.003),"214056",rot)
		for i in 8:
			g.box(lid+Vector3(.029,.069-i*.018,.21*(.069-i*.018)-.01),Vector3(.18-.02*(i%4),.004,.002),"92d1d4",rot,true)
	else:
		for side in [-1,1]:
			var p=Vector3(.078*side,.019,0)
			var rot=Vector3(0,0,-.085*side)
			g.box(p,Vector3(.162,.018,.218),"943e31",rot)
			g.box(p+Vector3.UP*.014,Vector3(.15,.024,.205),"fff1cb",rot)
			for i in 12:
				g.box(p+Vector3(0,.027,.08-i*.014),Vector3(.112,.001,.003),"8f795b",rot)
		g.box(Vector3(0,.054,-.031),Vector3(.011,.003,.198),"963e4d")
	g.finish()
	prop.hide()
	return [node,prop]

static func sync(pair,guests,j,s,reading):
	var point=guests.TABLES[j]
	var node=pair[0]
	node.visible=point.is_finite() and (j<4 or j>=11 or (s.level if j<8 else s.terrace))
	if !node.visible: return
	node.rotation.y=guests.angles[j]
	node.position=guests.dishes[j].position+Vector3(0,0,.29).rotated(Vector3.UP,node.rotation.y)
	pair[1].visible=reading
	if reading:
		var t=clampf(minf(s.time-s.tables[j]-9.,21.-s.time+s.tables[j])*3.,.001,1.)
		pair[1].scale=Vector3.ONE*smoothstep(0.,1.,t)
