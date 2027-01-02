extends Node3D
const Lounge=preload("res://spielsystem/lounge.gd")
const Ausbau=preload("res://ausbau/ausbau.gd")
const Service=preload("res://spielsystem/service.gd")
const City = preload("res://laden/city.gd")
const Human = preload("res://npc/person.gd")
const FONT = preload("res://fonts/nunito.ttf")
const RangeShop=preload("res://spielsystem/sortiment.gd")
const Karte=preload("res://produkte/karte.gd")
const FOOD=Karte.FOOD
const PRICE=Karte.PRICE
const FRONT = [Vector2(-2.7, -4), Vector2(0.15, -4), Vector2(2.72, -4), Vector2( - 0.63, -1.34), Vector2(2.74, -1.34), Vector2(1.8, 21.4), Vector2(-10.2, 21.4), Vector2(-22.2, 21.4), Vector2(24, -27.99), Vector2(14, 43.36), Vector2(24, 43.36), Vector2(34, 43.36), Vector2(-1.72, 6.68), Vector2(3.26, -8.85)]
const NAMES = ["Espressomaschine", "Milchkaffee", "Backofen", "Kasse", "Verwaltung", "Kino Nova", "Blumen", "Buchhaus", "Supermarkt", "Obsthof", "Rösterei", "Backstube", "Paket aufnehmen", "Wareneingang"]
var build=preload("res://ausbau/bauen.gd").new()
var city = City.new()
var cam = Camera3D.new()
var ui = CanvasLayer.new()
var panel = Control.new()
var hud = Label.new()
var hint = Label.new()
var note = Label.new()
var ip: LineEdit
var sound = preload("res://kern/sound.gd").new()
var state = {"runs": 0, "terrace": false, "money": 60, "stock": [0, 0, 0, 0], "raw": 16, "sold": 0, "level": 0, "oven": false, "fast": false, "bulk": false, "tips": false, "jobs": [0.0, 0.0, 0.0, 0.0], "served": 0, "time": 0.0, "last": -30.0, "open": true}
var playing = false
var host = true
var online = false
var page = ""
var pos = Vector2(0, -2.61)
var yaw = 0.0
var pitch = - 0.16
var tick = 0.0
var timer = 0.0
var msg = ""
var people = []
var passers=[]
var remote = {}
var poses = {}
var target = -1
var dispatch=preload("res://kern/kuechenpass.gd").new()
var pass_desk=preload("res://kern/ausgabe.gd").new()
var POINTS=FRONT.duplicate()
var grill_point=Vector2(3.88,-4.06)
var jump_height=0.
var support_height=0.

func on_work_side(p,hot=false):
	# A short distance across the shared storeroom wall is not access.
	if hot and POINTS[2].y< -5.49: return p.x<0 and p.x> -9 and p.y< -5.49
	return p.y>=-4.7 and p.y< -1.53

func refresh_stations():
	var delta=state.get("fixtures",{}).get(11,[Vector2(-.4,-1)])[0]-Vector2(-.4,-1)
	POINTS[3]=FRONT[3]+delta
	POINTS[4]=express_point()+Vector2(1.09,0)
	if state.get("interior",0)&1 and Lounge.second_till(state): POINTS[3]=express_point()
	POINTS[2]=city.station_point(FRONT[2])
	grill_point=city.station_point(team.tools3d.GRILL)

# The branches from inside, each in its own stretch of the map beyond x=500.
var branches=preload("res://stadt/filialraum.gd").new()
# Where the player lives, beyond x=1250.
var home=preload("res://stadt/wohnung.gd").new()
var vault_remaining=0.
func stride(d):
	if home.fenced(pos+d): return pos
	if pos.x>1250: return home.walk(pos,d)
	if pos.x>500: return branches.walk(pos,d)
	if shops and (pos.x>300 or pos.y>21.3 or (pos.x>16 and pos.x<18.3 and pos.y< -19.)):
		return shops.walk(pos,d)
	if vault_remaining>0.: return pos
	# Commit to the short crossing only after clearing the inner handrail.
	var stairs=Ausbau.Stairs
	if city.wing.stairs.visible and pos.x>113.7 and pos.x<114.1 and d.x<0. and pos.x+d.x<=113.72 and pos.y>stairs.START+.12 and pos.y<stairs.END and jump_height>=.92:
		vault_remaining=pos.x-113.22
		return pos
	var next=Ausbau.Stairs.move_step(city,pos,d)
	if next!=pos or jump_height<=0 or pos.x< -180: return next
	# Only low furnishings can be cleared. Doors, stairs and walls stay solid.
	if city.support(pos+d)<=jump_height: return pos+d
	return pos

var jump_speed=0.

func pickup_menu(id):
	resume()
	transfer_food(id)

func transfer_food(id):
	if host: message(pass_desk.transfer(self,1,pos,id))
	else: request_food.rpc_id(1,id)

@rpc("any_peer","reliable")
func request_food(id:int):
	var peer=multiplayer.get_remote_sender_id()
	if host and playing and online and poses.has(peer):
		message.rpc_id(peer,pass_desk.transfer(self,peer,poses[peer][0],id))

func move_frame(d,dt):
	# A teammate can remove our support between two movement packets.
	update_support()
	var steps=maxi(1,ceili(d.length()/.075))
	if jump_height>0. or jump_speed!=0. or vault_remaining>0.:
		steps=maxi(steps,ceili(dt*60.))
	for step in steps:
		jump_step(dt/steps)
		if d.x!=0.: pos=stride(Vector2(d.x/steps,0))
		if d.y!=0.: pos=stride(Vector2(0,d.y/steps))
		update_support()

func update_support():
	if jump_height<=0. and support_height<=0.: return
	var floor_y=city.support(pos)
	support_height=floor_y if is_finite(floor_y) else 0.

func jump_step(dt):
	if pos.x< -180:
		support_height=0.
		vault_remaining=0.
		jump_speed=0.
		jump_height=0.
		return
	if vault_remaining>0.:
		var step=minf(vault_remaining,dt*4.)
		pos.x-=step
		vault_remaining-=step
		if vault_remaining<=0.:
			var upper=Ausbau.Stairs.height(pos)
			pos.x-=100.
			jump_height+=upper-Ausbau.Stairs.height(pos)
	if jump_height<=support_height and jump_speed<=0:
		jump_height=support_height
		jump_speed=0.
		return
	jump_height+=jump_speed*dt-10.*dt*dt
	jump_speed-=20.*dt
	if jump_height<=support_height:
		jump_height=support_height
		jump_speed=0.
var guest_bonus_until = 0.0
var terminal_orders = {}
var shot = false
var lesson=preload("res://interface/einfuehrung.gd").new()
var ai_time = 0.0
var lastsave = 0.0
const Biz = preload("res://spielsystem/betrieb.gd")
var biz = Biz.new(self)
var guests = preload("res://npc/guests.gd").new()
var team = preload("res://npc/team.gd").new()
var screens = preload("res://interface/screens.gd").new()
var guide = preload("res://interface/guide.gd").new()
var sensitivity = 0.0024
var controls=preload("res://kern/steuerung.gd").new()
var options = ConfigFile.new()
var destination = -1
var last_arrival = -1.0
var carrying = false
const Progress = preload("res://ausbau/progress.gd")
var last_rank = 1
const Profiles = preload("res://kern/profiles.gd")
var slot = 0
var save_error = false
var launch_online = false
var previous = ""
func _ready():
	state.merge(biz.defaults())
	RangeShop.migrate(state)
	Service.init(state)
	original = state.duplicate(true)
	add_child(city)
	city.add_child(team)
	guests.setup(city)
	add_child(cam)
	team.tools3d.make_dock(city,cam)
	add_child(ui)
	ui.add_child(grill_view)
	grill_view.position=Vector2(1030,162)
	grill_view.mouse_filter=Control.MOUSE_FILTER_IGNORE
	grill_view.hide()
	add_child(sound)
	sound.attach_cars(city.cars)
	options.load("user://settings.cfg")
	Sprache.setup()
	apply_options()
	cam.near = 0.04
	for i in 12:
		var n = Human.new()
		city.add_child(n)
		n.build(i)
		people.append(n)
	for i in (10 if guests.has_method("passer") else 0):
		var n=Human.new()
		city.add_child(n)
		n.build(i+27)
		passers.append(n)
	shops=city.get("retail")
	branches.g=self
	home.g=self
	fill_market()
	city.add_child(animals)
	animals.setup(self)
	for l in [hud, hint, note, tracker, performance_label]:
		ui.add_child(l)
		l.add_theme_font_override("font", FONT)
		l.add_theme_font_size_override("font_size", 21)
		l.add_theme_stylebox_override("normal", style("122721ed"))
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		l.hide()
	performance_label.position=Vector2(535,22)
	performance_label.size=Vector2(370,36)
	performance_label.add_theme_font_size_override("font_size",16)
	performance_label.mouse_filter=Control.MOUSE_FILTER_IGNORE
	tracker.position = Vector2(26, 25)
	tracker.size = Vector2(363, 79)
	hud.position = Vector2(962, 25)
	hud.size = Vector2(450, 52)
	hint.position = Vector2(510, 648)
	hint.size = Vector2(420, 48)
	note.position = Vector2(465, 95)
	note.size = Vector2(510, 48)
	ui.add_child(guide)
	guide.setup(self)
	ui.add_child(screens)
	screens.setup(self)
	ui.add_child(panel)
	ui.move_child(note, -1)
	Bildformat.fit(self)
	get_viewport().size_changed.connect(fit_window)
	multiplayer.connected_to_server.connect( func(): hello.rpc_id(1))
	multiplayer.peer_disconnected.connect(disconnected)
	multiplayer.connection_failed.connect( func(): leave();message("Verbindung fehlgeschlagen"))
	multiplayer.server_disconnected.connect( func(): leave();message("Café geschlossen"))
	menu("home")
	shot = "--blick" in OS.get_cmdline_user_args()
	if shot: preview()
func style(c):
	return screens.style(c)
func menu(name):
	controls.editing=false
	controls.capture=-1
	controls.notice=""
	if name=="home":
		room_password=""
		room_code=""
		room_key=""
		retries=0
		retry_at=0
	if lesson.active and name in ["desktop","buy"] and !state.sold:
		message("Serviere zuerst den Espresso.")
		return
	if lesson.active and name not in ["","pause","intro","graduation","options","figur","desktop","buy","coffee","pay"]:
		message("Weitere Bereiche öffnen sich nach der Probeschicht.")
		return
	if playing and home.story()<3 and (screens.work.group(name)>=0 or name in ["phone","finden"]):
		message("Erst den Laden kaufen, dann das Büro.")
		return
	if build.active and name!="": build.finish(self)
	previous = page
	page = name
	panel.visible = page != ""
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if panel.visible else Input.MOUSE_MODE_CAPTURED
	screens.open(name)
const Graphics=preload("res://kern/grafik.gd")
const Bildformat=preload("res://kern/bildformat.gd")
func fit_window(): Bildformat.fit(self)
func apply_options():
	controls.read(options)
	Graphics.apply(self)
	sensitivity = options.get_value("game", "mouse", 0.0024)
	sound.settings(options.get_value("game", "music", 0.16), options.get_value("game", "effects", 0.65))
	sound.traffic_volume=options.get_value("game","traffic",.24)
	Bildformat.fit(self)
const Sprache=preload("res://kern/sprache.gd")
func set_language():
	var next="en" if Sprache.current()=="de" else "de"
	Sprache.use(next)
	preference(next,"language")
	screens.refresh()
	guide.queue_redraw()
func preference(value, key):
	options.set_value("game", key, value)
	options.save("user://settings.cfg")
	apply_options()
func resume(): menu("")
func reset_position():
	vault_remaining=0.
	support_height=0.
	jump_speed=0.
	jump_height=0.
	current_seat=""
	seat_camera=null
	if host: state.get("sitting",{}).erase(1)
	pos = Vector2(-1.35, -2.49)
	yaw = 0.56 if !state.sold else 0.0
	pitch = - 0.16
	resume()
func fullscreen():
	DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_FULLSCREEN if DisplayServer.window_get_mode() == 0 else DisplayServer.WINDOW_MODE_WINDOWED)
func save():
	if playing and host and !shot and !lesson.active:
		save_error = !Profiles.store(slot, state)
		if save_error: message("Speichern fehlgeschlagen. Bitte Speicherplatz prüfen.")
func choose_slot(net):
	launch_online = net
	menu("slots")
func open_slot(index):
	if index<0 or index>=Profiles.SLOT_COUNT: return
	slot = index
	var fresh=!launch_online and Profiles.load_slot(slot).is_empty()
	start(launch_online)
	if fresh: home.prologue()
	# Somebody left during the trial shift.
	elif !lesson.seen and !online and home.story()>2 and state.day==1 and !state.sold and state.money==60 and state.extra.is_empty(): lesson.begin(self,true)
func _notification(what):
	if what == NOTIFICATION_WM_CLOSE_REQUEST: save()
	if what == NOTIFICATION_EXIT_TREE: Sprache.release()
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT and playing and page == "" and !shot: menu("pause")
func quit():
	save()
	sound.stop_audio()
	await get_tree().create_timer(0.15).timeout
	get_tree().quit()
func leave():
	if shops: shops.reset()
	if relay: drop_room()
	guest_bonus_until = 0.0
	terminal_orders.clear()
	save()
	lesson.active=false
	playing = false
	staged=false
	shot=false
	online = false
	if multiplayer.multiplayer_peer is ENetMultiplayerPeer:
		multiplayer.multiplayer_peer.close()
		multiplayer.multiplayer_peer = OfflineMultiplayerPeer.new()
	poses.clear()
	share.reset()
	host = true
	menu("home")
const Seating=preload("res://kern/sitzplaetze.gd")
var seat_focus=""
var current_seat=""
var seat_camera=null

func energy_level():
	return state.get("stamina",{}).get(multiplayer.get_unique_id(),100.)

func energy_gain(item):
	return 35 if item in [0,1,16,17] else 45

func choose_record(id):
	if !host or id<0 or id>=sound.RECORDS.size(): return
	state.record_id=id
	sound.change_record(id)
	screens.refresh()
	save()

func eat_portion(item):
	if host: take_portion(1,item)
	else: request_portion.rpc_id(1,item)
	resume()

@rpc("any_peer","reliable")
func request_portion(item:int):
	var peer=multiplayer.get_remote_sender_id()
	if host and online and playing and poses.has(peer): take_portion(peer,item)

func take_portion(peer,item):
	if lesson.active or item not in RangeShop.available(state) or pass_desk.available(state,item)<=0: return
	var energy=state.stamina.get(peer,100.)
	if energy>=100.: return
	state.stock[item]-=1
	if item<2: Service.consume(state,item,1)
	else: state.selects[item]=maxi(0,state.selects[item]-1)
	state.stamina[peer]=minf(100.,energy+energy_gain(item))
	if peer==1: message(FOOD[item]+"   ·   Energie %d %%"%ceili(state.stamina[peer]))
	save()

func toggle_seat(key):
	if host: assign_seat(1,key,pos)
	else: request_seat.rpc_id(1,key)

@rpc("any_peer","reliable")
func request_seat(key:String):
	var peer=multiplayer.get_remote_sender_id()
	if host and online and playing and poses.has(peer): assign_seat(peer,key,poses[peer][0])

func assign_seat(peer,key,origin):
	if key=="":
		state.sitting.erase(peer)
		return
	var seats=Seating.seats(self)
	if !seats.has(key) or key in state.sitting.values(): return
	if key.begins_with("probe"):
		if !build.active and !state.sitting.has(peer) and Seating.can_try(self,origin,seats[key]): state.sitting[peer]=key
	elif !build.active and Seating.reachable(self,origin,seats[key][0]): state.sitting[peer]=key

func update_rest(dt):
	if !playing or lesson.active: return
	var seats=Seating.seats(self) if !state.get("sitting",{}).is_empty() else {}
	if host:
		for peer in state.sitting.keys():
			if !seats.has(state.sitting[peer]): state.sitting.erase(peer)
		if page not in ["pause","options","abschluss"] or online:
			var peers=poses.keys()
			if !peers.has(1): peers.append(1)
			for peer in peers:
				var energy=state.stamina.get(peer,100.)
				var bonus=state.snack_until if peer==1 else terminal_orders.get(peer,0.)
				if bonus>state.time: energy=100.
				elif state.sitting.has(peer): energy=minf(100.,energy+dt*1.5)
				elif state.open: energy=maxf(0.,energy-dt*.24*biz.Home.drain(state))
				state.stamina[peer]=energy
	var key=state.get("sitting",{}).get(multiplayer.get_unique_id(),"")
	seat_camera=seats.get(key)
	var wc=Hygiene.occupied_by(state,multiplayer.get_unique_id())
	if wc>=0:
		key="wc%d"%wc
		seat_camera=Hygiene.seat(wc)
	if current_seat!=key and seat_camera!=null:
		yaw=seat_camera[1]
		pitch=-.12
	current_seat=key

const Hygiene=preload("res://kern/hygiene.gd")
var sanitary_target=-1

func disconnected(id):
	Hygiene.leave(state,id)
	for batch in state.get("outbox",[]):
		if batch[2]==id: batch[2]=0
	state.get("roles",{}).erase(id)
	state.get("hands",{}).erase(id)
	state.get("stamina",{}).erase(id)
	state.get("sitting",{}).erase(id)
	terminal_orders.erase(id)
	poses.erase(id)
	if host and state.trash_owner==id: state.trash_owner=0
	if host and state.carrier == id: state.carrier = 0
const Titel=preload("res://kern/titel.gd")
var staged=false
# A fresh state with everything the save knows laid over it.
func restore(old):
	state = original.duplicate(true)
	state.erase("wc_open")
	if old.is_empty(): return
	state.merge(old, true)
	RangeShop.migrate(state)
	if !old.has("skills"): Progress.migrate(state)
	elif !old.has("curve"): Progress.keep_level(state)
	state.curve=1
	if !old.has("pantry"):
		var qty = maxi(0, old.get("raw", 16))
		state.pantry = [qty, ceili(qty * 0.6), qty, ceili(qty * 0.4)]

# Straight back into the café that was played last.
func resume_last():
	var last=Titel.latest(Profiles)
	launch_online=false
	open_slot(maxi(0,last))

func start(net):
	host = true
	if net and room_password and !relay:
		connect_room()
		return
	if net and !relay:
		var peer = ENetMultiplayerPeer.new()
		if peer.create_server(27844, 5) != OK: message("Port 27844 belegt");return
		# The host distributes all poses and RPCs. Peer notifications can race
		# simultaneous ENet disconnects and send to already closed channels.
		multiplayer.server_relay=false
		multiplayer.multiplayer_peer = peer
	online = net
	var source=[]
	restore(Profiles.load_slot(slot,source) if !shot and !lesson.active else {})
	if !source.is_empty() and source[0]!="": message("Spielstand aus Sicherung wiederhergestellt")
	destination = -1
	state.carrier = 0
	state.trash_owner=0
	state.sitting={}
	state.roles={}
	state.hands={}
	for batch in state.get("outbox",[]): batch[2]=0
	state.counter_goods=[]
	state.counter_ticket=state.sold
	state.stamina={1:state.get("stamina",{}).get(1,100.)}
	Service.init(state)
	Hygiene.reset(state)
	last_arrival = -1.0
	last_rank = Progress.rank(state)
	playing = true
	reset_position()
	if home.story()<3: home.wake_up()
func join_game():
	var peer = ENetMultiplayerPeer.new()
	if ip.text.is_empty() or peer.create_client(ip.text, 27844) != OK: message("IP prüfen");return
	host = false
	online = true
	multiplayer.multiplayer_peer = peer
	menu("wait")
@rpc("any_peer", "reliable")
func hello():
	if host: welcome.rpc_id(multiplayer.get_remote_sender_id(), state)
@rpc("authority", "reliable")
func welcome(data):
	awaiting_welcome=0
	retries=0
	state = data
	destination = -1
	last_rank = Progress.rank(state)
	playing = true
	reset_position()
@rpc("any_peer", "unreliable_ordered")
func move_player(p: Vector2, a: float, height:float=0.):
	if host and p.is_finite() and is_finite(a) and is_finite(height):
		poses[multiplayer.get_remote_sender_id()] = [p, a,clampf(height,0.,5.6 if Ausbau.Stairs.inside(p) else 1.95)]
# Reliable ENet channel for compressed state, independent of movement.
var share=preload("res://kern/abgleich.gd").new()
@rpc("authority","call_remote","reliable",1)
func snapshot(packet:PackedByteArray,size:int):
	var data=share.unpack(packet,size)
	if data!=null: state=data

@rpc("authority","unreliable_ordered")
func sync(players):
	# LAN clients learn about other departures from the authoritative roster.
	for id in poses:
		if !players.has(id):
			screens.koopfigur.looks.erase(id)
	poses=players
@rpc("any_peer","reliable")
func request_office(action:int):
	var peer=multiplayer.get_remote_sender_id()
	if !host or !online or !playing or !poses.has(peer) or !allowed_role(peer,4): return
	if !city.wing.store.visible: return
	var where=poses[peer][0]
	if action==0:
		if where.distance_to(Vector2(6,-12.2))>=1.53 or where.x>5.64: return
	elif action in [1,2]:
		if !allowed_role(peer,1) or !Rect2(6.36,-13.6,4.34,2.45).has_point(where): return
	else: return
	office_action(action)

func office_action(action):
	if !host:
		if can_manage(4): request_office.rpc_id(1,action)
		else: message("Teamfreigabe fehlt")
		return
	if action==0:
		state.office_locked=!state.get("office_locked",true)
		message("Büro abgeschlossen" if state.office_locked else "Büro aufgeschlossen")
	else:
		var cash=state.get("vault",0)
		var amount=mini(50,maxi(0,state.money)) if action==1 else -mini(50,cash)
		if !amount:
			message("Kein Geld zum Umbuchen")
			return
		state.money-=amount
		state.vault=cash+amount
		var ledger=state.get("vault_log",[])
		ledger.push_front("Tag %d   %02d:%02d     Tresor %+d €"%[state.day,int(state.minute)/60,int(state.minute)%60,amount])
		state.vault_log=ledger.slice(0,5)
		screens.refresh()
	save()

func express_point():
	var plan=state.get("fixtures",{})
	return plan.get(19,[plan.get(11,[Vector2(-.4,-1)])[0]+Vector2(2.8,0)])[0]-Vector2(.75,.34)

func handover_b(peer,p,number):
	if p.distance_to(express_point())>2.2 or p.y>=express_point().y: return "Näher an Kasse B gehen"
	if !biz.has_method("express_sale"): return "Kasse B nicht bereit"
	return biz.express_sale(state,number,peer)

@rpc("any_peer","reliable")
func request_b(number:int):
	var id=multiplayer.get_remote_sender_id()
	if host and playing and online and poses.has(id):
		message.rpc_id(id,handover_b(id,poses[id][0],number))

func send(i):
	sound.play("click", .35)
	if host:
		message(order(i))
		screens.refresh()
	else: ask.rpc_id(1,i,screens.customer if i in [4,180] else -1)
@rpc("any_peer", "reliable")
func ask(i:int,receipt:int=-1):
	var id = multiplayer.get_remote_sender_id()
	if !host or !playing or !poses.has(id): return
	var required=role_for_order(i)
	if required and !allowed_role(id,required):
		message.rpc_id(id,"Diese Teamfreigabe fehlt")
		return
	if required and i not in [14,15,16,78,79,88,89,90,91,92,93,94]:
		message.rpc_id(id,order(i,1))
		return
	if branches.may_help(i,poses[id][0]):
		message.rpc_id(id,order(i,id))
		return
	if for_all(i):
		message.rpc_id(id,order(i,id))
		return
	if i in [1270,1271]:
		if on_work_side(poses[id][0]) and poses[id][0].distance_to(POINTS[i-1270])<2.6: message.rpc_id(id,order(i,id))
		return
	if i in [0,1,2,3,84,85,86,87,181,182,183,184,185,186] and (!poses.has(id) or !on_work_side(poses[id][0],i in [2,3,84,85,86,87])): return
	if i in [4,180]:
		if receipt!=state.sold+state.get("lost",0):
			message.rpc_id(id,"Dieser Bon ist bereits abgeschlossen.")
			return
		if !pass_desk.ready(self): return
	if host and poses.has(id) and i>=212 and i<224:
		message.rpc_id(id,order(i,id))
		return
	if host and poses.has(id) and i>=200 and i<212:
		if poses[id][0].distance_to(state.sites[int((i-200)/2)])<2.1: message.rpc_id(id,order(i,id))
		return
	if host and poses.has(id) and i>=190 and i<=193:
		if poses[id][0].distance_to(guests.TABLES[i-179])<2.6: message.rpc_id(id,order(i,id))
		return
	if host and poses.has(id) and i>=180 and i<=188:
		var where=[POINTS[3],POINTS[0],POINTS[0],POINTS[0],POINTS[1],POINTS[1],POINTS[1],Service.BOX,Service.BIN][i-180]
		var close=poses[id][0].distance_to(where)<2.6
		if i>=181 and i<=186:
			close=poses[id][0].distance_to(POINTS[0])<2.6 or poses[id][0].distance_to(POINTS[1])<2.6
		if close: message.rpc_id(id,order(i,id))
		return
	if !host or !poses.has(id) or i < 0 or (i > 47 and i not in [78,79,84,85,86,87,88,89,90,91,92,93,94]): return
	var k = [0, 1, 2, 2, 3, -1, -1, -1, -1, -1, -1, -1, job()[0], -1, 9, 10, 11, 12][i] if i < 18 else -1
	if i in [78,79]:
		if poses[id][0].distance_to(Vector2(-36 if i==78 else 42,20.7))<2.6: message.rpc_id(id,order(i,id))
		return
	if i>=84 and i<=94: k=2 if i<88 else 8
	if i==3 and poses[id][0].distance_to(grill_point)<2.6:
		message.rpc_id(id,order(3,id))
		return
	if i==46 and state.get("winter",{}).get("fit",0)&16 and poses[id][0].distance_to(Vector2(3,-21.45))<1.6:
		message.rpc_id(id,order(i,id))
		return
	if i == 46: k = 13
	if i >= 30 and i <= 40:
		if poses[id][0].distance_to(guests.TABLES[i - 30]) < 2.6: message.rpc_id(id, order(i, id))
		return
	if k < 0 or poses[id][0].distance_to(POINTS[k]) < 2.6:
		message.rpc_id(id, order(i, id))
@rpc("authority", "reliable")
func message(t):
	msg = t
	timer = 2.7
func basket():
	var n = state.sold
	var item = state.requested
	var combo = [item]
	# Word gets around: a known café serves more people who eat and drink.
	var rank=Progress.rank(state)
	if n >= 5 and (n % 3 == 2 or (rank>=20 and n%6==3) or (rank>=35 and n%6==0) or (rank>=50 and n%6==4)):
		combo.append(n % 2 if item >= 2 else (3 if state.oven and n % 2 else 2))
	return combo
func wanted():
	var items = basket()
	for item in items:
		if state.stock[item] == 0: return item
	return items[0]
# What E does at this place right now, including the reason when it does nothing.
func station_hint(id):
	if id==13 and carrying: return "E   ·   Paket einräumen"
	if id==3 and state.open and state.time>=state.arrive:
		return "E   ·   Kassieren" if pass_desk.ready(self) else "Kasse   ·   "+order_name()+" servieren"
	if id<2:
		if state.jobs[id]>0:
			var point=1.-state.jobs[id]/maxf(.01,state.lengths[id])
			if state.attempt[id]: return dish_name(id)+" läuft   ·   %.1f s"%state.jobs[id]
			return "Jetzt E   ·   Perfekte Extraktion" if point>=.5 and point<=.82 else dish_name(id)+" läuft   ·   E im grünen Bereich"
		if state.on_tray[id]: return "Fertige Tassen zuerst abstellen"
		var gap=biz.missing(state,id)
		return biz.ING[gap]+" nachbestellen   ·   Cafébüro" if gap>=0 else "E   ·   "+dish_name(id)+" zubereiten"
	if id==2: return "E   ·   Backofen öffnen"
	if id==4: return "E   ·   Cafébüro öffnen"
	return NAMES[id]

func dish_name(id): return biz.title(state,id) if biz.has_method("title") else FOOD[id]
func order_name():
	var items = basket()
	var text = dish_name(items[0])
	if items.size() > 1: text += " + " + dish_name(items[1])
	return text
func offer():
	var amount = 0
	for j in basket(): amount += biz.income(state, j)
	return amount
func needs():
	for item in basket():
		if !state.stock[item] and state.jobs[item] <= 0 and !dispatch.pending(state,item): return item
	return -1
func order(i, actor = 1):
	if i>=212 and i<220: return Hygiene.use(self,actor,i-212)
	if i>=220 and i<224:
		if state.get("wc_users",{}).has(i-221): return "Besetzt"
		return city.doors.toggle(self,i-220,actor)
	var r = biz.action(state, i, actor)
	if (i>=30 and i<=40 or i>=190 and i<=193) and "Trinkgeld" in str(r): sound.play("geschirr",.33)
	if i >= 4: save()
	return r
func _input(e):
	if controls.handle(self,e):
		get_viewport().set_input_as_handled()
		return
	if e is InputEventJoypadButton and e.pressed:
		if page!="" and e.button_index==JOY_BUTTON_B and playing:
			get_viewport().set_input_as_handled()
			if page=="options": menu("pause")
			elif page not in ["intro","graduation","wait"]: resume()
			return
		if playing and page=="":
			var keys=controls.relay(self,e.button_index)
			if !keys.is_empty():
				get_viewport().set_input_as_handled()
				for key in keys: Input.parse_input_event(key)
				return
	if playing and page=="" and e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_F3:
		show_performance=!show_performance
		performance_label.text="Leistung wird gemessen …"
		get_viewport().set_input_as_handled()
		return
	if e is InputEventKey and e.pressed and !e.echo and screens.has_method("help_back"):
		if page=="handbook" and e.keycode in [KEY_ESCAPE,KEY_F2]:
			get_viewport().set_input_as_handled()
			screens.help_back()
			return
		if e.keycode==KEY_F2 and page in ["","home","desktop","pause"] and !lesson.active and !build.active:
			get_viewport().set_input_as_handled()
			menu("handbook")
			return
	if page=="wait" and room_password:
		if e is InputEventKey and e.pressed and e.keycode==KEY_ESCAPE: leave()
		return
	if !playing:
		if e is InputEventKey and e.pressed and !e.echo and e.keycode == KEY_ESCAPE and page != "home": leave()
		return
	if page=="" and home.has_method("pressed") and home.pressed(e):
		get_viewport().set_input_as_handled()
		return
	if home.story()<3:
		if e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_F1:
			home.skip()
			return
		if e is InputEventKey and e.keycode in [KEY_V,KEY_B,KEY_G,KEY_L]: return
	if lesson.active:
		if e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_F1:
			lesson.finish(self)
			return
		if page in ["intro","graduation"]: return
		if e is InputEventKey and e.keycode in [KEY_V,KEY_B,KEY_TAB,KEY_L]: return
	if page=="" and playing:
		var wc=Hygiene.occupied_by(state,multiplayer.get_unique_id())
		if wc>=0:
			if e is InputEventKey and e.pressed and !e.echo:
				if e.keycode==KEY_E: send(212+wc)
				if e.keycode!=KEY_ESCAPE: return
			if e is InputEventMouseButton and e.pressed and e.button_index==1:
				send(212+wc)
				return
	if build.active and build.handle(self,e): return
	if page=="" and e is InputEventKey and e.pressed and !e.echo:
		if e.keycode==KEY_Q and state.hands.has(multiplayer.get_unique_id()):
			transfer_food(-1)
			return
		if e.keycode==controls.keys[5] and seat_camera==null:
			if jump_height==support_height and jump_speed==0:
				jump_speed=sqrt(40.*.99)
			return
	if page=="" and !lesson.active and e is InputEventKey and e.pressed and !e.echo:
		if e.keycode==KEY_E and seat_camera!=null and Seating.dining_seat(current_seat):
			menu("table_menu")
			return
		if seat_camera!=null and (e.keycode in [KEY_E,KEY_B,KEY_V,controls.keys[5]] or controls.keys.find(e.keycode) in [0,1,2,3]):
			toggle_seat("")
			return
	if page=="" and e is InputEventKey and e.pressed and !e.echo and e.keycode in [KEY_B,KEY_V]:
		build.begin(self)
		return
	if get_viewport().gui_get_focus_owner() is LineEdit:
		if e is InputEventKey and e.pressed and e.keycode == KEY_ESCAPE: get_viewport().gui_release_focus()
		return
	if screens.get("phone")!=null and e is InputEventKey and e.pressed and !e.echo:
		# A movement key assigned to H keeps priority.
		if e.keycode==KEY_H and page in ["","phone"] and !controls.keys.has(KEY_H) and !lesson.active and !build.active:
			get_viewport().set_input_as_handled()
			screens.phone.toggle(self)
			return
		if e.keycode==KEY_ESCAPE and page=="phone":
			get_viewport().set_input_as_handled()
			screens.phone.back(screens)
			return
	if e is InputEventKey and e.pressed and !e.echo:
		if e.keycode == KEY_ESCAPE: menu("pause" if page == "" else "");return
		if e.keycode == KEY_L: menu("" if page == "board" else "board");return
		if e.keycode == KEY_M: menu("" if page in ["desktop","desk", "buy", "team", "expand", "finance", "decor"] else "desktop");return
		if e.keycode == KEY_TAB: menu("" if page == "journal" else "journal");return
		if e.keycode == KEY_Q and carrying: send(47);return
		if e.keycode == KEY_F11: fullscreen()
	if page != "": return
	if shops and e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_F and seat_camera==null and jump_height==0 and !lesson.active and !build.active:
		var trial=Seating.trial(self)
		if trial!="":
			toggle_seat(trial)
			return
	if shops and e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_G: shops.remove_last()
	if e is InputEventMouseMotion:
		yaw -= e.relative.x * sensitivity
		pitch = clampf(pitch - e.relative.y * sensitivity, -1.35, 1.35)
	if (e is InputEventKey and e.keycode == KEY_E and e.pressed and !e.echo) or (e is InputEventMouseButton and e.pressed and e.button_index == 1):
		if lesson.active and target not in [-4,0,3,4,12,13]:
			message("Folge der Aufgabe links im Bild.")
			return
		match target:
			-14: branches.use()
			-15: home.use()
			-16: animals.use()
			-17: city.ruin.use()
			-13: send(212+sanitary_target)
			-12: menu("table_menu")
			-11: shops.take()
			-9: office_action(0)
			-10:
				if host or allowed_role(multiplayer.get_unique_id(),4): menu("teamroom")
				else: message("Teamfreigabe fehlt")
			-8:
				if state.get("express",[]).is_empty(): return
				var number=state.express[0][0]
				if host: message(handover_b(1,pos,number))
				else: request_b.rpc_id(1,number)
			-5: screens.winter_select(4,-1)
			-6: screens.winter_select(3,-1)
			-4:
				transfer_food(pass_desk.aim_id)
			-2:
				if jump_height==0: toggle_seat(seat_focus)
			-3:
				toggle_seat("")
			59:
				if screens.has_method("record_menu"):
					menu("records")
					return
				if !host:
					message("Die Musik wählt der Host")
					return
				state.record_id=(state.get("record_id",0)+1)%sound.RECORDS.size()
				sound.change_record(state.record_id)
				message("Plattenspieler   ·   "+sound.RECORDS[state.record_id])
				save()
			58:
				if city.wing.bath.has_method("landing"): return
				pos=Vector2(-100,1.31) if pos.x> -90 else Vector2(4.9,-11.65)
				yaw=0. if pos.x< -90 else PI/2
				pitch=-.16
				target=-1
			0, 1:
				if state.jobs[target]>0: send(target)
				else: menu("coffee")
			2: menu("oven")
			3:
				if state.hands.has(multiplayer.get_unique_id()): transfer_food(-2)
				elif state.open and state.time>=state.arrive and pass_desk.ready(self): menu("pay")
				elif state.stock[wanted()]>0: message("Produkt anklicken und an der Kasse abstellen")
				else: message("Bestellung noch nicht bereit")
			30: menu("board")
			31: send(187)
			32: send(188)
			4: menu("desktop")
			25: menu("board")
			28: send(3)
			29: build.begin(self)
			26,27: send(78+target-26)
			12: send(17)
			13:
				if carrying: send(46)
				else: menu("buy")
			_:
				if target>=60: send(220+target-60)
				elif target==57: menu("terminal")
				elif target>=50: menu("production")
				elif target>=40: send(190+target-40)
				elif target >= 14: send(30 + target - 14)
				elif target >= 5: menu("market")
var grill_view=SubViewportContainer.new()
var grill_cam:Camera3D
func update_grill_view():
	var active=18 if state.jobs[18]>0 else 19
	grill_view.visible=playing and page=="" and state.jobs[active]>0 and pos.distance_to(state.sites[5])<2.35
	if !grill_view.visible: return
	if grill_cam==null:
		grill_cam=Camera3D.new()
		var view=SubViewport.new()
		view.size=Vector2i(362,202)
		grill_view.add_child(view)
		view.add_child(grill_cam)
		grill_cam.near=.015
		grill_cam.current=true
	var origin=Ausbau.world(state.sites[5])
	var side=-1. if active==18 else 1.
	grill_cam.position=origin+Vector3(.32*side,1.49,.57)
	grill_cam.look_at(origin+Vector3(.23*side,1.35,.03))

func _process(dt):
	if show_performance or performance_label.visible: measure_frames()
	poll_room()
	sound.change_record(state.get("record_id",0) if playing else 0)
	sound.traffic(cam.position,playing)
	sound.ambience(self,dt)
	update_rest(dt)
	tick += dt
	beat.every_step=!is_processing() and !beat.live
	beat.look(cam)
	walk_market(dt)
	preload("res://kern/sicht.gd").watch(self)
	Graphics.watch(self,dt)
	if playing and Progress.rank(state) > last_rank:
		var n = Progress.rank(state)
		message("Level %d   ·   +%d auf der Freischalttafel" % [n, n - last_rank])
		sound.play("finish", 0.5)
		last_rank = n
		save()
	timer -= dt
	note.visible = timer > 0
	note.text = controls.named(tr(Sprache.euros(msg)))
	hud.visible = playing and page == ""
	hint.hide()
	if host and playing: Hygiene.update(self)
	city.doors.animate(state.wc_open,dt)
	if beat.due("kueche",dt,beat.DISPLAY): city.wing.refresh(state)
	update_grill_view()
	if beat.due("raum",dt,beat.DISPLAY): city.arrange(state,guests)
	refresh_stations()
	if city.has_method("refit_line"): city.refit_line(state)
	build.sync_extra(self)
	if build.active and !can_manage(8):
		build.finish(self)
		message("Der Host hat den Scanner gesperrt")
	Lounge.update(self)
	city.divider.visible = !state.level
	city.terrace.visible = state.terrace
	if beat.due("anzeigen",dt,beat.DISPLAY): city.business(state, biz, wanted(), FOOD, order_name(), offer())
	var holding = state.carrier == multiplayer.get_unique_id()
	if holding != carrying:
		carrying = holding
		destination = 14 if carrying else -1
	if destination == 12 and state.shipment < 0: destination = -1
	team.update(state, biz, dt, wanted())
	if playing:
		if host: pass_desk.reconcile(self)
		pass_desk.render(self)
		dispatch.update(self)
	team.goods_in_transit(state, cam, remote, carrying, dt)
	guide.step(dt)
	Sprache.protect(state)
	if build.active: guide.hide()
	screens.step(dt)
	if playing and state.shipment >= 0 and state.arrival <= state.time and state.arrival != last_arrival:
		last_arrival = state.arrival
		message("Lieferung vor dem Café   ·   " + state.package_name)
		if state.crew[0]!=1: sound.play("letter", 0.7)
	if !playing:
		if shot and !panel.visible: return
		Titel.step(self,dt)
	elif page == "":
		var d=controls.vector(self,minf(dt,.06))
		if seat_camera!=null and !current_seat.begins_with("wc") and !controls.stick_moving and !d.is_zero_approx(): toggle_seat("")
		controls.stick_moving=!d.is_zero_approx()
		if (state.snack_until if host else guest_bonus_until)>state.time: d*=1.2
		if energy_level()<20: d*=.8
		if seat_camera!=null or home.still(): d=Vector2.ZERO
		move_frame(d,dt)
		cam.position = Ausbau.world(pos)+Vector3.UP*1.64
		if seat_camera!=null: cam.position=Ausbau.world(seat_camera[0])+Vector3.UP*(1.19+(seat_camera[2] if seat_camera.size()>2 else 0.))
		cam.position.y+=jump_height
		cam.rotation = Vector3(pitch, yaw, 0)
		target = -1
		var best = 0.48
		for i in POINTS.size():
			if i<3 and !on_work_side(pos,i==2): continue
			if i == 12 and ( !team.parcel.visible or pos.y < 6.12): continue
			if i == 13 and pos.y > -1.6: continue
			var diff = POINTS[i] - pos
			var score = diff.normalized().dot(Vector2( - sin(yaw), - cos(yaw))) - 0.084 * diff.length()
			if diff.length() < 2.12 and score > best and (i >= 5 or pos.y < -1.53):
				target = i
				best = score
		for j in guests.TABLES.size():
			if state.tables[j] < 0 or state.time - state.tables[j] < 23.0: continue
			if !guests.TABLES[j].is_finite(): continue
			var diff = guests.TABLES[j] - pos
			var score = diff.normalized().dot(Vector2( - sin(yaw), - cos(yaw))) - 0.084 * diff.length()
			if diff.length() < 1.85 and score > best:
				target = 14 + j if j<11 else 40+j-11
				best = score
		var board_delta = Vector2(-5.72, -2.8) - pos
		if board_delta.length() < 2.12 and board_delta.normalized().dot(Vector2( - sin(yaw), - cos(yaw))) > best: target = 25
		for zone in 2:
			var diff=Vector2([-36,42][zone],20.7)-pos
			if diff.length()<2.1 and diff.normalized().dot(Vector2(-sin(yaw),-cos(yaw)))>.58: target=26+zone
		var aim=Vector2(-sin(yaw),-cos(yaw))
		for id in [28,29]:
			if id==28 and !on_work_side(pos,true): continue
			if id==28 and (!state.oven or pos.y> -1.53): continue
			if id==29 and pos.y> -5.3: continue
			var delta=(grill_point if id==28 else team.tools3d.DOCK)-pos
			var score=delta.normalized().dot(aim)-.084*delta.length()
			if delta.length()<2.12 and score>best:
				target=id
				best=score
		for id in [30,31,32]:
			if id==31 and (!state.empties or state.trash_owner): continue
			if id==32 and state.trash_owner!=multiplayer.get_unique_id(): continue
			if id!=32 and pos.y> -5.2: continue
			var offset=[Service.WALL,Service.BOX,Service.BIN][id-30]-pos
			var score=offset.normalized().dot(aim)-.084*offset.length()
			if offset.length()<2.12 and score>best:
				best=score
				target=id
		for station in 6:
			if !state.machines[station]: continue
			var site=state.sites[station]
			var delta=site-pos
			var score=delta.normalized().dot(aim)-.08*delta.length()
			if delta.length()<1.95 and score>best:
				target=50+station
				best=score
		for piece in state.extra:
			if piece[0] not in [2,12,Lounge.KIOSK] or piece[1]==null: continue
			var offset=piece[1]-pos
			var score=offset.normalized().dot(aim)-.08*offset.length()
			if offset.length()<1.95 and score>best:
				best=score
				target=57 if piece[0]==Lounge.KIOSK else 59
		if state.furniture[2]>=0:
			var vinyl=RangeShop.point(state,2)-pos
			if vinyl.length()<1.95 and vinyl.normalized().dot(aim)-.08*vinyl.length()>best: target=59
		var door=city.wing.bath.EXIT if pos.x< -90 else city.wing.bath.ENTRY
		if state.bath[0] and pos.distance_to(door)<1.76 and (door-pos).normalized().dot(Vector2(-sin(yaw),-cos(yaw)))>.54: target=58
		var focus=city.doors.focus(pos,yaw)
		if focus>=0 and !lesson.active: target=60+focus
		if !lesson.active and !build.active and target==-1 and jump_height==0:
			seat_focus=Seating.focus(self,aim,.39)
			if seat_focus!="": target=-2
		if !lesson.active and !build.active and state.has("winter"):
			var fit=state.winter.fit
			if fit&1 and pos.x>1. and pos.x<2.31 and pos.y< -5.84 and pos.y> -9.24 and aim.x< -.67: target=-6
			for i in 2:
				var till_delta=Vector2(95.69+i*2.7,-6.8)-pos
				if fit&(64<<i) and till_delta.length()<2. and aim.dot(till_delta.normalized())>.6: target=-5
		if seat_camera!=null: target=-3
		if seat_camera==null and !lesson.active and !build.active and !state.get("express",[]).is_empty():
			var diff_b=express_point()-pos
			if diff_b.y>0. and diff_b.length()<2.12 and aim.dot(diff_b.normalized())-.084*diff_b.length()>best:
				target=-8
		if !lesson.active and !build.active and city.wing.store.visible and city.wing.get("office")!=null:
			if pos.distance_to(Vector2(6,-12.2))<1.53 and pos.x<=5.64 and aim.x>.6: target=-9
			if pos.x>6.36 and pos.x<10.7 and pos.y< -11.15 and pos.y> -13.6 and aim.y<-.42 and screens.has_method("teamroom"): target=-10
		if !lesson.active and !build.active and state.get("winter",{}).get("fit",0)&16 and pos.distance_to(Vector2(3,-21.45))<1.6:
			target=13
		if !lesson.active and !build.active and jump_height==0 and target in [-1,-2] and Seating.points_at_menu(self,aim):
			target=-12
		if !lesson.active and !build.active and seat_camera==null and state.has("wc_users"):
			sanitary_target=Hygiene.focus(state,pos,aim)
			if sanitary_target>=0: target=-13
		if current_seat.begins_with("wc"):
			sanitary_target=Hygiene.occupied_by(state,multiplayer.get_unique_id())
			target=-13 if sanitary_target>=0 else -1
		if target==-13:
			hint.show()
			hint.text="E · "+Hygiene.hint(state,sanitary_target,multiplayer.get_unique_id())
		elif target==-12:
			hint.show()
			hint.text="E   ·   Speisekarte"
		elif target==-9:
			hint.show()
			hint.text="E   ·   Büro "+("aufschließen" if state.get("office_locked",true) else "abschließen")
		elif target==-10:
			hint.show()
			hint.text="E   ·   Team-PC und Tresor"
		elif target==-8:
			hint.show()
			hint.text="Kasse B  ·  E  ·  "+FOOD[state.express[0][1]]+" abgeben"
		elif target in [-5,-6]:
			hint.show()
			hint.text="E   ·   Spezialitätenkassen" if target==-5 else "E   ·   Kühlung und Vorräte"
		elif target in [-2,-3]:
			hint.show()
			hint.text="E   ·   Aufstehen" if target==-3 else "E   ·   Hinsetzen"
			if target==-3 and Seating.dining_seat(current_seat):
				hint.text="E · Speisekarte    /    Bewegen · Aufstehen"
		elif target>=60:
			hint.show()
			hint.text="E   ·   Tür "+("schließen" if state.wc_open[focus] else "öffnen")
		elif target==59:
			hint.show()
			hint.text=sound.RECORDS[state.get("record_id",0)]+("   ·   E nächste Platte" if host else "   ·   Musikwahl beim Host")
		elif target==58:
			hint.show()
			hint.text="E   ·   Zurück ins Lager" if pos.x< -90 else "E   ·   Kellerbad"
			if city.wing.bath.has_method("landing"): hint.text="E / F · Badtür"
		elif target==57:
			hint.show()
			hint.text="Touch-Terminal   ·   E zum Bestellen"
		elif target>=50:
			hint.show()
			hint.text=Ausbau.MACHINES[target-50][0]+"   ·   E für Rezepte"
		elif target>=40:
			hint.show()
			hint.text="Tischgruppe abräumen   ·   +%d €"%guests.tip(state)
		elif target>=30:
			hint.show()
			hint.text=["Fortschritt ansehen","Leerkarton aufnehmen · %d"%state.empties,"Karton entsorgen"][target-30]
		elif target==29:
			hint.show()
			hint.text="Möbelscanner nehmen · V" if can_manage(8) else "Scanner vom Host gesperrt"
		elif target==28:
			hint.show()
			hint.text="Grill läuft   ·   %.1f s"%state.jobs[3] if state.jobs[3]>0 else "Toast grillen   ·   1 Teig + 1 Käse"
		elif target>=26:
			hint.show()
			hint.text=["40 Bohnen kaufen   ·   20 €","35 Milch kaufen   ·   32 €"][target-26]
		elif target == 25:
			hint.show()
			hint.text = "Freischalttafel   ·   Punkte: %d" % Progress.points(state)
		elif target >= 14:
			hint.show()
			hint.text = "Tisch %d abräumen   ·   +%d €" % [target - 13, guests.tip(state)]
		elif target >= 0:
			hint.show()
			hint.text = station_hint(target)
	if playing and page=="" and !build.active and seat_camera==null:
		if state.hands.has(multiplayer.get_unique_id()):
			if target!=-8 and pos.distance_to(POINTS[3])<2.55 and (POINTS[3]-pos).normalized().dot(-Vector2(sin(yaw),cos(yaw)))>.25:
				target=3
				hint.show()
				hint.text="E   ·   Auf der Theke abstellen"
		elif pass_desk.focus(self)>=0:
			target=-4
			hint.show()
			hint.text="E   ·   "+FOOD[pass_desk.aim_id]+" nehmen"
			if pass_desk.aim_batch>=0:
				var number=pass_desk.aim_batch
				var batch=state.outbox[number]
				var match_order=state.open and state.time>=state.arrive and batch[0] in basket()
				hint.text="E · Küchenbon %02d · %d × %s · %s"%[number+1,batch[1],FOOD[batch[0]],"Aktuelle Bestellung" if match_order else "Vorrat"]
		elif target==3 and !pass_desk.ready(self):
			hint.text="Fertige Produkte anklicken und hier abstellen"
	city.wing.bath.reflect_room(cam.position)
	update_reflection()
	if build.active:
		target=-1
		hint.hide()
		build.step(self)
	team.tools3d.scan(build)
	if shops:
		shops.update(dt)
		if playing and page=="" and !build.active and !lesson.active:
			if current_seat.begins_with("probe"):
				target=-3
				hint.text="E · Aufstehen"
				hint.show()
			elif jump_height==0 and Seating.trial(self)!="":
				hint.text+="   /   F · Probesitzen"
	branches.update(dt)
	home.update(dt)
	animals.update(dt)
	if city.get("ruin"): city.ruin.update(self,dt)
	if controls.pad and hint.visible: hint.text=controls.named(tr(hint.text))
	if playing and host and (!build.active or online) and (page not in ["pause", "options","figur","intro","graduation"] or online):
		state.time += dt
		Service.expire(state)
		for i in FOOD.size():
			if state.jobs[i] > 0:
				state.jobs[i] -= dt
				if state.jobs[i] <= 0:
					dispatch.complete(self,i)
					if state.precision[i]:
						state.selects[i] += 1
						state.precision[i] = false
					if !state.get("silent_jobs",{}).erase(i): sound.play("sale", 0.35)
		if lesson.active: lesson.step(self)
		elif home.paused(): state.arrive+=dt
		else: biz.advance(state, dt)
		lastsave += dt
		if lastsave > 15: save();lastsave = 0
	ai_time += dt
	if playing and online and ai_time > 0.067:
		ai_time = 0
		if host:
			poses[1] = [pos, yaw,jump_height]
			sync.rpc(poses)
			if poses.size()>1:
				var parcel=share.pack(state,poses.keys())
				snapshot.rpc(parcel[0],parcel[1])
		else: move_player.rpc_id(1, pos, yaw,jump_height)
	var current_seats=Seating.seats(self) if poses.size()>0 and !state.get("sitting",{}).is_empty() else {}
	for id in remote.keys():
		if !poses.has(id): remote[id].queue_free();remote.erase(id)
	for id in poses:
		if id == multiplayer.get_unique_id(): continue
		var fresh_avatar=!remote.has(id)
		if fresh_avatar:
			var avatar = Human.new()
			add_child(avatar)
			avatar.build(id % 7)
			avatar.private=false
			remote[id] = avatar
		var a = remote[id]
		var p = poses[id][0]
		var seat=current_seats.get(state.sitting[id]) if state.get("sitting",{}).has(id) else null
		var wc=Hygiene.occupied_by(state,id)
		if wc>=0: seat=Hygiene.seat(wc)
		var seated=seat!=null
		if seated: p=seat[0]
		var dest = Ausbau.world(p)
		if seated and seat.size()>2: dest.y+=seat[2]
		if !seated and poses[id].size()>2: dest.y+=poses[id][2]
		var snap=seated or a.seated>0 or fresh_avatar or a.position.distance_to(dest)>3.
		var old_position=a.position
		var goal=dest
		if !snap and dest.y<1.5:
			var ahead=past_door(Vector2(old_position.x,old_position.z),Vector2(dest.x,dest.z))
			goal=Vector3(ahead.x,dest.y,ahead.y)
		a.position = dest if snap else a.position.lerp(goal,1.-exp(-16.*dt))
		a.rotation.y = (seat[1] if seated else poses[id][1]) + PI
		if seated: a.heading=a.rotation.y
		# Keep remote jumps continuous between network samples. Keep feet
		# planted on landings and avoid easing through floors on teleports.
		var height=poses[id][2] if poses[id].size()>2 else 0.
		if snap or height<=0.: a.position.y=dest.y
		if !snap and height<.03 and old_position.distance_squared_to(dest)>.000001 and city.allowed(p):
			var visual=Vector2(a.position.x,a.position.z)
			if p.x>500: visual=p
			elif p.x>300: visual.x+=300
			elif p.x>90: visual.x+=100
			elif p.x< -180: visual.x-=200
			# Network updates may straddle a corner. Never animate through the intervening wall.
			var start=visual+Vector2(old_position.x-a.position.x,old_position.z-a.position.z)
			var samples=maxi(1,ceili(start.distance_to(visual)/.075))
			for step in range(1,samples+1):
				if !city.allowed(start.lerp(visual,float(step)/samples)):
					# On the way outside this is the spot at the door, never the glass.
					a.position=goal
					snap=true
					break
		a.walk(dt,0. if snap or height>.03 else 1.)
		# The other player lowers into the seat instead of popping into it.
		var settled=1. if seated else 0.
		if seated and !fresh_avatar: settled=minf(1.,a.get_meta("settled",0.)+dt*2.)
		a.set_meta("settled",settled)
		a.sit(settled)
		if !seated and height>.03:
			a.rotation.x-=.09*sin(minf(1.,height)*PI*.7)
	guests.update_dishes(state)
	for i in people.size():
		var a = people[i]
		var since=beat.step(i,a.position,dt)
		if since==0. and dt>0.: continue
		var pose = guests.pose(state, i, tick)
		# No guest waits at an empty shop.
		var shown=(pose.size()<5 or !pose[4]) and home.story()>2
		if shown and a.visible and a.has_meta("place") and (pose[3]==0. or a.seated==0.) and guests.has_method("follow"):
			pose=guests.follow(i,a.get_meta("place"),pose,since)
		a.visible=shown
		if !shown: continue
		a.set_meta("place",pose[0])
		a.position = Ausbau.world(pose[0])
		a.rotation.y = pose[1]
		a.sit(pose[3])
		a.walk(since, pose[2])
		if a.has_method("interact"): a.interact(state,i,guests)
	for i in passers.size():
		var since=beat.step(-1-i,passers[i].position,dt)
		if since==0. and dt>0.: continue
		var pose=guests.passer(i,tick)
		passers[i].position=Vector3(pose[0].x,0,pose[0].y)
		passers[i].rotation.y=pose[1]
		passers[i].walk(since,pose[2])
		if passers[i].has_method("shelter"):
			passers[i].pose_hand(Vector4.ZERO)
			passers[i].shelter(state,true,since)
	animals.follow(dt)


# After lost packets an avatar catches up through the front door, not through the glass.
# Returns where to head next on the way from one spot to another.
func past_door(from,to):
	if absf(from.x)>12. or absf(to.x)>12. or absf(from.y-6.)>4. or absf(to.y-6.)>4.: return to
	var side=signf(to.y-6.)
	var out=Vector2(0.,6.+side*.75)
	var over=signf(from.y-6.)==side
	if over and (absf(from.x)>1. or absf(from.y-6.)>=.34): return to
	# Between the jambs the way has to stay in the middle.
	var clear=true
	for z in [5.66,6.,6.34]:
		if (from.y-z)*(to.y-z)<0. and absf(lerpf(from.x,to.x,(z-from.y)/(to.y-from.y)))>.4: clear=false
	if clear: return to
	return out if over or absf(from.x)<.45 else Vector2(0.,6.-side*.75)

const RUNS = [
	[5, 0, 2, 24, "Premiere im Nova", "Lina öffnet heute zum ersten Mal den alten Kinosaal. Zwei Espressi für die Projektion, bitte!"], 
	[6, 1, 2, 28, "Frühschicht", "Mira bindet die Blumen für die Premiere. Sie und ihr Lehrling brauchen eine Pause."], 
	[7, 2, 3, 36, "Die Lesung", "Im Buchhaus liest ein Regisseur aus seinem Tagebuch. Bring Croissants für die kleine Runde."], 
	[10, 0, 3, 35, "Blindverkostung", "Am Markt wird die Hausmischung gekürt. Stell drei Tassen am mittleren Stand bereit."], 
	[9, 1, 3, 39, "Die Ernte", "Die Familie vom Obsthof spendiert Äpfel fürs Straßenfest. Du übernimmst den Milchkaffee."], 
	[11, 0, 4, 43, "Nachtschicht", "Die Bäckerin probiert ein neues Rezept. Ihre Crew hat bis zum Morgen durchgearbeitet."], 
	[8, 2, 4, 56, "Am alten Depot", "Die Rösterei bekommt eine neue Trommel. Versorge das Montageteam an der Seitenstraße."], 
	[5, 1, 5, 80, "Ausverkauft", "Die Premiere war ein Erfolg. Eine letzte Runde fürs Team, dann gehört der Platz dem Viertel!"]
]
const GOODS = ["Landmilch", "Hausröstung", "Mehl & Butter"]
var tracker = Label.new()
var performance_label=Label.new()
var show_performance=false
var frame_elapsed=0.
var frame_count=0
var frame_peak=0.

var last_frame_us=0

func measure_frames():
	performance_label.visible=show_performance and playing and page==""
	if !performance_label.visible:
		frame_elapsed=0.
		frame_count=0
		frame_peak=0.
		last_frame_us=0
		return
	var now=Time.get_ticks_usec()
	var dt=(now-last_frame_us)*.000001
	var first=last_frame_us==0
	last_frame_us=now
	if first: return
	frame_count+=1
	frame_elapsed+=dt
	frame_peak=maxf(frame_peak,dt)
	if frame_elapsed>=.5:
		performance_label.text="%d FPS   ·   Ø %.1f ms   ·   Max %.1f ms"%[roundi(frame_count/frame_elapsed),1000.*frame_elapsed/frame_count,1000.*frame_peak]
		frame_elapsed=0.
		frame_count=0
		frame_peak=0.
var original = {}
func job():
	var n = int(state.runs)
	if n < RUNS.size(): return RUNS[n]
	var next = RUNS[(n * 5 + 1) % RUNS.size()].duplicate()
	next[1] = state.get("next_product",n % 3)
	next[2] = 3 + n % 5
	next[3] = next[2] * (PRICE[next[1]] + 8) + 10
	next[4] = "Stammkunde  ·  Auftrag %d" % (n + 1)
	next[5] = "Die Nachbarschaft bestellt wieder bei dir. Bereite die Bestellung im Café vor und liefere sie persönlich aus."
	return next
func trade(i):
	var task = job()
	if i == 12:
		var w = task[1]
		if pass_desk.available(state,w) < task[2]: return "Noch %d × %s nötig" % [task[2] - state.stock[w], FOOD[w]]
		state.stock[w] -= task[2]
		Service.consume(state,w,task[2])
		state.selects[w] = mini(state.selects[w], state.stock[w])
		state.money += task[3]
		state.sales += task[3]
		state.runs += 1
		var products=RangeShop.available(state)
		state.next_product=products[state.runs%products.size()]
		save()
		return "Geliefert   +%d €   ·   Neuer Auftrag im Stadtplan" % task[3]
	var k = i - 14
	var cost = [6, 8, 7][k] - 2 * state.skills[8]
	if state.money < cost: return "Zu wenig Guthaben"
	biz.charge(state, cost)
	biz.add_stock(state, [[0, 14, 0, 0], [18, 0, 0, 0], [0, 0, 15, 8]][k])
	return GOODS[k] + " gekauft"
var neighbours = []
func fill_market():
	for i in 14:
		var actor = Human.new()
		city.add_child(actor)
		actor.build(i + 13)
		neighbours.append(actor)
		# The three traders wear the colour of their shop, the depot its own green.
		if i<3 or i==13: preload("res://npc/schuerze.gd").fit(actor,false,["477253","984535","b5782e",""][mini(i,3)])
		# Stationary staff need their pose only once.
		if i>=6 and i<13: continue
		if i==13: actor.position=Vector3(24.47,0,-29.28)
		elif i<3: actor.position=Vector3(14+i*10,0,44.65)
		else: actor.position=Vector3(15+(i-3)*10,0,42.45)
		actor.rotation.y=PI if i<3 else 0.
		actor.walk(0.,0.)

var errands=preload("res://npc/marktgang.gd").new()
var beat=preload("res://kern/takt.gd").new()
var animals=preload("res://npc/tiere.gd").new()
func walk_market(dt):
	if errands.walkers.is_empty(): errands.enter(neighbours.slice(6,13))
	var since=beat.step("markt",Vector3(errands.CENTRE.x,1.,errands.CENTRE.y),dt) if pos.y<22. else dt
	if since>0.: errands.step(self,since)

func deliver(station):
	if job()[0] == station: send(12)
	else: message("Auftrag wurde bereits erledigt")
	resume()


func frame(label):
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var dir = OS.get_environment("KIEZ_CAPTURE")
	if dir != "": get_viewport().get_texture().get_image().save_png(dir + "/" + label + ".png")
func preview():
	await frame("Start97")
	lesson.begin(self)
	await frame("Intro97")
	resume()
	await frame("Schicht97")
	lesson.active=false
	Service.admin(self)
	timer=0
	menu("desktop")
	await frame("Buero97")
	menu("buy")
	timer=0
	await frame("Einkauf97")
	resume()
	playing=false
	ui.hide()
	state.arrive=state.time-4.
	state.sold=5
	state.parallel_item=2
	state.kiosk_tail=[3,1]
	Lounge.ready(state,"105")
	Lounge.ready(state,"104")
	for view in [
		[Vector3(0,1.68,4.23),Vector3(0,2.7,-.32),"Abholung97"],
		[Vector3(-.57,1.6,2.85),Vector3(-6,1.41,2.85),"Weg97"],
		[Vector3(-9,1.6,2.62),Vector3(-9,1.15,5.3),"Bad97"],
		[Vector3(6.6,1.64,-5.7),Vector3(7.72,1.25,-8.9),"Team97"],
		[Vector3(-9,1.6,4.2),Vector3(-9,1.3,0),"Kabinen97"]]:
		state.wc_open[2]=false
		city.doors.animate(state.wc_open,1.)
		cam.position=view[0]
		cam.look_at(view[1])
		await frame(view[2])
	quit()

func preview96():
	Service.admin(self)
	timer=0
	pos=Vector2(-1.94,3.54)
	menu("terminal")
	screens.dish=18
	screens.category=4
	screens.refresh()
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	timer=0
	await frame("Terminal96")
	resume()
	playing=false
	ui.hide()
	state.jobs[18]=3.
	state.lengths[18]=6.
	for view in [
		[Vector3(9.6,1.53,-.94),Vector3(9.74,1.34,-1.64),"Grill96"],
		[Vector3(1,1.65,4.7),Vector3(8,2.7,2.4),"Licht96"],
		[Vector3(-9,1.6,3.75),Vector3(-9,1.3,0),"Gaeste96"],
		[Vector3(6.6,1.64,-5.7),Vector3(7.72,1.25,-8.9),"Team96"]]:
		cam.position=view[0]
		cam.look_at(view[1])
		await frame(view[2])
	quit()
func rename_shop(text):
	if !host:
		if can_manage(4): request_upgrade.rpc_id(1,"name",0,text.left(18))
		return
	var clean = text.strip_edges().left(18)
	if clean.is_empty():
		message("Bitte gib einen Namen ein")
		return
	state.brand = clean
	save()
	message("Dein Café heißt jetzt " + clean)
	screens.refresh()

func rename_recipe(kind,text):
	if !host:
		if can_manage(4): request_upgrade.rpc_id(1,"recipe",kind,text.left(24))
		return
	if !biz.M.get_script_constant_map().has("Recipe"): return
	biz.M.Recipe.rename(state,kind,text)
	save()
	message(dish_name(clampi(kind,0,1))+" steht auf der Karte")
	screens.refresh()

func checkout():
	if host:
		var ok=state.shipment<0
		var result=biz.request(state,0,screens.cart)
		cart_answer(result,ok and state.shipment>=0)
		save()
	else: cart_request.rpc_id(1,screens.cart)
@rpc("any_peer","reliable")
func cart_request(items:Array):
	var peer=multiplayer.get_remote_sender_id()
	if !host or !playing or !poses.has(peer): return
	if !allowed_role(peer,1):
		cart_answer.rpc_id(peer,"Einkaufsrecht fehlt",false)
		return
	var ok=state.shipment<0
	var result=biz.request(state,0,items)
	cart_answer.rpc_id(multiplayer.get_remote_sender_id(),result,ok and state.shipment>=0)
	save()
@rpc("authority","reliable")
func cart_answer(result,accepted):
	message(result)
	if accepted: screens.empty_cart()

@rpc("any_peer","reliable")
func terminal_request(item:int):
	if !host or !playing or !online: return
	var peer = multiplayer.get_remote_sender_id()
	if !poses.has(peer): return
	var accepted = Lounge.purchase(self,item,peer,poses[peer][0])
	terminal_result.rpc_id(peer,item,accepted,state.snack_id)

@rpc("authority","reliable")
func terminal_result(item:int,accepted:bool,ticket:int):
	if host or !playing: return
	if !accepted:
		message("Bestellung nicht möglich. Prüfe Vorrat, Budget und Laufbonus.")
		return
	guest_bonus_until = state.time+90.
	if page=="terminal": resume()
	message("P%02d   ·   %s   ·   90 Sekunden schneller"%[ticket,preload("res://spielsystem/winter.gd").MENU[item-20][0] if item>=20 else FOOD[item]])

const Lobby=preload("res://kern/lobby.gd")
var relay=null
var relay_url=""
var room_code=""
var room_password=""
var room_key=""
var retries=0
var retry_at=0
var awaiting_welcome=0

func open_room(url,code,password):
	url=url.strip_edges().trim_suffix("/").replace("https://","wss://")
	if !url.contains("://") and url.contains("."): url="wss://"+url
	if !url.begins_with("wss://") and url!="ws://127.0.0.1:8787":
		return "Serveradresse fehlt oder ungültig"
	if password.length()<8 or password.length()>64: return "Passwort mit 8 bis 64 Zeichen wählen"
	if code!="" and (code.length()!=6 or !code.is_valid_int() or str(int(code))!=code):
		return "Sechsstelligen Code prüfen"
	relay_url=url
	options.set_value("network","relay",url)
	options.save("user://settings.cfg")
	room_password=password
	room_code=code
	if code=="": choose_slot(true)
	else:
		host=false
		connect_room()
	return ""

func connect_room():
	menu("wait")
	relay=Lobby.new()
	relay.begin(relay_url,("resume" if room_key else "open") if host else "join",room_code,room_password,room_key)

func drop_room():
	if relay:
		for id in relay.members.keys(): disconnected(id)
		if multiplayer.multiplayer_peer==relay:
			multiplayer.multiplayer_peer=OfflineMultiplayerPeer.new()
		relay.close()
	relay=null
	online=false
	poses.clear()
	share.reset()
	awaiting_welcome=0

func poll_room():
	if retry_at:
		if Time.get_ticks_msec()>=retry_at:
			retry_at=0
			connect_room()
		return
	if !relay: return
	if !relay.active and !relay.error: relay.poll()
	if awaiting_welcome and Time.get_ticks_msec()>awaiting_welcome: relay.error="Warten"
	if relay.error:
		var reason=relay.error
		drop_room()
		if reason=="Warten" and retries<5:
			retries+=1
			retry_at=Time.get_ticks_msec()+2000*retries
			if !host: playing=false
			menu("wait")
			return
		leave()
		message("Server nicht erreichbar" if reason=="Warten" else reason)
		return
	if !relay.active or online: return
	room_code=relay.code
	room_key=relay.token
	multiplayer.multiplayer_peer=relay
	online=true
	if host:
		retries=0
		if playing: resume()
		else: start(true)
		message("Einladungscode   ·   "+room_code+"   ·   Esc zum Anzeigen")
	else:
		awaiting_welcome=Time.get_ticks_msec()+15000
		relay.peer_connected.emit(1)

# Session-scoped grants. Persistent saves never confer control to a new peer.
func allowed_role(peer,bit):
	return peer==1 or (state.get("roles",{}).get(peer,15)&bit)!=0

func toggle_role(peer,bit):
	if !host or !online or peer==1 or !poses.has(peer) or bit not in [1,2,4,8]: return
	state.roles[peer]=state.roles.get(peer,15)^bit
	screens.refresh()

func place_inventory(k):
	if host or !online or !allowed_role(multiplayer.get_unique_id(),8): return
	if k<0 or k>=state.extra.size() or state.extra[k][1]!=null: return
	var target_point=(pos+Vector2(-sin(yaw),-cos(yaw))*1.75).snapped(Vector2.ONE*.25)
	request_placement.rpc_id(1,k,state.extra[k][0],target_point,posmod(roundi(yaw/(PI*.5)),4))

@rpc("any_peer","reliable")
func request_placement(k:int,kind:int,p:Vector2,turn:int):
	var id=multiplayer.get_remote_sender_id()
	if !host or !playing or !poses.has(id) or !allowed_role(id,8): return
	var result=place_for_peer(id,k,kind,p,turn)
	message.rpc_id(id,result)

func place_for_peer(id,k,kind,p,turn):
	if !host or !allowed_role(id,8) or !poses.has(id) or build.active: return "Bauplatz gesperrt"
	if !p.is_finite() or turn<0 or turn>3 or k<0 or k>=state.extra.size(): return "Ungültige Platzierung"
	var item=state.extra[k]
	if item[0]!=kind or item[1]!=null: return "Schon vergeben"
	var origin=poses[id][0]
	if origin.distance_to(p)>2.1 or origin.y<0 or origin.y>6 or origin.x< -6 or origin.x>12: return "Nur im Gastraum"
	if state.carrier==id or state.trash_owner==id or state.sitting.has(id): return "Hände freimachen und aufstehen"
	if kind==6 and state.tables[item[3]]>=0: return "Tisch belegt"
	var check=preload("res://ausbau/bauen.gd").new()
	if "online_origin" in check: check.online_origin=origin
	check.held=k+10
	check.point=p
	check.turns=turn
	var reason=check.validate(self)
	if reason!="": return reason
	item[1]=p
	item[2]=turn
	build.sync_extra(self)
	save()
	return "Möbel platziert"

# No rights needed: the cat, tearing out the old shop, tasks and games at home.
func for_all(i): return (i>=1680 and i<1688) or (i>=1740 and i<1750) or (i>=1770 and i<1776) or (i>=2000 and i<70000)

func role_for_order(i):
	if i>=860 and i<1000: return 1
	# Tours need the purse, the van and the branch also the building permit.
	if i>=1100 and i<1120: return 1 if i>1100 and i<1110 else 4
	if i>=1000 and i<1070: return 4
	# Branches: tasting and settings need the purse, the rest the building permit.
	if i>=1300 and i<1560: return 4
	# Everybody on a visit may lend a hand, what comes up there costs money.
	if i>=1560 and i<1600: return int(i>=1584)
	# Direction of the café, then the talents of the team.
	if i>=1600 and i<1640: return 2 if i>=1620 else 4
	# Answers to the regulars may cost money.
	if i>=1640 and i<1664: return 1
	# The team opens up to whoever looks after it, other cities are an investment.
	if i>=1676 and i<1680: return 2
	if i>=70000 and i<70060: return 4
	# Flowers, books, records and films from next door.
	if i>=1664 and i<1676: return 1
	# Home: going to bed ends the day for all, buying needs the purse, tasks are for everybody.
	if i>=1700 and i<70000: return 0 if for_all(i) else 1
	# New machines and the roaster are investments, settings belong to the menu.
	if i>=1200 and i<1270: return 1 if i>=1262 else 4
	if i>=110 and i<158: return 8
	if i in [18,19,20,230,231,232,233,234,404,405] or (i>=300 and i<320) or (i>=420 and i<424) or (i>=430 and i<442) or (i>=452 and i<456): return 2
	if i in [6,7,8,9,10,460,461,462,463,464,465] or (i>=41 and i<=45) or (i>=48 and i<=77) or (i>=470 and i<482): return 4
	if i in [5,11,14,15,16,21,22,23,24,25,26,27,28,29] or (i>=78 and i<=83) or (i>=88 and i<=94) or (i>=100 and i<106) or (i>=320 and i<393) or (i>=400 and i<456) or (i>=500 and i<860): return 1
	return 0

func scanner_allowed(): return can_manage(8)

func can_manage(bit):
	return host or (online and allowed_role(multiplayer.get_unique_id(),bit))

@rpc("any_peer","reliable")
func request_camera(op:String,index:int,tilt:float):
	var peer=multiplayer.get_remote_sender_id()
	if !host or !playing or !online or !poses.has(peer) or !allowed_role(peer,4): return
	if !is_finite(tilt) or (op in ["gate","buy"] and !allowed_role(peer,1)): return
	if screens.tech.has_method("apply_change"):
		screens.tech.apply_change(self,op,index,poses[peer][0],poses[peer][1],tilt)

func kick_guest(peer):
	if !host or !online or peer<=1 or !poses.has(peer): return
	if relay: relay.socket.send_text("kick "+str(peer))
	else: multiplayer.multiplayer_peer.disconnect_peer(peer)

func team_buy(kind:int):
	if host: build.buy(self,kind)
	elif can_manage(1): request_buy.rpc_id(1,kind)

@rpc("any_peer","reliable")
func request_buy(kind:int):
	var id=multiplayer.get_remote_sender_id()
	if !host or !playing or !online or !poses.has(id) or !allowed_role(id,1): return
	if kind<0 or kind>=7+build.Studio.ITEMS.size() or build.active: return
	var old=state.extra.size()
	build.buy(self,kind)
	message.rpc_id(id,"Im Inventar" if state.extra.size()>old else "Kauf derzeit nicht möglich")

var reflected_player
func update_reflection():
	var bath=city.wing.bath
	var active=is_instance_valid(bath.view) and bath.room.visible and bath.view.render_target_update_mode!=SubViewport.UPDATE_DISABLED
	# The washrooms keep the figure while somebody is in there.
	for wash in get_tree().get_nodes_in_group("waschspiegel"):
		if wash.inside: active=true
	if !active:
		if is_instance_valid(reflected_player):
			reflected_player.queue_free()
			reflected_player=null
		return
	if !is_instance_valid(reflected_player):
		var profile=preload("res://interface/figur.gd").new()
		profile.load_profile()
		reflected_player=profile.make_model()
		add_child(reflected_player)
		cam.set_cull_mask_value(19,false)
		for mesh in reflected_player.find_children("*","GeometryInstance3D",true,false):
			mesh.layers=1<<18
			mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var wc=Hygiene.occupied_by(state,multiplayer.get_unique_id())
	var place=Hygiene.seat(wc) if wc>=0 else [pos,yaw,0.]
	reflected_player.position=Ausbau.world(place[0])+Vector3.UP*place[2]
	reflected_player.rotation.y=place[1]+PI
	reflected_player.sit(1. if wc>=0 else 0.)

func team_upgrade(action:String,index:int=0):
	if host: apply_upgrade(action,index,"")
	elif can_manage(4): request_upgrade.rpc_id(1,action,index,"")

@rpc("any_peer","call_remote","reliable")
func request_upgrade(action:String,index:int,title:String):
	var peer=multiplayer.get_remote_sender_id()
	if host and playing and online and poses.has(peer) and allowed_role(peer,4):
		apply_upgrade(action,index,title)

func apply_upgrade(action,index,title):
	match action:
		"project":
			if index>=0 and index<12: Ausbau.purchase(self,index)
		"bath":
			if index>=0 and index<6: preload("res://ausbau/bad.gd").buy(self,index)
		"master": Ausbau.specialize(self)
		"academy":
			if host and Progress.train(state,index):
				save()
				screens.refresh()
		"kitchen": Ausbau.move_kitchen(self)
		"clean": preload("res://ausbau/reinigung.gd").buy(self)
		"tv": preload("res://laden/speisekarte.gd").buy(self)
		"name": rename_shop(title)
		"recipe": rename_recipe(index,title)

@rpc("any_peer","call_remote","reliable")
func request_build(action:String,item:int,point:Vector2,turn:int,finish:int,kind:int):
	var id=multiplayer.get_remote_sender_id()
	if !host or !playing or !online or !poses.has(id) or !allowed_role(id,8): return
	if build.active or state.carrier==id or state.trash_owner==id or state.sitting.has(id):
		message.rpc_id(id,"Bauplatz belegt oder Hände voll")
		return
	if !point.is_finite() or turn<0 or turn>3 or finish<0 or finish>=build.FINISHES.size(): return
	if action in ["install","pack"]:
		var plan=Ausbau.new()
		if plan.has_method("equipment"): message.rpc_id(id,plan.equipment(self,item,action=="install"))
		return
	if action=="machine":
		if item>=0 and item<6 and Ausbau.relocate(self,item,point): message.rpc_id(id,"Gerät angeschlossen")
		else: message.rpc_id(id,"Anschluss nicht verfügbar")
		return
	if item<0: return
	if item<6 and state.furniture[item]<-1: return
	if item>=build.FIX:
		if item<build.COUNTER and (!city.fixed_nodes.has(item-build.FIX) or !(state.level if item<10008 else state.terrace)): return
		if item==10019:
			if city.get("express_bar")==null or build.get("EXPRESS")==null: return
		elif build.has_method("in_salon") and build.in_salon(item): pass
		elif build.has_method("in_hall") and build.in_hall(item):
			if !(state.get("winter",{}).get("fit",0)&16): return
		elif build.has_method("in_kitchen") and build.in_kitchen(item):
			if !city.kitchen.annex.visible: return
		elif item>=10014 and (item-10014>=city.pots.size()): return
	elif item>=10:
		if item-10>=state.extra.size() or state.extra[item-10][0]!=kind: return
	var check=preload("res://ausbau/bauen.gd").new()
	if "online_origin" in check: check.online_origin=poses[id][0]
	check.held=item
	check.point=point
	check.turns=turn
	if check.occupied(state,item): return
	if action=="sell" and item>=10 and item<build.FIX:
		build.sell_stored(self,item-10)
		return
	if action=="place":
		if poses[id][0].distance_to(point)>5.: return
		var error=check.validate(self)
		if error!="":
			message.rpc_id(id,error)
			return
	elif action!="store": return
	elif check.has_method("packable") and check.packable(item):
		if !state.has("fixtures"): state.fixtures={}
		state.fixtures[20000+item]=true
		save()
		message.rpc_id(id,"Eingelagert")
		return
	elif item<10 or (item>=build.FIX and item!=build.RACK): return
	state.get("fixtures",{}).erase(20000+item)
	var target_point=null if action=="store" else point
	if item>=build.FIX:
		if !state.has("fixtures"): state.fixtures={}
		if item==build.COUNTER and city.get("express_bar")!=null: state.fixtures[19]=[city.b_center,0]
		state.fixtures[item-build.FIX]=[target_point,turn]
	elif item>=10:
		if !state.has("finishes"): state.finishes={}
		state.finishes[str(item-10)]=finish
		state.extra[item-10][1]=target_point
		state.extra[item-10][2]=turn
	elif item<6:
		state.furniture[item]=6
		state.free_pos[item]=point
		state.turns[item]=turn
	else:
		state.table_pos[item-6]=point
		state.table_rot[item-6]=turn
	save()
	message.rpc_id(id,"Eingelagert" if action=="store" else "Platziert")

var shops
func shop_pay(items:Array):
	if host: shops.answer(shops.checkout(1,pos,items))
	else: retail_order.rpc_id(1,items)

@rpc("any_peer","reliable")
func retail_order(items:Array):
	var peer=multiplayer.get_remote_sender_id()
	if !host or !online or !playing or !poses.has(peer) or !shops: return
	retail_result.rpc_id(peer,shops.checkout(peer,poses[peer][0],items))

@rpc("authority","reliable")
func retail_result(reason:String):
	if !host and shops and shops.pending: shops.answer(reason)
