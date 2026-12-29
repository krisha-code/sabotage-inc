from random import SystemRandom
from .rules import answer
from .config import MEMOS

def decide(view,rng=None):
    rng=rng or SystemRandom()
    room,t,y=view['room'],view['table'],view['you']
    me=y['id']
    scores={p['id']:rng.random()*.1 for p in t['players'] if p['id']!=me}
    for report in t['reports']:
        for desk,ids in report['desks'].items():
            for i in ids:
                if i in scores:scores[i]+=int(report['mistakes'][desk]>0)
    suspect=max(scores,key=scores.get)
    phase=room['phase']
    if phase=='REVIEW':
        desk=next(d for d,ids in t['desks'].items() if me in ids)
        memo=next((k for k,v in MEMOS.items() if v==t['memo']),None)
        stamp=answer(y['order'],desk,memo)
        sab=y['role']=='saboteur'
        if rng.random()<(.67 if sab else .08):stamp='return' if stamp=='approve' else 'approve'
        backup=next(d for d,ids in t['desks'].items() if (me not in ids if sab else suspect in ids))
        return [dict(type='SUBMIT_REVIEW',stamp=stamp,backup=backup,match=room['match'],shift=room['shift'])]
    if phase=='VOTE':return [dict(type='VOTE_SUSPECT',match=room['match'],targetId=suspect)]
    if phase in ('DESK_TALK','INVESTIGATION'):
        return [dict(type='SET_STICKY',targetId=suspect),dict(type='SET_READY')]
    return []
