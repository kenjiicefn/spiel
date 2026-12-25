extends SceneTree
# House recipes: stock, price, taste, names and daily bill.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var b=g.biz
	var R=b.M.Recipe
	assert(b.title(s,1)==g.FOOD[1] and R.fit(s,0)==0 and R.demand(s)==1. and R.cents(s,1)==0)
	var price=b.income(s,1)
	# Strong latte with oat drink and vanilla: two portions of beans, three euros more.
	for code in [2+5,1+10,1+15]: b.action(s,R.ORDER+20+code,1)
	assert(s.blend==[[1,1,0,0],[1,2,1,1]] and b.income(s,1)==price+3)
	assert(b.title(s,1)=="Vanille-Hafer-"+g.FOOD[1] and R.cents(s,1)==55)
	s.pantry=[1,5,0,0]
	b.M.balance_stock(s)
	assert(b.missing(s,1)==0 and b.missing(s,0)==-1)
	s.pantry=[7,5,0,0]
	b.M.balance_stock(s)
	b.brew(s,1)
	assert(s.jobs[1]>0 and s.pantry==[5,4,0,0])
	s.jobs[1]=0.
	g.Service.batch(b,s,1,3)
	assert(s.jobs[1]<=0. and s.pantry==[5,4,0,0])
	g.Service.batch(b,s,1,2)
	assert(s.pantry==[1,2,0,0])
	for bad in [3,4,8,9,10,11,12,13,14,23,24,28,29,33,34,-1,40]: assert(R.action(s,R.ORDER+bad)=="Ungültige Auswahl")
	# Perfect and poor recipes for every week.
	for week in 8:
		s.day=1+week*7
		for kind in 2:
			var ideal=R.taste(s,kind)
			s.blend[kind]=ideal.duplicate()
			if kind==0: s.blend[0][2]=0
			assert(R.fit(s,kind)>=1)
			s.blend[kind]=[2 if ideal[0]!=2 else 0,2 if ideal[1]!=2 else 0,0,0]
			assert(R.fit(s,kind)==-2)
	assert(R.demand(s)>1. and R.demand(s)<=1.12)
	s.blend=[[1,1,0,0],[1,1,2,3]]
	s.blend_stats=[[0,0],[0,0]]
	for i in 5: R.sold(s,1)
	assert(s.blend_stats[1][0]==5 and s.blend_cents==300 and R.feedback(s,1).size()==2)
	var cash=s.money
	assert(R.close(s)==3 and s.money==cash-3 and s.blend_cents==0)
	g.rename_recipe(1,"  Kiezliebe mit viel zu langem Namen")
	assert(b.title(s,1)=="Kiezliebe mit viel zu la" and g.dish_name(1)==b.title(s,1))
	g.rename_recipe(1,"")
	assert(b.title(s,1)=="Karamell-Mandel-"+g.FOOD[1])
	for key in ["blend","blend_name","blend_stats","blend_cents"]: s.erase(key)
	assert(b.title(s,1)==g.FOOD[1] and b.income(s,1)==price)
	b.M.init(s)
	assert(s.blend==[[1,1,0,0],[1,1,0,0]])
	print("HAUSREZEPT OK")
	quit()
