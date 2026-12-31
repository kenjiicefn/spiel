extends RefCounted
# Keeps the shared state of a room in step. The host sends what changed since
# the last packet, and everything whenever somebody joins and every two seconds.
# A full packet has its raw size, a packet of changes the negative size.
const FULL=30
var sent={}
var peers=[]
var count=0
# Client side: every entry as it arrived, so local changes never survive.
var received={}

func reset():
	sent.clear()
	peers=[]
	count=0
	received.clear()

func pack(state,present):
	var now={}
	for key in state: now[key]=var_to_bytes(state[key])
	var members=present.duplicate()
	members.sort()
	var whole=count%FULL==0 or members!=peers
	if members!=peers: count=0
	count+=1
	peers=members
	var raw
	if whole: raw=var_to_bytes(state)
	else:
		var changed={}
		for key in now:
			if sent.get(key)!=now[key]: changed[key]=now[key]
		raw=var_to_bytes([changed,sent.keys().filter(func(key): return !now.has(key))])
	sent=now
	return [raw.compress(FileAccess.COMPRESSION_ZSTD),raw.size() if whole else -raw.size()]

# The next state, or null if the packet cannot be used.
func unpack(packet,size):
	if size==0 or absi(size)>8388608: return null
	var data=bytes_to_var(packet.decompress(absi(size),FileAccess.COMPRESSION_ZSTD))
	if size>0:
		if !(data is Dictionary): return null
		received.clear()
		for key in data: received[key]=var_to_bytes(data[key])
		return data
	# Changes mean nothing before the first full packet.
	if received.is_empty() or !(data is Array) or data.size()!=2 or !(data[0] is Dictionary) or !(data[1] is Array): return null
	for key in data[0]:
		if !(data[0][key] is PackedByteArray): return null
	for key in data[0]: received[key]=data[0][key]
	for key in data[1]: received.erase(key)
	var state={}
	for key in received: state[key]=bytes_to_var(received[key])
	return state
