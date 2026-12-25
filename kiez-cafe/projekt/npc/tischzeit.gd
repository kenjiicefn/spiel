extends RefCounted
# Menu tent on every table and something to read while a guest stays.
const TENT=preload("res://npc/blender/Tischaufsteller.scn")
const READING=[preload("res://npc/blender/Tischlaptop.scn"),preload("res://npc/blender/Tischbuch.scn"),preload("res://npc/blender/Tischzeitung.scn"),preload("res://npc/blender/Tischskizze.scn")]

static func make(city,id):
	var node=Node3D.new()
	city.add_child(node)
	var tent=TENT.instantiate()
	node.add_child(tent)
	tent.position=Vector3(-.25,0,.155)
	for side in [-1,1]:
		var title=city.signpost("KIEZ\n\nEspresso\nLatte\nCroissant",0,0,0,.019)
		title.reparent(node,false)
		title.position=tent.position+Vector3(0,.147,side*.0285)
		title.rotation=Vector3(-.177,PI if side<0 else 0.,0)
	var prop=READING[id%4].instantiate()
	node.add_child(prop)
	# The laptop stays clear of the sugar shakers behind it and faces the guest.
	prop.position=Vector3(.285,.001,-.165) if id%4==0 else Vector3(.235,.001,-.08)
	prop.rotation.y=.3 if id%4==0 else .12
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
