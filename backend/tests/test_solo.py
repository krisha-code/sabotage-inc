from backend.app.engine import *
from backend.app.rooms import Room
from backend.app.views import snapshot
import pytest

@pytest.mark.parametrize('role',['crew','saboteur'])
def test_solo(role):
    r=Room('solo')
    p=r.add('You')
    p.ws=True
    for n in range(3):r.add(str(n),True)
    r.role=role
    start(r)
    assert snapshot(r,p)['you']['role']==role
    while r.phase!='REVEAL':action(r,p,dict(type='SKIP'))
    t=r.tables[0]
    assert len(t.votes)==3 and all(rep['missed']==1 for rep in t.reports)
    assert len(snapshot(r,p)['reveal']['replay'])==3
