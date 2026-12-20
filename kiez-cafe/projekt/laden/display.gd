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
	c.box(-4.65,.55,6.85,1.36,.98,.79,"204b44")
	c.box(-4.65,1.07,6.85,1.44,.095,.85,"246e66")
	for i in 9: c.box(-5.23+i*.145,.57,7.26,.022,.78,.026,"35625b")
	for x in [-5.16,-4.14]: c.g.ball(Vector3(x,.107,7.08),Vector3(.19,.21,.12),"212423")
	c.signpost("PAPIER  /  KARTON",-4.65,.83,7.3,.102)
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
