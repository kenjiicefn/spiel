extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("handbook")
	var h=g.screens.handbook
	assert(h.search("BESEN")==[4] and h.search("moebel").size()>=2)
	h.filter_rows("nichtsxyz",g.screens)
	assert(h.selected==-1 and !h.jump.visible)
	# Each topic shows one model of its own, never two on top of each other.
	assert(h.MODELS.size()==h.TOPICS.size())
	h.filter_rows("",g.screens)
	for i in h.TOPICS.size():
		h.offset=i
		h.draw_rows(g.screens)
		assert(is_instance_valid(h.picture),h.MODELS[i])
		await process_frame
		assert(h.picture.get_parent().get_children().filter(func(c): return c is SubViewportContainer).size()==1)
	g.screens.help_back()
	assert(g.page=="home")
	g.shot=true
	g.start(false)
	g.menu("desktop")
	g.menu("handbook")
	h.filter_rows("putzen",g.screens)
	assert("15 €" in h.details[3].text)
	h.go(g.screens)
	assert(g.page=="machines")
	for row in h.TOPICS:
		if row[3]!="": g.menu(row[3])
	# Every path into the office names the tabs as they are labelled there.
	var W=load("res://interface/arbeitsplatz.gd")
	for row in h.TOPICS:
		if !row[1].begins_with("M  /"): continue
		var way=[]
		for i in W.PAGES.size():
			for page in W.PAGES[i]:
				var id="winter" if page[0].begins_with("w") and page[0].length()==2 else page[0]
				if row[3] in ["",id]: way.append("M  /  %s  /  %s"%[W.GROUPS[i],page[1]])
		assert(row[1] in way,row[1])
	var steps=load("res://interface/lernweg.gd").HINTS.map(func(hint): return hint[2])
	for step in steps:
		var parts=step.split("   →   ")
		if parts[0]!="M": continue
		var at=W.GROUPS.find(parts[1])
		assert(at>=0,step)
		assert(parts.size()==2 or W.PAGES[at].any(func(page): return page[1]==parts[2]),step)
	g.resume()
	print("HANDBUCH OK")
	quit()
