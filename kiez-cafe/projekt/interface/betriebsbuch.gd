extends RefCounted

static func page(ui):
	var g=ui.g
	var s=g.state
	var m=g.biz.M
	var blocked=!g.can_manage(2) or s.minute>=1200.
	ui.header("Betriebsleitung","Tag %d   /   %s   ·   %s   ·   %s"%[s.day,m.SEASON[m.season(s)],["Sonne","Wolken","Niederschlag"][s.weather],"Feiertag" if s.day%7==0 else ("Preiskampf" if s.day%5==0 else "Normalbetrieb")])
	if s.has("leave_until"): ui.tab("Wartung",650,145,176,46,"wartung")
	if s.has("roster"): ui.tab("Schichten",842,145,236,46,"schichten")
	ui.tab("Kassenbuch",1100,145,242,46,"finance")
	ui.box(94,247,397,460,ui.INK)
	var avg="–" if !s.ratings else "%.1f"%(float(s.stars_total)/s.ratings)
	ui.txt("Ruf   %s / 5    ·    %d %s"%[avg,s.ratings,"Stimme" if s.ratings==1 else "Stimmen"],114,258,358,37,19,ui.GOLD)
	ui.txt("Heute   %d gegangen   ·   %d Beschwerden"%[s.lost_today,s.complaints],114,298,361,34,16,ui.PAPER)
	ui.txt("Kredit   %d / 500 €   ·   3 %% am Tag"%s.debt,114,340,355,30,17,ui.PAPER)
	for i in 2:
		ui.btn(["+100 € leihen","100 € tilgen"][i],114+i*184,379,172,40,g.send.bind(401+i),ui.GREEN,16,blocked)
	ui.txt("Verschleiß %d %%   ·   Teamenergie %d %%"%[s.wear,s.team_energy],114,430,355,34,17,ui.PAPER)
	var device="Geräte"
	if s.has("device_wear") and s.wear>0:
		var idx=s.device_wear.find(s.wear)
		device=["Espresso","Latte","Ofen","Grill"][idx] if idx<4 else g.Ausbau.MACHINES[idx-4][0]
	ui.btn(device+" · alle warten · %d €"%(5+floori(s.wear/5.)),114,469,354,42,g.send.bind(403),ui.GOLD,17,blocked or s.wear==0)
	ui.btn("Team voll geschult" if s.training>=5 else "Schulung %d / 5   ·   60 €"%s.training,114,520,354,42,g.send.bind(404),ui.GREEN,17,blocked or s.training>=5)
	ui.btn("Leitung entlassen" if s.manager else "Leitung   ·   150 € + 6 € täglich",114,571,354,42,g.send.bind(405),ui.GREEN,17,blocked)
	if s.has("relief") and s.money<0:
		ui.btn("Sanieren · auf 50 € · 12 % vom Umsatz",114,630,354,51,g.send.bind(429),ui.GOLD,15,blocked or s.day-s.sanitation_day<7)
	elif s.get("relief",0)>0:
		ui.txt("Sanierung · %d € offen · 12 %% vom Umsatz, mindestens 25 € bleiben."%s.relief,114,621,353,72,16,ui.MINT,0,true)
	else: ui.txt("Leitung spart Energie und wartet automatisch ab 85 %. Schulung verkürzt die Zubereitung.",114,621,353,72,16,ui.MINT,0,true)
	for j in 8:
		var x=511+j%2*425
		var y=247+floori(j/2.)*117
		var owned=m.has_site(s,j)
		ui.box(x,y,408,108,ui.PAPER)
		ui.Preview.model(ui,"ausbau/modelle/Firma%d.res"%j,x+10,y+9,92,90,-.35)
		if !owned: ui.root.get_child(-1).modulate.a=.55
		ui.txt(m.PROJECTS[j],x+112,y+11,168,34,19)
		ui.txt("Stufe %d   ·   %s"%[m.LEVELS[j],m.BENEFIT[j]],x+112,y+54,286,44,14,ui.SOFT,0,true)
		ui.btn("Aktiv" if owned else "%d €"%m.COST[j],x+286,y+11,110,40,g.send.bind(410+j),ui.GOLD,17,blocked or owned or s.money<m.COST[j] or g.Progress.rank(s)<m.LEVELS[j] or (j>0 and !m.has_site(s,j-1)))

static func shifts(ui):
	var g=ui.g
	var s=g.state
	ui.header("Schichtplan","Früh und Spät wiederholen sich täglich. Ein freier Tag endet am nächsten Morgen.")
	ui.tab("Betriebsleitung",1090,145,257,46,"leitung")
	for i in 4:
		var y=247+i*106
		var hired=s.care if i==3 else s.crew[i]
		var status="Unbesetzt" if !hired else ("Pause" if hired==2 else ("Im Dienst" if s.duty[i] else "Dienstfrei"))
		ui.box(94,y,1250,92,ui.PAPER)
		var blocked=!hired or !g.can_manage(2) or s.minute>=1200.
		var holiday=hired and s.get("leave_until",[0,0,0,0])[i]>=s.day
		if holiday: status="Urlaub bis Tag %d"%s.leave_until[i]
		elif s.get("sick",-1)==i: status="Krank"
		ui.box(103,y+8,76,76,ui.MINT,12)
		ui.Preview.face(ui,[8,5,10,21][i],103,y+8,76,i!=3,12+i)
		ui.txt(["Mika · Einkauf","Noa · Barista","Sam · Service","Jule · Reinigung"][i],194,y+5,190,34,19)
		ui.txt(status,388,y+5,140,34,15,ui.GREEN if status=="Im Dienst" else ui.SOFT)
		var known=s.has("morale") and hired
		if known:
			var mood=int(s.morale[i])
			var tone="9e372b" if mood<40 else ("c9862f" if mood<70 else ui.GREEN)
			ui.txt("Motivation",194,y+37,104,26,15,ui.SOFT)
			ui.box(302,y+47,170,8,"d4ded7",4)
			ui.box(302,y+47,maxf(8.,1.7*mood),8,tone,4)
			ui.txt("%d %%"%mood,480,y+37,58,26,15,tone)
			ui.txt("Stufe %d   ·   %d Einsätze"%[s.stars[i],s.strain[i]],194,y+61,344,26,15,ui.SOFT)
		# The day as a strip, the working hours stand out.
		var plan=s.roster[i]
		var liked=g.biz.M.get_script_constant_map().get("Concept")
		ui.box(552,y+62,222,14,"d4ded7",7)
		if hired and !holiday and plan<3: ui.box(552+(111 if plan==2 else 0),y+62,222 if plan==0 else 111,14,ui.GREEN,7)
		if liked!=null: ui.txt(["","Mag die Frühschicht","Mag die Spätschicht"][liked.SHIFT[i]],552,y+40,222,20,13,ui.GREEN if plan==liked.SHIFT[i] else ui.SOFT)
		ui.btn(g.biz.M.SHIFTS[plan]+"   ›",552,y+6,222,34,g.send.bind(420+i),ui.GREEN,17,blocked)
		if known:
			if s.stars[i]>=5: ui.txt("Höchste Stufe",788,y+26,150,40,16,ui.SOFT,1)
			else: ui.btn("Befördern %d €"%(35*s.stars[i]),788,y+22,150,48,g.send.bind(430+i),ui.GOLD,16,blocked)
			if s.contracts[i]: ui.txt("Festvertrag",950,y+26,130,40,16,ui.GREEN,1)
			else: ui.btn("Fest · 4 €/Tag",950,y+22,130,48,g.send.bind(438+i),ui.INK,15,blocked)
			ui.btn("Kündigen",1222,y+22,110,48,g.send.bind(434+i),"984832",15,blocked or hired!=2)
		if s.has("leave_until"):
			ui.btn("Urlaub · 12 €",1092,y+22,118,48,g.send.bind(452+i),ui.INK,15,blocked or holiday or s.money<12)
	ui.txt("Urlaub gilt heute und morgen. Je Morgen +35 Motivation. Vor Kündigung im Teammenü pausieren.",100,682,1230,38,16,ui.SOFT)

# Model of every machine and its lid. The coffee machines follow the shop.
const DEVICES=[[],[],["laden/ofen/Etagenofen.scn"],["produkte/bar/Presse.scn","produkte/bar/Deckel.scn",Vector3(0,.202,-.224)],
	["ausbau/kuechentechnik/Steinofen.scn"],["ausbau/kuechentechnik/WaffelPlatte.scn","ausbau/kuechentechnik/WaffelDeckel.scn",Vector3(0,.36,-.31)],["ausbau/kuechentechnik/Milcheis.scn"],
	["ausbau/kuechentechnik/Walze.scn"],["ausbau/kuechentechnik/Mixer.scn"],["ausbau/kuechentechnik/PaniniPlatte.scn","ausbau/kuechentechnik/PaniniDeckel.scn",Vector3(0,.36,-.31)]]
static func device(i,s):
	var n=Node3D.new()
	var path="" if i<2 else DEVICES[i][0]
	if i<2: path="produkte/bar/Siebtraeger%s.scn"%(str(s.brewer[i]) if s.brewer[i] else "")
	n.add_child(load("res://"+path).instantiate())
	if DEVICES[i].size()>1:
		var lid=load("res://"+DEVICES[i][1]).instantiate()
		lid.position=DEVICES[i][2]
		n.add_child(lid)
	return n

static func maintenance(ui):
	var g=ui.g
	var s=g.state
	ui.header("Gerätewartung","Ab 100 % steht die Maschine still. Vor einer Einzelwartung die laufende Zubereitung abschließen.")
	ui.tab("Betriebsleitung",1090,145,257,46,"leitung")
	for i in 10:
		var x=94+(i%2)*636
		var y=244+floori(i/2.)*93
		var title=["Espresso","Latte","Ofen","Grill"][i] if i<4 else g.Ausbau.MACHINES[i-4][0]
		var owned=i<3 or (i==3 and s.oven) or (i>=4 and s.machines[i-4])
		var wear=s.device_wear[i]
		var busy=false
		for j in s.jobs.size():
			if s.jobs[j]>0 and g.biz.M.device(j)==i: busy=true
		var cost=2+ceili(wear*.12)
		var status="Nicht gekauft" if !owned else ("In Betrieb" if busy else ("Defekt" if wear>=100 else "Verschleiß"))
		var tone="9e372b" if wear>=85 else ui.GREEN
		ui.box(x,y,615,82,ui.PAPER)
		ui.Preview.fitted(ui,device(i,s),x+10,y+6,84,70)
		if !owned: ui.root.get_child(-1).modulate.a=.4
		ui.txt(title,x+106,y+8,170,32,19)
		ui.txt(status,x+106,y+40,160,29,15,ui.SOFT)
		if !owned: continue
		ui.txt("%d %%"%wear,x+280,y+8,110,30,17,tone)
		ui.box(x+280,y+48,120,8,"d4ded7",4)
		if wear: ui.box(x+280,y+48,1.2*wear,8,tone,4)
		ui.btn("Warten · %d €"%cost if wear else "Wie neu",x+415,y+16,186,50,g.send.bind(442+i),ui.GREEN,17,!g.can_manage(1) or busy or !wear or s.money<cost or s.minute>=1200.)
