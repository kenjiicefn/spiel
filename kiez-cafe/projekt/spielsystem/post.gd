extends RefCounted
# What happens after the purchase: letters on the doormat at home. Every one asks
# for an answer, they wait as long as it takes and never more than one a day.
const Stories=preload("res://spielsystem/geschichten.gd")
# Counted from the first order of the home.
const FIRST=80
# Sender, title, words, model beside the text, two answers
# [label, price, what came of it, [money, experience, days with more guests, mood of the team]].
const LIST=[
	["Onkel Heinz","Der Schlüssel","Du hast also wirklich unterschrieben. Der Keller ist feucht, das weiß ich, aber er kostet dich nichts. Bleib, so lange du willst. Nur der Heizlüfter bleibt nachts aus, sonst fliegt im ganzen Haus die Sicherung raus.","Heizluefter",
		["Mit Kuchen bedanken",12,"Onkel Heinz erzählt es dem ganzen Haus",[0,25,2,0]],
		["Kurz zurückschreiben",0,"Er hat sich über die Karte gefreut",[0,20,0,0]]],
	["R. Wenzel, Café Royal","Drei Monate","Fünf Jahre haben Sie bei mir Tassen gespült, und jetzt glauben Sie, das reicht. Ihr Vorgänger hat drei Monate durchgehalten. Ihre Schürze hängt noch am Haken. Ich halte Ihnen den Platz an der Spüle frei.","Abwasch",
		["Eine saubere Tasse schicken",9,"Im Royal spricht jeder darüber",[0,30,2,0]],
		["Den Brief aufhängen",0,"Das Team nimmt es sportlich",[0,20,0,12]]],
	["Emil Sander","Hinter dem Ofen","Mir hat Ihr Laden vorher gehört. Hinter dem Backofen klemmt ein Umschlag mit dem Rezept meiner Frau. Ich habe mich nie getraut, danach zu fragen. Wenn Sie ihn finden, behalten Sie ihn. Backen Sie es nur bitte einmal.","Kueche1",
		["Backen und Emil einladen",15,"Emil sitzt lange am Fenster und lächelt",[60,40,2,0]],
		["Den Umschlag zurückgeben",0,"Emil schreibt dir das Rezept ab",[0,45,0,5]]],
	["Mama","Ein Fenster","Ein richtiges Zimmer, mit Fenster! Ich habe der ganzen Familie ein Foto gezeigt. Am Sonntag komme ich vorbei und bringe Suppe mit. Und nein, ich räume nicht auf. Vielleicht ein bisschen.","Bett1",
		["Sie im Café bedienen",10,"Mama bestellt für drei und gibt zu viel Trinkgeld",[40,30,0,10]],
		["Zusammen zu Hause essen",0,"Es bleibt Suppe für die ganze Woche",[0,45,0,0]]],
	["Kiez-Anzeiger","Zwei Spalten","Unsere Leser fragen, wer das leere Eckhaus wieder aufgeschlossen hat. Wir hätten zwei Spalten frei und ein Foto. Allerdings hat uns das Café Royal auch gerade eine ganzseitige Anzeige angeboten.","Zeitung",
		["Interview geben",0,"Zwei Spalten über dich, mit Bild",[0,40,3,0]],
		["Selbst inserieren",90,"Deine Anzeige steht neben der vom Royal",[0,30,6,0]]],
	["R. Wenzel, Café Royal","Ein Angebot","Meine Gäste trinken neuerdings bei Ihnen. Ich biete 25.000 € für den Laden, bar. Nehmen Sie das Geld und mieten Sie sich etwas mit Heizung. Ein besseres Angebot bekommen Sie in dieser Straße nicht.","Goldbar",
		["Ablehnen",0,"Das Team hat deinen Brief mitgelesen",[0,60,0,15]],
		["Mit einer Kaffeekarte antworten",5,"Wenzel kommt heimlich probieren",[25,50,2,0]]],
	["Onkel Heinz","Die Keksdose","Ich muss dir etwas sagen. Die Zeitung habe ich dir hingelegt, und den roten Kreis habe ich gemalt. In deiner Dose waren auch keine zwölftausend. Zähl nicht nach. Ich wollte einmal sehen, was du machst, wenn es reicht.","Keksdose",
		["Ihm seinen Teil zurückgeben",1500,"Er nimmt es nicht und legt es in die Trinkgeldkasse",[900,120,0,15]],
		["Einen Stammplatz auf Lebenszeit",0,"Jeden Morgen um acht, schwarz, ohne Zucker",[0,120,3,5]]],
	["Das Team vom Café Royal","Der Haken","Herr Wenzel hat zugesperrt. Wir sind zu dritt und standen heute früh vor der Tür. Ihre alte Schürze hing übrigens wirklich noch am Haken. Wir legen sie bei. Wissen Sie jemanden, der Leute sucht?","Kleiderhaufen",
		["Allen dreien Arbeit vermitteln",120,"Sie schicken ihre alten Gäste zu dir",[0,80,6,5]],
		["Frühstück ausgeben",30,"Drei Empfehlungen und eine alte Schürze",[0,60,2,5]]],
	["Frau Brandt","Eine Wette","Ich habe damals mit einem Kollegen gewettet, dass ich Ihren Laden nach drei Monaten wieder verkaufe. Jetzt haben Sie zwei. Anbei mein Wetteinsatz. Und falls Sie einen dritten suchen: Ich stehe vor der Tür.","Schreibtisch2",
		["Das Geld annehmen",0,"Frau Brandt zahlt ihre Wette",[250,60,0,0]],
		["Dem Team spendieren",0,"Ein langer Abend für alle",[0,80,0,20]]],
	["Mama","Der Garten","Ich stehe seit einer Stunde in deinem Garten und rufe alle an. Deine Großmutter hat ihr Leben lang in einer Küche ohne Fenster gekocht. Ich habe einen Apfelbaum bestellt. Er kommt am Freitag.","Kamin",
		["Gemeinsam einpflanzen",0,"Die ersten Äpfel landen im Kuchen",[0,120,0,15]],
		["Ein Fest für die Nachbarn geben",220,"Die ganze Straße war da",[0,100,6,5]]],
	["R. Wenzel","Eine Bitte","Sie wohnen jetzt ganz oben, habe ich gehört. Ich will nicht lange herumreden. Ich habe vierzig Jahre Kaffee gemacht und kann nicht stillsitzen. Falls an Ihrer Spüle ein Platz frei ist: Ich bin pünktlich.","Abwasch",
		["Ihm die alte Schürze geben",0,"Wenzel spült, und er spült gut",[0,250,5,10]],
		["Ihm einen Kaffee ausgeben",5,"Ihr redet bis Ladenschluss",[0,250,3,10]]],
	["Lina, 19","Das Kellerzimmer","Ihr Onkel sagt, Sie hätten in dem Keller hinter dem Hof gewohnt. Ich spüle im Bahnhofsbistro Tassen und suche etwas, das ich bezahlen kann. Ich will später mal einen eigenen Laden. Lachen Sie bitte nicht.","Zeitung",
		["Ihr eine Anzeige einkringeln",0,"In der Keksdose liegt schon etwas",[0,400,7,20]],
		["Ihr den Schlüssel geben",0,"Im Keller brennt wieder Licht",[0,400,7,20]]]]

static func answered(s): return s.home.get("post",{})
static func lives(s,h): return s.home.owned>=(1<<h)

static func due(s,id):
	var told=answered(s)
	match id:
		0: return s.day>=2
		1: return s.day>=4 and s.sold>=120
		2: return s.sold>=260
		3: return lives(s,1)
		4: return s.day>=12
		5: return told.has(1) and (s.day>=20 or s.money>=8000)
		6: return lives(s,2)
		7: return told.has(5) and s.day>=30
		8: return s.has("net") and s.net.places.any(func(p): return p.kind==1)
		9: return lives(s,3)
		10: return told.has(7) and lives(s,4)
		11: return told.has(10)
	return false

# The letter on the mat, or -1. The next one comes with the next morning.
static func open(s):
	if !s.has("home") or s.home.story<3: return -1
	var told=answered(s)
	for entry in told.values(): if entry[0]>=s.day: return -1
	for id in LIST.size(): if !told.has(id) and due(s,id): return id
	return -1

static func refusal(g,s,id,k):
	var cost=Stories.price(g,s,LIST[id][4+k])
	return "%d € fehlen"%(cost-s.money) if s.money<cost else ""

static func action(g,s,i):
	var id=int(i/2)
	if id!=open(s): return "Der Brief ist schon beantwortet"
	var why=refusal(g,s,id,i%2)
	if why: return why
	var option=LIST[id][4+i%2]
	s.home.post[id]=[s.day,i%2]
	return LIST[id][0]+"   ·   "+Stories.settle(g,s,option)
