extends SceneTree
# Models stay cheap to draw: plain tones share one surface, and a shadow mesh
# has as many detail levels as its model. Fewer would crash the renderer.
# If this fails after a new model: buendeln.gd, schattennetz.gd, rueckseiten.gd.
const Bundle=preload("buendeln.gd")
const FREE=["res://npc/blender/Schirm.scn","res://produkte/bar/Kaesetoast.scn","res://interface/atelier/transport.scn","res://laden/blender/Zeichen.scn"]
func _initialize():
	var seen=0
	var lean=0
	for path in files("res://"):
		var resource=load(path)
		for mesh in Bundle.meshes(resource):
			seen+=1
			assert(path in FREE or Bundle.candidates(mesh).size()<2,path+" buendeln")
			var plain=mesh.shadow_mesh
			if plain==null: continue
			lean+=1
			assert(plain.get_surface_count()==mesh.get_surface_count(),path)
			for i in mesh.get_surface_count():
				assert(levels(mesh,i)==levels(plain,i),path+" Stufen")
	assert(seen>400 and lean>300,"%d %d"%[seen,lean])
	var Fit=load("res://laden/einbau.gd")
	for kind in ["Pendel","Blatt"]: assert(Fit.mesh(kind).has_meta("offen"),kind)
	assert(!Fit.mesh("Front").has_meta("offen"))
	print("MODELLPFLEGE OK ",seen," ",lean)
	quit()
func levels(mesh,i): return RenderingServer.mesh_get_surface(mesh.get_rid(),i).get("lods",[]).size()
func files(folder):
	var list=[]
	for name in DirAccess.get_files_at(folder): if name.ends_with(".scn") or name.ends_with(".res"): list.append(folder.path_join(name))
	for name in DirAccess.get_directories_at(folder): if !name.begins_with("."): list.append_array(files(folder.path_join(name)))
	return list
