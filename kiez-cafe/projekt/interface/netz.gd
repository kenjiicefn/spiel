extends RefCounted
# Branches, partners and the rival: the places on the left, one in detail.
const Visit=preload("res://interface/besuch.gd")
const N=preload("res://spielsystem/netz.gd")
const RIVAL=6
# Height of the picture centre and how much of the scene it shows.
const VIEW=[[1.75,6.4],[1.8,6.4],[1.6,6.4],[2.3,7.6],[1.9,6.8],[2.9,8.6]]
const MODELS=["Westend","Bahnhof","Universitaet","Buero","Stadtpark","Altstadt"]

static func show(u,key,value):
	u.set_meta(key,value)
	u.refresh()

static func pick(u,p):
	u.set_meta("net_mode","")
	show(u,"net_place",p)

static func tone(v): return "1f6a50" if v>=60 else ("b8752b" if v>=40 else "9e372b")

static func bar(u,x,y,w,v):
	u.box(x,y,w,8,"dfe7e3",4)
	if v>0: u.box(x,y,maxf(8.,w*v/100.),8,tone(v),4)

static func page(u):
	var s=u.g.state
	var at=u.get_meta("net_place",0)
	var days=N.forecast(s)
	var sum=N.Cities.total(s)
	for day in days: sum+=day[6]
	u.header("Filialen","Eigene Läden führen, Partner auswählen und die Konkurrenz im Blick behalten.")
	u.txt("Marke %d   ·   Heute voraussichtlich %+d €"%[s.net.brand,sum],844,150,500,44,19,u.GREEN if sum>=0 else "9e372b",2)
	for p in N.PLACES.size():
		var place=s.net.places[p]
		var y=240+p*68
		var on=at==p
		u.btn("",94,y,318,62,pick.bind(u,p),u.INK if on else u.PAPER,17).tooltip_text=N.PLACES[p][0]
		u.txt(N.PLACES[p][0],112,y+5,200,30,19,u.PAPER if on else u.INK)
		var state=N.PARTNERS[place.partner][0] if place.kind==2 else (("Umbau bis Tag %d"%place.ready if N.building(s,p) else N.SIZES[place.size-1]) if place.kind else ("%d von 3 Schritten"%N.step(s,p) if N.step(s,p) else "Frei" if u.P.rank(s)>=N.PLACES[p][1]-N.STEP_LEAD or s.network&32 else "Ab Stufe %d"%N.PLACES[p][1]))
		if !place.kind and N.claimed(s,p): state=N.CHAIN
		u.txt(state,112,y+32,200,24,15,"b5d5c9" if on else u.SOFT)
		if place.kind: u.txt("%+d €"%days[p][6],300,y+8,94,46,18,(u.GOLD if on else (u.GREEN if days[p][6]>=0 else "9e372b")),2)
	var r=s.rival
	u.btn("",94,648,318,73,pick.bind(u,RIVAL),u.INK if at==RIVAL else "edf1ef",17).tooltip_text=N.RIVAL
	u.txt(N.RIVAL,112,655,280,30,19,u.PAPER if at==RIVAL else u.INK)
	u.txt("Konkurrenz ab Stufe %d"%N.RIVAL_LEVEL if !r.on else ("Gehört dir" if r.on<0 else "Wirkung auf dein Café %+d"%N.rival_points(s)),112,685,280,26,15,"b5d5c9" if at==RIVAL else u.SOFT)
	# Uniform colour of all shops.
	if N.count(s,1)+N.count(s,2):
		u.txt("Farbe aller Läden",960,202,210,30,15,u.SOFT,2)
		for k in N.LOOKS.size():
			var on=s.net.get("look",0)==k
			if on: u.box(1180+k*33,202,30,30,u.INK,15)
			u.btn("",1183+k*33,205,24,24,u.g.send.bind(N.ORDER+253+k),N.LOOKS[k][1] if k else "e9dfc8",12,!u.g.can_manage(4)).tooltip_text=N.LOOKS[k][0]
	u.box(430,240,914,481,u.PAPER,16)
	if at==RIVAL: rival(u,s)
	else:
		var mode=u.get_meta("net_mode","")
		match s.net.places[at].kind:
			0:
				if mode=="partner": partners(u,s,at)
				else: vacant(u,s,at)
			1:
				if mode=="lead": leads(u,s,at)
				else: own(u,s,at,days[at])
			2: partner(u,s,at,days[at])

static func title(u,p,text):
	u.txt(N.PLACES[p][0],456,252,420,44,27)
	u.txt(text,456,294,440,48,17,u.SOFT,0,true)

# The way into the shop, as soon as it is open.
static func visit(u,s,p,x,y,w):
	var room=preload("res://stadt/filialraum.gd")
	var inside=room.which(u.g.pos)==p
	var done=N.helped(s,p)
	var left=3-(done&1)-(done>>1&1)-(done>>2&1)
	var slim=w<300
	if slim: u.txt("Noch %d Aufgaben"%left if left else "Alles erledigt",x,y-32,w,26,15,u.SOFT,1)
	u.btn("Du bist hier" if inside else ("Hinfahren   ·   noch %d Aufgaben"%left if left and !slim else "Hinfahren"),x,y,w,40,u.g.branches.travel.bind(p),u.GOLD,16,inside or room.refusal(s,p)!="")

static func picture(u,p,x,y,w,h):
	var scene=Node3D.new()
	scene.add_child(load("res://stadt/filialen/%s.scn"%MODELS[p]).instantiate())
	# A building site grows in front with every payment.
	for k in N.step(u.g.state,p):
		if !ResourceLoader.exists("res://stadt/filialen/Bau%d.res"%(k+1)): continue
		var site=MeshInstance3D.new()
		site.mesh=load("res://stadt/filialen/Bau%d.res"%(k+1))
		site.material_override=preload("res://kern/farbe.gd").coat()
		site.position=[Vector3(0,.1,3.7),Vector3(-1.5,.1,2.5),Vector3(1.5,.1,2.5)][k]
		scene.add_child(site)
	u.Preview.draw(u,scene,x,y,w,h,VIEW[p][0],VIEW[p][1]+.5*int(N.step(u.g.state,p)>0),-.42,.24)

static func vacant(u,s,p):
	var g=u.g
	var data=N.PLACES[p]
	title(u,p,data[9])
	picture(u,p,456,336,420,206)
	# Three payments on the way to the own shop.
	for k in N.STEPS.size():
		var y=552+k*52
		var now=N.step(s,p)
		var open=k==now
		u.box(456,y,420,46,"e3f0e9" if k<now else "f0f4f4",10)
		u.txt(N.STEPS[k][0],470,y+3,200,24,17,u.GREEN if k<now else u.INK)
		u.txt(N.STEPS[k][2],470,y+24,262,20,13,u.SOFT)
		var cost="%s €"%u.look.grouped(N.step_cost(p,k))
		if k<now: u.txt("Bezahlt",740,y+8,124,30,16,u.GREEN,2)
		elif !open: u.txt(cost,740,y+8,124,30,16,u.SOFT,2)
		else:
			var stop=N.refusal_step(s,p)
			u.btn(stop if stop else cost,736,y+5,134,36,g.send.bind(N.ORDER+p*20+19),u.GREEN if stop=="" else "e2ebe3",14,stop!="" or !g.can_manage(4)).clip_text=true
	var rows=[["Gäste am Tag","%d"%data[4]],["Miete am Tag","%d €"%data[3]],["Preise, die ankommen",N.PRICES[data[5]]],["Erwartete Qualität","%d"%data[6]],["Am Wochenende","%d %%"%roundi(data[7]*100)],["Bei Regen","%d %%"%roundi(data[8]*100)]]
	for i in rows.size():
		u.txt(rows[i][0],906,262+i*42,260,36,18,u.SOFT)
		u.txt(rows[i][1],1160,262+i*42,158,36,19,u.INK,2)
	u.txt("Eröffnung %s €   ·   davon Kaution %s €"%[u.look.grouped(N.price_of(s,p)),u.look.grouped(N.deposit(p))],906,512,412,26,16,u.INK)
	var why=N.refusal(s,p)
	u.btn(why if why else ("%s ablösen   ·   %s €"%[N.CHAIN,u.look.grouped(N.price_of(s,p))] if N.claimed(s,p) else "Filiale eröffnen   ·   %s €"%u.look.grouped(N.price_of(s,p))),906,542,412,50,g.send.bind(N.ORDER+p*20),u.GREEN,18,why!="" or !g.can_manage(4))
	var no=N.refusal(s,p,true)
	u.btn(no if no else "Partner suchen   ·   +%s €"%u.look.grouped(N.entry(p)),906,600,412,50,show.bind(u,"net_mode","partner"),"e2ebe3",18,no!="" or !g.can_manage(4))
	u.txt("Eine Filiale ist teuer: Dein Café braucht %d Sterne, das Filialbüro und genug Rücklagen für Miete und Löhne."%int(N.STARS),906,656,412,62,14,u.SOFT,0,true)

static func numbers(u,rows,x,y,w,step=30):
	for i in rows.size():
		u.txt(rows[i][0],x,y+i*step,w*.62,28,17,u.SOFT)
		u.txt(rows[i][1],x+w*.55,y+i*step,w*.45,28,18,rows[i][2] if rows[i].size()>2 else u.INK,2)

static func meters(u,entries,x,y,w):
	for i in entries.size():
		u.txt(entries[i][0],x,y+i*46,w*.6,28,17,u.SOFT)
		u.txt(entries[i][2] if entries[i].size()>2 else str(entries[i][1]),x+w*.4,y+i*46,w*.6,28,18,tone(entries[i][1]),2)
		bar(u,x,y+30+i*46,w,entries[i][1])

static func own(u,s,p,day):
	var g=u.g
	var place=s.net.places[p]
	var base=N.ORDER+p*20
	var off=!g.can_manage(4) or s.minute>=1200.
	title(u,p,"Umbau läuft · Eröffnung an Tag %d"%place.ready if N.building(s,p) else "%s   ·   %d Portionen im Filiallager"%[N.SIZES[place.size-1],s.branch_goods])
	meters(u,[["Ruf",place.rep],["Qualität",N.quality(s,p)]],906,256,412)
	picture(u,p,456,326,206,142)
	visit(u,s,p,672,376,218)
	var now=N.occasion(p,s.day)
	var next=N.upcoming(p,s.day)
	u.txt(("Heute   ·   "+u.tr(now[0])) if now else ((u.tr("Morgen   ·   %s")%u.tr(next[0][0]) if next[1]==1 else "In %d Tagen   ·   %s"%[next[1],u.tr(next[0][0])]) if next else "Alltag"),456,474,246,26,16,u.GREEN if now==N.BUSY[p] else ("9e372b" if now else u.INK))
	var self_made=N.planner(place)
	u.txt("Plant die Leitung selbst" if self_made else "%s   ·   %d € am Tag"%[u.tr(N.PLANS[p][0]),N.PLANS[p][1]],456,500,246,26,15,u.SOFT)
	u.btn("Aktiv" if N.planned(s,p) else ("Bereit" if self_made else "Starten"),712,480,178,42,g.send.bind(base+17),u.GREEN if N.planned(s,p) else "e2ebe3",16,off or self_made)
	numbers(u,[["Gäste",str(day[0])],["Abgewiesen",str(day[1]),"9e372b" if day[1]>day[0]*.15 else u.INK],["Einnahmen","%d €"%day[2]],["Miete","−%d €"%day[3]],["Löhne","−%d €"%day[4]],["Zugekaufte Ware","−%d €"%day[5]],["Ergebnis heute","%+d €"%day[6],u.GREEN if day[6]>=0 else "9e372b"]],906,350,412,28)
	u.txt("Preise",456,546,110,44,18)
	for k in 3: u.btn("%s %d €"%[N.PRICES[k],N.price(p,k)],550+k*111,546,106,44,g.send.bind(base+2+k),u.GREEN if place.price==k else "e2ebe3",15,off and place.price!=k)
	u.txt("Team",906,552,80,44,18)
	u.btn("−",986,552,52,44,g.send.bind(base+5),"e2ebe3",22,off or place.staff<=1)
	u.txt("%d von %d"%[place.staff,N.STAFF[place.size-1]],1042,552,100,44,18,u.INK,1)
	u.btn("+",1146,552,52,44,g.send.bind(base+6),"e2ebe3",22,off or place.staff>=N.STAFF[place.size-1])
	u.txt("je %d €"%N.WAGE,1204,552,114,44,16,u.SOFT,2)
	var lead=N.LEADS[place.lead] if place.lead>=0 else null
	u.txt("Leitung",456,604,110,48,18)
	u.btn("%s   ·   %s"%[lead[0],N.TRAITS[lead[3]][0]] if lead else "Leitung bestimmen",566,602,324,48,show.bind(u,"net_mode","lead"),"e2ebe3",16,off)
	var cost=N.upgrade_cost(s,p)
	var why="Voll ausgebaut" if place.size>=3 else ("%d € fehlen"%(cost-s.money) if s.money<cost else "")
	u.btn(why if why else "%s   ·   %s €"%[N.SIZES[place.size],u.look.grouped(cost)],906,606,412,46,g.send.bind(base+1),u.GREEN,17,why!="" or off)
	u.btn("Großhandel liefert nach" if s.net.auto else "Nur eigene Ware",456,662,300,42,g.send.bind(N.ORDER+250),"e2ebe3",15,off)
	var sure=u.get_meta("net_sell",-1)==p
	u.btn("Wirklich verkaufen?" if sure else "Verkaufen",766,662,124,42,g.send.bind(base+16) if sure else show.bind(u,"net_sell",p),"edf1ef",12 if sure else 15,off)
	var own_product=N.SPECIALS[p]
	var has=place.get("special",false)
	u.btn("%s   ·   +%d € je Gast"%[u.tr(own_product[0]),own_product[2]] if has else ("%s   ·   Ruf %d nötig"%[u.tr(own_product[0]),N.SPECIAL_REP] if place.rep<N.SPECIAL_REP else "%s   ·   %s €"%[u.tr(own_product[0]),u.look.grouped(own_product[1])]),906,662,412,42,g.send.bind(base+18),"e2ebe3",15,off or has or place.rep<N.SPECIAL_REP or s.money<own_product[1])

static func leads(u,s,p):
	var g=u.g
	u.txt("Leitung für %s"%N.PLACES[p][0],456,252,560,44,25)
	u.btn("‹  Zurück",1168,254,150,42,show.bind(u,"net_mode",""),"e2ebe3",16)
	for k in N.LEADS.size():
		var e=N.LEADS[k]
		var x=456+k%2*436
		var y=308+int(k/2)*101
		var at=N.employed(s,k)
		u.box(x,y,426,93,"f0f4f3",12)
		Visit.portrait(u,Visit.Visits.LEADS[k],x+6,y+5,84)
		u.txt(e[0],x+98,y+6,180,28,18)
		u.txt("Können %d von 5 · %d €"%[e[1],e[2]],x+98,y+34,184,24,15,u.SOFT)
		u.txt("%s · %s"%N.TRAITS[e[3]],x+98,y+62,320,24,15,u.GREEN)
		var why="Ab Stufe %d"%N.lead_level(k) if u.P.rank(s)<N.lead_level(k) else ("Leitet hier" if at==p else "")
		u.btn(why if why else ("Tauschen" if at>=0 else "Einsetzen"),x+282,y+10,132,42,func():
			u.set_meta("net_mode","")
			g.send(N.ORDER+p*20+8+k),u.GREEN,15,why!="" or !g.can_manage(4))

static func partners(u,s,p):
	var g=u.g
	u.txt("Partner für %s"%N.PLACES[p][0],456,252,560,44,25)
	u.btn("‹  Zurück",1168,254,150,42,show.bind(u,"net_mode",""),"e2ebe3",16)
	for k in N.PARTNERS.size():
		var e=N.PARTNERS[k]
		var y=308+k*66
		var busy=s.net.places.any(func(place): return place.partner==k)
		u.box(456,y,862,58,"f0f4f3",12)
		Visit.portrait(u,Visit.Visits.PARTNERS[k],464,y+3,54,Visit.Visits.PARTNER_COATS[k])
		u.txt(e[0],532,y+4,174,26,18)
		u.txt("Erfahrung %d von 5"%e[1],532,y+30,174,24,15,u.SOFT)
		u.txt(e[3],712,y+4,390,50,17,u.SOFT)
		u.btn("Hat schon einen Laden" if busy else "Vertrag   ·   +%s €"%u.look.grouped(N.entry(p)),1106,y+7,200,44,func():
			u.set_meta("net_mode","")
			g.send(N.ORDER+120+p*20+k),u.GREEN,14 if busy else 15,busy or !g.can_manage(4))

static func partner(u,s,p,day):
	var g=u.g
	var place=s.net.places[p]
	var data=N.PARTNERS[place.partner]
	var base=N.ORDER+120+p*20
	var off=!g.can_manage(4) or s.minute>=1200.
	title(u,p,"Franchise mit %s · Erfahrung %d von 5"%[data[0],data[1]])
	var wish=place.get("wish",-1)
	picture(u,p,456,338,420 if wish<0 else 200,190)
	if wish>=0:
		var e=N.WISHES[wish]
		u.box(656,338,220,188,"fbeed7",12)
		u.txt("%s %s"%[data[0],u.tr(e[0])],668,344,198,84,16,u.INK,0,true)
		u.btn("Zustimmen   ·   %d €"%e[1] if e[1] else "Zustimmen",668,434,196,40,g.send.bind(base+14),u.GREEN,15,off or s.money<e[1])
		u.btn("Ablehnen",668,480,196,38,g.send.bind(base+15),"e2ebe3",15,off)
	visit(u,s,p,456,534,420)
	meters(u,[["Ruf",place.rep],["Zufriedenheit",place.mood],["Qualität bei der Kontrolle",maxi(0,place.seen),str(place.seen) if place.seen>=0 else "Unbekannt"]],906,256,412)
	numbers(u,[["Gäste",str(day[0])],["Umsatz des Partners","%d €"%day[2]],["Gebühr heute","+%d €"%day[6],u.GREEN],["Letzte Kontrolle","Tag %d"%place.check if place.seen>=0 else "Noch keine"],["Sorgfalt",N.CARE[data[2]] if place.seen>=0 else "Unbekannt"]],906,406,412)
	u.txt("Gebühr",456,584,110,44,18)
	u.txt("Vorgaben",456,634,110,44,18)
	for k in 3:
		u.btn("%d %%"%N.FEES[k],566+k*110,584,104,44,g.send.bind(base+6+k),u.GREEN if place.fee==k else "e2ebe3",16,off and place.fee!=k)
		u.btn(N.RULES[k],566+k*110,634,104,44,g.send.bind(base+9+k),u.GREEN if place.rules==k else "e2ebe3",16,off and place.rules!=k)
	u.btn("Kontrollieren   ·   %d €"%N.CHECK,906,574,412,50,g.send.bind(base+12),u.GREEN,18,off or s.money<N.CHECK or (place.check==s.day and place.seen>=0))
	var sure=u.get_meta("net_sell",-1)==p
	u.btn("Wirklich kündigen?" if sure else "Vertrag kündigen   ·   %d €"%N.QUIT,906,632,412,46,g.send.bind(base+13) if sure else show.bind(u,"net_sell",p),"edf1ef",16,off or s.money<N.QUIT)
	u.txt("Ohne Kontrolle lässt die Qualität nach.",456,684,430,28,15,u.SOFT)
	var full=place.get("skill",0)>=N.LESSONS
	u.btn("Alle Schulungen besucht" if full else "Schulung %d von %d   ·   %d €"%[place.get("skill",0)+1,N.LESSONS,N.COURSE],906,682,412,34,g.send.bind(base+16),"e2ebe3",15,off or full or s.money<N.COURSE)

static func rival(u,s):
	var g=u.g
	var r=s.rival
	u.txt(N.RIVAL,456,252,560,44,27)
	u.Preview.draw(u,load("res://stadt/filialen/Kaffeewerk.scn").instantiate(),456,344,420,250,1.75,6.4,-.42,.24)
	if r.on>0:
		u.txt("Schaut alle vier Tage auf deine Preise und deinen Kaffee und reagiert darauf.",456,294,440,48,17,u.SOFT,0,true)
		meters(u,[["Qualität dort",r.quality],["Qualität bei dir",roundi(N.house(s))]],906,256,412)
		var effect=N.rival_points(s)
		numbers(u,[["Preise dort",N.PRICES[r.price]],["Preise bei dir",N.PRICES[clampi(s.pricing,0,2)]],["Werbung","Noch %d Tage"%r.ad if r.ad else "Keine"],["Wirkung auf dein Café","%+d Punkte"%effect,u.GREEN if effect>=0 else "9e372b"]],906,356,412)
		u.btn("Verkostung läuft   ·   noch %d Tage"%r.tasting if r.tasting else "Verkostung vor der Tür   ·   %d €"%N.TASTING,906,494,412,50,g.send.bind(N.ORDER+251),u.GREEN,17,r.tasting>0 or s.money<N.TASTING or !g.can_manage(4))
		var why="Ab Stufe %d"%N.TAKEOVER[0] if u.P.rank(s)<N.TAKEOVER[0] else ("%d € fehlen"%(N.TAKEOVER[1]-s.money) if s.money<N.TAKEOVER[1] else "")
		u.btn(why if why else "Laden übernehmen   ·   %s €"%u.look.grouped(N.TAKEOVER[1]),906,552,412,50,g.send.bind(N.ORDER+252),"e2ebe3",17,why!="" or !g.can_manage(4))
	else: u.txt("Der Laden gehört dir und nimmt dir keine Gäste mehr weg." if r.on<0 else "Noch steht der Laden leer. Sobald dein Café bekannt ist, zieht dort jemand ein.",456,294,860,48,17,u.SOFT,0,true)
	u.txt("Neuigkeiten",456,606,300,28,18)
	var news=s.net.news
	if news.is_empty(): u.txt("Noch nichts passiert.",456,636,860,26,16,u.SOFT)
	for i in mini(3,news.size()): u.txt(news[i],456,636+i*26,420,26,15,u.SOFT)
	u.txt("Ketten in der Stadt",906,606,260,28,18)
	var rows=N.league(s)
	for i in mini(4,rows.size()):
		u.txt("%d   %s"%[i+1,rows[i][0]],906,632+i*21,270,24,15,u.GREEN if rows[i][2] else u.SOFT)
		u.txt("%d Gäste"%rows[i][1],1180,632+i*21,138,24,15,u.GREEN if rows[i][2] else u.SOFT,2)
