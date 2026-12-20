"""Private Kiezkaffee rooms. Run behind a TLS reverse proxy on loopback."""
import asyncio
import json
import os
import secrets
import struct
import time
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

rooms = {}
attempts = {}
MAX_PACKET = 262144


def allowed(ip):
    now = time.monotonic()
    if len(attempts) > 4096:
        attempts.clear()
    times = [t for t in attempts.get(ip, []) if now-t < 60]
    if len(times) >= 24:
        return False
    attempts[ip] = times + [now]
    return True


async def deliver(ws, data):
    try:
        await asyncio.wait_for(ws.send(data), 3)
    except TimeoutError:
        ws.transport.abort()
    except ConnectionClosed:
        pass


async def expire(code, room):
    await asyncio.sleep(45)
    if rooms.get(code) is room and 1 not in room["peers"]:
        rooms.pop(code)


async def handle(ws):
    ip = ws.remote_address[0]
    if os.getenv("RENDER"):
        ip = ws.request.headers.get("X-Forwarded-For",ip).split(",")[-1].strip()
    elif ip=="127.0.0.1":
        ip = ws.request.headers.get("X-Real-IP",ip)
    if not allowed(ip):
        return await ws.send("Zu viele Versuche. Bitte eine Minute warten.")
    try:
        raw = await asyncio.wait_for(ws.recv(), 10)
        if not isinstance(raw, str) or len(raw)>512:
            return
        op, code, pw, token = json.loads(raw)
        if not all(isinstance(x,str) for x in (op,code,pw,token)):
            return
    except (ValueError,TypeError,TimeoutError,ConnectionClosed):
        return
    if op == "open" and not code and 8 <= len(pw) <= 64 and len(rooms)<128:
        code = str(secrets.randbelow(900000)+100000)
        while code in rooms:
            code = str(secrets.randbelow(900000)+100000)
        token = secrets.token_hex(24)
        rooms[code] = dict(peers={}, pw=pw.encode(), token=token, seq=1)
        uid = 1
    elif op == "resume" and code in rooms and secrets.compare_digest(
            token.encode(), rooms[code]["token"].encode()):
        if 1 in rooms[code]["peers"]:
            return await ws.send("Warten")
        uid = 1
    elif op == "join" and code in rooms and secrets.compare_digest(
            pw.encode(), rooms[code]["pw"]):
        if 1 not in rooms[code]["peers"]:
            return await ws.send("Warten")
        if len(rooms[code]["peers"])>=6:
            return await ws.send("Café voll")
        rooms[code]["seq"] += 1
        uid = rooms[code]["seq"]
        token = ""
    else:
        return await ws.send("Code oder Passwort ungültig")
    room = rooms[code]
    peers = room["peers"]
    peers[uid] = ws
    try:
        await ws.send(f"OK {uid} {code} {token}")
        if uid != 1 and 1 in peers:
            await deliver(peers[1], f"+{uid}")
        async for packet in ws:
            if uid == 1 and isinstance(packet, str) and packet.startswith("kick "):
                key = packet[5:]
                if key.isascii() and key.isdigit() and len(key) <= 10:
                    target = peers.get(int(key))
                    if target is not None and target is not ws:
                        await target.close(4004)
                continue
            if not isinstance(packet,bytes) or not 4<len(packet)<=MAX_PACKET+4:
                break
            dest = struct.unpack_from("<i", packet)[0]
            if uid!=1 and dest!=1:
                break
            frame = struct.pack("<i",uid)+packet[4:]
            for key, client in list(peers.items()):
                if key!=uid and (dest==key or (dest<=0 and key!=-dest)):
                    await deliver(client,frame)
    except ConnectionClosed:
        pass
    finally:
        if peers.get(uid) is ws:
            peers.pop(uid)
            if uid == 1:
                guests = list(peers.values())
                peers.clear()
                if ws.close_code == 1000:
                    rooms.pop(code,None)
                else:
                    asyncio.create_task(expire(code,room))
                for guest in guests:
                    await guest.close(4001 if ws.close_code==1000 else 4002)
            elif 1 in peers:
                await deliver(peers[1],f"-{uid}")


def health(connection, request):
    if request.path == "/health":
        return connection.respond(200,"OK\n")


async def main():
    async with serve(handle,"0.0.0.0" if os.getenv("RENDER") else "127.0.0.1",
                     int(os.getenv("PORT","8787")),compression=None,process_request=health,
                     ping_interval=8,ping_timeout=8,max_size=MAX_PACKET+4):
        await asyncio.Future()


if __name__=="__main__":
    asyncio.run(main())
