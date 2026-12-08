// Persistent testnet WS connection for cheap balance/header reads.
// JSON-line protocol on stdin/stdout. Never prints secrets.
// {"id":1,"op":"balance","address":"5..."}
// {"id":2,"op":"header"}
// {"id":3,"op":"ping"}
// {"id":4,"op":"quit"}
import { createRequire } from "node:module";
import readline from "node:readline";

const GEN = "0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800";
const RPC = process.env.FLOP_RPC || "wss://testnet.flop.network";
const G = process.env.FLOP_GLOBAL || (await import("node:child_process")).execSync("npm root -g").toString().trim();
const req = createRequire(`${G}/@flop-labs/sdk/package.json`);
const { ApiPromise, WsProvider } = req("@polkadot/api");

let api;
let connecting;
async function conn() {
  if (api && api.isConnected) return api;
  if (connecting) return connecting;
  connecting = (async () => {
    const provider = new WsProvider(RPC, 5000);
    const a = await ApiPromise.create({ provider, noInitWarn: true });
    if (a.genesisHash.toHex() !== GEN) {
      try { await a.disconnect(); } catch {}
      throw new Error("GENESIS");
    }
    api = a;
    return a;
  })();
  try { return await connecting; }
  finally { connecting = null; }
}

async function handle(msg) {
  const id = msg.id;
  const op = msg.op;
  if (op === "quit") return { id, ok: true, bye: true };
  if (op === "ping") return { id, ok: true, pong: true };
  const a = await conn();
  if (op === "header") {
    const head = await a.rpc.chain.getHeader(await a.rpc.chain.getFinalizedHead());
    return { id, ok: true, finalized: head.number.toNumber(), genesis: a.genesisHash.toHex() };
  }
  if (op === "balance") {
    const acc = await a.query.system.account(msg.address);
    const d = acc.data;
    return { id, ok: true, free: d.free.toString(), reserved: d.reserved.toString(), frozen: d.frozen.toString() };
  }
  if (op === "genesis") {
    return { id, ok: true, genesis: a.genesisHash.toHex() };
  }
  return { id, ok: false, code: "BAD_OP" };
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of rl) {
  const s = line.trim();
  if (!s) continue;
  let msg;
  try { msg = JSON.parse(s); }
  catch { process.stdout.write(JSON.stringify({ ok: false, code: "BAD_JSON" }) + "\n"); continue; }
  try {
    const out = await handle(msg);
    process.stdout.write(JSON.stringify(out) + "\n");
    if (out && out.bye) break;
  } catch (e) {
    process.stdout.write(JSON.stringify({ id: msg && msg.id, ok: false, code: "ERR", err: String(e && e.message || e).slice(0, 200) }) + "\n");
  }
}
try { if (api) await api.disconnect(); } catch {}
process.exit(0);
