#!/usr/bin/env bun
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { LumiStore } from "@lumi-board/core";
import type { AgentProvider, LumiColumn, TodoMicroState } from "@lumi-board/schema";
import { startLumiServer } from "@lumi-board/server";

const REPO_ROOT = path.resolve(import.meta.dir, "../../..");

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx !== -1 && idx + 1 < args.length) return args[idx + 1];
  const eq = args.find((a) => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}

function hasFlag(args: string[], name: string): boolean {
  return args.includes(name);
}

function printHelp(): void {
  console.log(`
Lumi Board CLI v1.0.0 — Personal AI Engineering Studio

Usage:
  lumi start [--port 43210] [--open]             Start local Studio daemon + WebSocket server
  lumi ls [--column idea|todo|verify|done]       List cards across the 4 columns
  lumi idea "<title>" [--summary "..."]          Capture a raw spark into Column 1 (想法)
  lumi spec <code|id> --spec "..." [--agent agy] Promote card to Column 2 (TODO) with spec
  lumi progress <code|id> --state building       Update TODO state (ready|building|blocked)
  lumi verify <code|id> --media <path>           Attach E2E screenshot/video & move to 待检验
  lumi approve <code|id> [--quote "..."]         Human sign-off to Column 4 (已完成 · 荣誉墙)
  lumi herdr install                             Install native GPUI mod & layout into Herdr
  lumi setup                                     Register Lumi MCP & Skill across local agents
`);
}

async function installHerdrIntegration(): Promise<void> {
  const herdrHome =
    process.env.HERDR_APP_HOME ?? path.join(os.homedir(), ".config/herdr-app");
  const srcMod = path.join(REPO_ROOT, "integrations/herdr/mods/lumi-board");
  const srcLayout = path.join(
    REPO_ROOT,
    "integrations/herdr/layouts/lumi-board.json",
  );

  const destMod = path.join(herdrHome, "mods/lumi-board");
  const destLayout = path.join(herdrHome, "layouts/lumi-board.json");

  fs.mkdirSync(path.join(destMod, "assets"), { recursive: true });
  fs.mkdirSync(path.dirname(destLayout), { recursive: true });

  fs.copyFileSync(
    path.join(srcMod, "main.js"),
    path.join(destMod, "main.js"),
  );
  fs.copyFileSync(
    path.join(srcMod, "mod.json"),
    path.join(destMod, "mod.json"),
  );
  fs.copyFileSync(
    path.join(REPO_ROOT, "assets/mascot/lumi-avatar.png"),
    path.join(destMod, "assets/lumi-avatar.png"),
  );
  fs.copyFileSync(srcLayout, destLayout);

  console.log(`✓ Installed Herdr GPUI Mod -> ${destMod}`);
  console.log(`✓ Installed Herdr Split Layout -> ${destLayout}`);

  const herdrAppBin = path.join(os.homedir(), ".local/bin/herdr-app");
  if (fs.existsSync(herdrAppBin)) {
    const proc = Bun.spawn([herdrAppBin, "check", destMod], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code === 0) {
      console.log(`✓ ${out.trim()}`);
    } else {
      console.error(`✗ herdr-app check failed: ${err || out}`);
      process.exit(1);
    }
  }
}

async function setupAgentEcosystem(): Promise<void> {
  const bunBin = process.execPath;
  const mcpEntry = path.join(REPO_ROOT, "packages/mcp/src/index.ts");
  const skillSrc = path.join(
    REPO_ROOT,
    "integrations/skills/lumi-board/SKILL.md",
  );

  // 1. Update workspace `.mcp.json` (portable) & Antigravity global `~/.gemini/config/mcp_config.json` (absolute)
  const targets: Array<{ path: string; cmd: string; entry: string }> = [
    {
      path: path.join(REPO_ROOT, ".mcp.json"),
      cmd: "bun",
      entry: "./packages/mcp/src/index.ts",
    },
    {
      path: path.join(os.homedir(), ".gemini/config/mcp_config.json"),
      cmd: bunBin,
      entry: mcpEntry,
    },
  ];

  for (const t of targets) {
    fs.mkdirSync(path.dirname(t.path), { recursive: true });
    let existing: { mcpServers?: Record<string, unknown> } = {};
    if (fs.existsSync(t.path)) {
      try {
        existing = JSON.parse(fs.readFileSync(t.path, "utf8"));
      } catch {
        existing = {};
      }
    }
    existing.mcpServers = {
      ...existing.mcpServers,
      "lumi-board": {
        command: t.cmd,
        args: ["run", t.entry],
      },
    };
    fs.writeFileSync(t.path, JSON.stringify(existing, null, 2) + "\n", "utf8");
    console.log(`✓ Registered lumi-board MCP in ${t.path}`);
  }

  // 2. Install Portable Skill into Codex (`~/.codex/skills/lumi-board`) & OpenClaw (`~/.openclaw/workspace/skills/lumi-board`)
  const skillTargets = [
    path.join(os.homedir(), ".codex/skills/lumi-board/SKILL.md"),
    ...(fs.existsSync(path.join(os.homedir(), ".openclaw/workspace"))
      ? [
          path.join(
            os.homedir(),
            ".openclaw/workspace/skills/lumi-board/SKILL.md",
          ),
        ]
      : []),
  ];

  for (const dest of skillTargets) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(skillSrc, dest);
    console.log(`✓ Installed Lumi Board Skill -> ${dest}`);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    printHelp();
    return;
  }

  if (cmd === "start") {
    const port = Number(getFlag(args, "--port") ?? 43210);
    const inst = startLumiServer({ port, repoRootDir: REPO_ROOT });
    console.log(`✓ Lumi Board Studio live at ${inst.url}`);
    console.log(`  Local Markdown vault: ${inst.store.cardsDir}`);
    if (hasFlag(args, "--open") && process.platform === "darwin") {
      Bun.spawn(["open", inst.url], { stdout: "ignore", stderr: "ignore" });
    }
    return;
  }

  if (cmd === "herdr" && args[1] === "install") {
    await installHerdrIntegration();
    return;
  }

  if (cmd === "setup") {
    await setupAgentEcosystem();
    return;
  }

  const store = new LumiStore();
  store.ensureSeeded(REPO_ROOT);

  if (cmd === "ls" || cmd === "status") {
    const col = getFlag(args, "--column") as LumiColumn | undefined;
    const q = getFlag(args, "-q") ?? getFlag(args, "--query");
    const cards = store.listCards({ column: col, q });
    const stats = store.getStats();
    console.log(
      `Lumi Board · 想法:${stats.counts.idea}  TODO:${stats.counts.todo}  待检验:${stats.counts.verify}  已完成:${stats.counts.done} (Avg ${stats.avgCycleMinutes}m)\n`,
    );
    for (const c of cards) {
      const stateTag =
        c.column === "todo" && c.todoState ? `:${c.todoState}` : "";
      const agentTag = c.assignee ? ` @${c.assignee.displayName}` : "";
      console.log(
        `[${c.column}${stateTag}] ${(c.code ?? c.id).padEnd(9)} ${c.title}${agentTag}`,
      );
    }
    return;
  }

  if (cmd === "idea") {
    const title = args[1];
    if (!title || title.startsWith("--")) {
      console.error("Error: lumi idea \"<title>\" requires a title.");
      process.exit(1);
    }
    const summary = getFlag(args, "--summary");
    const tagsRaw = getFlag(args, "--tag");
    const card = store.createIdea({
      title,
      summary,
      sourceNote: "lumi CLI",
      tags: tagsRaw ? tagsRaw.split(",").map((t) => t.trim()) : [],
    });
    console.log(`✓ Created [${card.code}] in 想法: ${card.title}`);
    return;
  }

  if (cmd === "spec") {
    const id = args[1];
    const spec = getFlag(args, "--spec");
    if (!id || !spec) {
      console.error("Usage: lumi spec <code|id> --spec \"<technical plan>\"");
      process.exit(1);
    }
    const agent = getFlag(args, "--agent") as AgentProvider | undefined;
    const branch = getFlag(args, "--branch");
    const pane = getFlag(args, "--pane");
    const res = store.draftSpec(id, {
      specMarkdown: spec,
      assignee: agent ? { provider: agent, displayName: agent } : undefined,
      workspace: { branch, herdrTerminalId: pane },
    });
    if (!res.ok) {
      console.error(`✗ [${res.code}] ${res.message}`);
      process.exit(1);
    }
    console.log(`✓ Promoted [${res.card.code}] -> TODO (${res.card.todoState})`);
    return;
  }

  if (cmd === "progress") {
    const id = args[1];
    const state = getFlag(args, "--state") as TodoMicroState | undefined;
    if (!id || !state) {
      console.error("Usage: lumi progress <code|id> --state ready|building|blocked");
      process.exit(1);
    }
    const updated = store.updateCard(id, {
      todoState: state,
      blockedReason: getFlag(args, "--reason"),
      workspace: {
        branch: getFlag(args, "--branch"),
        herdrTerminalId: getFlag(args, "--pane"),
      },
    });
    if (!updated) {
      console.error(`✗ Card not found: ${id}`);
      process.exit(1);
    }
    console.log(`✓ Updated [${updated.code}] -> TODO:${updated.todoState}`);
    return;
  }

  if (cmd === "verify") {
    const id = args[1];
    const media = getFlag(args, "--media");
    if (!id || !media) {
      console.error(
        "Usage: lumi verify <code|id> --media <screenshot-or-video-path> [--caption \"...\"]",
      );
      process.exit(1);
    }
    const caption = getFlag(args, "--caption") ?? path.basename(media);
    const repro = getFlag(args, "--cmd");
    const agent = (getFlag(args, "--agent") ?? "other") as AgentProvider;
    store.attachEvidenceFromFile(id, {
      filePath: media,
      caption,
      reproduceCommand: repro,
      capturedBy: agent,
    });
    const res = store.transitionColumn(id, "verify", "agent");
    if (!res.ok) {
      console.error(`✗ [${res.code}] ${res.message}`);
      process.exit(1);
    }
    console.log(`✓ Submitted [${res.card.code}] -> 待检验 (visual proof archived)`);
    return;
  }

  if (cmd === "approve") {
    const id = args[1];
    if (!id) {
      console.error("Usage: lumi approve <code|id> [--quote \"...\"]");
      process.exit(1);
    }
    const res = store.transitionColumn(id, "done", "human", {
      lumiQuote: getFlag(args, "--quote"),
    });
    if (!res.ok) {
      console.error(`✗ [${res.code}] ${res.message}`);
      process.exit(1);
    }
    console.log(
      `✓ Minted Edition ${res.card.trophy?.editionNumber} [${res.card.code}] -> 已完成`,
    );
    return;
  }

  printHelp();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
