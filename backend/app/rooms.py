import asyncio,secrets,time
from collections import OrderedDict
from dataclasses import dataclass,field

rooms={}
rng=secrets.SystemRandom()
def now():return time.time()

@dataclass
class Player:
    name:str
    bot:bool=False
    id:str=field(default_factory=lambda:secrets.token_hex(8))
    token:str=field(default_factory=lambda:secrets.token_urlsafe(32))
    ws:object=None
    queue:object=None
    last:float=field(default_factory=now)
    since:float=field(default_factory=now)
    withdrawn:bool=False
    replies:dict=field(default_factory=OrderedDict)
    total:int=0
    bonuses:int=0
    escapes:int=0
    correct:int=0
    launches:int=0
    times:int=0
    @property
    def online(self):return not self.withdrawn and (self.bot or self.ws is not None)

class Room:
    def __init__(self,mode):
        while True:
            self.code=''.join(rng.choices('ABCDEFGHJKMNPQRSTUVWXYZ23456789',k=6))
            if self.code not in rooms:break
        self.mode=mode
        self.players={}
        self.host=None
        self.phase='LOBBY'
        self.match=self.shift=self.rev=self.epoch=0
        self.tables=[]
        self.lock=asyncio.Lock()
        self.deadline=None
        self.active=now()
        self.wake=asyncio.Event()
        self.ready=set()
        self.role='random'
    def add(self,name,bot=False):
        p=Player(name,bot)
        self.players[p.id]=p
        self.host=self.host or p.id
        return p
    def transfer(self):
        host=self.players.get(self.host)
        if not host or (not host.online and (host.withdrawn or now()-host.last>=15)):
            eligible=[p for p in self.players.values() if p.online and not p.bot]
            if eligible:
                self.host=min(eligible,key=lambda p:p.since).id
