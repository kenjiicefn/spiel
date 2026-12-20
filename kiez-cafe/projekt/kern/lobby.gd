extends MultiplayerPeerExtension

var socket=WebSocketPeer.new()
var uid=0
var target=0
var channel=0
var mode=MultiplayerPeer.TRANSFER_MODE_RELIABLE
var packets=[]
var active=false
var sent=false
var deadline=0
var error=""
var code=""
var token=""
var handshake=""
var members={}
var refuse=false

func begin(url,op,room,password,key):
	if !url.begins_with("wss://") and url!="ws://127.0.0.1:8787":
		error="Serveradresse mit wss:// angeben"
		return
	socket.inbound_buffer_size=4194304
	socket.outbound_buffer_size=4194304
	socket.heartbeat_interval=5.
	deadline=Time.get_ticks_msec()+15000
	handshake=JSON.stringify([op,room,password,key])
	if socket.connect_to_url(url)!=OK: error="Serveradresse prüfen"

func _poll():
	socket.poll()
	if socket.get_ready_state()==WebSocketPeer.STATE_CLOSED:
		error="Café geschlossen" if socket.get_close_code()==4001 else ("Vom Host entfernt" if socket.get_close_code()==4004 else "Warten")
		return
	if !active and Time.get_ticks_msec()>deadline:
		error="Warten"
		return
	if socket.get_ready_state()!=WebSocketPeer.STATE_OPEN: return
	if !sent:
		socket.send_text(handshake)
		handshake=""
		sent=true
	while socket.get_available_packet_count():
		var packet=socket.get_packet()
		if socket.was_string_packet():
			var line=packet.get_string_from_utf8()
			if !active:
				if !line.begins_with("OK "):
					error=line
					return
				var fields=line.split(" ")
				if fields.size()!=4: error="Serverantwort ungültig";return
				uid=int(fields[1])
				code=fields[2]
				token=fields[3]
				active=true
				return
			if uid!=1: continue
			var id=int(line.substr(1))
			if line.begins_with("+"):
				members[id]=true
				peer_connected.emit(id)
			elif line.begins_with("-"):
				members.erase(id)
				packets=packets.filter(func(data): return data.decode_s32(0)!=id)
				peer_disconnected.emit(id)
		elif active and packet.size()>4:
			packets.append(packet)

func _put_packet_script(data):
	if socket.get_ready_state()!=WebSocketPeer.STATE_OPEN: return OK
	var frame=PackedByteArray()
	frame.resize(4)
	frame.encode_s32(0,1 if uid!=1 else target)
	frame.append_array(data)
	return socket.send(frame)

func _get_packet_script(): return packets.pop_front().slice(4)
func _get_packet_peer(): return packets[0].decode_s32(0) if packets else 0
func _get_packet_channel(): return 0
func _get_packet_mode(): return MultiplayerPeer.TRANSFER_MODE_RELIABLE
func _get_available_packet_count(): return packets.size()
func _get_max_packet_size(): return 262144
func _set_target_peer(id): target=id
func _get_unique_id(): return uid
func _is_server(): return uid==1
func _is_server_relay_supported(): return false
func _set_transfer_channel(value): channel=value
func _get_transfer_channel(): return channel
func _set_transfer_mode(value): mode=value
func _get_transfer_mode(): return mode
func _set_refuse_new_connections(value): refuse=value
func _is_refusing_new_connections(): return refuse
func _get_connection_status(): return MultiplayerPeer.CONNECTION_CONNECTED if active else MultiplayerPeer.CONNECTION_CONNECTING
func _disconnect_peer(_id,_force): pass
func _close():
	socket.close(1000)
	socket.poll()
	active=false
