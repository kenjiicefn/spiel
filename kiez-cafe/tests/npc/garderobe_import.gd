extends SceneTree
# Turns the garments of garderobe.py into meshes for tailor.gdshader. The part
# goes into UV.x like on the body: 9 coat cloth, 10 skirt, 11 leather, 12 metal.
const PARTS={"ffffff":9.,"808080":10.,"404040":11.,"202020":12.}
func _initialize():
	for key in OS.get_cmdline_user_args():
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		if doc.append_from_file(OS.get_environment("KIEZ_OUT").path_join(key+".glb"),state)!=OK:
			push_error(key)
			quit(1)
			return
		var model=doc.generate_scene(state)
		var source=model.find_children("*","MeshInstance3D",true,false)[0].mesh
		var tool=SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in source.get_surface_count():
			var part=PARTS[source.surface_get_material(i).resource_name.split("/")[0]]
			var a=source.surface_get_arrays(i)
			for k in a[Mesh.ARRAY_INDEX]:
				tool.set_normal(a[Mesh.ARRAY_NORMAL][k])
				tool.set_uv(Vector2(part/12.,1.))
				tool.add_vertex(a[Mesh.ARRAY_VERTEX][k])
		tool.index()
		var mesh=ImporterMesh.new()
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,tool.commit_to_arrays())
		mesh.generate_lods(25.,60.,[])
		if ResourceSaver.save(mesh.get_mesh(),"res://npc/modelle/%s.res"%key,ResourceSaver.FLAG_COMPRESS)!=OK: quit(1)
		print("GARDEROBE ",key," ",mesh.get_surface_arrays(0)[Mesh.ARRAY_INDEX].size()/3," Dreiecke")
		model.free()
	quit()
