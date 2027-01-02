extends Translation

# The game is written in German. Labels, buttons and 3D signs translate their
# text themselves, so one Translation that also understands assembled sentences
# is enough. Save games and network messages stay German for every player.
const FILE="user://settings.cfg"
const SPLIT=["\n","   ·   ","   /   ","      /      ","    /    ","  ·  "," · ",". "," + ",", ",": "]
const EDGE=" \n·/"
static var active=null
# Names chosen by players are never translated.
static var names={}

var exact={}
var upper={}
var patterns=[]
var cache={}
var longest=1
# Only filled by the tests: texts that still contain unknown words.
static var gaps=null

# "7140 € fehlen" reads as "7.140 € fehlen".
static var amount=RegEx.create_from_string("(?<![\\d.,])\\d{4,}(?= €)")
static func euros(text):
	text=str(text)
	if !("€" in text): return text
	var hits=amount.search_all(text)
	hits.reverse()
	for hit in hits: text=text.left(hit.get_start())+grouped(hit.get_string().to_int())+text.substr(hit.get_end())
	return text

static func grouped(value):
	var text=str(absi(int(value)))
	var out=""
	while text.length()>3:
		out="."+text.right(3)+out
		text=text.left(-3)
	return ("−" if value<0 else "")+text+out

static func current():
	return "en" if active else "de"

static func setup():
	var cfg=ConfigFile.new()
	cfg.load(FILE)
	var standard="de"
	if OS.has_feature("template") and OS.get_locale_language()!="de": standard="en"
	use(cfg.get_value("game","language",standard))

static func use(language):
	if language==current(): return
	if active:
		TranslationServer.remove_translation(active)
		active=null
	if language=="en":
		active=load("res://kern/sprache.gd").new()
		active.locale="en"
		active.learn(load("res://kern/englisch.gd").TEXTE)
		TranslationServer.add_translation(active)
	TranslationServer.set_locale(language)
	# Signs inside the 3D world are not told by the engine.
	Engine.get_main_loop().root.propagate_notification(Node.NOTIFICATION_TRANSLATION_CHANGED)

# The engine must not hold a script object while it shuts down.
static func release():
	if !active: return
	TranslationServer.remove_translation(active)
	active=null

# Café and recipe names belong to the player.
static func protect(state):
	for name in [state.get("brand","")]+state.get("blend_name",[]):
		if name is String and name!="" and !names.has(name):
			names[name]=true
			names[name.to_upper()]=true
			if active: active.cache.clear()

func learn(texts):
	for german in texts: entry(german,texts[german])
	# Parts of longer texts also turn up on their own.
	for german in texts:
		var english=texts[german]
		entry(german.lstrip(EDGE).rstrip(EDGE),english.lstrip(EDGE).rstrip(EDGE))
		for mark in ["\n","   ·   ","   /   "," · ",". "]:
			var a=german.split(mark)
			var b=english.split(mark)
			if a.size()<2 or a.size()!=b.size(): continue
			for i in a.size(): entry(a[i].lstrip(EDGE).rstrip(EDGE),b[i].lstrip(EDGE).rstrip(EDGE))
	patterns.sort_custom(func(a,b): return a[0]>b[0])

func entry(german,english):
	if german.is_empty() or exact.has(german): return
	exact[german]=english
	longest=maxi(longest,german.count(" ")+1)
	var capitals=german.to_upper()
	if !upper.has(capitals): upper[capitals]=english.to_upper()
	if "%" in german: pattern(german,english)

# "Noch %d s" becomes an expression that finds the values again.
func pattern(german,english):
	var expression="^"
	var fixed=""
	var piece=""
	var kinds=[]
	var i=0
	while i<german.length():
		if german[i]!="%":
			expression+=quote(german[i])
			fixed+=german[i]
			piece+=german[i]
			i+=1
			continue
		var end=i+1
		while end<german.length() and german[end] in "+-0123456789.": end+=1
		if end>=german.length(): return
		if german[end] in "ds": 
			expression+="(.+?)" if german[end]=="s" else "([+\\-−]?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+))"
			kinds.append(german[end])
		elif german[end]=="f":
			expression+="([+\\-−]?\\d+(?:[.,]\\d+)?)"
			kinds.append("f")
		elif german[end]=="%":
			expression+="%"
			piece+="%"
		else: return
		if german[end]!="%": piece+="\u0001"
		i=end+1
	if fixed.to_upper()==fixed.to_lower(): return
	var anchor=""
	for part in piece.split("\u0001"):
		if part.length()>anchor.length(): anchor=part
	patterns.append([fixed.length(),anchor,expression+"$",kinds,english,null])

func quote(c):
	return "\\"+c if c in "\\^$.|?*+()[]{}" else c

func _get_message(source,_context):
	var text=String(source)
	if names.has(text): return &""
	if !cache.has(text):
		# Clocks and counters create new texts all the time.
		if cache.size()>6000: cache.clear()
		cache[text]=StringName(thousands(convert_text(text)))
	return cache[text]

# Prices in English read 1,395 €.
static var groups=RegEx.create_from_string("(?<![\\d.,])\\d{1,3}(?:\\.\\d{3})+(?= €)")
static func thousands(text):
	if !("€" in text): return text
	for hit in groups.search_all(text): text=text.left(hit.get_start())+hit.get_string().replace(".",",")+text.substr(hit.get_end())
	return text

func convert_text(text,depth=0):
	if text.is_empty() or text.to_upper()==text.to_lower(): return text
	if names.has(text): return text
	if exact.has(text): return exact[text]
	var inner=text.lstrip(EDGE).rstrip(EDGE)
	if inner!=text:
		var at=text.find(inner)
		return text.left(at)+convert_text(inner,depth)+text.substr(at+inner.length())
	if text==text.to_upper() and upper.has(text): return upper[text]
	if depth>6: return words(text)
	for p in patterns:
		if !(p[1] in text): continue
		if !p[5]: p[5]=RegEx.create_from_string("(?s)"+p[2])
		var hit=p[5].search(text)
		if !hit: continue
		var result=p[4].replace("%%","\u0001")
		for i in p[3].size():
			var value=hit.get_string(i+1)
			if p[3][i]=="s": value=convert_text(value,depth+1)
			elif p[3][i]=="d": value=value.replace(".",",")
			result=put(result,value)
		return result.replace("\u0001","%")
	for mark in SPLIT:
		if !(mark in text): continue
		var parts=text.split(mark)
		for i in parts.size(): parts[i]=convert_text(parts[i],depth+1)
		return mark.join(parts)
	return words(text)

# Replaces the next placeholder, whatever its number format is.
func put(text,value):
	var at=text.find("%")
	if at<0: return text
	var end=at+1
	while !(text[end] in "dsf"): end+=1
	return text.left(at)+value.replace("%","\u0001")+text.substr(end+1)

# Last resort for assembled texts: the longest known pieces, word by word.
func words(text):
	var list=text.split(" ")
	var result=[]
	var missing=false
	var i=0
	while i<list.size():
		var taken=0
		for n in range(mini(longest,list.size()-i),0,-1):
			var piece=" ".join(list.slice(i,i+n))
			var tail=""
			while piece.length()>1 and !exact.has(piece) and !names.has(piece) and piece[-1] in ".,:!?)":
				tail=piece[-1]+tail
				piece=piece.left(-1)
			var head=""
			if piece.begins_with("(") and piece.length()>1:
				head="("
				piece=piece.substr(1)
			if names.has(piece): result.append(head+piece+tail)
			elif exact.has(piece): result.append(head+exact[piece]+tail)
			else: continue
			taken=n
			break
		if !taken:
			var word=list[i]
			var dash=word.find("-")
			if dash>0 and exact.has(word.left(dash+1)): word=exact[word.left(dash+1)]+convert_text(word.substr(dash+1),6)
			elif word.to_upper()!=word.to_lower(): missing=true
			result.append(word)
			taken=1
		i+=taken
	if missing and gaps!=null: gaps[text]=" ".join(result)
	return " ".join(result)
