extends RefCounted

# A two-item order can share a table. Keep the route after the dishes
# are cleared, so the second guest can still walk back to the door.
var pairs={}

func reserve(s,j,guests,at,item):
	if j<0 or j>=11 or ("other%d"%j) in s.get("sitting",{}).values(): return
	var centre=guests.TABLES[j]
	var offset=centre-guests.chair(j)
	var stop=centre+offset*1.89
	if !guests.paths.city.allowed(stop): return
	var entrance=Vector2(0,6.65)
	var line=guests.paths.path([entrance,stop])
	if line.size()<2: return
	for i in range(1,line.size()):
		if !guests.paths.clear_line(line[i-1],line[i]): return
	if !s.has("parties"): s.parties={}
	s.parties[j]=[at,item,line.duplicate()+[centre+offset]]

func sync(s,guests):
	var parties=s.get("parties",{})
	for j in pairs.keys():
		if !parties.has(j) or parties[j][0]!=pairs[j][0] or guests.visit_clock(s.time-pairs[j][0],j)>=29.:
			pairs[j][1].queue_free()
			pairs[j][2].queue_free()
			pairs.erase(j)
	for j in parties:
		var record=parties[j]
		var age=guests.visit_clock(s.time-record[0],j)
		if age<0 or age>=29.: continue
		if !pairs.has(j):
			var actor=preload("res://npc/person.gd").new()
			guests.paths.city.add_child(actor)
			actor.build(1+(j*5)%11)
			var plate=guests.designs[record[1]].duplicate(0)
			guests.paths.city.add_child(plate)
			pairs[j]=[record[0],actor,plate,s.time]
		var pair=pairs[j]
		var actor=pair[1]
		var plate=pair[2]
		var t=clampf(minf(age/8.5,(29.-age)/8.),0.,1.)
		var pose=guests.on_path(record[2],t)
		actor.position=Vector3(pose[0].x,0,pose[0].y)
		actor.rotation.y=pose[1]+(PI if age>21. else 0.)
		actor.sit(clampf(minf((age-8.5)*2.,(21.-age)*1.7),0.,1.))
		actor.walk(clampf(s.time-pair[3],0.,.1),float(t<1.))
		actor.express(.6,actor.chat(s,j,false) if age>9.5 and age<20.5 else 0.,clampf(s.time-pair[3],0.,.1))
		if age>9.5 and age<20.5: actor.across(guests.TABLES[j])
		pair[3]=s.time
		plate.visible=age>=9. and age<21.
		if plate.visible:
			var p=record[2].back().lerp(guests.TABLES[j],.62)
			plate.position=Vector3(p.x,guests.top(guests.TABLES[j]),p.y)
			plate.rotation.y=guests.angles[j]+PI
