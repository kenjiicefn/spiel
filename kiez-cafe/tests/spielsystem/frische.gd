extends SceneTree
const B=preload("res://spielsystem/beilagen.gd")
func _initialize():
	var s={"fruit":[3,3,3],"day":51,"winter":{"fit":0}}
	for day in [51,52]:
		s.day=day
		assert(B.overnight(s)==0)
	s=bytes_to_var(var_to_bytes(s))
	s.day=53
	s.fruit[2]+=4
	assert(B.due(s,2)==3)
	assert(B.fresh_side(s,5)==2 and B.due(s,2)==2)
	assert(B.overnight(s)==2 and s.fruit==[3,3,4])
	assert(B.overnight(s)==0 and s.fruit_losses==[0,0,2])
	s.day=54
	assert(B.due(s,1)==3)
	s.winter.fit=1
	assert(B.due(s,1)==0 and B.overnight(s)==0)
	s.day=55
	assert(B.overnight(s)==0)
	s.day=56
	assert(B.overnight(s)==3 and s.fruit==[3,0,4])
	s.day=57
	assert(B.overnight(s)==7 and s.fruit==[0,0,0])
	print("FRISCHE OK")
	quit()
