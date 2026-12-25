extends RefCounted


var meshes = {}
var batches = {}
var materials = {}
var holder: Node3D
var batch = false
var sight = []

func _init(parent: Node3D, merge: bool = false):
	holder = parent
	batch = merge
	meshes.box = BoxMesh.new()
	meshes.bevel = preload("res://kern/kanten.gd").mesh()
	var ball = SphereMesh.new()
	ball.radius = 0.5
	ball.height = 1.0
	ball.radial_segments = 18
	ball.rings = 10
	meshes.ball = ball
	for i in 4:
		var mesh = CylinderMesh.new()
		mesh.bottom_radius = 0.5
		mesh.top_radius = [0.0, 0.5, 0.32, 0.15][i]
		mesh.height = 1.0
		mesh.radial_segments = 28
		mesh.rings = 0
		meshes[["cone", "tube", "pot", "fir"][i]] = mesh
	# Same silhouettes with fewer facets for beads, wires and other tiny parts.
	var bead=SphereMesh.new()
	bead.radius=.5
	bead.height=1.
	bead.radial_segments=9
	bead.rings=4
	meshes.bead=bead
	var pebble=SphereMesh.new()
	pebble.radius=.5
	pebble.height=1.
	pebble.radial_segments=12
	pebble.rings=6
	meshes.pebble=pebble
	for name in ["wire","pipe"]:
		var thin=CylinderMesh.new()
		thin.bottom_radius=.5
		thin.top_radius=.5
		thin.height=1.
		thin.radial_segments=8 if name=="wire" else 14
		thin.rings=0
		meshes[name]=thin
	var star = SurfaceTool.new()
	star.begin(Mesh.PRIMITIVE_TRIANGLES)
	for face in [-1, 1]:
		for i in 10:
			var a = Vector2.DOWN.rotated(i * PI / 5.0) * (0.5 if i % 2 == 0 else 0.235)
			var b = Vector2.DOWN.rotated((i + 1) * PI / 5.0) * (0.235 if i % 2 == 0 else 0.5)
			star.add_vertex(Vector3(0, 0, face * 0.16))
			star.add_vertex(Vector3(a.x, a.y, 0))
			star.add_vertex(Vector3(b.x, b.y, 0))
	star.generate_normals()
	meshes.star = star.commit()

func mat(color: Color, glow: bool, instance: bool) -> StandardMaterial3D:
	var key = color.to_html() + str(glow) + str(instance)
	if materials.has(key): return materials[key]
	var m = StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = .62
	if color.to_html(false) in METALS:
		m.metallic=.63
		m.roughness=.29
	m.vertex_color_use_as_albedo = instance
	m.vertex_color_is_srgb = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if glow:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	materials[key] = m
	return m

const METALS=["b4c1be","cb9351","dbab63","958e81","c8b596","efb661","6b7272","d6ae6e","ddb270","aab4b6"]
const ENAMEL=["8d4030","336258","66848d","977044","963e4d","315265","242e31","28506a","cc6329"]
const FABRIC=["588c7c","2c6862","22554f","94472f"]
func shape(kind: String, p: Vector3, size: Vector3, paint, rot: Vector3 = Vector3.ZERO, glow: bool = false):
	var color = Color(paint) if typeof(paint) == TYPE_STRING else paint
	if kind=="box" and !glow and size[size.min_axis_index()]>=.025 and size[size.max_axis_index()]<=1.65:
		kind="bevel"
	if batch:
		var broad=maxf(size.x,size.z)
		if kind=="ball":
			broad=maxf(broad,size.y)
			if broad<.075: kind="bead"
			elif broad<.22: kind="pebble"
		elif kind=="tube":
			if broad<.032: kind="wire"
			elif broad<.13: kind="pipe"
	var trans = Transform3D(Basis.from_euler(rot).scaled_local(size), p)
	if batch:
		var key = "%s|%d|%d|%d" % [kind, int(glow), floori(p.x / 32.0), floori(p.z / 32.0)]
		if not batches.has(key): batches[key] = []
		var hex=color.to_html(false)
		var finish_id=4 if hex in ["b38354","d9b685","d1b78c"] else 1 if hex in METALS else (2 if hex in ENAMEL else (3 if hex in FABRIC else 0))
		batches[key].append([trans, color,finish_id])
		return
	var piece = MeshInstance3D.new()
	piece.mesh = meshes[kind]
	piece.material_override = mat(color, glow, false)
	piece.transform = trans
	holder.add_child(piece)
	return piece

func finish():
	for unlit in [false, true]:
		var m = ShaderMaterial.new()
		m.shader = preload("res://sight.gdshader")
		m.set_shader_parameter("unlit", unlit)
		m.set_shader_parameter("surface", preload("res://surface.png"))
		m.set_shader_parameter("oak", preload("res://ware/oak.png"))
		sight.append(m)
	for k in batches:
		var parts = k.split("|")
		var mm = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.use_custom_data = true
		mm.mesh = meshes[parts[0]]
		mm.instance_count = batches[k].size()
		var instance = MultiMeshInstance3D.new()
		instance.multimesh = mm
		instance.material_override = sight[int(parts[1])]
		if parts[0].begins_with("pack") or parts[0].begins_with("bag"):
			var label=StandardMaterial3D.new()
			label.albedo_texture=load("res://ware/"+parts[0].replace("bag","pack")+".png")
			label.roughness=.54
			instance.material_override=label
			instance.visibility_range_end=22.
			instance.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if parts[1]=="1" or parts[0]=="bead": instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for i in mm.instance_count:
			mm.set_instance_transform(i, batches[k][i][0])
			mm.set_instance_color(i, batches[k][i][1])
			mm.set_instance_custom_data(i,Color(batches[k][i][2]/4.,0,0,1))
		holder.add_child(instance)
	batches.clear()

func box(p: Vector3, size: Vector3, c, rot: Vector3 = Vector3.ZERO, light = false):
	return shape("box", p, size, c, rot, light)

func ball(p: Vector3, size: Vector3, c, light = false):
	return shape("ball", p, size, c, Vector3.ZERO, light)

func rod(a: Vector3, b: Vector3, w: float, c, light = false):
	var basis = Basis(Quaternion(Vector3.UP, (b - a).normalized()))
	return shape("tube", (a + b) * 0.5, Vector3(w, a.distance_to(b), w), c, basis.get_euler(), light)

func gift(p: Vector3, s: float, c):
	var ribbon = "ffcd66"
	box(p + Vector3.UP * s * 0.4, Vector3(1, 0.8, 1) * s, c)
	box(p + Vector3.UP * s * 0.69, Vector3(1.05, 0.2, 1.05) * s, c)
	for size in [Vector3(0.16, 0.82, 1.06), Vector3(1.06, 0.82, 0.16)]:
		box(p + Vector3.UP * s * 0.4, size * s, ribbon)
	for i in [-1, 1]:
		ball(p + Vector3(i * 0.13, 0.85, 0) * s, Vector3(0.33, 0.18, 0.17) * s, ribbon)

func fairy(a: Vector3, b: Vector3, n: int, dip: float = 0.6):
	var last = a
	for i in range(1, n + 1):
		var t = float(i) / n
		var point = a.lerp(b, t) - Vector3.UP * 4.0 * t * (1.0 - t) * dip
		rod(last, point, 0.031, "253047")
		ball(point - Vector3.UP * 0.085, Vector3(0.125, 0.178, 0.125), ["ffd68a", "ff9866", "fff29f", "ffe8ae"][i % 4], true)
		last = point

func shade(x, z, w, d, y = 0.003):
	var shadow = MeshInstance3D.new()
	var plane = PlaneMesh.new()
	plane.size = Vector2(w, d)
	shadow.mesh = plane
	var material = ShaderMaterial.new()
	material.shader = preload("res://shadow.gdshader")
	shadow.material_override = material
	shadow.position = Vector3(x, y, z)
	shadow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	holder.add_child(shadow)
