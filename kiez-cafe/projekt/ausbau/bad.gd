extends RefCounted

const Craft=preload("res://kern/crafts.gd")
const Labeler=preload("res://laden/arbeitsplatz.gd")
const NAMES=["Kellerzugang","WC","Spiegel","Waschplatz","Wand & Boden","Beleuchtung"]
const STYLES=[
	["Kellerbad","Eichentür","Messingportal"],
	["Altbau-WC","Wand-WC","Premium-WC"],
	["Rechteck","Rundspiegel","Lichtkranz"],
	["Handbecken","Eichenkommode","Naturstein"],
	["Feinkeramik","Salbeifliesen","Schachbrett & Gold"],
	["Deckenlicht","Wandleuchten","Indirektes Licht"]]
const ENTRY=Vector2(-192.95,-16.03)
const EXIT=ENTRY
var stairs=preload("res://ausbau/keller.gd").new()
func landing(p): return stairs.allowed(p,self)
const WHITE="f8f2e7"
const BRASS="dbab63"
const DARK="193537"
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
		u.txt(NAMES[i]+"   ·   %d/3"%t,x+23,y+15,360,45,24)
		var desc=STYLES[i][t-1] if t else ("Inklusive WC und Ausstattung" if i==0 else "Im Grundpaket enthalten")
		if t in [1,2]: desc+="  →  "+STYLES[i][t]
		u.txt(desc,x+23,y+63,360,63,18,u.SOFT,0,true)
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
	if !room.visible: return
	door(portal,b[0],"KELLERBAD",control)
	var exit=Node3D.new()
	room.add_child(exit)
	exit.position=Vector3(0,0,1.95)
	exit.rotation.y=PI
	Labeler.label(exit,"ZUR TREPPE",Vector3(0,2.44,.14),.12)
	var a=Craft.new(room,true)
	var m=preload("res://produkte/barista.gd").new(room)
	var tile=["b8bbb4","739887","215755"][b[4]-1]
	a.box(Vector3(0,-.08,0),Vector3(5,.12,4),"938778")
	a.box(Vector3(0,2.88,0),Vector3(5,.16,4),WHITE)
	for d in [-1,1]:
		a.box(Vector3(2.5*d,1.4,0),Vector3(.1,2.8,4),tile)
		a.box(Vector3(1.6*d,1.4,2.04),Vector3(1.8,2.8,.08),"e4d7bf")
	a.box(Vector3(0,1.4,-2.04),Vector3(5,2.8,.08),"e4d7bf")
	a.box(Vector3(0,2.6,2.04),Vector3(1.4,.4,.08),"e4d7bf")
	for i in 10:
		for j in 8:
			a.box(Vector3(-2.25+i*.5,-.011,-1.75+j*.5),Vector3(.494,.022,.494),["b7ab96","cbbda9"][(i+j)%2] if b[4]<3 else ["344747","d4c8ad"][(i+j)%2])
	for i in 20:
		for j in 7:
			a.box(Vector3(-2.375+.25*i,.2+.4*j,-1.986),Vector3(.244,.393,.029),tile)
	for y in [.08,2.67]:
		a.box(Vector3(0,y,-1.94),Vector3(4.92,.045,.045),BRASS if b[4]==3 else DARK)
	if b[4]==1:
		for i in 5:
			var q=Vector3(-2.2+i*.936,2.44-.293*(i%3),-1.965)
			for k in 6:
				var end=q+Vector3(.048 if k%2 else -.033,-.074,0)
				a.rod(q,end,.006,"665944")
				q=end
		for i in 20:
			var h=.13+sin(i*4.4)*.105
			a.box(Vector3(-2.28+.238*i,h*.5+.11,-1.968),Vector3(.019,h,.005),"928b70")
	elif b[4]==3:
		for d in [-1,1]:
			for i in 10:
				for j in 7:
					a.box(Vector3(d*2.444,.2+.4*j,-1.8+.4*i),Vector3(.023,.393,.392),"184542" if (i+j)%2 else "1b4946")
			for y in [.08,2.67]:
				a.box(Vector3(d*2.419,y,0),Vector3(.034,.045,4),BRASS)
	preload("res://laden/sanitaer.gd").build(room,b[1])
	mirror(b[2])
	var sink=b[3]
	var x=-.96
	var hardware=["766c56","afbfbe",BRASS][sink-1]
	if sink==1:
		a.rod(Vector3(x,.81,-1.52),Vector3(x,.365,-1.52),.083,hardware)
		a.rod(Vector3(x,.365,-1.52),Vector3(x,.365,-1.99),.083,hardware)
		for y in [.39,.654,.731]: a.shape("tube",Vector3(x,y,-1.52),Vector3(.114,.049,.114),"975f39")
		for d in [-1,1]:
			a.rod(Vector3(x+.44*d,.374,-1.97),Vector3(x+.44*d,.802,-1.273),.036,hardware)
			a.box(Vector3(x+.44*d,.781,-1.583),Vector3(.054,.045,.741),hardware)
	else:
		a.box(Vector3(x,.47,-1.597),Vector3(1.63,.67,.61),"a26a43")
		for i in 24: a.box(Vector3(x-.75+.065*i,.48,-1.28),Vector3(.051,.604,.042),"bd8552")
		for d in [-1,1]: a.box(Vector3(x+d*.4,.65,-1.247),Vector3(.257,.025,.04),BRASS)
	m.casing(Vector3(x,.837,-1.579),Vector3(1.82,.094,.743),.034,DARK if sink==3 else WHITE,0.)
	m.turn(Vector3(x,.881,-1.52),[[0,0],[184,0],[275,132],[276,153],[253,153],[165,28],[0,28]],WHITE)
	a.shape("tube",Vector3(x,.912,-1.52),Vector3(.067,.009,.067),DARK)
	a.rod(Vector3(x,.88,-1.842),Vector3(x,1.21,-1.842),.041,hardware)
	a.rod(Vector3(x,1.19,-1.842),Vector3(x,1.19,-1.572),.041,hardware)
	m.turn(Vector3(x+.56,.88,-1.62),[[0,0],[62,0],[62,140],[25,179],[25,211],[0,211]],tile)
	a.box(Vector3(x+.53,1.1,-1.62),Vector3(.115,.023,.032),hardware)
	for i in sink: m.casing(Vector3(x-.565,.926+i*.083,-1.51),Vector3(.4,.083,.32),.036,WHITE if i%2 else tile,0.)
	if sink==3:
		a.box(Vector3(x,.132,-1.325),Vector3(1.54,.02,.08),"ffcf81",Vector3.ZERO,true)
		for i in 3:
			a.box(Vector3(x-.565,.926+i*.083,-1.347),Vector3(.355,.009,.006),BRASS)
		a.rod(Vector3(x+.09,1.03,-1.844),Vector3(x+.09,1.135,-1.844),.019,BRASS)
		a.rod(Vector3(x,1.03,-1.844),Vector3(x+.09,1.03,-1.844),.03,BRASS)
	for i in 2:
		var size=1.13-.09*i
		var q=Vector3(x,1.81,-1.913+.036*i)
		var col="afced2" if i else ["716750","abbcbd",BRASS][b[2]-1]
		if b[2]==1: a.box(q,Vector3(size,.89-.09*i,.037),col)
		else: a.shape("tube",q,Vector3(size,.041,size),col,Vector3(PI/2,0,0),b[2]==3 and !i)
	for d in [-1,1]:
		a.shape("tube",Vector3(d,2.77,0),Vector3(.41,.069,.41),WHITE,Vector3.ZERO,true)
		if b[5]>=2:
			a.box(Vector3(x+d*.806,1.8,-1.907),Vector3(.09,.62,.112),BRASS)
			a.rod(Vector3(x+d*.806,1.57,-1.83),Vector3(x+d*.806,2.03,-1.83),.06,WHITE,true)
		if b[5]==3: a.box(Vector3(d*2.39,2.68,0),Vector3(.08,.047,4),"ffdfaa",Vector3.ZERO,true)
	a.finish()
	var light=OmniLight3D.new()
	room.add_child(light)
	light.position=Vector3(0,2.43,.2)
	light.omni_range=6
	light.light_energy=1.35+.32*b[5]

func door(n,t,title,controller):
	var a=Craft.new(n,true)
	var rail=BRASS if t==3 else "666964"

	for j in 6:
		a.box(Vector3(0,.045+j*.102,.091),Vector3(1.28-j*.119,.018,.012),"554d40" if j%2 else "75664e")
	for d in [-1,1]:
		a.box(Vector3(.707*d,1.16,.086),Vector3(.09,2.32,.058),rail)
		# Two independent tracks keep the opened leaves within the jamb recess.
		for track in 2:
			var leaf=Node3D.new()
			n.add_child(leaf)
			leaf.set_meta("side",d)
			leaf.set_meta("closed",.1615+track*.323)
			leaf.position=Vector3(.819*d,0,.241-track*.086)
			controller.leaves.append(leaf)
			var slab=Craft.new(leaf,true)
			slab.box(Vector3(0,1.15,0),Vector3(.323,2.28,.046),DARK)
			if t>1:
				for i in 4: slab.box(Vector3(-.119+i*.079,1.15,.027),Vector3(.074,2.23,.017),"956042")
			slab.box(Vector3(-.154*d,1.15,.039),Vector3(.012,2.27,.012),rail)
			if !track:
				for y in [.87,1.26]: slab.rod(Vector3(-.085*d,y,.032),Vector3(-.085*d,y,.09),.026,rail)
				slab.rod(Vector3(-.085*d,.87,.09),Vector3(-.085*d,1.26,.09),.032,BRASS)
			slab.finish()
	a.box(Vector3(0,2.43,.134),Vector3(1.52,.265,.14),DARK)
	a.box(Vector3(0,2.293,.17),Vector3(1.38,.016,.044),"ffe0a2",Vector3.ZERO,true)
	Labeler.label(n,title,Vector3(0,2.43,.215),.119)
	a.finish()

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
	glass=MeshInstance3D.new()
	glass.mesh=QuadMesh.new()
	glass.mesh.size=Vector2(1.04,1.04 if t>1 else .8)
	glass.position=Vector3(-.96,1.81,-1.85)
	glass.layers=1<<19
	var mat=ShaderMaterial.new()
	mat.shader=preload("res://spiegel.gdshader")
	mat.set_shader_parameter("reflection",view.get_texture())
	mat.set_shader_parameter("round_edge",t>1)
	glass.material_override=mat
	room.add_child(glass)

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
