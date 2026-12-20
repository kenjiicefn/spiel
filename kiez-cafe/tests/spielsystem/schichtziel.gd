extends SceneTree
const Goal=preload("res://spielsystem/schichtziel.gd")
func _initialize():
	var s={"shift":1,"waiting":20.,"xp_credit":0}
	for shift in 5:
		s.shift=shift+1
		assert(Goal.summary(s)[1]==0)
		if shift==1:
			assert(Goal.record(s,[1],false,0)==0 and Goal.summary(s)[1]==0)
			s.waiting=17.
		if shift==2:
			Goal.record(s,[0,0],false,0)
			assert(Goal.summary(s)[1]==1)
		for j in 10: Goal.record(s,[j%3],true,1)
		assert(Goal.summary(s)[3] and s.goal_wins==shift+1)
		s=bytes_to_var(var_to_bytes(s))
		assert(Goal.record(s,[2],true,1)==0)
	assert(s.xp_credit==110)
	print("SCHICHTZIEL OK")
	quit()
