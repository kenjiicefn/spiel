extends RefCounted

const WC=preload("res://laden/sanitaer.gd")
const Fit=preload("res://laden/einbau.gd")

static func build(c,team):
	var left=6. if team else -11.84
	var right=9.42 if team else -6.
	var back=-9.78 if team else -.82
	var front=-5. if team else 5.32
	var x=(left+right)*.5
	Fit.put(c,"Teamwc" if team else "Waschraum")
	if !team:
		for j in 2: c.block(-8.05+j*.99,front-.256,.41,.5)
		for u in [-8.545,-7.555,-6.565]: c.block(u,front-.397,.046,.68)
	for j in 1 if team else 3:
		var u=x if team else left+1.01+1.88*j
		var cell=Node3D.new()
		c.add_child(cell)
		cell.name="TeamWC" if team else "GaesteWC"+str(j+1)
		cell.position=Vector3(u-1.33,0,back+2.06)
		WC.build(cell,2)
		c.block(u,back+.63,.57,1.04)
		if team: continue
		WC.build(cell,3)
		var smart=cell.get_node("WC3")
		smart.hide()
		c.washlets.append([cell.get_node("WC2"),smart])
		Fit.put(smart,"Smartwc")
		preload("res://laden/arbeitsplatz.gd").label(smart,"ECO   /   37 °C",Vector3(0,1.359,-.521),.034,"87ffcf")
		# The three sliding panels retract behind the fixed side panel.
		c.block(u+.87,back+1.13,.09,2.21)
		c.block(u+.613,back+2.212,.57,.076)
	var sinks=1 if team else 2
	c.block(right-.78 if team else left+1.97,front-.39,1.18*sinks,.69)
	c.lamp(x,2.62,(back+front)*.5,2.1 if team else 1.67,5.6)
	if DisplayServer.get_name()!="headless": preload("res://laden/waschspiegel.gd").build(c,team)
