extends RefCounted

const Fit=preload("res://ausbau/einbau.gd")
const Labeler=preload("res://laden/arbeitsplatz.gd")
const NAMES=["Kellerzugang","WC","Spiegel","Waschplatz","Wand & Boden","Beleuchtung"]
const STYLES=[
	["Kellerbad","Eichentür","Messingportal"],
	["Altbau-WC","Wand-WC","Premium-WC"],
	["Rechteck","Rundspiegel","Lichtkranz"],
	["Handbecken","Eichenkommode","Naturstein"],
	["Feinkeramik","Salbeifliesen","Schachbrett & Gold"],
	["Deckenlicht","Wandleuchten","Indirektes Licht"]]
const LOOKS=["ausbau/modelle/Kellertreppe.res","laden/keramik/WC%d.scn","ausbau/modelle/Badspiegel%d.res","ausbau/modelle/Badwasch%d.res","ausbau/modelle/Badraum%d.res","ausbau/modelle/Badlicht%d.res"]
const ENTRY=Vector2(-192.95,-16.03)
const EXIT=ENTRY
var stairs=preload("res://ausbau/keller.gd").new()
func landing(p): return stairs.allowed(p,self)
var room=Node3D.new()
var portal=Node3D.new()
var last=[]
var second=preload("res://ausbau/bad_tuer.gd").new()
var control=preload("res://ausbau/bad_tuer.gd").new()

static func level(i,t):
	return [24,30,54][t]+i*(3 if t<2 else 4) if i<5 else [24,45,70][t]

static func price(i,t):
	return [1200,820,2150][t]+i*130

static func eligible(g,i):
	var s=g.state
	var t=s.bath[i]
	return g.can_manage(4) and (t>0 or i==0) and t<3 and s.projects[0] and preload("res://ausbau/progress.gd").rank(s)>=level(i,t) and s.money>=price(i,t)

static func buy(g,i):
	if !eligible(g,i): return
	if !g.host:
		g.team_upgrade("bath",i)
		return
	var b=g.state.bath
	g.state.money-=price(i,b[i])
	if b[0]==0: b.fill(1)
	else: b[i]+=1
	g.save()
	g.screens.refresh()

static func page(u):
	var g=u.g
	var s=g.state
	u.shell("expand")
	u.header("Kellerbad","Teamtreppe im Lager · F öffnet die Tür. Jede vollständige Stufe bringt +1 € Trinkgeld je abgeräumtem Tisch.")
	u.tab("Zurück zum Ausbau",1040,146,295,49,"expand",u.INK)
	for i in 6:
		var t=s.bath[i]
		var x=94+i%3*424
		var y=251+floori(i/3.)*235
		u.box(x,y,404,214,u.PAPER)
		u.txt(NAMES[i]+"   ·   %d/3"%t,x+23,y+15,240,45,22)
		var desc=STYLES[i][t-1] if t else ("Inklusive WC und Ausstattung" if i==0 else "Im Grundpaket enthalten")
		if t in [1,2]: desc+="  →  "+STYLES[i][t]
		u.txt(desc,x+23,y+58,238,72,17,u.SOFT,0,true)
		# What the next step brings, at the end what stands there.
		u.box(x+272,y+14,118,116,"e4ede7",12)
		u.Preview.model(u,LOOKS[i]%mini(3,t+1) if i else LOOKS[0],x+276,y+16,110,112)
		var caption="Voll ausgebaut"
		if t<3: caption="Level %d   ·   %d €"%[level(i,t),price(i,t)]
		if !t and i: caption="Zuerst Kellerzugang"
		elif !s.projects[0]: caption="Regallager benötigt"
		u.btn(caption,x+23,y+140,358,50,buy.bind(g,i),u.GREEN,19,!eligible(g,i) or (!t and i!=0))

func build(c):
	stairs.build(c)
	second.name="TeamBadtuer"
	second.game=c.get_parent()
	second.field="team_bath_open"
	second.gate=Vector2(-190.35,-15.10)
	c.add_child(second)
	var frame=Node3D.new()
	c.add_child(frame)
	frame.position=Vector3(9.63,-5,-15.10)
	frame.rotation.y=-PI/2
	frame.scale=Vector3(.84,1.,1.)
	door(frame,3,"TEAM · WC",second)
	control.name="KellerTuer"
	control.game=c.get_parent()
	c.add_child(control)
	c.add_child(room)
	c.add_child(portal)
	room.position=Vector3(7.05,-5,-18.04)
	portal.position=Vector3(7.05,-5,-15.99)
	portal.rotation.y=0

func refresh(b):
	if b==last: return
	last=b.duplicate()
	control.leaves.clear()
	for n in [room,portal]:
		n.visible=b[0]>0
		for child in n.get_children(): child.free()
	stairs.closed.visible=!room.visible
	stairs.opened.visible=room.visible
	stairs.separate.call_deferred(self)
	if !room.visible: return
	door(portal,b[0],"KELLERBAD",control)
	var exit=Node3D.new()
	room.add_child(exit)
	exit.position=Vector3(0,0,1.95)
	exit.rotation.y=PI
	Labeler.label(exit,"ZUR TREPPE",Vector3(0,2.62,.02),.1)
	# Wall and floor, wash place, mirror frame and lights in three levels each.
	for part in [["Badraum",4],["Badwasch",3],["Badspiegel",2],["Badlicht",5]]: Fit.put(room,part[0]+str(b[part[1]]))
	preload("res://laden/sanitaer.gd").build(room,b[1])
	mirror(b[2])
	var light=OmniLight3D.new()
	room.add_child(light)
	light.position=Vector3(0,2.43,.2)
	light.omni_range=6
	light.light_energy=1.35+.32*b[5]

func door(n,t,title,controller):
	var frame=preload("res://ausbau/kuechentechnik/ZargeMessing.scn") if t==3 else preload("res://ausbau/kuechentechnik/ZargeStahl.scn")
	var pull=preload("res://ausbau/kuechentechnik/WCGriffMessing.scn") if t==3 else preload("res://ausbau/kuechentechnik/WCGriffStahl.scn")
	n.add_child(frame.instantiate())

	var panel=[preload("res://ausbau/kuechentechnik/WCBlatt1.scn"),preload("res://ausbau/kuechentechnik/WCBlatt2.scn"),preload("res://ausbau/kuechentechnik/WCBlatt3.scn")][t-1]
	for d in [-1,1]:
		# Two independent tracks keep the opened leaves within the jamb recess.
		for track in 2:
			var leaf=Node3D.new()
			n.add_child(leaf)
			leaf.set_meta("side",d)
			leaf.set_meta("closed",.1615+track*.323)
			leaf.position=Vector3(.819*d,0,.241-track*.086)
			controller.leaves.append(leaf)
			leaf.add_child(panel.instantiate())
			if !track:
				var handle=pull.instantiate()
				leaf.add_child(handle)
				handle.position.x=-.085*d
	Fit.put(n,"Tuerleiste")
	controller.apply_pose()
	Labeler.label(n,title,Vector3(0,2.43,.215),.119)

# A small off-axis view through the mirror plane. The near plane excludes
# the wall behind the glass. Layer 20 keeps the glass out of its own view.
var view: SubViewport
var eye: Camera3D
var glass: MeshInstance3D
func mirror(t):
	if DisplayServer.get_name()=="headless": return
	view=SubViewport.new()
	view.size=Vector2i(384,384)
	view.render_target_update_mode=SubViewport.UPDATE_DISABLED
	room.add_child(view)
	eye=Camera3D.new()
	view.add_child(eye)
	eye.rotation.y=PI
	eye.set_cull_mask_value(20,false)
	glass=Fit.put(room,"Spiegelglas",Vector3(-.96,1.81,-1.85))
	glass.scale=Vector3(1.04,1.04 if t>1 else .8,1)
	glass.layers=1<<19
	var mat=ShaderMaterial.new()
	mat.shader=preload("res://spiegel.gdshader")
	mat.set_shader_parameter("reflection",view.get_texture())
	mat.set_shader_parameter("round_edge",t>1)
	glass.material_override=mat

func reflect_room(p):
	if !room.visible or !is_instance_valid(view): return
	if p.y> -2 or p.z<room.position.z-1.7 or p.z>room.position.z+2.6:
		view.render_target_update_mode=SubViewport.UPDATE_DISABLED
		return
	var diff=p-glass.global_position
	eye.global_position=p-Vector3.BACK*2.*diff.z
	view.size=Vector2i(384,384 if last[2]>1 else 295)
	eye.keep_aspect=Camera3D.KEEP_WIDTH
	eye.set_frustum(1.04,Vector2(diff.x,-diff.y),diff.z,11.)
	view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
