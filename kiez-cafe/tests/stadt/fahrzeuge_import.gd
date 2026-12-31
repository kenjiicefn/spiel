extends SceneTree
# Builds stadt/fahrzeuge/N.scn: Karosserie, Axle0, Axle1 and Fahrer.
# Run from projekt with KIEZ_OUT pointing at the output of fahrzeuge.py.
const Merge=preload("res://../tests/stadt/verschmelzen.gd")
var src

func load_mesh(key):
	var doc=GLTFDocument.new()
	var state=GLTFState.new()
	state.create_animations=false
	if doc.append_from_file(src.path_join(key+".glb"),state)!=OK: return null
	var model=doc.generate_scene(state)
	var item=model.find_children("*","MeshInstance3D",true,false)[0]
	var mesh=item.mesh
	model.free()
	return mesh

func bake(source,paints):
	var mesh=ImporterMesh.new()
	var rest=ArrayMesh.new()
	for i in source.get_surface_count():
		var paint=source.surface_get_material(i)
		var tone=paint.resource_name.substr(0,6)
		var data=source.surface_get_arrays(i)
		if tone in paints:
			# Car paint reflects the sky, so it keeps its own material.
			var coat=StandardMaterial3D.new()
			coat.resource_name=tone
			coat.albedo_color=Color(tone)
			coat.metallic=.12
			coat.metallic_specular=.6
			coat.roughness=.24
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,data,[],{},coat,"")
		else:
			if tone=="cbe6ed":
				paint=StandardMaterial3D.new()
				paint.resource_name="cbe6ed scheibe"
				paint.albedo_color=Color(.16,.23,.25,.46)
				paint.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
				paint.roughness=.06
				paint.metallic_specular=.7
			rest.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
			rest.surface_set_material(rest.get_surface_count()-1,paint)
	var merged=Merge.merge(rest)
	for i in merged.get_surface_count():
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,merged.get_surface_arrays(i),[],{},merged.get_surface_material(i))
	mesh.generate_lods(25.,60.,[])
	return mesh.get_mesh()

func part(model,label,mesh,at=Vector3.ZERO):
	var item=MeshInstance3D.new()
	item.name=label
	item.mesh=mesh
	item.position=at
	model.add_child(item)
	item.owner=model
	return item

func _initialize():
	src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://stadt/fahrzeuge/"
	DirAccess.make_dir_recursive_absolute(dest)
	var people=range(4).map(func(i): return bake(load_mesh("Fahrer%d"%i),[]))
	# With "-- Fahrer" only the people at the wheel change.
	if "Fahrer" in OS.get_cmdline_user_args():
		for file in DirAccess.get_files_at(dest):
			var model=load(dest+file).instantiate()
			model.get_node("Fahrer").mesh=people[seat_of(int(file.get_basename().trim_prefix("park")))+2*int(file.begins_with("park"))&3]
			var scene=PackedScene.new()
			if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+file,ResourceSaver.FLAG_COMPRESS)!=OK: quit(1)
			model.free()
			print("FAHRER ",file)
		quit()
		return
	for k in 8:
		var driver=people[seat_of(k)]
		var body=load_mesh("Fahrzeug%d"%k)
		if body==null: continue
		var info=JSON.parse_string(FileAccess.get_file_as_string(src.path_join("Fahrzeug%d.json"%k)))
		var model=Node3D.new()
		model.name="Fahrzeug%d"%k
		var mesh=bake(body,[info.paint,info.two])
		part(model,"Karosserie",mesh)
		for i in 2: part(model,"Axle%d"%i,bake(load_mesh("Fahrzeug%d_Achse%d"%[k,i]),[]),Vector3((i*2-1)*info.axle*.001,.35,0))
		var seat=Vector3(info.seat[0],info.seat[1],info.seat[2])*.001
		var man=part(model,"Fahrer",driver,seat)
		# Taller cabins show more of the driver, low roofs less.
		var room=info.roof*.001-seat.y-.06
		man.position.y+=minf(0.,room-.53)
		man.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var scene=PackedScene.new()
		if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+"%d.scn"%k,ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		var count=0
		for n in model.get_children(): count+=n.mesh.get_faces().size()/3
		print("FAHRZEUG ",k," ",mesh.get_aabb()," ",count)
		model.free()
		if FileAccess.file_exists(src.path_join("Park%d.glb"%k)) and !parked(k,info,people[seat_of(k)+2&3],dest):
			quit(1)
			return
	quit()

# Which of the four people drives car k, the parked twin gets somebody else.
func seat_of(k): return [0,1,3,2][k%4]

# Same car with a front door that opens, for the parking bays.
func parked(k,info,driver,dest):
	var extra=JSON.parse_string(FileAccess.get_file_as_string(src.path_join("Park%d.json"%k)))
	var model=Node3D.new()
	model.name="Parkwagen%d"%k
	part(model,"Karosserie",bake(load_mesh("Park%d"%k),[info.paint,info.two]))
	for i in 2: part(model,"Axle%d"%i,bake(load_mesh("Fahrzeug%d_Achse%d"%[k,i]),[]),Vector3((i*2-1)*info.axle*.001,.35,0))
	var seat=Vector3(info.seat[0],info.seat[1],info.seat[2])*.001
	var man=part(model,"Fahrer",driver,seat)
	man.position.y+=minf(0.,info.roof*.001-seat.y-.59)
	man.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	part(model,"Tuer",bake(load_mesh("Park%d_Tuer"%k),[info.paint,info.two]),Vector3(extra.hinge[0],0,extra.hinge[2])*.001)
	# Passenger seat, read by the arrival animation.
	model.set_meta("sitz",Vector3(extra.seat[0],extra.seat[1],extra.seat[2])*.001)
	model.set_meta("boden",extra.floor*.001)
	var scene=PackedScene.new()
	var result=scene.pack(model)==OK and ResourceSaver.save(scene,dest+"park%d.scn"%k,ResourceSaver.FLAG_COMPRESS)==OK
	print("PARKWAGEN ",k," ",model.get_meta("sitz")," Tür ",model.get_node("Tuer").position," ",model.get_node("Tuer").get_aabb())
	model.free()
	return result
