extends RefCounted
const FRUIT_FOR={2:0,10:0,12:1,16:1,5:2,11:2}
const SIDE_NAMES=["Apfel","Orange","Birne"]


static func fruit_for(s,item):
	var choices=s.get("fruit_menu",{})
	if choices is Dictionary:
		var choice=choices.get(item,null)
		if choice is int and choice>=-1 and choice<3: return choice
	return FRUIT_FOR.get(item,-1)

static func fresh_side(s,item):
	var fruit=fruit_for(s,item)
	if fruit<0 or s.get("fruit",[0,0,0])[fruit]<=0: return -1
	s.fruit[fruit]-=1
	return fruit
