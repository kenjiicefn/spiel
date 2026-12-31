extends RefCounted
# Five kinds of guests with their own wishes. The host picks the group of the
# next guest, everything else follows from the state. Below level 4 everyone is
# an easy going neighbour, so the first days stay simple.
const Coffee=preload("res://spielsystem/kaffee.gd")
const Progress=preload("res://ausbau/progress.gd")
const LEVEL=4
# Name, wish, patience, products they like,
# the wish in short for the display.
const GROUPS=[
	["Pendelnde","Schnell bedient, sonst sind sie weg",.72,[0,1,2],"Tempo"],
	["Studierende","Günstige Preise",1.,[1,3,4,9],"Kleiner Preis"],
	["Familien","Sauberer Raum und etwas Süßes",1.1,[2,4,5,10,11],"Sauber und süß"],
	["Genießer","Sehr guter Kaffee",1.15,[0,1,6,7],"Qualität"],
	["Nachbarn","Kommen einfach gern vorbei",1.,[],"Gute Laune"]]
const COMMUTER=0
const STUDENT=1
const FAMILY=2
const GOURMET=3
const NEIGHBOUR=4
# The twelve regulars belong to a group for good.
const REGULAR=[4,2,1,3,4,2,1,3,0,1,0,3]
const QUICK=14.

static func init(s):
	s.merge({"guest_group":NEIGHBOUR,"group_count":[0,0,0,0,0],"group_happy":[0,0,0,0,0]})

# How likely each group is right now.
static func weights(s):
	var rush=s.minute<600. or (s.minute>=960. and s.minute<1110.)
	var weekend=s.day%7 in [0,6]
	var w=[3. if rush and !weekend else .7,2.2 if s.minute>=660. and !weekend else 1.,2.6 if weekend or s.minute>=900. else .9,1.1,2.]
	match int(s.get("concept",0)):
		1: w=[w[0]*2.4,w[1]*1.3,w[2]*.7,w[3]*.4,w[4]*.8]
		2: w=[w[0]*.6,w[1]*.7,w[2]*.7,w[3]*3.4,w[4]]
		3: w=[w[0]*1.2,w[1]*.8,w[2]*2.2,w[3]*.7,w[4]*1.4]
	if s.pricing==0: w[STUDENT]*=1.5
	if s.pricing==2: w[STUDENT]*=.5
	return w

static func next(s,choices):
	init(s)
	if Progress.rank(s)<LEVEL:
		s.guest_group=NEIGHBOUR
		return
	var who=int(s.sold+s.lost)%12
	if s.get("loyalty",{}).get(who,[0,0])[1]>=3: s.guest_group=REGULAR[who]
	else:
		var w=weights(s)
		var at=randf()*(w[0]+w[1]+w[2]+w[3]+w[4])
		s.guest_group=NEIGHBOUR
		for k in 5:
			at-=w[k]
			if at<0.:
				s.guest_group=k
				break
	var liked=GROUPS[s.guest_group][3].filter(func(item): return item in choices)
	if !liked.is_empty() and s.requested!=s.regulars.get(who,-1) and randf()<.55: s.requested=liked.pick_random()

static func patience(s): return GROUPS[s.get("guest_group",NEIGHBOUR)][2]

# Stars and tip this guest adds when the order is handed over: [stars, euros].
static func verdict(s,items,taste):
	match int(s.get("guest_group",NEIGHBOUR)):
		COMMUTER: return [0,2] if s.waiting<=QUICK else [-1,0]
		STUDENT: return [1,0] if s.pricing==0 else ([-1,0] if s.pricing==2 else [0,0])
		FAMILY:
			if s.crumbs.size()>3: return [-1,0]
			return [0,2] if items.any(func(item): return item in [2,4,5,6,7,10,11]) else [0,0]
		GOURMET:
			if taste<0: return [0,1]
			return [1,3] if taste>=75 else ([-1,0] if taste<55 else [0,0])
	return [0,0]

static func served(s,items,taste):
	init(s)
	var result=verdict(s,items,taste)
	s.group_count[s.guest_group]+=1
	if result[0]>=0 and (result[0]+result[1]>0 or s.guest_group==NEIGHBOUR): s.group_happy[s.guest_group]+=1
	return result
