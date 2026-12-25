extends Node3D
const Interior=preload("res://laden/interior.gd")
const K = "222729"
const W = "ac7046"
const C = "eee4d0"
const B = "12483e"
# Still used by the shop code of the shared branch until team/laden is merged.
var tabs = []
var last_guest = ""
var g
var detail=preload("res://produkte/barista.gd").new(self)
var walls = []
var divider
var exterior_title
var board=preload("res://laden/speisekarte.gd").new()
var desk=preload("res://laden/arbeitsplatz.gd").new()
var register
var shop_mats = []
var daylight
var sky_env
var shine
var lights = []
var last_look = []
var entrance
var pickup=preload("res://laden/abholung.gd").new()
var doors=preload("res://laden/wc_tueren.gd").new()
var extension_lights=Node3D.new()
var bulbs = Node3D.new()
var cars = []
var wheels = []
const Street = preload("res://stadt/strasse.gd")
var rng = RandomNumberGenerator.new()
func box(x, y, z, w, h, d, c, lit = false):
	g.box(Vector3(x, y, z), Vector3(w, h, d), c, Vector3.ZERO, lit)
func pole(x, y, z, w, h, c):
	g.shape("tube", Vector3(x, y, z), Vector3(w, h, w), c)
func block(x, z, w, d):
	walls.append(Rect2(x - w * 0.5 - 0.24, z - d * 0.5 - 0.24, w + 0.48, d + 0.48))
func signpost(t, x, y, z, sz, angle = 0.0, color = "ffedc5"):
	var a = Label3D.new()
	a.font = preload("res://fonts/nunito.ttf")
	a.font_size = 84
	a.text = t
	a.pixel_size = sz / 84.0
	a.position = Vector3(x, y, z)
	a.rotation.y = angle
	a.modulate = Color(color)
	a.outline_size = 0
	# Never show mirrored lettering through the back of a sign.
	a.double_sided = false
	a.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	add_child(a)
	return a
func lamp(x, y, z, e, r):
	var a = OmniLight3D.new()
	a.position = Vector3(x, y, z)
	a.light_color = Color("ffcd92")
	a.light_energy = e
	a.omni_range = r
	a.omni_attenuation = 1.3
	add_child(a)
func plant(x, z, y = 0.0, s = 1.0):
	if !g.meshes.has("leaf"): g.meshes.leaf=Interior.foliage()
	g.shape("tube",Vector3(x,y+.399*s,z),Vector3(.451,.061,.451)*s,"a65432")
	g.shape("tube",Vector3(x,y+.43*s,z),Vector3(.386,.009,.386)*s,"31271a")
	g.shape("pot", Vector3(x, y + 0.21 * s, z), Vector3(0.42, 0.42, 0.42) * s, "a65332", Vector3(PI, 0, 0))
	# Deterministic substrate, no effect on the city's decoration RNG.
	for i in 41:
		var r=.173*sqrt(i/41.)
		var d=.023+.009*(i%3)
		var offset=Vector3(r*cos(i*2.4),.435+.003*(i%4),r*sin(i*2.4))
		g.ball(Vector3(x,y,z)+offset*s,Vector3(d,.018,d*.84)*s,["241e1b","43332b","302520","594136","35261e","211b19","978671"][i%7])
	for j in 24:
		var a = j * 2.4
		var m = rng.randf_range(0.15, 0.43)
		var p = Vector3(x, y + 0.4 * s, z)
		var q = p + Vector3(sin(a) * m, rng.randf_range(0.26, 0.87), cos(a) * m) * s
		g.rod(p, q, 0.012 * s, "385632")
		g.shape("leaf", q, Vector3(0.16, 0.56, 0.21) * s, ["29472a", "45733a", "638043"][j % 3], Vector3(0.83, a, 0))
var furnishings=[]
var layout_key=""
var extra_bounds=[]
var wing=preload("res://ausbau/wing.gd").new()
var display=preload("res://laden/display.gd").new()
var zones=[false,false]
func table(x, z):
	g.shade(x, z, 2.7, 3.8)
	pole(x, 0.74, z, 1.06, 0.071, W)
	Interior.booth(g,x,z)
	plant(x,z,.78,.23)

var terrace = Node3D.new()
var water = []
const District=preload("res://stadt/viertel.gd")
const Catalog=preload("res://spielsystem/sortiment.gd")
var objects=[]
const Build=preload("res://ausbau/bauen.gd")
var hands=[]

func glass(x, y, z, w, h, d):
	var pane = MeshInstance3D.new()
	pane.mesh = BoxMesh.new()
	pane.mesh.size = Vector3(w, h, d)
	var m = StandardMaterial3D.new()
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.62, 0.85, 0.93, 0.125)
	m.roughness = 0.08
	m.metallic = 0.48
	pane.material_override = m
	pane.position = Vector3(x, y, z)
	pane.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(pane)
