extends RefCounted
const Model=preload("res://produkte/barista.gd")
const Kit=preload("res://stadt/bausatz.gd")
const Shop=preload("res://spielsystem/sortiment.gd")
const FURNITURE=["Stehlampe","Hochpflanze","Buecherregal","Blumentopf","Kiezuhr","Brunnenstein"]

static func pastry(node,j):
	var m=Model.new(node)
	m.mount(preload("res://produkte/bar/Tortenteller.scn"),Vector3.ZERO)
	m.bake(4+j,Vector3.UP*.009)

static func fountain(root):
	var m=Model.new(root)
	var p=Vector3(24,0,31)
	m.mount(preload("res://stadt/markt/Marktbrunnen.scn"),p)
	var liquid=ShaderMaterial.new()
	liquid.shader=preload("res://stadt/becken.gdshader")
	for bowl in ["Wasserbecken","Wasserschale"]:
		var water=MeshInstance3D.new()
		water.mesh=Kit.mesh(bowl)
		water.material_override=liquid
		water.position=p
		water.add_to_group("springbrunnen")
		root.add_child(water)
	root.fountain_drops(p)
	root.fountain_jets(p)

# Two hands that follow the time of the game, see business() in laden/city.gd.
static func clock(city,face,at,size=1.):
	for j in 2:
		var hand=Node3D.new()
		face.add_child(hand)
		hand.position=at+Vector3(0,0,j*.01)
		hand.scale=Vector3.ONE*size
		Kit.single(hand,"Zeiger%d"%j)
		city.hands.append(hand)

static func furniture(city,id):
	var node=Node3D.new()
	city.add_child(node)
	Kit.single(node,FURNITURE[id])
	if id==0:
		var bulb=OmniLight3D.new()
		bulb.position.y=1.2
		bulb.omni_range=2.7
		bulb.light_energy=.78
		bulb.light_color=Color("ffbb69")
		node.add_child(bulb)
	if id==4:
		clock(city,node,Vector3(0,1.49,.082))
	node.hide()
	return node
