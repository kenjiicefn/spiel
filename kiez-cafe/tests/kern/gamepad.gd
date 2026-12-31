extends SceneTree
# Everything a player needs works from a gamepad, and the hints name its buttons.
var g

func _initialize(): run.call_deferred()

func press(button):
	for down in [true,false]:
		var e=InputEventJoypadButton.new()
		e.button_index=button
		e.pressed=down
		Input.parse_input_event(e)
		Input.flush_buffered_events()
	g._process(.05)

func run():
	g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.resume()
	await process_frame
	var c=g.controls
	assert(!c.pad and c.named("E   ·   Hinsetzen")=="E   ·   Hinsetzen")
	press(JOY_BUTTON_DPAD_UP)
	assert(c.pad and g.page=="phone")
	press(JOY_BUTTON_B)
	assert(g.page=="")
	press(JOY_BUTTON_Y)
	assert(g.page=="desktop" and c.pad)
	press(JOY_BUTTON_B)
	press(JOY_BUTTON_BACK)
	assert(g.page=="journal")
	press(JOY_BUTTON_B)
	press(JOY_BUTTON_X)
	assert(g.jump_height>0. or g.jump_speed>0.)
	for i in 40: g._process(.05)
	press(JOY_BUTTON_LEFT_STICK)
	assert(g.build.active)
	var b=g.build
	var table=6
	b.begin(g,table)
	assert(b.held==table)
	var before=b.turns
	press(JOY_BUTTON_RIGHT_SHOULDER)
	assert(b.turns!=before)
	press(JOY_BUTTON_DPAD_RIGHT)
	var far=b.reach
	press(JOY_BUTTON_DPAD_LEFT)
	assert(b.reach<far)
	press(JOY_BUTTON_B)
	assert(!b.active or b.held<0)
	if b.active: b.finish(g)
	# Names inside a sentence change, letters inside words do not.
	assert(c.named("E   ·   Auf der Theke abstellen")=="A   ·   Auf der Theke abstellen")
	assert(c.named("Kasse B  ·  E  ·  Espresso abgeben")=="Kasse B  ·  A  ·  Espresso abgeben")
	assert(c.named("F · Tür öffnen")=="Kreuz rechts · Tür öffnen")
	assert(c.named("Klick   Platzieren      /      R oder Mausrad   Drehen      /      Esc   Abbrechen",true)=="A   Platzieren      /      RB   Drehen      /      B   Abbrechen")
	g.pos=Vector2(-2.7,-3.05)
	g.yaw=0.
	g.pitch=0.
	g._process(.05)
	print("Hinweis ",g.hint.text)
	assert(g.hint.visible and g.hint.text.begins_with("A   ·"))
	var e=InputEventKey.new()
	e.keycode=KEY_SHIFT
	e.pressed=true
	Input.parse_input_event(e)
	Input.flush_buffered_events()
	g._process(.05)
	assert(!c.pad and g.hint.text.begins_with("E   ·"))
	print("GAMEPAD OK")
	quit()
