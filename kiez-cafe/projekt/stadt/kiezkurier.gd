extends SubViewport
# Kiezkurier, the game on the player's computer. Three lanes, cups to collect, cars to
# avoid and barriers to jump. Runs on its own clock, the home only tells it the keys.
# Models in tests/stadt/kiezkurier.py.
const PATH="res://stadt/zocker/Spiel"
const LANE=2.
const SEEN=95.
const START=12.
const TOP=35.
const HOP=7.4
const FALL=21.
# The best of the quarter, the player climbs past them.
const TABLE=[["Noa",4200],["Sam",2600],["Frau Brandt",1700],["Paket-Paul",900],["Lina",400]]
# Picture of each screen and how often each computer can draw it in a second.
const SIZE=[Vector2i(252,200),Vector2i(768,432),Vector2i(1260,520),Vector2i(1900,380)]
const RATE=[14.,30.,60.,60.]
# Half length and height of everything in the way.
const SHAPE={"Taxi":[2.,1.4],"Laster":[2.8,9.],"Sperre":[.3,.72],"Tonnen":[.4,1.5]}

var mode="title"
var lane=0
var x=0.
var y=0.
var rise=0.
var speed=START
var way=0.
var score=0
var best=0
var cups=0
var twice=0.
var since=9.
var next=30.
var free_lane=0
var things=[]
var note=""
var note_time=0.
var flash=0.
var dice=RandomNumberGenerator.new()
var paint
var sky
var rider
var road=[]
var houses=[]
var eye
var board
var owed=0.
var rate=60.
var clock=0.
var heard=[]
var hint=""

func setup(screen,computer,record):
	best=record
	size=SIZE[screen]
	rate=RATE[computer]
	own_world_3d=true
	msaa_3d=Viewport.MSAA_DISABLED if computer<2 else Viewport.MSAA_4X
	render_target_update_mode=SubViewport.UPDATE_ONCE
	paint=ShaderMaterial.new()
	paint.shader=load("res://stadt/spiel.gdshader")
	sky=paint.duplicate()
	sky.set_shader_parameter("far",0.)
	eye=Camera3D.new()
	add_child(eye)
	eye.fov=56. if screen<3 else 42.
	eye.far=260.
	eye.current=true
	var air=WorldEnvironment.new()
	air.environment=Environment.new()
	air.environment.background_mode=Environment.BG_COLOR
	air.environment.background_color=Color("35195c")
	add_child(air)
	var sun=piece("Himmel",sky)
	sun.position=Vector3(0,-4,-200)
	for i in 7: road.append(piece("Strasse"))
	for i in 28:
		var part=piece("Haus%d"%((i*3+int(i/5))%5))
		part.rotation.y=PI*(i%2)
		houses.append(part)
	rider=piece("Kurier")
	board=Control.new()
	board.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(board)
	board.draw.connect(write)
	show_world()

func piece(name,with=null):
	var part=MeshInstance3D.new()
	part.mesh=load(PATH+name+".res")
	part.material_override=with if with else paint
	part.extra_cull_margin=60.
	add_child(part)
	return part

func begin():
	for e in things: e.node.queue_free()
	things=[]
	mode="run"
	lane=0
	x=0.
	y=0.
	rise=0.
	speed=START
	way=0.
	score=0
	cups=0
	twice=0.
	since=9.
	next=34.
	free_lane=0
	note=""

func steer(side):
	if mode!="run" or lane+side<-1 or lane+side>1: return
	lane+=side
	since=0.

func hop():
	if mode=="run" and y<=0.: rise=HOP

func points(n,text=""):
	score=mini(9990,score+n*(2 if twice>0. else 1))
	if text:
		note=text
		note_time=.9

func put(kind,at_lane,z):
	var node=piece(kind)
	things.append({"kind":kind,"lane":at_lane,"z":z,"node":node,"seen":false})
	return things[-1]

# One row of traffic. A lane always stays open, or can be cleared with a jump.
func row():
	var z=-SEEN
	var was=free_lane
	free_lane=dice.randi_range(-1,1)
	var hard=clampf(way/900.,0.,1.)
	var low=dice.randf()<.3
	for k in [-1,0,1]:
		if k==free_lane:
			if low: put("Sperre",k,z)
			continue
		if dice.randf()<.45+.45*hard: put(["Taxi","Taxi","Laster","Tonnen","Sperre"][dice.randi_range(0,4)],k,z)
	var gold=dice.randf()<.07
	for i in 1 if gold else dice.randi_range(3,5):
		var drop=put("Bohne" if gold else "Becher",free_lane,z+(6.+i*2.6 if was==free_lane or i>1 else 5.))
		drop.height=.5
	if low: put("Becher",free_lane,z).height=1.75
	next=way+maxf(15.,speed*lerpf(1.25,.82,hard))

func step(dt):
	clock+=dt
	note_time-=dt
	flash=move_toward(flash,0.,dt*2.)
	if mode!="run": return
	since+=dt
	twice=maxf(0.,twice-dt)
	var before=way
	speed=minf(TOP,speed+dt*.34)
	way+=speed*dt
	if int(way/8.)>int(before/8.): points(10)
	x=move_toward(x,lane*LANE,dt*(11.+speed*.35))
	rise-=FALL*dt
	y=maxf(0.,y+rise*dt)
	if y<=0.: rise=maxf(rise,0.)
	if way>=next: row()
	for e in things.duplicate():
		e.z+=speed*dt
		var beside=absf(x-e.lane*LANE)
		if e.kind in ["Becher","Bohne"]:
			if absf(e.z)<.9 and beside<1. and absf(y+.5-e.height)<1.1:
				if e.kind=="Becher":
					cups+=1
					points(10)
					heard.append("click")
				else:
					twice=9.
					points(50,tr("Goldbohne, alles doppelt"))
					heard.append("sale")
				e.node.queue_free()
				things.erase(e)
				continue
		else:
			var shape=SHAPE[e.kind]
			if absf(e.z)<shape[0]+.55 and beside<1.15 and y<shape[1]:
				crash()
				return
			if !e.seen and e.z>shape[0]+.55:
				e.seen=true
				if since<.34 and beside<2.6: points(20,tr("Knapp!"))
		if e.z>9.:
			e.node.queue_free()
			things.erase(e)

func crash():
	mode="over"
	flash=1.
	heard.append("finish")

func show_world():
	var off=fposmod(way,20.)
	for i in road.size(): road[i].position=Vector3(0,0,10.-i*20.+off)
	# The houses wander back in pairs of ten metres and keep their faces.
	for i in houses.size():
		var z=fposmod(15.-int(i/2)*10.+way+130.,140.)-130.+10.
		houses[i].position=Vector3(6.7 if i%2==0 else -6.7,0,z)
	var turn=sin(way*.006)*.0011*minf(1.,way/120.)
	paint.set_shader_parameter("bend",Vector2(turn,-.00085))
	for e in things:
		var bob=.5+.1*sin(clock*4.+e.z) if e.kind in ["Becher","Bohne"] else 0.
		e.node.position=Vector3(e.lane*LANE,bob+e.get("height",0.)-.5*float(e.has("height")),e.z)
		if e.has("height"): e.node.rotation.y=clock*2.5
	var aside=lane*LANE-x
	rider.position=Vector3(x,y+.03*absf(sin(way*.9)),0)
	rider.rotation=Vector3(rise*.03 if y>0. else 0.,-aside*.13,-aside*.16)
	if mode=="over": rider.rotation=Vector3(0,.5,1.25)
	elif mode=="title": rider.rotation=Vector3(0,.55+.1*sin(clock*.7),0)
	var close=mode=="title"
	eye.position=Vector3(.9,1.5,3.9) if close else Vector3(x*.62,3.1+y*.25,5.9)
	eye.rotation=Vector3(.02,.16,0) if close else Vector3(-.2,0.,-aside*.012)
	sky.set_shader_parameter("bend",Vector2.ZERO)

# Called every frame while somebody sits in front of it.
func play(dt):
	step(dt)
	owed+=dt
	if owed<1./rate: return
	owed=fmod(owed,1./rate)
	picture()

func picture():
	show_world()
	board.queue_redraw()
	render_target_update_mode=SubViewport.UPDATE_ONCE

func line(text,at,high,tint,align=0):
	var font=preload("res://fonts/fredoka.ttf") if high>=40 else preload("res://fonts/nunito.ttf")
	var u=size.y/360.
	var px=maxi(9,roundi(high*u))
	var wide=font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x
	var p=Vector2(at.x-wide*align*.5,at.y*u)
	board.draw_string(font,p+Vector2(1.5,2)*u,text,HORIZONTAL_ALIGNMENT_LEFT,-1,px,Color(.1,.04,.2,.8))
	board.draw_string(font,p,text,HORIZONTAL_ALIGNMENT_LEFT,-1,px,tint)

func grouped(n):
	var text=str(n)
	return text.substr(0,text.length()-3)+"."+text.substr(text.length()-3) if n>999 else text

func standings():
	var rows=TABLE.duplicate()
	rows.append([tr("Du"),best])
	rows.sort_custom(func(a,b): return a[1]>b[1])
	return rows

func write():
	var w=float(size.x)
	var u=size.y/360.
	var gold=Color("ffd257")
	var pink=Color("ff6fb4")
	if mode=="run":
		line(grouped(score),Vector2(18*u,46),40,Color.WHITE)
		line(grouped(maxi(best,score)),Vector2(w-18*u,40),24,gold,2)
		if twice>0.: line("x2",Vector2(18*u,84),30,gold)
		if note_time>0.: line(note,Vector2(w*.5,112-16*note_time),26,pink,1)
		return
	board.draw_rect(Rect2(0,0,w,360*u),Color(.09,.03,.2,.34 if mode=="title" else .6))
	var narrow=w/u<520.
	var left=w*.5 if !narrow else w*.94
	if mode=="title":
		line("Kiezkurier",Vector2(22*u,70),50 if !narrow else 40,pink)
		line(tr("Kaffee ausliefern, bevor er kalt wird"),Vector2(24*u,100),18 if !narrow else 15,Color.WHITE)
	else:
		line(grouped(score),Vector2(22*u,78),60,gold if score>=best and score>0 else Color.WHITE)
		line(tr("Neuer Rekord") if score>=best and score>0 else tr("Kaffee verschüttet"),Vector2(24*u,110),22,pink)
	if !narrow or mode=="over":
		var rows=standings()
		for i in rows.size():
			var me=rows[i][0]==tr("Du")
			var top=(118 if !narrow else 150)+i*30
			line("%d   %s"%[i+1,rows[i][0]],Vector2(w-250*u,top),21,gold if me else Color.WHITE)
			line(grouped(rows[i][1]),Vector2(w-22*u,top),21,gold if me else Color.WHITE,2)
	line(hint,Vector2(22*u,338),18 if !narrow else 15,Color.WHITE)
