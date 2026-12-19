extends Node3D
const Interior=preload("res://interior.gd")
const K = "222729"
const W = "ac7046"
const C = "eee4d0"
const B = "12483e"
var g
var detail=preload("res://barista.gd").new(self)
var walls = []
var divider
var exterior_title
var board=preload("res://speisekarte.gd").new()
var desk=preload("res://arbeitsplatz.gd").new()
var register
var tabs = []
var shop_mats = []
var daylight
var sky_env
var shine
var lights = []
var last_look = []
var last_guest = ""
var entrance
var pickup=preload("res://abholung.gd").new()
var doors=preload("res://wc_tueren.gd").new()
var extension_lights=Node3D.new()
var bulbs = Node3D.new()
var cars = []
var wheels = []
const Street = preload("res://strasse.gd")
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
var wing=preload("res://wing.gd").new()
var display=preload("res://display.gd").new()
var zones=[false,false]
func table(x, z):
	g.shade(x, z, 2.7, 3.8)
	pole(x, 0.74, z, 1.06, 0.071, W)
	Interior.booth(g,x,z)
	plant(x,z,.78,.23)
func _ready():
	rng.seed = 58
	g = preload("res://crafts.gd").new(self, true)
	var env = Environment.new()
	sky_env = env
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = ProceduralSkyMaterial.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("f5e8da")
	env.ambient_light_energy = 0.32
	env.fog_enabled = true
	env.fog_density = 0.004
	env.fog_sky_affect = 0.26
	env.sky.sky_material.sky_top_color = Color("3975ae")
	env.sky.sky_material.sky_horizon_color = Color("bad8e9")
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we = WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun = DirectionalLight3D.new()
	daylight = sun
	sun.rotation_degrees = Vector3(-32, -32, 0)
	sun.light_energy = 1.28
	sun.light_color = Color("ffebc8")
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 44
	add_child(sun)
	box(3, - 0.085, 0.5, 18, 0.14, 11, "503323")
	for i in 90:
		for j in 6:
			var start = maxf(-5.0, -5 + j * 2 - i % 2)
			var finish = minf(6.0, -3 + j * 2 - i % 2)
			box(-5.9 + i * 0.2, - 0.019, (start + finish) * 0.5, 0.196, 0.037, finish - start - 0.006, Color("be8558").darkened(rng.randf_range(0, 0.24)))
	box(3, 3.98, 0.5, 18, 0.16, 11, "3e3931")
	for segment in [[-5.,2.06],[3.64,6.]]:
		var z=(segment[0]+segment[1])*.5
		var width=segment[1]-segment[0]
		box(-6,2,z,.18,4,width,"305449")
		box(-5.82,.52,z,.16,1.04,width,"422b22")
		box(-5.7,1.04,z,.23,.053,width,W)
	box(-6,3.29,2.85,.18,1.42,1.58,"305449")
	box(-.9,2,-5,10.2,4,.2,"9c8270")
	box(8.9,2,-5,6.2,4,.2,"9c8270")
	box(5,3.35,-5,1.6,1.3,.2,"9c8270")
	for x in [4.25,5.75]: box(x,1.36,-5,.11,2.72,.34,K)
	box(5,2.69,-5,1.61,.14,.34,K)
	box(5,2.92,-4.7,1.49,.34,.08,B)
	signpost("L A G E R",5,2.92,-4.642,.161)
	box(3,-.075,-7.65,6,.14,5.4,"766d60")
	for k in 6:
		for l in 5: box(k+.5,-.025,-5.5-l,.99,.05,.99,"afa89a")
	box(3,3.52,-7.55,6,.15,5.3,"efe5d2")
	box(0,1.77,-7.5,.18,3.55,5,"c5beb0")
	box(6,1.77,-8.1565,.18,3.55,3.687,"c5beb0")
	box(6,2.98,-5.6565,.18,.98,1.313,"c5beb0")
	pickup.build(self)
	doors.build(self)
	for team_wc in [true,false]: preload("res://waschraum.gd").build(self,team_wc)
	for z in [-6,-8.6]:
		box(3,3.32,z,3.6,.083,.176,"fff3cc",true)
		lamp(3,2.77,z,1.19,5.)
	for x in [.65,2.77]:
		block(x,-7.54,.75,3.4)
		preload("res://lager.gd").rack(self,x)
	for i in 27:
		for j in 43:
			if i<19 and 23<=j and j<=28: continue
			box(-5.85 + j * 0.42 + i % 2 * 0.21, 0.074 + i * 0.148, -4.88, 0.411, 0.138, 0.07, Color("ae593c").darkened(rng.randf_range(0, 0.44)))
	for i in 16: box(-5.6 + i * 1.13, 3.845, 0.5, 0.103, 0.119, 11, W)
	for i in [-4, -2, 0, 2, 4, 8, 10]:
		for z in [-1.0, 2.8]:
			pole(i, 3.37, z, 0.021, 1.04, K)
			Interior.pendant(g,i,z)
			box(i, 2.67, z, 0.29, 0.02, 0.29, "ffda91", true)
	for x in [-3, 1, 5, 9]:
		lamp(x, 2.56, -1.7, 0.77, 5)
		lamp(x, 2.66, 3, 0.73, 4.6)
	for i in range(-5, 12, 2): box(i, 2, 6, 0.086, 4, 0.115, K)
	for x in [-3.5, 6.5]:
		var w = 5 if x < 0 else 11
		block(x, 6, w, 0.12)
		for y in [0.18, 3.0, 3.86]: box(x, y, 6, w, 0.117, 0.127, K)
	box(3, 4.3, 6, 18, 0.88, 0.36, B)
	exterior_title = signpost("K I E Z    /    K A F F E E", 0, 4.33, 6.2, 0.47)
	for x in [-4, 4, 8, 10.6]:
		for z in [1.32, 4.37]:
			if abs(x)==4:
				var group=Node3D.new()
				add_child(group)
				var batch=g
				g=preload("res://crafts.gd").new(group,true)
				table(x,z)
				g.finish()
				g=batch
				furnishings.append(group)
			else:
				var batch=g
				g=preload("res://crafts.gd").new(wing.right,true)
				table(x,z)
				g.finish()
				g=batch
				block(x,z,1.12,2.13)
	for x in [-5.47, 5.46, 11.38]: plant(x, 5.33)
	box( - 0.4, 0.51, -1, 7.6, 1, 0.86, "47312a")
	block( - 0.4, -1, 7.6, 0.86)
	for i in 76: box(-4.14 + i * 0.1, 0.5, - 0.553, 0.074, 0.94, 0.06, W)
	detail.casing(Vector3(-.4,1,-1),Vector3(7.81,.086,1.02),.026,C,.03)
	for h in [.11,.89]:
		box(-.4,h,-.51,7.68,.016,.018,"cfa36a")
	for i in 15:
		var foot=-4.06+i*.515
		g.rod(Vector3(foot,.145,-.521),Vector3(foot,.145,-.375),.027,"b49465")
	g.rod(Vector3(-4.09,.145,-.375),Vector3(3.21,.145,-.375),.041,"b49465")
	box( - 0.4, 0.94, - 0.506, 7.73, 0.023, 0.02, "ffb65c", true)
	box( - 0.4, 0.49, -4.43, 9.3, 0.96, 0.78, B)
	box( - 0.4, 0.98, -4.43, 9.44, 0.064, 0.884, C)
	block( - 0.4, -4.43, 9.3, 0.8)
	block(1.71, -9.49, 1.22, 0.72)
	preload("res://lager.gd").dock(self)
	for i in 15:
		box(-4.75 + i * 0.61, 0.5, -4.02, 0.593, 0.85, 0.042, "244b43")
		box(-4.75 + i * 0.61, 0.81, -3.98, 0.21, 0.022, 0.04, "d6ae6e")
	for x in [-3.94, 3.14]:
		for y in [2.0, 2.58]:
			box(x, y, -4.65, 2.16, 0.064, 0.42, W)
			box(x, y - 0.04, -4.52, 2.06, 0.013, 0.024, "ffd27e", true)
			for i in 10:
				var h = rng.randf_range(0.18, 0.365)
				pole(x - .9045 + i * 0.201, y + h * 0.5 + 0.04, -4.61, 0.14, h, ["cdae82", "733f26", "f5e6ca", B][i % 4])
				pole(x - .9045 + i * 0.201, y + h + 0.04, -4.61, 0.15, 0.035, K)
	board.build(self)
	for x in [-2.7, 0.15]:
		detail.machine(x,g)
		box(x, 1.42, -4.62, 1.27, 0.64, 0.24, "777974")
		for a in [ - 0.39, 0, 0.39]:
			detail.group(Vector3(x+a,1.384,-4.2))
			detail.cup(Vector3(x+a,1.16,-4.186),a!=0,x>0)
			detail.cup(Vector3(x+a,1.696,-4.31))
		for s in [-1,1]:
			for i in 7: box(x+s*.626,1.313+.022*i,-4.066,.028,.009,.011,K)
	signpost("ESPRESSO", -2.7, 1.94, -4.49, 0.085)
	signpost("LATTE", 0.15, 1.94, -4.49, 0.085)
	box(2.72, 1.445, -4.38, 1.52, 0.88, 0.71, "494d50")
	for j in 2:
		box(2.72, 1.23 + j * 0.409, -4.0, 1.31, 0.32, 0.052, K)
		if j==0: block(2.72,-3.85,1.39,.31)
		var h=1.23+j*.409
		display.oven(self,h,j)
		box(2.62,h-.123,-3.864,1.09,.014,.249,"939697")
		glass(2.62,h-.026,-3.738,1.105,.218,.008)
		for side in [-1,1]:
			box(2.62+side*.566,h,-3.86,.039,.315,.267,K)
			box(2.62,h+side*.138,-3.86,1.12,.047,.269,K)
		g.rod(Vector3(2.12,h+.106,-3.706),Vector3(3.12,h+.106,-3.706),.032,"bbbbbb")
		for n in [-1,1]:
			box(3.274,h+n*.068,-3.86,.119,.136,.213,K)
			detail.turn(Vector3(3.274,h+n*.068,-3.756),[[42,0],[43,24],[38,32],[0,32]],"d1cbc6",.75,Vector3(PI/2,0,0))
			box(3.274,h+n*.068+.02,-3.722,.006,.026,.004,K)
	display.build(self)
	signpost("BACKOFEN", 2.72, 1.97, -4.49, 0.085)
	for x in [-.63,2.74]:
		if x<0: Interior.checkout(g,x,-1)
		desk.build(self,x)
	for j in 3:
		box(-2.39, 1.06 + j * 0.24, -1, 2.28, 0.032, 0.69, K)
	for x in [-3.5, -1.28]:
		for z in [ - 0.69, -1.31]: pole(x, 1.3, z, 0.034, 0.51, K)
	plant(1.71, -1, 1.04, 0.48)
	entrance = signpost("OFFEN", -1.92, 1.91, 6.102, 0.138, 0, "f8c56d")
	box(-1.92, 1.91, 6.08, 1.28, 0.4, 0.036, K)
	for a in [-2.4, -1.46]: pole(a, 2.52, 6.08, 0.015, 0.85, K)
	lounge()
	city()
	g.finish()
	shop_mats = g.sight
	add_child(bulbs)
	g = preload("res://crafts.gd").new(bulbs, true)
	for j in 3:
		g.fairy(Vector3(-5.78, 3.54, 0.59 + j * 2.35), Vector3(5.77, 3.54, 0.59 + j * 2.35), 19, 0.66)
	g.finish()
	bulbs.add_child(extension_lights)
	g=preload("res://crafts.gd").new(extension_lights,true)
	for j in 3:
		var z=.59+j*2.35
		g.rod(Vector3(5.77,3.54,z),Vector3(5.77,3.9,z),.022,K)
		g.fairy(Vector3(5.77,3.54,z),Vector3(11.82,3.54,z),10,.43)
	g.finish()
	divider = Node3D.new()
	add_child(divider)
	g = preload("res://crafts.gd").new(divider)
	box(6, 2, 0.5, 0.22, 4, 11, B)
	for i in 58: box(5.87, 2, -4.87 + i * 0.19, 0.06, 4, 0.068, "815338")
	wing.build(self)
	for x in [-12, 0, 12, 24, 36]:
		var light = OmniLight3D.new()
		light.light_color = Color("ffba78")
		light.light_energy = 2.1
		light.omni_range = 8.0
		light.position = Vector3(x, 3.5, 19)
		add_child(light)
		lights.append(light)

var terrace = Node3D.new()
var water = []
const District=preload("res://viertel.gd")
const Catalog=preload("res://sortiment.gd")
var objects=[]
const Build=preload("res://bauen.gd")
var hands=[]
func city():
	box(0, - 0.165, 14, 160, 0.2, 110, "484847")
	for x in range(-60, 61):
		if abs(x - 24) > 4:
			for z in [8, 20]:
				for j in 4: box(x, - 0.055, z + j - 1.5, 0.987, 0.1, 0.987, "b5afa4")
				box(x, - 0.02, 14 + sign(z - 14) * 4, 0.98, 0.11, 0.21, "d0c9b8")
		if x % 4 == 0 and abs(x - 24) > 6: box(x, - 0.058, 14, 2, 0.014, 0.1, C)
	for z in range(-31, 6):
		for x in [18, 30]: box(x, - 0.055, z, 4, 0.1, 0.99, "afa79a")
		if z % 4 == 0: box(24, - 0.056, z, 0.12, 0.02, 2, C)
	for x in [17, 31, -9]:
		for i in 12: box(x, - 0.048, 10.43 + i * 0.65, 2.4, 0.022, 0.365, C)
	for z in [8, 20]:
		for i in 12: box(20.41 + i * 0.65, - 0.048, z, 0.373, 0.02, 2.35, C)
	for x in [19.25, 28.75]:
		for z in [9.44, 18.56]:
			pole(x, 2.32, z, 0.118, 4.64, K)
			pole(x, 0.5, z, 0.24, 1, "484c49")
			box(x, 3.8, z, 0.41, 1.14, 0.36, K)
			for j in 3:
				g.ball(Vector3(x, 4.13 - j * 0.33, z + sign(14 - z) * 0.19), Vector3(0.228, 0.228, 0.05), ["712824", "775c28", "4bff91"][j], j == 2)
			box(x, 2.73, z, 1.48, 0.327, 0.072, "214663")
			for s in [-1, 1]: signpost("Lindenmarkt", x, 2.73, z + s * 0.044, 0.152, PI if s < 0 else 0.0)
			block(x, z, 0.21, 0.21)
	for side in [-1, 1]:
		for i in range(-5, 6):
			if (side < 0 and i in [0, 1, 2]) or (side > 0 and i in [1, 2, 3]): continue
			var name = ["PAPIER & STIFT", "KINO NOVA", "STUDIO NORD", "MIRA  /  FLORISTIK", "WERKSTATT", "BUCHHAUS", "ATELIER", "HOTEL LUX", "HAUS 47", "POST", "VINYL"][i + 5]
			if i == 0: name = "KINO NOVA"
			if i == -1: name = "BLUMEN MIRA" if side == 1 else "RADWERK"
			if i == -2: name = "BUCHHAUS"
			facade(i * 12, 14 + side * 8, side, name, i + 6 + side)
		for i in range(-6, 7):
			var x = i * 8 + 4
			if x in [20, 28]: continue
			var z = 14 + side * 5
			tree(x, z)
			if i % 2 == 0 and x + 2 not in [-28, -6, 14, 34]:
				streetlight(x + 2, z)
			if i % 3 == 0 and abs(x) > 6: bench(x - 2, z, side)

	for x in [12, 24, 36]: facade(x, 48, 1, ["GALERIE", "MARKTHALLE", "RATHAUS"][int(x / 12) - 1], int(x / 12) + 2)
	for x in [10, 38]:
		for z in [-1, -13, -25]:
			var annex=x==10 and z==-1
			box(15.6 if annex else x+sign(24-x)*4,6,z,.8 if annex else 4.,12,11.98,"a78266")
			if annex:
				box(13.6,6,4.18,3.2,12,1.62,"a78266")
				box(13.6,6,-5.51,3.2,12,2.97,"a78266")
				box(13.6,10.3,-.31,3.2,3.4,7.4,"a78266")
			for j in 4:
				box(15.7 if annex else x+sign(24-x)*4,2.91+j*3,z,1.01 if annex else 4.41,.2,12,C)
				for k in 5: box(x + sign(24 - x) * 6, 1.46 + j * 3, z - 4.8 + k * 2.4, 0.12, 1.92, 1.46, "384953")
	for x in [0, 48]:
		box(x, 5, 40, 12, 10, 12, "9a7261")
		for j in 3:
			box(x, 3 + j * 3, 40, 12.35, 0.2, 12, C)
			for k in 9: box(x + sign(24 - x) * 6, 1.55 + j * 3, 28 + k * 2, 0.18, 2, 1.37, "34454b")
	facade(24, -32, -1, "DEPOT   /   RÖSTEREI", 4)
	for x in range(7, 42, 2):
		for z in range(23, 46, 2): box(x, - 0.059, z, 1.99, 0.11, 1.99, "c3b39c" if (x + z) % 4 else "afa592")
	for x in [9, 39]:
		for z in [25, 33, 41]:
			tree(x, z)
			bench(x + sign(24 - x) * 2.65, z, 1)
			streetlight(x, z + 1.68)
	for x in [18, 30]:
		for z in [-6, -17]: tree(x, z)
	var pouch=detail.pouch()
	for id in range(2,6): g.meshes["bag"+str(id)]=pouch
	for id in 6: g.meshes["pack"+str(id)]=QuadMesh.new()
	for x in [14, 24, 34]: stall(x, 41, ["OBSTHOF", "RÖSTEREI", "BACKSTUBE"][int((x - 14) / 10)])
	for x in [13, 35]:
		for z in [27, 36]:
			pole(x, 2.31, z, 0.108, 4.62, K)
			plant(x, z, 0, 1.4)
			block(x, z, 0.68, 0.68)
	for z in [27, 36]: g.fairy(Vector3(13, 4.54, z), Vector3(35, 4.54, z), 32, 1.15)
	District.fountain(self)
	supermarket()
	for i in 6: objects.append(District.furniture(self,i))
	block(24, 31, 5.3, 5.3)
	for x in [-36,42]:
		box(x,1.,21.12,2.4,2.,.72,B)
		box(x,1.51,20.72,2.21,.69,.11,K)
		signpost("WESTEND   /   BOHNEN" if x<0 else "OSTTOR   /   MILCH",x,1.51,20.63,.148,PI)
		block(x,21.12,2.4,.72)
	for x in [-24, -12, 0]:
		var z = -29.37 if x == 24 else 21.41
		box(x, 0.84, z, 0.76, 1.7, 0.3, "244939")
		signpost("LIEFERUNG", x, 1.28, z + (0.17 if x == 24 else - 0.17), 0.093, 0 if x == 24 else PI)
		box(x, 0.86, z, 0.57, 0.09, 0.36, C)
		block(x, z, 0.8, 0.36)
	add_child(terrace)
	var old = g
	g = preload("res://crafts.gd").new(terrace, true)
	for x in [3, 7, 10]:
		pole(x, 1.55, 7.23, 0.053, 3.1, K)
		g.shape("fir", Vector3(x, 2.78, 7.23), Vector3(2.62, 0.49, 2.62), "ad5836")
		table(x, 7.23)
	g.finish()
	g = old
	street_details()
	for i in 8: vehicle(i)

func gift_drop(v):
	var drop = MeshInstance3D.new()
	drop.mesh = SphereMesh.new()
	drop.scale = Vector3(0.097, 0.17, 0.097)
	drop.position = Vector3(24, 0.62, 31) + v * 1.91
	drop.material_override = g.mat(Color("b8e4ed"), false, false)
	add_child(drop)
	return drop

func tree(x, z):
	pole(x, 2, z, 0.24, 4, "5a4635")
	canopy(x, z)
	box(x, 0.017, z, 1.07, 0.041, 1.07, "473d31")
	for j in 8: box(x - 0.49 + 0.14 * j, 0.043, z, 0.061, 0.033, 1.06, K)
	block(x, z, 0.3, 0.3)
func streetlight(x, z):
	Interior.street(g,x,z)
	pole(x, 2.3, z, 0.093, 4.6, K)
	pole(x, 0.4, z, 0.237, 0.8, K)
	box(x, 4.6, z, 0.43, 0.21, 0.76, K)
	box(x, 4.48, z, 0.36, 0.04, 0.62, "fff1c9", true)
	block(x, z, 0.18, 0.18)
func bench(x, z, s):
	for j in 5: box(x, 0.49, z - 0.24 + j * 0.12, 1.94, 0.075, 0.103, W)
	for j in 3: box(x, 0.68 + j * 0.14, z - s * 0.26, 1.94, 0.112, 0.067, W)
	for a in [ - 0.74, 0.74]:
		for t in [-.2,.2]:
			g.rod(Vector3(x+a,.49,z+t),Vector3(x+a,.686,z+t),.037,K)
		g.rod(Vector3(x+a,.686,z-.2),Vector3(x+a,.686,z+.2),.044,K)
		for b in [ - 0.21, 0.21]: pole(x + a, 0.23, z + b, 0.06, 0.47, K)
		pole(x + a, 0.74, z - s * 0.26, 0.06, 0.61, K)
	block(x, z, 1.94, 0.56)
func stall(x, z, title):
	var tone = {"OBSTHOF": "477253", "RÖSTEREI": "984535", "BACKSTUBE": "b5782e"}[title]
	# Glazed neighbourhood stores, street-facing entrance and central aisle.
	box(x,3.98,z,9.78,.22,9.55,tone)
	box(x,3.45,z-4.69,9.76,1.02,.16,tone)
	signpost(title,x,3.48,z-4.8,.475,PI)
	for side in [-1,1]:
		var edge=x+4.83*side
		box(edge,1.95,z,.12,3.9,9.4,"dbcbb3")
		block(edge,z,.12,9.4)
		var pane=x+3.*side
		glass(pane,1.52,z-4.65,3.62,2.96,.04)
		block(pane,z-4.65,3.62,.08)
		for j in [-1,0,1]: box(pane+1.79*j,1.5,z-4.65,.074,3,.103,K)
		for y in [.12,2.91]: box(pane,y,z-4.65,3.67,.17,.13,K)
		for col in [1.82,4.35]:
			var a=x+side*col
			box(a,.86,z-.12,.62,1.72,4.9,tone)
			block(a,z-.12,.7,4.92)
			for level in 4:
				var y=.21+level*.453
				box(a,y,z-.12,.85,.047,4.93,C)
				for k in 19:
					var item=z-2.42+k*.254
					var id=["OBSTHOF","RÖSTEREI","BACKSTUBE"].find(title)*2+posmod(k/5+level,2)
					for face in [-1,1]:
						var off=a+.297*face
						var ht=[.302,.316,.25,.25,.292,.292][id]
						var w=[.138,.138,.195,.195,.187,.187][id]
						var color=["327786","40567b","85351b","183e36","b27224","744434"][id]
						var base=y+.024
						if id<2:
							box(off,base+ht*.5,item,.16,ht,w,color)
							g.shape("pack"+str(id),Vector3(off+.081*face,base+.5*ht,item),Vector3(w,ht,1),"ffffff",Vector3(0,face*PI/2,0))
							for s in [-1,1]:
								g.box(Vector3(off+s*.04,base+ht+.024,item),Vector3(.095,.006,w),"f5ead6",Vector3(0,0,-s*.55))
							box(off,base+ht+.052,item,.009,.014,w,color)
							pole(off+.052*face,base+ht+.029,item,.045,.029,color)
						else:
							var yaw=face*PI/2+.065*sin(item*8.+level)
							g.shape("bag"+str(id),Vector3(off,base,item),Vector3(w,ht+.057,.154),"ffffff",Vector3(0,yaw,0))
		box(x+side*2.85,3.73,z,.25,.065,7.83,"fff4d8",true)
	lamp(x,3.05,z,2.5,6.6)
	for j in 3:
		box(x,3.65,z-3+j*2.7,1.81,.064,.175,"fff8dd",true)
	for k in range(-4,5):
		box(x+k,0.008,z,.992,.016,9.24,"b7b2a5" if k%2 else "c3beb2")
	for k in range(-4,5): box(x,.018,z+k,9.63,.002,.013,"867d71")
	Interior.market(g,x,z,tone)
	box(x,.49,z+2.86,3.95,.98,.89,tone)
	box(x,1.,z+2.86,4.,.082,1.,C)
	block(x,z+2.86,4.,1.)
	box(x,1.36,z+2.84,.62,.4,.06,K)
	signpost("KASSE",x,1.36,z+2.79,.084,PI)
	box(x,1.78,z+4.68,9.65,3.56,.12,tone)
	signpost(title,x,2.77,z+4.58,.255,PI)
	for s in [-1,1]:
		for j in 3:
			var h=1.18+j*.46
			box(x+2.55*s,h,z+4.39,2.16,.06,.42,W)
			for k in 8:
				var u=x+2.55*s+(k-3.5)*.25
				pole(u,h+.194,z+4.39,.18,.324,["d3b17a","f6e5bb","633621"][(k/3+j)%3])
				pole(u,h+.36,z+4.39,.191,.033,K)
				g.shape("pack"+str((k/3+j)%6),Vector3(u,h+.19,z+4.296),Vector3(.107,.171,1),"ffffff",Vector3(0,PI,0))
	block(x,z+4.68,9.65,.12)
func facade(x, z, s, title, index):
	var h = 3 + posmod(index * 7, 5)
	var color = ["c1b09c", "995c47", "c8b488", "886a57", "a09f92", "b4815c"][posmod(index, 6)]
	var accent = ["863b30", "284b43", "a67139", "273744"][posmod(index, 4)]
	if x==-12 and z==6:
		box(x,h*1.6+1.59,0,11.98,h*3.2-3.18,12,color)
		box(-15,1.59,0,5.98,3.18,12,color)
		box(-9,1.59,5.82,6,3.18,.35,color)
	else: box(x, h * 1.6, z + s * 6, 11.98, h * 3.2, 12, color)
	box(x, h * 3.2, z + s * 5.82, 12.14, 0.31, 12.6, "cabeaa")
	box(x + 2, h * 3.2 + 0.65, z + s * 4, 2.1, 1.3, 2, "767674")
	var count = 3 + index % 3
	for j in h:
		var y = j * 3.2
		box(x, y + 3.1, z, 12, 0.19, 0.52, "dfd2b7")
		var n = 5 if j == 0 else count
		for k in n:
			var a = x - 6 + (k + 0.5) * 12.0 / n
			var w = 2.26 if j == 0 else 1.64
			var height = 2.55 if j == 0 else 1.95
			box(a, y + 1.47, z, w, height, 0.23, K)
			box(a, y + 1.47, z - s * 0.13, w - 0.14, height - 0.14, 0.052, ["3c5564", "40515a", "536471", "947450"][rng.randi() % 4])
			box(a, y + 1.47, z - s * 0.17, 0.054, height, 0.06, K)
			box(a, y + 2.01, z - s * 0.17, w, 0.062, 0.06, K)
			box(a, y + 1.44 - height * 0.5, z - s * 0.19, w + 0.15, 0.11, 0.39, "cdbfa9")
			if j == 0 and k != 2:
				for l in 3:
					box(a, 0.62 + l * 0.48, z - s * 0.24, 2.13, 0.052, 0.23, "5a4332")
					for m in 7: box(a - 0.88 + m * 0.29, 0.78 + l * 0.48, z - s * 0.23, 0.23, 0.26, 0.159, ["d4ac73", accent, "966543", "f0e2bf"][rng.randi() % 4])
			elif j > 0 and k % 2 == 1 and index % 2:
				box(a, y + 0.42, z - s * 0.5, 2.25, 0.17, 1.03, "ad9c84")
				box(a, y + 1.35, z - s, 2.24, 0.05, 0.05, K)
				for l in 13: pole(a - 1.08 + l * 0.18, y + 0.92, z - s, 0.034, 0.89, K)
				if j % 2: plant(a + 0.55, z - s * 0.73, y + 0.51, 0.55)
	Street.entrance(g,x,z,s,accent,index)
	if index%3==1:
		Street.bicycle(g,Vector3(x+3.6,.01,z-s*.72),accent)
	for side in [-1,1]:
		var drain = Vector3(x+side*5.61,0,z-s*.29)
		g.rod(drain,drain+Vector3.UP*h*3.2,.102,"55615d")
		for level in h:
			g.shape("tube",drain+Vector3.UP*(.45+level*3.2),Vector3(.142,.095,.142),K)
	for a in [-5.88, 5.88]: box(x + a, h * 1.6, z - s * 0.18, 0.22, h * 3.2, 0.25, "cebea9")
	if index % 3:
		for j in 36:
			var c = accent if j % 2 else "eadaba"
			g.box(Vector3(x - 5.6 + j * 0.32, 2.72, z - s * 0.81), Vector3(0.32, 0.08, 1.26), c, Vector3( - s * 0.23, 0, 0))
			box(x - 5.6 + j * 0.32, 2.46, z - s * 1.41, 0.32, 0.26, 0.045, c)
	box(x, 3.12, z - s * 0.35, 11.64, 0.63, 0.79, accent)
	signpost(title, x, 3.13, z - s * 0.76, 0.37, PI if s > 0 else 0.0)
	if title == "KINO NOVA":
		for j in 39:
			for y in [2.85, 3.39]: g.ball(Vector3(x - 5.6 + j * 0.295, y, z - 0.77), Vector3.ONE * 0.065, "ffe296", true)


func shell(parent, sections, paint, metal):
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var last = []
	for row in sections:
		var ring = []
		for side in [-1, 1]:
			var edge = []
			for corner in [[0.87, 0.0], [1.0, 0.26], [0.98, 0.8], [0.83, 1.0]]:
				edge.append(Vector3(row[0], lerpf(row[1], row[2], corner[1]), side * row[3] * corner[0]))
			if side == 1: edge.reverse()
			ring.append_array(edge)
		if last.size():
			for j in 8:
				var k = (j + 1) % 8
				for v in [last[j], ring[j], ring[k], last[j], ring[k], last[k]]: st.add_vertex(v)
		last = ring
	st.generate_normals()
	var body = MeshInstance3D.new()
	body.mesh = st.commit()
	var material = g.mat(Color(paint), false, false).duplicate()
	material.roughness = 0.22
	material.metallic = metal
	body.material_override = material
	parent.add_child(body)

func vehicle(i):
	var car = Node3D.new()
	add_child(car)
	cars.append(car)
	var old = g
	g = preload("res://crafts.gd").new(car, true)
	var paint = ["842c2a", "264252", "b99058", "e7e4dc", "282a2d", "47766d", "9c9b9e", "4c5951"][i]
	var roof = 1.44 if i % 3 else 1.63
	var rear = -1.29 if i % 3 else -1.72
	shell(car, [[-2.2, 0.53, 0.58, 0.67], [-2.11, 0.32, 0.88, 0.91], [-1.71, 0.29, 0.97, 0.94], [0.52, 0.29, 0.91, 0.93], [1.68, 0.3, 0.81, 0.94], [2.12, 0.34, 0.7, 0.87], [2.19, 0.47, 0.54, 0.73]], paint, 0.31)
	shell(car, [[rear - 0.36, 0.78, 0.94, 0.82], [rear, 0.78, roof - 0.09, 0.826], [rear + 0.28, 0.78, roof, 0.838], [0.19, 0.77, roof, 0.82], [1.04, 0.76, 0.9, 0.817], [1.1, 0.78, 0.8, 0.79]], "293b46", 0.53)
	shell(car, [[rear - 0.04, roof - 0.107, roof - 0.08, 0.68], [rear + 0.27, roof - 0.066, roof + 0.016, 0.73], [0.22, roof - 0.065, roof + 0.008, 0.73], [0.31, roof - 0.085, roof - 0.065, 0.7]], paint, 0.34)
	for s in [-1, 1]:
		for handle in [-.92,-.12]:
			box(handle,.816,s*.934,.186,.035,.038,"b4c1be")
		box(-.42,.605,s*.935,.011,.46,.014,K)
		g.rod(Vector3(0.21, roof - 0.06, s * 0.69), Vector3(1, 0.87, s * 0.79), 0.066, paint)
		g.rod(Vector3(rear, roof - 0.09, s * 0.69), Vector3(rear - 0.32, 0.91, s * 0.79), 0.105, paint)
		box( - 0.42, (roof + 0.88) * 0.5, 0.817 * s, 0.105, roof - 0.91, 0.04, K)
		box(0, 0.39, s * 0.922, 2.1, 0.059, 0.044, K)
		g.ball(Vector3(0.76, 0.985, s * 0.98), Vector3(0.228, 0.117, 0.235), paint)
		for k in [-1, 1]:
			box(k * 2.15, 0.539, 0, 0.032, 0.12, 0.43, C)
		box(2.135, 0.662, s * 0.58, 0.039, 0.088, 0.384, "fff1cb", true)
		box(-2.154, 0.685, s * 0.57, 0.04, 0.133, 0.411, "e53724", true)
		box(2.16,.625,s*.59,.043,.031,.31,"ffc267",true)
		box(-2.174,.708,s*.57,.034,.027,.29,"ffd0aa",true)
		g.rod(Vector3(-2.08,.295,s*.58),Vector3(-2.235,.295,s*.58),.095,"86898b")
		if i%3==0:
			g.rod(Vector3(-1.41,roof+.07,s*.55),Vector3(.13,roof+.07,s*.55),.048,K)
			for xx in [-1.33,.07]: box(xx,roof+.022,s*.55,.116,.104,.057,K)
	var axles=[]
	for xx in [-1.39,1.39]: axles.append(Street.axle(car,xx,i))
	wheels.append(axles)
	for j in 4: box(2.163, 0.375 + j * 0.037, 0, 0.033, 0.021, 0.9, K)
	g.shade(0, 0, 6.6, 3.8, - 0.055)
	g.finish()
	g = old
	car.rotation.y = 0 if i % 2 else PI
	car.scale = Vector3.ONE * (0.93 + 0.043 * (i % 4))

func _process(_dt):
	var t = Time.get_ticks_msec() * 0.001
	for j in water.size():
		var phase=fposmod(t*1.9+j*.373,1.)
		var d=Vector3(sin(j*TAU/14),0,cos(j*TAU/14))
		water[j].position=Vector3(24,1.567+.74*phase-1.79*phase*phase,31)+d*(1.11+.8*phase)
		water[j].scale=Vector3(.052,.085,.052)
	for i in cars.size():
		var s = 1 if i % 2 else -1
		for axle in wheels[i]: axle.rotation.z = -t*6.2/(.346*cars[i].scale.x)
		cars[i].position = Vector3(wrapf(t * 6.2 + floor(i * 0.5) * 31 + s * 7, -62, 62) * s, 0, 14 + s * 1.97)

func allowed(p):
	if p.x< -90: return wing.bath.room.visible and absf(p.x+100)<2.13 and p.y> -0.65 and p.y<1.53
	if wing.stairs.visible and wing.Plan.Stairs.inside(p): return wing.Plan.Stairs.allowed(p)
	if p.x>90:
		if !wing.gallery.visible or !wing.Plan.allowed_up(p): return false
		for rect in extra_bounds:
			if rect.has_point(p): return false
		return true
	if p.y<=-9.61 and p.x>0 and p.x<6: return wing.in_store(p)
	if doors.blocked(p) or wing.blocked(p): return false
	if p.x< -29 and !zones[0]: return false
	if p.x>36 and p.y<21.5 and !zones[1]: return false
	var main = abs(p.x) < 49 and p.y >= 6 and p.y < 21.55
	var market = p.x > 6.45 and p.x < 41.55 and p.y >= 21.5 and p.y < 45.55
	var lane = p.x > 16.33 and p.x < 31.67 and p.y > -29.52 and p.y <= 6
	var cafe = p.y > -4.7 and p.y <= 6 and p.x > -5.7 and p.x < (5.7 if divider.visible else 11.7)
	var depot=p.y< -5.3 and p.y> -9.61 and p.x>.32 and p.x<5.68
	var doorway=absf(p.x-5.)<.48 and absf(p.y+5.)<.54
	var guest_wc=(p.x> -11.49 and p.x< -6.31 and p.y>-.49 and p.y<4.96) or (abs(p.x+6.)<.47 and abs(p.y-2.85)<.5)
	var team_wc=(p.x>6.31 and p.x<9.08 and p.y> -9.43 and p.y< -5.34) or (abs(p.x-6.)<.49 and abs(p.y+5.73)<.32)
	if !(guest_wc or team_wc or main or market or lane or cafe or depot or doorway): return false
	if abs(p.y - 6) < 0.28 and abs(p.x) > 0.78 and (p.x < 16.33 or p.x > 31.67): return false
	if terrace.visible and abs(p.y - 7.23) < 1.26:
		for x in [3, 7, 10]:
			if abs(p.x - x) < 0.8: return false
	for obj in objects:
		if obj.get_meta("placed",false) and p.distance_squared_to(Vector2(obj.position.x,obj.position.z))<.32: return false
	for rect in extra_bounds:
		if rect.has_point(p): return false
	for node in furnishings:
		var centre=node.get_meta("centre",Vector2(100,100))
		if Build.inside(p-centre,node.get_meta("span",Vector2(.8,1.305))): return false
	for r in walls:
		if r.has_point(p): return false
	return true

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

func lounge():
	for z in [-2.8, .4, 4.65]:
		box(-5.84, 2.1, z, 0.1, 1.9, 1.47, K)
		box(-5.78, 2.1, z, 0.028, 1.82, 1.39, C)
		if z < 0:
			board.talent_board(self)
			continue
		var art = MeshInstance3D.new()
		art.mesh = QuadMesh.new()
		art.mesh.size = Vector2(1.19, 1.46)
		art.rotation.y = PI / 2
		art.position = Vector3(-5.76, 2.15, z)
		var ink = ShaderMaterial.new()
		ink.shader = preload("res://print.gdshader")
		ink.set_shader_parameter("offset", z)
		art.material_override = ink
		add_child(art)
		for side in [-1,1]:
			box(-5.742,2.15,z+.62*side,.091,1.56,.058,"945e34")
			box(-5.742,2.15+.757*side,z,.091,.054,1.27,"945e34")
			box(-5.692,2.15,z+.62*side,.014,1.55,.014,"d4ab65")
		for i in 3:
			var d=.18+i*.06
			g.shape("ball",Vector3(-5.741,1.775+i*.076,z-.25+i*.23),Vector3(.096,d,.48),["173932","295548","496b51"][i],Vector3(-.25,0,0))
		box(-5.67, 3.21, z, 0.28, 0.053, 0.85, "987546")
		spot(-5.26, 3.18, z, -43, 90, 1.5)
	for i in 106:
		var z=-4.88+i*.103
		if abs(z-2.85)>.83: box(-5.71,.53,z,.065,1.01,.082,"82573c")
	for spot_pos in [Vector2(-5.24,-.38),Vector2(5.48,-1.62)]:
		plant(spot_pos.x,spot_pos.y,0,1.62)
		block(spot_pos.x,spot_pos.y,.47,.47)
	for x in [-3.5, 6.5]: glass(x, 1.54, 6, 5 if x < 0 else 11, 2.84, 0.012)
	for x in [-4, -2, 0, 2, 4]:
		for z in [-1, 2.8]:
			pole(x, 2.672, z, 0.44, 0.022, "bf8755")
			g.ball(Vector3(x, 2.666, z), Vector3(0.34, 0.064, 0.34), "ffedc5", true)
		spot(x, 2.64, -1, -89, 0, 1.65)
	for x in [-3.4, 2.6]:
		spot(x, 3.67, -3.93, -48, 0, 1.7)
		pole(x, 3.72, -3.93, 0.16, 0.29, K)
	glass(-2.39, 1.297, - 0.684, 2.19, 0.46, 0.012)
	for x in [-3.5, -1.28]: glass(x, 1.297, -1, 0.012, 0.46, 0.61)
	for j in 2:
		var y = 1.083 + j * 0.24
		box(-2.39, y + 0.197, - 0.72, 2.16, 0.009, 0.017, "ffdb99", true)
		if j==1:
			display.showcase(self)
			continue
		for i in 7:
			var x=-3.29+i*.298
			pole(x,y,-1,.265,.013,C)
			detail.cake(Vector3(x,y+.007,-1),g,i)
	for x in [-2.7, 0.15]:
		for j in 39: box(x - 0.57 + j * 0.03, 1.156, -4.24, 0.014, 0.009, 0.29, "aaadaf")
	for x in [-3.72, -1.31, 1.28]:
		pole(x, 1.039, -4.3, 0.378, 0.043, K)
		pole(x, 1.284, -4.38, 0.232, 0.476, "353536")
		detail.grinder(x,g)
		signpost("18.0 g",x,1.387,-4.111,.024,0,"ffda84")
		box(x, 1.38, -4.22, 0.13, 0.109, 0.21, K)
	for x in [-3.94, 3.14]:
		for y in [2.0, 2.58]:
			for i in 10:
				var a = x - .9045 + i * 0.201
				pole(a, y + 0.137, -4.61, 0.143, 0.098, "e9d8b8")
				g.shape("pack"+str(i%6),Vector3(a,y+.14,-4.536),Vector3(.089,.12,1),"ffffff")
func spot(x, y, z, vertical, angle, energy):
	var l = SpotLight3D.new()
	l.position = Vector3(x, y, z)
	l.rotation_degrees = Vector3(vertical, angle, 0)
	l.spot_range = 4
	l.spot_angle = 38
	l.spot_angle_attenuation = 1.28
	l.light_color = Color("ffd19a")
	l.light_energy = energy
	add_child(l)

func canopy(x, z):
	var leaves = SurfaceTool.new()
	leaves.begin(Mesh.PRIMITIVE_TRIANGLES)
	for branch in 16:
		var theta = branch * 2.4
		var middle = Vector3(x, 2.1 + branch * 0.119, z)
		var end = middle + Vector3(sin(theta) * 1.32, 1.52, cos(theta) * 1.24)
		g.rod(middle, end, 0.078, "544336")
		for twig in 5:
			var tip = end + Vector3(rng.randf_range( - 0.62, 0.62), rng.randf_range( - 0.32, 0.81), rng.randf_range( - 0.62, 0.62))
			g.rod(end, tip, 0.032, "574732")
			for j in 59:
				var p = tip + Vector3(rng.randfn(0, 0.35), rng.randfn(0, 0.27), rng.randfn(0, 0.34))
				var a = rng.randf_range(0, TAU)
				var u = Vector3(cos(a), rng.randf_range(-1.0, 1.0), sin(a)) * 0.144
				var v = Vector3( - sin(a), rng.randf_range( - 0.72, 0.72), cos(a)) * 0.102
				var c = Color(["60792e", "94a341", "375828", "526829", "869644"][j % 5]).darkened(clampf((5.5 - p.y) * 0.17, 0, 0.52))
				leaves.set_color(c)
				leaves.set_normal(Vector3.UP)
				for vert in [p - u, p + v, p + u, p - u, p + u, p - v]: leaves.add_vertex(vert)
	var crown = MeshInstance3D.new()
	crown.mesh = leaves.commit()
	crown.material_override = g.mat(Color.WHITE, false, true)
	add_child(crown)

func street_details():

	box(3, 10.77, 0.37, 18, 4.74, 11.21, "ab7457")
	var street=g
	g=preload("res://crafts.gd").new(wing.infill,true)
	box(3, 6.46, 0.37, 18, 3.88, 11.21, "ab7457")
	for j in 3:
		if j==1:
			g.finish()
			g=street
		var y = [4.8,8.43,10.81][j]
		box(3, y, 6, 18.1, 0.16, 0.48, "d4bf9e")
		for i in 8:
			var a = -4.89 + 2.25 * i
			box(a, y + 1.4, 6, 1.58, 2, 0.19, K)
			box(a, y + 1.4, 6.12, 1.44, 1.86, 0.064, "465b62")
			box(a, y + 1.4, 6.17, 0.064, 1.86, 0.05, K)
			box(a, y + 1.88, 6.17, 1.46, 0.06, 0.05, K)
			box(a, y + 0.4, 6.21, 1.74, 0.116, 0.42, "cebea9")
			if i % 2 == 1:
				box(a, y + 0.54, 6.29, 1.32, 0.19, 0.28, "88513a")
				for k in 10: g.ball(Vector3(a - 0.566 + 0.126 * k, y + 0.69, 6.33), Vector3(0.24, 0.24, 0.31), ["5b732f", "3b6132", "a84f4d"][k % 3])
	box(3, 13.2, 0.43, 18.44, 0.32, 11.76, "d6cdb9")
	for s in [-1, 1]:
		for i in range(-2, 3):
			var h = rng.randi_range(5, 11)
			var x = s * (76 + rng.randf_range(0, 8))
			box(x, h * 1.6, 14 + i * 11, 12, h * 3.2, 11, "897e71")
			for j in h:
				for k in 4: box(x - s * 6, j * 3.2 + 1.54, 10 + i * 11 + k * 2.65, 0.21, 1.94, 1.9, "394c57")
		for i in range(-9, 10):
			var x = i * 6
			if abs(x - 24) < 7: continue
			box(x, - 0.047, 14 + s * 3.63, 5.86, 0.01, 0.095, "ded6bb")
			if i % 2:
				for k in 7: box(x + 0.051 * k, - 0.045, 14 + s * 3.83, 0.026, 0.016, 0.24, K)
		for x in [-28, -6, 14, 34]:
			var z = 14 + s * 5.1
			pole(x, 0.44, z, 0.51, 0.88, "324841")
			for j in 14:
				var a = j * 0.449
				pole(x + 0.26 * cos(a), 0.44, z + 0.26 * sin(a), 0.031, 0.81, W)
			pole(x, 0.88, z, 0.6, 0.078, K)
			pole(x, 0.931, z, 0.434, 0.028, "121516")
			block(x, z, 0.51, 0.51)
	for x in [-16, 16, 37]:
		var z = 19.32
		for a in [ - 0.5, 0.5]: pole(x + a, 1.18, z, 0.067, 2.36, K)
		box(x, 1.36, z, 1.17, 1.89, 0.144, K)
		box(x, 1.36, z - 0.08, 1.08, 1.79, 0.02, "9b412d")
		signpost("NOVA\n\nFILM\nFEST\n\n20 UHR", x, 1.34, z - 0.099, 0.177, PI)
		block(x, z, 1.17, 0.17)
	for x in [9, 39]:
		for z in [29, 37]:
			box(x, 0.29, z, 2.52, 0.62, 1.33, "8f7661")
			box(x, 0.61, z, 2.62, 0.084, 1.4, "cfb996")
			for i in 7: plant(x - 1 + i * 0.33, z, 0.62, 0.75)
			block(x, z, 2.55, 1.4)

func business(s, b, w, food, order_name, total):
	extension_lights.visible=bool(s.level)
	for j in hands.size(): hands[j].rotation.z=-TAU*s.minute/[720.,60.][j]
	var hour=clampf((s.minute-480.)/720.,0.,1.)
	daylight.rotation_degrees=Vector3(-19.-sin(hour*PI)*32.,-44.+hour*96.,0)
	var look = [s.brand, s.theme, s.evening, s.strings, s.open]
	if look != last_look:
		last_look = look
		for mat in shop_mats: mat.set_shader_parameter("venue", s.theme)
		daylight.light_energy = 0.17 if s.evening else 1.28
		daylight.light_color = Color("b1c9ff" if s.evening else "ffebc8")
		sky_env.ambient_light_color = Color("b9bfd7" if s.evening else "f5e8da")
		sky_env.ambient_light_energy = 0.24 if s.evening else 0.32
		sky_env.sky.sky_material.sky_top_color = Color("14172d" if s.evening else "3975ae")
		sky_env.sky.sky_material.sky_horizon_color = Color("b77562" if s.evening else "bad8e9")
		sky_env.fog_light_color = Color("5d5364" if s.evening else "848484")
		for light in lights: light.visible = s.evening
		entrance.text = "OFFEN" if s.open else "GESCHLOSSEN"
		entrance.pixel_size = (0.138 if s.open else 0.093) / 84.0
		bulbs.visible = s.strings
		exterior_title.text = s.brand.to_upper()
		tabs[1].text = s.brand.to_upper()
	desk.refresh(s)
	display.update(s,food)
	display.update_case(self,s,b,food)
	board.update(s,b,food)
	board.progress(s)
	var screen = s.brand.to_upper() if s.open else "GESCHLOSSEN"
	if s.open and s.time>=s.arrive:
		screen = "%s\n%d €   /   %s" % [order_name.to_upper().replace(" + ","\n+ "), total, "BEREIT" if s.stock[w] else "BESTELLUNG"]
	if screen != last_guest:
		# Both sides of the till show the same current basket.
		for label in [register,tabs[0]]:
			label.pixel_size = (0.033 if screen.count("\n")>1 or screen.length()>18 else 0.043)/84.
			label.text=screen
		last_guest = screen

func arrange(s,guests):
	zones=[s.permits[0],s.permits[1]]
	var key=str(s.layout)+str(zones)+str(s.furniture)+str(s.free_pos)+str(s.turns)+str(s.table_pos)+str(s.table_rot)
	if key==layout_key: return
	layout_key=key
	for i in objects.size():
		var loc=s.furniture[i]
		var n=objects[i]
		n.visible=loc>=0
		n.set_meta("placed",n.visible)
		if loc>=0:
			var pt=Catalog.point(s,i)
			n.position=Vector3(pt.x,0,pt.y)
			n.rotation.y=[PI,PI,PI/2,-PI/2,PI/2,-PI/2,0.][loc]+s.turns[i]*PI/2
	for j in 4:
		var index=[0,2,1,3][j]
		var side=-1 if j<2 else 1
		var point=Vector2(side*(4.+s.layout[index]*.25),1.32 if j%2==0 else 4.37)
		if index in [0,2]: point.x=-3.68-s.layout[index]*.25
		if s.table_pos[index]!=null: point=s.table_pos[index]
		var angle=s.table_rot[index]*PI/2
		furnishings[j].rotation.y=angle
		furnishings[j].position=Vector3(point.x,0,point.y)-Build.origin(index).rotated(Vector3.UP,angle)
		furnishings[j].set_meta("span",Build.span(s.table_rot[index]))
		guests.angles[index]=angle
		furnishings[j].set_meta("centre",point)
		guests.TABLES[index]=point
		guests.dishes[index].position=Vector3(point.x,.785,point.y)+Vector3(0,0,-.29).rotated(Vector3.UP,angle)

func supermarket():
	# Continue the side street straight into the central aisle.
	for i in 12:
		for j in 10: box(18.5+i,-.008,-20.5-j,.99,.027,.99,"bbb5a2" if (i+j)%2 else "c3c0ae")
	box(24,4,-25,12.2,.22,10.18,K)
	box(24,3.38,-20,12.1,1.08,.24,B)
	signpost("D E P O T    /    SUPERMARKT",24,3.39,-19.855,.354)
	box(24,1.96,-29.89,12,3.93,.19,B)
	for side in [-1,1]:
		var edge=24+side*5.96
		box(edge,1.98,-25,.14,4,10,C)
		block(edge,-25,.14,10)
		glass(24+side*3.59,1.42,-20,4.76,2.84,.045)
		block(24+side*3.59,-20,4.76,.08)
		for j in 4: pole(24+side*(1.2+j*1.58),1.42,-20,.086,2.84,K)
		for col in [2.05,4.9]:
			var a=24+side*col
			for face in [-1,1]:
				for end in [-27.52,-22.]:
					box(a+.391*face,.916,end,.049,1.815,.068,"b4c1be")
				for level in 4:
					var rail=.112+level*.449
					box(a+.431*face,rail,-24.76,.019,.062,5.62,"242e31")
					for section in 7:
						var at=-27.067+section*.765
						box(a+.445*face,rail,at,.019,.052,.164,"fff3d3")
						box(a+.456*face,rail,at+.049,.005,.038,.051,"cc6329")
			box(a,.88,-24.76,.59,1.76,5.58,B)
			block(a,-24.76,.78,5.58)
			for j in 4:
				var y=.112+j*.449
				box(a,y,-24.76,.86,.053,5.62,C)
				for k in 21:
					var z=-27.32+k*.255
					var id=(floori(k/7.)*2+j%2)
					for face in [-1,1]:
						var u=a+face*.34
						var rot=Vector3(0,face*PI/2,0)
						if id>=2:
							g.shape("bag"+str(id),Vector3(u,y+.028,z),Vector3(.207,.351,.156),"ffffff",rot)
						else:
							box(u,y+.188,z,.151,.32,.161,"e8e4d7")
							g.shape("pack"+str(id),Vector3(u+.076*face,y+.188,z),Vector3(.161,.32,1),"ffffff",rot)
							pole(u,y+.36,z,.059,.03,B)
			box(a,3.76,-24.76,.198,.064,6.53,"fff2da",true)
		lamp(24+side*2.7,3.35,-24.76,2.5,7)
		signpost("FRISCHE" if side<0 else "BACKZUTATEN",24+side*3.47,2.52,-29.77,.249)
		for j in 3:
			var a=24+side*(2.33+j*1.21)
			box(a,.53,-29.25,1.16,1.05,.81,W)
			block(a,-29.25,1.16,.81)
			for k in 6:
				for l in 4:
					var fruit=Vector3(a-.46+k*.185,1.102+.009*sin(k*5+l),-29.54+l*.186)
					g.ball(fruit,Vector3(.17,.158,.17),Color(["ad3023","e9982f","87973b"][j]).lightened(.043*((l+k)%3)))
					g.rod(fruit+Vector3.UP*.067,fruit+Vector3(.016,.099,0),.008,"604022")
					if (l+k)%2==0: g.ball(fruit+Vector3(.034,.091,0),Vector3(.062,.014,.032),"52773c")
			for y in [.15,.38,.61,.84,1.055]:
				box(a,y,-28.826,1.14,.18,.033,"99603d")
				for bolt in [-1,1]: g.ball(Vector3(a+.49*bolt,y,-28.805),Vector3(.025,.025,.013),"b4c1be")
	box(23.08,1.081,-28.41,1.23,.04,.68,"242e31")
	for k in 17: box(22.52+.07*k,1.104,-28.41,.006,.006,.66,"515856")
	for edge in [-.36,.36]: box(23.08,1.118,-28.41,1.29,.072,.036,"b4c1be")
	box(24.55,1.128,-28.205,.287,.118,.286,"242e31")
	box(24.55,1.193,-28.267,.22,.011,.11,"59958a",true)
	for k in 4:
		for j in 3: box(24.474+k*.052,1.191,-28.195+j*.037,.041,.018,.028,"b4c1be" if k<3 else "cc6329")
	box(24,.52,-28.41,3.18,1.04,.83,B)
	box(24,1.04,-28.41,3.25,.061,.9,C)
	block(24,-28.41,3.18,.83)
	box(24,1.41,-28.39,.67,.4,.056,K)
	pole(24,1.18,-28.39,.063,.27,K)
	signpost("EINKAUF",24,1.41,-28.35,.088)
	signpost("KASSE    /    ABHOLUNG",24,2.55,-29.77,.189)
	lamp(24,3.11,-28.11,1.5,5)
