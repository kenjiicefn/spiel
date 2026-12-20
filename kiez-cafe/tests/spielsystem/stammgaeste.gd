extends SceneTree
const M=preload("res://spielsystem/management.gd")
func _initialize():
	var s={"sold":0,"lost":0,"ratings":0,"stars_total":0,"regulars":{},"xp_credit":0,"day":1,"training":0,"waiting":1.,"time":0.,"complaints":0,"refund":0}
	for i in 12:
		M.sale(s,i,15)
		assert(M.Regulars.card(s,i)==[1,0] and M.Regulars.favourite_today(s,i))
		s.sold+=1
	M.sale(s,1,6)
	s.waiting=50.
	M.sale(s,0,6)
	assert(M.Regulars.card(s,0)==[3,0])
	s.waiting=1.
	for stamp in 15:
		M.sale(s,0,6)
		s=bytes_to_var(var_to_bytes(s))
	assert(s.xp_credit==175 and M.Regulars.card(s,0)==[18,12])
	assert(M.Regulars.card(s,1)==[1,0])
	M.Regulars.showcase(s)
	assert(M.Regulars.card(s,11)[1]==12)
	print("STAMMGÄSTE OK")
	quit()
