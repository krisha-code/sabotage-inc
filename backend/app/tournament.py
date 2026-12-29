from math import ceil

def deal(ids,rng):
    ids=list(ids)
    rng.shuffle(ids)
    n=1 if len(ids)<8 else max(2,ceil(len(ids)/6))
    return [ids[i::n] for i in range(n)]

def choose(ids,players,rng):
    return rng.choices(ids,weights=[1/(1+players[i].times) for i in ids])[0]

def standings(players):
    result=[]
    prior=None
    for j,p in enumerate(sorted(players,key=lambda p:(-p.total,-p.bonuses,p.name.casefold())),1):
        if prior!=(p.total,p.bonuses):rank=j
        prior=p.total,p.bonuses
        result.append(dict(rank=rank,name=p.name,total=p.total,bonuses=p.bonuses,withdrawn=p.withdrawn))
    return result

def awards(players):
    result={}
    for label,attr in [('Sharpest eye','correct'),('Best cover','escapes'),('Most launches','launches')]:
        best=max(getattr(p,attr) for p in players)
        result[label]=sorted(p.name for p in players if best and getattr(p,attr)==best)
    return result
