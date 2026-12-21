extends SceneTree
const Basket=preload("res://interface/marktkorb.gd")
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var shop=g.shops
	shop.cart=[100]
	shop.active_store=2
	assert(Basket.pass_info(shop)[1].contains("Bohnen"))
	g.menu("marktkorb")
	g.resume()
	shop.stamp(g.state,[100,104],2)
	shop.update(.01)
	assert(Basket.pass_info(shop)[1]=="Heute erledigt")
	g.state.day+=1
	shop.update(.01)
	assert(Basket.pass_info(shop)[1].contains("Milch"))
	assert(shop.saving(1,[100,104])==2)
	if shop.has_method("at_limit"):
		g.state.money=100
		shop.cart=[-207]
		shop.active_store=0
		g.menu("marktkorb")
		Basket.adjust(g.screens,-207,1)
		assert(shop.cart==[-207])
		assert(shop.checkout(1,shop.tills[0],shop.cart)=="")
		shop.cart.clear()
		g.menu("moebel")
		assert(g.state.finishes["0"]==2)
		g.resume()
	print("KORB OK")
	quit()
