extends "res://kern/weltbasis.gd"

const Kit=preload("res://stadt/bausatz.gd")
# All Blender parts of the street, bundled per kind and tile.
var kit=Kit.new()
var festive=Node3D.new()
# What an announced event brings into the street.
var stage=preload("res://stadt/schauplatz.gd").new()
var posters=preload("res://stadt/werbung.gd").new()
var sky_effects=preload("res://stadt/witterung.gd").new()
var retail
var transit=preload("res://stadt/anfahrt.gd").new()
var branch=preload("res://stadt/filiale.gd").new()
var rival=preload("res://stadt/filiale.gd").new()
var courier=preload("res://stadt/kurier.gd").new()
func street_preview(k):
	var model=transit.furniture(k)
	if k in [0,3]:
		var car=cars[0].duplicate(0)
		car.scale=Vector3.ONE*.88
		car.position=Vector3.ZERO
		car.get_node("Fahrer").hide()
		model.add_child(car)
	return model
func city():
	add_child(sky_effects)
	kit.name="Bausatz"
	add_child(kit)
	# The road model leaves the cellar stairwell open.
	kit.put("Fahrbahn",Vector3.ZERO)
	for x in range(-60, 61):
		if abs(x - 24) > 4: pavement(x)
		if x % 4 == 0 and abs(x - 24) > 8 and x!=-8: kit.put("Strich",Vector3(x,0,14))
	for z in range(-15, 6):
		for x in [18,30]: kit.put("Gehweg%d"%posmod(z,2),Vector3(x,0,z),PI*.5 if x<24 else -PI*.5)
		if z % 4 == 0: kit.put("Strich",Vector3(24,0,z),PI*.5)
	for x in [17, 31, -9]:
		for i in 12: kit.put("Zebra",Vector3(x,0,10.43+i*.65))
	for z in [8, 20]:
		for i in 12: kit.put("Zebra",Vector3(20.41+i*.65,0,z),PI*.5)
	for x in [19.25, 28.75]:
		for z in [9.44, 18.56]:
			kit.put("Ampel",Vector3(x,0,z),0. if z<14 else PI)
			block(x, z, 0.21, 0.21)
	for side in [-1, 1]:
		for i in range(-5, 6):
			if (side < 0 and i in [0, 1, 2]) or (side > 0 and i in [1, 2, 3]): continue
			var name = ["PAPIER & STIFT", "GALERIE LINDE", "STUDIO NORD", "MIRA  /  FLORISTIK", "WERKSTATT", "BUCHHAUS", "ATELIER", "HOTEL LUX", "HAUS 47   /   MODE", "POST", "VINYL"][i + 5]
			if i == 0: name = "KINO NOVA"
			if i == -1: name = "BLUMEN MIRA" if side == 1 else "VINYL"
			if i == -2: name = "BUCHHAUS"
			# No shop faces its own twin across the road.
			if side<0: name={-2:"ATELIER",5:"RADWERK"}.get(i,name)
			if side>0: name={-5:"HOTEL LUX",-4:"WERKSTATT",-3:TO_LET,-2:"BUCHHAUS",4:RIVAL_SPOT,5:"ANTIQUARIAT"}.get(i,name)
			facade(i * 12, 14 + side * 8, side, name, i + 6 + side)
		for i in range(-6, 7):
			var x = i * 8 + 4
			if x in [20, 28]: continue
			var z = 14 + side * 5
			if side>0 and x in [12,36]: x-=3
			if side<0 and x==-4: x=-7
			tree(x, z)
			if i % 2 == 0 and x + 2 not in [-6, 14, 34]:
				streetlight(x + 2, z)
			# The flower beds of the town upgrade stand at -23 on the cafe side.
			if i % 3 == 0 and abs(x) > 6: bench(-32 if side<0 and i==-3 else x - 2, z, side)
		# The planting goes on up to the bridge and the gate.
		for x in [-60,-52,60]: tree(x,14+side*5)
		for x in [-56,-48,63]: streetlight(x,14+side*5)
		for x in [-54,56]: bench(x,14+side*5,side)
	kit.put("Westschild",Vector3(-67.44,5.94,14),PI*.5)

	for x in [12, 24, 36]: facade(x, 48, 1, ["GALERIE", "MARKTHALLE", "RATHAUS"][int(x / 12) - 1], int(x / 12) + 2)
	for x in [10, 38]:
		for z in [-1, -13, -25]:
			if x==10 and z==-1: kit.put("Hofanbau",Vector3.ZERO)
			else: kit.put("Seitenhaus",Vector3(x+sign(24-x)*4,0,z))
	for x in [0, 48]: kit.put("Eckhaus",Vector3(x,0,40))
	facade(24, -32, -1, "DEPOT   /   RÖSTEREI", 4)
	side_walls()
	for x in range(7, 42, 2):
		for z in range(23, 46, 2): kit.put("Pflaster%d"%int((x+z)%4==0),Vector3(x,0,z),PI*((x/2+z/2)%2))
	for x in [16.9,31.1]: streetlight(x,22.7)
	for x in [18, 30]:
		for z in [-6, -17]: tree(x, z)
	var pouch=detail.pouch()
	for id in range(2,6): g.meshes["bag"+str(id)]=pouch
	for x in [14, 24, 34]: stall(x, 41, ["OBSTHOF", "RÖSTEREI", "BACKSTUBE"][int((x - 14) / 10)])
	for x in [13, 35]:
		for z in [35]:
			kit.put("Mast",Vector3(x,0,z+.42))
			kit.put("Topfpflanze",Vector3(x,0,z),x,"ffffff",1.4)
			seasonal[3].put("Tannentopf",Vector3(x,0,z),x,"ffffff",1.45)
			block(x, z, 0.68, 0.68)
	kit.put("Lichterkette",Vector3(24,4.6,35.42))
	District.fountain(self)
	supermarket()
	if get_parent().has_method("shop_pay"):
		retail=preload("res://stadt/kaufhaus.gd").new()
		retail.build(self)
		preload("res://stadt/hofwand.gd").build(self)
		preload("res://stadt/marktplatz.gd").build(self)
	for x in [14,24,34]: seasonal[3].put("Girlande942",Vector3(x,3.04,36.02),PI)
	seasonal[3].put("Girlande1186",Vector3(24,2.93,-19.49))
	lane_life()
	add_child(festive)
	add_child(stage)
	add_child(posters)
	# The bought garland follows the season: blossoms, leaves, baubles.
	for look in ["Bluetengirlande","Laubgirlande","Girlande"]:
		var lights=Kit.new()
		festive.add_child(lights)
		lights.name=look
		for x in [-3,3]: lights.put(look+"586",Vector3(x,3.58,6.56))
		for x in [-4,0,4]: lights.put(look+"392",Vector3(x,3.53,-1.8))
		lights.finish()
	festive.hide()
	for i in 6: objects.append(District.furniture(self,i))
	block(24, 31, 5.3, 5.3)
	for x in [-36,42]:
		kit.put("Abholregal%d"%int(x>0),Vector3(x,0,21.12),PI)
		block(x,21.12,2.4,.72)
	# Parcel boxes stand beside the shop doors, the entrances stay free.
	for x in [-22.2, -10.2, 1.8]:
		var z = 21.41
		var locker = load("res://stadt/rand/Lieferkasten.scn").instantiate()
		add_child(locker)
		locker.transform = Transform3D(Basis(Vector3.UP, PI), Vector3(x, 0, z))
		kit.put("Schrift_LIEFERUNG",Vector3(x,.935,z-.208),PI,"ffffff",.2125)
		block(x, z, 0.8, 0.36)
	add_child(terrace)
	for x in [3, 7, 10]:
		var outdoor=Node3D.new()
		terrace.add_child(outdoor)
		outdoor.name="Patio"+str(x)
		Kit.single(outdoor,"Sonnenschirm",Vector3(x,0,7.23))
		Kit.single(outdoor,"Terrassentisch",Vector3(x,0,7.23),0.,"b5553f" if x==7 else "2d6a5f")
	street_details()
	for i in 8: vehicle(i)
	kit.finish()
	for id in seasonal:
		seasonal[id].name=["Fruehling","Sommer","Herbst","Winter"][id]
		add_child(seasonal[id])
		seasonal[id].finish(60. if id==3 else 38.)
		seasonal[id].hide()
	transit.build(self)
	courier.build(self)
	if get_parent().has_method("shop_pay"): preload("res://stadt/stadtrand.gd").build(self)

# Strings between the houses of the depot lane, wares along the kerb. People
# walk close to the left wall, so everything on the ground stays at the road.
const GATES=[[Vector3(31.24,0,-30.02),0.],[Vector3(5.93,0,46.8),PI/2],[Vector3(42.07,0,46.8),-PI/2]]
func lane_life():
	for i in 4: kit.put(["Wimpelkette","Gassenlicht"][i%2],Vector3(24,[5.5,5.1][i%2],[-7.1,-9.4,-11.8,-14.2][i]))
	for z in [2.6,-2.6]: kit.put("Gassenlicht",Vector3(24,5.3,z))
	for z in [2.6,-2.6,-9.4,-14.2]:
		for x in [20.,24.,28.]: lamp_spots.append(Vector3(x,.05,z))
	# Old painted advert on the blank side of the depot.
	kit.put("Altreklame",Vector3(30.032,0,-25),PI/2)
	# Yard gates close the lane and both rear corners of the market court.
	for gate in GATES:
		kit.put("Gassentor",gate[0],gate[1])
		lamp_spots.append(gate[0]+Vector3(0,.05,.75).rotated(Vector3.UP,gate[1]))
	# Wall lanterns between the doors, above head height.
	for z in LANTERNS:
		for side in [-1,1]:
			if side>0 and z>-6.: continue
			kit.put("Wandlaterne",Vector3(24+side*8.,3.05,z),-side*PI*.5)
			wall_spots.append(Transform3D(Basis(Vector3.UP,-side*PI*.5),Vector3(24+side*7.6,3.1,z)))
			lamp_spots.append(Vector3(24+side*6.6,.06,z))
	for spot in [["Lastenrad",19.3,-10.6,PI*.5,1.9,.62],["Kistenstapel0",19.45,-13.4,PI*1.5,1.8,.5],["Klappschild0",19.4,-3.2,.25,.7,.6],["Kistenstapel1",28.6,-9.2,PI*.5,1.8,.5],["Klappschild1",28.7,-13.2,-.3,.7,.6]]:
		kit.put(spot[0],Vector3(spot[1],0,spot[2]),spot[3],"b5553f")
		var along=absf(sin(spot[3]))>.7
		block(spot[1],spot[2],spot[5] if along else spot[4],spot[4] if along else spot[5])
	for spot in [Vector2(19.4,1.6),Vector2(19.4,-.8),Vector2(28.6,1.6),Vector2(28.6,-1.6),Vector2(28.6,-4.6)]:
		kit.put("Topfpflanze",Vector3(spot.x,0,spot.y),spot.y,"ffffff",1.35)
		seasonal[3].put("Tannentopf",Vector3(spot.x,0,spot.y),spot.y*2.,"ffffff",1.3)
		block(spot.x,spot.y,.56,.56)
	kit.put("Mosaik",Vector3(24,0,31))
	# The corners around the basin change with the season.
	for corner in 4:
		var turn=PI*.25+corner*PI*.5
		var at=Vector3(24,0,31)+Vector3(sin(turn),0,cos(turn))*3.28
		for id in 3: seasonal[id].put(["Tulpenkiste","Sonnenblumen","Kuerbisecke"][id],at,turn)
	# In winter the fountain freezes, see witterung.gd.
	seasonal[3].put("Eisbrunnen",Vector3(24,0,31))

# Clear shop pane: a bevelled Blender sheet with the shared glass paint.
func window(x,y,z,w,h,d):
	var pane=MeshInstance3D.new()
	pane.mesh=Kit.mesh("GlasEinheit")
	pane.material_override=Kit.clear()
	pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(pane)
	pane.scale=Vector3(w,h,d)
	pane.position=Vector3(x,y,z)
	return pane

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
	jets.add_to_group("springbrunnen")
	add_child(jets)

# Fourteen low jets from the rim nozzles and seven from the column.
func fountain_jets(origin):
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.use_colors=true
	batch.use_custom_data=true
	batch.mesh=Kit.mesh("Strahl")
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
	jets.add_to_group("springbrunnen")
	add_child(jets)

# Half transparent marks a crown that follows the seasons, see bausatz.gdshader.
const TREE="ffffff80"
# Petals on the ground in spring, leaves in autumn, snow along the kerb in winter.
var seasonal={0:Kit.new(),1:Kit.new(),2:Kit.new(),3:Kit.new()}
func tree(x, z):
	kit.put("Baum%d"%posmod(roundi(x*7+z*3),3),Vector3(x,0,z),x*2.3+z,TREE,.94+.03*posmod(roundi(x+z),5))
	kit.put("Baumscheibe",Vector3(x,0,z))
	var k=posmod(roundi(x+z),2)
	# The same trees as in bausatz.gdshader.
	if fposmod(floorf(x+.5)*.37+floorf(z+.5)*.23,1.)>=.42: seasonal[0].put("Bluetenblatt%d"%k,Vector3(x,0,z),PI*k)
	seasonal[2].put("Herbstlaub%d"%k,Vector3(x,0,z),PI*k)
	if z in [9,19]: seasonal[3].put("Schneehaufen%d"%k,Vector3(x+1.5,0,14+signf(z-14)*4.32),PI*k)
	block(x, z, 0.3, 0.3)

# One metre of slabs on both sides with the kerb towards the road.
func pavement(x):
	kit.put("Gehweg%d"%posmod(x,2),Vector3(x,0,8))
	kit.put("Gehweg%d"%posmod(x+1,2),Vector3(x,0,20),PI)

# Spots for stadtrand.gd: lamp heads, shop fronts and panes that light up.
const LANTERNS=[4.8,0.,-4.8,-9.6,-14.4]
var wall_spots=[]
var lamp_spots=[]
var front_spots=[]
var panes=[]
# Nodes that only show after dark.
var night_only=[]
func streetlight(x, z):
	lamp_spots.append(Vector3(x,.05,z))
	kit.put("Laterne",Vector3(x,0,z))
	kit.put("Ampelkorb",Vector3(x,2.55,z))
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
	var kind=["OBSTHOF","RÖSTEREI","BACKSTUBE"].find(title)
	# Glazed neighbourhood stores, street-facing entrance and central aisle.
	kit.put("Marktladen%d"%kind,Vector3(x,0,z),0.,tone)
	kit.put("Markttitel%d"%kind,Vector3(x,0,z-.07))
	# The two outer shops show their side to an alley.
	if x<20.: kit.put("Hofseite",Vector3(x-4.89,0,z),-PI/2.)
	if x>28.: kit.put("Hofseite",Vector3(x+4.89,0,z),PI/2.)
	var facade=preload("res://stadt/markt/Schaufenster.scn").instantiate()
	add_child(facade)
	facade.position=Vector3(x,0,z-4.65)
	for side in [-1,1]:
		block(x+4.83*side,z,.12,9.4)
		var pane=x+3.*side
		window(pane,1.52,z-4.65,3.62,2.96,.04)
		block(pane,z-4.65,3.62,.08)
		# The aisle shows what each shop is known for.
		var a=x+side*1.82
		var fitting=FITTINGS[title][int(side>0)].instantiate()
		add_child(fitting)
		fitting.position=Vector3(a,0,z-.02)
		if side>0 and title!="RÖSTEREI": fitting.rotation.y=PI
		block(a,z-.24,.77,5.17)
		a=x+side*4.35
		kit.put("Endregal%d"%kind,Vector3(a,0,z-2.53),0.,tone)
		var shelf=preload("res://stadt/markt/Ladenregal.scn").instantiate()
		add_child(shelf)
		shelf.position=Vector3(a,0,z+.025)
		block(a,z-.24,.77,5.17)
		for level in 4:
			for k in range(1,19):
				var item=z-2.42+k*.254
				var id=kind*2+posmod(k/5+level,2)
				for face in [-1,1]:
					var at=Vector3(a+.297*face,.234+level*.453,item)
					var yaw=face*PI/2+.065*sin(item*8.+level)
					if id<2: kit.put("Saftkarton",at,yaw,["327786","b5633a"][id])
					else: g.shape("bag"+str(id),at,Vector3([.195,.187][id/4],[.307,.349][id/4],.154),"ffffff",Vector3(0,yaw,0))
	lamp(x,3.05,z,2.5,6.6)
	var counter=preload("res://stadt/markt/Markttheke.scn").instantiate()
	add_child(counter)
	counter.position=Vector3(x,.005,z+2.86)
	block(x,z+2.86,4.,1.)
	market_register(Vector3(x-.66,1.041,z+2.86),0.,title)
	for i in 3: kit.put(["Dose","Milchflasche","Teigrollen"][i],Vector3(x+.61+i*.38,1.085,z+2.86),PI)
	# The roaster and the oven stand where the others keep a second shelf.
	for s in [[-1,1],[-1],[1]][kind]:
		for j in 3:
			for k in 8:
				var at=Vector3(x+2.55*s+(k-3.5)*.25,1.233+j*.46,z+4.39)
				var sort=(k/3+j)%3
				# Jam at the orchard, coffee at the roastery, flour and sugar at the bakery.
				kit.put(["Marmeladenglas%d"%sort,"Vorratsglas","Backglas"][kind],at,.1*sin(k*5+j),"ffffff" if kind==0 else ["d3b17a","e9dcbb","7a4632"][sort])
	block(x,z+4.68,9.65,.12)
# Trade in the title and its display model, placed by stadtrand.gd.
const TRADES={"BUCH":"Buch","ANTIQUARIAT":"Buch","LICHTHAUS":"Lampen","VINYL":"Platten","BLUMEN":"Blumen","FLORISTIK":"Blumen","PAPIER":"Papier","STUDIO":"Lampen","WERKSTATT":"Werkzeug","ATELIER":"Bilder","GALERIE":"Bilder","HOTEL":"Lobby","MODE":"Mode","POST":"Pakete","KINO":"Kino","RADWERK":"Rad","MARKTHALLE":"Markt","RATHAUS":"Rathaus"}
# The branch opens in the shop opposite, see filiale.gd.
const TO_LET="ZU VERMIETEN"
const RIVAL_SPOT="KAFFEEWERK NORD"
var displays={}
func shop_display(kind,at,turn):
	if !displays.has(kind): displays[kind]=[]
	displays[kind].append(Transform3D(Basis(Vector3.UP,turn),at))

# Bare side walls above lower neighbours and beside gaps get string courses,
# anchors, small windows and old brick. Storeys below `from` are hidden.
var houses={}
# Size of a small side window against the usual lit pane.
const WINDOW_LIT=Vector3(.527,.648,1.)
func side_walls():
	for spot in houses:
		var house=houses[spot]
		for side in [-1,1]:
			var beside=houses.get(spot+Vector2(side*12,0))
			var from=beside.h if beside else 1
			# Café, wall painting and the houses of the depot lane.
			if spot in [Vector2(-12,6),Vector2(36,6)] and (side>0)==(spot.x<0): from=4
			if spot==Vector2(24,-32): from=4
			for j in range(from,house.h):
				var at=Vector3(spot.x+side*5.985,j*3.2,spot.y+house.s*6.)
				var kind=posmod(j*2+int(spot.x/12)+side,3)
				var turn=Basis(Vector3.UP,side*PI*.5)
				kit.put("Brandwand%d"%kind,Transform3D(turn,at))
				for x in [[-2.6,2.6],[-2.6],[0.]][kind]:
					if posmod(j*3+int(spot.x/12)*2+int(x)+side,5)<2:
						panes.append(Transform3D(turn.scaled_local(WINDOW_LIT),at+turn*Vector3(x,1.5,.019)))

func facade(x, z, s, title, index):
	houses[Vector2(x,z)]={"h":3+posmod(index*7,5),"s":s}
	var trade=""
	for word in TRADES:
		if word in title: trade=TRADES[word]
	var h = 3 + posmod(index * 7, 5)
	var color = ["c1b09c", "995c47", "c8b488", "886a57", "a09f92", "b4815c"][posmod(index, 6)]
	var accent = ["863b30", "284b43", "a67139", "273744"][posmod(index, 4)]
	var brick=posmod(index,6)%2==1
	var turn=PI if s>0 else 0.
	var out=Vector3(0,0,-s)
	var foot=Vector3(x,0,z)
	kit.put("Erdgeschoss",foot,turn,"cdbfa6" if brick else color)
	if x==-12 and z==6: kit.put("Blockhalb",foot+Vector3.LEFT*6.,turn,color)
	else: kit.put("Blockganz",foot,turn,color)
	# Guests go in and out here, see SHOPS in viertel.gd.
	var works=z==6 and x in [-24,-36]
	kit.put("Ladenfrontoffen" if works else "Ladenfront",foot,turn,accent)
	kit.put("Eingang%d"%int(index%3!=0)+("offen" if works else ""),foot,turn,accent)
	if works:
		var door=load("res://stadt/ladentuer.gd").new()
		add_child(door)
		door.build(self,foot,accent)
	if index%3: kit.put("Markise",foot,turn,accent)
	kit.put("Dach",foot+Vector3.UP*h*3.2,turn,["384953","465357","684338","425652"][posmod(index,4)])
	if trade=="": trade="Leer"
	for k in [0,1,3,4]:
		if title in [TO_LET,RIVAL_SPOT]: break
		# Two displays take turns along the front, see auslagen_zwei.py.
		shop_display(trade+("2" if k%3==1 and !trade in ["Leer","Markt"] else ""),Vector3(x-4.8+k*2.4,.24,z-s*.16),turn)
	for side in [-1,1]:
		var centre=Vector3(x+side*3.6,.24,z-s*.16)
		# The storeroom of the café lies behind these two windows.
		if x==-12 and z==6 and side>0:
			for k in [-1,1]: shop_display("Rueck",centre+Vector3.RIGHT*k*1.2,turn)
		else: shop_display("Raum%d"%posmod(index+int(side>0),3),centre,turn)
	var count = 3 + index % 3
	for j in range(1,h):
		var floor_at=foot+Vector3.UP*j*3.2
		kit.put("Stock%d%s"%[count,"b" if brick else "p"],floor_at,turn,color)
		for side in [-1,1]: kit.put("Fallrohr",floor_at+Vector3(side*5.61,0,0)+out*.29,turn)
		for k in count:
			var a=x-6+(k+.5)*12./count
			if posmod(k*5+j*3+index*7+k*j,7)<3: panes.append(Transform3D(Basis(Vector3.UP,turn),Vector3(a,j*3.2+1.47,z+s*.225)))
			if k%2==1 and index%2:
				kit.put("Balkon",Vector3(a,j*3.2,z),turn)
				if j%2: kit.put("Balkonpflanze",Vector3(a,j*3.2,z),turn)
	if index%3==1: kit.put("Fahrrad",Vector3(x+3.6,.01,z-s*.72),0.,accent)
	if title==TO_LET: branch.place(self,foot,turn)
	elif title==RIVAL_SPOT:
		rival.window="Kaffeewerk"
		rival.title="KAFFEEWERKNORD"
		rival.place(self,foot,turn)
	elif title!="":
		front_spots.append(Vector3(x,.05,z-s*1.5))
		kit.put("Schrift_"+title_key(title),foot+Vector3.UP*3.13+out*.7,turn)
	if title=="KINO NOVA": kit.put("Kinolichter",foot,turn)

static func title_key(title):
	var key=""
	for letter in title.replace("Ö","O"):
		if letter.to_lower()!=letter.to_upper() or letter.is_valid_int(): key+=letter
	return key


func vehicle(i):
	# All vehicles face +X. Each wheel pair shares a local axle.
	var car=load("res://stadt/fahrzeuge/%d.scn"%(i%8)).instantiate()
	add_child(car)
	cars.append(car)
	preload("res://kern/sicht.gd").silhouette(car)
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

# Cars turn around far behind the gate and the railway.
const LOOP=186.
# Traffic follows the frame time, so the van can rely on the gaps.
var roaming=0.
func _process(_dt):
	if transit.is_inside_tree() and get_parent().get("state")!=null: transit.step(get_parent(),_dt)
	if get_parent().get("state")!=null and courier.is_inside_tree():
		courier.step(self,get_parent().state,_dt)
		branch.step(get_parent().state.get("branch",0)>0)
		rival.step(get_parent().state.get("rival",{}).get("on",0)!=0)
	if get_parent().get("state")!=null:
		stage.step(get_parent(),_dt)
		posters.step(get_parent().state)
	if get_parent().get("state")!=null: sky_effects.refresh(get_parent().state,seasonal,festive.get_children())
	if get_parent().get("state")!=null: festive.visible=(get_parent().state.get("winter",{}).get("fit",0)&256)!=0
	roaming+=_dt
	var t = roaming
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
		if s<0: courier.yield_to(cars[i],i,_dt)

func street_details():

	Kit.single(wing.infill,"Cafeetage")
	kit.put("Cafedach",Vector3.ZERO)
	for s in [-1, 1]:
		# Houses behind the railway and the gate, the street runs on between them.
		for i in [-2,2]:
			var h=6+posmod(i*3+s,4)
			var foot=Vector3(s*(78.+i),0,14+i*12.5)
			for j in h: kit.put("Stock4b",foot+Vector3.UP*j*3.2,-s*PI*.5,"897e71")
			kit.put("Dach",foot+Vector3.UP*h*3.2,-s*PI*.5,"706e69")
		for side in [-1,1]:
			for j in 2: facade(s*(84+j*12),14+side*8,side,"",j*3+2+side)
			for j in 3: tree(s*(80+j*8),14+side*5)
		for j in range(61,107): pavement(s*j)
		for j in 11: kit.put("Strich",Vector3(s*(62+j*4),0,14))
		for z in [8,20]:
			for j in 5: kit.put("Stock5b",Vector3(s*106,j*3.2,z),-s*PI*.5,"897e71")
			kit.put("Dach",Vector3(s*106,16,z),-s*PI*.5,"706e69")
		for i in range(-9, 10):
			var x = i * 6
			if abs(x - 24) < 7: continue
			kit.put("Randlinie",Vector3(x,0,14+s*3.63))
			if i % 2: kit.put("Gully",Vector3(x+.15,0,14+s*3.83))
		for x in [-29.6, -6, 14, 34]:
			var z = 14 + s * 5.1
			kit.put("Muelleimer",Vector3(x,0,z),PI if s>0 else 0.)
			block(x, z, 0.51, 0.51)
	for x in [-16, 16, 37]:
		var z = 19.32
		kit.put("Kinoplakat",Vector3(x,0,z),PI)
		block(x, z, 1.17, 0.17)
	for x in [9, 39]:
		for z in [37]:
			kit.put("Pflanzkasten",Vector3(x,0,z))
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
	var tag=preload("res://stadt/markt/preisschild.scn").instantiate()
	add_child(tag)
	tag.position=Vector3(x,1.07,-28.811)
	signpost(["ÄPFEL","ORANGEN","BIRNEN"][kind]+" · %d €"%preload("res://stadt/obst.gd").PRICE[kind],x,1.073,-28.79,.049)

func supermarket():
	var batches=[[],[],[],[]]
	# Raised pedestrian forecourt ends the street before the entrance.
	for i in 16:
		for j in 5: kit.put("Vorplatz",Vector3(16.5+i,0,-15.95-j*.9))
	for i in 8:
		var post=17+i*2
		kit.put("Poller",Vector3(post,0,-15.58))
		block(post,-15.58,.14,.14)
	block(24,-29.89,12,.19)
	kit.put("Depot",Vector3.ZERO)
	for side in [-1,1]:
		var edge=24+side*5.96
		block(edge,-25,.14,10)
		window(24+side*3.59,1.42,-20,4.76,2.84,.045)
		block(24+side*3.59,-20,4.76,.08)
		for col in [2.05,5.25]:
			var a=24+side*col
			for level in 4:
				var sy=.112+level*.449
				var costs=preload("res://spielsystem/sortiment.gd").COSTS
				signpost("%s · %d €"%[["8 Bohnen","6 Milch","10 Teig","8 Käse"][level],costs[level+3]],a,sy,-22.124,.046,0,"233238")
				for n in 3: batches[level].append(Transform3D(Basis.IDENTITY,Vector3(a+(n-1)*.243,sy+.029,-22.31)))
			block(a,-22.32,.82,.36)
			var rack=preload("res://stadt/markt/Depotregal.scn").instantiate()
			add_child(rack)
			rack.position=Vector3(a,0,-25.26)
			block(a,-25.26,.78,5.58)
			for j in 4:
				var y=.112+j*.449
				for k in 21:
					var z=-27.82+k*.255
					for face in [-1,1]:
						var rot=Basis(Vector3.UP,face*PI/2+.033*sin(k*2.7+j))
						batches[j].append(Transform3D(rot,Vector3(a+face*.34,y+.028,z)))
				# Each tag hangs behind the middle of a glass door, not behind its frame.
				for z in [-26.64,-24.8,-22.96]:
					for face in [-1,1]:
						signpost("%s · %d €"%[["8 Kaffee","6 Milch","10 Teig","8 Käse"][j],preload("res://spielsystem/sortiment.gd").COSTS[j+3]],a+.465*face,y,z,.039,face*PI/2,"1e3936")
		lamp(24+side*2.7,3.35,-24.76,2.5,7)
		for j in 3:
			var a=24+side*(2.33+j*1.21)
			block(a,-29.25,1.16,.81)
			fruit_crate(a,j)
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
	block(24,-28.41,3.18,.83)
	market_register(Vector3(25.1,1.071,-28.41),PI,"EINKAUF")
	var studio=preload("res://ausbau/wohnstudio.gd")
	for i in 4:
		var id=[7,8,11,9][i]
		var u=[19.35,20.72,27.28,28.65][i]
		var model=studio.make(id)
		add_child(model)
		model.position=Vector3(u,.088,-20.71)
		model.rotation.y=PI
		block(u,-20.71,1.33,1.08)
		signpost("%s · %d €"%studio.ITEMS[id-7],u,1.98,-20.495,.07,PI)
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
