extends RefCounted

# Blender assets are shared across stations. Only the bread receives the grill shader.
const DISHES={
	10:preload("res://produkte/bar/Waffel0.scn"),
	11:preload("res://produkte/bar/Waffel1.scn"),
	12:preload("res://produkte/bar/Eis0.scn"),
	13:preload("res://produkte/bar/Eis1.scn"),
	16:preload("res://produkte/bar/Shake0.scn"),
	17:preload("res://produkte/bar/Shake1.scn")
}
const BOTTOM=preload("res://produkte/bar/Kruste0.scn")
const TOP=preload("res://produkte/bar/Kruste1.scn")
const FILLING=preload("res://produkte/bar/Belag.scn")

static func attach(parent,scene,key,y):
	var instance=scene.instantiate()
	var part=instance.find_children("*","MeshInstance3D",true,false)[0]
	var pose=instance.transform*part.transform
	part.get_parent().remove_child(part)
	instance.free()
	part.name=key
	part.transform=pose
	part.position.y+=y
	parent.add_child(part)
	return part

static func make(parent,id,p,factor=1.,angle=0.):
	var n=Node3D.new()
	n.name="Spezialitaet%d"%id
	parent.add_child(n)
	n.position=p
	n.scale=Vector3.ONE*factor
	n.rotation.y=angle
	if DISHES.has(id):
		attach(n,DISHES[id],"Eis" if id in [12,13] else "Portion",0.)
	elif id in [18,19]:
		var layers=id-17
		for i in layers:
			var y=.0095+i*.032
			attach(n,BOTTOM,"Kruste" if i==0 else "Mitte",y)
			var filling=attach(n,FILLING,"Belag%d"%i,y+.008)
			filling.rotation.y=i*PI
		attach(n,TOP,"Rosetta",.0095+.032*layers)
	return n
