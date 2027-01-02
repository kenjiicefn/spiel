extends RefCounted
# Every shop beyond the main café: own branches with a manager, franchise
# partners under contract and the rival around the corner. One day is settled
# at once in close(), forecast() shows the same numbers beforehand.
const ORDER=1300
const Progress=preload("res://ausbau/progress.gd")
const Coffee=preload("res://spielsystem/kaffee.gd")
const Cities=preload("res://spielsystem/staedte.gd")
# Opening another café is a goal for the late game: it takes a well run first
# café, the branch office and a lot of money. Name, level, price, rent per day, guests per day, price level people
# accept, quality they expect, factor at the weekend, factor in the rain, people.
const PLACES=[
	["Westend",44,24000,36,76,1,45,1.1,.9,"Familien und Nachbarn aus dem Altbau"],
	["Bahnhof",58,48000,90,160,1,35,.75,1.15,"Pendelnde, die es eilig haben"],
	["Universität",50,30000,40,150,0,45,.45,1.,"Studierende mit wenig Geld"],
	["Büroviertel",66,60000,90,128,2,68,.3,1.1,"Anspruchsvolle Gäste, am Wochenende leer"],
	["Stadtpark",38,18000,28,76,1,50,1.7,.3,"Ausflügler, nur bei gutem Wetter"],
	["Altstadt",76,90000,130,150,2,75,1.35,.8,"Reisende, die das Besondere suchen"]]
# What one guest leaves on average.
const PRICE=[10,14,18]
const SPEND=[1.,1.15,1.25,1.3,1.,1.6]
# Students count every euro, elsewhere one level more costs some guests.
const PICKY=[1.,1.,.55,1.,1.,1.]
static func price(p,k): return roundi(PRICE[k]*SPEND[p])
# Every place has its own rhythm: name, repeats after so many days, first day,
# length, guests. The second row is the quiet counterpart.
const BUSY=[["Kindertag",7,6,1,1.3],["Ferienverkehr",9,3,2,1.5],["Prüfungswoche",14,2,5,1.4],["Messetage",10,4,3,1.45],["Picknicktag",5,1,2,1.4],["Reisegruppen",6,2,2,1.45]]
const QUIET=[["Schulferien",28,16,4,.8],["Bahnstreik",17,9,1,.35],["Semesterferien",28,19,6,.45],["Brückentag",21,12,2,.4],["Dauerregen",19,10,2,.5],["Straßensperrung",23,13,2,.6]]
# What the team can get ready for the busy days, cost per day.
const PLANS=[["Spielnachmittag",45],["Schnellausgabe",90],["Lange Lernnacht",60],["Konferenzservice",130],["Picknickdecken",40],["Stadtführung",150]]
const PLAN_GUESTS=1.2
const PLAN_HANDS=1.35
# From this skill on a manager gets ready without being asked.
const PLANNER=4
# One product only this shop has: name, price, more per guest.
const SPECIALS=[["Kakao mit Streuseln",2400,1],["Reisebecher",5200,2],["Lernkanne",3200,1],["Konferenzbox",6800,3],["Picknickkorb",2200,2],["Hauspralinen",9000,3]]
const SPECIAL_REP=60
# Three jobs wait in every shop each day, done on a visit.
const HELP=1560
const JOBS=[["Spielecke aufräumen","Tisch abwischen","Kuchen nachlegen"],["Vitrine auffüllen","Becher stapeln","Stehtisch abwischen"],["Aushang erneuern","Bücher einsortieren","Kuchen nachlegen"],["Vitrine ordnen","Besprechung vorbereiten","Lounge aufräumen"],["Krümel aufkehren","Eistruhe prüfen","Pflanzen gießen"],["Pralinen ordnen","Flaschen sortieren","Fässer prüfen"]]
const HELPED=1.12
const PRICES=["Günstig","Normal","Gehoben"]
const SIZES=["Kleiner Laden","Mit zweiter Theke","Großes Café"]
const SIZE_GUESTS=[.72,1.,1.3]
const SIZE_COST=[0.,.35,.5]
# The deposit covers so many days of rent and comes back when a shop is sold.
const DEPOSIT=60
# Days of building work, rent is due from the first one.
const WORKS=5
# The way to an own shop: three payments in advance, each counts towards the
# price and brings something of its own. They start earlier than the opening.
const STEPS=[["Vorvertrag",.1,"Der Platz ist für dich reserviert"],["Bauplan",.2,"Der Umbau dauert nur zwei Tage"],["Einrichtung",.25,"Der Laden startet mit Ruf 58"]]
const STEP_LEAD=12
const STEP_XP=80
const PLANNED=2
const FURNISHED=58
# What the first café has to prove, in stars, and a branch before partners come.
const STARS=4.
const PROOF=60
const STAFF=[2,3,5]
const PER_HEAD=36
const WAGE=19
# Wholesale price of a portion that the own van did not bring.
const GOODS=2.
# Name, skill from 1 to 5, wage, trait.
const LEADS=[["Mira Albers",2,24,0],["Jonas Petersen",2,22,1],["Leyla Demir",3,32,2],["Theo Brandt",3,30,3],["Nina Falk",4,42,1],["Samuel Okoro",4,44,0],["Ida Lorenz",5,56,3],["Marek Nowak",5,58,2]]
const TRAITS=[["Gastgeber","Der Ruf wächst schneller"],["Rechentalent","Wareneinkauf 15 % günstiger"],["Antreiber","Schafft 20 % mehr Gäste"],["Kaffeekenner","Bessere Qualität"]]
# Name, experience from 1 to 5, care from 0 to 2 that only an inspection shows,
# what they say about themselves.
const PARTNERS=[
	["Familie Yildiz",3,2,"Betreibt seit Jahren eine Bäckerei"],
	["Gastro Hansen",5,0,"Führt schon elf Läden"],
	["Pia Sommer",1,2,"Quereinsteigerin mit viel Herz"],
	["Lars Kern",3,0,"Will schnell wachsen"],
	["Duo Ferrara",4,1,"Zwei Brüder aus der Gastronomie"],
	["Awa Diallo",2,1,"War früher Schichtleitung"]]
const FEES=[8,13,18]
const RULES=["Locker","Klar","Streng"]
const CARE=["Nachlässig","Ordentlich","Sorgfältig"]
const CHECK=35
const QUIT=400
# What partners ask for: text, cost, mood with a yes, mood with a no.
const WISHES=[
	["möchte eine neue Kaffeemaschine",300,14,-10],
	["bittet um eine Woche ohne Gebühr",0,16,-12],
	["will ein eigenes Gericht verkaufen",0,12,-8],
	["wünscht sich gemeinsame Werbung",180,6,-5],
	["hat Streit mit dem Vermieter",120,10,-6]]
const PATIENCE=3
const COURSE=250
const LESSONS=3
# A second chain takes free places, the previous tenant then wants money too.
const CHAIN="Bohnenwerk"
const CHAIN_LEAD=15
const CHAIN_FEE=1.25
# The other names in the city with their size and how they grow.
const LEAGUE=[["Bohnenwerk",240,2.2],["Krone Kaffee",130,1.1],["Morgenrot",60,.7]]
const LOOKS=[["Eigener Stil je Laden",""],["Kiezgrün","1f6a50"],["Nachtblau","2b3f63"],["Koralle","c8553d"],["Senfgelb","c9962f"]]
const RIVAL="Kaffeewerk Nord"
const TASTING=90
const TAKEOVER=[70,75000]
const RIVAL_LEVEL=12

static func empty(): return {"kind":0,"size":0,"lead":-1,"staff":0,"price":1,"rep":50,"partner":-1,"fee":1,"rules":1,"mood":70,"check":0,"seen":-1,"ready":0,"last":[],"plan":false,"special":false,"visit":0,"help":0,"wish":-1,"step":0,"asked":0,"pause":0,"boost":0,"skill":0}

static func init(s):
	if !s.has("net"):
		var places=[]
		for p in PLACES: places.append(empty())
		s.net={"places":places,"brand":50,"auto":true,"news":[]}
		s.rival={"on":0,"price":1,"quality":52,"ad":0,"tasting":0}
		# Two projects of older saves were shops without a place.
		for old in [[8,4],[128,2]]:
			if s.network&old[0]: places[old[1]]=open_place(s,1)
	sync(s)

# The shop window in the west end and older saves only know the stage.
static func sync(s):
	var west=s.net.places[0]
	var stage=int(s.get("branch",0))
	if stage>0 and !west.kind:
		s.net.places[0]=open_place(s,stage)
	elif stage>0 and west.size!=stage:
		west.size=stage
		west.staff=clampi(west.staff,1,STAFF[stage-1])
	elif stage==0 and west.kind: s.net.places[0]=empty()

static func open_place(s,size):
	var place=empty()
	place.merge({"kind":1,"size":size,"staff":STAFF[size-1],"lead":free_lead(s)},true)
	return place

static func free_lead(s):
	for k in LEADS.size():
		if employed(s,k)<0 and Progress.rank(s)>=lead_level(k): return k
	return -1

static func lead_level(k): return 36+k*5
# The place where this manager works, or -1.
static func employed(s,k):
	for p in PLACES.size():
		if s.net.places[p].kind==1 and s.net.places[p].lead==k: return p
	return -1

static func helped(s,p): return s.net.places[p].get("help",0) if s.net.places[p].get("visit",0)==s.day else 0
# Somebody finished job k in shop p.
static func help(g,s,p,k):
	var place=s.net.places[p]
	if !place.kind or building(s,p) or k>2 or s.minute>=1200.: return "Gerade geschlossen"
	var done=helped(s,p)
	if done&(1<<k): return "Heute schon erledigt"
	place.visit=s.day
	place.help=done|(1<<k)
	if place.help<7: return "%s · Erledigt"%JOBS[p][k]
	if place.kind==2:
		# Looking into every corner is a full inspection, without the travel bill.
		place.check=s.day
		place.seen=quality(s,p)
		return "Kontrolle fertig · Qualität %d"%place.seen
	place.rep=mini(100,place.rep+3)
	return "Alles erledigt · Ruf +3 und heute mehr Gäste"

# The occasion on this day, or an empty list.
static func hits(row,day): return posmod(day-row[2],row[1])<row[3]
static func occasion(p,day):
	if hits(QUIET[p],day): return QUIET[p]
	return BUSY[p] if hits(BUSY[p],day) else []
static func busy(p,day): return occasion(p,day)==BUSY[p]
# The next occasion after today: [row, days until then].
static func upcoming(p,day):
	for d in range(1,30):
		var row=occasion(p,day+d)
		if !row.is_empty() and row!=occasion(p,day): return [row,d]
	return []
static func planner(place): return place.lead>=0 and LEADS[place.lead][1]>=PLANNER
static func planned(s,p):
	var place=s.net.places[p]
	return busy(p,s.day) if planner(place) else place.get("plan",false)

static func count(s,kind): return s.net.places.filter(func(place): return place.kind==kind).size()
# Own branches allowed: three with the office, all with the headquarters.
static func most(s): return 6 if s.network&128 else (3 if s.network&8 else 0)
static func stars(s): return float(s.stars_total)/s.ratings if s.ratings>=20 else 0.
static func building(s,p): return s.net.places[p].kind==1 and s.day<s.net.places[p].get("ready",0)
static func deposit(p): return PLACES[p][3]*DEPOSIT

static func house(s): return (Coffee.quality(s,0)+Coffee.quality(s,1))/2.

# Quality of a shop. Own ones follow the manager, partners the contract.
static func quality(s,p):
	var place=s.net.places[p]
	if place.kind==1:
		if place.lead<0: return 34
		var lead=LEADS[place.lead]
		return clampi(roundi(22+lead[1]*8+.28*house(s)+(12 if lead[3]==3 else 0)),0,100)
	if place.kind==2:
		var partner=PARTNERS[place.partner]
		return clampi(roundi(20+partner[1]*7+partner[2]*9+place.rules*7+place.get("skill",0)*5+(6 if place.get("boost",0)>s.day else 0)+.15*house(s)-mini(24,maxi(0,s.day-place.check-2)*(3-partner[2]))),0,100)
	return 0

static func weekend(s): return s.day%7 in [0,6]

# Guests who would come today, before staff and goods set a limit.
static func demand(s,p):
	var data=PLACES[p]
	var place=s.net.places[p]
	var f=SIZE_GUESTS[place.size-1]
	f*=[1.22,1.12,1.,.6,.32][clampi(place.price-data[5],-2,2)+2]
	if place.price>data[5]: f*=PICKY[p]
	f*=.6+.008*place.rep
	f*=.88+.0024*s.net.brand
	if weekend(s): f*=data[7]
	if s.weather==2: f*=data[8]
	if place.kind==1 and helped(s,p)==7: f*=HELPED
	var mood=occasion(p,s.day)
	if !mood.is_empty(): f*=mood[4]
	if place.kind==1 and busy(p,s.day) and planned(s,p): f*=PLAN_GUESTS
	return roundi(data[4]*f)

# One day in one shop with this many portions in the shared store:
# [guests served, turned away, takings, rent, wages, goods bought, result, taken]
static func day(s,p,stock):
	var place=s.net.places[p]
	if !place.kind: return [0,0,0,0,0,0,0,0]
	if building(s,p): return [0,0,0,PLACES[p][3],0,0,-PLACES[p][3],0]
	var wish=demand(s,p)
	if place.kind==2:
		var served=roundi(wish*(.75+.05*PARTNERS[place.partner][1]))
		var income=served*price(p,place.price)
		return [served,wish-served,income,0,0,0,0 if place.get("pause",0)>s.day else roundi(income*FEES[place.fee]/100.),0]
	var lead=LEADS[place.lead] if place.lead>=0 else null
	var hands=roundi(place.staff*PER_HEAD*(.7 if !lead else (1.2 if lead[3]==2 else 1.))*(PLAN_HANDS if planned(s,p) else 1.))
	var served=mini(wish,hands)
	var taken=mini(stock,served)
	if !s.net.auto: served=taken
	var bought=ceili((served-taken)*GOODS*(.85 if lead and lead[3]==1 else 1.)*(.8 if s.network&128 else 1.))
	var wages=place.staff*WAGE+(lead[2] if lead else 0)+(PLANS[p][1] if planned(s,p) else 0)
	var income=served*(price(p,place.price)+(SPECIALS[p][2] if place.get("special",false) else 0))
	return [served,wish-served,income,PLACES[p][3],wages,bought,income-PLACES[p][3]-wages-bought,taken]

# The same for all shops, the store is shared in their order.
static func forecast(s):
	var stock=s.get("branch_goods",0)
	var out=[]
	for p in PLACES.size():
		out.append(day(s,p,stock))
		stock-=out[p][7]
	return out

# Reputation a shop is heading for.
static func aim(s,p,result):
	var place=s.net.places[p]
	var value=50+(quality(s,p)-PLACES[p][6])*1.1
	if result[0]+result[1]>0: value-=26.*result[1]/(result[0]+result[1])
	value-=9*maxi(0,place.price-PLACES[p][5])
	if place.kind==1 and place.lead>=0 and LEADS[place.lead][3]==0: value+=8
	return clampi(roundi(value),0,100)

static func tell(s,text):
	s.net.news.push_front("Tag %d · %s"%[s.day,text])
	s.net.news.resize(mini(s.net.news.size(),4))

# Runs before the daily statement. Returns [guests, takings, result].
static func close(s):
	init(s)
	var total=[0,0,0]
	var days=forecast(s)
	for p in PLACES.size():
		var place=s.net.places[p]
		if !place.kind: continue
		var result=days[p]
		s.branch_goods-=result[7]
		total[0]+=result[0]
		total[1]+=result[2] if place.kind==1 else result[6]
		total[2]+=result[6]
		if place.kind==1:
			s.payroll+=result[4]
			s.expenses+=result[3]+result[5]
		if building(s,p):
			place.last=result
			continue
		var goal=aim(s,p,result)
		var change=clampi(roundi((goal-place.rep)*.22),-7,7)
		if change==0 and goal!=place.rep: change=signi(goal-place.rep)
		place.rep=clampi(place.rep+change,0,100)
		place.last=result
		if place.kind==2: partner_day(s,p)
	var licence=Cities.close(s)
	total[1]+=licence
	total[2]+=licence
	s.money+=total[2]
	s.sales+=total[1]
	s.card+=total[1]
	brand(s)
	rival_day(s)
	chain_day(s)
	return total

# A partner stays as long as fee, rules and business suit them.
static func partner_day(s,p):
	var place=s.net.places[p]
	place.mood=clampi(place.mood+[3,0,-3][place.fee]+[1,0,-2][place.rules]+(2 if place.rep>=50 else -2),0,100)
	var wish=place.get("wish",-1)
	if wish>=0 and s.day-place.asked>=PATIENCE: answer(s,p,false)
	elif wish<0 and s.day-place.get("asked",0)>=6 and hash([p,s.day,place.partner])%4==0:
		place.wish=posmod(hash([s.day,p]),WISHES.size())
		place.asked=s.day
		tell(s,"%s %s"%[PARTNERS[place.partner][0],WISHES[place.wish][0]])
	if place.mood>0: return
	tell(s,"%s kündigt den Vertrag in %s"%[PARTNERS[place.partner][0],PLACES[p][0]])
	s.net.brand=maxi(0,s.net.brand-5)
	clear(s,p)

static func answer(s,p,yes):
	var place=s.net.places[p]
	var wish=place.wish
	place.wish=-1
	place.asked=s.day
	place.mood=clampi(place.mood+WISHES[wish][2 if yes else 3],1,100)
	if !yes:
		if wish==4: place.rep=maxi(0,place.rep-6)
		return
	match wish:
		0: place.boost=s.day+20
		1: place.pause=s.day+7
		2:
			s.net.brand=maxi(0,s.net.brand-1)
			place.dish=true
		3: place.rep=mini(100,place.rep+8)

# Free places far below your level do not stay free for ever.
static func chain_day(s):
	if !s.net.has("claims"): s.net.claims=[]
	if s.net.claims.size()>=2: return
	for p in PLACES.size():
		if s.net.places[p].kind or claimed(s,p) or step(s,p) or Progress.rank(s)<PLACES[p][1]+CHAIN_LEAD: continue
		if hash([p,s.day,"kette"])%25: continue
		s.net.claims.append(p)
		tell(s,"%s zieht in %s ein"%[CHAIN,PLACES[p][0]])
		return

# Size of a chain: its guests per day. Rows of [name, guests, yours], biggest first.
static func league(s):
	var mine=45
	for p in PLACES.size():
		var day=s.net.places[p].last
		if !day.is_empty(): mine+=day[0]
	mine+=Cities.shops(s)*80
	var rows=[["Dein Name",mine,true]]
	for e in LEAGUE: rows.append([e[0],roundi(e[1]+minf(s.day,250.)*e[2]),false])
	if s.rival.on>0: rows.append([RIVAL,80+s.rival.quality,false])
	rows.sort_custom(func(a,b): return a[1]>b[1])
	return rows

static func clear(s,p):
	s.net.places[p]=empty()
	if p==0: s.branch=0

# The name is worth what the shops make of it. Bad ones weigh double.
static func brand(s):
	var sum=0.
	var weight=0.
	for place in s.net.places:
		if !place.kind: continue
		var w=2. if place.rep<40 else 1.
		sum+=w*place.rep
		weight+=w
	if weight==0.: return
	var stars=20.*s.stars_total/s.ratings if s.ratings>4 else 60.
	s.net.brand=clampi(roundi(lerpf(s.net.brand,(sum+2.*stars)/(weight+2.),.25)),0,100)

# Points for the main café, shown under Reichweite.
static func brand_points(s):
	if !s.has("net") or count(s,1)+count(s,2)==0: return 0
	return clampi(roundi((s.net.brand-50)/5.),-8,8)

static func rival_points(s):
	var r=s.get("rival",{})
	if r.is_empty() or r.on<=0: return 0
	var pull=2.+(r.quality-house(s))/5.+(s.pricing-r.price)*4+(4 if r.ad>0 else 0)-(6 if r.tasting>0 else 0)
	return -clampi(roundi(pull),-5,12)

# The rival opens at level 12 and answers prices and quality every few days.
static func rival_day(s):
	var r=s.rival
	if r.on<0: return
	if !r.on:
		if Progress.rank(s)>=RIVAL_LEVEL:
			r.on=s.day
			tell(s,"%s eröffnet gegenüber vom Kiez"%RIVAL)
		return
	r.ad=maxi(0,r.ad-1)
	r.tasting=maxi(0,r.tasting-1)
	if (s.day-r.on)%4: return
	var mine=house(s)
	if s.pricing==2 and r.price>0:
		r.price-=1
		tell(s,"%s unterbietet deine Preise"%RIVAL)
	elif s.pricing==0 and r.price>0:
		r.price=0
		r.quality=maxi(35,r.quality-6)
		tell(s,"%s zieht im Preiskampf mit und spart am Kaffee"%RIVAL)
	elif s.pricing==1 and r.price==0:
		r.price=1
		tell(s,"%s hebt die Preise wieder an"%RIVAL)
	elif mine>r.quality+4 and r.quality<82:
		r.quality+=5
		tell(s,"%s kauft bessere Bohnen"%RIVAL)
	else:
		r.ad=3
		tell(s,"%s wirbt drei Tage lang"%RIVAL)

# Empty when this place can be taken by a branch or a partner.
static func refusal(s,p,partner=false):
	var data=PLACES[p]
	if s.net.places[p].kind: return "Bereits eröffnet"
	if s.minute>=1200.: return "Nächster Tag"
	if partner:
		if step(s,p): return "Vorvertrag läuft"
		if !(s.network&32): return "Franchise-Lizenz fehlt"
		if !s.net.places.any(func(place): return place.kind==1 and place.rep>=PROOF): return "Eigene Filiale mit Ruf %d nötig"%PROOF
		return ""
	if Progress.rank(s)<data[1]: return "Ab Stufe %d"%data[1]
	if !s.get("van",false): return "Lieferwagen fehlt"
	if count(s,1)>=most(s): return "Filialbüro fehlt" if most(s)==0 else "Café-Zentrale fehlt"
	if stars(s)<STARS: return "Dein Café braucht %d Sterne"%int(STARS)
	if s.money<price_of(s,p): return "%d € fehlen"%(price_of(s,p)-s.money)
	return ""

static func claimed(s,p): return s.net.get("claims",[]).has(p)
static func price_of(s,p): return roundi(PLACES[p][2]*(CHAIN_FEE if claimed(s,p) else 1.)/50.)*50-paid(s,p)
static func step_cost(p,k): return roundi(PLACES[p][2]*STEPS[k][1]/50.)*50
static func step(s,p): return int(s.net.places[p].get("step",0)) if !s.net.places[p].kind else 0
static func paid(s,p):
	var sum=0
	for k in step(s,p): sum+=step_cost(p,k)
	return sum
static func refusal_step(s,p):
	var k=step(s,p)
	if s.net.places[p].kind: return "Bereits eröffnet"
	if k>=STEPS.size(): return "Alles vorbereitet"
	if claimed(s,p): return "%s ist schon da"%CHAIN
	if Progress.rank(s)<PLACES[p][1]-STEP_LEAD: return "Ab Stufe %d"%(PLACES[p][1]-STEP_LEAD)
	return "%d € fehlen"%(step_cost(p,k)-s.money) if s.money<step_cost(p,k) else ""
static func upgrade_cost(s,p):
	var size=s.net.places[p].size
	return roundi(PLACES[p][2]*SIZE_COST[size]/50.)*50 if size<3 else 0

static func entry(p): return 800+roundi(PLACES[p][2]*.04/50.)*50

static func action(g,s,i,actor=1):
	if actor!=1: return "Nur die Caféleitung"
	if s.minute>=1200.: return "Erst den neuen Tag starten"
	var code=i-ORDER
	if code>=250: return general(g,s,code-250)
	if code>=240: return "Ungültige Auswahl"
	var p=int(code/20)%PLACES.size()
	var k=code%20
	var place=s.net.places[p]
	if code>=120: return franchise(g,s,p,k)
	if k==0:
		var why=refusal(s,p)
		if why: return why
		var done=step(s,p)
		g.biz.charge(s,price_of(s,p))
		if claimed(s,p): s.net.claims.erase(p)
		s.net.places[p]=open_place(s,1)
		var works=PLANNED if done>1 else WORKS
		s.net.places[p].ready=s.day+works
		if done>2: s.net.places[p].rep=FURNISHED
		if p==0: s.branch=1
		return "Umbau in %s · Eröffnung in %d Tagen"%[PLACES[p][0],works]
	if k==19:
		var why=refusal_step(s,p)
		if why: return why
		var now=step(s,p)
		g.biz.charge(s,step_cost(p,now))
		place.step=now+1
		s.xp_credit+=STEP_XP
		return "%s · %s   ·   +%d XP"%[PLACES[p][0],STEPS[now][0],STEP_XP]
	if place.kind!=1: return "Filiale fehlt"
	if building(s,p) and k in [1,16]: return "Umbau abwarten"
	if k==1:
		var cost=upgrade_cost(s,p)
		if place.size>=3: return "Voll ausgebaut"
		if s.money<cost: return "%d € fehlen"%(cost-s.money)
		g.biz.charge(s,cost)
		place.size+=1
		if p==0: s.branch=place.size
		return SIZES[place.size-1]
	if k<=4:
		place.price=k-2
		return "Preise · "+PRICES[place.price]
	if k==5 or k==6:
		place.staff=clampi(place.staff+(1 if k==6 else -1),1,STAFF[place.size-1])
		return "Team · %d Personen"%place.staff
	if k>=8 and k<16:
		var lead=k-8
		if Progress.rank(s)<lead_level(lead): return "Ab Stufe %d"%lead_level(lead)
		var other=employed(s,lead)
		if other==p: return ""
		# Two managers swap their shops.
		if other>=0: s.net.places[other].lead=place.lead
		place.lead=lead
		return "%s leitet jetzt %s"%[LEADS[lead][0],PLACES[p][0]]
	if k==17:
		if planner(place): return "%s plant das selbst"%LEADS[place.lead][0]
		place.plan=!place.get("plan",false)
		return "%s · %s"%[PLANS[p][0],"Ab heute" if place.plan else "Beendet"]
	if k==18:
		if place.get("special",false): return "Schon im Angebot"
		if place.rep<SPECIAL_REP: return "Ruf %d nötig"%SPECIAL_REP
		if s.money<SPECIALS[p][1]: return "%d € fehlen"%(SPECIALS[p][1]-s.money)
		g.biz.charge(s,SPECIALS[p][1])
		place.special=true
		return "%s · Neu in %s"%[SPECIALS[p][0],PLACES[p][0]]
	if k==16:
		var back=deposit(p)+roundi((PLACES[p][2]-deposit(p))*.3)
		s.money+=back
		clear(s,p)
		return "Filiale verkauft · +%d €"%back
	return "Ungültige Auswahl"

static func franchise(g,s,p,k):
	var place=s.net.places[p]
	if k<PARTNERS.size():
		var why=refusal(s,p,true)
		if why: return why
		if s.net.places.any(func(other): return other.partner==k): return "Führt schon einen Laden"
		var fresh=empty()
		fresh.merge({"kind":2,"size":2,"partner":k,"price":PLACES[p][5],"check":s.day},true)
		s.net.places[p]=fresh
		if claimed(s,p): s.net.claims.erase(p)
		if p==0: s.branch=2
		s.money+=entry(p)
		s.sales+=entry(p)
		s.card+=entry(p)
		return "%s startet in %s · +%d €"%[PARTNERS[k][0],PLACES[p][0],entry(p)]
	if place.kind!=2: return "Partner fehlt"
	if k>=6 and k<9:
		place.fee=k-6
		return "Gebühr · %d %%"%FEES[place.fee]
	if k>=9 and k<12:
		place.rules=k-9
		return "Vorgaben · "+RULES[place.rules]
	if k==12:
		if place.check==s.day and place.seen>=0: return "Heute schon kontrolliert"
		if s.money<CHECK: return "Guthaben zu niedrig"
		g.biz.charge(s,CHECK)
		place.seen=quality(s,p)
		place.check=s.day
		place.mood=maxi(1,place.mood-3)
		return "%s · Qualität %d · %s"%[PLACES[p][0],place.seen,CARE[PARTNERS[place.partner][2]]]
	if k==13:
		if s.money<QUIT: return "%d € fehlen"%(QUIT-s.money)
		g.biz.charge(s,QUIT)
		clear(s,p)
		return "Vertrag beendet"
	if k==14 or k==15:
		if place.get("wish",-1)<0: return "Kein Wunsch offen"
		var wish=WISHES[place.wish]
		if k==14:
			if s.money<wish[1]: return "%d € fehlen"%(wish[1]-s.money)
			if wish[1]: g.biz.charge(s,wish[1])
		answer(s,p,k==14)
		return "%s %s"%[PARTNERS[place.partner][0],"freut sich" if k==14 else "ist enttäuscht"]
	if k==16:
		if place.get("skill",0)>=LESSONS: return "Alle Schulungen besucht"
		if s.money<COURSE: return "%d € fehlen"%(COURSE-s.money)
		g.biz.charge(s,COURSE)
		place.skill=place.get("skill",0)+1
		return "Schulung %d von %d · Qualität +5"%[place.skill,LESSONS]
	return "Ungültige Auswahl"

static func general(g,s,k):
	var r=s.rival
	if k==0:
		s.net.auto=!s.net.auto
		return "Großhandel liefert, was fehlt" if s.net.auto else "Verkauft wird nur eigene Ware"
	if k==1:
		if r.on<=0: return "Keine Konkurrenz"
		if r.tasting>0: return "Die Verkostung läuft schon"
		if s.money<TASTING: return "Guthaben zu niedrig"
		g.biz.charge(s,TASTING)
		r.tasting=3
		return "Verkostung vor der Tür · drei Tage lang"
	if k==2:
		if r.on<=0: return "Keine Konkurrenz"
		if Progress.rank(s)<TAKEOVER[0]: return "Ab Stufe %d"%TAKEOVER[0]
		if s.money<TAKEOVER[1]: return "%d € fehlen"%(TAKEOVER[1]-s.money)
		g.biz.charge(s,TAKEOVER[1])
		r.on=-1
		tell(s,"%s gehört jetzt dir"%RIVAL)
		return "%s übernommen"%RIVAL
	if k>=3 and k<3+LOOKS.size():
		s.net.look=k-3
		return "Auftritt · "+LOOKS[k-3][0]
	return "Ungültige Auswahl"
