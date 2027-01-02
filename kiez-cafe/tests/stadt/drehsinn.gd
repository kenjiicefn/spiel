extends SceneTree
# Every face of the imported models must look outwards. Neighbouring faces then
# run along their shared edge in opposite directions. Inverted chamfers are lit
# from the wrong side, and comparing winding with normals does not reveal them.
func _initialize():
	var count=0
	var files=[]
	for folder in ["res://stadt/modelle/","res://stadt/ereignisse/","res://stadt/filialen/","res://stadt/wohnungen/"]:
		for file in DirAccess.get_files_at(folder): files.append(folder+file)
	for file in files:
		var name=file.trim_suffix(".remap")
		if !name.ends_with(".res"): continue
		var data=load(name).surface_get_arrays(0)
		var order=data[Mesh.ARRAY_INDEX]
		if order==null: order=PackedInt32Array(range(data[0].size()))
		var known={}
		var spot=PackedInt32Array()
		for p in data[0]:
			var key=Vector3i((p*2e4).round())
			if !known.has(key): known[key]=known.size()
			spot.append(known[key])
		var edges={}
		for t in range(0,order.size()-2,3):
			for e in 3:
				var a=spot[order[t+e]]
				var b=spot[order[t+(e+1)%3]]
				if a==b: continue
				var key=Vector2i(mini(a,b),maxi(a,b))
				if !edges.has(key): edges[key]=[0,0]
				edges[key][int(a<b)]+=1
		for pair in edges.values(): assert(pair[0]+pair[1]!=2 or pair[0]==1,str(name))
		count+=1
	assert(count>0)
	print("DREHSINN stadt OK %d Modelle"%count)
	quit()
