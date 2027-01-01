extends RefCounted
# Milestones of the café, three columns with progress.
const PER=15
static func turn(u,k):
	u.set_meta("award_page",k)
	u.refresh()

static func page(u):
	var s=u.g.state
	var rules=u.g.biz.M.Awards
	var rows=rules.table(s)
	var won=s.get("awards",{})
	u.header("Erfolge","Meilensteine zählen für das ganze Team und bringen je %d XP."%rules.XP)
	u.txt("%d / %d"%[won.size(),rows.size()],1130,150,212,46,29,u.GREEN,2)
	# Earned ones stay where they are, so every milestone keeps its place.
	var pages=ceili(rows.size()/float(PER))
	var shown=clampi(u.get_meta("award_page",0),0,pages-1)
	for k in pages: u.btn("%d bis %d"%[k*PER+1,mini(rows.size(),(k+1)*PER)],956+k*130,193,126,40,turn.bind(u,k),u.INK if k==shown else u.PAPER,16)
	for n in mini(PER,rows.size()-shown*PER):
		var i=shown*PER+n
		var row=rows[i]
		var x=94+n%3*420
		var y=250+int(n/3)*92
		var done=won.has(i)
		u.box(x,y,410,82,u.INK if done else u.PAPER,10)
		u.txt(row[0],x+17,y+9,270,32,19,u.GOLD if done else u.INK)
		u.txt(row[1],x+17,y+40,290,28,15,u.MINT if done else u.SOFT)
		if done: u.txt("✓  Tag %d"%won[i],x+288,y+9,106,32,15,u.MINT,2)
		else:
			u.txt(("%s / %s"%[min(row[2],row[3]),row[3]]).replace(".",","),x+260,y+9,134,32,15,u.SOFT,2)
			u.meter(x+314,y+52,80,u.GREEN,clampf(float(row[2])/row[3],0.,1.))
