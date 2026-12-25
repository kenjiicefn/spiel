extends RefCounted
# Recipe workshop for the two house coffees.
static func pick(u,kind):
	u.set_meta("blend",kind)
	u.refresh()

static func page(u):
	var g=u.g
	var s=g.state
	var R=g.biz.M.Recipe
	var kind=u.get_meta("blend",0)
	var allowed=g.can_manage(4)
	u.header("Eigene Rezepte","Stimme Espresso und Latte ab. Der Geschmack im Kiez ändert sich jede Woche, das Team brüht genau dein Rezept.")
	for i in 2: u.btn(g.FOOD[i],1010+i*168,147,160,46,pick.bind(u,i),u.INK if i==kind else "e2ebe3",18)
	u.box(94,247,400,455,u.INK,14)
	u.Preview.dish(u,kind,194,254,200)
	var entry=LineEdit.new()
	entry.text=R.title(s,kind,g.FOOD[kind])
	entry.max_length=24
	entry.editable=allowed
	entry.alignment=HORIZONTAL_ALIGNMENT_CENTER
	entry.add_theme_font_override("font",u.F)
	entry.add_theme_font_size_override("font_size",20)
	entry.add_theme_stylebox_override("normal",u.style("e2ebe3"))
	entry.add_theme_color_override("font_color",Color(u.INK))
	entry.add_theme_color_override("caret_color",Color(u.INK))
	entry.text_submitted.connect(func(text): g.rename_recipe(kind,text))
	u.place(entry,114,457,250,46)
	u.btn("Speichern",372,457,104,46,func(): g.rename_recipe(kind,entry.text),u.GOLD,16,!allowed)
	var price=g.biz.income(s,kind)
	var cost=R.cost(s,kind)/100.
	var stats=s.blend_stats[kind]
	var rows=[["Verkaufspreis","%d €"%price],["Zutaten je Tasse",("%.2f €"%cost).replace(".",",")],["Marge",("%.2f €"%(price-cost)).replace(".",",")],["Bewertung","–" if stats[0]<5 else ("%.1f / 5"%(float(stats[1])/stats[0])).replace(".",",")],["Verkauft","%d"%stats[0]]]
	for i in rows.size():
		u.txt(rows[i][0],116,518+i*35,220,33,17,u.MINT)
		u.txt(rows[i][1],316,518+i*35,158,33,18,u.PAPER,2)
	var y=247
	for k in 4:
		if k==2 and kind==0: continue
		u.box(512,y,834,74,u.PAPER,10)
		u.txt(R.FIELDS[k],532,y+18,120,38,19)
		var options=R.OPTIONS[k]
		var w=666./options.size()
		for v in options.size():
			var on=s.blend[kind][k]==v
			var b=u.btn(options[v],668+v*w,y+13,w-10,48,g.send.bind(R.ORDER+kind*20+k*5+v),u.GREEN if on else "e2ebe3",17,!allowed)
			if on: b.disabled=false
		y+=83
	u.box(512,y,834,702-y,u.PAPER,10)
	u.txt("Stimmen der Gäste",532,y+9,500,32,19)
	var lines=R.feedback(s,kind)
	for i in lines.size(): u.txt(lines[i],532,y+38+i*21,790,24,16,u.SOFT)
