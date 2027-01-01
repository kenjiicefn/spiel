extends RefCounted

static func select(u,value,key):
	u.g.preference(value,key)
	u.refresh()

static func choose(u,level):
	u.g.options.set_value("game","graphics_auto",level<0)
	if level>=0: u.g.preference(level,"graphics")
	else: u.g.apply_options()
	u.g.options.save("user://settings.cfg")
	u.refresh()

static func show(u):
	var g=u.g
	var profiles=g.Graphics
	var i=profiles.index(g.options)
	var limit=profiles.limit(g.options)
	var dark="20473e"
	u.box(581,58,804,690,"0c2723f5",26)
	var auto=profiles.automatic(g.options)
	u.txt("Grafikprofil",624,101,600,65,41,u.PAPER)
	u.txt("Das Spiel misst die Bildrate und wählt selbst. Gerade läuft %s."%u.tr(profiles.NAMES[i]) if auto else "Fest eingestellt. Automatisch passt das Profil an deinen Rechner an.",624,172,718,60,18,u.MINT,0,true)
	u.btn("Automatisch",624,253,170,49,choose.bind(u,-1),u.GOLD if auto else dark,18)
	for j in 4:
		u.btn(profiles.NAMES[j],804+136*j,253,128,49,choose.bind(u,j),u.GOLD if i==j and !auto else dark,18)
	u.box(624,324,718,114,"173a32",12)
	var data=[["3D-Auflösung","%d %%"%roundi(profiles.SCALE[i]*100)],["Kantenglättung",["Aus","Aus","2× MSAA","4× MSAA"][i]],["Sonnenschatten","Aus" if i==0 else "%d m"%profiles.RANGE[i]]]
	for j in 3:
		u.txt(data[j][0],651+j*235,339,207,32,16,u.MINT)
		u.txt(data[j][1],651+j*235,372,207,44,24,u.PAPER)
	u.txt("Bildratenlimit",624,461,488,43,24,u.PAPER)
	for j in profiles.LIMITS.size():
		var fps=profiles.LIMITS[j]
		u.btn("Offen" if !fps else str(fps),624+121*j,519,113,46,select.bind(u,fps,"fps_limit"),u.GOLD if limit==fps else dark,18)
	u.txt("F3   ·   Bildrate und Bildzeiten im Spiel einblenden",624,591,718,37,18,u.MINT)
	u.txt("Änderungen werden sofort gespeichert. Bei Rucklern zuerst das Grafikprofil reduzieren. Das Menü bleibt scharf.",624,638,711,68,17,u.PAPER,0,true)

static func bindings(u):
	var c=u.g.controls
	var dark="20473e"
	u.box(581,58,804,690,"0c2723f5",26)
	u.txt("Tastatur",624,140,420,58,38,u.PAPER)
	u.btn("Zurücksetzen",1125,150,217,46,c.reset.bind(u.g),dark,18)
	for i in 6:
		var x=624+(i%2)*367
		var y=225+int(i/2)*68
		u.box(x,y,350,56,"173a32",9)
		u.txt(c.LABELS[i],x+16,y+7,157,42,18,u.PAPER)
		var waiting=c.capture==i
		u.btn("Taste …" if waiting else c.label(i),x+174,y+6,168,44,c.listen.bind(u.g,i),u.GOLD if waiting else dark,18)
	u.txt(c.notice if c.notice else "Feld wählen und neue Taste drücken. Esc bricht die Eingabe ab.",625,431,716,40,18,u.MINT)
	u.txt("Gamepad",624,491,480,51,30,u.PAPER)
	var pad=[["Linker Stick","Laufen"],["Rechter Stick","Umsehen"],["A  /  X","Aktion / Sprung"],["LB  /  RB","Sprint / Drehen"],["Y  /  Back","Büro / Karte"],["Start  /  B","Pause / Zurück"],["Kreuz  ↑  ↓","Handy / Fegen"],["Kreuz  ←  →","Ablegen / Tür, Sitzen"],["L-Stick","Bauen"],["R-Stick","Einkaufskorb"],["LT","Im Koop zeigen"],["LB  /  RB","Menü: Bereich"]]
	for i in pad.size():
		var x=624+i%2*365
		var y=540+int(i/2)*33
		u.txt(pad[i][0],x,y,141,33,16,u.GOLD)
		u.txt(pad[i][1],x+145,y,212,33,17,u.PAPER)
