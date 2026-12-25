extends RefCounted

# Loaves from tests/produkte/kleinteile.py, along the local X axis: 8 olive
# baguette, 9 cheese baguette, 14 grissini, 15 twisted sticks.
const Modell=preload("res://produkte/modell.gd")

static func surface(id): return Modell.mesh("Gebaeck%d"%id)

static func serve(parent,p,id,scale_factor=1.,angle=0.):
	var node=Node3D.new()
	parent.add_child(node)
	node.name="Backwerk%d"%id
	node.position=p
	node.rotation.y=angle
	node.scale=Vector3.ONE*scale_factor
	Modell.put(node,"Gebaeck%d"%id,Vector3.ZERO,Modell.bakery())
	return node
