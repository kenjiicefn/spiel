extends SceneTree
# The closing front page opens with the last letter and only then.
const H=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	s.home.story=3
	s.home.owned=31
	g.menu("titelseite")
	assert(g.page=="")
	for id in 11: s.home.post[id]=[id,id%2]
	s.day=40
	assert(H.Post.open(s)==11)
	g.screens.Living.answer(g.screens,11,1)
	assert(s.home.post.has(11) and g.page=="titelseite" and g.panel.visible)
	# The picture shows the real shop, every answer told so far is in the text.
	assert(g.panel.find_children("*","SubViewport",true,false).any(func(v): return v.world_3d==g.get_world_3d()))
	var words=" ".join(g.panel.find_children("*","Label",true,false).map(func(l): return l.text))
	for e in g.screens.Living.ENDING: assert(e[1][e[0]%2] in words,e[1][e[0]%2])
	assert("Katze gesucht" in words and "40" in words)
	s.merge({"cat":{}})
	s.cat.home=1
	g.menu("titelseite")
	assert(g.panel.find_children("*","Label",true,false).any(func(l): return l.text=="Katze gefunden"))
	print("TITELSEITE OK")
	quit()
