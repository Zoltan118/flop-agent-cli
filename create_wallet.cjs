// Create a NEW FLOP testnet wallet locally: encrypted Polkadot JSON keystore (ed25519, SS58 prefix 42).
// Usage (normally via ./setup_wallet.sh): node create_wallet.cjs <wallet-id>
//   Reads the password from $FLOP_SECRETS/<id>/password.txt (setup_wallet.sh writes it).
//   Writes $FLOP_SECRETS/<id>/keystore.json and $FLOP_SECRETS/<id>/seed.txt (your 12-word recovery phrase, chmod 600).
//   Prints ONLY {"id","address"}. Never prints the password, seed or private key. Refuses to overwrite an existing keystore.
const fs = require("fs");
const path = require("path");
const id = process.argv[2];
if (!id || !/^[A-Za-z0-9_-]{1,32}$/.test(id)) { console.log(JSON.stringify({ error: "BAD_ID" })); process.exit(2); }
const SECDIR = process.env.FLOP_SECRETS || path.join(process.env.FLOP_HOME || __dirname, "secrets");
const dir = path.join(SECDIR, id);
const KS = path.join(dir, "keystore.json"), PW = path.join(dir, "password.txt"), SEED = path.join(dir, "seed.txt");
if (fs.existsSync(KS)) { console.log(JSON.stringify({ error: "KEYSTORE_EXISTS", path: KS })); process.exit(3); }
if (!fs.existsSync(PW)) { console.log(JSON.stringify({ error: "PASSWORD_FILE_MISSING", path: PW })); process.exit(3); }
const password = fs.readFileSync(PW, "utf8").trim();
if (password.length < 12) { console.log(JSON.stringify({ error: "PASSWORD_TOO_SHORT", min: 12 })); process.exit(3); }
const { Keyring } = require("@polkadot/keyring");
const { cryptoWaitReady, mnemonicGenerate } = require("@polkadot/util-crypto");
(async () => {
  await cryptoWaitReady();
  const mnemonic = mnemonicGenerate(12);
  const kr = new Keyring({ type: "ed25519", ss58Format: 42 });
  const pair = kr.addFromUri(mnemonic, { name: `flop-agent-cli ${id}` });
  const json = pair.toJson(password);
  // self-check: the keystore must decrypt with the password and give the same address
  const check = new Keyring({ type: "ed25519", ss58Format: 42 }).addFromJson(json);
  check.decodePkcs8(password);
  if (check.address !== pair.address) throw new Error("SELF_CHECK_FAILED");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(SEED, mnemonic + "\n", { mode: 0o600, flag: "wx" });
  fs.writeFileSync(KS, JSON.stringify(json), { mode: 0o600, flag: "wx" });
  console.log(JSON.stringify({ id, address: pair.address }));
})().catch((e) => { console.log(JSON.stringify({ error: "CREATE_FAILED", msg: String(e.message).slice(0, 200) })); process.exit(1); });
