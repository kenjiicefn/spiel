extends RefCounted
# Where the player lives. The story starts in a cellar hole with the last savings,
# later come better homes, furniture in four grades and three extras for each home.
# What happens there in the evening decides how well the next day at work goes.
const Progress=preload("res://ausbau/progress.gd")
const Post=preload("res://spielsystem/post.gd")
# 0-4 buy or move, 10-17 furniture, 20-34 extras, 40-45 evening tasks,
# 50 go to sleep, 60-62 the story, 70-75 a task done with care, 80-103 answers to letters,
# 104-108 a better part for the gaming corner, 110-115 its colour, 120-129 big purchases,
# from 300 a round of Kiezkurier with a tenth of its points, from 1300 dart, from 2300 pool, from 10000 pinball.
const ORDER=1700
const LAST=70000
const ROUND=300
# First order of each game and how many results it has.
const SPORT=[[1300,1000],[10000,58000],[2300,1000]]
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
	["Whirlpool",42000],["Aquarium",36000],["Goldene Bar",75000],
	["Dartscheibe",45],["Kühlschrank",140],
	["Hängesessel",680],["Flipper",2900],
	["Billardtisch",9800],["Motorrad",14500],
	["Weinwand",26000],["Modelleisenbahn",18500],
	["Sportwagen",245000],["DJ-Pult & Tanzboden",98000]]
const ART=["Heizluefter","Lichterkette","Poster","Buecherwand","Plattenspieler","Zimmerjungle","Kicker","Boxsack","Heimkino","Kamin","Fluegel","Sauna","Whirlpool","Aquarium","Goldbar","Dartscheibe","Kuehlschrank","Haengesessel","Flipper","Billardtisch","Motorrad","Weinwand","Modellbahn","Sportwagen","DjPult"]
# Games at home: extra, points for one step of the order, who leads, their points and
# what they pay once they are beaten.
const GAMES=[
	["Dartscheibe",1,[["Lina",110,20],["Paket-Paul",190,50],["Frau Brandt",300,120]]],
	["Flipper",10,[["Lina",4000,60],["Sam",15000,180],["Noa",50000,500]]],
	["Billardtisch",1,[["Paket-Paul",3,120],["Sam",6,400],["Noa",10,1200]]]]
const MATCH={"best":[0,0,0],"today":0}
# Evening tasks: name, piece of furniture (or -1 for the mess), points, points per grade.
const TASKS=[["Abendessen kochen",1,6,2],["Duschen",2,5,2],["Aufräumen",-1,5,0],["Wäsche machen",5,4,1],["Entspannen",3,5,2],["Rechnungen sortieren",4,3,1]]
const FRESH={"at":0,"owned":1,"items":[0,0,0,0,0,0,0,0],"extra":0,"done":0,"form":50,"bed":false,"story":3,"good":0,"post":{},"zock":{},"sport":{}}
# The gaming corner: five parts, 0 is not there yet, then four grades.
const CORNER=["Rechner","Bildschirm","Stuhl","Tastatur & Ton","Licht"]
const GEAR=[
	["Büro-PC von 2004","Gebrauchter Zocker-PC","Glas-PC mit RGB","Wassergekühltes Monster"],
	["Röhrenmonitor auf Böcken","24 Zoll mit Holztisch","Ultrawide mit Zockertisch","Drei Bildschirme, gebogen"],
	["Campingstuhl","Bürostuhl vom Sperrmüll","Rennsitz","Chefsessel in Weiß und Gold"],
	["Klebrige Tastatur","Leuchttastatur & Kopfhörer","Mechanische Tastatur","Studio mit Mikro & Mischpult"],
	["Lavalampe","Lichtstreifen","Leuchtwaben","Neonwand"]]
const PRICE=[[60,650,3200,16000],[40,340,2100,9800],[15,180,890,4600],[12,130,620,3400],[18,160,980,6200]]
const COLORS=["Rot","Bernstein","Minze","Eisblau","Violett","Regenbogen"]
const PLAY={"parts":[0,0,0,0,0],"tone":4,"best":0,"fans":0,"rounds":0}
# Rounds that count in one day, every further one costs sleep.
const ROUNDS=3
const LATE=6
# What a task brings on top if every move was right.
const CARE=2

static func init(s):
	s.merge({"home":FRESH.duplicate(true)})
	s.home.merge(FRESH.duplicate(true))
	s.home.zock.merge(PLAY.duplicate(true))
	s.home.sport.merge(MATCH.duplicate(true))
static func data(s): return s.get("home",FRESH)

# The same piece looks as good as the home allows.
static func grade(s,k): return mini(data(s).items[k],HOMES[data(s).at][5])
static func has_extra(s,n): return data(s).extra&(1<<n)!=0
# Three small extras and two big purchases for each home, a big one counts double.
const BIG=15
static func extras_of(h): return [h*3,h*3+1,h*3+2,BIG+h*2,BIG+1+h*2]
static func home_of(n): return int(n/3) if n<BIG else int((n-BIG)/2)
static func extra_order(n): return ORDER+(20+n if n<BIG else 120+n-BIG)
static func extras(s):
	var n=0
	for k in extras_of(data(s).at): n+=int(has_extra(s,k))*(1+int(k>=BIG))
	return n
static func owned(s,h): return data(s).owned&(1<<h)!=0
static func did(s,t): return data(s).done&(1<<t)!=0
static func evening(s): return s.minute>=1200.
static func costs(s): return HOMES[data(s).at][4]

# The gaming corner. Small homes only have room for the first grades.
static func corner(s): return data(s).get("zock",{}) if data(s).get("zock",{}) else PLAY
static func room_for(h): return HOMES[h][5]+1
static func part(s,k): return mini(corner(s).parts[k],room_for(data(s).at))
static func parts(s): return range(5).map(func(k): return part(s,k))
static func can_play(s): return part(s,0)>0 and part(s,1)>0 and part(s,3)>0
static func refusal_part(s,k):
	var now=corner(s).parts[k]
	if now>=4: return "Beste Stufe"
	if now>=room_for(data(s).at): return "Erst umziehen"
	return "%d € fehlen"%(PRICE[k][now]-s.money) if s.money<PRICE[k][now] else ""
# A good picture, sound and light bring more people to the stream.
static func draw_of(s):
	var sum=0
	for k in 5: sum+=part(s,k)
	return sum/8.
static func sponsors(s): return mini(600,int(corner(s).fans*.05))
# A few rounds clear the head, half the night does not.
static func unwound(s):
	var n=corner(s).rounds
	return (4+part(s,2) if n>0 else 0)-LATE*maxi(0,n-ROUNDS)
static func played(s,points):
	var z=s.home.zock
	z.rounds+=1
	var gain=int(points/30.*draw_of(s)) if z.rounds<=ROUNDS else 0
	z.fans+=gain
	var record=points>z.best
	z.best=maxi(z.best,points)
	if z.rounds>ROUNDS: return "Zu lange gezockt   ·   −%d Arbeitsqualität morgen"%LATE
	return ("Neuer Rekord   ·   +%d Follower" if record else "Runde gestreamt   ·   +%d Follower")%gain

# Dart, pinball and pool. Who beats somebody from the quarter wins their stake once.
static func sport(s): return data(s).get("sport",{}) if data(s).get("sport",{}) else MATCH
static func extra_of(k): return EXTRAS.find_custom(func(e): return e[0]==GAMES[k][0])
static func match_order(k,points): return ORDER+SPORT[k][0]+clampi(int(points/GAMES[k][1]),0,SPORT[k][1]-1)
static func match_over(g,s,k,points):
	if home_of(extra_of(k))!=data(s).at or !has_extra(s,extra_of(k)): return "Passt nur in: %s"%HOMES[home_of(extra_of(k))][0]
	var z=s.home.sport
	z.today+=1
	if evening(s): s.home.done|=16
	var before=z.best[k]
	z.best[k]=maxi(before,points)
	var won=0
	var name=""
	for e in GAMES[k][2]:
		if before<e[1] and points>=e[1]:
			won+=e[2]
			name=e[0]
	if won:
		s.money+=won
		return "%s geschlagen   ·   +%d €"%[name,won]
	return "Neuer Rekord" if points>before else "Schöne Runde"

static func worth(s,t): return TASKS[t][2]+TASKS[t][3]*(grade(s,TASKS[t][1]) if TASKS[t][1]>=0 else 0)
# What a night at home would bring right now.
static func rested(s):
	var sum=32+4*grade(s,0)+HOMES[data(s).at][6]+extras(s)+int(grade(s,6)>1)+int(grade(s,7)>1)
	for t in TASKS.size(): sum+=worth(s,t)*int(did(s,t))
	for t in TASKS.size(): sum+=CARE*int(data(s).get("good",0)&(1<<t)!=0)
	return clampi(sum+unwound(s)+2*int(sport(s).today>0),0,100)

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
	var z=home.zock
	s.money+=sponsors(s)
	# Who does not stream for a day is forgotten a little.
	if z.rounds==0: z.fans=int(z.fans*.96)
	z.rounds=0
	home.sport.today=0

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
	if home_of(n)!=data(s).at: return "Passt nur in: %s"%HOMES[home_of(n)][0]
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
	if (i>=20 and i<35) or (i>=120 and i<130):
		var n=i-20 if i<35 else i-120+BIG
		var why=refusal_extra(s,n)
		if why: return why
		g.biz.charge(s,EXTRAS[n][1])
		home.extra|=1<<n
		return "%s aufgestellt"%EXTRAS[n][0]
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
	if i>=104 and i<109:
		var k=i-104
		var why=refusal_part(s,k)
		if why: return why
		g.biz.charge(s,PRICE[k][home.zock.parts[k]])
		home.zock.parts[k]+=1
		return "%s aufgebaut"%GEAR[k][home.zock.parts[k]-1]
	if i>=110 and i<116:
		home.zock.tone=i-110
		return "Licht   ·   "+COLORS[i-110]
	for k in SPORT.size():
		if i>=SPORT[k][0] and i<SPORT[k][0]+SPORT[k][1]: return match_over(g,s,k,(i-SPORT[k][0])*GAMES[k][1])
	if i>=ROUND and i<SPORT[0][0]:
		if !can_play(s): return "Hier fehlt noch etwas zum Zocken"
		return played(s,(i-ROUND)*10)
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
	preload("res://spielsystem/renovierung.gd").begin(s)
