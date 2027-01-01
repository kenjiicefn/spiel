extends RefCounted
# The name goes on tour: a partner opens shops in another city and pays for every one of
# them each day. Fast growth costs quality, and bad shops far away hurt the name at home.
const Progress=preload("res://ausbau/progress.gd")
const ORDER=70000
const LAST=70060
# Name, level, price, room for shops, licence per shop and day, what people there expect.
const LIST=[
	["Leipzig",52,45000,6,70,48,"Junge Leute, kleine Preise, viel Geduld"],
	["Hamburg",60,110000,8,95,56,"Trinken bei jedem Wetter Kaffee"],
	["Köln",66,190000,9,100,52,"Nehmen jeden in den Arm, auch beim Bezahlen"],
	["Stuttgart",74,300000,8,135,64,"Sparsam, aber genau bei der Qualität"],
	["Frankfurt",82,450000,8,175,70,"Haben wenig Zeit und viel Geld"],
	["München",90,700000,10,200,74,"Zahlen viel und erwarten noch mehr"]]
const PACE=["In Ruhe","Stetig","Mit Vollgas"]
# Shops per day, and what the speed does to the quality.
const SPEED=[.07,.13,.24]
const STRAIN=[6,0,-16]
const CARE=["Nur am Telefon","Ein Besuch im Monat","Eigenes Team vor Ort"]
# Share of the licence that the support costs, and its quality.
const COST=[0.,.12,.28]
const HELP=[-8,4,16]
const POOR=45

static func empty(): return {"shops":0,"pace":1,"care":1,"q":60.,"grow":0.,"last":0}
static func init(s):
	if !s.net.has("cities"):
		s.net.cities=[]
		for e in LIST: s.net.cities.append(empty())
static func data(s,c): return s.net.cities[c] if s.has("net") and s.net.has("cities") else empty()
static func shops(s):
	var sum=0
	if s.has("net") and s.net.has("cities"):
		for e in s.net.cities: sum+=e.shops
	return sum

static func refusal(s,c):
	if data(s,c).shops: return "Schon dabei"
	if Progress.rank(s)<LIST[c][1]: return "Ab Stufe %d"%LIST[c][1]
	if !(s.network&128): return "Café-Zentrale fehlt"
	if s.net.brand<60: return "Markenwert 60 nötig"
	return "%d € fehlen"%(LIST[c][2]-s.money) if s.money<LIST[c][2] else ""

# Quality the city is heading for.
static func aim(s,c):
	var e=data(s,c)
	return clampf(38.+.42*s.net.brand+STRAIN[e.pace]+HELP[e.care],0.,100.)
# What the shops pay in a day, after the support. Nobody queues for bad coffee.
static func income(s,c):
	var e=data(s,c)
	var liked=clampf(1.+(e.q-LIST[c][5])*.012,.45,1.3)
	return roundi(e.shops*LIST[c][4]*(liked-COST[e.care]))
static func total(s):
	var sum=0
	for c in LIST.size(): sum+=income(s,c)
	return sum

# One day everywhere. Returns what came in.
static func close(s):
	init(s)
	var sum=0
	for c in LIST.size():
		var e=s.net.cities[c]
		if !e.shops: continue
		e.last=income(s,c)
		sum+=e.last
		e.q=move_toward(e.q,aim(s,c),1.5)
		if e.q<POOR:
			if hash([s.day,c,"zu"])%6==0:
				s.net.brand=maxi(0,s.net.brand-2)
				if e.shops>1: e.shops-=1
				tell(s,"Ein Laden in %s schließt, die Qualität stimmt nicht"%LIST[c][0])
			continue
		if e.shops<LIST[c][3]:
			e.grow+=SPEED[e.pace]*clampf(s.net.brand/70.,.5,1.3)
			if e.grow>=1.:
				e.grow-=1.
				e.shops+=1
				tell(s,"Laden %d in %s eröffnet"%[e.shops,LIST[c][0]])
	return sum
static func tell(s,text):
	s.net.news.push_front("Tag %d · %s"%[s.day,text])
	s.net.news.resize(mini(s.net.news.size(),4))

static func action(g,s,i):
	init(s)
	var c=int((i-ORDER)/10)
	var k=(i-ORDER)%10
	if c<0 or c>=LIST.size(): return "Ungültige Auswahl"
	if s.minute>=1200.: return "Erst den neuen Tag starten"
	if k==0:
		var why=refusal(s,c)
		if why: return why
		g.biz.charge(s,LIST[c][2])
		s.net.cities[c]=empty()
		s.net.cities[c].shops=1
		tell(s,"Der erste Laden in %s öffnet"%LIST[c][0])
		return "Willkommen in %s"%LIST[c][0]
	if !s.net.cities[c].shops: return "Hier gibt es noch keinen Laden"
	if k<4:
		s.net.cities[c].pace=k-1
		return "%s   ·   %s"%[LIST[c][0],PACE[k-1]]
	if k<7:
		s.net.cities[c].care=k-4
		return "%s   ·   %s"%[LIST[c][0],CARE[k-4]]
	return "Ungültige Auswahl"
