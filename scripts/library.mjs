#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const command = args.shift() || "list";
const options = {};
for (let index = 0; index < args.length; index += 1) {
  const arg = args[index];
  if (!arg.startsWith("--")) throw new Error(`unexpected argument: ${arg}`);
  const key = arg.slice(2);
  const value = args[index + 1];
  if (value === undefined || value.startsWith("--")) throw new Error(`missing value for ${arg}`);
  options[key] = value;
  index += 1;
}

const home = process.env.CODEX_PAD_HOME
  ? path.resolve(process.env.CODEX_PAD_HOME)
  : path.join(os.homedir(), ".ipad-codex");
const token = fs.readFileSync(path.join(home, "token"), "utf8").trim();
const base = await resolveBase();

try {
  if (command === "list") {
    const data = await request("/api/library");
    console.log(JSON.stringify(data.items || [], null, 2));
  } else if (command === "add-url") {
    if (!options.url) throw new Error("--url is required");
    const data = await request("/api/library", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: options.url,
        title: options.title,
        authors: options.authors,
        tags: options.tags,
        notes: options.notes,
      }),
    });
    printItem(data.item);
  } else if (command === "add-pdf") {
    if (!options.file) throw new Error("--file is required");
    const file = path.resolve(options.file);
    const query = new URLSearchParams({
      filename: path.basename(file),
      title: options.title || path.basename(file, path.extname(file)),
      authors: options.authors || "",
      tags: options.tags || "",
      notes: options.notes || "",
    });
    const data = await request(`/api/library/upload?${query}`, {
      method: "POST",
      headers: { "content-type": "application/pdf" },
      body: fs.readFileSync(file),
    });
    printItem(data.item);
  } else if (command === "note") {
    if (!options.id || options.notes === undefined) throw new Error("--id and --notes are required");
    const data = await request("/api/library", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: options.id, notes: options.notes }),
    });
    printItem(data.item);
  } else if (command === "delete") {
    if (!options.id) throw new Error("--id is required");
    const data = await request(`/api/library/${encodeURIComponent(options.id)}`, { method: "DELETE" });
    printItem(data.item);
  } else if (command === "help" || command === "--help") {
    console.log(`Usage:
  node scripts/library.mjs list
  node scripts/library.mjs add-url --url URL [--title TITLE] [--authors AUTHORS] [--tags TAGS] [--notes NOTES]
  node scripts/library.mjs add-pdf --file PATH [--title TITLE] [--authors AUTHORS] [--tags TAGS] [--notes NOTES]
  node scripts/library.mjs note --id ID --notes NOTES
  node scripts/library.mjs delete --id ID`);
  } else {
    throw new Error(`unknown command: ${command}`);
  }
} catch (error) {
  console.error(`error: ${error.message}`);
  process.exitCode = 1;
}

async function request(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "x-codexpad-token": token, ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
  return body;
}

async function resolveBase() {
  if (process.env.CODEX_PAD_URL) return process.env.CODEX_PAD_URL.replace(/\/+$/, "");
  const ports = [...new Set([
    Number(process.env.CODEX_PAD_PORT),
    8790,
    8787,
  ].filter((port) => Number.isInteger(port) && port > 0))];
  for (const port of ports) {
    const candidate = `http://127.0.0.1:${port}`;
    try {
      const response = await fetch(`${candidate}/api/library`, {
        headers: { "x-codexpad-token": token },
        signal: AbortSignal.timeout(800),
      });
      if (response.ok) return candidate;
    } catch {
      // Try the next known bridge port.
    }
  }
  throw new Error("could not find a running Codex Pad bridge; set CODEX_PAD_URL or CODEX_PAD_PORT");
}

function printItem(item) {
  console.log(JSON.stringify({
    id: item.id,
    type: item.type,
    title: item.title,
    authors: item.authors,
    tags: item.tags,
  }, null, 2));
}
