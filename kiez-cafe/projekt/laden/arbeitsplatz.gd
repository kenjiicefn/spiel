extends RefCounted
const INK="18232a"
const SILVER="b4c1be"
const MINT="77e6ba"
const MILK="fff3d8"
var balance
var sales
var clock
var status
var bars=[]
var last=[]
var award
var plaque
var cup_finish
const METALS=["bb7144","bbc7cd","f2be58"]

func trophy(parent):
	award=Node3D.new()
	parent.add_child(award)
	award.position=Vector3(-.54,0,.06)
	award.rotation.y=.27
	var m=preload("res://produkte/barista.gd").new(award)
	var a=preload("res://kern/crafts.gd").new(award,true)
	m.casing(Vector3(0,.026,0),Vector3(.191,.052,.171),.01,"1c272a",.14)
	m.casing(Vector3(0,.053,0),Vector3(.176,.007,.155),.003,"b38354",.61)
	m.casing(Vector3(0,.026,.086),Vector3(.158,.033,.004),.001,"865331",.47)
	plaque=label(award,"",Vector3(0,.026,.089),.016)
	var cup=m.turn(Vector3.ZERO,[[0,57],[68,57],[71,61],[68,66],[30,71],[16,85],[11,115],[21,129],[44,136],[60,155],[74,201],[76,219],[73,224],[68,221],[65,200],[52,162],[32,148],[0,143]],METALS[0],.73)
	cup_finish=cup.material_override
	m.turn(Vector3.ZERO,[[0,207],[68,207],[68,211],[0,211]],"6b3724")
	for j in 17:
		var angle=j*TAU/17
		a.shape("ball",Vector3(.034*sin(angle),.212,.034*cos(angle)),Vector3(.023,.002,.009),"fff0c8",Vector3(0,angle+.6,0))
	for side in [-1,1]:
		var last_point=Vector3(.071*side,.211,0)
		for j in 14:
			var t=(j+1)*PI/14.
			var tip=Vector3(side*(.061+.01*cos(t)+.038*sin(t)),.18+.031*cos(t),0)
			a.rod(last_point,tip,.01,"daa756")
			last_point=tip
	a.finish()
	award.hide()

func refresh_award(s,demo):
	var wins=s.get("goal_wins",0)
	var tier=3 if wins>=15 else (2 if wins>=5 else int(wins>0))
	if demo and s.get("mastery",0)==25: tier=3
	award.visible=tier>0
	if tier:
		cup_finish.albedo_color=Color(METALS[tier-1])
		plaque.text=["BRONZE","SILBER","GOLD"][tier-1]+"   /   KIEZ"


static func label(n,text,p,size,color=MILK):
	var l=Label3D.new()
	l.font=preload("res://fonts/nunito.ttf")
	l.font_size=64
	l.pixel_size=size/64.
	l.text=text
	l.position=p
	l.modulate=Color(color)
	l.outline_size=0
	l.visibility_range_end=6.
	n.add_child(l)
	return l

static func panel(a,x,y,w,h,color,z=.037):
	a.box(Vector3(x,y,z),Vector3(w,h,.002),color,Vector3.ZERO,true)

func build(c,x):
	var office=x>0
	var n=Node3D.new()
	c.add_child(n)
	n.position=Vector3(x,1.044,-1)
	n.rotation.y=PI
	var m=preload("res://produkte/barista.gd").new(n)
	var a=preload("res://kern/crafts.gd").new(n,true)
	m.casing(Vector3(0,.01,0),Vector3(.29,.019,.212),.009,SILVER,.64)
	m.casing(Vector3(0,.144,-.037),Vector3(.085,.264,.039),.014,SILVER,.66)
	m.casing(Vector3(0,.369,0),Vector3(.758,.448,.054),.022,INK,.32)
	m.casing(Vector3(0,.369,-.022),Vector3(.742,.43,.024),.011,SILVER,.51)
	for k in 38: a.box(Vector3(-.278+.015*k,.179,-.035),Vector3(.007,.017,.002),INK)
	a.ball(Vector3(.346,.157,.028),Vector3(.008,.003,.003),MINT,true)
	label(n,"K I E Z",Vector3(0,.159,.029),.012,SILVER)
	panel(a,0,.375,.733,.404,"102329",.029)
	panel(a,0,.533,.733,.09,"19373b",.032)
	label(n,"K I E Z    /    "+("STUDIO" if office else "KASSE"),Vector3(-.217,.533,.04),.024)
	if office:
		trophy(n)
		# Ribbed bias light on the display, with end caps and a brass swivel.
		m.casing(Vector3(0,.605,.024),Vector3(.456,.031,.048),.011,INK,.38)
		for side in [-1,1]:
			a.rod(Vector3(side*.23,.604,.024),Vector3(side*.197,.604,.024),.036,"cbad7d")
		a.rod(Vector3(0,.562,-.035),Vector3(0,.612,.018),.022,SILVER)
		a.box(Vector3(0,.59,.041),Vector3(.393,.006,.011),"fff2d6",Vector3.ZERO,true)
		var beam=OmniLight3D.new()
		beam.position=Vector3(0,.54,.2)
		beam.omni_range=.64
		beam.light_energy=.24
		beam.light_color=Color("ffedcc")
		n.add_child(beam)
		clock=label(n,"",Vector3(.231,.533,.04),.023,MINT)
		for j in 2:
			var u=-.171+j*.342
			panel(a,u,.398,.323,.127,"24464a")
			label(n,["Guthaben","Umsatz"][j],Vector3(u,.431,.041),.021,MINT)
		balance=label(n,"",Vector3(-.171,.382,.041),.041)
		sales=label(n,"",Vector3(.171,.382,.041),.041)
		for j in 4:
			var u=-.254+j*.17
			label(n,["Bohnen","Milch","Teig","Käse"][j],Vector3(u,.28,.041),.021)
			panel(a,u,.245,.144,.012,"345258")
			var bar=preload("res://kern/crafts.gd").new(n).box(Vector3(u,.245,.041),Vector3(.1,.012,.002),[MINT,"ffc676",MINT,"ffc676"][j],Vector3.ZERO,true)
			bars.append(bar)
		status=label(n,"",Vector3(0,.202,.04),.017,MINT)
	else:
		label(n,"BESTELLUNG",Vector3(.247,.534,.043),.02,MINT)
		c.register=label(n,"KASSE",Vector3(0,.342,.04),.034)
		panel(a,0,.205,.61,.006,MINT)
		panel(a,0,.385,.621,.272,"14282e",-.036)
	var back=label(n,"KIEZ",Vector3(0,.384,-.039),.037,MILK if !office else INK)
	back.rotation.y=PI
	back.visibility_range_end=16
	c.tabs.append(back)
	for j in 2:
		var old=Vector3(.02*j,.19,-.045)
		for k in 10:
			var t=(k+1)/10.
			var end=Vector3(.02*j+(.16-.37*j)*t,.012+.178*(1.-t)*(1.-t),-.045-.15*t)
			a.rod(old,end,.006,INK)
			old=end
	if office:
		m.casing(Vector3(.051,.003,.307),Vector3(.753,.006,.303),.002,"234340",.01)
		a.ball(Vector3(.314,.028,.31),Vector3(.087,.054,.139),INK)
		a.ball(Vector3(.314,.054,.296),Vector3(.013,.012,.027),SILVER)
		a.box(Vector3(.314,.05,.27),Vector3(.002,.003,.032),SILVER)
	keyboard(n,m,a)
	a.finish()

func keyboard(n,m,a):
	m.casing(Vector3(0,.018,.313),Vector3(.474,.024,.177),.011,SILVER,.57)
	m.casing(Vector3(0,.03,.313),Vector3(.465,.012,.169),.005,INK,.15)
	var rows=["ESC 1 2 3 4 5 6 7 8 9 0 ß ´ DEL","TAB Q W E R T Z U I O P Ü +","CAP A S D F G H J K L Ö Ä ENTER","SHIFT Y X C V B N M , . - SHIFT","STRG FN ALT SPACE ALT ← ↑ ↓ →"]
	var widths={"DEL":2.,"TAB":1.6,"CAP":1.8,"ENTER":2.1,"SHIFT":2.35,"SPACE":6.2,"STRG":1.5,"ALT":1.3}
	for j in rows.size():
		var keys=rows[j].split(" ")
		var total=0.
		for key in keys: total+=widths.get(key,1.)
		var left=-.224
		for key in keys:
			var width=.448*widths.get(key,1.)/total
			var p=Vector3(left+width*.5,.043,.251+.031*j)
			var special=key.length()>1 or j==4
			var tone="cc6329" if key=="ESC" else ("336258" if key=="ENTER" else ("36454b" if special else "e5dfcd"))
			a.box(p,Vector3(width-.003,.016,.027),tone)
			a.box(p+Vector3.UP*.008,Vector3(width-.006,.003,.023),tone)
			if key!="SPACE":
				var l=label(n,key,p+Vector3.UP*.0105,.008 if special else .012,MILK if special else INK)
				l.rotation.x=-PI/2
				l.visibility_range_end=2.3
			left+=width

func refresh(s,demo=false):
	var values=[s.money,s.sales,int(s.minute),s.day,s.open,s.pantry.duplicate(),s.get("goal_wins",0),s.get("mastery",0),demo]
	if values==last: return
	last=values
	refresh_award(s,demo)
	clock.text="Tag %d   /   %02d:%02d"%[s.day,int(s.minute/60),int(s.minute)%60]
	balance.text="%d €"%s.money
	sales.text="%d €"%s.sales
	status.text="GEÖFFNET     ·     E   /   BÜRO" if s.open else "GESCHLOSSEN     ·     E   /   BÜRO"
	for j in 4:
		var width=clampf(s.pantry[j]/20.,.01,1.)*.144
		bars[j].scale.x=width
		bars[j].position.x=-.326+.17*j+width*.5

# Fit the freestanding units once after placement or a furniture rebuild.
# The shared model has a rear-offset pedestal intended for a single display.
static func mount_terminals(extras):
	for holder in extras:
		if !holder.visible or holder.has_meta("stand_fitted") or !holder.get_child_count(): continue
		var art=holder.get_child(0)
		holder.set_meta("stand_fitted",true)
		if !art.has_node("Back/Order") or !art.has_node("Front/Order"): continue
		for part in art.get_children():
			if !(part is MeshInstance3D): continue
			var size=part.get_aabb().size
			if !size.is_equal_approx(Vector3(.243,1.15,.12)): continue
			# Keep the foot seated on the base, terminate inside the bottom bezel.
			part.position=Vector3(0,.419,0)
			part.scale.y=.756/size.y
			var model=preload("res://produkte/barista.gd").new(art)
			model.casing(Vector3(0,.756,0),Vector3(.302,.046,.128),.012,INK,.36)
			model.casing(Vector3(0,.067,0),Vector3(.315,.036,.184),.012,INK,.36)
			break
