extends Node3D
const Form=preload("res://produkte/barista.gd")
var drawer=Node3D.new()
var sample=Node3D.new()

func setup(parent,origin):
	parent.add_child(self)
	position=origin+Vector3(0,0,.096)
	name="Tiefkuehlung"
	Form.new(self).mount(preload("res://produkte/bar/Kuehlfach.scn"),Vector3.ZERO)
	add_child(drawer)
	Form.new(drawer).mount(preload("res://produkte/bar/Auszug.scn"),Vector3.ZERO)
	var label=Label3D.new()
	drawer.add_child(label)
	label.position=Vector3(.151,.551,.055)
	label.text="−18 °C"
	label.pixel_size=.001
	label.modulate=Color("89efff")
	label.no_depth_test=false
	drawer.add_child(sample)
	for k in 3:
		var stack=Form.new(sample if k==1 else drawer)
		stack.mount(preload("res://produkte/bar/Brotstapel.scn"),Vector3((k-1)*.168,0,0))

func animate(t):
	drawer.position.z=.37*smoothstep(0.,.09,t)*(1.-smoothstep(.19,.32,t))
	sample.visible=t<.09 or t>=.32

# Travel over the worktop lip before moving towards the hinge.
static func offset(t,rest):
	var cold=Vector3(0,.615,.786)
	var edge=Vector3(0,rest.y+.14,.806)
	var lift=cold.lerp(edge,smoothstep(.09,.21,t))
	return lift.lerp(rest,smoothstep(.21,.33,t))-rest
