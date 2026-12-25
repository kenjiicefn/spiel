extends RefCounted
# Weekly tax preview and business insurance.
static func page(u):
	var g=u.g
	var s=g.state
	var D=g.biz.M.Duties
	u.header("Steuer & Versicherung","Beides wird automatisch zum Tagesabschluss abgebucht und steht dort einzeln.")
	u.box(94,247,615,440,u.PAPER,14)
	u.txt("Wochensteuer",120,266,560,42,25)
	u.txt("%d %% vom Gewinn über %d € je Woche"%[D.RATE*100,D.ALLOWANCE],120,308,560,32,17,u.SOFT)
	var lines=[["Gewinn bis gestern","%+d €"%s.tax_base],["Freibetrag","−%d €"%D.ALLOWANCE],["Voraussichtliche Steuer","%d €"%D.tax(s)],["Fällig","heute Abend" if D.due_day(s)==s.day else "Ende Tag %d"%D.due_day(s)]]
	for i in lines.size():
		var y=356+i*61
		u.box(120,y,563,1,"d6e1de",0)
		u.txt(lines[i][0],120,y,340,61,20 if i==2 else 18)
		u.txt(lines[i][1],440,y,243,61,22 if i==2 else 18,u.GREEN if i==2 else u.INK,2)
	u.txt("Letzte Woche   ·   Gewinn %+d €   ·   Steuer %d €"%s.tax_last if s.tax_last!=[0,0] else "Verluste senken den Gewinn der laufenden Woche.",120,615,560,44,16,u.SOFT)
	u.box(729,247,615,440,u.INK,14)
	var on=s.insured>0
	u.txt("Betriebsversicherung",755,266,560,42,25,u.PAPER)
	u.txt("Aktiv" if D.covered(s) else ("Schutz ab Tag %d"%s.insured if on else "Nicht versichert"),755,308,560,32,17,u.GOLD if on else u.MINT)
	var facts=["Wasserschäden kosten dich höchstens %d €"%D.EXCESS,"%d € je Tag, jederzeit kündbar"%D.PREMIUM,"Der Schutz beginnt %d Tage nach Abschluss"%D.WAIT,"Bußgelder und Vertragsstrafen zahlst du selbst"]
	for i in facts.size():
		u.box(757,373+i*48,9,9,u.GOLD,4)
		u.txt(facts[i],782,358+i*48,530,40,18,u.PAPER)
	u.btn("Versicherung kündigen" if on else "Versicherung abschließen",755,606,563,56,g.send.bind(D.ORDER),"e2ebe3" if on else u.GREEN,19,!g.can_manage(1))
