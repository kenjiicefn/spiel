extends RefCounted
# Shared milestones of one café. Each entry reads plain state: title, how to
# get it, current value, target. Order is part of saved games, append only.
const XP=20

static func table(s):
	var stamps=0
	for card in s.get("loyalty",{}).values(): stamps=maxi(stamps,card[1])
	var places=s.net.places if s.has("net") else []
	var own=places.filter(func(p): return p.kind==1)
	var partners=places.filter(func(p): return p.kind==2)
	var best=0
	for p in places: best=maxi(best,p.rep if p.kind else 0)
	var lessons=0
	for p in partners: lessons=maxi(lessons,p.get("skill",0))
	var told=0
	for guest in s.get("stories",{}): told+=int(s.stories[guest][0]>=3)
	var local=s.get("local",{"own":0,"spent":[0,0,0]})
	var gifts=0
	for k in 9: gifts+=int(local.own&(1<<k)!=0)
	var mastered=0
	for side in s.get("talents",[]): for choice in side: mastered+=int(choice>=0)
	var shots=0
	for cup in s.get("shot",[]): shots=maxi(shots,cup[0] if cup.size() else 0)
	var rated=float(s.stars_total)/s.ratings if s.ratings>=25 else 0.
	return [
		["Erste Tasse","Bediene deinen ersten Gast",s.sold,1],
		["Stammlokal","Bediene 100 Gäste",s.sold,100],
		["Kiezgröße","Bediene 1.000 Gäste",s.sold,1000],
		["Alles sauber","Räume 50 Tische ab",s.cleared,50],
		["Eine Woche","Erreiche Tag 8",s.day,8],
		["Ein ganzer Monat","Erreiche Tag 31",s.day,31],
		["Nicht mehr allein","Stelle jemanden ein",s.crew.size()-s.crew.count(0)+int(bool(s.care)),1],
		["Volles Team","Beschäftige alle vier Rollen",s.crew.size()-s.crew.count(0)+int(bool(s.care)),4],
		["Polster","Habe 1.000 € in der Kasse",maxi(0,s.money),1000],
		["Gut gewirtschaftet","Habe 10.000 € in der Kasse",maxi(0,s.money),10000],
		["Liebling im Kiez","Halte 4,5 Sterne bei 25 Stimmen",snappedf(rated,.1),4.5],
		["Treue Seele","Fülle eine Stammkarte",stamps,12],
		["Zielstrebig","Schaffe 10 Schichtziele",s.get("goal_wins",0),10],
		["Vollausstattung","Besitze alle Spezialgeräte",s.machines.size()-s.machines.count(false),s.machines.size()],
		["Zweiter Standort","Eröffne eine Filiale",int((s.network&8)!=0 or s.get("branch",0)>0),1],
		["Mustercafé","Erreiche Level 50",preload("res://ausbau/progress.gd").rank(s),50],
		["Krisenfest","Meistere 5 Ereignisse",s.get("event_done",0),5],
		["Handschrift","Wähle eigene Wandfarbe und Boden",int(s.get("wall",0)>0)+int(s.get("floor",0)>0),2],
		["Kiezlegende","Bediene 5.000 Gäste",s.sold,5000],
		["Hundert Tage","Erreiche Tag 100",s.day,100],
		["Stadtbekannt","Erreiche Level 80",preload("res://ausbau/progress.gd").rank(s),80],
		["Goldene Tasse","Brühe eine Tasse mit 90 Punkten",shots,90],
		["Eigene Röstung","Kaufe einen Röster",mini(1,s.get("roaster",0)),1],
		["Unterwegs","Fahre 25 Touren",s.get("tours_done",0),25],
		["Klare Linie","Gib deinem Café eine Richtung",mini(1,s.get("concept",0)),1],
		["Ausgelernt","Vergib acht Talente im Team",mastered,8],
		["Guter Zuhörer","Höre drei Stammgästen bis zum Ende zu",told,3],
		["Kleine Kette","Führe drei eigene Filialen",own.size(),3],
		["Partner gesucht","Schließe einen Vertrag mit einem Partner",partners.size(),1],
		["Überall in der Stadt","Sei an allen sechs Standorten vertreten",own.size()+partners.size(),6],
		["Flaggschiff","Bringe eine Filiale auf Ruf 90",best,90],
		["Starke Marke","Bringe deine Marke auf 80",s.net.brand if s.has("net") else 0,80],
		["Gute Schule","Schule einen Partner in allen drei Kursen",lessons,3],
		["Revier verteidigt","Übernimm das Kaffeewerk Nord",int(s.get("rival",{}).get("on",0)<0),1],
		["Gute Nachbarschaft","Kaufe in allen drei Läden nebenan ein",local.spent.size()-local.spent.count(0),3],
		["Sammlerstück","Kaufe fünf bleibende Dinge bei den Nachbarn",gifts,5],
		["Sturmerprobt","Meistere 20 Ereignisse",s.get("event_done",0),20],
		["Ehrgeizig","Schaffe 40 Schichtziele",s.get("goal_wins",0),40],
		["Blitzsauber","Räume 500 Tische ab",s.cleared,500],
		["Ausgesorgt","Habe 100.000 € in der Kasse",maxi(0,s.money),100000]]

# Saves from before this feature get what they already earned without a parade.
static func init(s):
	if s.has("awards"): return
	s.awards={}
	collect(s)

static func collect(s):
	var fresh=[]
	var rows=table(s)
	for i in rows.size():
		if s.awards.has(i) or rows[i][2]<rows[i][3]: continue
		s.awards[i]=s.day
		fresh.append(rows[i][0])
	return fresh

static func step(g,s):
	init(s)
	if s.time<s.get("award_check",0.): return
	s.award_check=s.time+2.
	var fresh=collect(s)
	if fresh.is_empty(): return
	s.xp_credit+=XP*fresh.size()
	g.message(("Erfolg · "+", ".join(fresh) if fresh.size()<4 else "%d neue Erfolge"%fresh.size())+"   ·   +%d XP"%(XP*fresh.size()))
