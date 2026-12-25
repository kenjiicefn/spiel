extends RefCounted
# Milestones of the café, three columns with progress.
static func page(u):
	var s=u.g.state
	var rules=u.g.biz.M.Awards
	var rows=rules.table(s)
	var won=s.get("awards",{})
	u.header("Erfolge","Meilensteine zählen für das ganze Team und bringen je %d XP."%rules.XP)
	u.txt("%d / %d"%[won.size(),rows.size()],1130,150,212,46,29,u.GREEN,2)
	for i in rows.size():
		var row=rows[i]
		var x=94+i%3*420
		var y=245+int(i/3)*79
		var done=won.has(i)
		u.box(x,y,410,71,u.INK if done else u.PAPER,10)
		u.txt(row[0],x+17,y+6,270,32,19,u.GOLD if done else u.INK)
		u.txt(row[1],x+17,y+35,290,28,15,u.MINT if done else u.SOFT)
		if done: u.txt("✓  Tag %d"%won[i],x+288,y+6,106,32,15,u.MINT,2)
		else:
			u.txt(("%s / %s"%[min(row[2],row[3]),row[3]]).replace(".",","),x+260,y+6,134,32,15,u.SOFT,2)
			u.meter(x+314,y+46,80,u.GREEN,clampf(float(row[2])/row[3],0.,1.))
