extends RefCounted

const Desk=preload("res://laden/arbeitsplatz.gd")
var mount=Node3D.new()
var panels=[[],[]]
var previous=[]

const FRAME="24292d"
const TRIM="898784"

func build(city):
	city.add_child(mount)
	mount.visible=false
	var a=preload("res://kern/crafts.gd").new(mount,true)
	var m=preload("res://produkte/barista.gd").new(mount)
	for i in 2:
		var x=(i-.5)*1.57
		var c=["ffca78","7df3c4"][i]
		var p=Vector3(x,2.52,-.32)
		# Ceiling plate, telescopic mount, power lead and pivot.
		m.casing(p+Vector3.UP*1.358,Vector3(.34,.055,.22),.018,FRAME,.54)
		for side in [-1,1]:
			for d in [-1,1]:
				a.shape("tube",p+Vector3(.13*side,1.323,.075*d),Vector3(.023,.016,.023),TRIM)
		for r in [[.417,.93,.043],[.895,1.337,.065],[.87,.925,.079],[1.3,1.335,.094]]:
			a.rod(p+Vector3.UP*r[0],p+Vector3.UP*r[1],r[2],FRAME)
		a.rod(p+Vector3(.049,.45,0),p+Vector3(.049,1.33,0),.012,"141517")
		for y in [.65,1.14]: a.box(p+Vector3(.032,y,0),Vector3(.06,.018,.036),TRIM)
		m.casing(p+Vector3.UP*.43,Vector3(.24,.065,.067),.015,FRAME,.38)
		a.rod(p+Vector3(-.085,.451,0),p+Vector3(.085,.451,0),.057,TRIM)
		m.casing(p,Vector3(1.47,.838,.083),.024,"50565c",.62)
		for face in [-1,1]:
			var screen=Node3D.new()
			mount.add_child(screen)
			screen.position=p
			if face<0: screen.rotation.y=PI
			var h=preload("res://kern/crafts.gd").new(screen,true)
			m.casing(p+Vector3(0,0,.044*face),Vector3(1.46,.829,.021),.01,"111519",.23)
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
			for side in [-1,1]:
				for k in 18:
					h.box(Vector3(side*(.32+k*.016),-.402,.056),Vector3(.009,.004,.002),"030507")
			var title=Desk.label(screen,["IN ZUBEREITUNG","ABHOLBEREIT"][i],Vector3(0,.266,.06),.099,c)
			var nums=Desk.label(screen,"",Vector3(0,-.108,.06),.17,"fffafa" if i==0 else c)
			for label in [title,nums]:
				label.visibility_range_end=19.
				label.double_sided=false
				label.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			panels[i].append(nums)
			h.finish()
	a.finish()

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
