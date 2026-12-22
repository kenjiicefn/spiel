extends RefCounted

const Board=preload("res://laden/speisekarte.gd")
const Preview=preload("res://interface/vorschau.gd")
const GROUPS={
	"Kaffee & Matcha":[0,1,20,25,26,27,30,34],
	"Kaltgetränke":[16,17,21,28,29,32],
	"Kuchen":[6,7,22,23,24,31,33],
	"Eis & Gebäck":[2,4,5,10,11,12,13],
	"Herzhaft":[3,8,9,14,15,18,19]}
var index=0

func turn(u,step):
	index=posmod(index+step,GROUPS.size())
	u.refresh()

func handle(u,event):
	var step=0
	if event is InputEventKey and event.pressed and !event.echo:
		if event.keycode==KEY_LEFT: step=-1
		if event.keycode==KEY_RIGHT: step=1
	elif event is InputEventJoypadButton and event.pressed:
		if event.button_index in [JOY_BUTTON_DPAD_LEFT,JOY_BUTTON_LEFT_SHOULDER]: step=-1
		if event.button_index in [JOY_BUTTON_DPAD_RIGHT,JOY_BUTTON_RIGHT_SHOULDER]: step=1
	if step: turn(u,step)
	return step!=0

func show(u):
	var g=u.g
	var s=g.state
	var active={}
	for entry in Board.catalog(s,g.biz,g.FOOD): active[entry[0]]=entry
	u.box(100,48,1240,710,"f6f1e7",24)
	u.box(100,48,1240,96,"183d36",20)
	u.txt("Kiezkaffee   /   Speisekarte",138,63,760,62,33,"fff7df")
	u.btn("Schließen",1122,71,180,48,g.resume,u.GOLD)
	for j in GROUPS.size():
		u.btn(GROUPS.keys()[j],138+j*235,164,224,48,turn.bind(u,j-index),u.GREEN if index==j else "ede6d7",19)
	var ids=GROUPS.values()[index]
	for i in ids.size():
		var id=ids[i]
		var x=138+(i%2)*588
		var y=232+floori(i/2.)*105
		var title=g.FOOD[id] if id<20 else Board.Specials.MENU[id-20][0]
		var price=g.biz.income(s,id) if id<20 else Board.special_price(s,id-20)
		u.box(x,y,575,96,"fffdfa",14)
		Preview.dish(u,id,x+6,y+2,92)
		u.txt(title,x+108,y+9,357,40,23)
		u.txt("%d €"%price,x+457,y+9,96,40,23,u.GREEN,2)
		var status="Noch gesperrt"
		if active.has(id):
			status=("Bereit" if active[id][3] else "Auf Bestellung") if id<20 else ("Spezialitätenkasse" if active[id][3] else "Zutaten fehlen")
		u.txt(status,x+108,y+49,420,32,18,u.GREEN if active.has(id) else "885d46")
	u.btn("Zurück",138,679,188,51,turn.bind(u,-1))
	u.txt("Seite %d von %d   ·   Blättern mit Pfeiltasten oder LB / RB"%[index+1,GROUPS.size()],336,679,768,51,19,u.INK,1)
	u.btn("Weiter",1113,679,188,51,turn.bind(u,1))
