# A five-minute walkthrough

## Before the meeting

Open [the office](https://sabotage-inc.onrender.com) a minute early. Have four people join one Casual room on separate devices or browser profiles. Use aliases. Don’t open two tabs in one profile for different players. Start the clock when all four seats are connected.

| Time | What to do | What to explain |
| --- | --- | --- |
| 0:00–0:40 | Start. Hold the envelope, release it, then compare two review screens side by side. Keep badges covered. | Both seats have the same controls and clock. Each receives only its own order. |
| 0:40–1:25 | In a demonstration round agree to send backup to Print. Have one Print player deliberately choose the incorrect stamp. Everyone else files correctly. | The report counts mistakes before backup. A single protected mistake is repaired. |
| 1:25–2:10 | Keep backup at Print. This time demonstrate a mistake at Dispatch. Compare both reports. | The reviewer can’t switch desks. A mistake at Dispatch delays this shipment. With four players an extra paper jam can change either example. Check the replay afterward. |
| 2:10–3:30 | Play shift three, place a sticky, mark a private suspicion and confirm a ballot. Open carbon replay. | Sticky notes are public. A ballot stays private. A tie accuses nobody. Read one player’s shipment points and bonus separately. |
| 3:30–4:15 | Show the deterministic six-seat fixture in `backend/tests/test_rules.py`. | One delivery gives Krish 20. His vote for Priya adds 40. Priya receives 40 for two delays and zero for escape because she was accused. |
| 4:15–5:00 | Open `tournament.py`. Walk through nine shuffled IDs dealt alternately. | The tables get five and four. At 160 each, two bonuses beat one. Equal bonuses share rank, then names sort alphabetically. Two firsts leave third place next. |

If nobody else is available, select **Try it alone**, choose a role, and use **Skip wait**. Expand X-ray during review to inspect the last personal snapshot. Use the fixture for controlled outcomes. Solo bots and jams are random.

## Code map

* `backend/app/rules.py` creates orders and resolves stamps. Follow `resolve` from desk counts to the one possible repair. `scores` separates shipment points and the bonus.
* `backend/app/views.py` builds a new response per seat. Search for the REVEAL branch to see where the saboteur’s replay first becomes public.
* `backend/app/engine.py` handles accepted actions and phase transitions. Each table has its own orders, reports and ballots. The room has one epoch and deadline.
* `backend/app/main.py` accepts HTTP and WebSocket traffic. A room lock serializes changes. Per-connection queues let slow phones fall behind without stopping the timer.
* `backend/app/tournament.py` deals seats, discounts repeat saboteurs, ranks scores and finds award ties.
* `frontend/src/Game.tsx` renders the current phase. `Social.tsx` keeps notebook marks in the current browser tab. `net/useRoom.ts` reconnects and discards old revisions.

## Ten interview questions

1. **Why one backup?** It gives players a shared decision with a cost. Protecting Print leaves Dispatch exposed.
2. **Can someone inspect the page to find the saboteur?** Their own role is on their device. Other roles stay on the server until reveal. People can still share their screens or collude.
3. **What if a player files twice?** A new request replaces their previous submission before the deadline. Reusing a recent request ID returns the cached reply.
4. **What prevents a second score?** The room lock serializes actions. Advancing changes the epoch, so stale advances cannot score the same vote phase again.
5. **What does refresh restore?** The room-scoped cookie identifies a seat. The new socket replaces the previous one and receives the saved submission and the original deadline. Unfiled choices can be lost.
6. **Why add paper jams?** Small rosters make repeated mistakes unusually informative. Jams introduce ambiguity and are disclosed in replay.
7. **How do bots avoid cheating?** Their decision function takes a personal snapshot and optional random source. It has no room parameter. It scores repeated exposure to desk mistakes.
8. **What happens when someone leaves?** A missed filing costs one mistake. At review close, fewer than four recently present players at any table voids the entire match. Explicit withdrawal removes the player from subsequent deals.
9. **Can this horizontally scale?** Not as written. Multiple processes would disagree about rooms. Scaling needs shared state, ordered events, a single owner per room and inter-worker delivery.
10. **Is it balanced?** The simulation tests a particular bot strategy. Eight-player tables favored the saboteur more than the reference. I would collect consented, anonymous playtest outcomes before changing the rules.
