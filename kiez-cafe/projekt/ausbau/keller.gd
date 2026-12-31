extends Node3D
const TOP=-6.55
const BOTTOM=-14.11
const SHIFT=200.
const SOFFIT=1<<9
# The renderer lights an object with eight lamps at most, and the ones of the
# storeys above would crowd out those down here. So the cellar has its own layer.
const DEEP=1<<10
const Fit=preload("res://ausbau/einbau.gd")
var g
var walls=[]
var closed=Node3D.new()
var opened=Node3D.new()

static func world(p):
	return Vector3(p.x+SHIFT,-5.*clampf((TOP-p.y)/(TOP-BOTTOM),0.,1.),p.y)

# Drawing helpers that older versions of the wash room still ask for.
func box(x,y,z,w,h,d,c,lit=false):
	g.box(Vector3(x,y,z),Vector3(w,h,d),c,Vector3.ZERO,lit)
func block(x,z,w,d):
	walls.append(Rect2(x+3.65-w*.5-.2,z-9.37-d*.5-.2,w+.4,d+.4))
func signpost(t,x,y,z,size,angle):
	var label=preload("res://laden/arbeitsplatz.gd").label(self,t,Vector3(x,y,z),size)
	label.rotation.y=angle
func lamp(x,y,z,e,r):
	var light=OmniLight3D.new()
	add_child(light)
	light.position=Vector3(x,y,z)
	light.light_energy=e
	light.omni_range=r
	light.light_color=Color("ffe0ac")
	return light

func build(city):
	name="TeamTreppe"
	city.add_child(self)
	position=Vector3(3.65,-5,-9.37)
	g=preload("res://kern/crafts.gd").new(self,true)
	preload("res://laden/waschraum.gd").build(self,true)
	Fit.put(self,"Kellerwand")
	g.finish()
	Fit.put(city,"Kellertreppe")
	var slope=Vector3(-atan2(5.,TOP-BOTTOM),0,0)
	# At the office edge (z=-9.95) even the upper face stays below y=0.
	var soffit=preload("res://ausbau/kuechentechnik/Untersicht.scn").instantiate()
	city.add_child(soffit)
	soffit.position=Vector3(7.05,-.36,(TOP+BOTTOM)/2.)
	soffit.rotation=slope
	for i in 5: lamp(3.4,6.99-i*1.25,2.9-i*1.89,1.3,4.).light_cull_mask&=~SOFFIT
	# The lamps hang right below the soffit and would burn it out, so it has
	# two gentle lights of its own.
	for part in [soffit]+soffit.find_children("*","MeshInstance3D",true,false):
		if part is MeshInstance3D: part.layers=SOFFIT
	for i in 2: lamp(3.4,5.1-i*2.5,1.2-i*3.78,.5,6.).light_cull_mask=SOFFIT
	city.add_child(opened)
	Fit.put(opened,"Kelleroeffnung")
	city.add_child(closed)
	Fit.put(closed,"Kellerabschluss")

# Moves everything of the cellar to its layer. Runs again after each upgrade.
func separate(bath):
	if !is_inside_tree(): return
	var city=get_parent()
	for part in [self,opened,closed,city.get_node("Kellertreppe"),bath.room,bath.portal]:
		for mesh in [part]+part.find_children("*","GeometryInstance3D",true,false):
			if mesh is GeometryInstance3D and mesh.layers==1: mesh.layers=DEEP
	for light in city.find_children("*","Light3D",true,false): keep_out(light,bath)
	var later=keep_out.bind(bath)
	if !get_tree().node_added.is_connected(later): get_tree().node_added.connect(later)

func keep_out(node,bath):
	if node is Light3D and !is_ancestor_of(node) and !bath.room.is_ancestor_of(node): node.light_cull_mask&=~DEEP

func allowed(p,bath):
	var q=p+Vector2(SHIFT,0)
	if q.y> -14.11:
		if q.x<6.36: return q.x>=6 and abs(q.y+5.73)<.32
		return q.x<7.72 and q.y< -5.34
	if absf(q.x-9.58)<.35 and absf(q.y+15.1)<.64 and !bath.second.passable(): return false
	if q.x>9.65:
		if q.x<10 and abs(q.y+15.1)>.34: return false
		for rect in walls:
			if rect.has_point(q): return false
		return q.x<12.73 and q.y> -18.81 and q.y< -14.72
	if q.x>9.25: return abs(q.y+15.1)<.34
	if q.y> -15.68: return q.x>6.36 and (q.x<7.72 or q.y< -14.46)
	if !bath.room.visible: return false
	if q.y> -16.41: return abs(q.x-7.05)<.43 and bath.control.passable()
	return abs(q.x-7.05)<2.13 and q.y> -18.68
