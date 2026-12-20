extends RefCounted

# A profile belongs to this player, independent of the host's café save.
const PATH="user://figur.cfg"
const PROFILE_IDS=[9,3,2,4,1,6,0,13] # Keep saved proportions and the same stride across peers.
const MODELS=[17,3,0,6,7,4,18,11]
const CUTS=["Dutt","Locken","Bart & Brille","Kurz & Bart","Dutt & Cap","Mütze & Brille","Kurz","Ohrstecker"]
const PALETTES=[
	["542f24","744331","915637","b57352","cd906b","dda079","efbf99","f5d2ba"],
	["201918","4a2d24","824632","be6e36","d5a467","e7cd99","a4a2a3","633457"],
	["133f3c","196451","a53f2a","ca853d","e1ceaa","33486d","623458","242434"],
	["242635","40536f","566764","482d2b","9b896f","5c414b","414040","25231f"]]
var values=[0,4,1,0,1,1,0,0]
var details=false
var angle=0.
var close_up=false
var model
var error=""

func load_profile():
	var cfg=ConfigFile.new()
	if cfg.load(PATH)!=OK: return
	for i in values.size():
		var v=cfg.get_value("look",str(i),values[i])
		if v is int and v>=0 and v<(4 if i>=6 else 3 if i==5 else 8): values[i]=v

func save_profile():
	var cfg=ConfigFile.new()
	for i in values.size(): cfg.set_value("look",str(i),values[i])
	return cfg.save(PATH)

func confirm(ui):
	if save_profile()==OK:
		ui.g.menu("pause" if ui.g.playing else "home")
	else:
		error="Profil konnte nicht gespeichert werden."
		ui.refresh()

func choose(ui,i,k):
	if i==-1: angle+=k*PI/4
	elif i==-2: close_up=!close_up
	elif i==-3:
		details=!details
		close_up=details
	else: values[i]=k
	ui.refresh()

func make_model():
	var avatar=preload("res://npc/person.gd").new()
	var shape=MODELS[values[0]]
	avatar.build(PROFILE_IDS[values[0]],shape)
	var cloth=avatar.fabric
	var old_skin=cloth.get_shader_parameter("skin")
	var old_hair=cloth.get_shader_parameter("hair")
	var skin=Color(PALETTES[0][values[1]])
	var hair=Color(PALETTES[1][values[2]])
	for i in 4: cloth.set_shader_parameter(["skin","hair","coat","jeans"][i],Color(PALETTES[i][values[i+1]]))
	for part in avatar.get_children():
		if part is MeshInstance3D and part.material_override is StandardMaterial3D:
			var paint=part.material_override.albedo_color
			if part.name=="Cloth" or paint.is_equal_approx(old_skin) or paint.is_equal_approx(old_hair):
				part.material_override=part.material_override.duplicate()
				part.material_override.albedo_color=cloth.get_shader_parameter("coat") if part.name=="Cloth" else (skin if paint.is_equal_approx(old_skin) else hair)
		if part is MultiMeshInstance3D:
			var mesh=part.multimesh
			for i in mesh.instance_count:
				var tint=mesh.get_instance_color(i)
				for k in 3:
					if tint.to_html(false)==old_hair.lightened(.025*k).to_html(false):
						mesh.set_instance_color(i,hair.lightened(.025*k))
						break
	if values[6] or values[7]:
		# Person.sit toggles the last child. Keep glasses and earrings visible.
		var standing=avatar.get_child(-1)
		accessories(avatar,MODELS[values[0]])
		avatar.move_child(standing,-1)
	avatar.scale.x*=[.91,1.,1.09][values[5]]
	avatar.rotation.y=angle
	return avatar

func accessories(avatar,shape_id):
	var a=preload("res://kern/crafts.gd").new(avatar,true)
	var small=shape_id%2==1
	var eye_height=1.498 if small else 1.64
	var front=.119 if small else .139
	for side in [-1,1]:
		if values[6]>0 and shape_id%4!=0:
			var metal=["","d9b685","283332","87452f"][values[6]]
			var center=Vector3(side*.034,eye_height,front)
			for j in 28:
				var p=TAU*j/28
				var q=TAU*(j+1)/28
				var source=Vector3(cos(p)*.027,sin(p)*.023,0)
				var dest=Vector3(cos(q)*.027,sin(q)*.023,0)
				a.rod(center+source,center+dest,.0036,metal)
			var hinge=center+Vector3(side*.027,.004,0)
			a.ball(hinge,Vector3(.007,.006,.007),metal)
			a.rod(hinge,Vector3(.09*side,eye_height,.028),.0037,metal)
			a.rod(center-Vector3(side*.027,0,0),Vector3(0,eye_height+.004,front+.002),.0035,metal)
		if values[7]>0:
			var ear=Vector3(side*.085,eye_height-.028,.036)
			a.ball(ear,Vector3.ONE*.012,"dbab63")
			if values[7]==1: a.ball(ear+Vector3(0,-.007,.004),Vector3.ONE*.016,"f7edd1")
			else:
				var metal="dbab63" if values[7]==2 else "c1c5c6"
				for i in 20:
					var p=TAU*i/20
					var q=TAU*(i+1)/20
					a.rod(ear+Vector3(cos(p),sin(p)-1.,0)*.016,ear+Vector3(cos(q),sin(q)-1.,0)*.016,.0032,metal)
	a.finish()

func rotate(event):
	if event is InputEventMouseMotion and event.button_mask&MOUSE_BUTTON_MASK_LEFT and is_instance_valid(model):
		angle=wrapf(angle+event.relative.x*.012,-PI,PI)
		model.rotation.y=angle
		model.get_viewport().render_target_update_mode=SubViewport.UPDATE_ONCE

func details_page(ui):
	var fixed=MODELS[values[0]] in [0,4]
	ui.txt("Brille",659,319,165,44,19)
	for j in 4:
		ui.btn(["Ohne","Gold","Schwarz","Kupfer"][j],816+j*132,319,125,44,choose.bind(ui,6,j),ui.GREEN if values[6]==j else ui.PAPER,17,fixed)
	ui.txt("Bei diesem Stil ist die Brille fest dabei." if fixed else "Die Fassung folgt dem gewählten Gesichtsmodell.",659,370,681,41,17,ui.SOFT)
	ui.txt("Ohrschmuck",659,440,165,44,19)
	for j in 4:
		ui.btn(["Standard","Perlen","Goldringe","Silberringe"][j],816+j*132,440,125,44,choose.bind(ui,7,j),ui.GREEN if values[7]==j else ui.PAPER,17)
	ui.txt("Ziehe mit der Maus über die Figur, um sie zu drehen.",659,518,680,55,18,ui.SOFT)

func page(ui):
	ui.box(56,42,1328,726,ui.BG,22)
	ui.box(77,63,536,684,"173a39",18)
	ui.txt("DEIN PROFIL     /     3D",108,83,400,40,17,ui.MINT)
	preview(ui,88,128,514,528)
	ui.btn("↶",109,672,77,50,choose.bind(ui,-1,-1),ui.GREEN,25)
	ui.btn("Ganzkörper" if close_up else "Nahansicht",201,672,286,50,choose.bind(ui,-2,0),ui.MINT)
	ui.btn("↷",502,672,77,50,choose.bind(ui,-1,1),ui.GREEN,25)
	ui.txt("Deine Figur",657,78,365,63,42)
	ui.btn("Farben & Statur" if details else "Brille & Schmuck",1069,86,268,48,choose.bind(ui,-3,0),ui.INK,18)
	ui.txt("Frisur und Accessoires",659,158,600,34,19,ui.SOFT)
	for i in CUTS.size():
		ui.btn(CUTS[i],659+int(i%4)*171,201+int(i/4)*51,164,45,choose.bind(ui,0,i),ui.GREEN if values[0]==i else ui.PAPER,16)
	if details: details_page(ui)
	else:
		for row in 4:
			var y=319+row*61
			ui.txt(["Hautton","Haare","Oberteil","Hose"][row],659,y,166,46,19)
			for j in 8:
				var x=836+j*63
				if values[row+1]==j: ui.box(x-4,y-4,56,54,ui.GOLD,9)
				ui.btn("",x,y,48,46,choose.bind(ui,row+1,j),PALETTES[row][j])
		ui.txt("Statur",659,568,166,46,19)
		for i in 3:
			ui.btn(["Schmal","Normal","Breit"][i],836+i*169,568,160,46,choose.bind(ui,5,i),ui.GREEN if values[5]==i else ui.PAPER,18)
	ui.txt(error if error else "Lokales Profil · Änderungen gelten im Koop ab dem nächsten Beitritt.",659,627,695,36,17,ui.SOFT)
	ui.tab("Verwerfen",659,681,244,54,"pause" if ui.g.playing else "home","e2ebe3")
	ui.btn("Profil speichern",919,681,415,54,confirm.bind(ui),ui.GREEN,20)

func preview(ui,x,y,width,height,guest=-1):
	var pane=SubViewportContainer.new()
	ui.place(pane,x,y,width,height)
	if guest<0 and ui.g.page=="figur":
		pane.gui_input.connect(rotate)
		pane.mouse_default_cursor_shape=Control.CURSOR_DRAG
	var view=SubViewport.new()
	view.size=Vector2i(width,height)
	view.transparent_bg=true
	view.own_world_3d=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	pane.add_child(view)
	if guest>=0:
		model=preload("res://npc/person.gd").new()
		model.build(guest)
		model.rotation.y=angle
	else:
		model=make_model()
	view.add_child(model)
	var cam=Camera3D.new()
	view.add_child(cam)
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=.77 if close_up else 2.16
	var shape_id=guest if guest>=0 else MODELS[values[0]]
	var eye_height=(1.46 if shape_id%2 else 1.59)*model.scale.y
	cam.position=Vector3(0,eye_height if close_up else .95,3)
	cam.current=true
	for i in 3:
		var light=DirectionalLight3D.new()
		light.rotation_degrees=Vector3(-32,[-37,58,158][i],0)
		light.light_energy=[1.28,.65,.95][i]
		light.light_color=Color(["fff0db","d6ecff","ffc987"][i])
		view.add_child(light)
