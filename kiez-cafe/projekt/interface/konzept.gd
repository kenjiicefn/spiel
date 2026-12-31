extends RefCounted
# Direction of the café, the guests it attracts and the talents of the team.
const C=preload("res://spielsystem/konzept.gd")
const Guests=preload("res://spielsystem/gaestegruppen.gd")
const Preview=preload("res://interface/vorschau.gd")
const STATIONS=["","Becherstation","Filterbar","Brotregal"]
const PALE="e2ebe3"
const FACES=[1,9,4,14,20]
const TONE=["d9e4e7","dbe7dc","e8ddca","ecdcc8"]

static func show(u,key,value):
	u.set_meta(key,value)
	u.refresh()

static func key(s,g):
	return str([s.concept,s.concept_up,s.concept_day,s.talents,s.group_count,s.group_happy,s.day,s.money,s.stars,s.crew,s.care,s.roster,s.pricing,int(s.minute/60.),g.can_manage(4),g.can_manage(2)])

static func page(u):
	var view=u.get_meta("concept_view",0)
	u.header("Ausrichtung",["Entscheide, wofür dein Café bekannt sein soll. Jede Richtung spielt sich anders.","Jeder Gast hat einen Wunsch. Erfüllst du ihn, gibt es mehr Sterne und Trinkgeld."][view])
	for i in 2: u.btn(["Richtung","Gäste"][i],1010+i*168,147,160,46,show.bind(u,"concept_view",i),u.INK if i==view else PALE,18)
	if view: guests(u,u.g.state)
	else: directions(u,u.g.state)

static func directions(u,s):
	var g=u.g
	for k in 4:
		var x=94+k*316
		var data=C.CONCEPTS[k]
		var on=C.on(s)==k
		u.box(x,240,302,300,u.INK if on else u.PAPER,18)
		u.box(x+12,252,278,96,"27524d" if on else TONE[k],12)
		if k==0: Preview.dish(u,1,x+103,252,96)
		elif ResourceLoader.exists("res://produkte/bar/%s.scn"%STATIONS[k]):
			var art=Node3D.new()
			art.add_child(load("res://produkte/bar/%s.scn"%STATIONS[k]).instantiate())
			Preview.draw(u,art,x+12,252,278,96,.26,.8,.3,.16)
		u.txt(data[0],x+16,352,270,34,22,u.PAPER if on else u.INK)
		var y=386
		for line in data[1]:
			u.txt(line,x+16,y,274,24,15,u.MINT if on else u.GREEN)
			y+=23
		if data[2]: u.txt(data[2],x+16,y+1,274,42,15,"f0c9a8" if on else "8a4a2c",0,true)
		var why=C.refusal(s,k)
		var label=why if why else ("Wählen   ·   kostenlos" if s.concept_day<0 else "Wechseln   ·   %d €"%C.SWITCH)
		u.btn(label,x+12,496,278,36,g.send.bind(C.ORDER+k),"3a6057" if on else u.GREEN,16,why!="" or !g.can_manage(4))
	var now=C.on(s)
	u.box(94,554,1250,166,u.PAPER,18)
	if now==0:
		u.txt("Im Kiezcafé läuft alles wie gewohnt.",118,574,700,36,22)
		u.txt("Ab Stufe %d legst du dich auf eine Richtung fest. Die erste Wahl ist kostenlos, ein späterer Wechsel kostet %d € und geht alle %d Tage. Jede Richtung hat drei eigene Ausbauten."%[C.LEVEL,C.SWITCH,C.WAIT],118,614,1190,70,18,u.SOFT,0,true)
		return
	for k in 3:
		var x=118+k*412
		var data=C.UPGRADES[now-1][k]
		var owned=C.has(s,now,k)
		u.txt(data[0],x,564,376,34,21)
		u.txt(data[3],x,598,376,46,16,u.SOFT,0,true)
		var label="Eingerichtet" if owned else "Kaufen   ·   %s €"%u.look.grouped(data[2])
		if !owned and k and !C.has(s,now,k-1): label="Zuerst "+C.UPGRADES[now-1][k-1][0]
		elif !owned and u.P.rank(s)<data[1]: label="Ab Stufe %d"%data[1]
		elif !owned and s.money<data[2]: label="%d € fehlen"%(data[2]-s.money)
		u.btn(label,x,658,376,46,u.g.send.bind(C.ORDER+10+(now-1)*3+k),u.GREEN,17,!label.begins_with("Kaufen") or !u.g.can_manage(4))

static func guests(u,s):
	var w=Guests.weights(s)
	var sum=w[0]+w[1]+w[2]+w[3]+w[4]
	var open=u.P.rank(s)>=Guests.LEVEL
	for k in 5:
		var x=94+k*252
		var data=Guests.GROUPS[k]
		u.box(x,240,242,480,u.PAPER,18)
		u.box(x+12,252,218,150,["d9e4e7","e8ddca","dbe7dc","ecdcc8","e2ebe3"][k],12)
		Preview.face(u,FACES[k],x+46,252,150)
		u.txt(data[0],x+16,410,212,34,22)
		u.txt(data[1],x+16,444,212,48,16,u.SOFT,0,true)
		var share=roundi(100.*w[k]/sum) if open else (100 if k==4 else 0)
		u.txt("Um diese Zeit",x+16,498,130,26,15,u.SOFT)
		u.txt("%d %%"%share,x+146,498,80,26,17,u.INK,2)
		u.box(x+16,526,210,8,"dfe7e3",4)
		if share: u.box(x+16,526,maxf(8.,2.1*share),8,u.GOLD,4)
		u.txt("Geduld",x+16,546,120,26,15,u.SOFT)
		u.txt(["wenig","normal","viel"][0 if data[2]<.95 else (1 if data[2]<1.12 else 2)],x+126,546,100,26,17,u.INK,2)
		var n=s.group_count[k]
		u.txt("Bedient",x+16,576,120,26,15,u.SOFT)
		u.txt(str(n),x+126,576,100,26,17,u.INK,2)
		u.txt("Zufrieden",x+16,606,120,26,15,u.SOFT)
		u.txt("%d %%"%roundi(100.*s.group_happy[k]/n) if n else "–",x+126,606,100,26,17,u.GREEN,2)
		var liked=data[3].slice(0,3).map(func(item): return u.g.FOOD[item])
		u.txt("Mögen "+", ".join(liked) if !liked.is_empty() else "Nehmen, was es gibt",x+16,644,212,66,15,u.SOFT,0,true)
	if !open: u.txt("Ab Stufe %d kommen alle Gästegruppen."%Guests.LEVEL,560,201,438,36,17,u.GREEN,2)

static func talents(u):
	var g=u.g
	var s=g.state
	u.header("Eigenschaften des Teams","Bei zwei und bei vier Sternen entscheidest du dich für eines von zwei Talenten. Die Wahl bleibt, solange die Person bei dir arbeitet.")
	u.tab("Stammteam",1140,147,204,46,"team")
	for role in 4:
		var x=94+role*316
		var hired=s.care if role==3 else s.crew[role]
		u.box(x,240,302,480,u.PAPER,18)
		u.box(x+12,252,84,84,"dbe7dc",12)
		Preview.face(u,[8,5,10,21][role],x+12,252,84,role!=3,12+role)
		u.txt((g.biz.TEAM[role][0] if role<3 else "Jule"),x+108,254,180,34,23)
		u.txt("%d von 5 Sternen"%s.stars[role] if hired else "Noch nicht im Team",x+108,286,186,26,16,u.GREEN if hired else u.SOFT)
		u.txt("Mag die Frühschicht" if C.SHIFT[role]==1 else "Mag die Spätschicht",x+108,310,186,26,15,u.SOFT)
		u.txt(C.NATURE[role],x+16,342,274,46,15,u.INK,0,true)
		for tier in 2:
			var y=394+tier*162
			u.txt("Talent bei %d Sternen"%C.NEED[tier],x+16,y,270,24,15,u.SOFT)
			for choice in 2:
				var data=C.TALENTS[role][tier][choice]
				var got=s.talents[role][tier]
				var top=y+26+choice*66
				var free=hired and got<0 and s.stars[role]>=C.NEED[tier] and g.can_manage(2)
				if got==choice: u.box(x+12,top,278,60,u.INK,12)
				else: u.btn("",x+12,top,278,60,g.send.bind(C.ORDER+20+role*4+tier*2+choice),PALE if free else "edf1ef",16,!free)
				u.txt(data[0],x+26,top+5,254,28,18,u.GOLD if got==choice else (u.INK if free else u.SOFT))
				u.txt(data[1],x+26,top+31,254,24,14,u.PAPER if got==choice else u.SOFT)
