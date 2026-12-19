extends RefCounted
const Craft=preload("res://crafts.gd")
const STEEL="b4c1be"
const GOLD="cb9351"
const DARK="242e31"

static func glass(n,p,size):
	var pane=MeshInstance3D.new()
	pane.mesh=BoxMesh.new()
	pane.mesh.size=size
	var m=StandardMaterial3D.new()
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color=Color(.52,.77,.82,.16)
	m.roughness=.09
	m.metallic=.35
	pane.material_override=m
	pane.position=p
	pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	n.add_child(pane)

static func fittings(n,a,p,i):
	var m=preload("res://barista.gd").new(n)
	m.casing(p+Vector3.UP*.096,Vector3(1.14,.187,.745),.037,DARK,.38)
	m.casing(p+Vector3(0,.098,.387),Vector3(.51,.119,.026),.012,"101b20",.2)
	for x in [-.43,-.29]:
		var centre=p+Vector3(x,.09,.43)
		m.turn(centre,[[0,0],[44,0],[47,5],[45,16],[39,21],[0,21]],STEEL,.72,Vector3(PI/2,0,0))
		a.box(centre+Vector3(.009,.021,.022),Vector3(.006,.026,.004),DARK,Vector3(0,0,-.4))
		for k in range(-4,5):
			var angle=k*.46
			a.box(centre+Vector3(.057*sin(angle),.057*cos(angle),-.046),Vector3(.004,.01,.004),STEEL,Vector3(0,0,-angle))
	for d in [-1,1]:
		for z in [-.27,.27]:
			a.shape("tube",p+Vector3(d*.53,-.966,z),Vector3(.083,.068,.083),STEEL)
		for y in [-.79,-.26]:
			a.ball(p+Vector3(d*.56,y,.442),Vector3(.021,.021,.013),STEEL)
		for k in 6:
			a.box(p+Vector3(d*(.14+k*.066),-.73,.442),Vector3(.042,.013,.008),DARK)
	if i==0:
		glass(n,p+Vector3(0,.57,.505),Vector3(1.055,.548,.008))
		for d in [-1,1]:
			a.box(p+Vector3(.528*d,.57,.45),Vector3(.022,.56,.127),STEEL)
			a.box(p+Vector3(.46*d,.89,.48),Vector3(.042,.045,.18),DARK)
		a.shape("tube",p+Vector3(0,.89,.561),Vector3(.046,1.04,.046),STEEL,Vector3(0,0,PI/2))
		for k in 12: a.box(p+Vector3(-.44+k*.08,.96,.389),Vector3(.055,.014,.006),DARK)
	elif i==2:
		for x in [-.27,0,.27]:
			a.rod(p+Vector3(x,.84,.325),p+Vector3(x,1.078,.41),.026,STEEL)
			a.ball(p+Vector3(x,1.08,.41),Vector3.ONE*.065,DARK)
			a.shape("tube",p+Vector3(x,.596,.23),Vector3(.118,.032,.118),GOLD)
	elif i==3:
		a.shape("tube",p+Vector3(.59,.55,-.09),Vector3(.21,.045,.21),DARK,Vector3(0,0,PI/2))
		a.rod(p+Vector3(.59,.55,-.09),p+Vector3(.59,.42,.13),.04,STEEL)
		a.rod(p+Vector3(.59,.42,.13),p+Vector3(.68,.42,.13),.052,GOLD)
		for k in 13: a.rod(p+Vector3(-.39+.065*k,.705,-.28),p+Vector3(-.39+.065*k,.705,.07),.01,STEEL)
	elif i==4:
		for x in [-.27,.27]:
			m.turn(p+Vector3(x,.17,.12),[[0,0],[97,0],[101,16],[127,457],[131,461],[129,469],[122,469],[117,450],[90,28],[0,28]],STEEL,.74)
			a.shape("tube",p+Vector3(x,.98,.306),Vector3(.045,.044,.045),GOLD,Vector3(PI/2,0,0))
			a.rod(p+Vector3(x+.09,.55,.12),p+Vector3(x+.181,.55,.12),.028,STEEL)
			a.rod(p+Vector3(x+.181,.55,.12),p+Vector3(x+.181,.32,.12),.028,STEEL)
			a.rod(p+Vector3(x+.181,.32,.12),p+Vector3(x+.09,.32,.12),.028,STEEL)

static func lid(n,p,i):
	var hinge=Node3D.new()
	n.add_child(hinge)
	hinge.position=p+Vector3(0,.36,-.31)
	var a=Craft.new(hinge,true)
	a.box(Vector3(0,0,.33),Vector3(1,.08,.66),DARK)
	for j in 14:
		a.box(Vector3(-.46+j*.07,-.05,.33),Vector3(.019,.024,.62),STEEL)
	if i==1:
		for j in 10: a.box(Vector3(0,-.05,.03+j*.066),Vector3(.97,.022,.018),STEEL)
	for d in [-1,1]:
		a.rod(Vector3(d*.39,.006,.6),Vector3(d*.39,.084,.74),.031,STEEL)
		a.shape("tube",Vector3(.46*d,-.07,0),Vector3(.16,.06,.16),STEEL,Vector3(0,0,PI/2))
	a.rod(Vector3(-.41,.084,.74),Vector3(.41,.084,.74),.062,DARK)
	a.finish()
	return hinge
