extends RefCounted
# Branches, partners and the rival: the places on the left, one in detail.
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
	var sum=0
	for day in days: sum+=day[6]
	u.header("Filialen","Eigene Läden führen, Partner auswählen und die Konkurrenz im Blick behalten.")
	u.txt("Marke %d   ·   Heute voraussichtlich %+d €"%[s.net.brand,sum],844,150,500,44,19,u.GREEN if sum>=0 else "9e372b",2)
	for p in N.PLACES.size():
		var place=s.net.places[p]
		var y=240+p*68
		var on=at==p
		u.btn("",94,y,318,62,pick.bind(u,p),u.INK if on else u.PAPER,17).tooltip_text=N.PLACES[p][0]
		u.txt(N.PLACES[p][0],112,y+5,200,30,19,u.PAPER if on else u.INK)
		var state=N.PARTNERS[place.partner][0] if place.kind==2 else (("Umbau bis Tag %d"%place.ready if N.building(s,p) else N.SIZES[place.size-1]) if place.kind else ("Frei" if u.P.rank(s)>=N.PLACES[p][1] or s.network&32 else "Ab Stufe %d"%N.PLACES[p][1]))
		u.txt(state,112,y+32,200,24,15,"b5d5c9" if on else u.SOFT)
		if place.kind: u.txt("%+d €"%days[p][6],300,y+8,94,46,18,(u.GOLD if on else (u.GREEN if days[p][6]>=0 else "9e372b")),2)
	var r=s.rival
	u.btn("",94,648,318,73,pick.bind(u,RIVAL),u.INK if at==RIVAL else "edf1ef",17).tooltip_text=N.RIVAL
	u.txt(N.RIVAL,112,655,280,30,19,u.PAPER if at==RIVAL else u.INK)
	u.txt("Konkurrenz ab Stufe %d"%N.RIVAL_LEVEL if !r.on else ("Gehört dir" if r.on<0 else "Wirkung auf dein Café %+d"%N.rival_points(s)),112,685,280,26,15,"b5d5c9" if at==RIVAL else u.SOFT)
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

static func picture(u,p,x,y,w,h):
	u.Preview.draw(u,load("res://stadt/filialen/%s.scn"%MODELS[p]).instantiate(),x,y,w,h,VIEW[p][0],VIEW[p][1],-.42,.24)

static func vacant(u,s,p):
	var g=u.g
	var data=N.PLACES[p]
	title(u,p,data[9])
	picture(u,p,456,344,420,300)
	var rows=[["Gäste am Tag","%d"%data[4]],["Miete am Tag","%d €"%data[3]],["Preise, die ankommen",N.PRICES[data[5]]],["Erwartete Qualität","%d"%data[6]],["Am Wochenende","%d %%"%roundi(data[7]*100)],["Bei Regen","%d %%"%roundi(data[8]*100)]]
	for i in rows.size():
		u.txt(rows[i][0],906,262+i*42,260,36,18,u.SOFT)
		u.txt(rows[i][1],1160,262+i*42,158,36,19,u.INK,2)
	u.txt("Eröffnung %s €   ·   davon Kaution %s €"%[u.look.grouped(N.PLACES[p][2]),u.look.grouped(N.deposit(p))],906,512,412,26,16,u.INK)
	var why=N.refusal(s,p)
	u.btn(why if why else "Filiale eröffnen   ·   %s €"%u.look.grouped(data[2]),906,542,412,50,g.send.bind(N.ORDER+p*20),u.GREEN,18,why!="" or !g.can_manage(4))
	var no=N.refusal(s,p,true)
	u.btn(no if no else "Partner suchen   ·   +%s €"%u.look.grouped(N.entry(p)),906,600,412,50,show.bind(u,"net_mode","partner"),"e2ebe3",18,no!="" or !g.can_manage(4))
	u.txt("Eine Filiale ist teuer: Dein Café braucht %d Sterne, das Filialbüro und genug Rücklagen für Miete und Löhne."%int(N.STARS),456,660,862,44,17,u.SOFT,0,true)

static func numbers(u,rows,x,y,w):
	for i in rows.size():
		u.txt(rows[i][0],x,y+i*30,w*.62,28,17,u.SOFT)
		u.txt(rows[i][1],x+w*.55,y+i*30,w*.45,28,18,rows[i][2] if rows[i].size()>2 else u.INK,2)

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
	title(u,p,"Umbau läuft · Eröffnung an Tag %d"%place.ready if N.building(s,p) else N.SIZES[place.size-1])
	meters(u,[["Ruf",place.rep],["Qualität",N.quality(s,p)]],906,256,412)
	picture(u,p,456,330,300,200)
	numbers(u,[["Gäste",str(day[0])],["Abgewiesen",str(day[1]),"9e372b" if day[1]>day[0]*.15 else u.INK],["Einnahmen","%d €"%day[2]],["Miete","−%d €"%day[3]],["Löhne","−%d €"%day[4]],["Zugekaufte Ware","−%d €"%day[5]],["Ergebnis heute","%+d €"%day[6],u.GREEN if day[6]>=0 else "9e372b"]],906,356,412)
	u.txt("Preise",456,546,110,44,18)
	for k in 3: u.btn("%s %d €"%[N.PRICES[k],N.PRICE[k]],566+k*110,546,104,44,g.send.bind(base+2+k),u.GREEN if place.price==k else "e2ebe3",15,off and place.price!=k)
	u.txt("Team",906,574,80,44,18)
	u.btn("−",986,574,52,44,g.send.bind(base+5),"e2ebe3",22,off or place.staff<=1)
	u.txt("%d von %d"%[place.staff,N.STAFF[place.size-1]],1042,574,100,44,18,u.INK,1)
	u.btn("+",1146,574,52,44,g.send.bind(base+6),"e2ebe3",22,off or place.staff>=N.STAFF[place.size-1])
	u.txt("je %d €"%N.WAGE,1204,574,114,44,16,u.SOFT,2)
	var lead=N.LEADS[place.lead] if place.lead>=0 else null
	u.txt("Leitung",456,604,110,48,18)
	u.btn("%s   ·   %s"%[lead[0],N.TRAITS[lead[3]][0]] if lead else "Leitung bestimmen",566,602,324,48,show.bind(u,"net_mode","lead"),"e2ebe3",16,off)
	var cost=N.upgrade_cost(s,p)
	var why="Voll ausgebaut" if place.size>=3 else ("%d € fehlen"%(cost-s.money) if s.money<cost else "")
	u.btn(why if why else "%s   ·   %s €"%[N.SIZES[place.size],u.look.grouped(cost)],906,632,412,48,g.send.bind(base+1),u.GREEN,17,why!="" or off)
	u.btn("Großhandel liefert nach" if s.net.auto else "Nur eigene Ware",456,662,300,42,g.send.bind(N.ORDER+250),"e2ebe3",15,off)
	var sure=u.get_meta("net_sell",-1)==p
	u.btn("Wirklich verkaufen?" if sure else "Verkaufen",766,662,124,42,g.send.bind(base+16) if sure else show.bind(u,"net_sell",p),"edf1ef",12 if sure else 15,off)
	u.txt("%d Portionen im Filiallager"%s.branch_goods,906,684,412,28,15,u.SOFT,2)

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
		u.txt(e[0],x+14,y+6,230,28,18)
		u.txt("Können %d von 5 · %d € am Tag"%[e[1],e[2]],x+14,y+34,270,24,15,u.SOFT)
		u.txt("%s · %s"%N.TRAITS[e[3]],x+14,y+60,400,24,15,u.GREEN)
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
		u.txt(e[0],472,y+4,230,26,18)
		u.txt("Erfahrung %d von 5"%e[1],472,y+30,230,24,15,u.SOFT)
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
	picture(u,p,456,344,420,226)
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
	u.txt("Ohne Kontrolle lässt die Qualität nach. Hohe Gebühren und strenge Regeln verärgern Partner.",456,684,862,28,15,u.SOFT)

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
	for i in mini(3,news.size()): u.txt(news[i],456,636+i*26,860,26,16,u.SOFT)
