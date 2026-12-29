from backend.app.tournament import *
from backend.app.engine import *
from backend.app.rooms import Room
from backend.app.views import snapshot
import random

def test_deal():
    g=random.Random(7)
    for n in range(4,61):
        tables=deal(range(n),g)
        sizes=list(map(len,tables))
        assert sorted(sum(tables,[]))==list(range(n))
        assert min(sizes)>=4 and max(sizes)<=7 and max(sizes)-min(sizes)<=1
        if n in (8,9,17,24):assert sizes=={8:[4,4],9:[5,4],17:[6,6,5],24:[6]*4}[n]

def test_cup():
    r=Room('cup')
    for n in range(8):r.add(str(n)).ws=True
    start(r)
    for match in [1,2,3]:
        if match>1:
            assert r.phase=='SEATING'
            advance(r,r.epoch)
        assert r.match==match and len(r.tables)==2
        while r.phase!='REVEAL':
            for t in r.tables:
                seats=[snapshot(r,r.players[i]) for i in t.ids]
                assert sum(s['you']['role']=='saboteur' for s in seats)==1
                assert all({p['id'] for p in s['table']['players']}==set(t.ids) for s in seats)
            advance(r,r.epoch)
        advance(r,r.epoch)
    assert r.phase=='FINAL'
    assert sum(p.times for p in r.players.values())==6
    assert sum(p.total for p in r.players.values())==360

def test_ranks_and_weight():
    g=random.Random(10)
    r=Room('cup')
    a,b,c=[r.add(i) for i in 'BAC']
    a.times=3
    a.bonuses=b.bonuses=1
    assert [p['rank'] for p in standings(r.players.values())]==[1,1,3]
    assert standings(r.players.values())[0]['name']=='A'
    assert 170<sum(choose([a.id,b.id],r.players,g)==a.id for _ in range(1000))<240
