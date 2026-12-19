extends RefCounted

var centres=[]
var leaves=[]
var opening=[]

func build(city):
	for i in 4:
		var outer=i==0
		var point=Vector2(-6.19,2.85) if outer else Vector2(-11.15+1.88*(i-1),1.392)
		centres.append(point)
		var frame=Node3D.new()
		city.add_child(frame)
		frame.position=Vector3(point.x,0,point.y)
		if outer: frame.rotation.y=-PI/2
		var rail=preload("res://kern/crafts.gd").new(frame,true)
		var height=2.49 if outer else 2.08
		var base=.025 if outer else .12
		rail.box(Vector3(.33,base+height+.046,0),Vector3(2.28,.08,.134),"3d3731")
		rail.finish()
		var parts=[]
		for j in 3:
			var leaf=Node3D.new()
			frame.add_child(leaf)
			parts.append(leaf)
			var a=preload("res://kern/crafts.gd").new(leaf,true)
			var width=.52 if outer else .42
			a.box(Vector3(0,base+height*.5,0),Vector3(width+.018,height,.04),"855239" if outer else "b07a54")
			for k in 6:
				a.box(Vector3((k-2.5)*width/6.,base+height*.5,.022),Vector3(.007,height,.006),"6e452e")
			if j==0:
				for side in [-1,1]:
					for y in [.91,1.24]:
						a.rod(Vector3(-.12,y,0),Vector3(-.12,y,.09*side),.026,"b88449")
					a.rod(Vector3(-.12,.91,.09*side),Vector3(-.12,1.24,.09*side),.032,"dfb56e")
			a.finish()
		leaves.append(parts)
		opening.append(1.)
	animate([true,true,true,true],1.)

func animate(flags,dt):
	for i in centres.size():
		opening[i]=move_toward(opening[i],float(flags[i]),dt*2.35)
		var t=smoothstep(0.,1.,opening[i])
		for j in 3:
			leaves[i][j].position=Vector3(lerpf((j-1)*(.52 if i==0 else .42),1.06 if i==0 else .94,t),0,(j-1)*.056)

func blocked(p):
	for i in centres.size():
		var v=p-centres[i]
		if i==0: v=Vector2(v.y,-v.x)
		if absf(v.y)<.22 and v.x < (.83 if i==0 else .68) and v.x>leaves[i][0].position.x-(.43 if i==0 else .37): return true
	return false

func focus(p,yaw):
	var best=.55
	var found=-1
	for i in centres.size():
		var delta=centres[i]-p
		if delta.length()>1.62: continue
		var score=delta.normalized().dot(Vector2(-sin(yaw),-cos(yaw)))
		if score>best:
			found=i
			best=score
	return found

func toggle(g,i,actor):
	var p=g.pos if actor==1 else g.poses[actor][0]
	if p.distance_to(centres[i])>1.85: return "Näher an die Tür gehen"
	if g.state.wc_open[i]:
		var positions=[g.pos]
		for id in g.poses:
			if id!=1: positions.append(g.poses[id][0])
		for pos in positions:
			var v=(pos-centres[i]).abs()
			if (v.x<.32 and v.y<.95) if i==0 else (v.x<.79 and v.y<.32): return "Bitte aus dem Türbereich treten"
	g.state.wc_open[i]=!g.state.wc_open[i]
	return "Tür geöffnet" if g.state.wc_open[i] else "Tür geschlossen"
