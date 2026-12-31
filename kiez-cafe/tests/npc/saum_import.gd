extends SceneTree
# Wool bridges a hollow instead of following it: the back of the pullover spans
# straight across the seat and the spine. The cuffs of the small figures end in
# one line, before they ran around the wrist in steps of three centimetres.
# From projekt, after halsrand_import: godot --headless -s ../tests/npc/saum_import.gd
# then normalen_import.gd
const Sleeves=preload("res://../tests/npc/aermel_import.gd")
const SLICE=.012
const SPREAD=.02
const CUFF_TOP=.9
const CUFF_END=.836

# Rearmost outline of a slice, from left to right, without any hollow.
static func outline(points):
	points.sort_custom(func(a,b): return a.x<b.x)
	var hull=[]
	for p in points:
		while hull.size()>1 and (hull[-1]-hull[-2]).cross(p-hull[-2])<=0.: hull.pop_back()
		hull.append(p)
	return hull

static func reach(hull,x):
	for i in range(1,hull.size()):
		if x<=hull[i].x: return remap(x,hull[i-1].x,hull[i].x,hull[i-1].y,hull[i].y) if hull[i].x>hull[i-1].x else hull[i].y
	return hull[-1].y

# Empties every triangle of the back that faces against its light.
static func unfold(bytes,v,uv,light):
	var gone=0
	for t in range(0,bytes.size(),6):
		var i=[bytes.decode_u16(t),bytes.decode_u16(t+2),bytes.decode_u16(t+4)]
		if !i.all(func(k): return light.has(k) and uv[k].y>.99 and absf(v[k].x)<.07): continue
		var face=(v[i[2]]-v[i[0]]).cross(v[i[1]]-v[i[0]])
		if face.dot(light[i[0]]+light[i[1]]+light[i[2]])>=0.: continue
		bytes.encode_u16(t+2,i[0])
		bytes.encode_u16(t+4,i[0])
		gone+=1
	return [bytes,gone]

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var body=scene.get_node("Body")
		var a=body.mesh.surface_get_arrays(0)
		var v=a[Mesh.ARRAY_VERTEX]
		var uv=a[Mesh.ARRAY_TEX_UV]
		var idx=a[Mesh.ARRAY_INDEX]
		var small=id%2==1
		var hem=.815 if small else .885
		var top=1.24 if small else 1.38
		var goal={}
		var torso=range(v.size()).filter(func(i): return uv[i].y>.99 and roundi(uv[i].x*12.)==1 and v[i].z<.01 and v[i].y>hem-.02 and v[i].y<top+.03)
		var rings={}
		for i in torso:
			var y=v[i].y
			var shelf=roundi(y/.004)
			if !rings.has(shelf):
				rings[shelf]=outline(torso.filter(func(j): return absf(v[j].y-shelf*.004)<SLICE).map(func(j): return Vector2(v[j].x,v[j].z)))
			var z=reach(rings[shelf],v[i].x)
			var f=(1.-smoothstep(top-.12,top,y))*smoothstep(.0,-.03,v[i].z)
			# The folds under the arm stay as they were modelled.
			f*=1.-smoothstep(.08,.11 if small else .13,absf(v[i].x))*smoothstep(hem+.07,hem+.13,y)
			if v[i].z-z>.0004 and f>0.: goal[i]=Vector3(v[i].x,y,lerpf(v[i].z,z,f))
		var backs=goal.size()
		if small: cuffs(v,uv,idx,body.mesh,goal)
		var surfaces=body.mesh.get("_surfaces")
		var bytes=surfaces[0].vertex_data
		var count=surfaces[0].vertex_count
		assert(!(surfaces[0].format&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
		var stride=(bytes.size()-count*12)/count
		for i in goal:
			v[i]=goal[i]
			for axis in 3: bytes.encode_float(i*12+axis*4,goal[i][axis])
		# Fresh light for everything that moved.
		var sum={}
		for t in range(0,idx.size(),3):
			var p=v[idx[t]]
			var face=(v[idx[t+2]]-p).cross(v[idx[t+1]]-p)
			for e in 3:
				var k=Vector3i((v[idx[t+e]]*20000.).round())
				sum[k]=sum.get(k,Vector3.ZERO)+face
		# Folded cloth lies in layers where it was pulled flat, so the light of the
		# back comes from two centimetres around each point.
		var light={}
		var grid={}
		for k in sum:
			var p=Vector3(k)/20000.
			if p.z>.03 or p.y<hem-.03 or p.y>top+.05: continue
			var cell=Vector2i((Vector2(p.x,p.y)/SPREAD).floor())
			if !grid.has(cell): grid[cell]=[]
			grid[cell].append([p,sum[k]])
		for i in goal:
			var n=sum.get(Vector3i((v[i]*20000.).round()),Vector3.ZERO)
			var own=n.normalized()
			var soft=1.-smoothstep(.07,.1,absf(v[i].x))
			if uv[i].y>.99 and soft>0.:
				n=Vector3.ZERO
				var cell=Vector2i((Vector2(v[i].x,v[i].y)/SPREAD).floor())
				for dx in [-1,0,1]:
					for dy in [-1,0,1]:
						for other in grid.get(cell+Vector2i(dx,dy),[]): n+=other[1]*maxf(0.,1.-other[0].distance_to(v[i])/SPREAD)
				n=own.lerp(n.normalized(),soft)
			if n==Vector3.ZERO: continue
			light[i]=n.normalized()
			var o=n.normalized().octahedron_encode()
			bytes.encode_u16(count*12+i*stride,roundi(o.x*65535.))
			bytes.encode_u16(count*12+i*stride+2,roundi(o.y*65535.))
		surfaces[0].vertex_data=bytes
		# The middle layer of a fold faces inwards and is covered by the other two.
		var gone=unfold(surfaces[0].index_data,v,uv,light)
		surfaces[0].index_data=gone[0]
		for lod in surfaces[0].get("lods",[]).size():
			if surfaces[0].lods[lod] is PackedByteArray: surfaces[0].lods[lod]=unfold(surfaces[0].lods[lod],v,uv,light)[0]
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		mesh.set_meta("kleidung",1)
		body.mesh=mesh
		print(id," Rücken ",backs," Bündchen ",goal.size()-backs," Lagen ",gone[1])
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	quit()

# Open end of one sleeve, as pairs of angle around the wrist and height.
static func ending(v,idx,sleeve,middle):
	var count={}
	var key=func(i): return Vector3i((v[i]*20000.).round())
	for t in range(0,idx.size(),3):
		if !sleeve.has(idx[t]) or !sleeve.has(idx[t+1]) or !sleeve.has(idx[t+2]): continue
		for e in 3:
			var p=key.call(idx[t+e])
			var q=key.call(idx[t+(e+1)%3])
			if p==q: continue
			var k=[p,q] if p<q else [q,p]
			count[k]=count.get(k,0)+1
	var rim={}
	for k in count:
		if count[k]>1: continue
		for p in k:
			var w=Vector3(p)/20000.
			if w.y<.87: rim[p]=[atan2(w.z-middle.z,w.x-middle.x),w.y]
	var out=rim.values()
	out.sort_custom(func(a,b): return a[0]<b[0])
	return out

static func cuffs(v,uv,idx,mesh,goal):
	for piece in Sleeves.pieces(mesh):
		if piece.all(func(i): return uv[i].y<.5): continue
		for side in [-1.,1.]:
			var arm=piece.filter(func(i): return uv[i].y<.5 and v[i].x*side>0. and v[i].y<CUFF_TOP)
			if arm.is_empty(): continue
			var sleeve={}
			for i in arm: sleeve[i]=true
			var low=arm.filter(func(i): return v[i].y<.87)
			var middle=low.reduce(func(s,i): return s+v[i],Vector3.ZERO)/low.size()
			var high=arm.filter(func(i): return v[i].y>.87)
			var slant=high.reduce(func(s,i): return s+v[i],Vector3.ZERO)/high.size()-middle
			slant/=slant.y
			var rim=ending(v,idx,sleeve,middle)
			for i in arm:
				var turn=atan2(v[i].z-middle.z,v[i].x-middle.x)
				var at=0
				while at<rim.size() and rim[at][0]<turn: at+=1
				var one=rim[at-1]
				var two=rim[at%rim.size()]
				var way=fposmod(two[0]-one[0],TAU)
				var end=lerpf(one[1],two[1],fposmod(turn-one[0],TAU)/way) if way>.0001 else one[1]
				var y=CUFF_TOP-(CUFF_TOP-v[i].y)*(CUFF_TOP-CUFF_END)/(CUFF_TOP-end)
				goal[i]=v[i]+slant*(y-v[i].y)
