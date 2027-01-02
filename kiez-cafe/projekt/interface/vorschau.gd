extends RefCounted

# One render per card. The preview has its own world and never accepts input.
static func draw(ui,model,x,y,w,h,focus,span,angle=.32,tilt=.42):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ui.place(holder,x,y,w,h)
	var view=SubViewport.new()
	view.size=Vector2i(w,h)
	view.own_world_3d=true
	view.transparent_bg=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	holder.add_child(view)
	view.add_child(model)
	model.show()
	model.position=Vector3.ZERO
	model.rotation=Vector3(0,angle,0)
	stage(view,focus,span,tilt)
	return holder

# Any stored model, fitted into the frame.
static func model(ui,path,x,y,w,h,angle=-.5):
	var source=load("res://"+path)
	var thing
	if source is Mesh:
		thing=MeshInstance3D.new()
		thing.mesh=source
		thing.material_override=preload("res://kern/farbe.gd").coat()
	else: thing=source.instantiate()
	return fitted(ui,thing,x,y,w,h,angle)

static func fitted(ui,thing,x,y,w,h,angle=-.5):
	thing.transform=Transform3D.IDENTITY
	thing.show()
	var bounds=extent(thing,Transform3D())
	var holder=Node3D.new()
	holder.add_child(thing)
	var size=bounds.size
	# The colours shade everything above the street, so the model hangs just below it.
	thing.position-=bounds.get_center()+Vector3.UP*(size.y*.5+.01)
	return draw(ui,holder,x,y,w,h,-size.y*.5-.01,maxf(.05,maxf(size.y*1.12+Vector2(size.x,size.z).length()*.3,Vector2(size.x,size.z).length()*.8*(1.25 if w<h*1.2 else 1.))),angle,.3)

# Hidden parts and the flat shadow on the floor do not count.
static func extent(node,at):
	var all=AABB()
	if !node.visible: return all
	if node is MeshInstance3D and node.mesh:
		all=at*node.mesh.get_aabb()
		# A tilted model is much smaller than its tilted box.
		if absf(at.basis.y.normalized().y)<.99:
			var points=at*node.mesh.get_faces()
			all=AABB(points[0],Vector3.ZERO)
			for i in range(0,points.size(),maxi(1,points.size()/9000)): all=all.expand(points[i])
	elif node is MultiMeshInstance3D and node.multimesh: all=at*node.multimesh.get_aabb()
	for child in node.get_children():
		if !child is Node3D: continue
		var part=extent(child,at*child.transform)
		if part.size.y>.001: all=part if all.size==Vector3.ZERO else all.merge(part)
	return all

# Camera and three soft lights for a model that stands in the origin.
static func stage(view,focus,span,tilt):
	var camera=Camera3D.new()
	view.add_child(camera)
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=span
	camera.position=Vector3(0,focus+tilt*4.,4.)
	camera.look_at(Vector3.UP*focus)
	camera.current=true
	for i in 3:
		var light=DirectionalLight3D.new()
		view.add_child(light)
		light.rotation_degrees=Vector3(-36,[-34,54,151][i],0)
		light.light_energy=[1.36,.62,.94][i]
		light.light_color=Color(["fff4de","d9ebff","ffd596"][i])

static func face(ui,id,x,y,size,staff=false,role=-1):
	var avatar=preload("res://npc/person.gd").new()
	avatar.build(id,role)
	if staff and role<0: preload("res://npc/schuerze.gd").fit(avatar,true)
	draw(ui,avatar,x,y,size,size,(1.41 if id%2 else 1.53)*avatar.scale.y,.69,-.21,.02)

static func dish(ui,id,x,y,size):
	var art=preload("res://produkte/spezial.gd").make(id-20) if id>=20 else preload("res://produkte/teller.gd").make(id)
	var tall=id in [0,1,12,13,16,17,20,21,25,26,27,28,29,30,32,34]
	draw(ui,art,x,y,size,size,.092 if tall else .04,.342 if tall else .315,.37,.52 if tall else .86)

static var stock_models={}
static func ingredient(id):
	if !stock_models.has(id): stock_models[id]=load("res://interface/atelier/%d.scn"%id)
	return stock_models[id].instantiate()

static func stock(ui,id,x,y,size):
	var height=[.076,.12,.044,.03,.12,.12,.076,.04][id]
	var span=[.205,.29,.327,.327,.29,.29,.205,.226][id]
	draw(ui,ingredient(id),x,y,size,size,height,span,-.42,.42)

static func fitting(ui,id,x,y,size):
	var art=preload("res://ausbau/wohnstudio.gd").make(id)
	var height={7:1.04,8:1.8,9:1.9,14:1.72}.get(id,1.4)
	draw(ui,art,x,y,size,size,height*.5,height*1.35,-.48,.29)

static func upgrade(ui,id,x,y,size):
	if id==2: fitting(ui,7,x,y,size)
	elif id==5:
		var table=ui.g.build.copy_model(ui.g,6)
		draw(ui,table,x,y,size,size,.48,2.85,.61,.55)
	elif id==3:
		var pair=Node3D.new()
		for side in [-1,1]:
			var plate=preload("res://produkte/teller.gd").make(2)
			plate.position.x=side*.144
			pair.add_child(plate)
		draw(ui,pair,x,y,size,size,.04,.6,.35,.77)
	else: dish(ui,[3,0,0,2,6,1][id],x,y,size)
