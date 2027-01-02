extends RefCounted
# The shop from the story still looks like the snack bar before it. Six jobs of
# three pieces each, torn out by hand. Shown by laden/altbau.gd. Saved games and
# cafés without the story have nothing left to do.
const ORDER=1682
const PIECES=3
const SCRAP=40
const JOBS=[
	["Zeitungen abreißen","Endlich fällt Licht herein"],
	["Alte Tapete abziehen","Die Wand darunter ist noch gut"],
	["Linoleum herausreißen","Der alte Dielenboden lag die ganze Zeit darunter"],
	["Kaputte Röhren abbauen","Die Decke ist wieder frei"],
	["Verkleidung abnehmen","Die Theke ist aus echtem Holz"],
	["Altes Schild abschrauben","Jetzt steht dein Name über der Tür"]]

static func list(s): return s.get("reno",[])
static func begin(s): s.reno=[0,0,0,0,0,0]
# New paint, a new floor or the larger room take the old things with them.
static func done(s,job):
	var r=list(s)
	if r.size()<=job or s.level: return PIECES
	if job==1 and (s.get("wall",0) or s.get("paper",0)): return PIECES
	if job==2 and s.get("floor",0): return PIECES
	return r[job]
static func left(s):
	var n=0
	for j in JOBS.size(): n+=PIECES-done(s,j)
	return n
# A shabby shop draws fewer guests, every piece helps.
static func demand(s): return 1.+.01*left(s)

static func action(g,s,i):
	var job=i-ORDER
	if job<0 or job>=JOBS.size(): return "Ungültige Auswahl"
	if s.get("home",{}).get("story",3)<3: return "Erst den Laden kaufen"
	if done(s,job)>=PIECES: return "Hier ist schon alles fertig"
	s.reno[job]+=1
	if left(s)==0:
		s.money+=SCRAP
		return "Der Laden ist fertig renoviert, der Schrotthändler zahlt %d €"%SCRAP
	if done(s,job)>=PIECES: return JOBS[job][1]
	return "%s   ·   %d von %d"%[g.tr(JOBS[job][0]),s.reno[job],PIECES]

static func news(s):
	if left(s)==0 or s.day>3: return []
	return ["reno","Frau Brandt","Der alte Kram im Laden","Zeitungen, Tapete, Linoleum: Das kann alles weg. Solange es so aussieht, kommen weniger Gäste."]
