extends SceneTree
# Shops in other cities: who may open them, what they pay, how speed and care change them.
const C=preload("res://spielsystem/staedte.gd")
const N=preload("res://spielsystem/netz.gd")
func _initialize(): run.call_deferred()
func year(s,c,pace,care,brand,days=120):
	s.net.cities[c]=C.empty()
	s.net.cities[c].merge({"shops":1,"pace":pace,"care":care},true)
	var sum=0
	for d in days:
		s.day+=1
		s.net.brand=brand
		sum+=C.close(s)
	return sum
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	N.init(s)
	# Old saves do not know other cities.
	s.net.erase("cities")
	assert(C.shops(s)==0 and C.total(s)==0)
	assert(C.close(s)==0 and s.net.cities.size()==6)
	assert("Ab Stufe" in g.order(C.ORDER,1))
	g.Service.admin(g)
	s=g.state
	N.init(s)
	s.minute=600.
	s.net.brand=70
	s.network|=128
	s.xp_credit=10000000
	s.money=C.LIST[0][2]-1
	assert(C.refusal(s,0)=="1 € fehlen")
	s.money=2000000
	s.net.brand=40
	assert("Markenwert" in g.order(C.ORDER,1))
	s.net.brand=70
	g.order(C.ORDER,1)
	assert(C.shops(s)==1 and s.money==2000000-C.LIST[0][2] and C.refusal(s,0)=="Schon dabei")
	g.order(C.ORDER+3,1)
	g.order(C.ORDER+6,1)
	assert(C.data(s,0).pace==2 and C.data(s,0).care==2)
	assert("noch keinen" in g.order(C.ORDER+13,1))
	# It pays for itself, but not at once.
	for c in 6:
		var day=year(s,c,1,1,75)/120.
		print("%-10s %6d € am Tag, zurück nach %d Tagen, %d Läden, Qualität %d"%[C.LIST[c][0],day,C.LIST[c][2]/day,s.net.cities[c].shops,s.net.cities[c].q])
		assert(C.LIST[c][2]/day>50. and C.LIST[c][2]/day<330.)
		assert(s.net.cities[c].shops<=C.LIST[c][3] and s.net.cities[c].shops>3)
	# Rushing without care ruins a city where people expect much, patience does not.
	var fast=year(s,5,2,0,55)
	assert(s.net.cities[5].q<C.POOR and s.net.cities[5].shops<C.LIST[5][3])
	assert(year(s,5,0,2,75)>fast)
	# With the daily statement the licence reaches the till.
	for c in 6: s.net.cities[c]=C.empty()
	s.net.cities[1].shops=4
	var due=C.total(s)
	var before=s.money
	var shops=N.close(s)
	assert(due>0 and s.money==before+shops[2] and shops[2]>=due)
	assert(N.league(s)[0][0]!="" and g.role_for_order(C.ORDER+3)==4 and g.role_for_order(C.LAST-1)==4)
	print("STAEDTE OK")
	quit()
