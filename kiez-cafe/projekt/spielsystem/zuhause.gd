extends RefCounted
# Where the player lives. The story starts in a cellar hole with the last savings,
# later come better homes, furniture in four grades and three extras for each home.
# What happens there in the evening decides how well the next day at work goes.
const Progress=preload("res://ausbau/progress.gd")
const Post=preload("res://spielsystem/post.gd")
# 0-4 buy or move, 10-17 furniture, 20-34 extras, 40-45 evening tasks,
# 50 go to sleep, 60-62 the story, 70-75 a task done with care, from 80 answers to letters.
const ORDER=1700
const LAST=1804
const SAVINGS=12060
const SHOP=12000
# Name, place, level, price, costs a day, best furniture grade, comfort.
const HOMES=[
	["Kellerbude","Hinterhof, unter dem Gehweg",1,0,0,1,0],
	["Altbauzimmer","Dritter Stock über der Kiezstraße",5,2400,6,2,3],
	["Loft","Alte Druckerei am Marktplatz",14,16000,22,3,6],
	["Stadthaus","Mit Garten hinter dem Stadtpark",26,62000,60,3,10],
	["Penthouse","Ganz oben über den Dächern",40,190000,160,3,16]]
const WORDS=["Feucht, dunkel, aber umsonst: Sie gehört deinem Onkel.","Stuck, Kachelofen und zwei Fenster zur Straße.","Ziegel, Stahl und vier Meter Luft über dir.","Kamin, Gartentür und Platz für einen Flügel.","Marmor, Glas auf drei Seiten und die Stadt darunter."]
const SLOTS=["Bett","Küche","Bad","Sofa","Schreibtisch","Schrank","Licht","Teppich"]
const MODELS=["Bett","Kueche","Bad","Sofa","Schreibtisch","Schrank","Licht","Teppich"]
const GRADES=[
	["Matratze auf dem Boden","Kochplatte","Zinkwanne","Durchgesessenes Sofa","Türblatt auf Böcken","Kleiderstange","Baustrahler","Fleckiger Läufer"],
	["Kiefernbett","Küchenzeile","Duschbad","Kleines Sofa","Holzschreibtisch","Kleiderschrank","Stehlampe","Streifenteppich"],
	["Polsterbett","Landhausküche","Regendusche","Ledersofa","Nussbaumtisch","Spiegelschrank","Dreibeinlampe","Rautenteppich"],
	["Himmelbett","Marmorküche","Wanne mit Goldfüßen","Loungesofa","Marmortisch","Begehbarer Schrank","Kugelleuchte","Designerteppich"]]
const COST=[[0,140,980,7200],[0,220,1900,14500],[0,180,1600,12800],[0,160,1350,9800],[0,90,720,5600],[0,110,840,6900],[0,45,320,2600],[0,40,290,2400]]
const EXTRAS=[
	["Heizlüfter",35],["Lichterkette",18],["Poster",12],
	["Bücherwand",420],["Plattenspieler",560],["Zimmerjungle",190],
	["Kicker",2400],["Boxsack",900],["Heimkino",5200],
	["Kamin",12500],["Konzertflügel",28000],["Sauna",19500],
	["Whirlpool",42000],["Aquarium",36000],["Goldene Bar",75000]]
const ART=["Heizluefter","Lichterkette","Poster","Buecherwand","Plattenspieler","Zimmerjungle","Kicker","Boxsack","Heimkino","Kamin","Fluegel","Sauna","Whirlpool","Aquarium","Goldbar"]
# Evening tasks: name, piece of furniture (or -1 for the mess), points, points per grade.
const TASKS=[["Abendessen kochen",1,6,2],["Duschen",2,5,2],["Aufräumen",-1,5,0],["Wäsche machen",5,4,1],["Entspannen",3,5,2],["Rechnungen sortieren",4,3,1]]
const FRESH={"at":0,"owned":1,"items":[0,0,0,0,0,0,0,0],"extra":0,"done":0,"form":50,"bed":false,"story":3,"good":0,"post":{}}
# What a task brings on top if every move was right.
const CARE=2

static func init(s):
	s.merge({"home":FRESH.duplicate(true)})
	s.home.merge(FRESH.duplicate(true))
static func data(s): return s.get("home",FRESH)

# The same piece looks as good as the home allows.
static func grade(s,k): return mini(data(s).items[k],HOMES[data(s).at][5])
static func has_extra(s,n): return data(s).extra&(1<<n)!=0
static func extras(s):
	var n=0
	for k in 3: n+=int(has_extra(s,data(s).at*3+k))
	return n
static func owned(s,h): return data(s).owned&(1<<h)!=0
static func did(s,t): return data(s).done&(1<<t)!=0
static func evening(s): return s.minute>=1200.
static func costs(s): return HOMES[data(s).at][4]

static func worth(s,t): return TASKS[t][2]+TASKS[t][3]*(grade(s,TASKS[t][1]) if TASKS[t][1]>=0 else 0)
# What a night at home would bring right now.
static func rested(s):
	var sum=32+4*grade(s,0)+HOMES[data(s).at][6]+extras(s)+int(grade(s,6)>1)+int(grade(s,7)>1)
	for t in TASKS.size(): sum+=worth(s,t)*int(did(s,t))
	for t in TASKS.size(): sum+=CARE*int(data(s).get("good",0)&(1<<t)!=0)
	return clampi(sum,0,100)

# 50 is an ordinary day, as before there was a home.
static func form(s): return int(data(s).form)
static func pace(s): return 1.-(form(s)-50)*.004
static func drain(s): return 1.-(form(s)-50)*.008
static func tip(s): return int(form(s)>=80)
static func mood(s):
	var f=form(s)
	return "Ausgeschlafen" if f>=80 else ("Gut drauf" if f>=60 else ("Geht so" if f>=40 else "Völlig übermüdet"))

# Called when the next day begins, wherever the night was spent.
static func night(g,s):
	init(s)
	var home=s.home
	home.form=rested(s) if home.bed else 20
	home.bed=false
	home.done=0
	home.good=0
	if costs(s): g.biz.charge(s,costs(s))

static func refusal(s,h):
	if owned(s,h): return "Du wohnst hier" if data(s).at==h else ""
	if Progress.rank(s)<HOMES[h][2]: return "Ab Stufe %d"%HOMES[h][2]
	return "%d € fehlen"%(HOMES[h][3]-s.money) if s.money<HOMES[h][3] else ""
static func refusal_item(s,k):
	var now=data(s).items[k]
	if now>=3: return "Beste Stufe"
	if now>=HOMES[data(s).at][5]: return "Erst umziehen"
	return "%d € fehlen"%(COST[k][now+1]-s.money) if s.money<COST[k][now+1] else ""
static func refusal_extra(s,n):
	if has_extra(s,n): return "Steht schon da"
	if int(n/3)!=data(s).at: return "Passt nur in: %s"%HOMES[int(n/3)][0]
	return "%d € fehlen"%(EXTRAS[n][1]-s.money) if s.money<EXTRAS[n][1] else ""

static func action(g,s,order,actor):
	init(s)
	var i=order-ORDER
	var home=s.home
	if i>=60 and i<70: return story(g,s,i-60,actor)
	if home.story<3: return "Erst den Laden kaufen"
	if i<5:
		var why=refusal(s,i)
		if why: return why
		if owned(s,i):
			home.at=i
			return "Umgezogen   ·   "+HOMES[i][0]
		g.biz.charge(s,HOMES[i][3])
		home.owned|=1<<i
		home.at=i
		return "Die Schlüssel gehören dir   ·   "+HOMES[i][0]
	if i>=10 and i<18:
		var k=i-10
		var why=refusal_item(s,k)
		if why: return why
		g.biz.charge(s,COST[k][home.items[k]+1])
		home.items[k]+=1
		return "%s aufgestellt"%GRADES[home.items[k]][k]
	if i>=20 and i<35:
		var why=refusal_extra(s,i-20)
		if why: return why
		g.biz.charge(s,EXTRAS[i-20][1])
		home.extra|=1<<(i-20)
		return "%s aufgestellt"%EXTRAS[i-20][0]
	if i>=Post.FIRST and i<Post.FIRST+2*Post.LIST.size(): return Post.action(g,s,i-Post.FIRST)
	var care=i>=70 and i<70+TASKS.size()
	if care or (i>=40 and i<40+TASKS.size()):
		var t=i-(70 if care else 40)
		if did(s,t): return "Heute schon erledigt"
		home.done|=1<<t
		if care: home.good|=1<<t
		return ("%s   ·   +%d Arbeitsqualität, alles perfekt" if care else "%s   ·   +%d Arbeitsqualität")%[TASKS[t][0],worth(s,t)+CARE*int(care)]
	if i==50:
		if !evening(s): return "Schlafen geht erst nach Feierabend"
		home.bed=true
		s.open=false
		return g.biz.action(s,11,actor)
	return "Nicht verfügbar"

# The way to the own café: savings from the tin, signature, or both at once.
static func story(g,s,step,actor):
	if actor!=1 or s.home.story>=3: return "Der Laden gehört dir schon"
	if step==0:
		if s.home.story>0: return "Die Dose ist leer"
		s.home.story=1
		s.money=SAVINGS
		return "%d € Erspartes eingesteckt"%SAVINGS
	if step==1 and s.home.story<1: return "Dafür brauchst du dein Erspartes"
	s.money=SAVINGS-SHOP
	s.home.story=3
	s.open=true
	s.arrive=s.time+8.
	return "Der Laden gehört dir"

# A new game begins penniless in the cellar.
static func begin(s):
	init(s)
	s.home.story=0
	s.money=0
	s.open=false
	s.arrive=s.time+3600.
