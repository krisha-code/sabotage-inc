# Sabotage Inc.

[Play now](https://sabotage-inc.onrender.com) · [Repository](https://github.com/krisha-code/sabotage-inc) · [Five-minute walkthrough](WALKTHROUGH.md) · [Decisions and balance](DECISIONS.md)

A real-time deduction game for a short break. No accounts or installs. **Try it alone** seats you with three bots. **Casual** seats 4–8 with rematches. **Office Cup** reshuffles 4–60 players over three matches.

## How to play

Check your order and stamp it. Choose which desk gets the one backup reviewer. One person here is trying to delay the launch. Compare who was on the desks that made mistakes. After three shifts, vote privately for the saboteur.

Approve signed orders within the limit that follow the memo. Hold a stamp or enable single tap, choose backup and file. Two deliveries win for crew. Your investigation bonus is separate.

## Design

One reviewer creates a trade-off. Desk totals invite discussion while protecting individual filings. Changing memos and occasional paper jams at small tables let innocent players make plausible mistakes. FastAPI owns the rules, scores and shared Cup clock. Each seat receives an allowlisted personal snapshot.

## Run

From the repository root, build the same Docker image as Render with Node 22 and Python 3.12. Visit [localhost](http://localhost:8000).

```sh
docker build -t sabotage-inc .
docker run --rm -p 8000:8000 -e LOCAL_DEV=1 sabotage-inc
```

For development use a fresh Python environment, Node 22.16+ and Chrome. In PowerShell run the following.

```powershell
python -m pip install -r requirements.txt
cd frontend
npm ci
npm run build
npm test
cd ..
python -m pytest backend/tests -q
python -m tools.simulate 3000
npm install --no-save --package-lock=false playwright@1.62.1
node e2e/play.cjs
$env:LOCAL_DEV="1"
python -m uvicorn backend.app.main:app --workers 1
```

Playwright uses a FastAPI test adapter with accelerated time. Set BASE_URL for a running test server with TIME_SCALE=0.16. Keep production at normal speed. Docker includes self-hosted fonts. Offline browser tests used fallback fonts.

## Evidence and limits

16 pytest and 2 Vitest tests passed. Chrome emulation completed a four-seat game, an eight-seat Cup and solo play at 320 or 390 pixels. The public solo game reached reveal and a refresh restored its order. Local tests used Python 3.11, cached packages and bundled Playwright. Physical phones, 60-client load and human balance remain untested.

One process holds all rooms in memory. Restarts and redeploys end games. [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes. Open the link a minute before presenting and wait for the home screen. Deployments are manual so commits do not interrupt a match.
