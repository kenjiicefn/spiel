extends Node3D
# Customers of the department stores. They stroll along the aisles, stop at the
# goods and look at them. Everything follows the shared clock, so both players
# of a shared game meet the same people at the same place.
const Person=preload("res://npc/person.gd")
const PACE=.72
const STAY=6.5
const RANGE=17.
# Around the middle row: aisle, spot to look at. Metres from the hall's origin.
const ROUND=[
	[Vector2(1.97,2.9),Vector2(.92,4.14)],
	[Vector2(1.97,5.38),Vector2(3.02,6.62)],
	[Vector2(1.97,7.86),Vector2(3.02,6.62)],
	[Vector2(-.13,7.86),Vector2(-1.18,9.1)],
	[Vector2(-.13,5.38),Vector2(-1.18,4.14)],
	[Vector2(-.13,2.9),Vector2(-1.18,4.14)]
]
# Hall, floor, figure, offset on the round in seconds.
const CROWD=[[0,0,27,8.],[0,1,37,31.],[0,1,28,3.],[1,0,34,44.],[1,1,30,20.],[1,1,41,52.]]
var crowd=[]

func setup(centres,height):
	for entry in CROWD:
		var a=Person.new()
		add_child(a)
		a.build(entry[2])
		a.hide()
		crowd.append([a,Vector3(centres[entry[0]],height*entry[1],23.),entry[3]])

# Position, direction and whether somebody walks, at any moment of the round.
static func stroll(time):
	var total=0.
	for i in ROUND.size(): total+=STAY+ROUND[i][0].distance_to(ROUND[(i+1)%ROUND.size()][0])/PACE
	var t=fposmod(time,total)
	for i in ROUND.size():
		var here=ROUND[i][0]
		var next=ROUND[(i+1)%ROUND.size()][0]
		if t<STAY: return [here,ROUND[i][1]-here,false,ROUND[i][1]]
		t-=STAY
		var way=here.distance_to(next)/PACE
		if t<way: return [here.lerp(next,t/way),next-here,true,next]
		t-=way
	return [ROUND[0][0],Vector2.DOWN,false,ROUND[0][1]]

func step(time,eye,dt):
	for entry in crowd:
		var a=entry[0]
		var pose=stroll(time+entry[2])
		var spot=entry[1]+Vector3(pose[0].x,0,pose[0].y)
		var near=spot.distance_squared_to(eye)<RANGE*RANGE and absf(spot.y+1.6-eye.y)<2.4
		if a.visible!=near: a.visible=near
		if !near: continue
		a.position=spot
		a.rotation.y=atan2(pose[1].x,pose[1].y)
		if !pose[2]: a.notice=entry[1]+Vector3(pose[3].x,.85,pose[3].y)
		a.walk(dt,float(pose[2]))
		a.express(a.calm+(0. if pose[2] else .2),0.,dt)
