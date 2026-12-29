import pytest
from backend.app.engine import *
from backend.app.rooms import Room
from backend.app.views import snapshot

def play(n=4,mode='casual'):
    r=Room(mode)
    for i in range(n):r.add(str(i)).ws=True
    start(r)
    return r

def test_match():
    r=play()
    t=r.tables[0]
    for shift in range(1,4):
        if shift==1:advance(r,r.epoch)
        assert r.phase=='DESK_TALK'
        for p in r.players.values():action(r,p,dict(type='SET_READY'))
        assert r.phase=='REVIEW'
        for p in r.players.values():
            s=snapshot(r,p)
            assert s['you']['order']==t.orders[p.id] and not s['reveal']
            action(r,p,dict(type='SUBMIT_REVIEW',match=1,shift=shift,backup='Print',stamp=t.answers[p.id]))
        old=r.epoch
        assert advance(r,old) and not advance(r,old)
        assert len(t.reports)==shift and t.reports[-1]['missed']==0
        advance(r,r.epoch)
    advance(r,r.epoch)
    assert r.phase=='VOTE'
    with pytest.raises(ValueError):action(r,p,dict(type='VOTE_SUSPECT',match=1,targetId=p.id))
    advance(r,r.epoch)
    assert r.phase=='REVEAL'
    assert snapshot(r,p)['reveal']['points']['total']==p.total
    advance(r,r.epoch)
    action(r,r.players[r.host],dict(type='PLAY_AGAIN'))
    assert r.match==2 and r.phase=='BRIEFING'
