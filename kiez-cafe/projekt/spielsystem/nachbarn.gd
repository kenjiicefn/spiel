extends RefCounted
# The shops next door open one after the other. Each has three offers that do
# something for the café, and the owner remembers what was bought.
const Progress=preload("res://ausbau/progress.gd")
const ORDER=1664
# Name, owner, level, door, where to step out to.
const SHOPS=[
	["Blumen Mira","Mira",6,Vector2(-12,21.75)],
	["Buchhaus","Selma Aydin",11,Vector2(-24,21.75)],
	["Plattenladen","Jule",16,Vector2(-12,6.25)],
	["Kino Nova","Lina",22,Vector2(0,21.75)]]
# Text, price, effect, kind: 0 flowers on the tables, 1 big bouquet, 2 once
# for good, 3 an evening tomorrow, 4 a night out for the team once a week.
const OFFERS=[
	[["Tischsträuße",36,"7 Tage lang +1 € Trinkgeld je Gast",0],["Großer Strauß",70,"10 Tage lang 4 Punkte mehr Anziehung",1],["Hofbegrünung",480,"Dauerhaft 2 Punkte mehr Anziehung",2]],
	[["Leseabend",120,"Morgen deutlich mehr Gäste",3],["Leseecke",350,"Dauerhaft 2 Punkte mehr Anziehung",2],["Kaffeebuch",95,"Einmalig 120 Erfahrung",2]],
	[["Plattenabend",160,"Morgen deutlich mehr Gäste",3],["Plattensammlung",420,"Dauerhaft 2 Punkte mehr Anziehung",2],["Kopfhörerplatz",280,"Dauerhaft 1 Punkt mehr Anziehung",2]],
	[["Premierenabend",240,"Morgen deutlich mehr Gäste",3],["Werbespot",560,"Dauerhaft 3 Punkte mehr Anziehung",2],["Kinokarten fürs Team",110,"Das Team ist wieder ausgeruht",4]]]
const FOREVER=[[0,0,2],[0,2,0],[0,2,1],[0,3,0]]
const DAYS=[7,10,7]
const EVENING=.8

static func init(s):
	s.merge({"local":{"until":[0,0,0],"own":0,"evening":0,"spent":[0,0,0,0]}})
	# Older saves know three shops.
	while s.local.until.size()<DAYS.size(): s.local.until.append(0)
	while s.local.spent.size()<SHOPS.size(): s.local.spent.append(0)
static func data(s): return s.get("local",{"until":[0,0,0],"own":0,"evening":0,"spent":[0,0,0,0]})
static func closed(s,i): return "" if Progress.rank(s)>=SHOPS[i][2] else "%s öffnet ab Stufe %d"%[SHOPS[i][0],SHOPS[i][2]]
static func owned(s,i,k): return data(s).own&(1<<(i*3+k))!=0
# Days left, or 0.
static func left(s,k): return maxi(0,data(s).until[k]-s.day) if k<data(s).until.size() else 0
static func tip(s): return int(left(s,0)>0)

static func points(s):
	var sum=4*int(left(s,1)>0)
	for i in SHOPS.size():
		for k in 3: sum+=FOREVER[i][k]*int(owned(s,i,k))
	return sum

static func refusal(s,i,k):
	var offer=OFFERS[i][k]
	var why=closed(s,i)
	if why: return why
	if offer[3]<2 and left(s,offer[3])>1: return "Noch %d Tage frisch"%left(s,offer[3])
	if offer[3]==4 and left(s,2): return "In %d Tagen wieder"%left(s,2)
	if offer[3]==2 and owned(s,i,k): return "Schon gekauft"
	if offer[3]==3 and data(s).evening>s.day: return "Für morgen ist schon etwas geplant"
	if s.money<offer[1]: return "%d € fehlen"%(offer[1]-s.money)
	return ""

static func action(g,s,order):
	var i=(order-ORDER)/3
	var k=(order-ORDER)%3
	init(s)
	var why=refusal(s,i,k)
	if why: return why
	var offer=OFFERS[i][k]
	g.biz.charge(s,offer[1])
	s.local.spent[i]+=offer[1]
	match offer[3]:
		0,1: s.local.until[offer[3]]=s.day+DAYS[offer[3]]
		4:
			s.local.until[2]=s.day+DAYS[2]
			s.team_energy=100
			for role in s.morale.size(): s.morale[role]=mini(100,s.morale[role]+15)
		2:
			s.local.own|=1<<(i*3+k)
			if i==1 and k==2: s.xp_credit+=120
		3:
			s.local.evening=s.day+1
			s.buzz=[maxi(s.day+1,s.buzz[0]),minf(EVENING,s.buzz[1]) if s.buzz[0]>=s.day else EVENING]
	return "%s   ·   %s"%[offer[0],offer[2]]
