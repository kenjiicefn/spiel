extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Form=preload("res://produkte/barista.gd")
const Progress=preload("res://ausbau/progress.gd")
var crates=[[],[],[],[]]
var pastries={}
var heat=[]
var panel
var readout
var empty
var trash
var stock

func carton(c,p,row):
	var node=Node3D.new()
	c.add_child(node)
	node.position=p
	var batch=Craft.new(node,true)
	if row==0: preload("res://laden/interior.gd").carton(batch,Vector3.ZERO)
	else: preload("res://laden/lager.gd").crate(batch,Vector3.ZERO,row)
	batch.finish()
	crates[row].append(node)

func oven(c,h,j):
	for i in 12:
		c.box(2.12+i*.09,h-.113,-3.86,.008,.012,.22,"b1ada1")
	for i in 6:
		c.box(3.43,h-.103+i*.04,-4.01,.07,.009,.045,"181e20")
	var light=OmniLight3D.new()
	light.position=Vector3(2.62,h+.05,-3.82)
	light.light_color=Color("ff993a")
	light.omni_range=.94
	c.add_child(light)
	heat.append(light)
	for id in ([2,4,5] if j==0 else [6,7]):
		var tray=Node3D.new()
		c.add_child(tray)
		tray.position=Vector3(2.62,h-.105,-3.875)
		pastries[id]=tray
		var m=Form.new(tray)
		var g=Craft.new(tray,true)
		for k in 3:
			var p=Vector3((k-1)*.317,0,0)
			match id:
				2: m.pastry(p,.16*k)
				4:
					for a in 20:
						var v=p+Vector3(cos(a*PI/10)*.066,.04,sin(a*PI/10)*.066)
						g.ball(v,Vector3(.07,.061,.07),"bd6a2c")
						g.ball(v+Vector3.UP*.021,Vector3(.071,.037,.071),"db8595")
				5:
					g.shape("pot",p+Vector3.UP*.045,Vector3(.14,.09,.14),"975634",Vector3(PI,0,0))
					g.ball(p+Vector3.UP*.093,Vector3(.168,.093,.168),"683d23")
				_: m.cake(p,g,id)
		g.finish()

func oven_panel(c):
	readout=c.signpost("",2.62,1.914,-3.78,.061,0,"ffdb99")
	c.box(2.62,1.912,-3.82,1.26,.137,.063,"142022")

func build(c):
	Form.new(c).casing(Vector3(5.845,1.85,-8.51),Vector3(.104,1.79,2.46),.05,"172a2c",.3)
	for y in [1.054,2.647]: c.box(5.77,y,-8.51,.025,.02,2.3,"e4ae66")
	for z in [-9.646,-7.374]: c.box(5.77,1.85,z,.025,1.6,.02,"e4ae66")
	c.box(5.79,1.85,-8.51,.05,1.55,2.28,"163e37")
	panel=c.signpost("",5.75,1.86,-8.51,.093,-PI/2)
	stock=c.signpost("",3.213,2.53,-7.55,.085,PI/2)
	c.box(3.186,2.53,-7.55,.042,.3,3.3,"213733")
	empty=Node3D.new()
	c.add_child(empty)
	empty.position=Vector3(3.32,.27,-6)
	preload("res://laden/interior.gd").carton(Craft.new(empty),Vector3.ZERO)
	trash=c.signpost("",3.32,.69,-6,.069,-PI/2)
	# Static container fittings share the street batch.
	var bin_model=Form.new(c)
	bin_model.casing(Vector3(-4.65,.586,6.85),Vector3(1.34,.86,.776),.055,"204b44",.12)
	bin_model.casing(Vector3(-4.65,1.034,6.85),Vector3(1.41,.091,.824),.033,"172d30",.25)
	for side in [-1,1]:
		var x=-4.65+side*.344
		bin_model.casing(Vector3(x,1.107,6.85),Vector3(.677,.068,.813),.024,"347f79",.13)
		c.box(x,1.144,6.96,.525,.009,.132,"142223")
		for off in [-.071,.071]: c.box(x,1.15,6.96+off,.546,.018,.018,"1e4344")
		c.g.rod(Vector3(x-.235,1.086,6.452),Vector3(x+.235,1.086,6.452),.051,"a2aead")
		for dz in [-.27,.27]:
			var hub=Vector3(-4.65+side*.521,.108,6.85+dz)
			c.g.rod(hub-Vector3.RIGHT*.051,hub+Vector3.RIGHT*.051,.213,"20272a")
			c.g.rod(hub-Vector3.RIGHT*.058,hub+Vector3.RIGHT*.058,.105,"97a2a7")
		for j in 4: c.box(x+(j-1.5)*.136,.473,7.248,.032,.458,.028,"30655c")
		var grip=Vector3(-4.65+side*.715,.88,6.85)
		c.g.rod(grip-Vector3.BACK*.21,grip+Vector3.BACK*.21,.034,"bec6be")
		for dz in [-.21,.21]: c.box(grip.x-side*.03,.88,6.85+dz,.088,.051,.041,"315d58")
	c.box(-4.65,.834,7.25,1.083,.185,.032,"143437")
	c.signpost("PAPIER  /  KARTON",-4.65,.834,7.27,.094)
	for j in 3:
		c.g.box(Vector3(-4.995+j*.021,1.225+j*.034,6.96),Vector3(.387-j*.044,.24+j*.052,.013),"c89563" if j!=1 else "ede4cf",Vector3(.11*j,0,0))
	c.block(-4.65,6.85,1.36,.79)
	for x in [20,24,28]:
		for z in [-22,-26,-29]:
			c.box(x,3.76,z,2.1,.09,.35,"444b4c")
			c.box(x,3.702,z,2.03,.026,.29,"fff6d8",true)

func update(s,food):
	for i in 4:
		for j in crates[i].size(): crates[i][j].visible=s.pantry[i]>j*4
	stock.text="BOHNEN %d    MILCH %d    TEIG %d    KÄSE %d"%s.pantry
	empty.visible=s.empties>0 and !s.trash_owner
	trash.text="Leerkartons × %d"%s.empties if empty.visible else ""
	panel.text="K I E Z    /    TAG %02d\n\n%s\n%d Punkte   ·   %d Gäste\n%d von 20 Produkten\n%d Lieferungen\n\nE   /   Talente"%[s.day,Progress.status(s),Progress.points(s),s.sold,preload("res://spielsystem/sortiment.gd").available(s).size(),s.delivery_count]
	for l in heat: l.light_energy=.0
	var text="BEREIT"
	for id in pastries:
		var tray=pastries[id]
		tray.visible=s.jobs[id]>0
		if tray.visible:
			var ratio=1.-s.jobs[id]/maxf(.01,s.lengths[id])
			tray.scale.y=.48+.52*ratio
			heat[int(id>=6)].light_energy=.85+.12*sin(s.time*9.)
			text="%s   ·   %d %%"%[food[id],int(100*ratio)]
	readout.text=text

var counter=[]
var selection=[]

func showcase(c):
	for i in 7:
		var x=-3.29+i*.298
		var p=Vector3(x,1.323,-1.)
		var frame=p+Vector3(0,-.038,.333)
		c.g.box(frame,Vector3(.279,.089,.018),"173934",Vector3(-.2,0,0))
		c.g.box(frame+Vector3(0,-.045,.014),Vector3(.288,.007,.055),"d9b685")
		var tag=c.signpost("",x,1.289,-.65,.028)
		tag.rotation.x=-.19
		counter.append([p,tag,null])

func update_case(c,s,b,food):
	var menu=[2]
	for id in [9,15,8,14,10,11,18,19]:
		if s.machines[int((id-8)/2)]: menu.append(id)
	for i in 4:
		if s.licences[i]: menu.append(4+i)
	# Keep the three signature pastries in place as the other trays rotate.
	var offset=0
	if menu.size()>counter.size(): offset=(floori(s.time/12.)*4)%(menu.size()-3)
	var key=[menu,offset,s.stock.duplicate(),s.get("hands",{}).duplicate(),s.get("counter_goods",[]).duplicate(),s.get("outbox",[]).duplicate(true),s.pricing,s.mastery,s.projects[4],s.level,s.terrace,s.tips,s.special_sales.duplicate()]
	if selection==key: return
	selection=key
	for i in counter.size():
		var id=menu[3+(i-3+offset)%(menu.size()-3)] if offset and i>=3 else menu[i%menu.size()]
		var cell=counter[i]
		var line=food[id]+"   %d €"%b.income(s,id)
		preload("res://laden/speisekarte.gd").fit(cell[1],line,.25,.032)
		var available=preload("res://kern/ausgabe.gd").available(s,id) if s.has("hands") and s.has("counter_goods") else 0
		if available<=int(i/menu.size()):
			if cell[2]: cell[2].hide()
			continue
		if cell[2] and cell[2].get_meta("food")==id:
			cell[2].show()
			continue
		if cell[2]: cell[2].queue_free()
		cell[2]=preload("res://produkte/teller.gd").make(id)
		cell[2].set_meta("food",id)
		c.service_bar.add_child(cell[2])
		cell[2].position=cell[0]
		cell[2].rotation.y=.14*(i%3-1)
