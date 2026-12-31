extends RefCounted
const Modell=preload("res://produkte/modell.gd")

var root
var cache={}
func _init(parent):
	root=parent

func part(mesh,p,c,metal=0.,rot=Vector3.ZERO):
	var node=MeshInstance3D.new()
	node.mesh=mesh
	node.position=p
	node.rotation=rot
	var key=str(c,metal)
	if !cache.has(key):
		var mat=StandardMaterial3D.new()
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		mat.metallic=metal
		mat.roughness=.21 if metal>0 else .29
		if c is Texture2D: mat.albedo_texture=c
		else: mat.albedo_color=Color(c)
		cache[key]=mat
	node.material_override=cache[key]
	root.add_child(node)
	return node

# turn and casing build shapes in code. Nothing in the current areas calls them,
# they stay until every area branch with older callers is merged.
# Profiles in millimetres, revolved around the vertical axis.
func turn(p,profile,c,metal=0.,rot=Vector3.ZERO):
	var id=str(profile)
	if !cache.has(id):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for j in range(1,profile.size()):
			for k in 64:
				for pair in [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]:
					var a=(k+pair[0])*TAU/64
					var r=profile[j-1+pair[1]]
					st.add_vertex(Vector3(sin(a)*r[0],r[1],cos(a)*r[0])*.001)
		st.index()
		st.generate_normals()
		cache[id]=st.commit()
	return part(cache[id],p,c,metal,rot)

func mount(scene:PackedScene,p:Vector3):
	var model=scene.instantiate()
	root.add_child(model)
	model.position=p
	return model

func cup(p,full=false,milk=false):
	mount(preload("res://produkte/bar/Porzellan.scn"),p)
	# The six machine cups are filled by extraction.gd, including batch orders.
	if full and !is_equal_approx(p.y,1.16):
		Modell.put(root,"Kaffeespiegel%d"%int(milk),p)
		preload("res://produkte/crema.gd").make(root,milk).position=p+Vector3.UP*.1412

func group(p):
	mount(preload("res://produkte/bar/Bruehkopf.scn"),p)
	var panel=p+Vector3(0,.205,.1525)
	Modell.put(root,"Zifferblatt",panel+Vector3(0,0,.0128))
	# Store on the counter, so separate game instances keep independent gauges.
	var needle=mount(preload("res://produkte/bar/Zeiger.scn"),panel+Vector3(0,0,.014))
	needle.rotation.z=2.1
	var gauges=root.get_meta("brew_gauges",{})
	gauges[roundi(p.x*1000.)]=needle
	root.set_meta("brew_gauges",gauges)

const BAKERY={
	2:preload("res://produkte/bar/Croissant.scn"),
	4:preload("res://produkte/bar/Donut.scn"),
	5:preload("res://produkte/bar/Muffin.scn"),
	6:preload("res://produkte/bar/Beere.scn"),
	7:preload("res://produkte/bar/Mokka.scn"),
}

func bake(id,p,angle=0.):
	var item=mount(BAKERY[id],p)
	item.rotation.y=angle
	return item

func pastry(p,angle):
	bake(2,p,angle)

# Both return the model, the counter swaps it when a better one is bought.
func grinder(x,_g,kind=0):
	return mount(load("res://produkte/bar/Muehle%s.scn"%("" if kind==0 else str(kind))),Vector3(x,1.52,-4.35))

# Round all twelve edges by projecting each face onto a filleted solid.
func casing(p,size,r,c,metal):
	var key=str(size,r)
	if !cache.has(key):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var half=size*.5
		var core=half-Vector3.ONE*r
		for axis in 3:
			for side in [-1,1]:
				var start=(axis*2+int(side>0))*64
				for y in 8:
					for x in 8:
						var q=Vector3.ZERO
						q[axis]=half[axis]*side
						for k in 2:
							var a=(axis+k+1)%3
							var t=[x,y][k]
							q[a]=[-half[a],-core[a]-.55*r,-core[a]-.23*r,-core[a],core[a],core[a]+.23*r,core[a]+.55*r,half[a]][t]
						var centre=q.clamp(-core,core)
						var n=(q-centre).normalized()
						st.set_normal(n)
						st.add_vertex(centre+n*r)
						if x and y:
							var v=start+y*8+x
							for offset in ([-9,-1,0,-9,0,-8] if side>0 else [-9,-8,0,-9,0,-1]):
								st.add_index(v+offset)
		cache[key]=st.commit()
	return part(cache[key],p,c,metal)

func machine(x,_g,kind=0):
	return mount(load("res://produkte/bar/Siebtraeger%s.scn"%("" if kind==0 else str(kind))),Vector3(x,1.012,-4.37))

# Stock and market stands apply their own printed labels to the shared UV mesh.
static var bag_mesh:Mesh
func pouch():
	if bag_mesh==null:
		var model=preload("res://produkte/bar/Beutel.scn").instantiate()
		bag_mesh=model.find_children("*","MeshInstance3D",true,false)[0].mesh
		model.free()
	return bag_mesh

func cake(p,_g,i):
	bake(6+i%2,p)
