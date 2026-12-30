extends RefCounted

const Desk=preload("res://laden/arbeitsplatz.gd")
const Fit=preload("res://laden/einbau.gd")
var mount=Node3D.new()
var panels=[[],[]]
var previous=[]

func build(city):
	city.add_child(mount)
	mount.visible=false
	for i in 2:
		var x=(i-.5)*1.57
		var c=["ffca78","7df3c4"][i]
		# High and far enough in front to see the whole menu below them from the door.
		var p=Vector3(x,3.19,.55)
		var display=preload("res://laden/blender/abholbildschirm.scn").instantiate()
		mount.add_child(display)
		display.position=p
		for face in [-1,1]:
			var screen=Node3D.new()
			mount.add_child(screen)
			screen.position=p
			if face<0: screen.rotation.y=PI
			var film=ShaderMaterial.new()
			film.shader=preload("res://laden/fernseher.gdshader")
			var glass=Fit.put(screen,"Bildflaeche",Vector3(0,.006,.056))
			glass.scale=Vector3(1.417,.785,1)
			glass.material_override=film
			Fit.put(screen,"Anzeigerahmen%d"%i)
			var title=Desk.label(screen,["IN ZUBEREITUNG","ABHOLBEREIT"][i],Vector3(0,.266,.06),.099,c)
			var nums=Desk.label(screen,"",Vector3(0,-.108,.06),.17,"fffafa" if i==0 else c)
			for label in [title,nums]:
				label.visibility_range_end=19.
				label.double_sided=false
				label.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			panels[i].append(nums)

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
