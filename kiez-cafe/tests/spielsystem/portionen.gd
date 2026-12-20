extends SceneTree
const L=preload("res://spielsystem/lounge.gd")
func _initialize():
	var s={"pantry":[9,12,4,0],"winter":{"fit":15,"stock":[7,5,3,7],"recipes":32767,"ready":[1,2,0]}}
	assert(L.portion(s,28)==4)
	assert(L.portion(s,34)==4)
	assert(L.portion(s,32)==1)
	assert(L.portion(s,26)==9)
	s.pantry[0]=0
	assert(L.portion(s,26)==2)
	assert(L.portion(s,34)==0)
	assert(L.portion(s,35)==0)
	print("PORTIONEN OK")
	quit()
