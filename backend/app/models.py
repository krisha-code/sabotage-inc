from pydantic import BaseModel,ConfigDict,field_validator
from typing import Literal
import unicodedata

class Join(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name:str
    @field_validator('name')
    @classmethod
    def clean(cls,v):
        v=unicodedata.normalize('NFKC',v).strip()
        if not 1<=len(v)<=16 or any(unicodedata.category(c) in ('Cc','Cf','Cs') for c in v):
            raise ValueError('Use 1 to 16 visible characters.')
        return v

class Create(Join):
    mode:Literal['casual','cup']

class Demo(Join):
    role:Literal['random','crew','saboteur']
