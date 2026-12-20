extends RefCounted
const INK="18232a"
const SILVER="b4c1be"
const MINT="77e6ba"
const MILK="fff3d8"
var balance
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

const Display=preload("res://laden/anzeige.gd")
var sales_display=Display.new()
var till=Display.new()
var other=Display.new()

func rear(parent):
	var a=preload("res://kern/crafts.gd").new(parent)
	a.box(Vector3(0,.334,-.143),Vector3(.687,.283,.026),"143333")
	var back=label(parent,"KIEZ",Vector3(0,.334,-.16),.031)
	back.rotation.y=PI
	back.visibility_range_end=16
	return back

func build(c,x):
	var office=x>0
	var n=Node3D.new()
	c.add_child(n)
	n.position=Vector3(x,1.044,-1)
	n.rotation.y=PI
	var display=sales_display if office else till
	display.mount(n,1 if office else 2,Vector3.ZERO)
	c.tabs.append(rear(n))
	if office:
		trophy(n)
		balance=sales_display.main
	else: c.register=till.main

func refresh(s,demo=false):
	var values=[s.money,s.sales,int(s.minute),s.day,s.open,s.pantry.duplicate(),s.get("goal_wins",0),s.get("mastery",0),demo]
	if values==last: return
	last=values
	refresh_award(s,demo)
	sales_display.show_data("TAG %d     /     %02d:%02d"%[s.day,int(s.minute/60),int(s.minute)%60],"Guthaben   %d €\nUmsatz   %d €"%[s.money,s.sales],"GEÖFFNET     ·     E   /   BÜRO" if s.open else "GESCHLOSSEN     ·     E   /   BÜRO")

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
