extends RefCounted
const P=preload("res://ausbau/progress.gd")
const W=preload("res://spielsystem/winter.gd")
const HINTS=[
	[3,"Möbel einrichten","B  ·  Anvisieren und mit E aufnehmen","R dreht, X lagert Zusatzmöbel ein."],
	[5,"Neue Rezepte","M   →   Speisekarte","Verkäufe schalten Lizenzen frei."],
	[12,"Ladenschutz verfügbar","M   →   Personal   →   Wachdienst","Alex schützt die fertigen Waren."],
	[20,"Kassenschutz verfügbar","M   →   Personal   →   Wachdienst","Schütze die Kasse vor Zahlungsverlust."],
	[30,"Bestellterminals verfügbar","M   →   Einrichtung   →   Wohnstudio","Zwei Geräte im Erdgeschoss möglich."]
]
var text=[]
var remaining=0.
var previous=null

func step(g,dt):
	if !g.playing or g.shot or g.lesson.active or !g.host:
		text=[]
		return
	var s=g.state
	var level=P.rank(s)
	if !is_same(previous,s):
		previous=s
		text=[]
		remaining=0.
	if !s.has("guide_seen"): s.guide_seen={}
	var seen=s.guide_seen
	if !seen.has("first") and level>=2:
		var skill=s.skills.find(1)
		if skill<0 and P.points(s)>0:
			text=["Auftrag   ·   Dein erstes Upgrade","L   →   Kontaktgrill auswählen","1 Punkt einsetzen, dann Grill kaufen."]
			return
		var target=-1
		for i in [3,4,5,9,10,11]:
			if s.skills[i] and !s[["oven","fast","bulk","level","terrace","tips"][[3,4,5,9,10,11].find(i)]]:
				target=i
				break
		if target>=0 and !s.oven and !s.fast and !s.bulk and !s.level and !s.terrace and !s.tips:
			text=["Auftrag   ·   "+P.NODES[target][0],"M   →   Ausbau   →   Kaufen",P.NODES[target][1]]
			return
		if skill>=0 and skill<3 and !s.crew[skill] and level==2:
			text=["Auftrag   ·   "+P.NODES[skill][0],"M   →   Personal   →   Einstellen",P.NODES[skill][1]]
			return
		seen.first=true
		text=["Erstes Upgrade geschafft","L öffnet die Talenttafel.","M führt dich wieder ins Büro."]
		remaining=6.
	if g.page!="" or g.build.active: return
	if remaining>0:
		remaining-=dt
		return
	text=[]
	for row in HINTS:
		var id=str(row[0])
		if level>=row[0] and !seen.has(id):
			seen[id]=true
			if level>row[0]+1: continue
			text=row.slice(1)
			remaining=10.
			return
	for i in range(10,W.MENU.size()):
		var dish=W.MENU[i]
		var key="dish"+str(i)
		if s.winter.sold>=dish[5] and !(s.winter.recipes&(1<<i)) and !seen.has(key):
			seen[key]=true
			text=["Neu   ·   "+dish[0],"M   →   Speisekarte   →   Spezialitäten","Lizenz für %d € verfügbar."%dish[4]]
			remaining=9.
			return

func draw(ui,x,y):
	if text.is_empty(): return
	var look=ui.look
	look.glass(Rect2(x,y,look.RIGHT,112),15)
	for i in 3: look.put(ui.g.controls.named(tr(text[i])),x+20,y+31+i*31,17 if !i else 16,look.GOLD if !i else look.PAPER,look.RIGHT-40)
