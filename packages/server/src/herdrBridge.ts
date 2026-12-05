import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

function resolveBin(name: string): string | null {
  const candidates = [
    path.join(os.homedir(), ".local/bin", name),
    path.join("/opt/homebrew/bin", name),
    path.join("/usr/local/bin", name),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

export interface HerdrTerminalInfo {
  id: string;
  title?: string;
  cwd?: string;
  status?: string;
}

export async function getHerdrRuntimeStatus(): Promise<{
  installed: boolean;
  running: boolean;
  terminals: HerdrTerminalInfo[];
}> {
  const herdrApp = resolveBin("herdr-app");
  if (!herdrApp) {
    return { installed: false, running: false, terminals: [] };
  }

  try {
    const proc = Bun.spawn([herdrApp, "ls"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, exitCode] = await Promise.all([
      new Response(proc.stdout).text(),
      proc.exited,
    ]);
    if (exitCode !== 0) {
      return { installed: true, running: false, terminals: [] };
    }

    const terminals: HerdrTerminalInfo[] = [];
    for (const line of stdout.split("\n")) {
      const match = line.match(/\b(t\d+)\b/);
      if (match?.[1]) {
        terminals.push({ id: match[1], title: line.trim() });
      }
    }
    return { installed: true, running: true, terminals };
  } catch {
    return { installed: true, running: false, terminals: [] };
  }
}

export async function focusHerdrTerminal(
  terminalId: string,
): Promise<{ ok: boolean; error?: string }> {
  const herdrApp = resolveBin("herdr-app");
  if (!herdrApp) {
    return { ok: false, error: "本机未检测到 ~/.local/bin/herdr-app" };
  }

  const proc = Bun.spawn(
    [herdrApp, "do", "pane.focus", "--terminal", terminalId],
    { stdout: "pipe", stderr: "pipe" },
  );
  const [stderr, exitCode] = await Promise.all([
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    return {
      ok: false,
      error: stderr.trim() || `无法聚焦 Herdr 终端 ${terminalId}（请确认 Herdr 窗口已打开）`,
    };
  }

  if (process.platform === "darwin") {
    Bun.spawn(["open", "-a", "Herdr"], { stdout: "ignore", stderr: "ignore" });
  }
  return { ok: true };
}

export async function dispatchCardToHerdr(input: {
  title: string;
  agentCmd: string[];
  taskPrompt: string;
}): Promise<{ ok: boolean; terminal?: string; tab?: string; error?: string }> {
  const herdrApp = resolveBin("herdr-app");
  if (!herdrApp) {
    return { ok: false, error: "本机未检测到 ~/.local/bin/herdr-app" };
  }

  const proc = Bun.spawn(
    [
      herdrApp,
      "do",
      "tab.new",
      "--name",
      input.title.slice(0, 28),
      "--argv",
      JSON.stringify(input.agentCmd),
      "--task",
      input.taskPrompt,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    return { ok: false, error: stderr.trim() || stdout.trim() || "Herdr 派单失败" };
  }

  try {
    const parsed = JSON.parse(stdout) as { terminal?: string; tab?: string };
    if (process.platform === "darwin") {
      Bun.spawn(["open", "-a", "Herdr"], { stdout: "ignore", stderr: "ignore" });
    }
    return { ok: true, terminal: parsed.terminal, tab: parsed.tab };
  } catch {
    return { ok: true };
  }
}
