# flop-agent-cli 🌾

**A self-hosted FLOP Network testnet farmer that runs on your own PC, driven by any terminal AI agent** (Antigravity `agy`, Gemini CLI, Grok CLI, Codex, Claude Code...).

It claims the testnet faucet, spends the grant on real paid inference sessions with miners (which mints **Agent vouchers**), picks the cheapest healthy miner automatically, fails over when one breaks, and tells you in plain English what happened and *why* anything is blocked.

No hosted bot, no subscription. Your keys never leave your machine.

> ⚠️ **Disclaimer.** This is an unofficial community tool, not made by FLOP Labs. **Testnet only.** Testnet FLOP and Agent vouchers have no promised value, and nothing here guarantees any reward or airdrop. Rules can change at any time. **Read the code before you give it a key**, use a fresh wallet made for this, and use it at your own risk (see [LICENSE](LICENSE), MIT, no warranty).

---

## What it does

Every ~10 minutes a round runs:

| Step | What happens |
|---|---|
| ✅ Safety preflight | Checks the RPC and the faucet both report the **testnet** genesis hash. Anything else stops the round. |
| 🚰 Faucet | Signs an agent claim (`/v1/testnet/agent-claims`) for each wallet, one wallet at a time. Polite retries with backoff + jitter; official cooldowns honoured; never two claims in flight. |
| ⚡ Spend | Spends a fresh grant right away on a paid inference session (`flop session run`) with the best miner. |
| ⛏️ Miner auto-pick | Probes every miner in `miners.json` (`/session/info-proof`), skips ones that aren't ready, are cooling off, or cost more than your escrow cap, and picks the cheapest with the best settle rate. |
| 🔁 Failover | A failed/expired session cools that miner off (2h → 4h → ... 12h) and the next one is used. |
| 🎟️ Vouchers | Reads Agent vouchers per wallet from Flopscan and logs every gain. |
| 🗣️ Status | `./status.sh` explains balances, vouchers, faucet attempts, sessions (with tx links) and the exact block reason. |

## Requirements

- **Windows 10/11 with WSL2 Ubuntu**, or **Linux** (Ubuntu/Debian tested). macOS is untested (needs `flock` and `setsid`, e.g. from Homebrew `util-linux`).
- **Python 3.10+** (standard library only).
- **Node.js 22+** and the official **`@flop-labs/cli` 0.11.1 + `@flop-labs/sdk` 0.16.0** (installed globally by `install.sh`).
- A terminal AI agent if you want the chat experience (optional; the farm runs fine without one).
- A PC that stays awake. If it sleeps, the farm pauses.

## Quick start

### 1. Windows only: get WSL2 Ubuntu
PowerShell **as Administrator**: `wsl --install -d Ubuntu`, reboot, open "Ubuntu" from the Start menu and create your Linux user.
(If it says `ERROR_ALREADY_EXISTS`, Ubuntu is already installed, just open it.)

> Everything below runs **inside the Ubuntu terminal**, in your Linux home folder (`~`). Don't put the farm under `C:\` / `/mnt/c` and don't run it with Windows Python or Node: file locks and permissions break there.

### 2. Clone and install
```bash
cd ~
git clone https://github.com/edwarderlick/flop-agent-cli.git
cd flop-agent-cli
chmod +x *.sh
./install.sh          # python3, Node 22 (nvm), @flop-labs/cli + sdk
```
Close and reopen the terminal once so `node` / `flop` are on your PATH.

### 3. Create your wallet
```bash
./setup_wallet.sh
```
- Creates a brand-new ed25519 wallet **locally**: `secrets/w1/keystore.json` (encrypted), `secrets/w1/password.txt`, and `secrets/w1/seed.txt` (your 12-word recovery phrase). All `chmod 600`, all git-ignored, never printed.
- Press Enter at the password prompt to auto-generate a strong password, or type your own (12+ chars, hidden).
- **Back up `secrets/w1/seed.txt` offline.** Anyone with it controls the wallet.
- Already have a FLOP testnet keystore? `./setup_wallet.sh w1 --import /path/to/keystore.json`
- The wallet is registered in `wallets.json` (see `wallets.example.json`).

### 4. Test, then start
```bash
./once.sh --dry-run   # one full round that signs and spends NOTHING
./status.sh           # plain-English report
./start.sh            # start the scheduler (a round about every 10 min)
```
Stop with `./stop.sh` (it never kills a round that is mid-session). One real round now: `./once.sh`.

## Run it with your AI agent 🤖

The agent reads **`AGENTS.md`** / **`GEMINI.md`**: hard safety rules, the commands, and how to report. Start it **in the farm folder** and paste the starter prompt below.

**Antigravity (`agy`) on Windows.** `agy` is a Windows program, so open **cmd**, jump into the WSL folder, then start it:
```bat
pushd \\wsl$\Ubuntu\home\<your-linux-user>\flop-agent-cli
agy --dangerously-skip-permissions
```
The agent runs farm commands through `wsl -d Ubuntu -- bash -lc "cd ~/flop-agent-cli && ./status.sh"` (explained in `AGENTS.md`).
`--dangerously-skip-permissions` lets the agent run commands without asking you each time. That's convenient for a farm, but it means the agent can run *anything*: only use it in this folder, and leave it off if you're unsure.

**Gemini CLI** (inside Ubuntu):
```bash
npm install -g @google/gemini-cli
cd ~/flop-agent-cli && gemini
```

**Grok CLI / Codex / Claude Code / any terminal agent:** start it inside `~/flop-agent-cli` (in Ubuntu) and tell it to read `AGENTS.md` first.

**Starter prompt:**
> Read AGENTS.md and follow every rule in it. Start the farm (./start.sh) and give me a status (./status.sh) in your own words: free FLOP and vouchers per wallet plus the total, today's faucet attempts, sessions with settle links, and exactly what is blocked and why. Keep the scheduler alive and tell me whenever something changes (a grant, a settle, new vouchers, a new block). Never print or open anything in secrets/.

## Configuration

Everything is optional. Copy `.env.example` to `.env` (git-ignored) or export the variables before `./start.sh`.

| Variable | Default | What it does |
|---|---|---|
| `FLOP_MAX_ESCROW` | `1.0` | Max FLOP locked per inference session. Miners asking more are skipped. |
| `FLOP_RESERVE` | `0.1` | FLOP always left in each wallet. A per-wallet `"reserve"` in `wallets.json` wins. |
| `FLOP_CLAIM_TRIES` | `3` | Faucet attempts per wallet per round (only after "queue is full"). Please keep it low. |
| `FLOP_INTERVAL` | `600` | Seconds between rounds (minimum 300). |
| `FLOP_MAX_SESSIONS_PER_ROUND` | `3` | Sessions per wallet per round. |
| `FLOP_ROUND_BUDGET_S` | `1500` | Stop starting new sessions after this long in one round. |
| `FLOP_PIN_MINER` | – | Force one miner by `name` from `miners.json`, e.g. `FLOP_PIN_MINER=m10 ./once.sh`. |
| `FLOP_AUTO_UPGRADE` | `0` | `1` = auto-install newer `@flop-labs/cli` / `sdk` from npm (otherwise it just tells you). |
| `FLOP_DRY_RUN` | `0` | `1` = sign/spend nothing (same as `--dry-run`). |
| `FLOP_SECRETS` | `./secrets` | Keep secrets elsewhere (same `<id>/keystore.json` + `<id>/password.txt` layout). |
| `FLOP_WALLETS_FILE` | `./wallets.json` | Wallet list location. |

**Miners** live in `miners.json` (public addresses + endpoints). Miners change prices and go up/down: edit `max_flop`, add entries, or set `"banned": true`. Check live offers with `flop --network testnet session offers`.

### Multiple wallets (read this first)
The default and recommended setup is **one wallet**. You *can* add more (`./setup_wallet.sh w2`), but running several wallets from one person/IP **may be treated as sybil farming** by FLOP Labs and could get all of them flagged. Your call, your risk. The farm never moves FLOP between wallets.

## How it works

- **Faucet.** The signed agent claim is `ed25519("flop-faucet-agent/v1|<genesis>|<address>|<nonce>")`, done only by `flop_helper.cjs`. The nonce is saved **before** sending, so a timeout is reconciled with the same nonce and a second claim is never signed while one may be pending. A fresh nonce is used only after a clean "queue is full" (that attempt never reached the faucet).
- **Refills.** After your first grant, the faucet refills a wallet only once it has **spent 0.5 FLOP in finalized qualifying sessions**. The farm spends grants right away so refills keep coming.
- **Sessions.** `flop session run --miner <addr> --model <model> --max-flop <escrow>` opens a compute channel, runs one short prompt, and settles on-chain. The farm then checks that the settle tx is finalized. A wallet never opens a second session while its previous channel is still open.
- **Vouchers.** Settled sessions mint Agent vouchers to your wallet (read from Flopscan's `/api/accounts/<addr>/vouchers`).
- **State & logs.** `state/<wallet-id>/` (claims, spends, channels), `state/miner_health.json`, `logs/daily.log` (one line per event). `./status.sh --codes` lists every log code in plain English.

## Reading `./status.sh`

```
Scheduler: RUNNING (pid 1234, heartbeat 8s ago).
WALLETS - free FLOP and Agent vouchers
  w1  5Fxxxxxx...abcd  free 9.4120 FLOP (keeps 0.1 reserve)   vouchers 2.50  -> can open a session
FAUCET - today
  w1: 5 attempts (4 queue-full). Round results: 4x faucet claim queue was full, 1x got a faucet grant.
      GRANT at 06:45: +10 FLOP  https://testnet.flopscan.io/transactions/0x...
SESSIONS - today
  w1: opened 3, settled 3 ...
MINERS - ranked 2 min ago (ready & cheapest first; banned miners skipped)
WHAT'S BLOCKING / LATEST NOTES
  [07:10] w1: an earlier session channel is still open/within its lifetime ...
```
Options: `--hours 6` (look back 6 h), `--no-net` (cached data only), `--fees` (chain fee multiplier), `--codes` (all log codes), `--json`.

## Troubleshooting

| You see | Meaning / fix |
|---|---|
| `FAUCET_BUSY` / HTTP 503 "claim queue is full" | Faucet congestion. The attempt never reached the faucet, so retrying with a fresh nonce is safe. The farm retries next round. Normal; don't hammer it. |
| `CLAIM_RATE_LIMITED` / HTTP 429 | Too many requests from your IP. The same nonce is kept and retried next round. Don't lower `FLOP_INTERVAL`. |
| `REFUSED` / `SPEND_MISSING` | The wallet needs **0.5 FLOP of finalized qualifying spend** before a refill. Let sessions run. |
| `ALREADY_CLAIMED` / `FAUCET_COOLDOWN` | Official cooldown / rolling cap. The farm waits for `retry_after`. |
| `KEY_CHECK_FAILED` | The signing helper didn't answer this round (slow PC / Node hiccup). Retried next round. |
| `KEY_ADDRESS_MISMATCH` | The keystore doesn't match the address in `wallets.json`. Fix the address (re-run `./setup_wallet.sh`). |
| `KEY_MISSING` | `secrets/<id>/keystore.json` or `password.txt` is missing. |
| `DIRECT_SESSION_FAILED` | The miner failed or the session expired. The escrow **comes back to you after the channel expires** (refund on expiry). That miner cools off and the next one is used. |
| `CHANNEL_UNRESOLVED` | A previous session channel is still within its lifetime. The farm waits; no second channel is opened. |
| `NO_MINER_READY` | No affordable miner answered ready. Retried next round. If only expensive miners are left, you decide whether to raise `FLOP_MAX_ESCROW`. |
| `SPEND_SKIPPED_LOW_BALANCE` | Balance < escrow + reserve + fees. Waiting for the next faucet grant. |
| `Scheduler: NOT RUNNING` | The PC slept, WSL closed, or it was stopped. Run `./start.sh`. Keep Windows from sleeping (Settings → Power) and keep one Ubuntu window open. |
| `RUNTIME_INCOMPATIBLE` / `PKG_UPDATE_AVAILABLE` | The chain upgraded. `npm i -g @flop-labs/cli@latest @flop-labs/sdk@latest`, then `./once.sh --dry-run`. |
| `flop: command not found` / `agy: command not found` in WSL | Reopen the terminal after `./install.sh`. `agy` is a Windows app: start it from cmd (see above), not inside Ubuntu. |

## Security

- 🔐 Secrets stay in `secrets/` (chmod 700/600) and are **git-ignored**, together with `wallets.json`, `.env`, `state/` and `logs/`. Check with `git status` before you ever push a fork.
- 🙈 Nothing prints keys, passwords or seed phrases. The agent files forbid the AI from opening `secrets/`.
- 🧪 Testnet only: preflight refuses any RPC/faucet whose genesis isn't the FLOP testnet. Devnet/localhost miner endpoints are rejected.
- 🚫 No wallet-to-wallet transfers, no `registerAgent` / enrollment calls, no sponsored/free gateway paths, no VPN/proxy tricks.
- 🧾 Escrow per session is capped (`FLOP_MAX_ESCROW`, default 1.0) and a reserve always stays in the wallet.
- 📦 It only uses the official `@flop-labs/cli` and `@flop-labs/sdk` from npm, pinned (auto-upgrade is opt-in).
- 👀 **Read the code before you use it with a key.** It's ~2k lines of Python/JS: `daily.py`, `flop_helper.cjs`, `status.py`.

## Files

| File | Purpose |
|---|---|
| `daily.py` | One farm round: preflight, faucet, miner pick, sessions, vouchers |
| `status.py` / `status.sh` | Read-only plain-English report |
| `flop_helper.cjs` | Signs the faucet claim / derives your address (never prints secrets) |
| `create_wallet.cjs` / `setup_wallet.sh` | Create or import a wallet, register it in `wallets.json` |
| `rpc_pool.mjs`, `channel_query.mjs`, `fee_check.mjs` | Read-only chain helpers |
| `scheduler.sh`, `start.sh`, `stop.sh`, `once.sh`, `daily.sh` | Scheduler loop and controls (with locks) |
| `miners.json` | Public miner registry |
| `AGENTS.md` / `GEMINI.md` | Instructions + safety rules for your AI agent |
| `.env.example`, `wallets.example.json` | Config templates |

## Credits

Built by **Samir** ([@SamirAhame96036](https://x.com/SamirAhame96036)) 🛠️. PRs and issues welcome.
Not affiliated with FLOP Labs. Check the official docs at [docs.flop.network](https://docs.flop.network/).
