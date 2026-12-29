from collections import Counter
from .config import JAM

DESKS=('Print','Dispatch')
DAYS=('Mon','Tue','Wed','Thu','Fri','Sat','Sun')
def split(ids,previous,rng):
    ids=list(ids)
    while True:
        rng.shuffle(ids)
        n=len(ids)//2+(len(ids)%2)*rng.randrange(2)
        if not previous or all(set(ids[:n])!=set(group) for group in previous.values()):
            return dict(Print=ids[:n],Dispatch=ids[n:])

def faults(o,desk,memo):
    extra={'NO_SUNDAY':o['day']=='Sun','EVEN_BATCH':o['batch']%2==1,
           'OWN_DESK':not o['reference'].startswith('PR' if desk=='Print' else 'DS')}
    return (not o['signed'])+(o['quantity']>o['limit'])+extra.get(memo,False)

def answer(o,desk,memo):
    return 'return' if faults(o,desk,memo) else 'approve'

def order(desk,memo,rng):
    fail=rng.choice(['signature','quantity']+(['memo'] if memo else [])) if rng.random()<.5 else None
    limit=rng.choice([10,20,30,50])
    quantity=limit+rng.randint(1,5) if fail=='quantity' else limit if rng.random()<.3 else rng.randint(1,limit-1)
    day=rng.choice(DAYS)
    batch=rng.randint(1,99)
    code=rng.choice(['PR','DS'])
    if memo=='NO_SUNDAY':day='Sun' if fail=='memo' else rng.choice(DAYS[:-1])
    if memo=='EVEN_BATCH':batch=rng.randint(1,49)*2-int(fail=='memo')
    if memo=='OWN_DESK':code='PR' if (desk=='Print')!=(fail=='memo') else 'DS'
    return dict(reference=f'{code}-{rng.randrange(1000):03}',signed=fail!='signature',quantity=quantity,limit=limit,day=day,batch=batch)

def jam(n,rng):
    return rng.choice(DESKS) if n in (4,5) and rng.random()<JAM else None

def resolve(desks,answers,subs,lot,paper):
    votes=Counter(v['backup'] for v in subs.values())
    tied=votes['Print']==votes['Dispatch']
    backup=lot if tied else max(DESKS,key=lambda d:votes[d])
    mistakes={d:sum(subs.get(i,{}).get('stamp')!=answers[i] for i in ids)+int(paper==d) for d,ids in desks.items()}
    fixed=mistakes[backup]>0
    return dict(desks=desks,mistakes=mistakes,backup=backup,byLot=tied,fixed=fixed,
                missed=len(answers)-len(subs),delivered=sum(mistakes.values())==int(fixed))

def ballot(ids,votes):
    if any(k==v or k not in ids or v not in ids for k,v in votes.items()):raise ValueError('Invalid vote.')
    tally={i:list(votes.values()).count(i) for i in ids}
    top=[i for i,n in tally.items() if n==max(tally.values())]
    return tally,top[0] if len(top)==1 and votes else None

def scores(ids,sab,delivered,votes):
    tally,accused=ballot(ids,votes)
    points={}
    for i in ids:
        base=20*(3-delivered if i==sab else delivered)
        bonus=40*int((i in votes and accused!=i) if i==sab else votes.get(i)==sab)
        points[i]=dict(base=base,bonus=bonus,total=base+bonus)
    return dict(tally=tally,accused=accused,points=points,saboteur=sab,delivered=delivered,mission='crew' if delivered>=2 else 'saboteur')
