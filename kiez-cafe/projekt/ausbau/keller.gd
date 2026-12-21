extends Node3D
const TOP=-6.55
const BOTTOM=-14.11
const SHIFT=200.
const RISERS=28
const BRASS="dbab63"
const WOOD="895939"
const GREEN="214a42"
var g
var walls=[]
var closed=Node3D.new()
var opened=Node3D.new()

static func world(p):
	return Vector3(p.x+SHIFT,-5.*clampf((TOP-p.y)/(TOP-BOTTOM),0.,1.),p.y)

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

func build(city):
	name="TeamTreppe"
	city.add_child(self)
	position=Vector3(3.65,-5,-9.37)
	g=preload("res://kern/crafts.gd").new(self,true)
	preload("res://laden/waschraum.gd").build(self,true)
	for span in [[-6.1,.18],[-8.1,3.35]]: box(6.,1.5,span[0],.1,3,span[1],GREEN)
	g.finish()
	var a=preload("res://kern/crafts.gd").new(city,true)
	a.box(Vector3(7.05,-.09,-5.77),Vector3(2.1,.18,1.56),WOOD)
	a.box(Vector3(7.05,1.29,-5.02),Vector3(2.1,2.58,.08),GREEN)
	a.box(Vector3(7.05,2.61,-5.77),Vector3(2.1,.11,1.56),GREEN)
	city.signpost("TEAM   /   WC   ↓",5.86,2.74,-5.73,.112,-PI/2)
	for side in [-1,1]:
		var x=7.05+.99*side
		if side==1: a.box(Vector3(x,1.26,-5.76),Vector3(.1,2.52,1.53),GREEN)
		a.rod(Vector3(x,.91,TOP),Vector3(x,-4.09,BOTTOM),.062,BRASS)
		for k in 8:
			var u=k/7.
			a.rod(Vector3(x,.91-5*u,lerpf(TOP,BOTTOM,u)),Vector3(x,-.12-5*u,lerpf(TOP,BOTTOM,u)),.038,BRASS)
	# Continuous backing seals the risers even at grazing angles.
	var slope=Vector3(-atan2(5.,TOP-BOTTOM),0,0)
	var length=Vector2(TOP-BOTTOM,5.).length()+.09
	a.box(Vector3(7.05,-2.77,(TOP+BOTTOM)/2.),Vector3(2.11,.16,length),WOOD,slope)
	# At the office edge (z=-9.95) even the upper face stays below y=0.
	var soffit=preload("res://ausbau/kuechentechnik/Untersicht.scn").instantiate()
	city.add_child(soffit)
	soffit.position=Vector3(7.05,-.36,(TOP+BOTTOM)/2.)
	soffit.rotation=slope
	for i in RISERS:
		var y=-5.*(i+1)/RISERS
		var z=TOP-(i+.5)*.27
		a.box(Vector3(7.05,y-.092,z),Vector3(2.08,.184,.274),WOOD)
		a.box(Vector3(7.05,y+.002,z+.107),Vector3(1.95,.007,.023),BRASS)
		for x in [6.04,8.06]:
			var height=minf(2.97,-y+.29) if z-.138<=-9.95 else 2.97
			a.box(Vector3(x,y-.305+height*.5,z),Vector3(.09,height,.275),GREEN)
			if i%4==0: a.box(Vector3(x,y+.24,z),Vector3(.115,.046,.16),"ffdb96",Vector3.ZERO,true)
	a.box(Vector3(7.05,-2.62,BOTTOM),Vector3(2.12,.58,.14),"ece0cb")
	a.box(Vector3(7.05,2.38,TOP),Vector3(2.12,.54,.14),"ece0cb")
	for i in 5: lamp(3.4,6.99-i*1.25,2.9-i*1.89,1.3,4.)
	a.box(Vector3(7.825,-5.08,-15.08),Vector3(3.65,.16,1.94),WOOD)
	a.box(Vector3(7.825,-2.36,-15.08),Vector3(3.65,.12,1.94),GREEN)
	a.box(Vector3(6.04,-3.65,-15.08),Vector3(.09,2.7,1.94),GREEN)
	a.box(Vector3(8.86,-3.65,-14.11),Vector3(1.59,2.7,.09),GREEN)
	city.add_child(opened)
	var surround=preload("res://kern/crafts.gd").new(opened)
	for x in [6.23,8.72]: surround.box(Vector3(x,-3.65,-16.03),Vector3(.39 if x<7 else 1.86,2.7,.08),GREEN)
	a.finish()
	city.add_child(closed)
	preload("res://kern/crafts.gd").new(closed).box(Vector3(7.825,-3.65,-16.03),Vector3(3.65,2.7,.08),GREEN)

func allowed(p,bath):
	var q=p+Vector2(SHIFT,0)
	if q.y> -14.11:
		if q.x<6.36: return q.x>=6 and abs(q.y+5.73)<.32
		return q.x<7.72 and q.y< -5.34
	if absf(q.x-9.58)<.35 and absf(q.y+15.1)<.64 and bath.second.opening<.92: return false
	if q.x>9.65:
		if q.x<10 and abs(q.y+15.1)>.34: return false
		for rect in walls:
			if rect.has_point(q): return false
		return q.x<12.73 and q.y> -18.81 and q.y< -14.72
	if q.x>9.25: return abs(q.y+15.1)<.34
	if q.y> -15.68: return q.x>6.36 and (q.x<7.72 or q.y< -14.46)
	if !bath.room.visible: return false
	if q.y> -16.41: return abs(q.x-7.05)<.43 and bath.control.opening>.92
	return abs(q.x-7.05)<2.13 and q.y> -18.68
