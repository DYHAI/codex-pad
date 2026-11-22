#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import qrcode from "qrcode-terminal";

let port = Number(process.env.CODEX_PAD_PORT || 8787);
let publicUrl = "";
let showQr = true;
let tokenFile = path.join(
  process.env.CODEX_PAD_HOME ? path.resolve(process.env.CODEX_PAD_HOME) : path.join(os.homedir(), ".ipad-codex"),
  "token",
);

for (let index = 2; index < process.argv.length; index += 1) {
  const arg = process.argv[index];
  const next = () => {
    index += 1;
    if (index >= process.argv.length) throw new Error(`missing value for ${arg}`);
    return process.argv[index];
  };
  if (arg === "--port") port = Number(next());
  else if (arg === "--public-url") publicUrl = next().replace(/\/+$/, "");
  else if (arg === "--token-file") tokenFile = path.resolve(next());
  else if (arg === "--no-qr") showQr = false;
  else if (arg === "-h" || arg === "--help") {
    console.log("Usage: node scripts/link.mjs [--port 8787] [--public-url https://host.example] [--token-file PATH] [--no-qr]");
    process.exit(0);
  } else {
    throw new Error(`unknown option: ${arg}`);
  }
}

if (!Number.isInteger(port) || port <= 0) throw new Error("--port must be a positive integer");
if (!fs.existsSync(tokenFile)) throw new Error(`token file not found: ${tokenFile}`);
const token = fs.readFileSync(tokenFile, "utf8").trim();
if (!token) throw new Error(`token file is empty: ${tokenFile}`);

const bases = [];
if (publicUrl) bases.push(publicUrl);
else {
  bases.push(`http://127.0.0.1:${port}`);
  const lan = lanAddress();
  if (lan) bases.push(`http://${lan}:${port}`);
}

console.log("");
console.log("Codex Pad pairing links");
console.log("─────────────────────────────────────────────");
for (const base of bases) console.log(`${base}/#t=${encodeURIComponent(token)}`);
console.log(`Token file  ${tokenFile}`);
console.log("");

if (showQr) qrcode.generate(`${bases.at(-1)}/#t=${encodeURIComponent(token)}`, { small: true }, (code) => console.log(code));

function lanAddress() {
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) return entry.address;
    }
  }
  return "";
}
