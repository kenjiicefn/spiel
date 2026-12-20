"""Run against a fresh local relay."""
import asyncio
import json
import struct
from websockets.asyncio.client import connect


async def login(action, code="", password="Testkaffee", token=""):
    ws = await connect("ws://127.0.0.1:8787")
    await ws.send(json.dumps([action, code, password, token]))
    return ws, await ws.recv()


async def test():
    host, reply = await login("open")
    ok, uid, code, token = reply.split()
    assert ok == "OK" and uid == "1" and len(code) == 6
    assert "ungültig" in (await login("join",code,"falsch"))[1]
    clients = []
    for i in range(2,7):
        guest, reply = await login("join",code)
        assert reply.startswith(f"OK {i} ")
        assert await host.recv() == f"+{i}"
        clients.append(guest)
    assert "voll" in (await login("join",code))[1]
    await clients[0].send(struct.pack("<i",1)+b"hello")
    assert await host.recv() == struct.pack("<i",2)+b"hello"
    await host.send("kick 6")
    await clients[-1].wait_closed()
    assert clients[-1].close_code == 4004
    assert await host.recv() == "-6"
    await host.close(4003)
    await clients[0].wait_closed()
    assert "ungültig" in (await login("resume",code,token="bad"))[1]
    host, reply = await login("resume",code,token=token)
    assert reply.startswith("OK 1 ")
    await host.close()
    await asyncio.sleep(.2)
    assert "ungültig" in (await login("join",code))[1]
    print("RELAY OK")


asyncio.run(asyncio.wait_for(test(),10))
