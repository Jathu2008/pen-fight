# Pentémon balance results

**2,160 completed eight-player matches** from 2,160 attempts. 0 incomplete or invalid results were excluded. An equal share of wins is 12.5% per seat. These results describe CPU play under this ruleset.

Each power appeared 576 times, with 192 starts per difficulty. The three highest win rates were Time Turner (22.0%), Phoenix Rebirth (20.5%), Dimension Break (19.8%). The lowest was Soul Stealer (6.1%).

The top three powers all offer a second chance. Compare how often their rescues trigger with how often CPUs spend active powers before elimination. A follow-up experiment could hold the rules fixed and vary when CPUs use active powers. This batch alone cannot separate power strength from CPU strategy.

## Match length and simulation cost

| Difficulty | Completed | Mean rounds | Median ticks | Median wall time per match |
|---|---:|---:|---:|---:|
| Easy | 720 | 4.32 | 1,155 | 5.69 s |
| Medium | 720 | 4.14 | 1,148 | 7.70 s |
| Hard | 720 | 4.22 | 1,179 | 10.47 s |

The headless Node 24 runner uses six concurrent processes on a shared Linux host. Wall times include CPU contention, setup, decisions and physics. They cannot predict a phone’s frame rate or delay per move. See [planner measurements](performance.md).

## Equipped power results

A seat counts as activated when its original power records its first cast, including a block or revival. The denominator includes seats eliminated before use. A cast can fail to hit. Passive resistance or mass alone does not count. Intervals use 95% Wilson limits, without adjustment for multiple comparisons or shared lineups. Small differences are uncertain.

| Power | Games | Wins | Win rate | 95% interval | Activated | Activation rate | 95% interval | Easy wins % | Medium wins % | Hard wins % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Time Turner | 576 | 127 | 22.0% | 18.9–25.6% | 421 | 73.1% | 69.3–76.6% | 19.8% | 27.6% | 18.8% |
| Phoenix Rebirth | 576 | 118 | 20.5% | 17.4–24.0% | 429 | 74.5% | 70.8–77.9% | 22.4% | 18.2% | 20.8% |
| Dimension Break | 576 | 114 | 19.8% | 16.7–23.2% | 297 | 51.6% | 47.5–55.6% | 16.7% | 25.5% | 17.2% |
| Pandora’s Box | 576 | 96 | 16.7% | 13.8–19.9% | 177 | 30.7% | 27.1–34.6% | 15.6% | 17.2% | 17.2% |
| Blackhole | 576 | 94 | 16.3% | 13.5–19.6% | 259 | 45.0% | 40.9–49.0% | 16.1% | 16.7% | 16.1% |
| Anchor | 576 | 92 | 16.0% | 13.2–19.2% | 135 | 23.4% | 20.2–27.1% | 18.2% | 14.1% | 15.6% |
| Iron Shield | 576 | 91 | 15.8% | 13.0–19.0% | 131 | 22.7% | 19.5–26.3% | 17.7% | 16.1% | 13.5% |
| Invisible | 576 | 88 | 15.3% | 12.6–18.4% | 151 | 26.2% | 22.8–30.0% | 19.3% | 15.6% | 10.9% |
| Borrowed Time | 576 | 86 | 14.9% | 12.3–18.1% | 195 | 33.9% | 30.1–37.8% | 8.9% | 17.7% | 18.2% |
| Absolute Infinity | 576 | 79 | 13.7% | 11.1–16.8% | 155 | 26.9% | 23.4–30.7% | 12.5% | 12.0% | 16.7% |
| Thunder Crush | 576 | 78 | 13.5% | 11.0–16.6% | 175 | 30.4% | 26.8–34.3% | 14.1% | 12.5% | 14.1% |
| Melter | 576 | 74 | 12.8% | 10.4–15.8% | 180 | 31.2% | 27.6–35.1% | 13.0% | 7.8% | 17.7% |
| Telesoul | 576 | 73 | 12.7% | 10.2–15.6% | 177 | 30.7% | 27.1–34.6% | 12.5% | 14.1% | 11.5% |
| Hypnosis | 576 | 72 | 12.5% | 10.0–15.5% | 163 | 28.3% | 24.8–32.1% | 9.4% | 13.5% | 14.6% |
| Ring Stealer | 576 | 72 | 12.5% | 10.0–15.5% | 149 | 25.9% | 22.5–29.6% | 12.0% | 11.5% | 14.1% |
| Polarity | 576 | 63 | 10.9% | 8.6–13.7% | 312 | 54.2% | 50.1–58.2% | 13.5% | 6.2% | 13.0% |
| Thunder Burst | 576 | 62 | 10.8% | 8.5–13.6% | 262 | 45.5% | 41.5–49.6% | 8.9% | 12.5% | 10.9% |
| Collaboration | 576 | 61 | 10.6% | 8.3–13.4% | 157 | 27.3% | 23.8–31.0% | 10.9% | 12.5% | 8.3% |
| Sleeper | 576 | 61 | 10.6% | 8.3–13.4% | 322 | 55.9% | 51.8–59.9% | 10.4% | 12.0% | 9.4% |
| Zero Gravity | 576 | 60 | 10.4% | 8.2–13.2% | 101 | 17.5% | 14.6–20.9% | 10.9% | 9.9% | 10.4% |
| Puppet Strings | 576 | 58 | 10.1% | 7.9–12.8% | 153 | 26.6% | 23.1–30.3% | 11.5% | 7.8% | 10.9% |
| Freezer | 576 | 57 | 9.9% | 7.7–12.6% | 161 | 28.0% | 24.4–31.8% | 8.3% | 12.0% | 9.4% |
| Temporal Rewind | 576 | 56 | 9.7% | 7.6–12.4% | 156 | 27.1% | 23.6–30.9% | 10.4% | 10.9% | 7.8% |
| Silencer | 576 | 56 | 9.7% | 7.6–12.4% | 186 | 32.3% | 28.6–36.2% | 10.9% | 8.3% | 9.9% |
| Head Stealer | 576 | 49 | 8.5% | 6.5–11.1% | 143 | 24.8% | 21.5–28.5% | 6.2% | 7.8% | 11.5% |
| Russian Roulette | 576 | 49 | 8.5% | 6.5–11.1% | 158 | 27.4% | 23.9–31.2% | 12.0% | 7.3% | 6.2% |
| Berserker | 576 | 47 | 8.2% | 6.2–10.7% | 193 | 33.5% | 29.8–37.5% | 6.8% | 8.9% | 8.9% |
| Memory Erasure | 576 | 46 | 8.0% | 6.0–10.5% | 214 | 37.2% | 33.3–41.2% | 7.3% | 6.2% | 10.4% |
| Reaper’s Contract | 576 | 46 | 8.0% | 6.0–10.5% | 176 | 30.6% | 26.9–34.4% | 10.4% | 6.8% | 6.8% |
| Soul Stealer | 576 | 35 | 6.1% | 4.4–8.3% | 178 | 30.9% | 27.3–34.8% | 8.3% | 5.7% | 4.2% |

## Matchups

[All 435 power pairs](matchups.csv) show shared appearances, wins by each power, and wins by the other six. The last columns condition on either member winning. These are eight-way encounters. Other seats, turn order and personalities can explain apparent advantages, especially for rare pairs.

| Pair | Shared games | First wins | Second wins | Another wins |
|---|---:|---:|---:|---:|
| Freezer / Telesoul | 164 | 17 | 18 | 129 |
| Iron Shield / Telesoul | 163 | 28 | 10 | 125 |
| Temporal Rewind / Ring Stealer | 162 | 18 | 18 | 126 |
| Collaboration / Russian Roulette | 161 | 23 | 11 | 127 |
| Berserker / Thunder Burst | 160 | 14 | 21 | 125 |

## Reproduction

Use [rate.mjs](../tests/rate.mjs) and [report.py](../tests/report.py) from the repository root. Each block of 30 matches per difficulty rotates every power through each starting-order position once. Pen models rotate separately. Desks cycle across all 12 themes. The harness seeds setup, uses standard search budgets and advances the fixed-step game with drawing and audio disabled. A valid game ends with eight finite poses, at most one survivor and one winner, including the simultaneous-elimination ruling.

```sh
mkdir -p runs
for i in 0 1 2 3 4 5; do
  node tests/rate.mjs "$i" 6 > "runs/$i.jsonl" &
done
wait
python3 tests/report.py runs/*.jsonl
```
