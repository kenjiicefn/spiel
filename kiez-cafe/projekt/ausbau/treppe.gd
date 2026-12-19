extends RefCounted

# Both flights share a landing. The existing +100 floor offset changes there.
const H=4.6
const STEPS=13
const START=-2.05
const RUN=3.64
const MID=13.5
const END=START+RUN
const WOOD="ac7046"
const IRON="213536"
const GOLD="d9b685"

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

static func build(c,node):
	var a=preload("res://kern/crafts.gd").new(node,true)
	for z in [-3.82,3.2]:
		a.box(Vector3(13.5,4.2,z),Vector3(3.1,8.4,.15),"d3c3a7")
	a.box(Vector3(14.98,4.2,-.31),Vector3(.14,8.4,7.1),"285148")
	a.box(Vector3(13.5,8.32,-.31),Vector3(3,.16,7.1),IRON)
	a.box(Vector3(13.5,H*.5-.12,2.38),Vector3(3,.24,1.58),WOOD)
	for flight in 2:
		var x=12.75+1.5*flight
		var y=H*flight
		var width=1.5+flight*1.5
		a.box(Vector3(12+width*.5,y-.1,-2.91),Vector3(width,.2,1.72),WOOD)
		for j in 9:
			a.box(Vector3(12+width*.5,y+.002,-3.69+j*.19),Vector3(width,.005,.009),"69462e")
		var rise=H*.5/STEPS
		var depth=RUN/STEPS
		var direction=1-2*flight
		for i in STEPS:
			var top=y+direction*rise*(i+.5)
			var z=START+depth*(i+.5)
			a.box(Vector3(x,top-.11,z),Vector3(1.48,.21,depth),IRON)
			a.box(Vector3(x,top-.026,z),Vector3(1.48,.052,depth+.025),WOOD)
			a.box(Vector3(x,top-.034,z-direction*depth*.5),Vector3(1.39,.015,.029),"ffd496",Vector3.ZERO,true)
			for side in [-1,1]:
				var foot=Vector3(x+side*.59,top,z)
				a.rod(foot,foot+Vector3.UP*.94,.032,IRON)
				a.rod(foot+Vector3.UP*.94,foot+Vector3.UP*.98,.046,GOLD)
		for side in [-1,1]:
			var base=Vector3(x+side*.59,y,START)
			a.ball(base+Vector3.UP*.98,Vector3.ONE*.07,GOLD)
			a.ball(base+Vector3(0,.98+direction*H*.5,RUN),Vector3.ONE*.07,GOLD)
			for h in [-.2,.51,.98]:
				a.rod(base+Vector3.UP*h,base+Vector3(0,h+direction*H*.5,RUN),.064 if h>0 else .13,GOLD if h>.9 else IRON)
		c.signpost("GALERIE   ↗" if flight==0 else "CAFÉ   ↘",11.87,y+2.96,-2.87,.186,-PI/2).reparent(node,false)
		for edge in [-3.65,-2.09]:
			a.box(Vector3(11.9,y+1.35,edge),Vector3(.25,2.7,.095),GOLD)
		a.box(Vector3(11.9,y+2.68,-2.87),Vector3(.25,.095,1.65),GOLD)
	# Guard the exposed edge of the top landing.
	for i in 8:
		var foot=Vector3(12.1+i*.19,H,START-.025)
		a.rod(foot,foot+Vector3.UP*.96,.034,IRON)
	a.rod(Vector3(12.07,H+.96,START),Vector3(13.66,H+.96,START),.06,GOLD)
	a.box(Vector3(12,4.27,.5),Vector3(.19,.62,11),"315244")
	a.rod(Vector3(13.34,H*.5+.98,END),Vector3(13.66,H*.5+.98,END),.065,GOLD)
	for i in 16:
		a.box(Vector3(12.11+i*.184,4.1,3.08),Vector3(.11,7.9,.068),WOOD)
	var center=Vector3(13.5,4.24,2.966)
	for j in 3:
		a.shape("tube",center-Vector3.BACK*j*.032,Vector3(1.59-.067*j,.045,1.59-.067*j),[IRON,GOLD,"173832"][j],Vector3(PI/2,0,0))
	for j in 3:
		var bean=center+Vector3(-.171+.171*j,.217+.068*(j%2),-.106)
		a.shape("ball",bean,Vector3(.15,.256,.052),GOLD,Vector3(0,0,.47))
		a.rod(bean+Vector3(-.036,.084,-.027),bean+Vector3(.036,-.084,-.027),.016,IRON)
	c.signpost("K I E Z",13.5,4.15,2.836,.213,PI,"ffdc99").reparent(node,false)
	c.signpost("C A F É    /    0 1",13.5,3.911,2.836,.079,PI).reparent(node,false)
	for y in [1.9,5.9]:
		a.box(Vector3(14.85,y,-2.87),Vector3(.1,1.15,.095),"ffdfa1",Vector3.ZERO,true)
	a.finish()
