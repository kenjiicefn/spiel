extends RefCounted

static func page(ui):
	var g=ui.g
	var s=g.state
	var m=g.biz.M
	var blocked=!g.host or s.minute>=1200.
	ui.header("Betriebsleitung","Tag %d   /   %s   ·   %s   ·   %s"%[s.day,m.SEASON[m.season(s)],["Sonne","Wolken","Niederschlag"][s.weather],"Feiertag" if s.day%7==0 else ("Preiskampf" if s.day%5==0 else "Normalbetrieb")])
	ui.tab("Kassenbuch",1100,145,242,46,"finance")
	ui.box(94,247,397,460,ui.INK)
	var avg="–" if !s.ratings else "%.1f"%(float(s.stars_total)/s.ratings)
	ui.txt("Ruf   %s / 5    ·    %d Stimmen"%[avg,s.ratings],114,258,358,37,19,ui.GOLD)
	ui.txt("Heute   %d gegangen   ·   %d Beschwerden"%[s.lost_today,s.complaints],114,298,361,34,16,ui.PAPER)
	ui.txt("Kredit   %d / 500 €   ·   3 %% am Tag"%s.debt,114,340,355,30,17,ui.PAPER)
	for i in 2:
		ui.btn(["+100 € leihen","100 € tilgen"][i],114+i*184,379,172,40,g.send.bind(401+i),ui.GREEN,16,blocked)
	ui.txt("Verschleiß %d %%   ·   Teamenergie %d %%"%[s.wear,s.team_energy],114,430,355,34,17,ui.PAPER)
	ui.btn("Warten   ·   %d €"%(5+floori(s.wear/5.)),114,469,354,42,g.send.bind(403),ui.GOLD,17,blocked or s.wear==0)
	ui.btn("Schulung %d / 5   ·   60 €"%s.training,114,520,354,42,g.send.bind(404),ui.GREEN,17,blocked or s.training>=5)
	ui.btn("Leitung entlassen" if s.manager else "Leitung   ·   150 € + 6 € täglich",114,571,354,42,g.send.bind(405),ui.GREEN,17,blocked)
	ui.txt("Leitung spart Energie und wartet automatisch ab 85 %. Schulung verkürzt die Zubereitung.",114,621,353,72,16,ui.MINT,0,true)
	for j in 8:
		var x=511+j%2*425
		var y=247+floori(j/2.)*117
		var owned=m.has_site(s,j)
		ui.box(x,y,408,108,ui.PAPER)
		ui.txt(m.PROJECTS[j],x+16,y+11,228,34,21)
		ui.txt("Stufe %d   ·   %s"%[m.LEVELS[j],m.BENEFIT[j]],x+16,y+54,386,40,16,ui.SOFT)
		ui.btn("Aktiv" if owned else "%d €"%m.COST[j],x+265,y+11,128,40,g.send.bind(410+j),ui.GOLD,17,blocked or owned or s.money<m.COST[j] or g.Progress.rank(s)<m.LEVELS[j] or (j>0 and !m.has_site(s,j-1)))
