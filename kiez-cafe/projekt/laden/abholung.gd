extends RefCounted

const Desk=preload("res://laden/arbeitsplatz.gd")
var mount=Node3D.new()
var panels=[[],[]]
var previous=[]

const TRIM="898784"

func build(city):
	city.add_child(mount)
	mount.visible=false
	for i in 2:
		var x=(i-.5)*1.57
		var c=["ffca78","7df3c4"][i]
		# High enough to keep the menu behind them readable from the entrance.
		var p=Vector3(x,2.98,-.32)
		var display=preload("res://laden/blender/abholbildschirm.scn").instantiate()
		mount.add_child(display)
		display.position=p
		for face in [-1,1]:
			var screen=Node3D.new()
			mount.add_child(screen)
			screen.position=p
			if face<0: screen.rotation.y=PI
			var h=preload("res://kern/crafts.gd").new(screen,true)
			var glass=MeshInstance3D.new()
			glass.mesh=QuadMesh.new()
			glass.mesh.size=Vector2(1.417,.785)
			glass.position=Vector3(0,.006,.056)
			var film=ShaderMaterial.new()
			film.shader=preload("res://laden/fernseher.gdshader")
			glass.material_override=film
			screen.add_child(glass)
			h.box(Vector3(0,.143,.058),Vector3(1.316,.005,.002),c,Vector3.ZERO,true)
			h.box(Vector3(0,-.401,.056),Vector3(.089,.006,.002),TRIM)
			h.ball(Vector3(.666,-.401,.057),Vector3(.011,.005,.004),"79ffbf",true)
			var title=Desk.label(screen,["IN ZUBEREITUNG","ABHOLBEREIT"][i],Vector3(0,.266,.06),.099,c)
			var nums=Desk.label(screen,"",Vector3(0,-.108,.06),.17,"fffafa" if i==0 else c)
			for label in [title,nums]:
				label.visibility_range_end=19.
				label.double_sided=false
				label.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			panels[i].append(nums)
			h.finish()

func show_numbers(enabled,waiting,ready):
	mount.visible=enabled
	if !enabled or previous==[waiting,ready]: return
	previous=[waiting,ready]
	for i in 2:
		var ids=previous[i]
		var text="—"
		if ids.size()>0:
			text="   ".join(ids.slice(0,2))
			if ids.size()>2: text+="\n"+"   ".join(ids.slice(2,4))
		for label in panels[i]:
			label.text=text
			label.pixel_size=(.149 if ids.size()>2 else .188)/64.
