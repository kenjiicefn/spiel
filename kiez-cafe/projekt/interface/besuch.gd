extends RefCounted
# Face to face with whoever runs a shop: how it goes, what came up today and the
# few settings one wants to change while standing there.
const N=preload("res://spielsystem/netz.gd")
const Visits=preload("res://spielsystem/besuche.gd")

static func key(g,s):
	var p=g.branches.at
	return str([p,s.net.places[p] if p>=0 and p<N.PLACES.size() else 0,s.money,s.day,s.minute>=1200.,g.can_manage(1),g.can_manage(4)])

static func page(u):
	var g=u.g
	var s=g.state
	var p=g.branches.at
	if p<0 or p>=N.PLACES.size() or !s.net.places[p].kind: return g.menu("")
	var place=s.net.places[p]
	var partner=place.kind==2
	if !partner and place.lead<0: return g.menu("")
	var person=N.PARTNERS[place.partner] if partner else N.LEADS[place.lead]
	u.box(190,96,1060,620,u.PAPER,18)
	u.box(190,96,300,620,u.INK,18)
	portrait(u,Visits.face(place),208,112,264,Visits.coat(place))
	u.txt(person[0],214,384,252,40,25,u.PAPER,1)
	u.txt(N.PLACES[p][0],214,422,252,28,17,u.GOLD,1)
	var day=N.forecast(s)[p]
	var rows=[["Gäste heute",str(day[0])],["Ruf",str(place.rep)],["Zufriedenheit" if partner else "Qualität",str(place.mood if partner else N.quality(s,p))],["Gebühr heute" if partner else "Ergebnis heute","%+d €"%day[6]]]
	for i in 4:
		u.txt(rows[i][0],218,474+i*34,150,28,17,u.MINT)
		u.txt(rows[i][1],350,474+i*34,112,28,18,u.PAPER,2)
	u.btn("Alle Zahlen",214,650,252,44,office.bind(u,p),"2b5148",17)
	u.txt(g.branches.report().split(" · ",true,1)[-1],526,120,690,92,26,u.INK,0,true)

	u.box(514,226,712,276,"f0f4f3",14)
	var now=Visits.topic(s,p)
	var said=Visits.chosen(s,p)
	u.txt(now[0],540,242,660,92,21,u.INK,0,true)
	if said>=0:
		u.txt(now[1+said][0],540,360,660,36,22,u.GREEN)
		u.txt(now[1+said][2],540,396,660,34,18,u.SOFT)
	else:
		for k in 2:
			var option=now[1+k]
			var cost=Visits.price(g,s,p,k)
			var extra=Visits.gain(g,s,p,k)
			var short=s.money<cost
			var x=540+k*338
			u.btn(option[0],x,356,322,60,g.send.bind(Visits.ORDER+p*2+k),u.GREEN if k==0 and !short else "e2ebe3",18,short or s.minute>=1200. or !g.can_manage(1))
			u.txt(("%d € fehlen"%(cost-s.money) if short else "Kostet %d €"%cost) if cost else "Bringt %d €"%extra,x+4,422,314,28,17,"9e372b" if short else u.INK,1)
			u.txt("Ruf +%d"%option[3] if option[3] else "",x+4,448,314,26,16,u.GREEN,1)

	if partner: terms(u,s,p,place)
	else: settings(u,s,p,place)
	u.btn("Tschüss",1066,650,160,44,g.resume,"e2ebe3",17)

# Everybody in charge wears the light jumper of the house, as in the shop itself.
static func portrait(u,who,x,y,size,coat="e9dfc8"):
	var avatar=preload("res://npc/person.gd").new()
	avatar.build(who,who%12)
	avatar.fabric.set_shader_parameter("coat",Color(coat))
	u.Preview.draw(u,avatar,x,y,size,size,(1.41 if who%2 else 1.53)*avatar.scale.y,.69,-.21,.02)

static func settings(u,s,p,place):
	var g=u.g
	var base=N.ORDER+p*20
	var off=!g.can_manage(4) or s.minute>=1200.
	u.txt("Preise hier",526,526,150,46,18)
	for k in 3: u.btn("%s %d €"%[u.tr(N.PRICES[k]),N.price(p,k)],682+k*184,526,176,46,g.send.bind(base+2+k),u.GREEN if place.price==k else "e2ebe3",16,off and place.price!=k)
	u.txt("Team",526,586,150,46,18)
	u.btn("−",682,586,60,46,g.send.bind(base+5),"e2ebe3",22,off or place.staff<=1)
	u.txt("%d von %d"%[place.staff,N.STAFF[place.size-1]],746,586,112,46,19,u.INK,1)
	u.btn("+",862,586,60,46,g.send.bind(base+6),"e2ebe3",22,off or place.staff>=N.STAFF[place.size-1])
	u.txt("je %d € am Tag"%N.WAGE,944,586,282,46,17,u.SOFT)

static func terms(u,s,p,place):
	var g=u.g
	var base=N.ORDER+120+p*20
	var off=!g.can_manage(4) or s.minute>=1200.
	var wish=place.get("wish",-1)
	if wish>=0:
		var cost=N.WISHES[wish][1]
		u.btn("Zustimmen   ·   %d €"%cost if cost else "Zustimmen",526,530,344,56,g.send.bind(base+14),u.GREEN,18,off or s.money<cost)
		u.btn("Ablehnen",882,530,344,56,g.send.bind(base+15),"e2ebe3",18,off)
		return
	u.txt("Gebühr",526,526,150,46,18)
	u.txt("Vorgaben",526,586,150,46,18)
	for k in 3:
		u.btn("%d %%"%N.FEES[k],682+k*184,526,176,46,g.send.bind(base+6+k),u.GREEN if place.fee==k else "e2ebe3",16,off and place.fee!=k)
		u.btn(N.RULES[k],682+k*184,586,176,46,g.send.bind(base+9+k),u.GREEN if place.rules==k else "e2ebe3",16,off and place.rules!=k)

static func office(u,p):
	u.set_meta("net_place",p)
	u.g.menu("netz")
