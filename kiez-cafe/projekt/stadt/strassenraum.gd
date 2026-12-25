extends "res://kern/weltbasis.gd"

const Advent=preload("res://stadt/advent.gd")
var festive=Node3D.new()
var sky_effects=preload("res://stadt/witterung.gd").new()
var retail
var transit=preload("res://stadt/anfahrt.gd").new()
func street_preview(k):
	var model=transit.furniture(k)
	if k in [0,3]:
		var car=cars[0].duplicate(0)
		car.scale=Vector3.ONE*.88
		car.position=Vector3.ZERO
		model.add_child(car)
	return model
func city():
	add_child(sky_effects)
	# Leave the cellar stairwell open between x 6..8.2 and z -22..-6.55.
	for rect in [Rect2(-80,-41,86,110),Rect2(8.2,-41,71.8,110),Rect2(6,-41,2.2,19),Rect2(6,-6.55,2.2,75.55)]:
		var mid=rect.get_center()
		box(mid.x,-.165,mid.y,rect.size.x,.2,rect.size.y,"484847")
	for x in range(-60, 61):
		if abs(x - 24) > 4:
			for z in [8, 20]:
				for j in 4: box(x, - 0.055, z + j - 1.5, 0.987, 0.1, 0.987, "b5afa4")
				box(x, - 0.02, 14 + sign(z - 14) * 4, 0.98, 0.11, 0.21, "d0c9b8")
		if x % 4 == 0 and abs(x - 24) > 6 and x!=-8: box(x, - 0.058, 14, 2, 0.014, 0.1, C)
	for z in range(-15, 6):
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
			var name = ["PAPIER & STIFT", "GALERIE LINDE", "STUDIO NORD", "MIRA  /  FLORISTIK", "WERKSTATT", "BUCHHAUS", "ATELIER", "HOTEL LUX", "HAUS 47   /   MODE", "POST", "VINYL"][i + 5]
			if i == 0: name = "KINO NOVA"
			if i == -1: name = "BLUMEN MIRA" if side == 1 else "RADWERK"
			if i == -2: name = "BUCHHAUS"
			facade(i * 12, 14 + side * 8, side, name, i + 6 + side)
		for i in range(-6, 7):
			var x = i * 8 + 4
			if x in [20, 28]: continue
			var z = 14 + side * 5
			if side>0 and x in [12,36]: x-=3
			if side<0 and x==-4: x=-7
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
	for x in [0, 48]:
		box(x, 5, 40, 12, 10, 12, "9a7261")
		for j in 3:
			box(x, 3 + j * 3, 40, 12.35, 0.2, 12, C)
	facade(24, -32, -1, "DEPOT   /   RÖSTEREI", 4)
	for x in range(7, 42, 2):
		for z in range(23, 46, 2): box(x, - 0.059, z, 1.99, 0.11, 1.99, "c3b39c" if (x + z) % 4 else "afa592")
	for x in [16.9,31.1]: streetlight(x,23.5)
	for x in [18, 30]:
		for z in [-6, -17]: tree(x, z)
	var pouch=detail.pouch()
	for id in range(2,6): g.meshes["bag"+str(id)]=pouch
	for id in 6: g.meshes["pack"+str(id)]=QuadMesh.new()
	for x in [14, 24, 34]: stall(x, 41, ["OBSTHOF", "RÖSTEREI", "BACKSTUBE"][int((x - 14) / 10)])
	for x in [13, 35]:
		for z in [35]:
			pole(x, 2.31, z, 0.108, 4.62, K)
			plant(x, z, 0, 1.4)
			block(x, z, 0.68, 0.68)
	for z in [35]: g.fairy(Vector3(13, 4.54, z), Vector3(35, 4.54, z), 32, 1.15)
	District.fountain(self)
	supermarket()
	if get_parent().has_method("shop_pay"):
		retail=preload("res://stadt/kaufhaus.gd").new()
		retail.build(self)
		preload("res://stadt/hofwand.gd").build(self)
		preload("res://stadt/marktplatz.gd").build(self)
	for x in [14,24,34]: Advent.garland(g,x,3.04,36.02,9.42)
	Advent.garland(g,24,2.93,-19.49,11.86)
	add_child(festive)
	var lights=preload("res://kern/crafts.gd").new(festive,true)
	for x in [-3,3]: Advent.garland(lights,x,3.58,6.56,5.86)
	for x in [-4,0,4]: Advent.garland(lights,x,3.53,-1.8,3.92)
	lights.finish()
	festive.hide()
	for i in 6: objects.append(District.furniture(self,i))
	block(24, 31, 5.3, 5.3)
	for x in [-36,42]:
		box(x,1.,21.12,2.4,2.,.72,B)
		for col in 8:
			Street.goods(g,Vector3(x+(col-3.5)*.274,.41,20.68),0 if x<0 else 1)
			box(x+(col-3.5)*.274,.186,20.71,.205,.35,.155,"b38354")
		box(x,.382,20.68,2.4,.062,.295,K)
		box(x,.855,20.68,2.4,.048,.295,K)
		box(x,.821,20.66,2.22,.021,.043,"fff4d8",true)
		box(x,1.51,20.72,2.21,.69,.11,K)
		signpost("WESTEND   /   BOHNEN" if x<0 else "OSTTOR   /   MILCH",x,1.51,20.63,.148,PI)
		block(x,21.12,2.4,.72)
	for x in [-24, -12, 0]:
		var z = 21.41
		var locker = load("res://stadt/rand/Lieferkasten.scn").instantiate()
		add_child(locker)
		locker.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(x, 0, z))
		signpost("LIEFERUNG", x, .935, z - .208, .085, PI)
		block(x, z, 0.8, 0.36)
	add_child(terrace)
	var old = g
	for x in [3, 7, 10]:
		var outdoor=Node3D.new()
		terrace.add_child(outdoor)
		outdoor.name="Patio"+str(x)
		g=preload("res://kern/crafts.gd").new(outdoor,true)
		pole(x, 1.55, 7.23, 0.053, 3.1, K)
		g.shape("fir", Vector3(x, 2.78, 7.23), Vector3(2.62, 0.49, 2.62), "ad5836")
		table(x, 7.23)
		for j in 12:
			var p=Vector3(x+1.23*sin(j*TAU/12),2.59,7.23+1.23*cos(j*TAU/12))
			g.rod(p,p+Vector3.DOWN*.068,.014,K)
			g.ball(p+Vector3.DOWN*.08,Vector3(.048,.064,.048),"ffd595",true)
		g.finish()
	g = old
	street_details()
	for i in 8: vehicle(i)
	transit.build(self)
	if get_parent().has_method("shop_pay"): preload("res://stadt/stadtrand.gd").build(self)

func fountain_drops(origin):
	var bead=preload("res://stadt/markt/Tropfen.scn").instantiate()
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.mesh=bead.find_children("*","MeshInstance3D",true,false)[0].mesh
	bead.free()
	batch.instance_count=14
	for j in 14:
		batch.set_instance_transform(j,Transform3D(Basis(Vector3.UP,j*TAU/14.),Vector3.ZERO))
	var jets=MultiMeshInstance3D.new()
	jets.name="Wasserperlen"
	jets.multimesh=batch
	jets.material_override=ShaderMaterial.new()
	jets.material_override.shader=preload("res://stadt/brunnen.gdshader")
	jets.position=origin
	jets.custom_aabb=AABB(Vector3(-2,.4,-2),Vector3(4,1.4,4))
	jets.visibility_range_end=30.
	jets.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(jets)

# Fourteen low jets from the rim nozzles and seven from the column.
func fountain_jets(origin):
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.use_custom_data=true
	var tube=CylinderMesh.new()
	tube.top_radius=1.
	tube.bottom_radius=1.
	tube.height=1.
	tube.radial_segments=8
	tube.rings=18
	tube.cap_top=false
	tube.cap_bottom=false
	batch.mesh=tube
	batch.instance_count=21
	for i in 21:
		var low=i<14
		var turn=i*TAU/14. if low else (i-14)*TAU/7.
		batch.set_instance_transform(i,Transform3D(Basis(Vector3.UP,turn),Vector3.ZERO))
		batch.set_instance_custom_data(i,Color(1.11,1.567,.8,.74) if low else Color(0,2.07,.74,3.24))
		batch.set_instance_color(i,Color(1.79,.02,0) if low else Color(3.68,.014,0))
	var jets=MultiMeshInstance3D.new()
	jets.name="Wasserstrahlen"
	jets.multimesh=batch
	jets.material_override=ShaderMaterial.new()
	jets.material_override.shader=preload("res://stadt/strahl.gdshader")
	jets.position=origin
	jets.custom_aabb=AABB(Vector3(-2,.4,-2),Vector3(4,2.6,4))
	jets.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(jets)

func tree(x, z):
	if z==33 and x in [9,39]:
		Advent.tree(g,x,z)
		block(x,z,1.58,1.58)
		return
	pole(x, 2, z, 0.24, 4, "5a4635")
	canopy(x, z)
	box(x, 0.017, z, 1.07, 0.041, 1.07, "473d31")
	for j in 8: box(x - 0.49 + 0.14 * j, 0.043, z, 0.061, 0.033, 1.06, K)
	block(x, z, 0.3, 0.3)
# Spots for stadtrand.gd: lamp heads, shop fronts and panes that light up.
var lamp_spots=[]
var front_spots=[]
var panes=[]
func streetlight(x, z):
	lamp_spots.append(Vector3(x,.05,z))
	Interior.street(g,x,z)
	pole(x, 2.3, z, 0.093, 4.6, K)
	pole(x, 0.4, z, 0.237, 0.8, K)
	box(x, 4.6, z, 0.43, 0.21, 0.76, K)
	box(x, 4.48, z, 0.36, 0.04, 0.62, "fff1c9", true)
	block(x, z, 0.18, 0.18)
func bench(x, z, s):
	var seat=preload("res://stadt/blender/parkbank.scn").instantiate()
	add_child(seat)
	seat.position=Vector3(x,0,z)
	seat.rotation.y=PI if s<0 else 0.
	block(x, z, 1.94, 0.56)
const FITTINGS={
	"OBSTHOF":[preload("res://stadt/markt/Obstbank.scn"),preload("res://stadt/markt/Obstbank.scn")],
	"RÖSTEREI":[preload("res://stadt/markt/Roestbar.scn"),preload("res://stadt/markt/Kaffeelager.scn")],
	"BACKSTUBE":[preload("res://stadt/markt/Brotregal.scn"),preload("res://stadt/markt/Brotregal.scn")]
}
func stall(x, z, title):
	var tone = {"OBSTHOF": "477253", "RÖSTEREI": "984535", "BACKSTUBE": "b5782e"}[title]
	# Glazed neighbourhood stores, street-facing entrance and central aisle.
	box(x,3.98,z,9.78,.22,9.55,tone)
	box(x,3.45,z-4.69,9.76,1.02,.16,tone)
	var facade=preload("res://stadt/markt/Schaufenster.scn").instantiate()
	add_child(facade)
	facade.position=Vector3(x,0,z-4.65)
	signpost(title,x,3.48,z-4.864,.427,PI)
	# Suspension cables keep the pickup panel clear of the doorway.
	for dx in [-.99,.99]:
		pole(x+dx,2.939,z-4.87,.018,.22,"cea063")
	box(x,2.695,z-4.87,2.33,.293,.074,"183631")
	box(x,2.55,z-4.87,2.33,.012,.084,"ffdda3",true)
	signpost("ABHOLUNG   /   OHNE GEBÜHR",x,2.7,z-4.916,.129,PI)
	for side in [-1,1]:
		box(x+side*2.99,2.965,z-4.86,3.6,.044,.151,"fff3cc",true)
		box(x+side*3.,.217,z-4.65,3.58,.398,.184,tone)
	for side in [-1,1]:
		var edge=x+4.83*side
		box(edge,1.95,z,.12,3.9,9.4,"dbcbb3")
		block(edge,z,.12,9.4)
		var pane=x+3.*side
		glass(pane,1.52,z-4.65,3.62,2.96,.04)
		block(pane,z-4.65,3.62,.08)
		for col in [1.82,4.35]:
			var a=x+side*col
			if col<2.:
				# The aisle shows what each shop is known for.
				var fitting=FITTINGS[title][int(side>0)].instantiate()
				add_child(fitting)
				fitting.position=Vector3(a,0,z-.02)
				if side>0 and title!="RÖSTEREI": fitting.rotation.y=PI
				block(a,z-.24,.77,5.17)
				continue
			Street.display(g,Vector3(a,0,z-2.53),title,tone)
			var shelf=preload("res://stadt/markt/Ladenregal.scn").instantiate()
			add_child(shelf)
			shelf.position=Vector3(a,0,z+.025)
			block(a,z-.24,.77,5.17)
			for level in 4:
				var y=.21+level*.453
				for k in range(1,19):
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
	box(x,-.032,z,9.64,.073,9.36,"c9b9a2")
	for k in range(-4,5):
		box(x+k,.006,z,.009,.002,9.33,"a49178")
		box(x,.006,z+k,9.6,.002,.009,"a49178")
	Interior.market(g,x,z,tone)
	var counter=preload("res://stadt/markt/Markttheke.scn").instantiate()
	add_child(counter)
	counter.position=Vector3(x,.005,z+2.86)
	block(x,z+2.86,4.,1.)
	market_register(Vector3(x-.66,1.041,z+2.86),0.,title)
	for i in 3: Street.goods(g,Vector3(x+.61+i*.38,1.085,z+2.86),i)
	box(x,3.86,z,9.6,.03,9.3,"ece6d8")
	box(x,1.95,z+4.68,9.65,3.9,.12,tone)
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
# Trade in the title and its display model, placed by stadtrand.gd.
const TRADES={"BUCH":"Buch","VINYL":"Platten","BLUMEN":"Blumen","FLORISTIK":"Blumen","PAPIER":"Papier","STUDIO":"Lampen","WERKSTATT":"Werkzeug","ATELIER":"Bilder","GALERIE":"Bilder","HOTEL":"Lobby","MODE":"Mode","POST":"Pakete","KINO":"Kino","RADWERK":"Rad","MARKTHALLE":"Markt","RATHAUS":"Rathaus"}
var displays={}
func facade(x, z, s, title, index):
	var trade=""
	for word in TRADES:
		if word in title: trade=TRADES[word]
	var h = 3 + posmod(index * 7, 5)
	var color = ["c1b09c", "995c47", "c8b488", "886a57", "a09f92", "b4815c"][posmod(index, 6)]
	var accent = ["863b30", "284b43", "a67139", "273744"][posmod(index, 4)]
	if x==-12 and z==6:
		box(x,h*1.6+1.59,0,11.98,h*3.2-3.18,12,color)
		box(-15,1.59,0,5.98,3.18,12,color)
		box(-9,1.59,5.82,6,3.18,.35,color)
	else: box(x, h * 1.6, z + s * 6, 11.98, h * 3.2, 12, color)
	box(x, h * 3.2, z + s * 5.82, 12.14, 0.31, 12.6, "cabeaa")
	Street.roof(g,x,z,s,h*3.2,index)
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
			var filled=j==0 and k!=2 and trade!=""
			if filled:
				if !displays.has(trade): displays[trade]=[]
				displays[trade].append(Transform3D(Basis(Vector3.UP,PI if s>0 else 0.),Vector3(a,.24,z-s*.16)))
			else:
				box(a, y + 1.47, z - s * 0.17, 0.054, height, 0.06, K)
				box(a, y + 2.01, z - s * 0.17, w, 0.062, 0.06, K)
			if j>0 and posmod(k*5+j*3+index*7+k*j,7)<3: panes.append(Transform3D(Basis(Vector3.UP,PI if s>0 else 0.),Vector3(a,y+1.47,z-s*.163)))
			box(a, y + 1.44 - height * 0.5, z - s * 0.19, w + 0.15, 0.11, 0.39, "cdbfa9")
			if j>0: Street.surround(g,a,y+1.47,z,s,index+k)
			if j > 0 and k % 2 == 1 and index % 2:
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
	if title!="": front_spots.append(Vector3(x,.05,z-s*1.5))
	if title!="": signpost(title, x, 3.13, z - s * 0.76, 0.37, PI if s > 0 else 0.0)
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
	# Aue, Hafen and Komet face +X. Each wheel pair shares a local axle.
	var car=load("res://stadt/atelier/%d.scn"%(i%8)).instantiate()
	add_child(car)
	cars.append(car)
	var pair=[]
	for axis in ["Axle0","Axle1"]:
		var rims=car.get_node(axis)
		var pivot=Node3D.new()
		pivot.transform=rims.transform
		car.add_child(pivot)
		rims.reparent(pivot,false)
		rims.transform=Transform3D.IDENTITY
		pair.append(pivot)
	wheels.append(pair)
	preload("res://kern/crafts.gd").new(car).shade(0,0,6.6,3.8,-.055)
	car.rotation.y = 0 if i % 2 else PI
	car.scale = Vector3.ONE * (0.93 + 0.043 * (i % 4))

# Cars turn around far behind the gate and the railway.
const LOOP=186.
func _process(_dt):
	if transit.is_inside_tree() and get_parent().get("state")!=null: transit.step(get_parent(),_dt)
	if get_parent().get("state")!=null: sky_effects.refresh(get_parent().state)
	if get_parent().get("state")!=null: festive.visible=(get_parent().state.get("winter",{}).get("fit",0)&256)!=0
	var t = Time.get_ticks_msec() * 0.001
	for i in cars.size():
		var s = 1 if i % 2 else -1
		var distance=t*6.2
		var lane=14+s*1.97
		if s<0 and transit.is_visible_in_tree() and transit.bus.visible:
			# Reserve a gap in westbound traffic for the entire stop, including
			# departure. Complete whole loops before the next cycle.
			var state=get_parent().state
			var period=60. if state.district&64 else 90.
			var clock=fposmod(state.time-transit.ENTER,period)
			var span=transit.LEAVE-transit.ENTER
			var progress=clampf((clock-span)/(period-span),0.,1.)
			var way=transit.course(transit.ENTER)-transit.course(transit.LEAVE)
			var extra=roundf(((period-span)*6.2+way)/LOOP)*LOOP-way
			distance=-transit.bus.position.x+15.5-s*7+extra*progress
			lane=13.45
		elif s<0 and (transit.is_visible_in_tree() or (retail!=null and retail.van.visible)): lane=13.45
		for axle in wheels[i]: axle.rotation.z = -distance/(.35*cars[i].scale.x)
		cars[i].position = Vector3(wrapf(distance + floor(i * 0.5) * 31 + s * 7, -LOOP*.5, LOOP*.5) * s, 0, lane)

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
	# Leaves scatter light, a glossy finish turned whole crowns white against the sun.
	var foliage=g.mat(Color.WHITE,false,true).duplicate()
	foliage.roughness=1.
	foliage.metallic_specular=.06
	crown.material_override=foliage
	add_child(crown)

func street_details():

	box(3, 10.77, 0.37, 18, 4.74, 11.21, "ab7457")
	var street=g
	g=preload("res://kern/crafts.gd").new(wing.infill,true)
	box(3, 6.46, 0.37, 18, 3.88, 11.21, "ab7457")
	for j in 3:
		if j==1:
			g.finish()
			g=street
		var y = [4.8,8.43,10.81][j]
		box(3, y, 6, 18.1, 0.16, 0.48, "d4bf9e")
		for i in 8:
			var a = -4.89 + 2.25 * i
			Street.surround(g,a,y+1.4,6,-1,i)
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
		# Houses behind the railway and the gate, the street runs on between them.
		for i in [-2,2]:
			var h=6+posmod(i*3+s,4)
			var x=s*(84.+i)
			box(x,h*1.6,14+i*12.5,12,h*3.2,13,"897e71")
			box(x,h*3.2,14+i*12.5,12.37,.32,13.02,"cabeaa")
			box(x+1,h*3.2+.65,14+i*12.5,3.37,1.3,3.02,"706e69")
			for j in h:
				for k in 4: Street.side_window(g,Vector3(x-s*6,j*3.2+1.54,10+i*12.5+k*2.65),-s)
		var kept=rng.state
		box(s*94,-.165,14,28,.2,56,"484847")
		for side in [-1,1]:
			box(s*83.5,-.055,14+side*6,47,.1,4,"b5afa4")
			for j in 2: facade(s*(84+j*12),14+side*8,side,"",j*3+2+side)
			for j in 3: tree(s*(80+j*8),14+side*5)
		for j in 11: box(s*(62+j*4),-.058,14,2,.014,.1,C)
		box(s*110,8,14,8,16,26,"897e71")
		for j in 5:
			for k in 9: Street.side_window(g,Vector3(s*106,j*3.2+1.54,3.4+k*2.65),-s)
		rng.state=kept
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
		for z in [37]:
			box(x, 0.29, z, 2.52, 0.62, 1.33, "8f7661")
			box(x, 0.61, z, 2.62, 0.084, 1.4, "cfb996")
			for i in 7: plant(x - 1 + i * 0.33, z, 0.62, 0.75)
			block(x, z, 2.55, 1.4)

func fruit_crate(x,kind):
	var scene=load("res://stadt/markt/obst%d.scn"%kind).instantiate()
	var model=scene.find_children("*","MeshInstance3D",true,false)[0]
	var pivot=scene.transform*model.transform
	var rows=MultiMeshInstance3D.new()
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.mesh=model.mesh
	scene.free()
	batch.instance_count=94
	var rng=RandomNumberGenerator.new()
	rng.seed=roundi(x*100)
	for i in 94:
		var col=i%9 if i<54 else (i-54)%8+.5
		var row=i/9 if i<54 else (i-54)/8+.5
		var height=0. if i<54 else [.052,.049,.066][kind]+rng.randf_range(-.005,.005)
		var centre=Vector3(x+(col-4)*.123,1.051+height,-29.25+(row-2.5)*.123)
		centre+=Vector3(rng.randf_range(-.005,.005),0,rng.randf_range(-.005,.005))
		var turn=Basis.from_euler(Vector3(rng.randf_range(-.11,.11),rng.randf_range(-PI,PI),rng.randf_range(-.1,.1)))
		var size=rng.randf_range(.91,1.06)
		batch.set_instance_transform(i,Transform3D(turn.scaled(Vector3.ONE*size),centre)*pivot)
		batch.set_instance_color(i,Color(rng.randf_range(.78,1.),rng.randf_range(.78,1.),.92))
	rows.multimesh=batch
	rows.visibility_range_end=16.
	rows.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(rows)
	for side in [-1,1]:
		box(x+side*.573,1.106,-29.25,.025,.115,.81,"97643e")
		box(x,1.102,-29.25+side*.398,1.13,.098,.019,"b47a4f")
	var tag=preload("res://stadt/markt/preisschild.scn").instantiate()
	add_child(tag)
	tag.position=Vector3(x,1.07,-28.811)
	signpost(["ÄPFEL","ORANGEN","BIRNEN"][kind]+" · %d €"%preload("res://stadt/obst.gd").PRICE[kind],x,1.073,-28.79,.049)

func supermarket():
	var batches=[[],[],[],[]]
	# Raised pedestrian forecourt ends the street before the entrance.
	for i in 16:
		for j in 5: box(16.5+i,-.036,-15.95-j*.9,.993,.067,.893,"ada99c")
	for i in 8:
		var post=17+i*2
		pole(post,.42,-15.58,.13,.84,K)
		pole(post,.738,-15.58,.137,.077,"e9b55f")
		block(post,-15.58,.14,.14)
	block(24,-29.89,12,.19)
	box(24,-.042,-25,12,.064,10,"8c897e")
	for i in 12:
		for j in 10: box(18.5+i,-.008,-20.5-j,.99,.027,.99,"bbb5a2" if (i+j)%2 else "c3c0ae")
	box(24,4,-25,12.2,.22,10.18,K)
	box(24,3.38,-20,12.1,1.08,.24,B)
	box(24,3.38,-19.69,8.95,.73,.19,"234c43")
	signpost("D E P O T    /    MARKT + MÖBEL",24,3.39,-19.58,.354)
	box(24,1.96,-29.89,12,3.93,.19,B)
	for side in [-1,1]:
		var edge=24+side*5.96
		box(edge,1.98,-25,.14,4,10,C)
		block(edge,-25,.14,10)
		for y in [.16,2.28,3.48]:
			box(edge-side*.092,y,-25,.085,.24,9.95,"234c43")
		for i in 12:
			box(edge-side*.103,1.2,-20.47-i*.81,.095,2.12,.059,"b38354")
		for i in 3:
			var z=-21.85-i*3.1
			box(edge-side*.118,2.88,z,.09,.91,2.63,"234c43")
			signpost(["FRISCHE","AUS DER REGION","FEINKOST"][i],edge-side*.177,2.87,z,.211,-side*PI/2)
		for i in 20:
			box(24+side*(1.79+i*.2),1.09,-29.754,.125,2.15,.087,"b38354")
		glass(24+side*3.59,1.42,-20,4.76,2.84,.045)
		block(24+side*3.59,-20,4.76,.08)
		for j in 4: pole(24+side*(1.2+j*1.58),1.42,-20,.086,2.84,K)
		# Slatted soffit and illuminated shopfront
		for i in 16:
			box(24+side*(1.34+.29*i),3.37,-19.85,.108,.97,.14,"b38354")
		box(24+side*3.55,2.89,-19.8,4.85,.048,.12,"ffe6b4",true)
		box(24+side*3.58,.22,-20,4.73,.44,.17,K)
		for y in [.49,2.71]: box(24+side*3.58,y,-20,4.75,.058,.103,"cb9351")
		for col in [2.05,4.9]:
			var a=24+side*col
			var section_name=("MOLKEREI" if side<0 else "BACKSTUBE") if col<3 else ("KAFFEE" if side<0 else "FEINKOST")
			box(a,2.32,-22,.99,.32,.076,"234c43")
			signpost(section_name,a,2.32,-21.95,.104)
			for offset in [-.32,.32]: pole(a+offset,3.18,-22,.019,1.43,"b4c1be")
			# End display with real shelves, edging and stock
			box(a,.91,-21.96,.79,1.79,.075,"b38354")
			for level in 4:
				var sy=.112+level*.449
				box(a,sy,-21.81,.82,.055,.325,K)
				box(a,sy+.067,-21.65,.82,.04,.019,"cb9351")
				box(a,sy+.41,-21.8,.74,.018,.033,"ffe7bf",true)
				box(a,sy,-21.638,.51,.077,.022,"fff3d3")
				for tag_side in [-1,1]:
					box(a+.257*tag_side,sy,-21.631,.012,.086,.029,"a97942")
				var costs=preload("res://spielsystem/sortiment.gd").COSTS
				signpost("%s · %d €"%[["8 Bohnen","6 Milch","10 Teig","8 Käse"][level],costs[level+3]],a,sy,-21.624,.046,0,"233238")
				for n in 3: batches[level].append(Transform3D(Basis.IDENTITY,Vector3(a+(n-1)*.243,sy+.029,-21.81)))
			box(a,1.875,-21.81,.84,.09,.38,"234c43")
			block(a,-21.82,.82,.36)
			for face in [-1,1]:
				for level in 4:
					var rail=.112+level*.449
					for section in 7:
						var at=-27.067+section*.765
						box(a+.445*face,rail,at,.019,.052,.164,"fff3d3")
						box(a+.456*face,rail,at+.049,.005,.038,.051,"cc6329")
			var rack=preload("res://stadt/markt/Depotregal.scn").instantiate()
			add_child(rack)
			rack.position=Vector3(a,0,-24.76)
			block(a,-24.76,.78,5.58)
			for j in 4:
				var y=.112+j*.449
				for k in 21:
					var z=-27.32+k*.255
					for face in [-1,1]:
						var rot=Basis(Vector3.UP,face*PI/2+.033*sin(k*2.7+j))
						batches[j].append(Transform3D(rot,Vector3(a+face*.34,y+.028,z)))
					if k in [3,10,17]:
						for face in [-1,1]:
							box(a+.451*face,y,z,.021,.082,.39,"faf0d7")
							signpost("%s · %d €"%[["8 Kaffee","6 Milch","10 Teig","8 Käse"][j],preload("res://spielsystem/sortiment.gd").COSTS[j+3]],a+.465*face,y,z,.039,face*PI/2,"1e3936")
			box(a,3.76,-24.76,.198,.064,6.53,"fff2da",true)
		lamp(24+side*2.7,3.35,-24.76,2.5,7)
		signpost("FRISCHE" if side<0 else "BACKZUTATEN",24+side*3.47,3.04,-29.77,.218)
		for j in 3:
			var a=24+side*(2.33+j*1.21)
			box(a,.53,-29.25,1.16,1.05,.81,W)
			block(a,-29.25,1.16,.81)
			fruit_crate(a,j)
			for y in [.15,.38,.61,.84,1.055]:
				box(a,y,-28.826,1.14,.18,.033,"99603d")
				for bolt in [-1,1]: g.ball(Vector3(a+.49*bolt,y,-28.805),Vector3(.025,.025,.013),"b4c1be")
	# One instanced draw group per product instead of hundreds of separate scenes.
	for j in 4:
		var scene=load("res://stadt/markt/ware%d.scn"%j).instantiate()
		var rows=MultiMeshInstance3D.new()
		rows.multimesh=MultiMesh.new()
		rows.multimesh.transform_format=MultiMesh.TRANSFORM_3D
		rows.multimesh.mesh=scene.find_children("*","MeshInstance3D",true,false)[0].mesh
		scene.free()
		rows.multimesh.instance_count=batches[j].size()
		for i in batches[j].size(): rows.multimesh.set_instance_transform(i,batches[j][i])
		rows.visibility_range_end=23.
		rows.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(rows)
	box(23.08,1.081,-28.41,1.23,.04,.68,"242e31")
	for k in 17: box(22.52+.07*k,1.104,-28.41,.006,.006,.66,"515856")
	for edge in [-.36,.36]: box(23.08,1.118,-28.41,1.29,.072,.036,"b4c1be")
	box(24,.52,-28.41,3.18,1.04,.83,B)
	box(24,1.04,-28.41,3.25,.061,.9,C)
	block(24,-28.41,3.18,.83)
	signpost("KASSE    /    ABHOLUNG",24,2.55,-29.77,.189)
	market_register(Vector3(25.1,1.071,-28.41),PI,"EINKAUF")
	var studio=preload("res://ausbau/wohnstudio.gd")
	for i in 4:
		var id=[7,8,11,9][i]
		var u=[19.35,20.72,27.28,28.65][i]
		var model=studio.make(id)
		add_child(model)
		model.position=Vector3(u,.088,-20.71)
		model.rotation.y=PI
		box(u,.047,-20.71,1.33,.082,1.08,W)
		block(u,-20.71,1.33,1.08)
		box(u,1.98,-20.46,1.32,.257,.056,K)
		for d in [-.48,.48]: pole(u+d,2.966,-20.46,.014,1.73,"b89557")
		signpost("%s · %d €"%studio.ITEMS[id-7],u,1.98,-20.495,.07,PI)
	signpost("MÖBEL AN DER KASSE",24,2.07,-29.77,.135)
	box(23.99,.637,-27.934,2.38,.38,.064,"183631")
	signpost("WOHNSTUDIO   /   MÖBEL",23.99,.637,-27.895,.147)
	for dx in [-1.04,1.04]:
		pole(24+dx,3.14,-28.46,.017,1.58,"dbab63")
	box(24,2.316,-28.46,2.39,.074,.155,K)
	box(24,2.27,-28.46,2.25,.017,.106,"ffdda3",true)
	for i in 17:
		box(22.5+i*.185,.536,-27.984,.127,.94,.06,"b38354")
	box(24,.96,-27.94,3.16,.038,.052,"ffe6b4",true)
	for i in 5:
		var x=19.6+i*2.2
		box(x,3.79,-24.94,.37,.11,8.69,"6b7272")
		box(x,3.727,-24.94,.31,.026,8.61,"fff3d3",true)
	for x in [22.48,25.52]:
		pole(x,3.07,-28.36,.026,1.73,K)
		g.shape("pot",Vector3(x,2.15,-28.36),Vector3(.51,.29,.51),"336258")
		g.ball(Vector3(x,2.,-28.36),Vector3(.36,.086,.36),"ffe6b4",true)
	lamp(24,3.11,-28.11,1.5,5)

func street_lighting():
	for x in [-12, 0, 12, 24, 36]:
		var light = OmniLight3D.new()
		light.light_color = Color("ffba78")
		light.light_energy = 2.1
		light.omni_range = 8.0
		light.position = Vector3(x, 3.5, 19)
		add_child(light)
		lights.append(light)

func market_register(p,angle,title):
	var till=preload("res://stadt/markt/Marktkasse.scn").instantiate()
	add_child(till)
	till.position=p
	till.rotation.y=angle
	for line in [[title,.293,.036],["KARTE  /  BAR",.243,.02]]:
		var label=preload("res://laden/arbeitsplatz.gd").label(till,line[0],Vector3(0,line[1],-.032),line[2])
		label.rotation.y=PI
