// Read-only: chain fee multiplier + free balance of each wallet in wallets.json + an estimated transfer fee.
// Signs nothing, never reads keystores or passwords. Used by ./status.sh --fees
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const HOME = process.env.FLOP_HOME || path.dirname(new URL(import.meta.url).pathname);
const WF = process.env.FLOP_WALLETS_FILE || path.join(HOME, "wallets.json");
let wallets = [];
try { wallets = (JSON.parse(fs.readFileSync(WF, "utf8")).wallets || []).filter((w) => w && w.id && w.address); } catch {}
const G = process.env.FLOP_GLOBAL || execSync("npm root -g").toString().trim();
const req = createRequire(G + "/@flop-labs/sdk/package.json");
const { ApiPromise, WsProvider } = req("@polkadot/api");
const api = await ApiPromise.create({ provider: new WsProvider(process.env.FLOP_RPC || "wss://testnet.flop.network", 5000), noInitWarn: true });
const mult = (await api.query.transactionPayment.nextFeeMultiplier()).toString();
const dec = api.registry.chainDecimals[0];
const out = { mult: Number(mult) / 1e18, bal: {} };
for (const w of wallets) { const d = (await api.query.system.account(w.address)).data; out.bal[w.id] = Number(d.free.toString()) / 10 ** dec; }
if (wallets.length) {
  // fee ESTIMATE only (paymentInfo on an unsigned 1-planck self-transfer); nothing is signed or sent
  try { const ex = api.tx.balances.transferKeepAlive(wallets[0].address, 1); const pi = await ex.paymentInfo(wallets[0].address); out.transferFee = Number(pi.partialFee.toString()) / 10 ** dec; }
  catch (e) { out.err = String(e).slice(0, 100); }
}
console.log(JSON.stringify(out)); await api.disconnect(); process.exit(0);
