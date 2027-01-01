extends SceneTree
# A running campaign hangs its posters on the main street, see stadt/werbung.gd.
const W=preload("res://stadt/werbung.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	var posters=g.city.posters
	assert(W.MOTIF.size()==g.FOOD.size())
	for kind in W.MOTIF+["streifen0","streifen1","streifen2"]: assert(ResourceLoader.exists(W.FOLDER%kind),str(kind))
	posters.step(s)
	assert(posters.get_child_count()==0)
	# The small budget pays for the corner, the big one for the whole street.
	s.campaign=[2,1,2,30]
	s.ad_today=[0,0,30,0]
	posters.step(s)
	assert(posters.shown==["Croissant","streifen1",1] and posters.get_child_count()==2)
	s.campaign=[6,0,2,90]
	posters.step(s)
	await process_frame
	assert(posters.shown==["Torte","streifen0",3] and posters.get_child_count()==6)
	# The cinema is back as soon as the money is gone.
	s.campaign=[]
	posters.step(s)
	await process_frame
	assert(posters.get_child_count()==0)
	print("WERBUNG OK")
	quit()
