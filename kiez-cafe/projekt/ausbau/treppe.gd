extends RefCounted

# Both flights share a landing. The existing +100 floor offset changes there.
const H=4.6
const START=-2.05
const RUN=3.64
const MID=13.5
const END=START+RUN

static func local_x(p):
	return p.x-100. if p.x>90 else p.x

static func inside(p):
	var x=local_x(p)
	return x>=11.4 and x<=15. and p.y>=-3.85 and p.y<=3.25

static func allowed(p):
	var x=local_x(p)
	if x<12.15: return absf(p.y+2.87)<.58
	if x>14.73 or p.y< -3.48 or p.y>2.83: return false
	if p.y<START: return p.x>90 or x<13.29
	if p.y>END+.18: return true
	return x>13.71 if p.x>90 else x<13.29

static func move_step(city,p,d):
	var q=p+d
	if p.x< -180:
		if q.x< -194 and abs(q.y+5.73)<.32:
			q.x+=200.
			return q if city.allowed(q) else p
		return q if city.wing.bath.landing(q) else p
	if p.x<6 and q.x>=6 and abs(q.y+5.73)<.32:
		q.x-=200.
		return q if city.wing.bath.landing(q) else p
	if city.wing.stairs.visible and inside(q) and q.y>END+.18:
		if p.x<90 and q.x>=MID: q.x+=100.
		elif p.x>90 and q.x<100.+MID: q.x-=100.
	return q if city.allowed(q) else p

static func height(p):
	if local_x(p)<12.15: return H if p.x>90 else 0.
	var rise=clampf((p.y-START)/RUN,0.,1.)*H*.5
	return H-rise if p.x>90 else rise

static func build(_c,node): preload("res://ausbau/einbau.gd").put(node,"Treppe")
