extends RefCounted

const Desk=preload("res://laden/arbeitsplatz.gd")
var mount=Node3D.new()
var panels=[[],[]]
var previous=[]

func build(city):
	city.add_child(mount)
	mount.visible=false
	var a=preload("res://kern/crafts.gd").new(mount,true)
	var m=preload("res://produkte/barista.gd").new(mount)
	for i in 2:
		var x=-1.05+2.10*i
		var c=["ffca78","7df3c4"][i]
		var p=Vector3(x,2.52,-.32)
		for dx in [-.58,.58]:
			a.rod(p+Vector3(dx,.42,0),p+Vector3(dx,1.41,0),.035,"252c35")
		m.casing(p,Vector3(2.035,1.065,.104),.046,"19202a",.42)
		for face in [-1,1]:
			var screen=Node3D.new()
			mount.add_child(screen)
			screen.position=p
			if face<0: screen.rotation.y=PI
			a.box(p+Vector3(0,0,.056*face),Vector3(1.973,.998,.008),"101f2e",Vector3.ZERO,true)
			a.box(p+Vector3(0,.168,.061*face),Vector3(1.84,.012,.004),c,Vector3.ZERO,true)
			var title=Desk.label(screen,["IN ZUBEREITUNG","ABHOLBEREIT"][i],Vector3(0,.331,.069),.119,c)
			title.visibility_range_end=19.
			title.double_sided=false
			var nums=Desk.label(screen,"",Vector3(0,-.139,.07),.218,"fffafa" if i==0 else c)
			nums.visibility_range_end=19.
			nums.double_sided=false
			panels[i].append(nums)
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
			label.pixel_size=(.185 if ids.size()>2 else .239)/64.
