extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var u=g.screens
	var w=u.work
	for demo in [false,true]:
		if demo: g.Service.admin(g)
		g.resume()
		g.menu("desktop")
		for group in w.PAGES:
			for p in group:
				w.go(u,p[0])
				assert(w.current==p[0])
				var buttons=[]
				for node in g.panel.get_children():
					if node is Button and node.visible:
						for other in buttons:
							var cross=node.get_rect().intersection(other.get_rect())
							assert(cross.size.x<=4 or cross.size.y<=4,p[0]+" · "+node.text+" / "+other.text)
						buttons.append(node)
				await process_frame
		g.menu("finden")
		w.field.text="milch"
		w.filter("milch",u)
		assert(w.hits[0][0]=="w3")
		w.submit("milch",u)
		assert(g.page=="winter" and u.winter_tab==3)
		w.back(u)
		assert(g.page=="finden")
		w.field.text="Lou"
		w.filter("Lou",u)
		w.submit("Lou",u)
		assert(g.page=="winter" and u.winter_tab==0 and w.candidate==3)
		w.back(u)
		w.filter("moebel",u)
		assert(w.hits.size()>=2)
		w.filter("unbekannt123",u)
		assert(w.hits.is_empty())
		g.resume()
		assert(w.history.is_empty())
	print("ARBEITSPLATZ OK")
	quit()
