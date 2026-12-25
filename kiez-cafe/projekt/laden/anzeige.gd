extends RefCounted

# Live panel for a Blender housing. Redraws only when its text changes.
# A two-sided till carries "LCDKunde" and gets its own guest view.
var view
var title
var main
var foot
var model
var guest
var last=[]

func text(y,h,size,color):
	var l=Label.new()
	l.position=Vector2(32,y)
	l.size=Vector2(704,h)
	l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	l.add_theme_font_override("font",preload("res://fonts/nunito.ttf"))
	l.add_theme_font_size_override("font_size",size)
	l.add_theme_color_override("font_color",Color(color))
	l.clip_text=true
	view.add_child(l)
	return l

func mount(parent,id,p):
	model=load("res://laden/atelier/%d.scn"%id).instantiate()
	parent.add_child(model)
	model.position=p
	light(model.get_node("LCD"))
	if model.has_node("LCDKunde"):
		guest=get_script().new()
		guest.light(model.get_node("LCDKunde"))

func light(panel):
	view=SubViewport.new()
	view.size=Vector2i(768,432)
	view.disable_3d=true
	view.gui_disable_input=true
	panel.add_child(view)
	var bg=ColorRect.new()
	bg.size=view.size
	bg.color=Color("10292b")
	view.add_child(bg)
	var line=ColorRect.new()
	line.position=Vector2(44,88)
	line.size=Vector2(680,4)
	line.color=Color("d9b27b")
	view.add_child(line)
	title=text(4,82,39,"a7e8d2")
	main=text(98,240,54,"fffaf2")
	foot=text(347,72,33,"f7cc85")
	var material=StandardMaterial3D.new()
	material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	material.albedo_texture=view.get_texture()
	panel.material_override=material
	view.render_target_update_mode=SubViewport.UPDATE_ONCE

# The guest reads the same lines unless show_guest supplies its own.
var separate=false
func show_data(heading,value,detail):
	write(heading,value,detail)
	if guest and !separate: guest.write(heading,value,detail)

func show_guest(heading,value,detail):
	separate=true
	guest.write(heading,value,detail)

func write(heading,value,detail):
	var key=[heading,value,detail]
	if key==last: return
	last=key
	title.text=heading
	main.text=value
	var longest=1
	for row in value.split("\n"): longest=maxi(longest,row.length())
	main.add_theme_font_size_override("font_size",clampi(int(1110./longest),25,52))
	foot.text=detail
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
