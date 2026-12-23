"""Aggregate complete simulation shards; do not silently drop failures."""
import json,sys,collections,math
from pathlib import Path
files=[Path(p) for p in sys.argv[1:]]
records=[json.loads(line) for f in files for line in f.read_text().splitlines() if line.strip()]
ids=[r['i'] for r in records]
if len(ids)!=len(set(ids)):raise ValueError('duplicate match indices')
expected=48 if len(records)<=48 else 792
if len(records)!=expected:raise ValueError(f'Expected {expected} matches, found {len(records)}')
valid=[r for r in records if r['ok'] and not r['draw']]
def ranks(rows,key):
 d=collections.defaultdict(lambda:[0,0,0.,0])
 for r in rows:
  for p in r['rows']:
   t=d[p[key]];t[0]+=1;t[1]+=p['win'];t[2]+=(2 if r['mode'].startswith('team') else 1)/r['n'];t[3]+=p['kos']
 return [{'id':k,'starts':n,'wins':w,'win_rate':round(w/n,4),'expected_wins':round(e,3),'win_index':round(w/e,3),'knockouts':kos} for k,(n,w,e,kos) in sorted(d.items(),key=lambda it:-it[1][1]/it[1][2])]
classic=[r for r in valid if r['mode']=='classic']
team=[r for r in valid if r['mode'].startswith('team')]
chaos=[r for r in valid if r['mode']=='chaos']
exposures=collections.defaultdict(lambda:[0,0])
for r in chaos:
 winners={p['id'] for p in r['rows'] if p['win']}
 for rr in r['rounds']:
  for id,k in rr['rows']:
   if k:exposures[k][0]+=1;exposures[k][1]+=id in winners
result={'attempted':len(records),'completed':sum(r['ok'] for r in records),'draws':sum(r['ok'] and r['draw'] for r in records),'invalid':[{'i':r['i'],'error':r['error'],'round':r['round'],'ticks':r['ticks']} for r in records if not r['ok']], 'classic_powers':ranks(classic,'power'),'team_powers':ranks(team,'power'),'traits_all':ranks(valid,'model'),'traits_classic':ranks(classic,'model'),'chaos_round_exposures':dict(exposures),'mode_counts':dict(collections.Counter(r['mode'] for r in records))}
print(json.dumps(result,indent=2))
if result['invalid']:sys.exit(1)
