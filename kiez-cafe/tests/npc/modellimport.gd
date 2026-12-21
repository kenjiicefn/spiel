extends SceneTree

const MODELS={"Loeffel":"loeffel", "Brot": "brot", "Croissant": "croissant", "Kakao": "kakao", "Milcheis": "milcheis", "Mokkaeis": "mokkaeis", "Panino": "panino", "Torte": "torte", "Waffel": "waffel"}

func _init():
	for label in MODELS:
		if OS.get_cmdline_user_args().size() and !OS.get_cmdline_user_args().has(label): continue
		var file=ProjectSettings.globalize_path("res://../tests/npc/GLB/"+label+".glb")
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file(file,state)==OK)
		var src=doc.generate_scene(state)
		var groups={}
		for part in src.find_children("*","MeshInstance3D",true,false):
			var t=part.transform
			var parent=part.get_parent()
			while parent:
				t=parent.transform*t
				parent=parent.get_parent()
			for i in part.mesh.get_surface_count():
				var material=part.get_active_material(i)
				if !groups.has(material): groups[material]=SurfaceTool.new()
				groups[material].append_from(part.mesh,i,t)
		var model=Node3D.new()
		model.name=MODELS[label]
		for material in groups:
			var part=MeshInstance3D.new()
			part.mesh=groups[material].commit()
			part.material_override=material
			part.name="Teil"+str(model.get_child_count())
			model.add_child(part)
			part.owner=model
			part.visibility_range_end=12.0
			part.visibility_range_end_margin=2.
		var packed=PackedScene.new()
		assert(packed.pack(model)==OK)
		var path="res://npc/blender/"
		DirAccess.make_dir_recursive_absolute(path)
		var err=ResourceSaver.save(packed,path+model.name+".scn",ResourceSaver.FLAG_COMPRESS|ResourceSaver.FLAG_BUNDLE_RESOURCES)
		assert(err==OK)
		src.free()
		model.free()
	print("NPC IMPORT OK")
	quit()
