import asyncio
from collections import defaultdict,deque
from pathlib import Path
from fastapi import FastAPI,WebSocket,Request,HTTPException,WebSocketDisconnect
from fastapi.responses import FileResponse,JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from .rooms import Room,rooms,now
from .models import Join,Create,Demo
from . import engine
from .views import snapshot
from .config import LOCAL,ORIGIN

app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
dist=Path(__file__).resolve().parents[2]/'frontend/dist'
rates=defaultdict(deque)

@app.exception_handler(RequestValidationError)
async def invalid(req,exc):
    return JSONResponse({'detail':'Check your options and use a name of 1 to 16 characters.'},422)

@app.get('/health')
async def health():return {'ok':True}

def limit(req):
    key=req.client.host
    q=rates[key]
    while q and q[0]<now()-60:q.popleft()
    if len(q)>=120:raise HTTPException(429,'Too many attempts. Try again in a minute.')
    q.append(now())
    if len(rates)>5000:
        for k in list(rates):
            if rates[k][-1]<now()-60:del rates[k]

def seat(r,p):
    res=JSONResponse({'code':r.code})
    res.set_cookie('seat',p.token,path='/ws/'+r.code,httponly=True,secure=not LOCAL,samesite='lax')
    return res

def broadcast(r):
    r.rev+=1
    for p in r.players.values():
        if p.ws:send(p,snapshot(r,p))

def send(p,obj):
    if p.queue.full():
        while not p.queue.empty():p.queue.get_nowait()
        p.queue.put_nowait(1013)
    else:p.queue.put_nowait(obj)

async def writer(ws,q):
    while True:
        msg=await q.get()
        if isinstance(msg,int):
            await ws.close(msg)
            return
        await ws.send_json(msg)

async def timer(r):
    while True:
        async with r.lock:
            r.wake.clear()
            old=r.host
            r.transfer()
            if old!=r.host:broadcast(r)
            if now()-r.active>=1800:
                rooms.pop(r.code,None)
                for p in r.players.values():
                    if p.ws:send(p,4404)
                return
            epoch=r.epoch
            if r.deadline and now()>=r.deadline and engine.advance(r,epoch):broadcast(r)
            elif r.mode=='solo':
                try:
                    if engine.run_bots(r):broadcast(r)
                except ValueError:
                    if not r.deadline or now()<r.deadline:raise
            delay=min(1,max(.001,r.deadline-now())) if r.deadline else 1
            if getattr(r,'pending',None):delay=min(delay,max(.001,min(r.pending.values())-now()))
        try:await asyncio.wait_for(r.wake.wait(),delay)
        except asyncio.TimeoutError:pass

@app.post('/api/demo')
async def demo(data:Demo,request:Request):
    limit(request)
    r=Room('solo')
    r.role=data.role
    p=r.add(data.name)
    for name in ('Ari','Uma','Max'):
        r.add(name+(' II' if name.casefold()==data.name.casefold() else ''),True)
    rooms[r.code]=r
    engine.start(r)
    r.timer=asyncio.create_task(timer(r))
    return seat(r,p)

@app.post('/api/rooms')
async def create(data:Create,request:Request):
    limit(request)
    r=Room(data.mode)
    rooms[r.code]=r
    r.timer=asyncio.create_task(timer(r))
    return seat(r,r.add(data.name))

@app.post('/api/rooms/{code}/join')
async def join(code:str,data:Join,request:Request):
    limit(request)
    r=rooms.get(code)
    if not r:raise HTTPException(404,f'Room {code} was not found. Check the code with your host.')
    async with r.lock:
        if r.phase!='LOBBY':raise HTTPException(409,'This game has already started. Ask the host to add you next time.')
        if any(p.name.casefold()==data.name.casefold() for p in r.players.values()):
            raise HTTPException(409,'That name is taken in this room. Try another.')
        if len(r.players)>=(60 if r.mode=='cup' else 8):raise HTTPException(409,'This room is full.')
        p=r.add(data.name)
        r.active=now()
        broadcast(r)
        return seat(r,p)

def act(r,p,d):
    kind=d['type']
    if kind=='PING':return
    if r.phase=='LOBBY' and (kind=='LEAVE' or (kind=='KICK' and p.id==r.host and d.get('targetId')!=p.id)):
        victim=r.players.pop(p.id if kind=='LEAVE' else d.get('targetId'),None)
        if not victim:raise ValueError('Seat not found.')
        if victim.ws:send(victim,4403)
        r.transfer()
    else:
        engine.action(r,p,d)
        if p.withdrawn:send(p,4403)

@app.websocket('/ws/{code}')
async def socket(ws:WebSocket,code:str):
    origin=ORIGIN or ('http://' if LOCAL else 'https://')+ws.headers.get('host','')
    if ws.headers.get('origin')!=origin:return await ws.close(4403)
    await ws.accept()
    r=rooms.get(code)
    if not r:return await ws.close(4404)
    async with r.lock:
        p=next((x for x in r.players.values() if not x.bot and not x.withdrawn and x.token==ws.cookies.get('seat')),None)
        if not p:return await ws.close(4403)
        if p.ws:send(p,4409)
        p.ws=ws
        p.since=p.last=r.active=now()
        p.queue=asyncio.Queue(128)
        task=asyncio.create_task(writer(ws,p.queue))
        r.transfer()
        broadcast(r)
    try:
        while True:
            d=await ws.receive_json()
            if not isinstance(d,dict) or not isinstance(d.get('requestId'),str) or not 1<=len(d['requestId'])<=80:break
            async with r.lock:
                if p.ws!=ws or p.id not in r.players or p.withdrawn:break
                p.last=now()
                key=d['requestId']
                if key in p.replies:
                    send(p,p.replies[key])
                    continue
                try:
                    act(r,p,d)
                    reply=dict(type='PONG' if d['type']=='PING' else 'ACK',requestId=key)
                except (TypeError,KeyError,ValueError) as e:
                    reply=dict(type='ERROR',code='INVALID',message=str(e) if isinstance(e,ValueError) else 'Invalid action.',requestId=key)
                p.replies[key]=reply
                if len(p.replies)>512:p.replies.popitem(last=False)
                send(p,reply)
                if reply['type']=='ACK':
                    r.active=now()
                    broadcast(r)
                    r.wake.set()
    except (WebSocketDisconnect,ValueError,RuntimeError):pass
    finally:
        task.cancel()
        async with r.lock:
            if p.ws==ws:
                p.ws=None
                p.last=now()
                broadcast(r)

if (dist/'fonts').is_dir():
    app.mount('/fonts',StaticFiles(directory=dist/'fonts'))
app.mount('/assets',StaticFiles(directory=dist/'assets',check_dir=False))
@app.get('/{path:path}')
async def index(path:str):return FileResponse(dist/'index.html')
