from . import rules,tournament
from .rooms import rng,now
from .config import MEMOS,SCALE,DURATION

class Table:
    def __init__(self,ids,sab):
        self.ids,self.sab=ids,sab
        self.reports,self.replay=[],[]
        self.votes,self.stickies={},{}
        self.desks=self.result=None
        self.memos=[None]+rng.sample(list(MEMOS),2)
        self.prepare(1)

    def prepare(self,n):
        self.desks=rules.split(self.ids,self.desks,rng)
        self.desk={i:d for d,group in self.desks.items() for i in group}
        self.memo=self.memos[n-1]
        self.orders={i:rules.order(d,self.memo,rng) for i,d in self.desk.items()}
        self.answers={i:rules.answer(o,self.desk[i],self.memo) for i,o in self.orders.items()}
        self.subs={}
        self.lot=rng.choice(rules.DESKS)
        self.jam=rules.jam(len(self.ids),rng)

    def report(self):
        self.reports.append(rules.resolve(self.desks,self.answers,self.subs,self.lot,self.jam))
        self.replay.append(dict(order=self.orders[self.sab],stamp=self.subs.get(self.sab,{}).get('stamp'),
            correct=self.answers[self.sab],jam=self.jam,desk=self.desk[self.sab],memo=MEMOS.get(self.memo),
            ordinary=sum(i!=self.sab and v['stamp']!=self.answers[i] for i,v in self.subs.items())))

    def score(self,r):
        count=sum(x['delivered'] for x in self.reports)
        self.result=rules.scores(self.ids,self.sab,count,self.votes)
        for i,line in self.result['points'].items():
            p=r.players[i]
            p.total+=line['total']
            p.bonuses+=bool(line['bonus'])
            p.times+=i==self.sab
            p.correct+=self.votes.get(i)==self.sab
            p.escapes+=i==self.sab and self.result['accused']!=i
            p.launches+=count if i!=self.sab else 0

def phase(r,name):
    r.phase=name
    r.epoch+=1
    r.ready.clear()
    r.deadline=now()+DURATION[name]*SCALE if name in DURATION else None
    r.pending={p.id:now()+rng.uniform(3,10)*SCALE for p in r.players.values() if p.bot and name in ('DESK_TALK','REVIEW','INVESTIGATION','VOTE')}
    r.active=now()
    r.wake.set()

def active(r):return [p.id for p in r.players.values() if not p.withdrawn]
def seat(r):
    ids=active(r)
    r.tables=[Table(group,tournament.choose(group,r.players,rng)) for group in tournament.deal(ids,rng)] if r.mode=='cup' else [Table(ids,rng.choice(ids))]

def start(r,replay=False):
    ids=active(r)
    if len(ids)<4 or r.mode!='solo' and not all(r.players[i].online for i in ids):raise ValueError('Wait for everyone to reconnect.')
    r.match+=int(not replay)
    r.shift=1
    seat(r)
    if r.mode=='solo':
        if r.role=='crew':r.tables[0].sab=rng.choice([i for i in ids if i!=r.host])
        if r.role=='saboteur':r.tables[0].sab=r.host
    phase(r,'BRIEFING')

def advance(r,epoch):
    if epoch!=r.epoch:return False
    name=r.phase
    if name=='BRIEFING':phase(r,'DESK_TALK')
    elif name=='DESK_TALK':phase(r,'REVIEW')
    elif name=='REVIEW':
        if any(sum(r.players[i].online or (not r.players[i].withdrawn and now()-r.players[i].last<=45) for i in t.ids)<4 for t in r.tables):
            phase(r,'VOID')
        else:
            for t in r.tables:t.report()
            phase(r,'REPORT')
    elif name=='REPORT':
        if r.shift==3:phase(r,'INVESTIGATION')
        else:
            r.shift+=1
            for t in r.tables:t.prepare(r.shift)
            phase(r,'DESK_TALK')
    elif name=='INVESTIGATION':phase(r,'VOTE')
    elif name=='VOTE':
        for t in r.tables:t.score(r)
        phase(r,'REVEAL')
    elif name=='SEATING':
        if len(active(r))<4:phase(r,'VOID')
        else:
            if set(active(r))!={i for t in r.tables for i in t.ids}:seat(r)
            phase(r,'BRIEFING')
    elif name=='REVEAL' and r.mode=='cup':
        if r.match==3:phase(r,'FINAL')
        else:
            r.match+=1
            r.shift=1
            if len(active(r))<4:phase(r,'VOID')
            else:
                seat(r)
                phase(r,'SEATING')
    elif name=='REVEAL':
        r.deadline=None
        r.epoch+=1
    else:return False
    return True

def run_bots(r,force=False):
    from .bots import decide
    from .views import snapshot
    epoch=r.epoch
    changed=False
    for i,due in list(getattr(r,'pending',{}).items()):
        if epoch!=r.epoch:break
        if force or due<=now():
            del r.pending[i]
            p=r.players[i]
            for d in decide(snapshot(r,p)):action(r,p,d)
            changed=True
    return changed

def action(r,p,d):
    kind=d['type']
    i=p.id
    if r.deadline and now()>=r.deadline:raise ValueError('Time’s up.')
    if kind=='SKIP' and r.mode=='solo' and r.deadline:
        epoch=r.epoch
        run_bots(r,True)
        advance(r,epoch)
        return
    if kind=='LEAVE':
        p.withdrawn=True
        if r.phase=='SEATING' and len(active(r))>=4:seat(r)
        r.transfer()
        return
    if i==r.host:
        if kind=='FINISH_SERIES' and r.mode=='cup' and len(active(r))<4 and r.phase=='VOID':return phase(r,'FINAL')
        if kind=='START' and r.phase=='LOBBY':return start(r)
        if kind=='PLAY_AGAIN' and r.phase=='REVEAL' and not r.deadline:return start(r)
        if kind=='REPLAY_VOIDED' and r.phase=='VOID':return start(r,True)
    t=next((a for a in r.tables if i in a.ids),None)
    if not t:raise ValueError('No active table.')
    target=d.get('targetId')
    if kind=='SET_STICKY' and r.phase in ('DESK_TALK','INVESTIGATION') and target!=i and (target is None or target in t.ids):
        if target:t.stickies[i]=target
        else:t.stickies.pop(i,None)
        return
    if r.phase in ('DESK_TALK','INVESTIGATION') and kind=='SET_READY' and r.mode!='cup':
        r.ready.add(i)
        if all(not r.players[x].online or x in r.ready for x in t.ids):advance(r,r.epoch)
        return
    if kind=='SUBMIT_REVIEW' and r.phase=='REVIEW' and d.get('match')==r.match and d.get('shift')==r.shift:
        if d.get('stamp') not in ('approve','return') or d.get('backup') not in rules.DESKS:raise ValueError('Choose a stamp and backup.')
        t.subs[i]=dict(stamp=d['stamp'],backup=d['backup'])
        if r.mode!='cup' and len(t.subs)==len(t.ids):r.deadline=min(r.deadline,now()+3*SCALE)
        return
    if kind=='VOTE_SUSPECT' and r.phase=='VOTE' and d.get('match')==r.match and target in t.ids and target!=i:
        t.votes[i]=target
        return
    raise ValueError('Invalid choice or phase.')
