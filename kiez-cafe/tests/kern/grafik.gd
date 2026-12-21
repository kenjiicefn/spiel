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
	for fps in [30,60,90,120,144,0]:
		g.preference(fps,"fps_limit")
		assert(Engine.max_fps==fps)
	g.preference(99,"fps_limit")
	assert(Engine.max_fps==0)
	print("GRAFIK OK")
	quit()
