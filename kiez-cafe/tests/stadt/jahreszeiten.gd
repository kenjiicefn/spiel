extends SceneTree
# The street follows the season of the calendar: blossom in spring, golden
# leaves in autumn, bare crowns and snow in winter. Summer stays plain green.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var paint=load("res://stadt/bausatz.gd").material(2)
	var spring=g.city.find_child("Fruehling",true,false)
	var autumn=g.city.find_child("Herbst",true,false)
	var winter=g.city.find_child("Winter",true,false)
	var summer=g.city.find_child("Sommer",true,false)
	# Something else stands at the fountain in each of the three warm seasons.
	for row in [[spring,"Tulpenkiste"],[summer,"Sonnenblumen"],[autumn,"Kuerbisecke"]]:
		assert(row[0].get_children().any(func(node): return node.name.begins_with(row[1])),row[1])
	var count=func(kit): return kit.get_children().reduce(func(n,node): return n+node.get_meta("orte").size(),0)
	print("Laub ",count.call(autumn),"   Schnee ",count.call(winter))
	assert(count.call(spring)>12 and count.call(autumn)>20 and count.call(winter)>20)
	# Once bought, the garland of the cafe hangs all year and changes its dress.
	g.Service.admin(g)
	var festive=g.city.festive.get_children()
	assert(festive.size()==3)
	for row in [[1,0,0.,0.],[8,0,0.,0.],[15,2,1.,0.],[22,0,0.,.72],[23,2,0.,1.],[29,2,0.,0.]]:
		g.state.day=row[0]
		g.state.weather=row[1]
		g._process(.02)
		g.city._process(.02)
		assert(is_equal_approx(paint.get_shader_parameter("autumn"),row[2]))
		assert(is_equal_approx(paint.get_shader_parameter("snow"),row[3]))
		var bloom=row[0] in [1,29]
		assert(spring.visible==bloom and is_equal_approx(paint.get_shader_parameter("spring"),float(bloom)))
		# The fountain freezes: no jet, no drop, no water, but ice and small firs.
		for water in g.get_tree().get_nodes_in_group("springbrunnen"): assert(water.visible==(row[3]==0.))
		assert(g.city.festive.visible and festive.filter(func(kit): return kit.visible).size()==1)
		assert(festive[2].visible==(row[3]>0.) and festive[1].visible==(row[2]>0.))
		assert(summer.visible==(row[0]==8))
		assert(autumn.visible==(row[2]>0.) and winter.visible==(row[3]>0.))
	assert(g.get_tree().get_nodes_in_group("springbrunnen").size()==4)
	for kind in ["Eisbrunnen","Tannentopf"]: assert(winter.get_children().any(func(node): return node.name.begins_with(kind)),kind)
	# Only the street limes carry the mark that lets a crown change.
	var marked=0
	for node in g.city.find_children("*","MultiMeshInstance3D",true,false):
		if node.name.begins_with("Baum") and !node.name.begins_with("Baumscheibe"): marked+=1
	assert(marked>20)
	# Low enough to step over, so nothing at the kerb blocks the way.
	for node in winter.get_children(): assert(node.multimesh.mesh.get_aabb().size.y<.3 or !node.name.begins_with("Schnee"))
	print("JAHRESZEITEN OK")
	quit()
