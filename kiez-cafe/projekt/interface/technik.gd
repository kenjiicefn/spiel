extends RefCounted
const Plan=preload("res://ausbau/ausbau.gd")
const Craft=preload("res://kern/crafts.gd")
const MAX_CAM=8
const CAMERA=125
const GATE=320
var selected=0
var signature=""
var models
var leds=[]
var alarm=false

func cameras(s):
	return s.get("cctv",[[Vector2(0,4.9),0.,-.48],[Vector2(3,-7.),PI,-.75]])

func permitted(g):
	return g.host or g.allowed_role(g.multiplayer.get_unique_id(),4)

func site(g,p):
	if Plan.Stairs.inside(p) or !g.city.allowed(p): return false
	# Ceiling areas only. Exclude toilets, streets and the private team room.
	return (p.x> -5.55 and p.x<11.55 and p.y> -4.55 and p.y<5.68) or (p.x>.4 and p.x<5.55 and p.y< -5.4 and p.y> -21.7) or (p.x> -8.7 and p.x<-.42 and p.y< -5.6 and p.y> -14.) or (p.x>90 and p.x<112 and p.y> -4.4 and p.y<5.8)

func available(g,index,p=null):
	if p==null: p=g.pos
	if !site(g,p): return false
	var list=cameras(g.state)
	for j in list.size():
		if j!=index and list[j]!=null and list[j][0].distance_to(p)<.5: return false
	return true

func change(u,op):
	var g=u.g
	if !permitted(g) or !g.playing or g.lesson.active or g.page!="technik": return
	if !g.host:
		if g.has_method("request_camera"): g.request_camera.rpc_id(1,op,selected,g.pitch)
		return
	apply_change(g,op,selected,g.pos,g.yaw,g.pitch)
	if op=="buy": selected=cameras(g.state).size()-1
	u.refresh()

func apply_change(g,op,index,p,angle,tilt):
	if !g.host or index<0 or op not in ["buy","gate","mount","remove","left","right","up","down"]: return
	var s=g.state
	var list=cameras(s).duplicate(true)
	if index>=list.size(): return
	var item=list[index]
	if op in ["buy","gate"]:
		var price=CAMERA if op=="buy" else GATE
		if s.money<price: return
		if op=="buy":
			if list.size()>=MAX_CAM: return
			index=list.size()
			list.append(null)
		else:
			if s.get("exit_scan",false): return
			s.exit_scan=true
		g.biz.charge(s,price)
	elif op=="mount":
		if !available(g,index,p): return
		list[index]=[p,angle,clampf(tilt,-1.45,-.08)]
	elif item!=null:
		match op:
			"remove": list[index]=null
			"left","right": item[1]=wrapf(item[1]+deg_to_rad(15 if op=="left" else -15),-PI,PI)
			"up","down": item[2]=clampf(item[2]+deg_to_rad(10 if op=="up" else -10),-1.45,-.08)
	s.cctv=list
	g.save()


func choose(u,i):
	selected=i
	u.refresh()

func display(u,item,x,y,w,h):
	u.box(x,y,w,h,u.INK)
	if item==null:
		u.txt("Nicht montiert",x,y+h/2-20,w,40,20,u.PAPER,1)
		return
	var frame=SubViewportContainer.new()
	u.g.panel.add_child(frame)
	frame.position=Vector2(x,y)
	frame.size=Vector2(w,h)
	frame.mouse_filter=Control.MOUSE_FILTER_IGNORE
	frame.stretch=true
	var feed=SubViewport.new()
	frame.add_child(feed)
	feed.world_3d=u.g.get_viewport().world_3d
	feed.render_target_update_mode=SubViewport.UPDATE_WHEN_VISIBLE
	var cam=Camera3D.new()
	feed.add_child(cam)
	cam.fov=67
	cam.far=28.
	cam.rotation=Vector3(item[2],item[1],0)
	cam.position=Plan.world(item[0])+Vector3.UP*3.04-cam.basis.z*.24
	cam.current=true

func page(u):
	var g=u.g
	if !permitted(g):
		g.resume()
		return
	var s=g.state
	var list=cameras(s)
	selected=clampi(selected,0,list.size()-1)
	var item=list[selected]
	var locked=!permitted(g)
	u.work.shell(u,"technik")
	for i in list.size():
		u.btn("CAM %02d"%[i+1],106+i*100,145,92,42,choose.bind(u,i),u.GREEN if i==selected else u.PAPER,16)
	display(u,item,106,202,786,394)
	u.txt("Kamera %02d   ·   "%[selected+1]+("Im Inventar" if item==null else "Drehung %d°   /   Neigung %d°"%[roundi(rad_to_deg(item[1])),roundi(rad_to_deg(item[2]))]),106,603,780,38,19)
	for i in 4:
		u.btn(["Links","Rechts","Höher","Tiefer"][i],106+i*153,652,143,49,change.bind(u,["left","right","up","down"][i]),u.INK,17,locked or item==null)
	u.btn("Abnehmen",718,652,174,49,change.bind(u,"remove"),u.PAPER,17,locked or item==null)
	u.box(920,145,410,573,u.PAPER,12)
	u.txt("Deckenkameras   %d / 8"%list.size(),943,165,365,45,23)
	u.btn("Kamera kaufen   ·   125 €",943,222,364,50,change.bind(u,"buy"),u.GREEN,18,locked or !g.can_manage(1) or list.size()>=MAX_CAM or s.money<CAMERA)
	u.txt("Zum Montageort gehen, Blick ausrichten und T drücken. Dann die Kamera auswählen.",943,284,361,96,17,u.SOFT,0,true)
	var ok=available(g,selected)
	u.btn("Hier montieren" if ok else "Montageort ungeeignet",943,388,364,50,change.bind(u,"mount"),u.INK,17,locked or !ok)
	u.txt("Ausgangsscanner",943,461,368,41,23)
	var active=s.get("exit_scan",false)
	u.txt("Erkennt unbezahlte Ware am Ausgang. Alex kann im Dienst eingreifen.",943,507,358,74,17,u.SOFT,0,true)
	u.btn("Aktiv   ·   %d Alarme"%s.get("scan_count",0) if active else "Einbauen   ·   320 €",943,596,364,50,change.bind(u,"gate"),u.GREEN,18,locked or !g.can_manage(1) or active or s.money<GATE)
	u.txt("Nur der Host kann umbauen." if locked else "Protokoll am Team-PC",943,659,360,37,17,u.SOFT)

func sync(g):
	var s=g.state
	var list=cameras(s)
	var scan=s.get("exit_scan",false)
	var office=g.city.wing.store.visible
	var key=str([list,scan,office])
	var alert=scan and s.get("scan_until",-1.)>s.time
	if key!=signature or !is_instance_valid(models):
		signature=key
		if is_instance_valid(models): models.queue_free()
		models=Node3D.new()
		g.add_child(models)
		leds.clear()
		for item in list:
			if item!=null: mount(item)
		if scan: scanner()
		if office: recorder(list,scan)
		alarm=!alert
	if alarm!=alert:
		alarm=alert
		for i in leds.size(): leds[i].visible=(i%2==int(alert))

func mount(item):
	var base=Node3D.new()
	models.add_child(base)
	base.position=Plan.world(item[0])+Vector3.UP*3.04
	var a=Craft.new(base,true)
	var top=.67 if item[0].x>90 else (.88 if item[0].y> -5. else .47)
	a.rod(Vector3(0,top-.07,0),Vector3(0,top,0),.12,"263639")
	a.rod(Vector3(0,.015,0),Vector3(0,top,0),.042,"b7bebe")
	a.ball(Vector3.ZERO,Vector3.ONE*.15,"343e43")
	a.finish()
	var head=Node3D.new()
	base.add_child(head)
	head.rotation=Vector3(item[2],item[1],0)
	var b=Craft.new(head,true)
	b.box(Vector3.ZERO,Vector3(.228,.18,.295),"e9e9df")
	b.box(Vector3(0,0,-.149),Vector3(.208,.165,.025),"17252c")
	for i in 3:
		b.rod(Vector3(0,0,-.15-i*.016),Vector3(0,0,-.17-i*.016),[.068,.054,.039][i],["b58951","142126","34668b"][i])
	b.ball(Vector3(.078,.05,-.165),Vector3.ONE*.017,"64ffc1",true)
	b.finish()

func scanner():
	var a=Craft.new(models,true)
	for side in [-1,1]:
		var x=side*1.04
		a.box(Vector3(x,.065,5.55),Vector3(.24,.13,.62),"25353a")
		for z in [5.35,5.75]:
			a.box(Vector3(x,.9,z),Vector3(.091,1.67,.082),"c3cace")
			a.box(Vector3(x,.88,z+.044),Vector3(.046,1.45,.012),"25353a")
		for y in [.24,.43,1.38,1.61]:
			a.box(Vector3(x,y,5.55),Vector3(.067,.041,.44),"bb914e")
		for i in 2:
			var bar=Node3D.new()
			models.add_child(bar)
			leds.append(bar)
			Craft.new(bar).box(Vector3(x,1.75,5.55),Vector3(.114,.077,.5),["49efb0","ff4535"][i],Vector3.ZERO,true)
	a.finish()

func recorder(list,scan):
	# A wall-mounted network recorder above the safe. One channel per camera.
	var a=Craft.new(models,true)
	a.box(Vector3(10.21,2.2,-14.12),Vector3(1.13,.77,.34),"1b2c33")
	for x in [9.69,10.73]:
		a.box(Vector3(x,2.2,-13.935),Vector3(.048,.76,.038),"bd945b")
		for y in [1.9,2.5]:
			a.ball(Vector3(x,y,-13.913),Vector3.ONE*.025,"c4cbd0")
	for row in 3:
		a.box(Vector3(10.21,2.02+row*.19,-13.935),Vector3(.95,.163,.052),"415057")
		for n in 12:
			a.box(Vector3(9.8+n*.027,2.02+row*.19,-13.905),Vector3(.012,.091,.012),"17232a")
	for i in MAX_CAM:
		var x=10.21+i*.054
		var active=i<list.size() and list[i]!=null
		a.box(Vector3(x,2.4,-13.9),Vector3(.039,.039,.011),"53f4b4" if active else "1b2c33",Vector3.ZERO,active)
		a.box(Vector3(x,2.21,-13.9),Vector3(.04,.052,.014),"17232a")
		if active:
			a.rod(Vector3(x,2.21,-13.89),Vector3(x,2.03,-13.84),.013,"d9a85d")
			a.rod(Vector3(x,2.03,-13.84),Vector3(x,1.98,-13.92),.013,"d9a85d")
	a.box(Vector3(10.21,2.56,-13.93),Vector3(.92,.018,.02),"54edd3" if scan else "a88a53",Vector3.ZERO,scan)
	a.finish()
