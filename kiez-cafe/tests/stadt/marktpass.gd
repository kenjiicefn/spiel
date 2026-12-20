extends SceneTree

func _initialize():
	var shop=preload("res://stadt/kaufhaus.gd").new()
	var s={"day":1,"xp_credit":0}
	shop.stamp(s,[100,100],2)
	assert(s.xp_credit==0)
	shop.stamp(s,[104],2)
	shop.stamp(s,[100,104],2)
	assert(s.xp_credit==3)
	shop.stamp(s,[7],0)
	shop.stamp(s,[19],1)
	assert(s.xp_credit==9)
	s.day+=1
	shop.stamp(s,[100,104],2)
	assert(s.xp_credit==9)
	shop.stamp(s,[101],2)
	shop.stamp(s,[20],1)
	assert(s.xp_credit==24 and s.marktpass.count==5)
	shop.free()
	print("MARKTPASS OK")
	quit()
