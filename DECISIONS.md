# Decisions and evidence

## Rules and privacy

* Use one Room and Table engine in all modes. Solo bypasses the lobby. Its Skip wait button first completes outstanding bot actions and advances only the current epoch. A skipped human order is missing.
* Current table membership is private during a Cup. Lobby names are public to the lobby. Seating and the final board expose names, cumulative points and bonus counts. They never expose other tables’ desk partitions. The final board replaces a redundant third seating countdown.
* A timed reveal lasts 15 seconds at normal speed. Casual and solo then keep it open for a rematch. Solo may explicitly skip the wait. A fresh casual role draw can select the same person again.
* A sticky lasts for the match until moved or removed. The private notebook uses session storage scoped to room, match and seat. Closing the tab can erase it.
* Correct crew guesses, unaccused saboteur appearances and delivered crew shipments drive awards. Award ties list everyone with the best positive value. Zero yields no award. Withdrawals retain earned points.
* Replaying a void replaces the tables without advancing the match number. Void games do not count toward role history. Players must be online to start or replay. A disconnected participant should rejoin before replay or explicitly leave. There is no mid-match kick.
* Room-scoped HttpOnly cookies have the WebSocket path for that room. A second tab sharing the seat takes over. The client caches no game credentials. The last 512 request replies per seat are retained. Client pings do not extend room life.
* The 120 create/join requests per minute limit applies per observed client address, allowing colleagues to join behind an office network. Production uses HTTPS. Never enable LOCAL_DEV in deployment.
* Use the requested stack with package versions available in the environment. Development pins are in requirements.txt. The smaller production set is in requirements-runtime.txt. Docker installs Linux build binaries and both Fontsource packages. Native offline tests used browser fallback fonts. The optional office board was omitted.

## Design review

A development-only styleguide was captured at 360 pixels before screen implementation. The first pass showed misdecoded separator characters and unnecessarily tall rows. A UTF-8 declaration and tighter ruled rows left more room for the action rack. The production app has no styleguide screen. A later 200% home-screen check exposed a heading collision. At narrow container widths the illustration now drops away. The mark uses displacement, tilt, a brief jolt, optional synthesized sound and device vibration where supported. No intent is inferred in replay.

## Balance

Seed 2026, 3,000 games per size. Clean means no mistake before backup. Delivered includes repairs. All numbers below are percentages.

| Seats | Accused | Reference accused | Saboteur mission win | Clean | Delivered |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 | 57.2 | 59 | 52.0 | 22.1 | 48.8 |
| 5 | 49.1 | 52 | 56.6 | 20.2 | 45.7 |
| 6 | 41.8 | 43 | 54.6 | 21.8 | 47.0 |
| 7 | 37.0 | 41 | 58.6 | 20.2 | 45.0 |
| 8 | 28.5 | 29 | 63.0 | 19.3 | 41.7 |

The eight-seat mission win rate is four points above the earlier 48–59% range. The largest accusation difference is four points at seven seats. Here crew bots err 8% every shift and use a simple suspicion count. The reference used different error rates and idealized reasoning. These are simulated outcomes. No parameters were tuned to force agreement.

## Test boundary

Playwright used isolated Chrome contexts, mobile emulation, reduced motion at 320px and standard motion at 390px. The offline adapter forwards HTTP and socket messages to FastAPI TestClient over standard input and output. This exercises the real app and server logic but skips TLS and actual network latency. A separate live browser run exercised the HTTPS and WebSocket path, a refresh and a solo reveal. The transport suite checked 173 casual and 1,379 tournament frames including retries, replacements, public awards and table scope. It is a regression check, not a formal security proof. Physical devices, real-office capacity, cross-browser compatibility, vibration and audio hardware remain unverified.
