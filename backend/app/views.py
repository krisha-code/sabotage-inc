from .rooms import now
from .config import DURATION,SCALE

def public(p):
    return dict(id=p.id,name=p.name,bot=p.bot,online=p.online,withdrawn=p.withdrawn)

def snapshot(r,p):
    data=dict(type='SNAPSHOT',revision=r.rev,serverNow=now()*1000,
        room=dict(code=r.code,mode=r.mode,phase=r.phase,duration=DURATION.get(r.phase,0)*SCALE*1000,deadline=r.deadline and r.deadline*1000,
            match=r.match,matchCount=3 if r.mode=='cup' else 1,shift=r.shift,playerCount=len(r.players)),
        you=dict(id=p.id,name=p.name,isHost=p.id==r.host,tableNo=1,role=None,order=None,submission=None,vote=None),
        table=dict(players=list(map(public,r.players.values())),desks=None,memo=None,filedCount=0,stickies=[],reports=[]),
        reveal=None,standings=None)

    t=next((t for t in r.tables if p.id in t.ids),None)
    if t:
        i=p.id
        data['you'].update(role='saboteur' if i==t.sab else 'crew',tableNo=r.tables.index(t)+1,
            order=t.orders[i] if r.phase=='REVIEW' else None,submission=t.subs.get(i) if r.phase=='REVIEW' else None,
            vote=t.votes.get(i) if r.phase=='VOTE' else None,ready=i in r.ready,missed=r.phase=='REPORT' and i not in t.subs)
        from .config import MEMOS
        data['table'].update(players=[public(r.players[x]) for x in t.ids],desks=t.desks,memo=MEMOS.get(t.memo),
            stickies=[dict(source=a,target=b) for a,b in t.stickies.items()],filedCount=len(t.subs),reports=t.reports)
        if r.phase=='REVEAL':
            data['reveal']={k:t.result[k] for k in ('mission','accused','saboteur','tally','delivered')}
            data['reveal'].update(points=t.result['points'][i],replay=t.replay,total=p.total)
    if r.phase in ('SEATING','FINAL'):
        from .tournament import standings,awards
        data['standings']=standings(r.players.values())
        data['you']['role']=None
        if r.phase=='FINAL':
            data['awards']=awards(r.players.values())
            data['table'].update(players=[],desks=None,reports=[],memo=None,filedCount=0)
    data['room']['playerCount']=sum(not x.withdrawn for x in r.players.values())
    return data
