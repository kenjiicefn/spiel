extends RefCounted

static func page(ui):
	var g=ui.g
	var s=g.state
	var m=g.biz.M
	var blocked=!g.host or s.minute>=1200.
	ui.header("Betriebsleitung","Tag %d   /   %s   ·   %s   ·   %s"%[s.day,m.SEASON[m.season(s)],["Sonne","Wolken","Niederschlag"][s.weather],"Feiertag" if s.day%7==0 else ("Preiskampf" if s.day%5==0 else "Normalbetrieb")])
	if s.has("roster"): ui.tab("Schichten",842,145,236,46,"schichten")
	ui.tab("Kassenbuch",1100,145,242,46,"finance")
	ui.box(94,247,397,460,ui.INK)
	var avg="–" if !s.ratings else "%.1f"%(float(s.stars_total)/s.ratings)
	ui.txt("Ruf   %s / 5    ·    %d Stimmen"%[avg,s.ratings],114,258,358,37,19,ui.GOLD)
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
	ui.btn("Schulung %d / 5   ·   60 €"%s.training,114,520,354,42,g.send.bind(404),ui.GREEN,17,blocked or s.training>=5)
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
		ui.txt(m.PROJECTS[j],x+16,y+11,228,34,21)
		ui.txt("Stufe %d   ·   %s"%[m.LEVELS[j],m.BENEFIT[j]],x+16,y+54,386,40,16,ui.SOFT)
		ui.btn("Aktiv" if owned else "%d €"%m.COST[j],x+265,y+11,128,40,g.send.bind(410+j),ui.GOLD,17,blocked or owned or s.money<m.COST[j] or g.Progress.rank(s)<m.LEVELS[j] or (j>0 and !m.has_site(s,j-1)))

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
		var blocked=!hired or !g.host or s.minute>=1200.
		if s.get("sick",-1)==i: status="Krank"
		ui.txt(["Mika · Einkauf","Noa · Barista","Sam · Service","Jule · Reinigung"][i],115,y+8,236,36,19)
		ui.txt(status,345,y+8,136,36,16,ui.SOFT)
		if s.has("morale") and hired:
			ui.txt("Stufe %d · Motivation %d %% · %d Einsätze"%( [s.stars[i],s.morale[i],s.strain[i]] ),115,y+44,360,35,15,ui.SOFT)
			ui.btn("Maximal" if s.stars[i]>=5 else "Befördern %d €"%(35*s.stars[i]),725,y+17,193,58,g.send.bind(430+i),ui.GREEN,16,blocked or s.stars[i]>=5)
			ui.btn("Festvertrag" if s.contracts[i] else "Fest · 4 €/Tag",932,y+17,190,58,g.send.bind(438+i),ui.GOLD,16,blocked or s.contracts[i]==1)
			ui.btn("Kündigen",1136,y+17,187,58,g.send.bind(434+i),"984832",16,blocked or hired!=2)
		ui.btn(g.biz.M.SHIFTS[s.roster[i]]+"   ›",490,y+17,220,58,g.send.bind(420+i),ui.GREEN,17,blocked)
	ui.txt("Festverträge verbessern die Erholung. Bei Überlastung droht Krankheit. Vor einer Kündigung im Teammenü pausieren.",100,682,1230,38,16,ui.SOFT)
