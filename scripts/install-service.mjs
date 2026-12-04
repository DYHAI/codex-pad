#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const options = {
  action: "install",
  node: process.execPath,
  codex: "",
  host: "0.0.0.0",
  port: 8787,
  cwd: os.homedir(),
  root: projectRoot,
  publicUrl: "",
  tunnelConfig: "",
  tunnelId: "",
  cloudflared: "",
};

for (let index = 2; index < process.argv.length; index += 1) {
  const arg = process.argv[index];
  const next = () => {
    index += 1;
    if (index >= process.argv.length) throw new Error(`missing value for ${arg}`);
    return process.argv[index];
  };
  if (arg === "install" || arg === "uninstall" || arg === "status") options.action = arg;
  else if (arg === "--node") options.node = path.resolve(next());
  else if (arg === "--codex") options.codex = path.resolve(next());
  else if (arg === "--root") options.root = path.resolve(next());
  else if (arg === "--cwd") options.cwd = path.resolve(next());
  else if (arg === "--host") options.host = next();
  else if (arg === "--port") options.port = Number(next());
  else if (arg === "--public-url") options.publicUrl = next().replace(/\/+$/, "");
  else if (arg === "--tunnel-config") options.tunnelConfig = path.resolve(next());
  else if (arg === "--tunnel-id") options.tunnelId = next();
  else if (arg === "--cloudflared") options.cloudflared = path.resolve(next());
  else if (arg === "-h" || arg === "--help") {
    console.log("Usage: node scripts/install-service.mjs [install|uninstall|status] [--root DIR] [--node PATH] [--codex PATH] [--cwd DIR] [--host 0.0.0.0] [--port 8787] [--public-url https://example.com] [--tunnel-config FILE --tunnel-id UUID]");
    process.exit(0);
  } else {
    throw new Error(`unknown option: ${arg}`);
  }
}

if (!Number.isInteger(options.port) || options.port <= 0) throw new Error("--port must be a positive integer");
if (Boolean(options.tunnelConfig) !== Boolean(options.tunnelId)) {
  throw new Error("--tunnel-config and --tunnel-id must be used together");
}
const serverFile = path.join(options.root, "server", "index.js");
if (!fs.existsSync(serverFile)) throw new Error(`server not found: ${serverFile}`);

const programArgs = [
  options.node,
  serverFile,
  "--host", options.host,
  "--port", String(options.port),
  "--cwd", options.cwd,
  "--no-qr",
];
if (options.codex) programArgs.push("--codex", options.codex);
if (options.publicUrl) programArgs.push("--public-url", options.publicUrl);

if (process.platform === "darwin") runLaunchd();
else if (process.platform === "linux") runSystemd();
else throw new Error(`service install is not supported on ${process.platform}`);

function serviceHome() {
  return process.env.CODEX_PAD_HOME
    ? path.resolve(process.env.CODEX_PAD_HOME)
    : path.join(os.homedir(), ".ipad-codex");
}

function runLaunchd() {
  const label = "com.codexpad.bridge";
  const launchAgents = path.join(os.homedir(), "Library", "LaunchAgents");
  const plistPath = path.join(launchAgents, `${label}.plist`);
  const tunnelPlistPath = path.join(launchAgents, "com.codexpad.tunnel.plist");
  if (options.action === "uninstall") {
    run("launchctl", ["bootout", `gui/${process.getuid()}`, plistPath], true);
    if (fs.existsSync(plistPath)) fs.unlinkSync(plistPath);
    run("launchctl", ["bootout", `gui/${process.getuid()}`, tunnelPlistPath], true);
    if (fs.existsSync(tunnelPlistPath)) fs.unlinkSync(tunnelPlistPath);
    console.log(`Removed ${plistPath}`);
    return;
  }
  if (options.action === "status") {
    run("launchctl", ["print", `gui/${process.getuid()}/${label}`], true);
    if (fs.existsSync(tunnelPlistPath)) run("launchctl", ["print", `gui/${process.getuid()}/com.codexpad.tunnel`], true);
    return;
  }
  const home = serviceHome();
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  fs.mkdirSync(launchAgents, { recursive: true });
  const runnerPath = path.join(home, "run-bridge.sh");
  fs.writeFileSync(runnerPath, bridgeRunner(), { mode: 0o700 });
  const launchArgs = ["/bin/sh", runnerPath];
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${xml(label)}</string>
  <key>ProgramArguments</key>
  <array>${launchArgs.map((value) => `\n    <string>${xml(value)}</string>`).join("")}
  </array>
  <key>WorkingDirectory</key><string>${xml(options.root)}</string>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>${xml(process.env.PATH || "/usr/local/bin:/usr/bin:/bin")}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>${xml(path.join(home, "bridge.log"))}</string>
  <key>StandardErrorPath</key><string>${xml(path.join(home, "bridge.error.log"))}</string>
</dict>
</plist>
`;
  fs.writeFileSync(plistPath, plist, { mode: 0o600 });
  run("launchctl", ["bootout", `gui/${process.getuid()}`, plistPath], true);
  run("launchctl", ["bootstrap", `gui/${process.getuid()}`, plistPath]);
  run("launchctl", ["kickstart", "-k", `gui/${process.getuid()}/${label}`], true);
  console.log(`Installed and started ${plistPath}`);
  console.log(`Logs: ${path.join(home, "bridge.log")}`);
  if (options.tunnelConfig) installTunnelAgent(home, launchAgents);
}

function bridgeRunner() {
  const command = programArgs.map(shellQuote).join(" ");
  return `#!/bin/sh
# Generated by codex-pad install-service. macOS marks rarely used files as
# "dataless" when the disk is nearly full; launchd background processes then
# get EPERM/EAGAIN reading them. Warm them from a normal context first.
ROOT=${shellQuote(options.root)}
warm() {
  [ -d "$1" ] || return 0
  find "$1" -type f -size +0 -print0 2>/dev/null | while IFS= read -r -d '' file; do
    case "$(ls -lO "$file" 2>/dev/null)" in
      *dataless*) cat "$file" >/dev/null 2>&1 || true ;;
    esac
  done
}
warm "$ROOT/server"
warm "$ROOT/web"
warm "$ROOT/node_modules"
warm "$ROOT/scripts"
exec ${command}
`;
}

function installTunnelAgent(home, launchAgents) {
  const label = "com.codexpad.tunnel";
  const plistPath = path.join(launchAgents, `${label}.plist`);
  if (!fs.existsSync(options.tunnelConfig)) {
    throw new Error(`tunnel config not found: ${options.tunnelConfig}`);
  }
  const binary = findCloudflared();
  const args = [binary, "tunnel", "--config", options.tunnelConfig, "--no-autoupdate", "run", options.tunnelId];
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${xml(label)}</string>
  <key>ProgramArguments</key>
  <array>${args.map((value) => `\n    <string>${xml(value)}</string>`).join("")}
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>5</integer>
  <key>StandardOutPath</key><string>${xml(path.join(home, "tunnel.log"))}</string>
  <key>StandardErrorPath</key><string>${xml(path.join(home, "tunnel.error.log"))}</string>
</dict>
</plist>
`;
  fs.writeFileSync(plistPath, plist, { mode: 0o600 });
  run("launchctl", ["bootout", `gui/${process.getuid()}`, plistPath], true);
  run("launchctl", ["bootstrap", `gui/${process.getuid()}`, plistPath]);
  console.log(`Installed and started ${plistPath}`);
  console.log(`Logs: ${path.join(home, "tunnel.log")}`);
}

function findCloudflared() {
  if (options.cloudflared) return options.cloudflared;
  const which = spawnSync("which", ["cloudflared"], { encoding: "utf8" });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
  const fallback = "/opt/homebrew/bin/cloudflared";
  if (fs.existsSync(fallback)) return fallback;
  throw new Error("cloudflared not found. Pass --cloudflared <path>.");
}

function runSystemd() {
  const home = serviceHome();
  const units = path.join(os.homedir(), ".config", "systemd", "user");
  const unitPath = path.join(units, "codex-pad.service");
  if (options.action === "uninstall") {
    run("systemctl", ["--user", "disable", "--now", "codex-pad.service"], true);
    if (fs.existsSync(unitPath)) fs.unlinkSync(unitPath);
    run("systemctl", ["--user", "daemon-reload"], true);
    console.log(`Removed ${unitPath}`);
    return;
  }
  if (options.action === "status") {
    run("systemctl", ["--user", "status", "codex-pad.service"], true);
    return;
  }
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  fs.mkdirSync(units, { recursive: true });
  const execStart = programArgs.map(systemdQuote).join(" ");
  const unit = `[Unit]
Description=Codex Pad bridge
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${systemdPath(options.root)}
ExecStart=${execStart}
Restart=on-failure
RestartSec=2
Environment=PATH=${process.env.PATH || "/usr/local/bin:/usr/bin:/bin"}

[Install]
WantedBy=default.target
`;
  fs.writeFileSync(unitPath, unit, { mode: 0o600 });
  run("systemctl", ["--user", "daemon-reload"]);
  run("systemctl", ["--user", "enable", "codex-pad.service"]);
  run("systemctl", ["--user", "restart", "codex-pad.service"]);
  console.log(`Installed and started ${unitPath}`);
  console.log("Tip: run `sudo loginctl enable-linger $USER` if the service should survive logout.");
}

function run(command, args, ignoreFailure = false) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0 && !ignoreFailure) {
    throw new Error(`${command} ${args.join(" ")} failed with status ${result.status}`);
  }
}

function xml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", `'\\''`)}'`;
}

function systemdQuote(value) {
  return `"${String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function systemdPath(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll(" ", "\\x20")
    .replaceAll('"', "\\x22")
    .replaceAll("'", "\\x27");
}
