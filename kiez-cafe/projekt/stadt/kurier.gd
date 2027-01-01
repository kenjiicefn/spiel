extends Node3D
# The café's own van. It waits in the depot lane, turns right into the street
# and later comes back from the east. The tour itself only lives in the state,
# so a guest who joins late simply sees the right end of the trip.
const PARK=Vector2(21.35,.6)
const OUT=[PARK,Vector2(21.5,3.4),Vector2(22.1,6.4)]
const TURN=[Vector2(22.1,6.4),Vector2(21.8,9.6),Vector2(20.2,11.9),Vector2(16.,13.2),Vector2(9.,13.45),Vector2(-94.,13.45)]
const HOME=[Vector2(94.,13.45),Vector2(33.,13.2),Vector2(29.2,12.4),Vector2(27.1,10.2),Vector2(26.4,6.8),Vector2(26.4,-14.),Vector2(26.,-16.4),Vector2(23.9,-17.7),Vector2(21.8,-16.4),Vector2(21.35,-13.8),PARK]
const SPEED=6.2
enum {PARKED,LEAVING,JOINING,AWAY,BACK}
var van
var curves=[]
var mode=PARKED
var driven=0.
var pace=0.
var waited=0.
var axles=[]
var known=false

func build(city):
	city.add_child(self)
	# The delivery van of the fleet with the courier lettering.
	van=city.cars[6].duplicate(0)
	add_child(van)
	van.name="Kiezkurier"
	# Rack, crates and the big cup make it the van of the café.
	preload("res://stadt/bausatz.gd").single(van,"Kurierdach")
	for part in van.get_children():
		if part.get_class()=="Node3D" and part.get_child_count()==1 and "Axle" in part.get_child(0).name: axles.append(part)
	for line in [OUT,TURN,HOME]:
		var curve=Curve2D.new()
		for i in line.size():
			var before=line[maxi(0,i-1)]
			var after=line[mini(line.size()-1,i+1)]
			var way=(after-before).normalized()
			var near=INF
			if i>0: near=minf(near,line[i].distance_to(before))
			if i+1<line.size(): near=minf(near,line[i].distance_to(after))
			curve.add_point(line[i],-way*near*.33,way*near*.33)
		curves.append(curve)
	place(curves[0],0.)

func blocks(p):
	return van!=null and van.visible and mode==PARKED and Rect2(PARK-Vector2(1.14,2.66),Vector2(2.28,5.32)).has_point(p)

func place(curve,at):
	var length=curve.get_baked_length()
	at=clampf(at,0.,length)
	var a=curve.sample_baked(maxf(0.,at-1.35),true)
	var b=curve.sample_baked(minf(length,at+1.35),true)
	var p=curve.sample_baked(at,true)
	van.position=Vector3(p.x,0,p.y)
	# Models face +X.
	van.rotation.y=-atan2(b.y-a.y,b.x-a.x)
	# No bend ahead at the very end of a stretch.
	if length-at<5.1: return 0.
	return absf(wrapf(curve.sample_baked(minf(length,at+3.4),true).angle_to_point(curve.sample_baked(minf(length,at+5.),true))-atan2(b.y-a.y,b.x-a.x),-PI,PI))

# Westbound traffic keeps the lane, the van only enters a gap.
func gap(city,x,ahead,behind):
	for i in city.cars.size():
		if i%2: continue
		var other=city.cars[i].position.x
		if other<x+behind and other>x-ahead: return false
	if city.transit.is_visible_in_tree() and city.transit.bus.visible:
		var bus=city.transit.bus.position.x
		if absf(city.transit.bus.position.z-13.45)<1.6 and bus<x+behind+4. and bus>x-ahead-4.: return false
	return true

func step(city,s,dt):
	van.visible=s.get("van",false)
	if !van.visible:
		known=false
		return
	var out=s.get("tour",-1)>=0
	var left=s.get("tour_until",0.)-s.get("time",0.)
	if !known:
		known=true
		mode=AWAY if out else PARKED
		place(curves[0],0.)
	# Turn up again early enough to be parked when the money arrives.
	# With a bus in service, come home a little before it rather than after.
	var ride=curves[2].get_baked_length()/4.6
	var clear=window(s,s.time,20.,17.)
	var due=out and left<ride
	if out and !due and left<ride+45. and clear: due=!window(s,s.time+left-ride,20.,17.) and !window(s,s.time+1.,20.,17.)
	match mode:
		PARKED:
			if out and left>ride+12.: start(LEAVING)
		LEAVING:
			var rest=curves[0].get_baked_length()-driven
			var free=rest>1.2 or (window(s,s.time,18.,10.) and (gap(city,19.,9.,21.) or waited>70.))
			waited+=dt if rest<=1.2 else 0.
			drive(curves[0],2.9 if free else 0.,dt)
			if driven>=curves[0].get_baked_length()-.02: start(JOINING,pace)
		JOINING:
			drive(curves[1],SPEED if driven>3. else 3.6,dt)
			if van.position.x<-88. or !out: mode=AWAY
		AWAY:
			if due or !out:
				if clear and gap(city,94.,14.,12.): start(BACK,SPEED)
		BACK:
			var rest=curves[2].get_baked_length()-driven
			drive(curves[2],minf(SPEED,.5+rest*.8),dt)
			if rest<.03:
				mode=PARKED
				place(curves[0],0.)
	van.visible=mode!=AWAY
	var driver=van.get_node_or_null("Fahrer")
	if driver: driver.visible=mode!=PARKED

# Distance to the vehicle in front, on the westbound lane only.
func ahead(city):
	var room=INF
	if van.position.z<11.4 or van.rotation.y>-2.6 and van.rotation.y<2.6: return room
	for i in city.cars.size():
		if i%2: continue
		var d=van.position.x-city.cars[i].position.x
		if d>0.: room=minf(room,d-5.2)
	if city.transit.is_visible_in_tree() and city.transit.bus.visible and city.transit.bus.position.z>11.9:
		var d=van.position.x-city.transit.bus.position.x
		if d>0.: room=minf(room,d-7.4)
	return room

# Westbound cars keep their distance behind the van and catch up later.
var lag={}
func yield_to(car,i,dt):
	var x=car.position.x
	var delay=lag.get(i,0.)
	var here=x+delay
	if van!=null and van.visible and mode in [JOINING,BACK] and van.position.z>11.4 and here>van.position.x-3. and here<van.position.x+7.5: delay=van.position.x+7.5-x
	else: delay=move_toward(delay,0.,dt*2.)
	lag[i]=delay
	car.position.x=minf(x+delay,93.)

# Seconds since the bus was due, or a harmless value without a bus.
static func bus_clock(s,time):
	if !(int(s.get("district",0))&16): return 25.
	return fposmod(time+2.4,60. if int(s.district)&64 else 90.)-2.4

# The bus needs the lane for itself while it arrives, stops and leaves.
static func window(s,time,first,last):
	var t=bus_clock(s,time)
	return t>first and t<(60. if int(s.get("district",0))&64 else 90.)-last

func start(next,speed=0.):
	mode=next
	driven=0.
	waited=0.
	pace=speed
	place(curves[next-LEAVING if next<AWAY else 2],0.)

func drive(curve,wish,dt):
	var bend=place(curve,driven)
	wish=minf(wish,maxf(0.,ahead(get_parent())*1.1))
	wish=minf(wish,lerpf(SPEED,2.5,clampf(bend*2.2,0.,1.)))
	pace=move_toward(pace,wish,dt*(4.2 if wish<pace else 2.4))
	driven=minf(curve.get_baked_length(),driven+pace*dt)
	place(curve,driven)
	for axle in axles: axle.rotation.z-=pace*dt/.35
