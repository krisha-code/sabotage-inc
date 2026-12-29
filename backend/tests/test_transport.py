"""Trace all inbound frames through the real FastAPI websocket handlers."""
from contextlib import ExitStack
import json
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app,rooms,engine,broadcast
from backend.app.rooms import now

@pytest.mark.parametrize('mode,n',[('casual',4),('cup',8)])
def test_trace(mode,n):
    with TestClient(app,base_url='https://testserver') as c,ExitStack() as stack:
        code=c.post('/api/rooms',json=dict(mode=mode,name='Seat0')).json()['code']
        r=rooms[code]
        tokens={}
        clients={}
        events=[]
        def connect(i):
            return stack.enter_context(c.websocket_connect('/ws/'+code,headers={
                'origin':'https://testserver','cookie':'seat='+tokens[i]}))
        def receive(i):
            d=clients[i].receive_json()
            events.append((i,d))
            if d['type']!='SNAPSHOT':
                assert set(d)<=set('type requestId message code'.split())
                return d
            assert d['you']['id']==i
            assert all(token not in json.dumps(d) for token in tokens.values())
            assert set(d)==set('type revision serverNow room you table reveal standings'.split()) | ({'awards'} if d['room']['phase']=='FINAL' else set())
            for p in d['table']['players']:
                assert set(p)==set('name id bot online withdrawn'.split())
            phase=d['room']['phase']
            if phase=='LOBBY':return d
            t=next(t for t in r.tables if i in t.ids)
            other=set(r.players)-set(t.ids)
            assert all(x not in json.dumps(d['table']) for x in other)
            assert set(d['table'])==set('players desks memo filedCount stickies reports'.split())
            if phase!='REVEAL':
                assert d['reveal'] is None
                for key in ('role','order','submission','vote','stamp','jam','saboteur','answers','tally'):
                    assert '"'+key+'":' not in json.dumps(d['table'])
            else:
                assert d['reveal']['saboteur']==t.sab
                assert all(x not in json.dumps(d['reveal']) for x in other)
            y=d['you']
            if phase not in ('FINAL','SEATING'):
                assert y['role']==('saboteur' if t.sab==i else 'crew')
            assert y['order']==(t.orders[i] if phase=='REVIEW' else None)
            assert y['submission']==(t.subs.get(i) if phase=='REVIEW' else None)
            assert y['vote']==(t.votes.get(i) if phase=='VOTE' else None)
            return d
        def sync():
            return {i:receive(i) for i in clients}
        for j in range(n):
            if j:
                c.post('/api/rooms/'+code+'/join',json={'name':'Seat'+str(j)})
                sync()
            i=list(r.players)[-1]
            tokens[i]=c.cookies['seat']
            clients[i]=connect(i)
            sync()
        def submit(i,kind,**kw):
            d=dict(requestId=str(len(events)),type=kind,**kw)
            clients[i].send_json(d)
            ack=receive(i)
            assert ack['type']=='ACK'
            frames=sync()
            clients[i].send_json(d)
            assert receive(i)==ack
            return frames
        async def step():
            async with r.lock:
                epoch=r.epoch
                assert engine.advance(r,epoch)
                assert not engine.advance(r,epoch)
                broadcast(r)
        submit(r.host,'START')
        refresh=True
        while r.phase!='FINAL' and not (mode=='casual' and r.phase=='REVEAL'):
            c.portal.call(step)
            frames=sync()
            if r.phase=='REVIEW':
                if refresh:
                    refresh=False
                    old=frames[r.host]
                    clients[r.host]=connect(r.host)
                    fresh=sync()[r.host]
                    assert fresh['you']==old['you'] and fresh['room']['deadline']==old['room']['deadline']
                for i in clients:
                    submit(i,'SUBMIT_REVIEW',match=r.match,shift=r.shift,stamp='approve',backup='Print')
            elif r.phase=='VOTE':
                for t in r.tables:
                    for j,i in enumerate(t.ids):submit(i,'VOTE_SUSPECT',match=r.match,targetId=t.ids[j-1])
            elif r.phase=='REPORT':
                clients[r.host].send_json(dict(type='SUBMIT_REVIEW',requestId='late'+str(len(events)),match=r.match,shift=r.shift,stamp='return',backup='Dispatch'))
                assert receive(r.host)['type']=='ERROR'
        print(mode,len(events),'frames checked')

def test_deadline_void_and_transfer():
    from backend.app.rooms import Room
    r=Room('casual')
    for n in range(4):r.add(str(n)).ws=True
    engine.start(r)
    engine.advance(r,r.epoch)
    engine.advance(r,r.epoch)
    p=r.players[r.host]
    r.deadline=now()-1
    with pytest.raises(ValueError):engine.action(r,p,dict(type='SUBMIT_REVIEW',match=1,shift=1,backup='Print',stamp='approve'))
    p.ws=None
    p.last=now()-46
    r.transfer()
    assert r.host!=p.id
    engine.advance(r,r.epoch)
    assert r.phase=='VOID' and not any(x.total for x in r.players.values())
