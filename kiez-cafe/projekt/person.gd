extends Node3D
var phase = 0.0
var fabric = ShaderMaterial.new()
var motion = 0.0
var seated = 0.0
func build(i):
	var female = i % 2 == 1
	var body = MeshInstance3D.new()
	body.mesh = preload("res://female.obj") if female else preload("res://male.obj")
	fabric.shader = preload("res://tailor.gdshader")
	var hair = ["392922", "302120", "a86a38", "69382b", "211c1a", "4b382d"][i % 6]
	fabric.set_shader_parameter("hair", Color(hair))
	fabric.set_shader_parameter("skin", Color(["bb805d", "dd9f7f", "88523d", "ce9171", "eabc94"][i % 5]))
	fabric.set_shader_parameter("coat", Color(["97724c", "366953", "773835", "dcc6ac", "394968", "584458", "946136"][i % 7]))
	fabric.set_shader_parameter("jeans", Color(["232531", "404a58", "33302a"][i % 3]))
	body.material_override = fabric
	add_child(body)
	var g = preload("res://crafts.gd").new(self)
	for side in [-1,1]:
		var ear=Vector3(side*.091,1.486 if female else 1.625,.023)
		g.ball(ear,Vector3(.027,.059,.038),fabric.get_shader_parameter("skin"))
	if female:
		g.ball(Vector3(0, 1.55, 0.029), Vector3(0.191, 0.155, 0.204), hair)
		g.ball(Vector3(0, 1.493, - 0.026), Vector3(0.17, 0.18, 0.116), hair)
		if i % 4 == 1:
			g.ball(Vector3(0, 1.557, - 0.086), Vector3(0.117, 0.115, 0.115), hair)
		else:
			for s in [-1, 1]:
				g.ball(Vector3(s * 0.078, 1.437, 0.018), Vector3(0.056, 0.274, 0.139), hair)
	else:
		g.ball(Vector3(0, 1.699, 0.032), Vector3(0.19, 0.132, 0.209), hair)
		g.ball(Vector3(0, 1.64, - 0.023), Vector3(0.171, 0.158, 0.121), hair)
		if i % 4 == 0:
			g.ball(Vector3(0, 1.575, 0.088), Vector3(0.13, 0.065, 0.09), hair)
	var top = 1.6 if female else 1.744
	if i % 5 == 1:
		g.ball(Vector3(0, top - 0.036, 0.028), Vector3(0.203, 0.149, 0.22), "324353")
		g.ball(Vector3(0, top - 0.065, 0.126), Vector3(0.189, 0.018, 0.144), "253748")
	if i % 3 == 2 and i not in [5, 8]:
		g.ball(Vector3(0, top - 0.489, - 0.174), Vector3(0.334, 0.464, 0.185), "5c4030")
		for side in [-1, 1]: g.rod(Vector3(side * 0.114, top - 0.295, 0.053), Vector3(side * 0.152, top - 0.367, - 0.197), 0.038, "4f3424")
	if i % 4 == 3:
		g.shape("tube", Vector3(0, top - 0.244, 0.038), Vector3(0.21, 0.089, 0.224), "ad5b37")
	phase = i * 1.72
	scale = Vector3(1.0 + 0.046 * (i % 4), 1.0 + 0.017 * (i % 5), 1.0)
	g.shade(0, 0, 0.98, 0.69)
func walk(dt, speed):
	motion = move_toward(motion, minf(1, speed), dt * 6)
	phase += dt * 6.1
	motion *= 1.0 - seated
	fabric.set_shader_parameter("stride", Vector2(sin(phase), cos(phase)) * motion)
	position.y += 0.008 + 0.015 * motion * abs(sin(phase))

func sit(amount):
	if seated != amount:
		seated = amount
		fabric.set_shader_parameter("seated", seated)
		get_child(-1).visible = seated < 0.1
	position.y -= seated * (0.855 * scale.y - 0.562)
