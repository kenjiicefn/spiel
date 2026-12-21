extends Node3D

const Craft=preload("res://kern/crafts.gd")
const Progress=preload("res://ausbau/progress.gd")
const NAMES=["Besen","Staubsauger","Saugroboter"]
const COST=[15,145,780]
const LEVEL=[1,6,16]
const HOME=Vector2(5.53,-10.65)
const SMALL_DEPOT=Vector2(4.48,-9.48)
var station=Node3D.new()
var charging=Node3D.new()
var navigation=preload("res://npc/wege.gd").new()
var game
var piles=[]
var bot=Node3D.new()
var tool=Node3D.new()
var nozzle=Node3D.new()
var stroke=0.
var destination=Vector2.INF
var route=[]
var prompt=Label3D.new()
var layout=""

static func buy(g):
	if !g.host:
		g.team_upgrade("clean")
		return
	var s=g.state
	var i=s.get("cleaner",0)
	if !g.host or i>=3 or s.money<COST[i] or Progress.rank(s)<LEVEL[i]: return
	g.biz.charge(s,COST[i])
	s.cleaner=i+1
	g.save()
	g.screens.refresh()
	g.message(NAMES[i]+" bereit · G neben Schmutz zum Reinigen" if i<2 else "Saugroboter aktiv · G zum Nachsaugen")

static func button(ui):
	var g=ui.g
	var s=g.state
	var i=s.get("cleaner",0)
	var text="Roboter aktiv · G saugen"
	var locked=true
	if i<3:
		locked=!g.can_manage(4) or s.money<COST[i] or Progress.rank(s)<LEVEL[i]
		text=NAMES[i]+(" · Lv. %d"%LEVEL[i] if Progress.rank(s)<LEVEL[i] else " · %d €"%COST[i])
	ui.btn(text,960,70,200,49,buy.bind(g),ui.GREEN,15,locked)

func _ready():
	add_child(prompt)
	prompt.billboard=BaseMaterial3D.BILLBOARD_ENABLED
	prompt.font=preload("res://fonts/nunito.ttf")
	prompt.font_size=42
	prompt.pixel_size=.0013
	prompt.outline_size=9
	prompt.hide()
	for i in 16:
		var pile=Node3D.new()
		add_child(pile)
		piles.append(pile)
		pile.visible=false
		var c=Craft.new(pile,true)
		for j in 17:
			var r=.025+j*.012
			var p=Vector3(sin(j*2.4)*r,.014,cos(j*2.4)*r)
			c.ball(p,Vector3(.026+.008*(j%3),.015,.026),["613421","eda95e","8e5029"][j%3])
		c.finish()
	add_child(station)
	station.position=Vector3(HOME.x,0,HOME.y)
	station.rotation.y=-PI/2
	station.hide()
	var frame=preload("res://produkte/barista.gd").new(station)
	frame.casing(Vector3(0,.009,.012),Vector3(.456,.018,.55),.008,"273033",.23)
	frame.casing(Vector3(0,.26,-.226),Vector3(.43,.51,.126),.033,"e1d7c6",.1)
	frame.casing(Vector3(0,.185,-.169),Vector3(.39,.313,.039),.019,"1e3736",.29)
	var dock=Craft.new(station,true)
	for side in [-1,1]:
		dock.box(Vector3(.19*side,.026,.033),Vector3(.018,.024,.414),"a8a39b")
		dock.box(Vector3(.064*side,.068,-.146),Vector3(.038,.054,.022),"d4a554")
	for j in 17: dock.box(Vector3((j-8)*.017,.254,-.147),Vector3(.008,.087,.007),"0e2021")
	dock.finish()
	preload("res://laden/arbeitsplatz.gd").label(station,"R O B E R T",Vector3(0,.431,-.158),.039)
	station.add_child(charging)
	Craft.new(charging).box(Vector3(0,.376,-.157),Vector3(.14,.009,.009),"6dffd3",Vector3.ZERO,true)
	navigation.city=game.city
	navigation.service=true
	add_child(bot)
	bot.visible=false
	var a=Craft.new(bot,true)
	for ring in [[.05,.34,.086,"20252a"],[.098,.334,.034,"e8e2d6"],[.122,.095,.031,"23332f"],[.139,.083,.009,"c99257"]]:
		a.shape("tube",Vector3.UP*ring[0],Vector3(ring[1],ring[2],ring[1]),ring[3])
	a.box(Vector3(0,.086,.165),Vector3(.077,.01,.009),"87ffca",Vector3.ZERO,true)
	for side in [-1,1]:
		for j in 5:
			var p=Vector3(.12*side,.012,.09)
			a.rod(p,p+Vector3(sin(j*1.257),0,cos(j*1.257))*.105,.009,"33312e")
	a.finish()
	add_child(tool)
	tool.visible=false
	tool.add_child(nozzle)
	a=Craft.new(tool,true)
	a.rod(Vector3(0,.073,0),Vector3(.24,1.18,.36),.032,"acb3b0")
	a.box(Vector3(0,.077,0),Vector3(.38,.057,.091),"ba7742")
	for j in 24: a.box(Vector3((j-11.5)*.015,.032,0),Vector3(.012,.054,.062),"51382b")
	a.finish()
	a=Craft.new(nozzle,true)
	a.box(Vector3(0,.058,0),Vector3(.416,.101,.17),"203541")
	a.box(Vector3(0,.052,-.086),Vector3(.32,.012,.008),"abeaff",Vector3.ZERO,true)
	a.shape("tube",Vector3(.19,.935,.28),Vector3(.134,.24,.134),"259185")
	a.finish()

func _input(e):
	if !(e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_G): return
	if !game.playing or game.page!="" or game.build.active or game.lesson.active: return
	if game.get("shops")!=null and !game.shops.cart.is_empty(): return
	if game.state.get("cleaner",0)<1:
		game.message("Besen im Maschinenpark kaufen")
		return
	if game.host: clean(game.pos)
	else: request.rpc_id(1)

@rpc("any_peer","call_remote","reliable")
func request():
	var id=multiplayer.get_remote_sender_id()
	if game.host and game.poses.has(id): clean(game.poses[id][0])

func clean(p):
	var s=game.state
	if !s.get("cleaner",0): return
	var vacuum=s.cleaner>=2
	for spot in s.get("crumbs",[]).duplicate():
		if p.distance_to(spot)>(2.2 if vacuum else 1.15): continue
		if !game.guests.paths.clear_line(p,spot): continue
		s.crumbs.erase(spot)
		tool.position=Vector3(spot.x,0,spot.y)
		nozzle.visible=vacuum
		stroke=.48
		if !vacuum: break

func scatter(s):
	var sale=s.sold
	var visit=s.visits[(sale+s.get("lost",0)-1)%12]
	var centre=Vector2(0,2.4)
	if visit.size()>1 and visit[1]>=0 and visit[1]<8:
		centre=game.guests.TABLES[visit[1]]
	for j in 16:
		var angle=(sale+j)*2.4
		var p=centre+Vector2(cos(angle),sin(angle))*1.36
		if p.y<.35 or p.y>5.6 or !game.city.allowed(p): continue
		if s.crumbs.any(func(other): return p.distance_to(other)<.45): continue
		s.crumbs.append(p)
		break

func drive(s,dt,home):
	var p=s.get("bot_pos",home)
	var goal=home if s.crumbs.is_empty() else s.crumbs[0]
	var paths=navigation
	paths.refresh(s,game.guests.TABLES,game.guests.angles)
	if !s.has("bot_pos"): s.bot_pos=home
	if p.is_equal_approx(home) and goal==home:
		destination=home
		route=[]
		return
	if destination!=goal or layout!=paths.layout or !game.city.allowed(p):
		if !game.city.allowed(p):
			p=home
			s.bot_pos=p
		destination=goal
		layout=paths.layout
		route=paths.solve([p,goal],false)
	if !game.city.allowed(goal) and !s.crumbs.is_empty():
		s.crumbs.erase(goal)
		return
	if route.is_empty():
		if goal!=home:
			s.crumbs.erase(goal)
			destination=Vector2.INF
		return
	var next=p.move_toward(route[0],dt*1.48)
	if !game.city.allowed(next):
		destination=Vector2.INF
		return
	s.bot_pos=next
	if next.is_equal_approx(route[0]): route.pop_front()
	if next.distance_to(goal)<.12: s.crumbs.erase(goal)

func _process(dt):
	if !game.playing:
		hide()
		destination=Vector2.INF
		return
	show()
	var s=game.state
	var grade=s.get("cleaner",0)
	var home=HOME if s.projects[0] else SMALL_DEPOT
	station.position=Vector3(home.x,0,home.y)
	station.rotation.y=-PI/2 if s.projects[0] else 0.
	if game.host:
		s.merge({"crumbs":[],"last_dirty_sale":s.sold})
		if s.sold>s.last_dirty_sale and s.sold%4==1 and s.crumbs.size()<5: scatter(s)
		s.last_dirty_sale=s.sold
		if grade==3 and game.page=="": drive(s,dt,home)
	var spots=s.get("crumbs",[])
	prompt.hide()
	if game.page=="" and !game.build.active and !game.lesson.active:
		var nearest=2.2 if grade>=2 else 1.15
		for point in spots:
			var distance=point.distance_to(game.pos)
			if distance>nearest or !game.guests.paths.clear_line(game.pos,point): continue
			nearest=distance
			prompt.text=["Besen im Maschinenpark kaufen","G · Fegen","G · Saugen","G · Saugen"][grade]
			prompt.position=Vector3(point.x,.22,point.y)
			prompt.show()
	for i in piles.size():
		piles[i].visible=i<spots.size()
		if piles[i].visible: piles[i].position=Vector3(spots[i].x,0,spots[i].y)
	var p=s.get("bot_pos",home)
	bot.visible=grade==3
	station.visible=grade==3
	charging.visible=p.distance_to(home)<.028
	var movement=p-Vector2(bot.position.x,bot.position.z)
	if charging.visible: bot.rotation.y=station.rotation.y
	elif movement.length()>.001: bot.rotation.y=atan2(movement.x,movement.y)
	bot.position=Vector3(p.x,.018*(1.-smoothstep(.15,.43,p.distance_to(home))),p.y)
	stroke=maxf(0.,stroke-dt)
	tool.visible=stroke>0
	tool.rotation.y=sin(stroke*12.)*.65
