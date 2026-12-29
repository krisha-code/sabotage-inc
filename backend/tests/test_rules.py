import random,pytest
from backend.app.rules import *
from backend.app.config import MEMOS

def test_orders():
    rng=random.Random(10)
    for memo in [None,*MEMOS]:
        for _ in range(1000):
            o=order('Print',memo,rng)
            assert faults(o,'Print',memo) in (0,1)
            if not faults(o,'Print',memo):
                o['quantity']=o['limit']
                assert answer(o,'Print',memo)=='approve'
                o['signed']=False
                assert answer(o,'Print',memo)=='return'
    for n in range(4,9):
        prev=None
        for _ in range(100):
            desks=split(range(n),prev,rng)
            assert abs(len(desks['Print'])-len(desks['Dispatch']))<=1
            assert not prev or all(set(g)!=set(desks['Print']) for g in prev.values())
            assert n<=5 or jam(n,rng)==None
            prev=desks

def test_fixture():
    ids='Krish Priya Dev Noor Asha Kabir'.split()
    results=[]
    for group,wrong,backup in [([0,1,2],1,'Dispatch'),([1,2,5],0,'Dispatch'),([0,2,3],1,'Print')]:
        desks={'Print':[ids[i] for i in group],'Dispatch':[i for j,i in enumerate(ids) if j not in group]}
        subs={i:dict(stamp='return' if j==wrong else 'approve',backup=backup) for j,i in enumerate(ids)}
        results.append(resolve(desks,dict.fromkeys(ids,'approve'),subs,'Print',None)['delivered'])
    assert results==[False,True,False]
    out=scores(ids,'Priya',sum(results),dict(zip(ids,'Priya Krish Priya Krish Priya Dev'.split())))
    assert out['mission']=='saboteur' and out['accused']=='Priya'
    assert sorted(out['tally'].values(),reverse=True)[:3]==[3,2,1]
    assert [x['total'] for x in out['points'].values()]==[60,40,60,20,60,20]
    assert ballot(range(4),{0:1,1:0,2:1,3:0})[1] is None
    with pytest.raises(ValueError):ballot(ids,{'Dev':'Dev'})
    assert not any(v['bonus'] for v in scores(ids,'Dev',0,{})['points'].values())


@pytest.mark.parametrize('memo,change',[
    ('NO_SUNDAY',dict(day='Sun')),
    ('EVEN_BATCH',dict(batch=3)),
    ('OWN_DESK',dict(reference='DS-002'))])
def test_memo(memo,change):
    o=dict(day='Tue',batch=2,signed=True,quantity=10,limit=10,reference='PR-001')
    assert answer(o,'Print',memo)=='approve'
    assert answer(o|change,'Print',memo)=='return'
    assert answer(o|change,'Print',None)=='approve'

def test_backup():
    desks=dict(Print=[1,2],Dispatch=[3,4])
    a=dict.fromkeys(range(1,5),'approve')
    s={i:dict(stamp='approve',backup='Print' if i<3 else 'Dispatch') for i in a}
    assert resolve(desks,a,s,'Print',None)['delivered']
    s[1]['stamp']='return'
    assert resolve(desks,a,s,'Print',None)['fixed']
    assert resolve(desks,a,s,'Print',None)['delivered']
    assert not resolve(desks,a,s,'Dispatch',None)['delivered']
    assert not resolve(desks,a,s,'Print','Print')['delivered']
    s.pop(2)
    result=resolve(desks,a,s,'Print',None)
    assert not result['delivered'] and result['missed']==1 and result['backup']=='Dispatch'
    assert resolve(desks,a,{},'Print',None)['byLot']
