extends RefCounted
# Smartphone on the H key. It owns no game state: every app reads the shared
# state and every button sends the same order the Cafébüro uses.
const APPS=[
	["nachrichten","Nachrichten","M4 5h16v11H9l-5 4z M8 9h8 M8 12h5","2f7d6b"],
	["bank","Bank","M3 9l9-5 9 5z M5 10v7 M10 10v7 M14 10v7 M19 10v7 M3 20h18","b9772f"],
	["einkauf","Einkauf","M2 4h3l3 12h11l3-9H6 M10 20h.1 M18 20h.1","3c6f9c"],
	["team","Team","M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 21a7 7 0 0 1 14 0 M16 5q6 3 0 7 M18 15q4 1 4 6","7a5a94"],
	["kalender","Kalender","M4 6h16v15H4z M4 11h16 M8 3v5 M16 3v5","a8483a"],
	["bewertungen","Bewertungen","M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z","c08a1f"],
	["karte","Stadtplan","M12 21q-7-8-7-12a7 7 0 0 1 14 0q0 4-7 12z M14.5 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0","3d7f4a"],
	["zahlen","Zahlen","M3 3v18h18 M8 17v-6 M13 17V7 M18 17V4","4b5d86"]]
# Shortcuts into the large office pages.
const LINKS=[
	["zuhause","Zuhause","M3 11l9-8 9 8 M5 9v12h14V9 M8 17v-4h8v4 M8 15h8","7a4a36"],
	["viertel","Werbung","M4 10v5h3l8 4V6L7 10z M18 9q3 3 0 7","8a4f6d"],
	["estate","Immobilien","M2 11l10-8 10 8 M5 9v12h14V9 M10 21v-6h4v6","5d6a3c"],
	["erfolge","Erfolge","M7 4h10v5a5 5 0 0 1-10 0z M7 5H3q0 5 4 5 M17 5h4q0 5-4 5 M12 14v4 M8 21h8","9a6a2a"],
	["desktop","Cafébüro","M3 4h18v12H3z M9 20h6 M12 16v4","37504d"]]
const X=972
const Y=34
const W=396
const H=728
const GLASS="10211f"
const CARD="1d3632"
const LINE="2c4a45"
const GOALS=[[8,"Supermarkt"],[17,"Wohnwerk"],[18,"Bauhof"],[9,"Obsthof"],[10,"Rösterei"],[11,"Backstube"],[12,"Warenannahme"],[13,"Dein Café"]]
var app=""
var scroll=0
var seen={}
var icons={}
var clock_label

static func available(s): return s.has("statement") and s.has("ratings")

static func events(g): return g.biz.M.get_script_constant_map().get("Events")
static func duties(g): return g.biz.M.get_script_constant_map().get("Duties")

# [key, sender, headline, detail, urgent, button, target]
# A String target opens a page or app, a number is sent as an order.
static func messages(g):
	var s=g.state
	var out=[]
	var E=events(g)
	if E!=null and !s.get("event",{}).is_empty():
		var entry=E.LIST[s.event.id]
		var open=s.event.choice<0 and s.event.stage==0
		var when="Morgen" if s.event.day>s.day else ["Heute","Läuft gerade","Erledigt"][s.event.stage]
		out.append(["ereignis%d.%d.%d"%[s.event.day,s.event.id,s.event.stage],"Kiezfunk",entry[0]+"   ·   "+when,entry[3],open,"Entscheiden" if open else "Ansehen","ereignis"])
	if s.money<0: out.append(["minus%d"%s.day,"Bank","Konto überzogen   ·   %d €"%s.money,"Kredit oder Sanierung findest du in der Betriebsleitung.",true,"Zur Bank","@bank"])
	for i in 4:
		if s.pantry[i]<=2 and s.shipment<0:
			out.append(["leer%d.%d"%[s.day,i],"Lager","%s fast leer"%g.biz.ING[i],"Noch %d auf Vorrat, keine Lieferung unterwegs."%s.pantry[i],true,"Bestellen","@einkauf"])
	if s.shipment>=0:
		var here=s.time>=s.arrival
		out.append(["paket%d.%s"%[s.delivery_count,here],"Lieferdienst",s.package_name+("   ·   Angekommen" if here else "   ·   Unterwegs"),g.screens.supply(),here and !s.crew[0],"Zur Warenannahme",12])
	var worn=s.get("wear",0)
	if worn>=85: out.append(["gerät%d"%s.day,"Technik","Gerät braucht Wartung","Höchster Verschleiß %d %%. Ab 100 %% steht die Maschine."%worn,true,"Warten","wartung"])
	for k in 4:
		if !(s.care if k==3 else s.crew[k]): continue
		var who=["Mika","Noa","Sam","Jule"][k]
		if s.get("sick",-1)==k: out.append(["krank%d.%d"%[s.day,k],who,"Bin heute krank","Morgen geht es bestimmt besser.",false,"Dienstplan","@team"])
		elif s.get("morale",[100,100,100,100])[k]<45: out.append(["müde%d.%d"%[s.day,k],who,"Ich brauche mal eine Pause","Motivation %d %%. Zwei Tage Urlaub helfen."%s.morale[k],true,"Dienstplan","@team"])
	var talk=g.biz.M.get_script_constant_map().Concept.get_script_constant_map().get("Talk")
	if talk!=null and talk.open(s)>=0:
		var concern=talk.entry(s)
		out.append(["anliegen%d"%s.bond.since,talk.NAMES[talk.open(s)],concern[0],concern[1],true,"Antworten","anliegen"])
	var pet=g.biz.M.get_script_constant_map().Concept.get_script_constant_map().get("Cat")
	var note=pet.news(s) if pet!=null else []
	var old=g.biz.M.get_script_constant_map().Concept.get_script_constant_map().get("Reno")
	if old!=null and !old.news(s).is_empty(): out.append(old.news(s)+[false,"Alles klar",""])
	if !note.is_empty(): out.append(note+[false,"Alles klar",""])
	if s.complaints>0: out.append(["klage%d.%d"%[s.day,s.complaints],"Gäste","%d %s heute"%[s.complaints,"Beschwerde" if s.complaints==1 else "Beschwerden"],"%d € wurden erstattet."%s.refund,false,"Bewertungen","@bewertungen"])
	if s.lost_today>0: out.append(["weg%d.%d"%[s.day,s.lost_today],"Gäste","%d %s gegangen"%[s.lost_today,"Gast ist" if s.lost_today==1 else "Gäste sind"],"Die Wartezeit an der Kasse war zu lang.",false,"Bewertungen","@bewertungen"])
	var D=duties(g)
	if D!=null and s.has("tax_base") and D.due_day(s)-s.day<=1 and D.tax(s)>0:
		out.append(["steuer%d"%D.due_day(s),"Finanzamt","Steuer %s fällig"%("heute" if D.due_day(s)==s.day else "morgen"),"Voraussichtlich %d €."%D.tax(s),false,"Ansehen","abgaben"])
	var tales=g.biz.M.get_script_constant_map().get("Stories")
	if tales!=null:
		for guest in tales.waiting(s).slice(0,3):
			var chapter=tales.open(s,guest)
			out.append(["erzählt%d.%d"%[guest,chapter],tales.Regulars.NAMES[guest],tales.LIST[guest][chapter][0],tales.LIST[guest][chapter][1],false,"Antworten","stamm"])
	var post=g.biz.Home.get_script_constant_map().get("Post")
	if post!=null and post.open(s)>=0:
		var id=post.open(s)
		out.append(["brief%d"%id,post.LIST[id][0],"Zuhause liegt ein Brief","Er wartet auf der Matte an deiner Wohnungstür.",false,"Zuhause","zuhause"])
	if g.biz.has_method("shift_goal"):
		var goal=g.biz.shift_goal(s)
		if goal[3]: out.append(["ziel%d"%s.shift,"Karriere","Schichtziel geschafft","+%d XP für %s."%[goal[4],goal[0]],false,"Karriere","karriere"])
	return out

func unread(g):
	var n=0
	for m in messages(g): n+=int(!seen.has(m[0]))
	return n

func key(g):
	var s=g.state
	var parts=[app,scroll,s.money,s.day,g.can_manage(1),g.can_manage(2),s.minute>=1200]
	match app:
		"": parts.append(unread(g))
		"nachrichten": parts.append(messages(g))
		"bank": parts.append_array([s.debt,s.sales,s.expenses,s.payroll,s.statement])
		"einkauf": parts.append_array([s.pantry,s.shipment,s.shipment>=0 and s.time>=s.arrival,s.supplier,s.crew[0]])
		"team": parts.append_array([s.crew,s.care,s.duty,s.roster,s.morale,s.sick,s.leave_until])
		"kalender": parts.append_array([s.get("event",{}),s.leave_until])
		"bewertungen": parts.append_array([s.ratings,s.stars_total,s.complaints,s.lost_today])
		"zahlen": parts.append_array([s.sales,s.daily,s.sold])
		"karte": parts.append([g.destination,s.permits])
	return str(parts)

func show(u,id):
	app=id
	scroll=0
	u.refresh()

func follow(u,target):
	if target is int: u.route(target)
	elif target.begins_with("@"): show(u,target.substr(1))
	else: u.g.menu(target)

func toggle(g):
	if g.page=="phone": g.menu("")
	else:
		app=""
		scroll=0
		g.menu("phone")

# Esc walks back to the home screen before it closes the phone.
func back(u):
	if app=="": u.g.resume()
	else: show(u,"")

func turn(u,n):
	scroll=maxi(0,scroll+n)
	u.refresh()

func symbol(u,path,x,y,d):
	if !icons.has(path):
		var img=Image.new()
		img.load_svg_from_string('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24"><path fill="none" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="'+path+'"/></svg>')
		icons[path]=ImageTexture.create_from_image(img)
	var pic=TextureRect.new()
	pic.texture=icons[path]
	pic.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	pic.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return u.place(pic,x,y,d,d)

func page(u):
	var g=u.g
	var s=g.state
	var frame=u.box(X-11,Y-11,W+22,H+22,"0a1312",54)
	var edge=u.style("0a1312",54)
	edge.set_border_width_all(2)
	edge.border_color=Color("56706a")
	edge.shadow_color=Color("00000066")
	edge.shadow_size=26
	frame.add_theme_stylebox_override("panel",edge)
	u.box(X,Y,W,H,GLASS,44)
	clock_label=u.txt("",X+28,Y+11,110,28,16,u.PAPER)
	u.box(X+W/2.-43,Y+13,86,22,"050b0a",11)
	u.txt("Kiez 5G",X+W-138,Y+11,110,28,14,u.MINT,2)
	tick(g)
	if app=="": home(u)
	else:
		var entry=APPS.filter(func(a): return a[0]==app)[0]
		u.btn("‹",X+18,Y+50,44,44,show.bind(u,""),CARD,26)
		u.txt(entry[1],X+74,Y+50,W-110,44,26,u.PAPER)
		call("app_"+app,u,s,Y+112)
	u.btn("",X+W/2.-64,Y+H-17,128,7,g.resume,"c9d8d2",10)
	for b in u.root.get_children():
		if !(b is Button) or !b.disabled: continue
		b.add_theme_stylebox_override("disabled",u.style("263f3a",6))
		b.add_theme_color_override("font_disabled_color",Color("7f9992"))
	u.txt("H oder Esc schließt das Handy" if app=="" else "Esc zurück   ·   H schließt",X,Y+H-46,W,24,14,"8fa8a1",1)

func tick(g):
	if is_instance_valid(clock_label): clock_label.text="%02d:%02d"%[int(g.state.minute)/60,int(g.state.minute)%60]

func home(u):
	var g=u.g
	var s=g.state
	var m=g.biz.M
	u.txt("Tag %d"%s.day,X+28,Y+54,220,48,34,u.PAPER)
	u.txt("%s   ·   %s"%[m.SEASON[m.season(s)],sky(g,s.day,s.weather)],X+28,Y+99,240,26,16,u.MINT)
	u.txt(u.look.grouped(s.money)+" €",X+W-190,Y+56,162,46,25,u.GOLD,2)
	u.txt("Geöffnet" if s.open else "Geschlossen",X+W-190,Y+99,162,26,16,u.MINT if s.open else u.GOLD,2)
	var news=messages(g)
	var fresh=unread(g)
	u.btn("",X+20,Y+143,W-40,84,show.bind(u,"nachrichten"),CARD)
	if news.is_empty():
		u.txt("Alles ruhig",X+38,Y+152,300,32,19,u.PAPER)
		u.txt("Keine neuen Nachrichten.",X+38,Y+184,300,28,15,u.MINT)
	else:
		var first=news[0]
		for n in news:
			if n[4]:
				first=n
				break
		u.txt(first[1].to_upper(),X+38,Y+150,220,24,13,u.GOLD)
		u.txt(first[2],X+38,Y+172,W-76,28,17,u.PAPER).clip_text=true
		u.txt("%d Nachrichten"%news.size() if news.size()>1 else "1 Nachricht",X+38,Y+198,300,24,14,u.MINT)
	var all=APPS+LINKS
	for i in all.size():
		var x=X+23+(i%4)*90
		var y=Y+250+int(i/4)*106
		var tile=u.btn("",x,y,80,80,show.bind(u,all[i][0]) if i<APPS.size() else g.menu.bind(all[i][0]),all[i][3])
		tile.tooltip_text=all[i][1]
		for k in ["normal","hover","pressed"]:
			var skin=tile.get_theme_stylebox(k)
			skin.set_corner_radius_all(20)
		symbol(u,all[i][2],x+20,y+20,40)
		u.txt(all[i][1],x-8,y+81,96,24,13,u.PAPER,1)
		if i==0 and fresh:
			u.box(x+58,y-7,29,29,"d8503f",14)
			u.txt(str(fresh),x+58,y-7,29,29,15,"ffffff",1)

func pages(u,total,per,y):
	var last=maxi(0,ceili(total/float(per))-1)
	scroll=mini(scroll,last)
	if !last: return
	u.btn("‹",X+W/2.-85,y,48,36,turn.bind(u,-1),CARD,20,scroll==0)
	u.txt("%d / %d"%[scroll+1,last+1],X+W/2.-37,y,74,36,15,u.MINT,1)
	u.btn("›",X+W/2.+37,y,48,36,turn.bind(u,1),CARD,20,scroll>=last)

func app_nachrichten(u,_s,y):
	var list=messages(u.g)
	list.sort_custom(func(a,b): return int(a[4])>int(b[4]))
	if list.is_empty():
		u.txt("Alles ruhig. Wenn etwas ansteht, liest du es hier.",X+30,y,W-60,70,17,u.MINT,0,true)
		return
	pages(u,list.size(),4,Y+H-92)
	for i in 4:
		var n=scroll*4+i
		if n>=list.size(): break
		var m=list[n]
		var top=y+i*129
		u.box(X+18,top,W-36,121,CARD,16)
		if m[4]: u.box(X+18,top+18,5,85,u.GOLD,2)
		u.txt(m[1].to_upper()+("" if seen.has(m[0]) else "   ·   NEU"),X+36,top+7,W-72,24,13,u.GOLD)
		u.txt(m[2],X+36,top+29,W-72,27,17,u.PAPER).clip_text=true
		var detail=u.txt(m[3],X+36,top+55,188,60,13,"b9cdc6",0,true)
		detail.max_lines_visible=3
		detail.vertical_alignment=VERTICAL_ALIGNMENT_TOP
		u.btn(m[5],X+W-168,top+69,134,40,follow.bind(u,m[6]),u.GOLD if m[4] else u.GREEN,14)
	for i in 4:
		if scroll*4+i<list.size(): seen[list[scroll*4+i][0]]=true

func row(u,label,value,y,tone=""):
	u.txt(label,X+36,y,230,34,16,"b9cdc6")
	u.txt(value,X+W-196,y,160,34,17,u.PAPER if tone=="" else tone,2)
	u.box(X+36,y+34,W-72,1,LINE,0)

func app_bank(u,s,y):
	var g=u.g
	u.box(X+18,y,W-36,118,"b9772f",20)
	u.txt("Guthaben",X+38,y+12,250,26,15,"ffedcf")
	u.txt(u.look.grouped(s.money)+" €",X+38,y+38,300,54,38,"ffffff")
	u.txt("Tag %d"%s.day,X+W-150,y+80,112,26,14,"ffedcf",2)
	u.box(X+18,y+130,W-36,204,CARD,18)
	row(u,"Umsatz heute","+%d €"%s.sales,y+138,u.MINT)
	row(u,"Ausgaben","−%d €"%s.expenses,y+176)
	row(u,"Löhne","−%d €"%s.payroll,y+214)
	row(u,"Kredit  ·  3 % je Tag","%d / 500 €"%s.debt,y+252)
	var D=duties(g)
	if D!=null and s.has("tax_base"): row(u,"Steuer  ·  Tag %d"%D.due_day(s),"%d €"%D.tax(s),y+290)
	var blocked=!g.can_manage(1) or s.minute>=1200.
	var pay=mini(100,s.debt)
	u.btn("100 € leihen",X+18,y+348,174,50,g.send.bind(401),u.GREEN,16,blocked or s.debt>=500)
	u.btn("%d € tilgen"%pay if pay else "Kein Kredit",X+204,y+348,174,50,g.send.bind(402),u.GOLD,16,blocked or pay==0 or s.money<pay)
	u.btn("Kassenbuch",X+18,y+410,174,46,g.menu.bind("finance"),CARD,16)
	u.btn("Steuer & Schutz" if s.has("tax_base") else "Betriebsleitung",X+204,y+410,174,46,g.menu.bind("abgaben" if s.has("tax_base") else "leitung"),CARD,16)
	if blocked: u.txt("Kredite gibt es bis 20 Uhr und mit Einkaufsrecht.",X+18,y+464,W-36,26,13,"8fa8a1",1)

func app_einkauf(u,s,y):
	var g=u.g
	var cap=g.biz.Supplies.capacity(s)
	u.box(X+18,y,W-36,172,CARD,18)
	for i in 4:
		var low=s.pantry[i]<=2
		u.txt(g.biz.ING[i],X+36,y+8+i*40,110,32,16,u.PAPER)
		u.box(X+140,y+20+i*40,160,8,LINE,4)
		var rate=minf(1.,float(s.pantry[i])/cap)
		if rate>0: u.box(X+140,y+20+i*40,maxf(8,160*rate),8,"e0714f" if low else u.MINT,4)
		u.txt(str(s.pantry[i]),X+W-92,y+8+i*40,56,32,17,"ff9478" if low else u.PAPER,2)
	if s.shipment>=0:
		var here=s.time>=s.arrival
		u.box(X+18,y+186,W-36,118,"3c6f9c",18)
		u.txt("Deine Sendung",X+36,y+195,W-72,24,13,"d9ecff")
		u.txt(s.package_name,X+36,y+218,W-72,34,21,"ffffff")
		u.status=u.txt(u.supply(),X+36,y+254,W-72,30,16,"d9ecff")
		u.btn("Weg zur Warenannahme zeigen",X+18,y+318,W-36,48,u.route.bind(12),u.GOLD if here else u.GREEN,17)
		return
	u.txt("Schnell bestellen   ·   "+g.biz.M.SUPPLIERS[s.supplier],X+24,y+182,W-48,30,16,u.MINT)
	var packs=[0,1,2,3]
	for k in 4:
		var id=packs[k]
		var pack=g.biz.PACKS[id]
		var price=g.biz.unit_price(id)
		price+=g.biz.delivery_fee(price)
		var top=y+216+k*59
		var reason=""
		if !g.can_manage(1): reason="Kein Recht"
		elif s.supplier==1 and pack[2].reduce(func(n,v): return n+v,0)<20: reason="Zu klein"
		elif !g.biz.fits(s,pack[2]): reason="Kein Platz"
		elif s.money<price: reason="Zu teuer"
		u.box(X+18,top,W-36,52,CARD,14)
		u.txt(pack[0],X+34,top+3,190,26,16,u.PAPER)
		var parts=[]
		for j in 4:
			if pack[2][j]: parts.append("%d %s"%[pack[2][j],g.biz.ING[j]])
		u.txt("  ·  ".join(parts),X+34,top+26,216,22,12,"b9cdc6").clip_text=true
		u.btn(reason if reason!="" else "%d €"%price,X+W-134,top+7,104,38,g.send.bind(21+id),u.GREEN,15,reason!="")
	u.btn("Ganzer Warenkorb",X+18,y+460,W-36,42,g.menu.bind("buy"),CARD,16)

func app_team(u,s,y):
	var g=u.g
	for k in 4:
		var hired=s.care if k==3 else s.crew[k]
		var top=y+k*122
		var blocked=!g.can_manage(2) or s.minute>=1200.
		u.box(X+18,top,W-36,114,CARD,16)
		u.txt(["Mika","Noa","Sam","Jule"][k],X+36,top+7,120,32,20,u.PAPER)
		u.txt(["Einkauf","Barista","Service","Reinigung"][k],X+36,top+36,130,24,14,"b9cdc6")
		if !hired:
			u.txt("Noch nicht eingestellt",X+36,top+68,200,30,15,"8fa8a1")
			u.btn("Einstellen",X+W-158,top+62,122,40,g.menu.bind("team"),u.GREEN,15)
			continue
		var away=s.leave_until[k]>=s.day
		var state="Urlaub bis Tag %d"%s.leave_until[k] if away else ("Krank" if s.sick==k else ("Pause" if hired==2 else ("Im Dienst" if s.duty[k] else "Dienstfrei")))
		u.txt(state,X+160,top+7,W-196,30,15,u.GOLD if away or s.sick==k else u.MINT,2)
		u.txt("Motivation %d %%"%s.morale[k],X+160,top+34,W-196,24,14,"b9cdc6",2)
		u.btn(g.biz.M.SHIFTS[s.roster[k]]+"  ›",X+34,top+64,168,40,g.send.bind(420+k),u.GREEN,14,blocked)
		u.btn("Urlaub  12 €",X+212,top+64,148,40,g.send.bind(452+k),LINE,14,blocked or away or s.money<12)

static func forecast(day):
	return posmod(day*7+int(floori((day-1)/7.))%4,3)

static func sky(g,day,weather):
	return "Schnee" if weather==2 and g.biz.M.season({"day":day})==3 else ["Sonne","Wolken","Regen"][weather]

# [text, important] for one day of the calendar.
static func entries(g,day):
	var s=g.state
	var out=[]
	var E=events(g)
	if E!=null and !s.get("event",{}).is_empty() and s.event.day==day and s.event.stage<2: out.append([E.LIST[s.event.id][0],true])
	var D=duties(g)
	if D!=null and s.has("tax_base") and D.due_day(s)==day: out.append(["Steuer",false])
	if day%7==0: out.append(["Feiertag",false])
	elif day%5==0: out.append(["Preiskampf",false])
	for k in 4:
		if s.leave_until[k]>=day and (s.care if k==3 else s.crew[k]): out.append([["Mika","Noa","Sam","Jule"][k]+" im Urlaub",false])
	if D!=null and s.get("insured",0)==day: out.append(["Versicherung beginnt",false])
	return out

func app_kalender(u,s,y):
	for i in 7:
		var day=s.day+i
		var top=y+i*68
		u.box(X+18,top,W-36,61,u.GREEN if i==0 else CARD,14)
		u.txt("Heute" if i==0 else ("Morgen" if i==1 else "Tag %d"%day),X+34,top+4,84,28,16,u.PAPER)
		u.txt(sky(u.g,day,s.weather if i==0 else forecast(day)),X+34,top+31,84,24,13,u.MINT)
		var list=entries(u.g,day)
		var big=list.any(func(e): return e[1])
		var text="   ·   ".join(list.map(func(e): return e[0])) if list else "Keine Termine"
		var label=u.txt(text,X+124,top+5,W-160,51,15,u.GOLD if big else (u.PAPER if list else "8fa8a1"),0,true)
		label.max_lines_visible=2
	u.btn("Ereignisse ansehen" if s.has("event") else "Betriebsleitung",X+18,y+482,W-36,36,u.g.menu.bind("ereignis" if s.has("event") else "leitung"),CARD,15)

func app_bewertungen(u,s,y):
	var average=float(s.stars_total)/s.ratings if s.ratings else 0.
	u.box(X+18,y,W-36,138,CARD,18)
	u.txt("%.1f"%average if s.ratings else "–",X+36,y+16,112,72,50,u.GOLD)
	for i in 5:
		var star=symbol(u,APPS[5][2],X+158+i*40,y+28,34)
		star.modulate=Color(u.GOLD if average>=i+.5 else "41605a")
	u.txt("%d %s"%[s.ratings,"Bewertung" if s.ratings==1 else "Bewertungen"],X+158,y+68,200,28,15,u.PAPER)
	u.txt("Ab 4,0 Sternen kommen spürbar mehr Gäste." if average<4. else "Dein Ruf lockt zusätzliche Gäste an.",X+36,y+100,W-72,28,14,u.MINT)
	u.box(X+18,y+152,W-36,130,CARD,18)
	row(u,"Beschwerden heute",str(s.complaints),y+160,"ff9478" if s.complaints else "")
	row(u,"Erstattet","%d €"%s.refund,y+198)
	row(u,"Gäste gegangen",str(s.lost_today),y+236,"ff9478" if s.lost_today else "")
	if u.g.biz.has_method("guest_card"):
		var best=[]
		for i in 12: best.append(u.g.biz.guest_card(s,i))
		best.sort_custom(func(a,b): return a.visits>b.visits)
		u.txt("Treueste Gäste",X+24,y+294,W-48,30,16,u.MINT)
		for i in 3:
			var c=best[i]
			u.box(X+18,y+328+i*50,W-36,44,CARD,12)
			u.txt(c.name if c.visits else "Noch offen",X+34,y+328+i*50,120,44,16,u.PAPER if c.visits else "8fa8a1")
			if c.visits: u.txt("%d Besuche   ·   %d / 12"%[c.visits,c.stamps],X+150,y+328+i*50,W-186,44,14,"b9cdc6",2)
		u.btn("Alle Stammgäste",X+18,y+482,W-36,36,u.g.menu.bind("stamm"),CARD,15)

func app_karte(u,s,y):
	var g=u.g
	var here=g.guide.ground_position() if g.guide.has_method("ground_position") else g.pos
	for i in GOALS.size():
		var goal=GOALS[i]
		var top=y+i*52
		var active=g.destination==goal[0]
		var metres=here.distance_to(g.guide.GOALS[goal[0]])
		var b=u.btn("",X+18,top,W-36,45,u.route.bind(-1 if active else goal[0]),u.GREEN if active else CARD)
		b.tooltip_text=goal[1]
		u.txt(goal[1],X+36,top,190,45,17,u.PAPER)
		u.txt("Stopp" if active else "%d m"%ceili(metres),X+W-160,top,124,45,15,u.GOLD if active else u.MINT,2)
	u.txt("Tippe ein Ziel an. Der Weg erscheint im Spiel.",X+18,y+422,W-36,28,14,"8fa8a1",1)
	u.btn("Großer Stadtplan",X+18,y+460,W-36,46,g.menu.bind("journal"),CARD,16)

func app_zahlen(u,s,y):
	var profit=s.sales-s.expenses-s.payroll
	u.box(X+18,y,W-36,104,"4b5d86",20)
	u.txt("Ergebnis heute",X+38,y+10,250,26,15,"dfe6fa")
	u.txt("%+d €"%profit,X+38,y+36,300,54,36,"ffffff")
	u.box(X+18,y+118,W-36,166,CARD,18)
	row(u,"Verkäufe insgesamt",str(s.sold),y+126)
	row(u,"Schicht %d"%s.shift,"%d / 10 Gäste"%s.daily,y+164)
	row(u,"Selbst bedient",str(s.manual),y+202)
	row(u,"Lager voll zu","%d %%"%roundi(100.*(s.pantry[0]+s.pantry[1]+s.pantry[2]+s.pantry[3])/(4.*u.g.biz.Supplies.capacity(s))),y+240)
	var parts=[["Umsatz",s.sales,u.MINT],["Ausgaben",s.expenses,"e0714f"],["Löhne",s.payroll,u.GOLD]]
	var top=maxf(1.,maxf(s.sales,maxf(s.expenses,s.payroll)))
	for i in 3:
		u.txt(parts[i][0],X+36,y+300+i*46,110,34,15,"b9cdc6")
		u.box(X+140,y+311+i*46,160,12,LINE,6)
		if parts[i][1]>0: u.box(X+140,y+311+i*46,maxf(12,160.*parts[i][1]/top),12,parts[i][2],6)
		u.txt("%d €"%parts[i][1],X+W-100,y+300+i*46,64,34,15,u.PAPER,2)
	u.btn("Kassenbuch",X+18,y+460,W-36,46,u.g.menu.bind("finance"),CARD,16)

# Small reminder in the corner while walking around.
func hud(u):
	u.look.phone(unread(u.g))
