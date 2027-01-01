extends RefCounted
const Fit=preload("res://laden/einbau.gd")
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
	const Storage=preload("res://laden/lager.gd")
	crates[row].append(Storage.mount(c,Storage.TYPES[row],p))

func oven(c,h,j):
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
		for k in 3:
			m.bake(id,Vector3((k-1)*.317,0,0),.09*(k-1))

func oven_panel(c):
	readout=c.signpost("",2.62,1.914,-3.711,.048,0,"ffdb99")

func build(c):
	Fit.put(c,"Lagertafel")
	# In front of the pillar between the houses, the shop window stays free.
	Fit.put(c,"Papiertonne",Vector3(-1.5,0,0))
	panel=c.signpost("",5.75,1.85,-8.51,.135,-PI/2)
	stock=c.signpost("",3.213,2.53,-7.55,.085,PI/2)
	empty=Node3D.new()
	c.add_child(empty)
	empty.position=Vector3(3.32,.27,-6)
	preload("res://laden/lager.gd").mount(empty,"Karton",Vector3.ZERO)
	trash=c.signpost("",3.32,.69,-6,.069,-PI/2)
	c.block(-6.15,6.85,1.36,.79)
	var ceiling=[]
	for x in [20,24,28]:
		for z in [-22,-26,-29]: ceiling.append(Vector3(x,3.71,z))
	Fit.rows(c,"Depotleuchte",ceiling)

func update(s,food):
	for i in 4:
		for j in crates[i].size(): crates[i][j].visible=s.pantry[i]>j*4
	stock.text="BOHNEN %d    MILCH %d    TEIG %d    KÄSE %d"%s.pantry
	empty.visible=s.empties>0 and !s.trash_owner
	trash.text="Leerkartons × %d"%s.empties if empty.visible else ""
	panel.text="K I E Z    /    TAG %02d\n\n%s\nTalentpunkte: %d   ·   Gäste: %d\n%d von 20 Produkten\nLieferungen: %d\n\nE   /   Talente"%[s.day,Progress.status(s),Progress.points(s),s.sold,preload("res://spielsystem/sortiment.gd").available(s).size(),s.delivery_count]
	for l in heat: l.light_energy=.0
	var rows=PackedStringArray()
	for id in pastries:
		var tray=pastries[id]
		tray.visible=s.jobs[id]>0
		if tray.visible:
			var ratio=1.-s.jobs[id]/maxf(.01,s.lengths[id])
			tray.scale.y=.48+.52*ratio
			heat[int(id>=6)].light_energy=.85+.12*sin(s.time*9.)
			rows.insert(0,"%s   %s   %d %%"%["OBEN" if id>=6 else "UNTEN",food[id],int(100*ratio)])
	readout.pixel_size=(.039 if rows.size()>1 else .048)/84.
	readout.text="BEREIT" if rows.is_empty() else "     |     ".join(rows)

var counter=[]
var selection=[]

func showcase(c):
	for i in 7:
		var x=-3.29+i*.298
		var p=Vector3(x,1.323,-1.)
		var tag=c.signpost("",x,1.242,-.65,.028)
		tag.rotation.x=-.19
		counter.append([p,tag,null,null])

func update_case(c,s,b,food):
	var menu=[2]
	for id in [9,15,8,14,10,11,18,19]:
		if s.machines[int((id-8)/2)]: menu.append(id)
	for i in 4:
		if s.licences[i]: menu.append(4+i)
	# Keep the three signature pastries in place as the other trays rotate.
	var offset=0
	if menu.size()>counter.size(): offset=(floori(s.time/12.)*4)%(menu.size()-3)
	var key=[menu,offset,s.stock.duplicate(),s.get("hands",{}).duplicate(),s.get("counter_goods",[]).duplicate(),s.get("outbox",[]).duplicate(true),s.pricing,s.mastery,s.projects[4],s.level,s.terrace,s.tips,s.special_sales.duplicate(),s.get("blend",[]).duplicate(true),s.get("blend_name",[]).duplicate()]
	if selection==key: return
	selection=key
	for i in counter.size():
		var id=menu[3+(i-3+offset)%(menu.size()-3)] if offset and i>=3 else menu[i%menu.size()]
		var cell=counter[i]
		var line=(b.title(s,id) if b.has_method("title") else food[id])+"   %d €"%b.income(s,id)
		preload("res://laden/speisekarte.gd").fit(cell[1],line,.25,.032)
		var available=preload("res://kern/ausgabe.gd").available(s,id) if s.has("hands") and s.has("counter_goods") else 0
		# Repeated tags share one stock, the lower shelf holds the second portion.
		var repeats=ceili(float(counter.size()-i%menu.size())/menu.size()) if !offset else 1
		var turn=int(i/menu.size()) if !offset else 0
		present(c,cell,2,id,available>turn,cell[0],i)
		present(c,cell,3,id,available>repeats+turn,cell[0]-Vector3(0,.24,0),i+1)

# Swaps the dish in one place of the case only when it really changes.
func present(c,cell,slot,id,shown,point,i):
	var dish=cell[slot]
	if !shown:
		if dish: dish.hide()
		return
	if dish and dish.get_meta("food")==id:
		dish.show()
		return
	if dish: dish.queue_free()
	dish=preload("res://produkte/teller.gd").make(id)
	dish.set_meta("food",id)
	c.service_bar.add_child(dish)
	dish.position=point
	dish.rotation.y=.14*(i%3-1)
	cell[slot]=dish
