extends SceneTree
# Coop state: changes alone rebuild the same state as sending everything.
const Share=preload("res://kern/abgleich.gd")
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	var host=Share.new()
	var guest=Share.new()
	var late=Share.new()
	var bytes=[0,0]
	var changes=0
	for i in 200:
		for j in 4: g._process(1./60.)
		if i%23==5: g.state.probe=[i,{"a":Vector2(i,1)}]
		if i%23==11: g.state.erase("probe")
		var members=[1,7] if i<100 else [1,7,9]
		var parcel=host.pack(g.state,members)
		var got=guest.unpack(parcel[0],parcel[1])
		assert(got!=null and same(got,g.state),str(i))
		# Whatever the guest changes locally is gone with the next packet.
		got.money=-5
		got.erase("time")
		if parcel[1]<0:
			changes+=1
			bytes[1]+=parcel[0].size()
		else: bytes[0]=parcel[0].size()
		if i==99: assert(late.unpack(parcel[0],parcel[1])==null or parcel[1]>0)
		if i==100: assert(parcel[1]>0,"Beitritt braucht alles")
		if i>=100: assert(same(late.unpack(parcel[0],parcel[1]),g.state))
	assert(changes>180 and bytes[1]/changes*4<bytes[0],str(bytes," ",changes))
	# Broken or foreign packets are refused.
	var junk=var_to_bytes([1,2]).compress(FileAccess.COMPRESSION_ZSTD)
	assert(guest.unpack(junk,var_to_bytes([1,2]).size())==null)
	assert(guest.unpack(junk,-var_to_bytes([1,2]).size())==null)
	assert(guest.unpack(junk,0)==null)
	guest.reset()
	assert(guest.received.is_empty())
	print("ABGLEICH OK voll ",bytes[0]," Byte, Änderungen im Schnitt ",bytes[1]/changes," Byte")
	quit()

func same(a,b):
	if a.size()!=b.size(): return false
	for key in b:
		if !a.has(key) or var_to_bytes(a[key])!=var_to_bytes(b[key]): return false
	return true
