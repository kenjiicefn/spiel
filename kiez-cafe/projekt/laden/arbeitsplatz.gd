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
	var Fit=preload("res://laden/einbau.gd")
	Fit.put(award,"Pokal")
	plaque=label(award,"",Vector3(0,.026,.089),.016)
	cup_finish=StandardMaterial3D.new()
	cup_finish.metallic=.73
	cup_finish.roughness=.27
	Fit.put(award,"Pokalkelch").material_override=cup_finish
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
	l.double_sided=false
	l.visibility_range_end=6.
	n.add_child(l)
	return l

const Display=preload("res://laden/anzeige.gd")
var sales_display=Display.new()
var till=Display.new()
var other=Display.new()

func build(c,x):
	var office=x>0
	var n=Node3D.new()
	c.add_child(n)
	n.position=Vector3(x,1.044,-1)
	n.rotation.y=PI
	var display=sales_display if office else till
	display.mount(n,2,Vector3.ZERO)
	if office:
		trophy(n)
		balance=sales_display.main
	else: c.register=till.main

func refresh(s,demo=false):
	var values=[s.money,s.sales,int(s.minute),s.day,s.open,s.pantry.duplicate(),s.get("goal_wins",0),s.get("mastery",0),demo]
	if values==last: return
	last=values
	refresh_award(s,demo)
	sales_display.write("TAG %d     /     %02d:%02d"%[s.day,int(s.minute/60),int(s.minute)%60],"Guthaben   %d €\nUmsatz   %d €"%[s.money,s.sales],"GEÖFFNET     ·     E   /   BÜRO" if s.open else "GESCHLOSSEN     ·     E   /   BÜRO")

# The office till never shows takings to the guests.
func welcome(brand,open): sales_display.show_guest(brand,"Willkommen" if open else "Bis bald!","GEÖFFNET" if open else "GESCHLOSSEN")

# What the guest at the counter sees: items, total and payment.
static func receipt(display,heading,items,total,state):
	var rows=PackedStringArray(items)
	if rows.is_empty(): rows.append("Willkommen")
	else: rows.append("Summe   %d €"%total)
	display.show_guest(heading,"\n".join(rows),state)
