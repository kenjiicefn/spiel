extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	var cfg=ConfigFile.new()
	for i in [3,0,1,2]:
		g.preference(i,"graphics")
		assert(is_equal_approx(root.scaling_3d_scale,g.Graphics.SCALE[i]))
		assert(root.msaa_3d==g.Graphics.SAMPLES[i])
		assert(g.city.daylight.shadow_enabled==(i>0))
		assert(cfg.load("user://settings.cfg")==OK and g.Graphics.index(cfg)==i)
	# The automatic profile: down if the card is too slow, up with plenty to spare,
	# never back to one that failed and never down for a slow processor.
	var G=g.Graphics
	assert(G.judge(2,40.,20.,60.,4)==-1 and G.judge(0,20.,40.,60.,4)==0 and G.judge(2,40.,0.,60.,4)==-1)
	assert(G.judge(2,40.,3.,60.,4)==0 and G.judge(2,60.,3.,60.,4)==1 and G.judge(1,60.,3.,60.,2)==0)
	assert(G.judge(3,60.,1.,60.,4)==0 and G.judge(1,60.,9.,60.,4)==0 and G.judge(2,30.,12.,30.,4)==0)
	var fresh=ConfigFile.new()
	assert(G.automatic(fresh))
	fresh.set_value("game","graphics",1)
	assert(!G.automatic(fresh))
	for fps in [30,60,90,120,144,0]:
		g.preference(fps,"fps_limit")
		assert(Engine.max_fps==fps)
	g.preference(99,"fps_limit")
	assert(Engine.max_fps==0)
	print("GRAFIK OK")
	quit()
