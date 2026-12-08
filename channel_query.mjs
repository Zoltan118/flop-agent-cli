// Read-only query of known computeChannel IDs for one agent.
// Avoids CLI `channel list`, which calls channels.entries() on the full network map and often times out.
// Usage: node channel_query.mjs <ss58-addr> <known_channels.json>
// Never prints secrets; does not use the keystore.
import { createRequire } from "node:module";
import fs from "node:fs";

const GEN = "0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800";
const RPC = process.env.FLOP_RPC || "wss://testnet.flop.network";
const addr = process.argv[2];
const idsPath = process.argv[3];
if (!addr || !idsPath) {
  console.log(JSON.stringify({ ok: false, code: "USAGE" }));
  process.exit(2);
}
const known = JSON.parse(fs.readFileSync(idsPath, "utf8"));
const ids = [...new Set((known.ids || known || []).filter((x) => typeof x === "string" && /^0x[0-9a-fA-F]{64}$/.test(x)))];

const G = process.env.FLOP_GLOBAL || (await import("node:child_process")).execSync("npm root -g").toString().trim();
const req = createRequire(`${G}/@flop-labs/sdk/package.json`);
const { ApiPromise, WsProvider } = req("@polkadot/api");

const api = await ApiPromise.create({ provider: new WsProvider(RPC, 5000), noInitWarn: true });
try {
  if (api.genesisHash.toHex() !== GEN) {
    console.log(JSON.stringify({ ok: false, code: "GENESIS", got: api.genesisHash.toHex() }));
    process.exit(1);
  }
  const head = await api.rpc.chain.getHeader(await api.rpc.chain.getFinalizedHead());
  const fin = head.number.toNumber();
  const acc = await api.query.system.account(addr);
  const data = acc.data;
  const out = {
    ok: true,
    finalized: fin,
    free: data.free.toString(),
    reserved: data.reserved.toString(),
    frozen: data.frozen.toString(),
    channels: [],
  };
  if (ids.length) {
    const raws = await api.query.computeChannel.channels.multi(ids);
    for (let i = 0; i < ids.length; i++) {
      const raw = raws[i];
      if (!raw || raw.isNone || raw.isEmpty) continue;
      const j = raw.toJSON();
      if (!j) continue;
      if (j.agent && j.agent !== addr) continue;
      out.channels.push({
        channel_id: ids[i],
        agent: j.agent,
        miner: j.miner,
        state: j.state,
        openedAt: j.openedAt,
        sla: j.sla,
      });
    }
  }
  console.log(JSON.stringify(out));
} catch (e) {
  console.log(JSON.stringify({ ok: false, code: "QUERY_FAIL", err: String(e && e.message || e).slice(0, 200) }));
  process.exit(1);
} finally {
  try { await api.disconnect(); } catch {}
}
