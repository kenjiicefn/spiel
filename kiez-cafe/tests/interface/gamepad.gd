extends SceneTree
# Office menus with a gamepad: areas, pages and a mark that stays in place.
func _initialize(): run.call_deferred()
func press(button):
	var e=InputEventJoypadButton.new()
	e.button_index=button
	e.pressed=true
	return e
func pull(axis,value):
	var e=InputEventJoypadMotion.new()
	e.axis=axis
	e.axis_value=value
	return e
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var u=g.screens
	await process_frame
	g.controls.pad=true
	g.menu("desk")
	await process_frame
	await process_frame
	var first=root.gui_get_focus_owner()
	assert(first is Button and first.global_position.y>120.)
	# The mark returns to its spot after the page was drawn again.
	var all=u.padding.open_buttons(u)
	all[-1].grab_focus()
	var spot=all[-1].get_global_rect().get_center()
	u.refresh()
	await process_frame
	await process_frame
	var again=root.gui_get_focus_owner()
	assert(again!=null and again.get_global_rect().get_center().distance_to(spot)<2.)
	# Shoulder buttons turn areas, triggers turn pages, once per pull.
	assert(u.padding.handle(u,press(JOY_BUTTON_RIGHT_SHOULDER)) and g.page=="buy")
	assert(u.padding.handle(u,press(JOY_BUTTON_LEFT_SHOULDER)) and g.page=="desktop")
	assert(u.padding.handle(u,press(JOY_BUTTON_LEFT_SHOULDER)) and g.page=="journal")
	assert(u.padding.handle(u,pull(JOY_AXIS_TRIGGER_RIGHT,.9)) and u.work.current=="netz")
	assert(!u.padding.handle(u,pull(JOY_AXIS_TRIGGER_RIGHT,1.)))
	assert(!u.padding.handle(u,pull(JOY_AXIS_TRIGGER_RIGHT,.1)))
	assert(u.padding.handle(u,pull(JOY_AXIS_TRIGGER_RIGHT,.9)) and u.work.current=="staedte")
	# Every page of the office can be reached and offers a button.
	for area in u.work.PAGES.size():
		for entry in u.work.PAGES[area]:
			u.work.go(u,entry[0])
			assert(u.padding.choose(u)!=null,entry[0])
	g.menu("pause")
	assert(!u.padding.handle(u,press(JOY_BUTTON_RIGHT_SHOULDER)))
	# With mouse and keyboard nothing is marked.
	g.controls.pad=false
	g.menu("desk")
	await process_frame
	await process_frame
	assert(root.gui_get_focus_owner()==null)
	print("GAMEPAD OK")
	quit()
