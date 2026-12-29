"""Optional offline Playwright adapter. Routes HTTP and WS through FastAPI TestClient."""
import sys,json,threading,contextlib
from fastapi.testclient import TestClient
from backend.app.main import app
from starlette.websockets import WebSocketDisconnect
lock=threading.Lock()
def emit(**msg):
    with lock:print(json.dumps(msg),flush=True)

def listen(ws,k):
    try:
        while True:emit(k=k,data=ws.receive_json())
    except WebSocketDisconnect as e:emit(k=k,close=e.code)
    except Exception:return

with TestClient(app,base_url='https://testserver') as c,contextlib.ExitStack() as stack:
    sockets={}
    seats={}
    for line in sys.stdin:
        d=json.loads(line)
        k=d['k']
        if d['op']=='post':
            r=c.post(d['path'],json=d['body'])
            if r.is_success:seats[k]=r.cookies['seat']
            emit(k=k,status=r.status_code,body=r.json())
        elif d['op']=='open':
            ws=stack.enter_context(c.websocket_connect(d['path'],headers={'cookie':'seat='+seats[k],'origin':'https://testserver'}))
            sockets[k]=ws
            threading.Thread(target=listen,args=(ws,k),daemon=True).start()
        elif d['op']=='send':sockets[k].send_json(d['data'])
        elif d['op']=='close' and k in sockets:sockets.pop(k).close()
