extends RefCounted
# What somebody from the team has on their mind, and how well you know each other.
# The rules are in spielsystem/anliegen.gd.
const T=preload("res://spielsystem/anliegen.gd")
const Preview=preload("res://interface/vorschau.gd")
const FACE=[8,5,10,21]
const WORK=["Einkauf","Barista","Service","Sauberkeit"]

static func key(s,g): return str([s.day,s.bond,s.money,s.crew,s.care,g.can_manage(2)])

static func page(u):
	var g=u.g
	var s=g.state
	T.init(s)
	u.header("Anliegen","Wer bei dir arbeitet, hat auch ein Leben. Gute Antworten bringen Vertrauen, und Vertrauen zahlt sich für immer aus.")
	if !s.bond.keep.is_empty(): u.txt("%d von 16 Andenken an der Wand"%s.bond.keep.size(),944,160,400,30,17,u.GREEN,2)
	var who=T.open(s)
	u.box(94,240,1250,262,u.INK,16)
	if who<0: quiet(u,s)
	else: talk(u,s,who)
	for role in 4: person(u,s,role,94+role*316)

static func talk(u,s,who):
	var g=u.g
	var entry=T.entry(s)
	Preview.face(u,FACE[who],112,258,128,who!=3,12+who)
	u.txt(T.NAMES[who]+"   ·   "+u.tr(WORK[who]),262,256,500,26,16,u.GOLD)
	u.txt(entry[0],262,280,760,40,27,u.PAPER)
	u.txt(entry[1],262,322,1050,54,18,u.MINT,0,true)
	var left=maxi(1,T.WAIT-(s.day-s.bond.since))
	u.txt("Wartet noch %d Tage"%left if left>1 else "Wartet nur noch heute",1060,256,262,26,15,"c9cede",2)
	for k in 3:
		var x=112+k*406
		var answer=entry[2][k]
		var cost=T.price(s,k)
		u.btn("",x,402,394,82,g.send.bind(T.ORDER+k),u.PAPER,16,!g.can_manage(2) or s.money<cost)
		u.txt(answer[0],x+18,410,360,30,19,u.INK)
		var hint="Kostet %d €"%cost if cost else "Kostet nichts"
		if answer[5] is String and answer[5]=="frei": hint+="   ·   "+u.tr("fehlt zwei Tage")
		if s.money<cost: hint="%d € fehlen"%(cost-s.money)
		u.txt(hint,x+18,444,360,26,15,u.SOFT)

static func quiet(u,s):
	u.txt("Gerade ist alles gut",126,262,900,44,29,u.PAPER)
	u.txt("Sobald jemand etwas auf dem Herzen hat, meldet sich das Telefon." if range(4).any(func(r): return T.hired(s,r)) else "Stell zuerst jemanden ein. Dann lernst du dein Team kennen.",126,308,1150,32,18,u.MINT)
	for i in mini(3,s.bond.log.size()):
		var line=s.bond.log[i]
		var y=354+i*44
		u.box(126,y,1186,38,"27524d",9)
		u.txt("Tag %d"%line[0],142,y+5,80,28,15,u.MINT)
		u.txt(T.NAMES[line[1]],226,y+5,90,28,16,u.GOLD)
		u.txt(line[3],322,y+5,860,28,16,u.PAPER)
		u.txt("%+d Vertrauen"%line[4],1120,y+5,176,28,15,u.GOLD if line[4]>0 else "e88b76",2)

static func person(u,s,role,x):
	var here=T.hired(s,role)
	var trust=T.trust(s,role) if here else 0
	u.box(x,516,302,204,u.PAPER,16)
	u.box(x+12,528,66,66,"dbe7dc",12)
	Preview.face(u,FACE[role],x+12,528,66,role!=3,12+role)
	u.txt(T.NAMES[role],x+90,526,196,32,21)
	u.txt("Vertrauen %d"%trust if here else "Noch nicht im Team",x+90,556,196,24,15,u.GREEN if here else u.SOFT)
	u.box(x+90,584,196,8,"dfe7e3",4)
	if trust: u.box(x+90,584,maxf(8.,1.96*trust),8,u.GOLD,4)
	for m in T.MARKS: u.box(x+89+1.96*m,581,2,14,u.INK if trust<m else u.GREEN,1)
	for m in 2:
		var perk=T.PERKS[role][m]
		var got=here and trust>=T.MARKS[m]
		var y=604+m*57
		u.box(x+12,y,278,52,u.INK if got else "edf1ef",10)
		u.txt(perk[0],x+24,y+3,200,25,16,u.GOLD if got else u.INK)
		if !got: u.txt("ab %d"%T.MARKS[m],x+220,y+3,60,25,14,u.SOFT,2)
		u.txt(perk[1],x+24,y+27,256,22,13,u.PAPER if got else u.SOFT)
