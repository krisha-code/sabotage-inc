from fastapi.testclient import TestClient
from backend.app.main import app
from contextlib import ExitStack

def test_lobby():
    with TestClient(app,base_url='https://testserver') as c,ExitStack() as stack:
        assert c.get('/health').json()['ok']
        code=c.post('/api/rooms',json=dict(name='A',mode='casual')).json()['code']
        sockets=[]
        for i in range(4):
            if i:assert c.post(f'/api/rooms/{code}/join',json=dict(name=str(i))).status_code==200
            sockets.append(stack.enter_context(c.websocket_connect('/ws/'+code,headers={'origin':'https://testserver','cookie':'seat='+c.cookies['seat']})))
        for w in sockets:
            for _ in range(9):
                s=w.receive_json()
                if len(s['table']['players'])==4 and all(p['online'] for p in s['table']['players']):break
            assert len(s['table']['players'])==4 and s['you']['role'] is None
        assert c.post(f'/api/rooms/{code}/join',json=dict(name=' a ')).status_code==409

