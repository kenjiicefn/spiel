extends RefCounted

# A shared bevel cage. UV2 identifies its vertices to the instancing shader.
static var shared: ArrayMesh
static func mesh():
	if shared: return shared
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for axis in 3:
		for side in [-1,1]:
			var base=(axis*2+int(side>0))*16
			for y in 4:
				for x in 4:
					var v=Vector3.ZERO
					v[axis]=side*.5
					v[(axis+1)%3]=[-.5,-.445,.445,.5][x]
					v[(axis+2)%3]=[-.5,-.445,.445,.5][y]
					var core=v.clamp(-Vector3.ONE*.445,Vector3.ONE*.445)
					var normal=(v-core).normalized()
					st.set_uv2(Vector2(2,0))
					st.set_normal(normal)
					st.add_vertex(core+normal*.055)
					if x and y:
						var end=base+y*4+x
						for offset in ([-5,-1,0,-5,0,-4] if side>0 else [-5,-4,0,-5,0,-1]):
							st.add_index(end+offset)
	shared=st.commit()
	return shared
