"""Deterministic simulation using the same bot inputs and shift resolver as play."""
from random import Random
from collections import Counter
import sys
from backend.app import rules,bots
from backend.app.config import MEMOS

def run(n,count,g):
    ids=list(range(n))
    stats=Counter()
    players=[dict(id=i) for i in ids]
    for _ in range(count):
        sab=g.choice(ids)
        desks=None
        reports=[]
        views={}
        for j,memo in enumerate([None]+g.sample(list(MEMOS),2),1):
            desks=rules.split(ids,desks,g)
            answers,subs={},{}
            paper=rules.jam(n,g)
            lot=g.choice(rules.DESKS)
            for d,group in desks.items():
                for i in group:
                    o=rules.order(d,memo,g)
                    answers[i]=rules.answer(o,d,memo)
                    views[i]=dict(room=dict(phase='REVIEW',shift=j,match=1),you=dict(id=i,role='saboteur' if i==sab else 'crew',order=o),
                                  table=dict(players=players,desks=desks,reports=reports,memo=MEMOS.get(memo)))
                    subs[i]=bots.decide(views[i],g)[0]
            rep=rules.resolve(desks,answers,subs,lot,paper)
            stats['clean']+=sum(rep['mistakes'].values())==0
            stats['delivered']+=rep['delivered']
            reports.append(rep)
        votes={}
        for i,v in views.items():
            v['room']['phase']='VOTE'
            votes[i]=bots.decide(v,g)[0]['targetId']
        stats['accused']+=rules.ballot(ids,votes)[1]==sab
        stats['win']+=sum(rep['delivered'] for rep in reports)<2
    return [round(100*stats[k]/count/(3 if k in ('clean','delivered') else 1),1) for k in ('accused','win','clean','delivered')]

if __name__=='__main__':
    g=Random(2026)
    print('Seats | Accused % | Saboteur win % | Clean % | Delivered %')
    for n in range(4,9):print(n,*run(n,int(sys.argv[1]) if len(sys.argv)>1 else 3000,g),sep=' | ',flush=True)
