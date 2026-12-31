extends RefCounted
# Shared milestones of one café. Each entry reads plain state: title, how to
# get it, current value, target. Order is part of saved games, append only.
const XP=20

static func table(s):
	var stamps=0
	for card in s.get("loyalty",{}).values(): stamps=maxi(stamps,card[1])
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
		["Handschrift","Wähle eigene Wandfarbe und Boden",int(s.get("wall",0)>0)+int(s.get("floor",0)>0),2]]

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
	g.message("Erfolg · "+", ".join(fresh)+"   ·   +%d XP"%(XP*fresh.size()))
