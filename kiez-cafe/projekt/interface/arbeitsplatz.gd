extends RefCounted

# Every PC route has one owner. Search, navigation and history use the same IDs.
const GROUPS=["Heute","Einkauf","Personal","Speisekarte","Ausbau","Einrichtung","Finanzen","Stadt"]
const ICONS=[0,1,2,4,5,10,3,11]
const PAGES=[
	[["desktop","Übersicht","start büro home"],["desk","Schicht","öffnen schließen bonus bestand"],["karriere","Karriere","level erfahrung"],["board","Talente","punkte tafel freischalten"],["stamm","Stammgäste","kunden treue"],["ereignis","Ereignisse","stromausfall kontrolle hochzeit straßenfest blog lieferengpass nachrichten"],["erfolge","Erfolge","meilensteine achievements ziele"]],
	[["buy","Bestellung","lieferung warenkorb pakete lieferant"],["w3","Vorräte","milch bohnen käse teig lager express matcha hafer mandel beeren obst apfel birnen orangen fruchtbeilage obstkarte beilagen"]],
	[["team","Stammteam","mitarbeiter einstellen pause"],["eigenschaften","Eigenschaften","talente team sterne mika noa sam jule frühschicht spätschicht"],["anliegen","Anliegen","vertrauen team wunsch sorgen freundschaft"],["w0","Bewerbungen","mitarbeiter einstellen qualifikation"],["schichten","Dienstplan","schichtplan urlaub lohn krank"],["security","Wachdienst","sicherheit alex diebstahl"],["technik","Kameras","sicherheit alarm technik überwachung"],["rechte","Rechte","koop multiplayer rollen"]],
	[["w1","Spezialitäten","rezepte getränke matcha latte kuchen"],["kaffee","Kaffeestation","espressomaschine siebträger mühle mahlgrad bohnen röster rösten milchschaum qualität"],["hausrezept","Eigene Rezepte","kaffee röstung aroma latte espresso hafer rezeptname"],["recipes","Backwaren","patisserie rezepte ofen"],["w4","Kassen","kassieren bedienen"]],
	[["richtung","Ausrichtung","konzept coffee to go spezialitätencafé bäckerei gäste gästegruppen pendler studierende familien genießer"],["expand","Café","upgrade kontaktgrill terrasse fernseher tv"],["w2","Geräte & Räume","kühlschrank kassen lagerhalle lesesalon"],["machines","Maschinen","putzen besen geräte"],["estate","Gebäude","immobilien"],["projects","Projekte","regallager galerie"],["bath","Bad","wc toilette spiegel"],["wartung","Wartung","reparatur verschleiß"]],
	[["decor","Ambiente","farben name licht"],["atelier","Wohnstudio","deko messingleuchte standuhr"],["moebel","Möbelkatalog","möbel kaufen verkaufen lounge sofa teppich inventar"],["layout","Möbel stellen","tisch theke regal verschieben inventar"]],
	[["finance","Kassenbuch","preise bilanz umsatz ausgaben"],["leitung","Betriebsleitung","kredit lieferant schulden"],["abgaben","Steuer & Versicherung","wochensteuer schutz wasserschaden"]],
	[["journal","Stadtplan","wege markt aufträge routen"],["netz","Filialen","standort filiale franchise partner leitung konkurrenz marke bahnhof universität park altstadt"],["staedte","Andere Städte","franchise lizenz leipzig hamburg köln stuttgart frankfurt münchen karte"],["viertel","Anfahrt & Werbung","bus parkplätze reichweite social media"],["zuhause","Zuhause","wohnung haus penthouse möbel schlafen bett arbeitsqualität umziehen loft"]]
]
const NIGHT="132f33"
const TINT="e1efea"
const CANVAS="f0f4f4"
var history=[]
var current=""
var field
var results=[]
var hits=[]
var offset=0
var pager=[]
var count_label

func group(id):
	for i in PAGES.size():
		for p in PAGES[i]:
			if p[0]==id: return i
	return -1

func visit(u):
	var id=u.g.page
	if id=="winter": id="w%d"%u.winter_tab
	if id=="" or id=="home":
		current=""
		history.clear()
		return
	if id==current or (group(id)<0 and id!="finden"): return
	if current!="": history.append(current)
	if history.size()>30: history.pop_front()
	current=id

func go(u,id):
	if id.length()==2 and id.begins_with("w"):
		u.winter_select(int(id.right(1)),-1)
	else: u.g.menu(id)

func back(u):
	var id=history.pop_back() if history else "desktop"
	current=""
	go(u,id)

func icon(u,i,x,y,color):
	var pic=u.app_icon(i,x,y,22)
	pic.modulate=Color(color)

func shell(u,page):
	var g=u.g
	# Pages without an own tab light up the area they belong to.
	var tab={"depot":"buy","baking":"recipes"}.get(page,current)
	var active=group(tab)
	if active<0: active=group(page)
	u.box(42,14,1356,750,CANVAS,19)
	u.box(42,14,1356,65,NIGHT,18)
	u.box(42,47,1356,32,NIGHT,0)
	u.btn("K",60,26,43,41,g.menu.bind("desktop"),u.GOLD,22).tooltip_text="Zur Übersicht"
	var x=118
	for i in GROUPS.size():
		var w=[87,104,108,136,98,136,107,82][i]
		var selected=active==i and g.page!="finden"
		u.btn(GROUPS[i],x,26,w,41,go.bind(u,PAGES[i][0][0]),"ffffff" if selected else NIGHT,17,g.lesson.active and i>1)
		x+=w+2
	u.btn("Suchen",1010,26,108,41,g.menu.bind("finden"),"2c5256",17,g.lesson.active).tooltip_text="Funktion suchen  ·  Strg + K"
	u.txt(u.look.grouped(g.state.money)+" €",1126,23,186,46,22,u.PAPER,2)
	u.btn("×",1330,26,47,41,g.resume,"2c5256",25)
	u.padding.legend(u)
	u.box(42,79,1356,52,u.PAPER,0)
	u.box(42,130,1356,1,"d4dfdd",0)
	if g.page=="technik" and g.previous=="teamroom":
		u.btn("‹  Team-PC",59,86,111,37,g.menu.bind("teamroom"),"edf1ef",16)
	else:
		u.btn("‹  Zurück",59,86,111,37,back.bind(u),"edf1ef",16,!history)
	if g.page=="finden":
		u.txt("Alle Bereiche   /   Suche",198,84,590,42,18,u.SOFT)
		return
	if g.lesson.active:
		u.txt("Probeschicht   /   Eine Hausröstung bestellen",198,84,800,42,18,u.SOFT)
		return
	x=189
	for p in PAGES[maxi(active,0)]:
		var w=clampi(36+p[1].length()*10,93,214)
		var selected=p[0]==tab
		u.btn(p[1],x,86,w,37,go.bind(u,p[0]),TINT if selected else u.PAPER,16)
		if selected: u.box(x+15,127,w-30,3,u.GREEN,1)
		x+=w+4

func dashboard(u):
	var g=u.g
	var s=g.state
	shell(u,"desktop")
	var brand=u.txt(s.brand,91,157,619,56,35)
	brand.clip_text=true
	brand.text_overrun_behavior=TextServer.OVERRUN_TRIM_ELLIPSIS
	u.desk_time=u.txt("",93,212,339,31,18,u.SOFT)
	u.update_time()
	u.txt("Geöffnet" if s.open else "Geschlossen",360,212,183,31,18,u.GREEN if s.open else "a45325")
	if !g.lesson.active:
		u.tab("Handbuch   F2",904,169,184,48,"handbook",u.PAPER)
		u.btn("Schicht beenden" if s.open else ("Nächster Tag" if s.minute>=1200 else "Laden öffnen"),1103,169,240,48,g.send.bind(11),u.GREEN,18)
	for i in 4:
		var x=92+316*i
		u.box(x,260,302,119,u.PAPER,12)
		icon(u,[3,1,2,6][i],x+21,280,u.GREEN)
		u.txt(["Umsatz heute","Ausgaben heute","Gäste in Schicht %02d"%s.shift,"Talentpunkte"][i],x+56,273,236,36,17,u.SOFT)
		u.txt(["%d €"%s.sales,"%d €"%s.expenses,"%d / 10"%s.daily,str(u.P.points(s))][i],x+21,310,250,57,32)
		if i>=2: u.meter(x+19,365,264,u.GREEN,s.daily/10. if i==2 else u.P.fraction(s))
	u.box(92,398,614,328,u.PAPER,14)
	u.txt("Heute im Café",116,415,514,43,24)
	var goal=g.biz.shift_goal(s)
	u.txt(goal[0],117,469,385,34,18)
	u.txt("%d / %d   ·   +%d XP"%[goal[1],goal[2],goal[4]],488,469,189,34,16,u.GREEN,2)
	u.meter(117,516,560,u.GREEN,float(goal[1])/maxi(1,goal[2]))
	var missing=g.biz.missing(s,g.wanted())
	var low=missing if missing>=0 else s.pantry.find(s.pantry.min())
	var action="Bestellen"
	var description="%s   ·   %d auf Lager"%[u.B.ING[low],s.pantry[low]]
	var cb=g.menu.bind("buy")
	if g.lesson.active: description="Eine Hausröstung in den Warenkorb legen."
	elif s.shipment>=0:
		description=u.supply()
		action="Weg zeigen"
		cb=u.route.bind(14 if g.carrying else 12)
	elif g.biz.needs_help(s):
		description="Notvorrat der Nachbarschaft verfügbar"
		action="Starthilfe"
		cb=g.send.bind(26)
	elif missing>=0:
		description=u.B.ING[missing]+" fehlt für "+g.FOOD[g.wanted()]
		action="Vorräte"
		cb=go.bind(u,"w3")
	u.box(112,548,574,1,"d9e3df",0)
	u.txt("Wareneingang" if s.shipment>=0 else "Nachschub",117,566,390,31,14,u.SOFT)
	u.status=u.txt(description,117,602,372,89,18,u.INK,0,true)
	u.btn(action,496,617,181,50,cb,u.GREEN,17)
	u.box(724,398,618,328,u.PAPER,14)
	u.txt("Schnellzugriff",747,415,513,43,24)
	for i in 8:
		var x=745+288*(i%2)
		var y=472+58*int(i/2)
		var id=["buy","w3","w0","w1","expand","layout","board","technik"][i]
		var disabled=g.lesson.active and i!=0
		u.btn("",x,y,279,49,go.bind(u,id),TINT if i==0 else "f1f5f4",17,disabled)
		icon(u,[1,7,2,4,5,9,6,0][i],x+14,y+13,u.SOFT if disabled else u.GREEN)
		u.txt(["Bestellen","Vorräte","Bewerbungen","Spezialitäten","Café ausbauen","Möbel stellen","Talente","Kameras & Scanner"][i],x+49,y,224,49,17,u.SOFT if disabled else u.INK)
	# Warm the icon cache for the directory.
	for i in u.APPS.size(): u.icon_texture(i)

func directory(u):
	shell(u,"finden")
	u.txt("Was möchtest du erledigen?",94,156,740,52,32)
	field=LineEdit.new()
	field.placeholder_text="Zum Beispiel Milch, Mitarbeiter, Kamera oder Möbel"
	field.add_theme_font_override("font",u.F)
	field.add_theme_font_size_override("font_size",21)
	field.add_theme_color_override("font_color",Color(NIGHT))
	field.add_theme_color_override("font_placeholder_color",Color(u.SOFT))
	field.add_theme_color_override("caret_color",Color(NIGHT))
	for state in ["normal","focus"]:
		var panel=u.style(u.PAPER,10)
		panel.content_margin_left=19
		if state=="focus":
			panel.set_border_width_all(2)
			panel.border_color=Color(u.GREEN)
		field.add_theme_stylebox_override(state,panel)
	u.place(field,94,224,1252,59)
	field.text_changed.connect(filter.bind(u))
	field.text_submitted.connect(submit.bind(u))
	results=[]
	for i in 10:
		var x=94+634*(i%2)
		var y=306+69*int(i/2)
		var b=u.btn("",x,y,618,60,open_result.bind(u,i),u.PAPER,19)
		b.alignment=HORIZONTAL_ALIGNMENT_LEFT
		results.append(b)
	count_label=u.txt("",94,666,810,50,18,u.SOFT)
	pager=[u.btn("‹",1140,669,90,44,turn.bind(u,-10),TINT),u.btn("›",1247,669,90,44,turn.bind(u,10),TINT)]
	filter("",u)
	field.grab_focus()

func filter(text,u):
	var query=u.handbook.normalize(text.strip_edges())
	hits=[]
	for i in PAGES.size():
		for p in PAGES[i]:
			var tags=GROUPS[i]+" "+p[1]+" "+p[2]
			if p[0]=="machines":
				for item in Plan.MACHINES: tags+=" "+" ".join([item[0],item[3],item[4]])
			if p[0]=="w1":
				for item in W.MENU: tags+=" "+item[0]
			if p[0]=="w0":
				for names in W.NAMES: tags+=" "+" ".join(names)
			if TranslationServer.get_locale()=="en":
				for word in tags.split(" ",false): tags+=" "+tr(word)
				tags+=" "+tr(GROUPS[i])+" "+tr(p[1])+" "+tr(p[2])
			var match_text=u.handbook.normalize(tags)
			if Array(query.split(" ",false)).all(func(word): return word in match_text):
				hits.append([p[0],GROUPS[i]+"    /    "+p[1]])
	offset=0
	turn(u,0)

func turn(u,delta):
	offset=clampi(offset+delta,0,maxi(0,hits.size()-1))
	for i in results.size():
		results[i].visible=i+offset<hits.size()
		if results[i].visible: results[i].text="     "+hits[offset+i][1]+"   ›"
	pager[0].disabled=offset==0
	pager[1].disabled=offset+10>=hits.size()
	count_label.text="%d – %d von %d   ·   Eingabe öffnet den ersten Treffer"%[offset+1,mini(offset+10,hits.size()),hits.size()] if hits else "Kein Treffer. Versuche ein anderes Stichwort."

func open_result(u,i):
	if offset+i>=hits.size(): return
	var id=hits[offset+i][0]
	var query=u.handbook.normalize(field.text.strip_edges())
	if id=="w0":
		for role in W.NAMES.size():
			for k in W.NAMES[role].size():
				if query==u.handbook.normalize(W.NAMES[role][k]):
					u.winter_role=role
					candidate=k
	if id=="w1":
		u.recipe_page=0
		for k in W.MENU.size():
			if !query.is_empty() and query in u.handbook.normalize(W.MENU[k][0]):
				u.recipe_page=int(k/10)
				break
	if id=="w3":
		if query in ["obstkarte","beilagen"]: stock_list=3
		if query in ["obst","apfel","birne","birnen","orange","orangen","fruchtbeilage"]: stock_list=2
		for j in W.ING.size():
			if !query.is_empty() and query in u.handbook.normalize(W.ING[j]):
				ingredient=j
				stock_list=0
				break
	go(u,id)

func submit(_text,u):
	open_result(u,0)

const W=preload("res://spielsystem/winter.gd")
var ingredient=1
var stock_list=0
var specialty_sides=false
var candidate=0

func pick_stock(u,i):
	ingredient=i
	stock_list=0
	u.refresh()

func stock_mode(u,mode):
	stock_list=mode
	u.refresh()

func stock(u):
	var s=u.g.state
	var fruit=stock_list==2
	var sub="Das älteste Obst wird zuerst serviert. Mit Kühlschrank halten alle Sorten zwei Tage länger." if fruit else "Direktkauf füllt das Lager sofort. Bestellte Lieferungen reservieren Platz."
	if stock_list==3:
		sub="Eine Beilage bringt 3 € mehr. Ohne Vorrat entfällt der Zuschlag."
		if !u.g.can_manage(1): sub="Nur Ansicht · Änderungen erfordern das Einkaufsrecht."
	u.header("Vorräte",sub)
	for i in 4:
		u.btn(["Produkte","Tabelle","Obst","Obstkarte"][i],645+i*178,151,169,45,stock_mode.bind(u,i),NIGHT if stock_list==i else u.PAPER,17)
	if stock_list==3:
		fruit_menu(u,s)
		return
	if fruit:
		orchard(u,s)
		return
	if stock_list==1:
		u.txt("Kapazität je Zutat    %d    /    Der Gesamtpreis wird auf ganze Euro aufgerundet."%W.capacity(s),95,247,1180,46,18,u.SOFT)
		u.Office.supplies(u)
		return
	for i in 8:
		var x=94+377*(i%2)
		var y=247+119*int(i/2)
		var n=W.count(s,i)
		var active=ingredient==i
		u.btn("",x,y,363,108,pick_stock.bind(u,i),TINT if active else u.PAPER)
		if active: u.box(x,y+13,5,82,u.GREEN,2)
		u.Preview.stock(u,i,x+15,y+11,84)
		u.txt(W.ING[i],x+115,y+8,236,36,20)
		u.txt("%d / %d"%[n,W.capacity(s)],x+115,y+42,209,29,17,u.SOFT)
		u.meter(x+115,y+80,218,"a94c2b" if n<3 else u.GREEN,float(n)/W.capacity(s))
	u.box(858,247,488,464,u.PAPER,14)
	var j=ingredient
	var amount=W.quantity(s,j)
	var price=W.supply_price(s,j)
	var reserved=s.cargo[j] if j<4 and s.shipment>=0 else 0
	u.Preview.stock(u,j,882,265,114)
	u.txt(W.ING[j],1020,278,302,46,26)
	u.txt("Sofort verfügbar" if amount else "Kein freier Platz",1020,325,305,34,17,u.SOFT)
	var rate=("%.2f €"%(W.SUPPLY[j]/10.)).replace(".",",")
	var facts=[["Im Lager",str(W.count(s,j))],["Für Lieferung reserviert",str(reserved)],["Freie Plätze",str(W.space(s,j))],["Preis pro Stück",rate],["Nach dem Kauf","%d / %d"%[W.count(s,j)+amount,W.capacity(s)]]]
	for i in facts.size():
		var y=392+i*41
		u.box(884,y,435,1,"e5ebe8",0)
		u.txt(facts[i][0],886,y,290,40,17,u.SOFT)
		u.txt(facts[i][1],1162,y,155,40,18,u.INK,2)
	var reason=""
	if !u.g.can_manage(1): reason="Einkaufsrecht fehlt"
	elif !amount: reason="Platz reserviert" if reserved else "Lager voll"
	elif s.money<price: reason="%d € fehlen"%(price-s.money)
	u.txt("Gesamtpreis auf volle Euro aufgerundet",884,600,436,30,15,u.SOFT)
	u.btn(reason if reason else "%d Stück kaufen   ·   %d €"%[amount,price],884,639,436,51,u.g.send.bind(370+j),u.GREEN,18,!reason.is_empty())

func inspect(u,i):
	candidate=i
	u.refresh()

func applicants(u):
	var s=u.g.state
	var w=s.winter
	var r=u.winter_role
	var mask=w.staff[r] & ~w.rest[r]
	var occupied=0
	for i in 5: occupied+=int(bool(mask&(1<<i)))
	u.header("Bewerbungen","Zwei Personen pro Bereich können gleichzeitig arbeiten. Pausierte Kräfte bleiben im Team.")
	u.txt(("%d / 2 im Einsatz" if occupied<=2 else "%d im Einsatz")%occupied,1050,147,290,45,20,u.GREEN,2)
	for i in 4:
		u.btn(W.ROLES[i],94+i*315,247,304,45,u.winter_select.bind(0,i),NIGHT if r==i else u.PAPER,18)
	for i in 5:
		var y=309+82*i
		var active=mask&(1<<i)
		var hired=w.staff[r]&(1<<i)
		u.btn("",94,y,662,75,inspect.bind(u,i),TINT if candidate==i else u.PAPER)
		u.Preview.face(u,5*r+i,105,y+3,69,true)
		u.txt(W.NAMES[r][i],188,y+5,201,35,20)
		u.txt("Im Dienst" if active else ("Pausiert" if hired else ("Sucht dringend Arbeit" if W.keen(s,r)==i else "Verfügbar")),188,y+38,190,28,16,u.GREEN if !hired and W.keen(s,r)==i else u.SOFT)
		for level in 5:
			u.box(386+level*26,y+20,21,9,u.GREEN if level<=i else "d3deda",3)
		u.txt("Stufe %d"%(i+1),386,y+35,76,28,16,u.SOFT)
		u.txt(W.HABITS[W.habit(r,i)].get_slice(":",0),466,y+35,140,28,16,u.GREEN)
		u.txt("%d € / Einsatz"%W.shift_cost(r,i),545,y+10,184,54,18,u.INK,2)
	var k=candidate
	var is_hired=w.staff[r]&(1<<k)
	var working=mask&(1<<k)
	var price=W.asking(s,r,k)
	u.box(776,309,570,403,u.PAPER,12)
	u.Preview.face(u,5*r+k,801,324,156,true)
	u.txt(W.NAMES[r][k],980,340,330,47,28)
	u.txt(W.ROLES[r]+"    /    Stufe %d"%(k+1),980,386,322,34,19,u.SOFT)
	u.txt(W.HABITS[W.habit(r,k)],980,422,345,56,17,u.GREEN,0,true)
	u.txt(W.PAST[r][k],800,488,519,34,18)
	u.txt(W.WORK[r],800,528,250,32,16,u.SOFT)
	var perk=["+%d je Nachkauf"%maxi(0,k-1),"%.2f s Zubereitung"%(5.-(k+1)*.55),"+%d € Trinkgeld"%maxi(0,k-1),"%d s bis Folgeauftrag"%(6-k)][r]
	u.txt(("Standardmenge" if r==0 and k<=1 else ("Kein Trinkgeldbonus" if r==2 and k<=1 else perk.replace(".",","))),1050,528,268,32,16,u.SOFT,2)
	u.txt("Zuverlässigkeit   %d %%"%(80+5*k),800,565,517,32,17,u.SOFT)
	u.meter(800,604,518,u.GREEN,(80+5*k)/100.)
	var reason=""
	if !u.personnel_access(): reason="Personalrecht fehlt"
	elif !working and occupied>=2: reason="Zuerst eine Person pausieren"
	elif !is_hired and s.money<price: reason="%d € fehlen"%(price-s.money)
	var action="Pausieren" if working else ("Einsetzen" if is_hired else "Einstellen   ·   %d €"%price)
	u.btn(reason if reason else action,800,635,518,54,u.g.send.bind(300+r*5+k),u.GREEN,18,!reason.is_empty())

const Plan=preload("res://ausbau/ausbau.gd")
const Cleaning=preload("res://ausbau/reinigung.gd")

func workshop(u,devices):
	var g=u.g
	var s=g.state
	var level=u.P.rank(s)
	var edit=g.can_manage(4)
	shell(u,g.page)
	u.txt("Maschinenpark" if devices else "Gebäude & Technik",94,147,458,56,31)
	var cleaner=s.get("cleaner",0)
	var label="Roboter aktiv   ·   G saugen"
	if cleaner<3:
		label=Cleaning.NAMES[cleaner]+("   ·   Lv. %d"%Cleaning.LEVEL[cleaner] if level<Cleaning.LEVEL[cleaner] else "   ·   %d €"%Cleaning.COST[cleaner])
	u.btn(label,555,151,233,46,Cleaning.buy.bind(g),u.PAPER,16,!edit or cleaner>=3 or level<Cleaning.LEVEL[cleaner] or s.money<Cleaning.COST[cleaner])
	var kitchen="Hinterküche   ·   950 €"
	if s.rear_kitchen: kitchen="Hinterküche aktiv"
	elif !s.level: kitchen="Küche braucht Nebenraum"
	elif level<Plan.MIN_RANK: kitchen="Küche ab Level 14"
	u.btn(kitchen,800,151,264,46,Plan.move_kitchen.bind(g),u.PAPER,16,!edit or !Plan.can_move(s))
	var master=u.btn("Meisterrang %d / 25"%s.mastery,1076,151,268,46,Plan.specialize.bind(g),u.GOLD,16,!edit or level<51+s.mastery or s.mastery>=25 or u.P.points(s)<1)
	master.tooltip_text="Ab Level 51 für je einen Punkt. Alle fünf Ränge bringen 1 € mehr pro Verkauf."
	u.txt("Level %d    /    "%level+("Maschine auswählen und nach dem Kauf den Stellplatz bestimmen." if devices else "Dauerhafte Verbesserungen für das ganze Café."),94,201,1250,35,17,u.SOFT)
	for i in 6:
		var x=94+i%3*422
		var y=249+int(i/3)*241
		var data=Plan.MACHINES[i] if devices else Plan.PROJECTS[i]
		var owned=s.machines[i] if devices else s.projects[i]
		var room=(devices or i==1) and !s.level
		u.box(x,y,406,224,u.PAPER,14)
		if devices:
			var model=Node3D.new()
			if s.get("fixtures",{}).has(40000+i):
				model.add_child(preload("res://interface/atelier/transport.scn").instantiate())
			else:
				var unit=g.city.wing.units[i].duplicate(0)
				model.add_child(unit)
				unit.position=-Plan.world(Plan.SITES[i])
				unit.show()
			u.Preview.draw(u,model,x+13,y+10,134,137,1.,2.52,-.4,.23)
			u.txt(data[0],x+152,y+19,244,36,21)
			u.txt(data[3]+"\n"+data[4],x+152,y+59,235,77,18,u.SOFT)
		else:
			u.txt(data[0],x+22,y+12,240,45,22)
			u.txt(data[3],x+22,y+54,238,92,17,u.SOFT,0,true)
			u.box(x+272,y+16,120,124,TINT,12)
			u.Preview.model(u,["laden/vorrat/Hochregal.scn","ausbau/modelle/Treppe.res","laden/vorrat/Teig.scn","ausbau/kuechentechnik/Steinofen.scn","produkte/bar/Muffin.scn","interface/modelle/HbPokal.res"][i],x+276,y+20,112,116)
		var reason=""
		if !edit: reason="Baurecht fehlt"
		elif room: reason="Nebenraum nötig"
		elif level<data[1]: reason="Ab Level %d"%data[1]
		elif s.money<data[2]: reason="%d € fehlen"%(data[2]-s.money)
		if devices and s.get("fixtures",{}).has(40000+i):
			u.btn("Aus Lager anschließen",x+20,y+156,366,48,switch_machine.bind(g,i,true),u.GREEN,18,!g.can_manage(8))
		elif owned:
			if devices:
				u.btn("Stellplatz",x+20,y+156,171,48,Plan.choose_site.bind(g,i),TINT,18,!g.can_manage(8))
				u.btn("Einlagern",x+201,y+156,185,48,switch_machine.bind(g,i,false),u.INK,18,!g.can_manage(8))
			else: u.txt("In Betrieb",x+20,y+156,366,48,18,u.GREEN,1)
		else:
			u.btn(reason if reason else "Kaufen   ·   %d €"%data[2],x+20,y+156,366,48,Plan.purchase.bind(g,i if devices else 6+i),u.GREEN,18,!reason.is_empty())

func ledger(u):
	var g=u.g
	var s=g.state
	u.header("Kassenbuch","Vergleiche die laufende Schicht mit dem letzten Abschluss. Preise beeinflussen die Zeit bis zum nächsten Gast.")
	if !s.receipt.is_empty(): u.tab("Tagesabschluss",1087,143,245,48,"abschluss",u.GOLD)
	u.box(94,247,765,473,u.PAPER,14)
	var prev=s.report
	var now=[s.shift,s.sales,s.expenses,s.payroll,0]
	u.txt("Schichtvergleich",119,265,366,47,24)
	u.txt("Aktuell  ·  %02d"%s.shift,467,265,163,47,17,u.GREEN,2)
	u.txt("Letzte  ·  %02d"%prev[0] if prev else "Letzte",653,265,174,47,17,u.SOFT,2)
	for j in 5:
		var y=331+59*j
		u.box(119,y,707,1,"d6e1de",0)
		u.txt(["Umsatz","Einkauf und Ausbau","Löhne","Bonus","Ergebnis"][j],119,y,287,59,20 if j==4 else 18)
		for i in 2:
			var row=prev if i else now
			var value=0
			if row: value=[row[1],-row[2],-row[3],row[4],row[1]-row[2]-row[3]+row[4]][j]
			u.txt(("%+d €" if value else "%d €")%value if row else "–",454+197*i,y,176,59,21 if j==4 else 18,"994320" if value<0 else (u.GREEN if j==4 else u.INK),2)
	u.txt("Letzter Abschluss nach zehn Verkäufen." if !prev else "Die aktuelle Schicht enthält noch keinen Abschlussbonus.",119,641,706,56,17,u.SOFT)
	u.box(878,247,466,473,u.PAPER,14)
	u.txt("Preisstrategie",903,265,392,47,24)
	for i in 3:
		var y=330+109*i
		var selected=s.pricing==i
		u.btn("",901,y,419,94,g.send.bind(27+i),TINT if selected else CANVAS)
		u.txt(["Hauspreis","Standard","Spezialität"][i],920,y+9,249,36,20)
		u.txt(["Listenpreis  ·  2,4 s","+1 €  ·  4 s","+2 €  ·  7 s"][i],920,y+46,252,31,17,u.SOFT)
		u.txt("Aktiv" if selected else "Wählen",1180,y+22,117,49,17,u.GREEN,2)
	u.txt("Schneller Service bringt bis zu 3 € Trinkgeld.",902,659,422,41,16,u.SOFT)

func switch_machine(g,index,unpack):
	var plan=Plan.new()
	if plan.has_method("switch_equipment"): plan.switch_equipment(g,index,unpack)

func orchard(u,s):
	var info=preload("res://stadt/obst.gd")
	for i in 3:
		var x=94+i*422
		var n=s.get("fruit",[0,0,0])[i]
		u.box(x,247,406,464,u.PAPER,14)
		u.txt(info.NAMES[i],x+24,263,350,42,26)
		u.Preview.draw(u,load("res://stadt/markt/obst%d.scn"%i).instantiate(),x+110,308,186,161,.062,.17,-.55,.17)
		u.txt("%d / %d Stück"%[n,W.capacity(s)],x+24,480,350,35,20)
		u.meter(x+24,525,356,u.GREEN if n else "a94c2b",float(n)/W.capacity(s))
		var life=u.g.biz.Sides.shelf_life(s,i)
		var due=u.g.biz.Sides.due(s,i)
		var lost=s.get("fruit_losses",[0,0,0])[i]
		u.txt("%d € pro Stück   ·   %d Tage haltbar"%[info.PRICE[i],life],x+24,539,358,34,18,u.SOFT)
		var count=0
		for id in 20+W.MENU.size():
			if u.g.biz.fruit_for(s,id)==i: count+=1
		u.txt("Obstkarte   ·   %d Zuordnungen"%count,x+24,577,358,34,18)
		var warning="%d Stück heute verbrauchen"%due if due else ("Nachkaufen im Depot" if n<=5 else "Keine Ware läuft heute ab")
		u.txt(warning,x+24,615,358,34,18,"a94c2b" if due or n<=5 else u.GREEN)
		u.txt("Letzte Nacht   ·   %d verdorben"%lost,x+24,655,358,34,17,u.SOFT)

func toggle_specialties(u):
	specialty_sides=!specialty_sides
	u.refresh()

func fruit_menu(u,s):
	u.btn("‹ Hauskarte" if specialty_sides else "Spezialitäten ›",1080,198,269,34,toggle_specialties.bind(u),TINT,17)
	var b=u.g.biz
	var info=preload("res://stadt/obst.gd")
	var amounts=s.get("fruit",[0,0,0])
	for j in 3:
		var x=94+j*422
		var amount=amounts[j]
		u.box(x,242,406,86,u.PAPER,10)
		u.Preview.draw(u,load("res://stadt/markt/obst%d.scn"%j).instantiate(),x+8,247,78,74,.062,.17,-.55,.17)
		u.txt(info.NAMES[j]+"   ·   %d Stück"%amount,x+96,248,298,34,21)
		var status="Ausverkauft · Verkauf ohne Obst" if amount==0 else ("Nachkaufen im Depot" if amount<=5 else "+%d € nach Einkauf"%(3-info.PRICE[j]))
		var due=b.Sides.due(s,j)
		if due: status="%d Stück heute verbrauchen"%due
		u.txt(status,x+96,283,303,32,16,"a94c2b" if amount<=5 or due else u.GREEN)
	var locked=!u.g.can_manage(1)
	for col in 2:
		var x=94+col*633
		u.box(x,340,616,390,u.PAPER,10)
		var heading=["HAUSKARTE","KÜCHE"][col]
		if specialty_sides: heading=["SPEZIALITÄTEN","GALERIE & CAFÉ"][col]
		u.txt(heading,x+16,346,180,28,15,u.SOFT)
		for j in 10:
			var id=col*10+j
			if specialty_sides:
				if id>=W.MENU.size(): break
				id+=20
			var y=377+j*35
			var chosen=b.fruit_for(s,id)
			var dish=W.MENU[id-20][0] if specialty_sides else u.g.FOOD[id]
			u.txt(dish,x+16,y,207,30,15 if dish.length()>17 else 17)
			for k in 4:
				var active=chosen==k-1
				var tint=NIGHT if active else u.BG
				if active and chosen>=0 and amounts[chosen]==0: tint="a94c2b"
				u.btn(["Ohne","Apfel","Orange","Birne"][k],x+227+k*96,y,90,30,u.g.send.bind(860+id*4+k),tint,16,locked)
