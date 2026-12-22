"""Read JSONL from tests/rate.mjs. Reject duplicate seeds, incomplete blocks and invalid winners."""
import collections
import csv
import itertools
import json
import math
from pathlib import Path
import statistics
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
dest = root / "docs"
dest.mkdir(exist_ok=True)
names = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {POWER_META as m} from './src/data/powers.js'; console.log(JSON.stringify(m))"
], cwd=root))
tiers = {"hard": "Easy", "expert": "Medium", "grandmaster": "Hard"}
records = sorted(json.loads(line) for f in sys.argv[1:] for line in Path(f).read_text().splitlines() if line)
if not records or len(records) % 90 or [r[0] for r in records] != list(range(len(records))):
    raise ValueError("Expected consecutive unique indices in complete 90-game blocks")

def pct(x, n):
    return f"{100*x/n:.1f}%" if n else "—"

def interval(x, n):
    if not n:
        return "—"
    z = 1.95996398454
    p = x/n
    mid = p + z*z/(2*n)
    delta = z * math.sqrt(p*(1-p)/n + z*z/(4*n*n))
    scale = 100/(1+z*z/n)
    return f"{max(0,mid-delta)*scale:.1f}–{min(100,(mid+delta)*scale):.1f}%"

data = collections.defaultdict(list)
pairs = collections.defaultdict(collections.Counter)
completed = []
invalid = []
for idx, desk, level, rounds, ok, rows, ticks, elapsed in records:
    assert level == list(tiers)[idx%3]
    keys = [row[0] for row in rows]
    assert len(keys) == len(set(keys)) == 8 and set(keys) <= names.keys()
    winners = [row[0] for row in rows if row[3]]
    if not ok or len(winners) != 1:
        invalid.append(idx)
        continue
    completed.append((level, rounds, ticks, elapsed))
    for key, model, style, win, activation, targets, kos in rows:
        assert not activation or 2 <= activation <= rounds
        data[key].append((level, win, bool(activation)))
    for a,b in itertools.combinations(sorted(keys),2):
        pairs[a,b][winners[0]] += 1
assert len(data)==30
with (dest / "matchups.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["Power A","Power B","Meetings","A wins","B wins","Others win","A share of A or B wins","95% Wilson interval"])
    for a,b in itertools.combinations(sorted(names),2):
        c = pairs[a,b]
        n, decisive = sum(c.values()), c[a]+c[b]
        w.writerow([names[a]['name'],names[b]['name'],n,c[a],c[b],n-decisive,pct(c[a],decisive),interval(c[a],decisive)])
count = len(completed)
assert sum(w for v in data.values() for _,w,_ in v) == count
assert sum(sum(c.values()) for c in pairs.values()) == 28*count
lines = []
add = lines.append
add("# Pentémon balance results\n")
add(f"**{count:,} completed eight-player matches** from {len(records):,} attempts. "
    f"{len(invalid)} incomplete or invalid results were excluded. "
    "An equal share of wins is 12.5% per seat. These results describe CPU play under this ruleset.\n")
if invalid:
    add(f"Excluded indices {invalid}.\n")
if count==2160 and not invalid:
    order=sorted(data, key=lambda k: sum(w for t,w,u in data[k]), reverse=True)
    assert all(sum(t==tier for t,w,u in rows)==192 for tier in tiers for rows in data.values())
    def result(k):
        return names[k]["name"]+" ("+pct(sum(w for t,w,u in data[k]),len(data[k]))+")"
    add("Each power appeared 576 times, with 192 starts per difficulty. The three highest win rates were "+", ".join(map(result,order[:3]))+". The lowest was "+result(order[-1])+".\n")
    add("The top three powers all offer a second chance. Compare how often their rescues trigger with how often CPUs spend active powers before elimination. A follow-up experiment could hold the rules fixed and vary when CPUs use active powers. This batch alone cannot separate power strength from CPU strategy.\n")
add("## Match length and simulation cost\n")
add("| Difficulty | Completed | Mean rounds | Median ticks | Median wall time per match |")
add("|---|---:|---:|---:|---:|")
for level,label in tiers.items():
    games=[r for r in completed if r[0]==level]
    add(f"| {label} | {len(games)} | {statistics.mean(r[1] for r in games):.2f} | "
        f"{statistics.median(r[2] for r in games):,.0f} | {statistics.median(r[3] for r in games)/1000:.2f} s |")
add("\nThe headless Node 24 runner uses six concurrent processes on a shared Linux host. Wall times include CPU contention, setup, decisions and physics. They cannot predict a phone’s frame rate or delay per move. See [planner measurements](performance.md).\n")
add("## Equipped power results\n")
add("A seat counts as activated when its original power records its first cast, including a block or revival. The denominator includes seats eliminated before use. A cast can fail to hit. Passive resistance or mass alone does not count. Intervals use 95% Wilson limits, without adjustment for multiple comparisons or shared lineups. Small differences are uncertain.\n")
add("| Power | Games | Wins | Win rate | 95% interval | Activated | Activation rate | 95% interval | Easy wins % | Medium wins % | Hard wins % |")
add("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
def stats(k):
    v=data[k]
    return sum(w for _,w,_ in v),sum(used for _,_,used in v),len(v)
for k in sorted(names,key=lambda k:(-stats(k)[0]/stats(k)[2],k)):
    wins,used,n=stats(k)
    by_tier=[pct(sum(w for t,w,_ in data[k] if t==level),sum(t==level for t,_,_ in data[k])) for level in tiers]
    add(f"| {names[k]['name']} | {n} | {wins} | {pct(wins,n)} | {interval(wins,n)} | {used} | {pct(used,n)} | {interval(used,n)} | "+" | ".join(by_tier)+" |")
add("\n## Matchups\n")
add("[All 435 power pairs](matchups.csv) show shared appearances, wins by each power, and wins by the other six. The last columns condition on either member winning. These are eight-way encounters. Other seats, turn order and personalities can explain apparent advantages, especially for rare pairs.\n")
add("| Pair | Shared games | First wins | Second wins | Another wins |")
add("|---|---:|---:|---:|---:|")
for (a,b),c in sorted(pairs.items(), key=lambda item:(-sum(item[1].values()),item[0]))[:5]:
    n=sum(c.values())
    add(f"| {names[a]['name']} / {names[b]['name']} | {n} | {c[a]} | {c[b]} | {n-c[a]-c[b]} |")
add("\n## Reproduction\n")
add("Use [rate.mjs](../tests/rate.mjs) and [report.py](../tests/report.py) from the repository root. Each block of 30 matches per difficulty rotates every power through each starting-order position once. Pen models rotate separately. Desks cycle across all 12 themes. The harness seeds setup, uses standard search budgets and advances the fixed-step game with drawing and audio disabled. A valid game ends with eight finite poses, at most one survivor and one winner, including the simultaneous-elimination ruling.\n")
add('''```sh
mkdir -p runs
for i in 0 1 2 3 4 5; do
  node tests/rate.mjs "$i" 6 > "runs/$i.jsonl" &
done
wait
python3 tests/report.py runs/*.jsonl
```''')
(dest/"balance.md").write_text("\n".join(lines)+"\n")
print(count,"completed",invalid,"excluded")
