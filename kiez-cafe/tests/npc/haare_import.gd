extends SceneTree
# Puts the shapes of haare.py into the figures and stores the strand texture.
# From projekt: KIEZ_OUT=<folder> godot --headless -s ../tests/npc/haare_import.gd
const SHAPE=[0,1,2,3,4,5,0,1,2,3,10,5,12,1,2,3,10,5,12]
func read(name_): return JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("KIEZ_OUT").path_join(name_+".json")))
func shape(data):
	var a=[]
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX]=PackedVector3Array()
	a[Mesh.ARRAY_NORMAL]=PackedVector3Array()
	a[Mesh.ARRAY_TEX_UV]=PackedVector2Array()
	for i in data.v.size()/3:
		a[Mesh.ARRAY_VERTEX].append(Vector3(data.v[3*i],data.v[3*i+1],data.v[3*i+2]))
		a[Mesh.ARRAY_NORMAL].append(Vector3(data.n[3*i],data.n[3*i+1],data.n[3*i+2]))
		a[Mesh.ARRAY_TEX_UV].append(Vector2(data.uv[2*i],data.uv[2*i+1]))
	a[Mesh.ARRAY_INDEX]=PackedInt32Array(data.i)
	var build=ImporterMesh.new()
	build.add_surface(Mesh.PRIMITIVE_TRIANGLES,a)
	build.generate_lods(25.,60.,[])
	return build.get_mesh()

func _initialize():
	var meshes={}
	for id in SHAPE.size():
		var key="Haar%d"%SHAPE[id]
		var parts={"Hair":key}
		for i in 2: parts["Brow%d"%i]="Braue%s%d"%["F" if id%2 else "M",i]
		for part in parts: if !meshes.has(parts[part]): meshes[parts[part]]=shape(read(parts[part]))
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		for part in parts: scene.get_node(part).mesh=meshes[parts[part]]
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	var grey=read("Straehnen")
	var side=int(sqrt(grey.size()))
	var image=Image.create_from_data(side,side,false,Image.FORMAT_L8,PackedByteArray(grey))
	image.generate_mipmaps()
	assert(ResourceSaver.save(ImageTexture.create_from_image(image),"res://npc/straehnen.res",ResourceSaver.FLAG_COMPRESS)==OK)
	print("HAARE ",meshes.size()," Formen in ",SHAPE.size()," Figuren")
	quit()
