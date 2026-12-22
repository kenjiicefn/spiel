extends SceneTree

const MODELS={"Kundenmonitor":"kundenmonitor","Galerielift":"galerielift","Hubtisch":"hubtisch"}

func _init():
	for label in MODELS:
		var file=ProjectSettings.globalize_path("res://../tests/ausbau/GLB/"+label+".glb")
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file(file,state)==OK)
		var src=doc.generate_scene(state)
		var groups={}
		for part in src.find_children("*","Node3D",true,false):
			if !(part is MeshInstance3D or part is ImporterMeshInstance3D): continue
			var mesh=part.mesh if part is MeshInstance3D else part.mesh.get_mesh()
			var t=part.transform
			var parent=part.get_parent()
			while parent:
				t=parent.transform*t
				parent=parent.get_parent()
			for i in mesh.get_surface_count():
				var material=mesh.surface_get_material(i)
				if !groups.has(material): groups[material]=SurfaceTool.new()
				groups[material].append_from(mesh,i,t)
		assert(!groups.is_empty())
		var model=Node3D.new()
		model.name=MODELS[label]
		for material in groups:
			var part=MeshInstance3D.new()
			part.mesh=groups[material].commit()
			part.material_override=material
			part.name="Teil"+str(model.get_child_count())
			model.add_child(part)
			part.owner=model
			part.visibility_range_end=32.0
			part.visibility_range_end_margin=2.
		var packed=PackedScene.new()
		assert(packed.pack(model)==OK)
		var path="res://ausbau/blender/"
		DirAccess.make_dir_recursive_absolute(path)
		var err=ResourceSaver.save(packed,path+model.name+".scn",ResourceSaver.FLAG_COMPRESS|ResourceSaver.FLAG_BUNDLE_RESOURCES)
		assert(err==OK)
		src.free()
		model.free()
	print("AUSBAU IMPORT OK")
	quit()
