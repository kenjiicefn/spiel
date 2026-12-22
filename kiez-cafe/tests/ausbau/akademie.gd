extends SceneTree
const P=preload("res://ausbau/progress.gd")
func _initialize():
	var s={"sold":0,"shift":1,"cleared":0,"runs":0,"xp_credit":P.threshold(75),"skills":[43],"permits":[true,true,true,true,true,true],"mastery":25}
	assert(P.points(s)==0 and !P.train(s,0))
	s.xp_credit=P.threshold(100)
	assert(P.points(s)==25 and !s.has("academy"))
	assert(!P.train(s,-1) and !P.train(s,5))
	for level in range(76,101):
		s.xp_credit=P.threshold(level)
		var track=(level-76)%5
		assert(P.points(s)==1 and P.train(s,track))
		assert(P.points(s)==0 and !P.train(s,track))
		s=bytes_to_var(var_to_bytes(s))
	assert(P.training_total(s)==25 and P.points(s)==0)
	print("PASS Akademie")
	quit()
