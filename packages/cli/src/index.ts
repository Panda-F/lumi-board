#!/usr/bin/env bun
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { LumiStore } from "@lumi-board/core";
import type {
  AgentProvider,
  LumiColumn,
  TodoMicroState,
} from "@lumi-board/schema";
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
Lumi CLI v1.2.0 — Chika Desktop Pet & Herdr Native Kanban Toolkit

Usage:
  lumi ls [--json] [--column idea|todo|verify|done]   List cards (supports JSON for Herdr/Pet)
  lumi idea "<title>" [--summary "..."] [--tag x]     Capture raw spark into Column 1 (想法)
  lumi spec <code|id> --spec "..." [--agent codex]    Promote card to Column 2 (TODO)
  lumi progress <code|id> --state building [--pane t1] Update TODO state or Herdr terminal link
  lumi verify <code|id> --media <path> [--caption ..] Attach E2E screenshot/video & move to 待检验
  lumi reject <code|id> --reason "..."                Send card from 待检验 back to TODO:building
  lumi approve <code|id> [--quote "..."]              Human sign-off to Column 4 (已完成 · 荣誉墙)
  lumi archive <code|id>                              Move card to Icebox (冰封舱)
  lumi pet [launch]                                   Launch standalone Chika Desktop Pet (LumiPet.app)
  lumi herdr install                                  Install native GPUI Kanban mod & layout into Herdr
  lumi herdr open                                     Open Lumi Kanban tab directly inside running Herdr
  lumi setup                                          Register Lumi MCP & Skill across local agents
  lumi start [--port 43210]                           (Optional) Start HTTP/WS bridge daemon
`);
}

export async function installHerdrIntegration(store: LumiStore): Promise<void> {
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
  const avatarSrc = fs.existsSync(
    path.join(REPO_ROOT, "apps/pet/src/assets/chika-wave.png"),
  )
    ? path.join(REPO_ROOT, "apps/pet/src/assets/chika-wave.png")
    : path.join(REPO_ROOT, "assets/mascot/lumi-avatar.png");
  const avatarDest = path.join(destMod, "assets/chika-badge.png");
  const tmpAvatar = path.join(os.tmpdir(), "lumi-chika-badge.png");
  fs.copyFileSync(avatarSrc, tmpAvatar);
  if (process.platform === "darwin") {
    Bun.spawnSync(["/usr/bin/sips", "-Z", "128", tmpAvatar], {
      stdout: "ignore",
      stderr: "ignore",
    });
  }
  fs.copyFileSync(tmpAvatar, avatarDest);

  // Mirror `~/.lumi/media` into real directory `mods/lumi-board/media` atomically
  // (Herdr's Rust asset loader sandboxes `image("mods/...")` and watches file saves)
  const mediaDir = path.join(destMod, "media");
  try {
    const lstat = fs.lstatSync(mediaDir);
    if (lstat.isSymbolicLink() || lstat.isFile()) {
      fs.unlinkSync(mediaDir);
    }
  } catch {
    // Does not exist yet
  }
  fs.mkdirSync(mediaDir, { recursive: true });
  if (fs.existsSync(store.mediaDir)) {
    const tmpMedia = path.join(os.tmpdir(), `lumi-herdr-media-${process.pid}`);
    fs.rmSync(tmpMedia, { recursive: true, force: true });
    fs.cpSync(store.mediaDir, tmpMedia, { recursive: true, force: true });
    if (process.platform === "darwin") {
      for (const sub of fs.readdirSync(tmpMedia)) {
        const subDir = path.join(tmpMedia, sub);
        if (!fs.statSync(subDir).isDirectory()) continue;
        for (const f of fs.readdirSync(subDir)) {
          if (/\.(png|jpe?g|webp)$/i.test(f)) {
            Bun.spawnSync(
              ["/usr/bin/sips", "-Z", "720", path.join(subDir, f)],
              { stdout: "ignore", stderr: "ignore" },
            );
          }
        }
      }
    }
    fs.cpSync(tmpMedia, mediaDir, { recursive: true, force: true });
    fs.rmSync(tmpMedia, { recursive: true, force: true });
  }

  fs.copyFileSync(srcLayout, destLayout);

  console.log(`✓ Installed Herdr GPUI Kanban Mod -> ${destMod}`);
  console.log(`✓ Synced E2E Media Vault -> ${mediaDir}`);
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

  const store = new LumiStore();

  if (cmd === "start") {
    const port = Number(getFlag(args, "--port") ?? 43210);
    const inst = startLumiServer({ port, repoRootDir: REPO_ROOT });
    console.log(`✓ Lumi Daemon listening on ${inst.url}`);
    return;
  }

  if (cmd === "herdr") {
    const sub = args[1] ?? "open";
    if (sub === "install") {
      await installHerdrIntegration(store);
      return;
    }
    if (sub === "open") {
      const herdrAppBin = path.join(os.homedir(), ".local/bin/herdr-app");
      let existingTabId: string | null = null;
      try {
        const lsProc = Bun.spawn([herdrAppBin, "ls"], {
          stdout: "pipe",
          stderr: "ignore",
        });
        const lsText = await new Response(lsProc.stdout).text();
        await lsProc.exited;
        const parsed = JSON.parse(lsText) as {
          spaces?: Array<{
            active?: boolean;
            tabs?: Array<{ id: string; name?: string }>;
          }>;
        };
        const activeSpace =
          parsed.spaces?.find((s) => s.active) ?? parsed.spaces?.[0];
        const found = activeSpace?.tabs?.find(
          (t) => t.name === "Lumi Board" || t.name === "Lumi 看板",
        );
        if (found?.id) existingTabId = found.id;
      } catch {
        // Fallback to creating a new tab
      }

      const tabTitle = store.getLocale() === "zh" ? "Lumi 看板" : "Lumi Board";
      const proc = Bun.spawn(
        existingTabId
          ? [herdrAppBin, "do", "tab.select", JSON.stringify({ id: existingTabId })]
          : [
              herdrAppBin,
              "do",
              "tab.new",
              JSON.stringify({ name: tabTitle, mod: "lumi-board" }),
            ],
        { stdout: "pipe", stderr: "pipe" },
      );
      await proc.exited;
      if (process.platform === "darwin") {
        Bun.spawn(["open", "-a", "Herdr"], { stdout: "ignore", stderr: "ignore" });
      }
      console.log(
        existingTabId
          ? `✓ Focused existing Lumi Kanban tab (${existingTabId}) inside Herdr`
          : "✓ Opened Lumi Kanban tab inside Herdr",
      );
      return;
    }
  }

  if (cmd === "pet") {
    const appBundle = path.join(REPO_ROOT, "apps/pet/dist/LumiPet.app");
    if (fs.existsSync(appBundle)) {
      Bun.spawn(["open", appBundle], { stdout: "ignore", stderr: "ignore" });
      console.log(`✓ Launched Chika Desktop Pet (${appBundle})`);
    } else {
      console.error(`LumiPet.app not built yet. Run: bun run build:pet`);
      process.exit(1);
    }
    return;
  }

  if (cmd === "setup") {
    await setupAgentEcosystem();
    return;
  }

  if (cmd === "ls" || cmd === "status") {
    const col = getFlag(args, "--column") as LumiColumn | undefined;
    const q = getFlag(args, "-q") ?? getFlag(args, "--query");
    const includeIcebox = hasFlag(args, "--all") || col === "icebox";
    const cards = store.listCards({ column: col, q, includeIcebox }).map((c) => {
      // Backfill relative media path for older seeded cards so Herdr GPUI `image()` resolves directly
      const evs = c.verification.evidence.map((ev) => ({
        ...ev,
        herdrRelPath:
          ev.thumbnailUri ??
          (ev.kind === "image" && ev.uri.startsWith("/api/v1/media/")
            ? ev.uri.slice("/api/v1/media/".length)
            : undefined),
        absPath: ev.uri.startsWith("/api/v1/media/")
          ? store.resolveMediaPath(ev.uri.slice("/api/v1/media/".length))
          : undefined,
      }));
      return {
        ...c,
        verification: { ...c.verification, evidence: evs },
      };
    });
    const stats = store.getStats();

    if (hasFlag(args, "--json")) {
      console.log(
        JSON.stringify({
          ok: true,
          locale: store.getLocale(),
          dataDir: store.dataDir,
          cardsDir: store.cardsDir,
          mediaDir: store.mediaDir,
          stats,
          cards,
        }),
      );
      return;
    }

    console.log(
      `Lumi Board · 想法:${stats.counts.idea}  TODO:${stats.counts.todo}  待检验:${stats.counts.verify}  已完成:${stats.counts.done}\n`,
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
      sourceNote: getFlag(args, "--source") ?? "Lumi",
      tags: tagsRaw ? tagsRaw.split(",").map((t) => t.trim()) : [],
    });
    if (hasFlag(args, "--json")) {
      console.log(JSON.stringify({ ok: true, card }));
    } else {
      console.log(`✓ Created [${card.code}] in 想法: ${card.title}`);
    }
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
    const agentName = getFlag(args, "--agent-name") ?? agent;
    const branch = getFlag(args, "--branch");
    const pane = getFlag(args, "--pane");
    const checklistRaw = getFlag(args, "--checklist");
    const res = store.draftSpec(id, {
      specMarkdown: spec,
      checklist: checklistRaw
        ? checklistRaw.split("|").map((s) => s.trim()).filter(Boolean)
        : undefined,
      assignee: agent
        ? { provider: agent, displayName: agentName ?? agent }
        : undefined,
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
    if (!id) {
      console.error("Usage: lumi progress <code|id> [--state ready|building|blocked] [--pane t1]");
      process.exit(1);
    }
    const existing = store.getCard(id);
    if (!existing) {
      console.error(`✗ Card not found: ${id}`);
      process.exit(1);
    }
    const state = (getFlag(args, "--state") ?? existing.todoState) as
      | TodoMicroState
      | undefined;
    const agent = getFlag(args, "--agent") as AgentProvider | undefined;
    const updated = store.updateCard(id, {
      todoState: state,
      blockedReason: getFlag(args, "--reason") ?? existing.blockedReason,
      assignee: agent
        ? {
            provider: agent,
            displayName: getFlag(args, "--agent-name") ?? agent,
          }
        : existing.assignee,
      workspace: {
        branch: getFlag(args, "--branch") ?? existing.workspace?.branch,
        herdrTerminalId:
          getFlag(args, "--pane") ?? existing.workspace?.herdrTerminalId,
      },
    });
    console.log(`✓ Updated [${updated?.code}]`);
    return;
  }

  if (cmd === "verify") {
    const id = args[1];
    const media = getFlag(args, "--media");
    if (!id) {
      console.error("Usage: lumi verify <code|id> [--media <screenshot-or-video-path>]");
      process.exit(1);
    }
    if (media) {
      const caption = getFlag(args, "--caption") ?? path.basename(media);
      const repro = getFlag(args, "--cmd");
      const agent = (getFlag(args, "--agent") ?? "human") as AgentProvider;
      store.attachEvidenceFromFile(id, {
        filePath: media,
        caption,
        reproduceCommand: repro,
        capturedBy: agent,
      });
    }
    const res = store.transitionColumn(id, "verify", "agent");
    if (!res.ok) {
      console.error(`✗ [${res.code}] ${res.message}`);
      process.exit(1);
    }
    console.log(`✓ Submitted [${res.card.code}] -> 待检验`);
    return;
  }

  if (cmd === "reject") {
    const id = args[1];
    const reason = getFlag(args, "--reason") ?? "视觉细节需微调";
    if (!id) {
      console.error("Usage: lumi reject <code|id> --reason \"...\"");
      process.exit(1);
    }
    const card = store.rejectVerification(id, { reason });
    if (!card) {
      console.error(`✗ Card not found: ${id}`);
      process.exit(1);
    }
    console.log(`✓ Rejected [${card.code}] -> TODO:building`);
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

  if (cmd === "archive") {
    const id = args[1];
    if (!id) process.exit(1);
    store.transitionColumn(id, "icebox", "human");
    console.log(`✓ Archived ${id} -> Icebox`);
    return;
  }

  if (cmd === "rm" || cmd === "delete") {
    const id = args[1];
    if (!id) {
      console.error("Usage: lumi rm <code|id>");
      process.exit(1);
    }
    const ok = store.deleteCard(id);
    if (!ok) {
      console.error(`✗ Card not found: ${id}`);
      process.exit(1);
    }
    console.log(`✓ Deleted ${id}`);
    return;
  }

  if (cmd === "clear") {
    if (!hasFlag(args, "--yes")) {
      console.error("Usage: lumi clear --yes");
      process.exit(1);
    }
    const count = store.clearAllCards();
    console.log(`✓ Cleared ${count} cards from ${store.cardsDir}`);
    return;
  }

  if (cmd === "lang" || cmd === "locale") {
    const target = args[1];
    const current = store.getLocale();
    if (!target) {
      console.log(current);
      return;
    }
    const next: "en" | "zh" =
      target === "toggle"
        ? current === "en"
          ? "zh"
          : "en"
        : target.startsWith("zh")
          ? "zh"
          : "en";
    store.setLocale(next);
    console.log(`✓ Switched Lumi locale -> ${next}`);
    return;
  }

  printHelp();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
