extends SceneTree
func _initialize():
	var b=preload("res://spielsystem/betrieb.gd").new(self)
	for stars in range(1,6):
		var s={"stars":[stars],"time":100.,"pickup":0.,"parcel_loaded":false}
		var duration=b.TRIP-.4*(stars-1)
		assert(!b.delivery_arrived(s,b.ROUTE.front()) and !s.parcel_loaded)
		assert(!b.delivery_arrived(s,b.ROUTE.back()) and s.parcel_loaded)
		assert(!b.delivery_arrived(s,b.ROUTE.front()))
		s.time+=duration+.01
		assert(!b.delivery_arrived(s,b.ROUTE.back()))
		assert(b.delivery_arrived(s,b.ROUTE.front()))
		s.erase("parcel_loaded")
		assert(b.delivery_arrived(s,b.ROUTE.front()))
	print("LIEFERSTOPP OK")
	quit()
