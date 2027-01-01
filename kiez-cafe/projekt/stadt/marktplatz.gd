extends Node3D
# Stalls and seats in the free corners of the market square. People circle the
# fountain at radius 5 to 6, everything here stays outside that ring.
const STALLS=[["Blumenstand",Vector3(18.35,0,24.5),"BLUMEN",3,"c98a7a"],["Honigstand",Vector3(29.65,0,24.5),"HONIG & KÄSE",8,"8a5a1e"]]
const SEATS=[Vector3(18.3,0,35.5),Vector3(29.7,0,35.5)]
# Rear walls of both department stores, facing the covered market.
const REAR=34.16
const CENTRES=[11.6,36.4]
var keepers=[]

static func build(city):
	var square=load("res://stadt/marktplatz.gd").new()
	square.name="Marktplatz"
	city.add_child(square)
	square.setup(city)

func add(kind,at):
	var model=load("res://stadt/rand/%s.scn"%kind).instantiate()
	add_child(model)
	model.transform=at
	return model

func setup(city):
	for item in STALLS:
		var at=item[1]
		var turn=.62 if at.x<24. else -.62
		add(item[0],Transform3D(Basis(Vector3.UP,turn),at))
		var basis=Basis(Vector3.UP,turn)
		var text=city.signpost(item[2],0,0,0,.17,turn)
		text.position=at+basis*Vector3(0,2.33,.825)
		city.block(at.x,at.z,2.,1.7)
		city.lamp_spots.append(at+basis*Vector3(0,.05,1.1))
		var keeper=preload("res://npc/person.gd").new()
		add_child(keeper)
		keeper.build(item[3])
		preload("res://npc/schuerze.gd").fit(keeper,false,item[4])
		keeper.position=at+basis*Vector3(0,.15,-.12)
		keeper.rotation.y=turn
		keepers.append(keeper)
	for at in SEATS:
		add("Marktsitz",Transform3D(Basis(Vector3.UP,.2 if at.x<24. else -.25),at))
		city.block(at.x,at.z,1.5,.5)
	# Below the wall lanterns of hofwand.gd and around the fountain.
	for x in [17.4,30.6]:
		for z in [27.,30.2]: city.lamp_spots.append(Vector3(x,.05,z))
	for z in [27.6,34.6]: city.lamp_spots.append(Vector3(24,.05,z))
	for x in CENTRES:
		city.lamp_spots.append(Vector3(x+1.6,.05,REAR+.9))
		for dx in [-3.,3.]:
			for y in [.95,4.35]:
				var window=preload("res://stadt/markt/Hoffenster.scn").instantiate()
				add_child(window)
				window.position=Vector3(x+dx,y,REAR)
				window.find_children("*","MeshInstance3D",true,false)[0].add_to_group("hoffenster")
		add("Hauseingang",Transform3D(Basis.IDENTITY,Vector3(x,0,REAR)))
		var lamp=preload("res://stadt/markt/Wandlaterne.scn").instantiate()
		add_child(lamp)
		lamp.position=Vector3(x+1.6,2.7,REAR-.012)

func _process(dt):
	var game=get_parent().get_parent()
	var eye=game.get("cam") if game else null
	if eye==null or !eye.is_inside_tree(): return
	for keeper in keepers:
		if keeper.global_position.distance_squared_to(eye.global_position)<700.: keeper.walk(dt,0.)
