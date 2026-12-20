extends RefCounted
const W=preload("res://spielsystem/winter.gd")
const NAV=["desk","buy","team","expand","decor","finance","journal"]
const ICON=[0,1,2,5,10,3,11]
const TITLES=["Betrieb","Einkauf","Team","Ausbau","Design","Finanzen","Karte"]
const GROUP={"security":"team","schichten":"team","leitung":"finance","rechte":"team","wartung":"finance","karriere":"desk","stamm":"desk","baking":"expand","recipes":"expand","atelier":"decor","layout":"decor","depot":"decor","board":"expand","projects":"expand"}
const LINE="dce5e1"
const PALE="e4f0e9"

static func shell(u,page):
	var focus=GROUP.get(u.g.page,page)
	if u.g.page=="winter": focus=["team","expand","expand","buy","desk"][u.winter_tab]
	u.box(52,36,1336,728,"eff3f1",18)
	u.box(52,36,1336,88,"ffffff",16)
	u.box(52,93,1336,31,"ffffff",0)
	u.box(52,123,1336,1,LINE,0)
	u.btn("‹  Büro",74,56,102,47,u.g.menu.bind("desktop"),u.INK,18)
	for i in NAV.size():
		var x=190+i*129
		var active=focus==NAV[i]
		var action=u.btn("     "+TITLES[i],x,56,125,47,u.g.menu.bind(NAV[i]),PALE if active else "ffffff",17)
		action.alignment=HORIZONTAL_ALIGNMENT_CENTER
		var icon=u.app_icon(ICON[i],x+9,69,20)
		icon.modulate=Color(u.GREEN if active else u.SOFT)
		if active: u.box(x+13,119,99,4,u.GREEN,2)
	u.txt("KASSENSTAND",1093,49,185,21,13,u.SOFT,2)
	u.txt("%d €"%u.g.state.money,1093,69,185,38,23,u.INK,2)
	u.btn("×",1302,57,51,46,u.g.resume,"edf1ef",28)

static func supplies(u):
	var s=u.g.state
	u.box(94,310,1252,426,u.PAPER,13)
	for col in [["Zutat",162,202],["Bestand",377,104],["Reserviert",503,108],["Frei",637,94],["Stückpreis",756,111],["Menge",895,82],["Gesamt",996,101]]:
		u.txt(col[0],col[1],314,col[2],33,15,u.SOFT,0 if col[1]==162 else 2)
	for i in 8:
		var y=349+48*i
		var count=W.count(s,i)
		var free=W.space(s,i)
		var reserved=s.cargo[i] if i<4 and s.shipment>=0 else 0
		var amount=W.quantity(s,i)
		var cost=W.supply_price(s,i)
		u.box(114,y,1212,1,LINE,0)
		u.Preview.stock(u,i,110,y+2,44)
		u.txt(W.ING[i],162,y,200,47,18)
		u.txt("%d / %d"%[count,W.capacity(s)],356,y,125,47,17,u.INK,2)
		u.txt(str(reserved),503,y,108,47,17,u.SOFT,2)
		u.txt(str(free),637,y,94,47,17,u.GREEN if free>0 else "a34827",2)
		u.txt(("%.2f €"%(W.SUPPLY[i]/10.)).replace(".",","),753,y,114,47,17,u.SOFT,2)
		u.txt("+%d"%amount,895,y,82,47,17,u.INK,2)
		u.txt("%d €"%cost,996,y,101,47,18,u.INK,2)
		var text="Einlagern"
		if !u.g.can_manage(1): text="Einkaufsrecht fehlt"
		elif !amount: text="Reserviert" if reserved else "Lager voll"
		elif s.money<cost: text="%d € fehlen"%(cost-s.money)
		var b=u.btn(text,1130,y+6,195,36,u.g.send.bind(370+i),PALE,16,text!="Einlagern")
		b.tooltip_text="Der Gesamtpreis wird auf volle Euro aufgerundet."

static func staff(u):
	var s=u.g.state
	u.header("Stammteam","Qualifikation vor der Einstellung wählen. Jede zusätzliche Stufe kostet 20 €.")
	u.tab("Dienstplan",702,146,180,46,"schichten",u.PAPER)
	u.tab("Sicherheit",892,146,178,46,"security",u.PAPER)
	u.btn("Bewerbungen",1080,146,258,46,u.winter_select.bind(0,-1),u.INK,18)
	for i in 4:
		var y=246+i*122
		var member=u.B.TEAM[i] if i<3 else ["Jule","Reinigung",0,70,"Räumt Tische ab und reinigt den Boden."]
		var hired=s.crew[i] if i<3 else s.care
		var count=s.staff_tasks[i] if i<3 else s.care_count
		var stars=s.stars[i]
		var fee=member[3]+20*(stars-1)
		var enabled=i==3 or s.skills[i]>0
		var day=[2,4,7,1][i]
		u.box(94,y,1252,111,u.PAPER,12)
		u.box(104,y+8,95,95,PALE,10)
		u.Preview.face(u,[8,5,10,21][i],104,y+8,95,i!=3)
		u.txt(member[0],221,y+13,180,39,23)
		u.txt(member[1],221,y+54,179,34,17,u.SOFT)
		u.txt(member[4],399,y+15,323,81,16,u.SOFT,0,true)
		var label="Verfügbar" if enabled else "Gesperrt"
		if hired: label="Pause" if hired==2 else ("Im Dienst" if s.duty[i] else "Dienstfrei")
		if s.get("sick",-1)==i and hired: label="Krank"
		u.txt(label,753,y+14,175,38,18,u.GREEN)
		u.txt("%d Einsätze"%count if hired else "%d € einmalig"%fee,753,y+54,173,35,16,u.SOFT)
		if hired: u.txt("Stufe %d / 5"%stars,922,y+27,142,56,17,u.SOFT,1)
		else: u.btn("Stufe %d / 5  ›"%stars,922,y+30,149,50,u.g.send.bind(231+i),PALE,17,!u.personnel_access())
		if !enabled:
			u.tab("Freischalten",1091,y+30,226,50,"board",PALE)
			continue
		var caption=["Einstellen","Pause starten","Weiterarbeiten"][hired]
		if !hired and s.day<day: caption="Ab Tag %d"%day
		elif !hired and s.money<fee: caption="%d € fehlen"%(fee-s.money)
		u.btn(caption,1091,y+30,226,50,u.g.send.bind(18+i if i<3 else 230),u.GREEN if hired!=1 else "edf1ef",17,!u.personnel_access() or (!hired and (s.money<fee or s.day<day)))

static func purchase(u):
	var g=u.g
	var s=g.state
	var total=g.biz.quote(u.cart)
	var fee=g.biz.delivery_fee(total[1])
	var bill=fee+total[1]
	var allowed=g.host or g.allowed_role(g.multiplayer.get_unique_id(),1)
	var units=total[2].reduce(func(n,v): return n+v,0)
	u.txt("Einkauf",94,143,207,54,33)
	for j in 3:
		u.btn(["Sortiment","Pakete","Warenkorb"][j],331+j*151,150,144,43,u.select_aisle.bind(j),u.INK if u.aisle==j else u.PAPER,17)
	if !g.lesson.active:
		u.btn("Vorräte",799,150,147,43,u.winter_select.bind(3,-1),u.PAPER,17)
		u.btn(g.biz.M.SUPPLIERS[s.supplier]+"   ›",972,150,371,43,g.send.bind(400),PALE,17,!g.can_manage(1))
	var event="Feiertag" if s.day%7==0 else ("Preiskampf" if s.day%5==0 else "Normalbetrieb")
	u.txt("Übung · Eine Hausröstung hinzufügen und bestellen." if g.lesson.active else "%s   /   %s   ·   %d s Lieferzeit   ·   %s"%[g.biz.M.SEASON[g.biz.M.season(s)],event,g.biz.M.seconds(s),"Mindestens 20 Einheiten" if s.supplier==1 else "Versandfrei ab 20 €"],94,201,1222,36,17,u.SOFT)
	var ids=[[1,2,5,6],[0,3,4,7],[]][u.aisle]
	if u.aisle==2:
		for i in u.cart.size():
			if u.cart[i]>0: ids.append(i)
	u.box(94,247,806,483,u.PAPER,14)
	if ids.is_empty():
		u.txt("Dein Warenkorb ist leer.",134,385,727,54,24,u.INK,1)
		u.btn("Zum Sortiment",362,466,263,48,u.select_aisle.bind(0),PALE)
	for k in ids.size():
		var i=ids[k]
		var item=u.B.PACKS[i]
		var cost=g.biz.unit_price(i)
		var short=u.aisle==2
		var h=60 if short else 120
		var y=247+k*h
		if k: u.box(115,y,759,1,LINE,0)
		var size=50 if short else 86
		u.Preview.stock(u,[0,0,1,2,3,2,3,1][i],111,y+(h-size)/2,size)
		u.txt(item[0],176 if short else 214,y+6 if short else y+13,274,48,18 if short else 21)
		if !short:
			var parts=[]
			for j in 4:
				if item[2][j]: parts.append("%d %s"%[item[2][j],u.B.ING[j]])
			u.txt(" · ".join(parts),214,y+50,294,60,15,u.SOFT,0,true)
		var by=y+(h-40)/2
		u.txt("%d €"%cost,453,by,78,40,17,u.SOFT,2)
		if i==4 and !s.skills[6]:
			u.tab("Großhandel freischalten",551,by,324,40,"board",PALE)
		else:
			u.btn("−",556,by,43,40,u.change_cart.bind(i,-1),"edf1ef",21,u.cart[i]==0)
			u.txt(str(u.cart[i]),599,by,57,40,19,u.INK,1)
			u.btn("+",656,by,43,40,u.change_cart.bind(i,1),PALE,21,u.cart[i]>=9 or (g.lesson.active and (i!=1 or u.cart[i]>0)))
			u.txt("%d €"%(cost*u.cart[i]),714,by,151,40,20,u.INK,2)
	u.box(920,247,425,483,u.PAPER,14)
	u.txt("Lieferung",944,262,210,41,23)
	u.txt("%d Artikel"%units,1162,262,158,41,17,u.SOFT,2)
	u.txt("Bestand     Frei     Zugang",1052,304,269,29,15,u.SOFT,2)
	var reason=""
	for j in 4:
		var y=334+36*j
		var free=W.space(s,j)
		var extra=total[2][j]
		var expiry=0
		for lot in s.lots[j]:
			if lot[0]<=s.day+1: expiry+=lot[1]
		u.txt(u.B.ING[j]+(" · %d fällig"%expiry if expiry else ""),943,y,169,33,15,u.SOFT if !expiry else "994320")
		for c in 3:
			u.txt([str(s.pantry[j]),str(free),"+%d"%extra][c],1094+c*76,y,74,33,17,"aa3929" if c==2 and extra>free else u.INK,2)
		if extra>free and !reason: reason="%s · %d Plätze fehlen"%[u.B.ING[j],extra-free]
	u.box(944,487,376,1,LINE,0)
	u.txt("Versand",944,495,174,30,17,u.SOFT)
	u.txt("%d €"%fee,1134,495,186,30,17,u.SOFT,2)
	u.txt("Gesamt",944,529,162,36,20)
	u.txt("%d €"%bill,1134,529,186,36,23,u.INK,2)
	if !allowed: reason="Einkaufsrecht fehlt"
	elif !units: reason="Artikel mit + hinzufügen"
	elif s.supplier==1 and units<20: reason="Noch %d Einheiten bis zum Minimum"%(20-units)
	elif s.money<bill: reason="%d € fehlen für die Bestellung"%(bill-s.money)
	u.status=u.txt(u.supply() if s.shipment>=0 else (reason if reason else "Lieferung zur Warenannahme"),944,566,378,48,16,"9f4521" if reason and units and s.shipment<0 else u.SOFT,0,true)
	if s.shipment>=0:
		u.btn("Route zur Lieferung",944,621,377,49,u.route.bind(14 if g.carrying else 12),u.GREEN)
	elif g.biz.needs_help(s):
		u.btn("Starthilfe",944,621,377,49,g.send.bind(26),u.GOLD)
	else: u.btn("Bestellen   ·   %d €"%bill,944,621,377,49,g.checkout,u.GREEN,18,reason!="")
	u.btn("Warenkorb leeren",944,679,377,36,u.empty_cart,"edf1ef",16,!units)
