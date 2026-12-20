extends Node3D
const Form=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
var drawer=Node3D.new()
var sample=Node3D.new()

func setup(parent,origin):
	parent.add_child(self)
	position=origin+Vector3(0,0,.096)
	# Clear both cabinet pulls, including the movable kitchen island.
	var surround=Form.new(self)
	surround.casing(Vector3(0,.494,-.066),Vector3(.66,.895,.114),.009,"293538",.46)
	surround.casing(Vector3(0,.61,-.006),Vector3(.625,.371,.015),.007,"121c20",.31)
	surround.casing(Vector3(0,.277,.001),Vector3(.594,.239,.023),.011,"899799",.58)
	for j in 6:
		surround.casing(Vector3(0,.202+.029*j,.014),Vector3(.484,.012,.008),.003,"263336",.24)
	name="Tiefkuehlung"
	add_child(drawer)
	var m=Form.new(drawer)
	var a=Craft.new(drawer,true)
	m.casing(Vector3(0,.61,.006),Vector3(.598,.344,.046),.022,"afbdbe",.63)
	m.casing(Vector3(0,.62,.034),Vector3(.55,.264,.018),.009,"34434a",.32)
	a.box(Vector3(0,.472,-.187),Vector3(.564,.05,.391),"d2e7ec")
	for side in [-1,1]:
		a.box(Vector3(side*.274,.565,-.192),Vector3(.017,.167,.382),"b9cede")
		a.rod(Vector3(side*.18,.706,.04),Vector3(side*.18,.706,.089),.024,"879496")
	a.rod(Vector3(-.2,.706,.09),Vector3(.2,.706,.09),.029,"dae4df")
	for i in 9: a.box(Vector3(-.216+i*.025,.549,.046),Vector3(.011,.054,.005),"101c23")
	a.box(Vector3(.151,.551,.047),Vector3(.158,.068,.011),"11242a")
	var label=Label3D.new()
	drawer.add_child(label)
	label.position=Vector3(.151,.551,.055)
	label.text="−18 °C"
	label.pixel_size=.001
	label.modulate=Color("89efff")
	label.no_depth_test=false
	a.finish()
	drawer.add_child(sample)
	for k in 3:
		var stack=Form.new(sample if k==1 else drawer)
		for j in 3:
			stack.casing(Vector3((k-1)*.168,.524+j*.026,-.175),Vector3(.145,.025,.166),.011,"f6d998",0.)

func animate(t):
	drawer.position.z=.37*smoothstep(0.,.09,t)*(1.-smoothstep(.19,.32,t))
	sample.visible=t<.09 or t>=.32

# Travel over the worktop lip before moving towards the hinge.
static func offset(t,rest):
	var cold=Vector3(0,.615,.786)
	var edge=Vector3(0,rest.y+.14,.806)
	var lift=cold.lerp(edge,smoothstep(.09,.21,t))
	return lift.lerp(rest,smoothstep(.21,.33,t))-rest
