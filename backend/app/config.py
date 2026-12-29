import os
SCALE=float(os.getenv("TIME_SCALE","1"))
DURATION=dict(BRIEFING=12,DESK_TALK=15,REVIEW=20,REPORT=10,INVESTIGATION=30,VOTE=15,REVEAL=15,SEATING=30)
LOCAL=os.getenv('LOCAL_DEV')=='1'
ORIGIN=os.getenv('ORIGIN','').rstrip('/')
JAM=.15
MEMOS=dict(NO_SUNDAY='No Sunday deliveries.',EVEN_BATCH='Even batch numbers only.',OWN_DESK='Only orders with your desk’s code.')
