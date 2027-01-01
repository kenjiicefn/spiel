extends RefCounted

const Kit=preload("res://stadt/bausatz.gd")
const LEVEL=4.12
const TILL=Vector2(325.2,-28.15)
const ISLAND=Vector2(323.4,-24.8)
const SHELVES=[20.2,22.72,25.24,27.76]

static func build(shop):
	var kit=Kit.new()
	shop.add_child(kit)
	# Separate entrance beside the market. The upper landing joins the rear aisle.
	kit.put("Feinkost",Vector3.ZERO)
	# Beams, hanging goods, tiles and the barrel table of the market hall.
	kit.put("Markthalle",Vector3.ZERO)
	shop.obstacles.append(Rect2(326.25,-25.85,1.05,1.6))
	# Tasting island between the shelves and the till, clear on every side.
	kit.put("Probierinsel",Vector3(ISLAND.x-300,LEVEL,ISLAND.y))
	shop.obstacles.append(Rect2(ISLAND-Vector2(1.54,.79),Vector2(3.08,1.58)))
	for k in 6: shop.city.window(19.+k*2,5.92,-20.,2.,3.72,.02)
	for k in 4:
		var x=SHELVES[k]
		var p=Vector3(x,LEVEL,-21.22)
		var tone=["aa5d30","235465","245446","983c49"][k]
		kit.put("Feinkostregal",p,0.,tone)
		var scene=load("res://stadt/markt/ware%d.scn"%(4+k)).instantiate()
		var display=MultiMeshInstance3D.new()
		display.multimesh=MultiMesh.new()
		display.multimesh.transform_format=MultiMesh.TRANSFORM_3D
		var model=scene.find_children("*","MeshInstance3D",true,false)[0]
		display.multimesh.mesh=model.mesh
		var pivot=scene.transform*model.transform
		scene.free()
		display.multimesh.instance_count=32
		var alternate
		if k==3:
			var fruit=preload("res://stadt/markt/ware7b.scn").instantiate()
			var tray=fruit.find_children("*","MeshInstance3D",true,false)[0]
			alternate=MultiMeshInstance3D.new()
			alternate.multimesh=MultiMesh.new()
			alternate.multimesh.transform_format=MultiMesh.TRANSFORM_3D
			alternate.multimesh.mesh=tray.mesh
			alternate.multimesh.instance_count=16
			display.multimesh.instance_count=16
			alternate.visibility_range_end=23.
			alternate.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			shop.add_child(alternate)
			fruit.free()
		for j in 4:
			var y=.179+j*.469
			for i in 8:
				var pos=p+Vector3((i-3.5)*.258,y+.035,-.146+.027*sin(j+i))
				var group=alternate if k==3 and (i+j)%2 else display
				var index=j*4+(i>>1) if k==3 else j*8+i
				group.multimesh.set_instance_transform(index,Transform3D(Basis(Vector3.UP,PI+.05*sin(i+j)),pos)*pivot)
		display.visibility_range_end=23.
		display.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		shop.add_child(display)
		shop.label(shop.title(104+k)+"\n%d €"%shop.cost(104+k),p+Vector3(0,2.193,-.408),.119)
		shop.obstacles.append(Rect2(x+300-1.355,-21.84,2.71,1.78))
		shop.displays.append([Vector2(x+300,-21.22),104+k,2])
	for x in [20.,27.]:
		var lamp=OmniLight3D.new()
		lamp.position=Vector3(x,7.15,-24.55)
		lamp.omni_range=7.
		lamp.light_energy=.94
		lamp.light_color=Color("ffefdb")
		shop.add_child(lamp)
	var desk=Vector3(TILL.x-300,LEVEL,TILL.y)
	if shop.Studio.ITEMS.size()>=24:
		var till=shop.Studio.make(30)
		shop.add_child(till)
		till.position=desk
	shop.obstacles.append(Rect2(TILL-Vector2(1.09,1.29),Vector2(2.18,2.01)))
	var clerk=preload("res://npc/person.gd").new()
	shop.add_child(clerk)
	clerk.build(5)
	preload("res://npc/schuerze.gd").fit(clerk,false,"8a3a2a")
	clerk.position=desk+Vector3(0,0,-.846)
	shop.cashiers.append(clerk)
	kit.finish()
