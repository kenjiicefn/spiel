extends Node3D
# What an announced event looks like outside: stalls for the street festival,
# huts for the market, a film crew, the coach on the corner, roadworks in front
# of the door. Built when the hour comes, gone when it is over, so an ordinary
# day costs nothing. Models in tests/stadt/ereignisse.py.
const E=preload("res://spielsystem/ereignisse.gd")
const Person=preload("res://npc/person.gd")
const Apron=preload("res://npc/schuerze.gd")
const FOLDER="res://stadt/ereignisse/%s.res"
# The corner next to the café.
const CORNER=Vector2(15.9,8.)
const NEAR=16.
# Minutes the scenery may wait for a moment when nobody looks.
const LATE=25.
# From and to, where the event itself is only a short moment.
const HOURS={E.CHECK:[640,700],E.GUEST:[840,960],E.CONTEST:[780,935],E.POACH:[930,1010],E.COACH:[645,795],E.FILM:[690,915],E.MARKET:[780,1215],E.FAIR:[540,1095]}
const OPEN=480
# Model, x, z, turn, width and depth one walks around.
const PARTS={
	"fest":[["Limobude",13.7,6.75,0.,2.2,1.1],["Wimpelkette",15.85,9.3,0.,0.,0.],["Stehtisch",14.9,8.4,0.,.5,.5]],
	"fest_eigen":[["Eigenbude",16.1,6.75,0.,2.2,1.1],["Waffelbude",18.45,6.75,0.,2.2,1.1]],
	"fest_sonst":[["Waffelbude",16.1,6.75,0.,2.2,1.1],["Stehtisch",18.2,7.6,0.,.5,.5]],
	"markt":[["Punschhuette",13.7,6.8,0.,2.2,1.1],["Tannenbaum",12.35,6.55,0.,.5,.5],["Stehtisch",14.9,8.5,0.,.5,.5]],
	"markt_eigen":[["Gebaeckhuette",16.1,6.8,0.,2.2,1.1],["Mandelhuette",18.45,6.8,0.,2.2,1.1]],
	"markt_sonst":[["Mandelhuette",16.1,6.8,0.,2.2,1.1],["Tannenbaum",17.75,6.6,0.,.5,.5]],
	"markt_tuer":[["Tannenbaum",-1.75,6.5,0.,.5,.5],["Tannenbaum",1.75,6.5,0.,.5,.5]],
	"film":[["Filmkamera",15.7,8.1,-PI/2.,.9,2.6],["Filmlicht",14.3,6.55,-.5,.5,.5],["Filmlicht",14.6,9.4,-2.5,.5,.5],["Regiewagen",17.5,6.6,0.,.8,.5],["Regiestuhl",16.9,8.3,2.9,.5,.5]],
	"film_essen":[["Catering",18.6,9.1,PI,1.7,.8]],
	"film_autogramm":[["Autogramme",-4.1,9.35,PI,1.4,.8]],
	"bus":[["Reisebus",26.55,-7.,PI,2.6,10.2],["Koffer",17.6,6.6,.2,1.3,.5]],
	"bus_schild":[["Wegweiser",18.4,8.9,PI,.7,.6]],
	"bus_gruppe":[["Gruppenschild",14.05,8.15,PI,0.,0.]],
	"bau":[["Baugrube",.1,9.4,PI,4.1,1.2],["Ruettler",.3,9.35,PI/2.,0.,0.]],
	"bau_steg":[["Holzsteg",.1,8.15,0.,0.,0.]],
	"umleitung":[["Umleitung",16.2,9.2,0.,2.3,.5]],
	"kurier":[["Lastenrad",-4.7,9.35,0.,2.2,.5]],
	"hitze_wasser":[["Wassertisch",-3.1,6.55,0.,1.1,.5],["Ventilator",-2.1,6.45,.35,.4,.4],["Ventilator",1.75,6.45,-.35,.4,.4]],
	"hitze_eis":[["Eistruhe",-3.4,6.65,0.,1.6,.7]],
	"strom_notfall":[["Notstrom",-3.9,6.6,0.,.9,.7]],
	"strom_kerzen":[["Windlichter",-1.7,6.45,0.,.5,.5],["Windlichter",1.7,6.45,.6,.5,.5]],
	"hochzeit":[["Hochzeitswagen",-3.5,6.75,0.,1.7,.9]],
	"jury":[["Jurytisch",16.1,7.3,0.,2.2,.7]],
	"bloggerin":[["Ringlicht",-4.5,9.2,PI,.4,.4]],
	"abwerbung":[["Nordtafel",-1.5,9.3,PI,.7,.6]]}
# Face, outfit, x, z, turn, colour of the coat, apron.
const PEOPLE={
	"fest":[[14,-1,13.7,6.55,0.,"","e0a92e"],[25,-1,15.3,8.1,-2.1,"",""],[30,-1,14.45,8.65,1.7,"",""],[38,-1,13.4,7.75,PI,"",""]],
	"fest_eigen":[[9,9,16.1,6.55,0.,"1f6a50",""],[17,-1,18.45,6.55,0.,"","c8453a"],[41,-1,16.4,7.8,PI,"",""]],
	"fest_sonst":[[17,-1,16.1,6.55,0.,"","c8453a"],[41,-1,16.4,7.8,PI,"",""]],
	"markt":[[20,-1,13.7,6.6,0.,"","7a2733"],[25,-1,15.3,8.2,-2.1,"",""],[30,-1,14.45,8.75,1.7,"",""]],
	"markt_eigen":[[9,9,16.1,6.6,0.,"1f6a50",""],[16,-1,18.45,6.6,0.,"","2f5a3c"],[41,-1,16.4,7.9,PI,"",""]],
	"markt_sonst":[[16,-1,16.1,6.6,0.,"","2f5a3c"],[41,-1,16.4,7.9,PI,"",""]],
	"markt_tuer":[],
	"film":[[26,-1,13.0,7.5,.35,"",""],[21,-1,13.15,8.6,2.8,"",""],[34,-1,16.35,7.5,-1.5,"",""],[43,-1,17.5,7.5,PI,"",""]],
	"film_essen":[[9,9,18.6,9.75,PI,"1f6a50",""]],
	"film_autogramm":[[28,-1,-4.1,9.85,PI,"",""]],
	"bus":[[24,-1,15.2,7.4,-1.9,"",""],[31,-1,15.6,8.3,-1.5,"",""],[40,-1,16.5,7.5,-1.3,"",""],[35,-1,16.6,8.7,-1.9,"",""]],
	"bus_schild":[],
	"bus_gruppe":[[19,-1,14.25,8.,1.5,"2f5f8a",""]],
	"bau":[[13,-1,-.78,9.35,PI/2.,"e8622c",""],[22,-1,.98,9.5,1.2,"e8622c",""]],
	"bau_steg":[],
	"umleitung":[],
	"kurier":[[23,-1,-5.1,8.95,.4,"2f7d6b",""]],
	"hitze_wasser":[],
	"hitze_eis":[],
	"strom_notfall":[],
	"strom_kerzen":[],
	"hochzeit":[],
	"jury":[[27,-1,15.4,6.85,0.,"2b3033",""],[32,-1,16.1,6.85,0.,"7a2733",""],[37,-1,16.8,6.85,0.,"2f4a63",""]],
	"bloggerin":[[29,-1,-4.5,6.75,0.,"d9577a",""]],
	"kontrolle":[[33,-1,1.6,6.85,-2.,"37404a",""]],
	"abwerbung":[[36,-1,-.75,9.35,PI,"2f4a63",""]]}
var built=""
var walls=[]
var figures=[]
var waiting=0.
var seal

# Names of the scenes an event needs at this minute.
static func scenes(s):
	if !E.today(s): return []
	var id=int(s.event.id)
	var k=E.answer(s)
	var entry=E.LIST[id]
	var span=HOURS.get(id,[OPEN,entry[2]])
	if id==E.WORKS and k==1: span=[OPEN,780]
	if s.minute<span[0] or s.minute>=span[1]: return []
	match id:
		E.POWER: return [["strom_notfall"],["strom_kerzen"],[]][k] if s.minute>=720 else []
		E.CHECK: return ["kontrolle"]
		E.GUEST: return ["bloggerin"] if k<2 else []
		E.FAIR: return ["fest","fest_eigen" if k==0 else "fest_sonst"]
		E.DELAY: return ["umleitung"]+(["kurier"] if k==0 else [])
		E.WEDDING: return ["hochzeit"] if k<2 else []
		E.HEAT: return [["hitze_wasser"],["hitze_eis"],[]][k]
		E.MARKET: return ["markt","markt_eigen" if k==0 else "markt_sonst"]+(["markt_tuer"] if k==1 else [])
		E.FILM: return ["film"]+[["film_essen"],["film_autogramm"],[]][k]
		E.CONTEST: return ["jury"] if k<2 else []
		E.POACH: return ["abwerbung"]
		E.COACH: return ["bus"]+[["bus_gruppe"],["bus_schild"],[]][k]
		E.WORKS: return ["bau"]+(["bau_steg"] if k==0 else [])
	return []

# The office was happy: its seal stays on the window for three days.
static func proud(s):
	for e in s.get("event_log",[]):
		if int(e[1])==E.CHECK: return s.day-e[0]<3 and str(e[2]).begins_with("Bestanden")
	return false

func blocks(p):
	for w in walls:
		if w.has_point(p): return true
	return false

static func footprint(e):
	var size=Vector2(e[4],e[5])
	if absf(sin(e[3]))>.7: size=Vector2(size.y,size.x)
	return Rect2(Vector2(e[1],e[2])-size*.5,size).grow(.24)

func put(kind,x,z,turn):
	var model=MeshInstance3D.new()
	model.name=kind
	model.mesh=load(FOLDER%kind)
	model.material_override=preload("res://kern/farbe.gd").of(model.mesh)
	model.position=Vector3(x,0,z)
	model.rotation.y=turn
	model.visibility_range_end=70.
	add_child(model)
	return model

func person(e):
	var a=Person.new()
	a.private=e[5]==""
	add_child(a)
	a.build(e[0],e[1])
	a.position=Vector3(e[2],0,e[3])
	a.rotation.y=e[4]
	if e[5]: a.fabric.set_shader_parameter("coat",Color(e[5]))
	if e[6]: Apron.fit(a,false,e[6])
	elif e[1]>=0: Apron.fit(a,false,e[5])
	figures.append(a)

func clear():
	for node in get_children():
		if node!=seal: node.queue_free()
	walls.clear()
	figures.clear()

func rebuild(list):
	clear()
	for key in list:
		for e in PARTS.get(key,[]):
			put(e[0],e[1],e[2],e[3])
			if e[4]>0.: walls.append(footprint(e))
		for e in PEOPLE[key]: person(e)

# Somebody who stands close and looks over would see it pop up.
static func places(list):
	var all=[]
	for key in list:
		for e in PARTS.get(key,[]): all.append(Vector2(e[1],e[2]))
		for e in PEOPLE[key]: all.append(Vector2(e[2],e[3]))
	return all

func watched(g,list):
	if absf(g.pos.x)>200.: return false
	var eye=Vector2(-sin(g.yaw),-cos(g.yaw))
	for spot in places(list):
		var d=spot-g.pos
		if d.length()<4. or (d.length()<NEAR*2. and eye.dot(d.normalized())>.45): return true
	return false

func step(g,dt):
	var s=g.state
	if !s.has("event"): return
	var list=scenes(s)
	var key=",".join(list)
	if key!=built:
		waiting+=dt
		var late=waiting>LATE
		var inside=false
		for name in list:
			for e in PARTS.get(name,[]): inside=inside or (e[4]>0. and footprint(e).grow(.1).has_point(g.pos))
		if !inside and (late or !watched(g,list+Array(built.split(",",false)))):
			built=key
			waiting=0.
			rebuild(list)
	else: waiting=0.
	var shown=proud(s)
	if shown and seal==null: seal=put("Siegel",1.55,6.07,0.)
	if seal:
		seal.visible=shown
		seal.position.y=1.5
	if figures.is_empty() or Vector2(g.pos.x,g.pos.y).distance_to(CORNER)>60.: return
	for a in figures:
		a.walk(dt,0.)
		a.express(a.calm,0.,dt)
