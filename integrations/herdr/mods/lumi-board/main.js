import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import {
  agents,
  checking,
  closeOverlay,
  exec,
  home,
  notify,
  openOverlay,
  pickFiles,
  props,
  run,
  theme,
  watchFolder,
} from "herdr";

const AGENT_CHOICES = [
  { key: "claude", label: "Claude Code", cmd: ["claude"] },
  { key: "codex", label: "Codex", cmd: ["codex", "--no-daemon"] },
  { key: "agy", label: "Antigravity", cmd: ["agy"] },
];

const I18N = {
  en: {
    boardTitle: "Lumi Board",
    allTab: "All",
    cols: { idea: "Idea", todo: "TODO", verify: "Verify", done: "Done" },
    segWidths: { all: 42, idea: 46, todo: 54, verify: 52, done: 50 },
    addIdeaBtn: "+ Idea",
    summonPetBtn: "🎀 Chika Pet",
    langToggleBtn: "中文",
    todoLabels: { ready: "Ready", building: "Active", blocked: "Blocked" },
    termBlocked: "● Blocked",
    termWorking: "● Running",
    unassigned: "Unassigned",
    specBtn: "Spec →",
    dispatchBtn: "▶ Dispatch",
    uploadBtn: "Proof",
    verifyBtn: "Verify",
    reviewBtn: "Review",
    approveBtn: "✓ Approve",
    deleteBtn: "Delete",
    closeBtn: "Close",
    liveSessionTag: "LIVE TERMINAL",
    trackLiveBtn: "+ Track",
    emptyHint: {
      idea: "No ideas yet — type in the top bar to capture",
      todo: "No active specs yet",
      verify: "No tasks awaiting E2E verification",
      done: "No verified trophies yet",
    },
    specDlgTitle: "Draft Technical Spec",
    specLabel: "Technical Plan & E2E Scope",
    assignAgentLabel: "Assign Coding Agent",
    saveTodoOnly: "Move to TODO",
    saveAndLaunch: "▶ Promote & Launch Terminal",
    defaultSpecTpl: (title) =>
      `Implement "${title}" and attach a real E2E screenshot or screen recording before moving to Verify.`,
    dispatchPrompt: (code, title, spec) =>
      `Complete Lumi Board task [${code}]: ${title}\n\nTechnical Spec:\n${spec}\n\nWhen finished, attach a real E2E screenshot or video via lumi_submit_for_verification or \`lumi verify\`.`,
    openVideo: "▶ Play Recording",
    openImage: "↗ Open Original",
    rejectBtn: "Send Back",
    defaultRejectReason: "Visual polish needed on E2E review",
    approvedlgBtn: "✓ Approve to Done",
    pickProofPrompt: "Select real E2E screenshot or screen recording",
    gateBlockedTitle: "Chika PoW Gate Blocked",
    gateBlockedBody:
      "Real E2E visual proof (screenshot or video) is required before entering Verify. Click 'Proof' to attach.",
    submittedTitle: "Submitted to Verify",
    submittedBody: (code) => `${code} E2E proof archived`,
    approvedTitle: "Hall of Fame Minted!",
    approvedBody: (title) => `${title} verified — Chika earned Ramen Coins!`,
  },
  zh: {
    boardTitle: "Lumi 看板",
    allTab: "四列全览",
    cols: { idea: "想法", todo: "TODO", verify: "待检验", done: "已完成" },
    segWidths: { all: 68, idea: 46, todo: 54, verify: 56, done: 56 },
    addIdeaBtn: "+ 灵感",
    summonPetBtn: "🎀 千花桌宠",
    langToggleBtn: "EN",
    todoLabels: { ready: "待开工", building: "施工中", blocked: "待确认" },
    termBlocked: "● 终端阻塞",
    termWorking: "● 终端运行中",
    unassigned: "未指派",
    specBtn: "立项 →",
    dispatchBtn: "▶ 派单",
    uploadBtn: "传图",
    verifyBtn: "提测",
    reviewBtn: "审阅 / 打回",
    approveBtn: "✓ 通过",
    deleteBtn: "删除",
    closeBtn: "关闭",
    liveSessionTag: "实时终端",
    trackLiveBtn: "+ 纳管",
    emptyHint: {
      idea: "暂无想法，在右上方输入即可秒记",
      todo: "暂无进行中的方案",
      verify: "暂无待端到端检验的任务",
      done: "暂无已验收归档卡片",
    },
    specDlgTitle: "立项排方案",
    specLabel: "技术方案摘要 (Spec)",
    assignAgentLabel: "指派智能体",
    saveTodoOnly: "仅移入 TODO",
    saveAndLaunch: "▶ 立项并拉起终端开工",
    defaultSpecTpl: (title) =>
      `实现「${title}」，完成后附上真实端到端截图或录屏提交待检验。`,
    dispatchPrompt: (code, title, spec) =>
      `请完成看板任务 [${code}]：${title}\n\n技术方案：\n${spec}\n\n完成后请通过 lumi_submit_for_verification 或 lumi verify 附上真实截图或录屏进入待检验列。`,
    openVideo: "▶ 播放原片录屏",
    openImage: "↗ 系统大图预览",
    rejectBtn: "打回重修",
    defaultRejectReason: "视觉细节需微调",
    approvedlgBtn: "✓ 验收通过",
    pickProofPrompt: "选择端到端实机截图或录屏 (待检验必填证据)",
    gateBlockedTitle: "千花书记 · 纸折扇拦截！",
    gateBlockedBody:
      "没有实机截图或录屏不能进入「待检验」哦，请先点击「传图」选择视觉证据～",
    submittedTitle: "已提交至待检验",
    submittedBody: (code) => `${code} 实机证据已归档`,
    approvedTitle: "验收通过 · 已入驻荣誉墙！",
    approvedBody: (title) => `${title} 已盖章归档，千花桌宠获得拉面币奖励！`,
  },
};

function inferProviderKey(appStr) {
  const s = String(appStr || "").toLowerCase();
  if (s.includes("codex")) return { key: "codex", label: "Codex" };
  if (s.includes("claude")) return { key: "claude", label: "Claude Code" };
  if (s.includes("antigravity") || s.includes("agy")) {
    return { key: "agy", label: "Antigravity" };
  }
  return { key: "other", label: appStr || "Agent" };
}

async function runLumi(args) {
  const script = `${home()}/.local/bin/lumi`;
  const bunCandidates = [
    `${home()}/.bun/bin/bun`,
    "/opt/homebrew/bin/bun",
    "/usr/local/bin/bun",
  ];
  for (const bunBin of bunCandidates) {
    try {
      const res = await exec(bunBin, ["run", script, ...args]);
      if (res && (res.code === 0 || res.stdout || res.stderr)) {
        return res;
      }
    } catch (_e) {
      // Try next candidate
    }
  }
  return exec("/bin/sh", [
    "-c",
    'export PATH="$HOME/.bun/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"; exec lumi "$@"',
    "lumi",
    ...args,
  ]);
}

export default class LumiBoardMod extends View {
  tr(localeOverride) {
    const loc = localeOverride ?? this.locale ?? "en";
    return I18N[loc === "zh" ? "zh" : "en"];
  }

  init(_props, cx) {
    this.handle = cx.focus_handle();
    const p = props() ?? {};
    this.locale = p.locale === "zh" ? "zh" : "en";

    // Dialog Mode A: Spec Incubator (Idea -> TODO)
    if (p.dialog === "spec" && p.card) {
      const copy = this.tr(this.locale);
      this.specAgent = "claude";
      this.specFocused = true;
      this.specInput = InputState.new({
        value: p.card.specMarkdown ?? copy.defaultSpecTpl(p.card.title),
      });
      this.specInput.on("change", (_e, cx) => cx.notify());
      this.specInput.on("focus", (_e, cx) => {
        this.specFocused = true;
        cx.notify();
      });
      this.specInput.on("blur", (_e, cx) => {
        this.specFocused = false;
        cx.notify();
      });
      if (!checking()) {
        this.specInput.focus();
        cx.timer.after(120, () => this.specInput.focus());
      }
      return;
    }

    // Dialog Mode B: High-Res E2E Verification & Lightbox Sheet
    if (p.dialog === "inspect" && p.card) {
      this.reworkFocused = false;
      this.reworkInput = InputState.new({ value: "" });
      this.reworkInput.on("change", (_e, cx) => cx.notify());
      this.reworkInput.on("focus", (_e, cx) => {
        this.reworkFocused = true;
        cx.notify();
      });
      this.reworkInput.on("blur", (_e, cx) => {
        this.reworkFocused = false;
        cx.notify();
      });
      return;
    }

    // Main Board State
    this.cards = [];
    this.boardLoaded = false;
    this.stats = { counts: { idea: 0, todo: 0, verify: 0, done: 0 } };
    this.activeCol = "all";
    this.ideaFocused = false;
    this.watchLoopActive = false;

    this.ideaInput = InputState.new({ value: "" });
    this.ideaInput.on("change", (_e, cx) => cx.notify());
    this.ideaInput.on("focus", (_e, cx) => {
      this.ideaFocused = true;
      cx.notify();
    });
    this.ideaInput.on("blur", (_e, cx) => {
      this.ideaFocused = false;
      cx.notify();
    });
    this.ideaInput.on("submit", (_e, cx) => this.submitQuickIdea(cx));

    if (checking()) return;

    this.reloadBoard(cx);
    this.startWatching(cx);
  }

  close() {
    if (this.currentWatch) {
      this.currentWatch.cancel();
      this.currentWatch = null;
    }
  }

  startWatching(cx) {
    if (this.watchLoopActive) return;
    this.watchLoopActive = true;
    const dir = `${home()}/.lumi/cards`;
    cx.spawn(async (cx) => {
      for (;;) {
        try {
          const w = watchFolder(dir);
          this.currentWatch = w;
          await w;
          this.reloadBoard(cx);
        } catch (_e) {
          break;
        }
      }
    });
  }

  reloadBoard(cx) {
    cx.spawn(async (cx) => {
      try {
        const res = await runLumi(["ls", "--json"]);
        if (res.code === 0 || res.stdout) {
          const parsed = JSON.parse(res.stdout);
          if (parsed.locale === "en" || parsed.locale === "zh") {
            this.locale = parsed.locale;
          }
          if (Array.isArray(parsed.cards)) {
            this.cards = parsed.cards;
            this.boardLoaded = true;
            this.stats = parsed.stats ?? this.stats;
          }
        }
      } catch (_e) {
        // Keep last good state
      }
      cx.notify();
      cx.timer.after(220, (cx2) => cx2.notify());
      cx.timer.after(650, (cx3) => cx3.notify());
    });
  }

  toggleLanguage(cx) {
    const next = this.locale === "en" ? "zh" : "en";
    this.locale = next;
    cx.notify();
    cx.spawn(async (cx) => {
      await runLumi(["lang", next]);
      this.reloadBoard(cx);
    });
  }

  submitQuickIdea(cx) {
    const title = this.ideaInput.value().trim();
    if (!title) return;
    this.ideaInput.set_value("");
    this.ideaInput.blur();
    cx.spawn(async (cx) => {
      await runLumi(["idea", title, "--source", "Herdr"]);
      this.reloadBoard(cx);
    });
  }

  trackLiveAgentSession(liveAgent, cx) {
    const prov = inferProviderKey(liveAgent.app || liveAgent.program?.name);
    const meaningfulTab =
      liveAgent.tab_name && !/^\d+$/.test(String(liveAgent.tab_name))
        ? liveAgent.tab_name
        : "";
    const rawTitle =
      liveAgent.pane_name ||
      [liveAgent.space_name, meaningfulTab || liveAgent.title]
        .filter(Boolean)
        .join(" · ") ||
      `Session ${liveAgent.address}`;
    const cardTitle = `${prov.label} · ${rawTitle}`.slice(0, 72);
    const state =
      liveAgent.status === "blocked"
        ? "blocked"
        : liveAgent.status === "working"
          ? "building"
          : "ready";

    cx.spawn(async (cx) => {
      const createdRes = await runLumi([
        "idea",
        cardTitle,
        "--source",
        "Herdr Live",
        "--json",
      ]);
      if (createdRes.stdout) {
        try {
          const { card } = JSON.parse(createdRes.stdout);
          if (card?.id) {
            await runLumi([
              "spec",
              card.id,
              "--spec",
              `Live Herdr agent session in space "${liveAgent.space_name || "default"}" (terminal ${liveAgent.address}).`,
              "--agent",
              prov.key,
              "--agent-name",
              prov.label,
              "--pane",
              liveAgent.address,
            ]);
            await runLumi(["progress", card.id, "--state", state]);
          }
        } catch (_e) {
          // Ignore parse errors
        }
      }
      this.reloadBoard(cx);
    });
  }

  cycleTodoState(card, cx) {
    const order = ["ready", "building", "blocked"];
    const next = order[(order.indexOf(card.todoState ?? "ready") + 1) % 3];
    cx.spawn(async (cx) => {
      await runLumi(["progress", card.id, "--state", next]);
      this.reloadBoard(cx);
    });
  }

  deleteCardById(card, cx, overlayToClose) {
    cx.spawn(async (cx) => {
      await runLumi(["rm", card.id]);
      if (overlayToClose) closeOverlay(overlayToClose);
      this.reloadBoard(cx);
    });
  }

  dispatchCardAgent(card, agentKey, cx) {
    const copy = this.tr();
    const choice =
      AGENT_CHOICES.find((a) => a.key === agentKey) ?? AGENT_CHOICES[0];
    const prompt = copy.dispatchPrompt(
      card.code ?? card.id,
      card.title,
      card.specMarkdown ?? card.summary ?? "",
    );

    cx.spawn(async (cx) => {
      const created = run("tab.new", {
        name: `${card.code ?? ""} ${card.title}`.trim().slice(0, 22),
        argv: choice.cmd,
        task: prompt,
      });
      const termId = created?.terminal ?? "";
      const args = [
        "progress",
        card.id,
        "--state",
        "building",
        "--agent",
        choice.key,
        "--agent-name",
        choice.label,
      ];
      if (termId) args.push("--pane", termId);
      await runLumi(args);
      this.reloadBoard(cx);
    });
  }

  pickAndSubmitVerify(card, cx) {
    const copy = this.tr();
    cx.spawn(async (cx) => {
      try {
        const picked = await pickFiles({
          prompt: copy.pickProofPrompt,
          multiple: false,
        });
        if (!picked || !picked.length) return;
        const r = await runLumi([
          "verify",
          card.id,
          "--media",
          picked[0],
        ]);
        if (r.code !== 0) {
          notify({
            title: copy.gateBlockedTitle,
            body: r.stderr || copy.gateBlockedBody,
            level: "warning",
          });
        } else {
          notify({
            title: copy.submittedTitle,
            body: copy.submittedBody(card.code ?? ""),
            level: "info",
          });
        }
        this.reloadBoard(cx);
      } catch (_e) {
        // Picker canceled
      }
    });
  }

  trySubmitVerifyDirect(card, cx) {
    const copy = this.tr();
    if (!card.verification?.evidence?.length) {
      notify({
        title: copy.gateBlockedTitle,
        body: copy.gateBlockedBody,
        level: "warning",
      });
      return;
    }
    cx.spawn(async (cx) => {
      await runLumi(["verify", card.id]);
      this.reloadBoard(cx);
    });
  }

  approveToHallOfFame(card, cx, overlayToClose) {
    const copy = this.tr();
    cx.spawn(async (cx) => {
      await runLumi(["approve", card.id]);
      if (overlayToClose) closeOverlay(overlayToClose);
      notify({
        title: copy.approvedTitle,
        body: copy.approvedBody(card.title),
        level: "info",
      });
      this.reloadBoard(cx);
    });
  }

  // ─── Dialog Renderer A: Spec Incubator ───
  renderSpecDialog(card, overlayId) {
    const t = theme();
    const copy = this.tr();
    const saveSpec = (alsoLaunch, cx) => {
      const specVal = this.specInput.value().trim();
      if (specVal.length < 6) return;
      const choice =
        AGENT_CHOICES.find((a) => a.key === this.specAgent) ?? AGENT_CHOICES[0];
      cx.spawn(async (cx) => {
        await runLumi([
          "spec",
          card.id,
          "--spec",
          specVal,
          "--agent",
          choice.key,
          "--agent-name",
          choice.label,
        ]);
        if (overlayId) closeOverlay(overlayId);
        if (alsoLaunch) {
          this.dispatchCardAgent(
            { ...card, specMarkdown: specVal },
            choice.key,
            cx,
          );
        }
      });
    };

    return v_flex()
      .id("lumi-spec-dlg")
      .w_full()
      .p(18)
      .gap(12)
      .bg(t.popover)
      .text_color(t.foreground)
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .child(
            div()
              .text_size(15)
              .font_semibold()
              .child(`${copy.specDlgTitle} · ${card.code ?? ""}`),
          )
          .child(
            h_flex()
              .gap(6)
              .child(
                div()
                  .id("spec-del")
                  .px(8)
                  .p(4)
                  .rounded(6)
                  .bg(t.raised)
                  .text_size(11.5)
                  .text_color(t.blocked)
                  .cursor_pointer()
                  .on_click((_e, cx) =>
                    this.deleteCardById(card, cx, overlayId),
                  )
                  .child(copy.deleteBtn),
              )
              .child(
                div()
                  .id("spec-esc")
                  .px(8)
                  .p(4)
                  .rounded(6)
                  .bg(t.raised)
                  .text_size(11.5)
                  .text_color(t.dim)
                  .cursor_pointer()
                  .on_click(() => overlayId && closeOverlay(overlayId))
                  .child(copy.closeBtn),
              ),
          ),
      )
      .child(
        div()
          .text_size(13.5)
          .font_medium()
          .text_color(t.foreground)
          .child(card.title),
      )
      .child(
        v_flex()
          .gap(6)
          .child(div().text_size(11.5).text_color(t.dim).child(copy.specLabel))
          .child(
            Input.new(this.specInput)
              .h(36)
              .px(10)
              .rounded(8)
              .border_1()
              .border_color(this.specFocused ? t.accent : t.input)
              .bg(t.background)
              .text_size(12.5)
              .text_color(t.foreground),
          ),
      )
      .child(
        v_flex()
          .gap(6)
          .child(
            div()
              .text_size(11.5)
              .text_color(t.dim)
              .child(copy.assignAgentLabel),
          )
          .child(
            h_flex()
              .gap(6)
              .children(
                AGENT_CHOICES.map((ag) =>
                  div()
                    .id(`pick-ag-${ag.key}`)
                    .px(10)
                    .p(5)
                    .rounded(7)
                    .cursor_pointer()
                    .border_1()
                    .border_color(
                      this.specAgent === ag.key ? t.accent : t.border,
                    )
                    .bg(this.specAgent === ag.key ? t.selected : t.surface)
                    .text_size(12)
                    .text_color(t.foreground)
                    .on_click((_e, cx) => {
                      this.specAgent = ag.key;
                      cx.notify();
                    })
                    .child(ag.label),
                ),
              ),
          ),
      )
      .child(
        h_flex()
          .pt(8)
          .gap(8)
          .justify_end()
          .child(
            div()
              .id("btn-spec-only")
              .px(12)
              .p(6)
              .rounded(8)
              .border_1()
              .border_color(t.input)
              .bg(t.raised)
              .text_size(12.5)
              .cursor_pointer()
              .on_click((_e, cx) => saveSpec(false, cx))
              .child(copy.saveTodoOnly),
          )
          .child(
            div()
              .id("btn-spec-run")
              .px(14)
              .p(6)
              .rounded(8)
              .bg(t.solid)
              .text_color(t.solid_foreground)
              .text_size(12.5)
              .font_semibold()
              .cursor_pointer()
              .on_click((_e, cx) => saveSpec(true, cx))
              .child(copy.saveAndLaunch),
          ),
      );
  }

  // ─── Dialog Renderer B: E2E Inspection & Lightbox ───
  renderInspectDialog(card, overlayId) {
    const t = theme();
    const copy = this.tr();
    const ev = card.verification?.evidence?.[0];
    const checklist = card.verification?.checklist ?? [];

    return v_flex()
      .id("lumi-inspect-dlg")
      .size_full()
      .p(18)
      .gap(12)
      .bg(t.popover)
      .text_color(t.foreground)
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .child(
            div()
              .text_size(15)
              .font_semibold()
              .truncate()
              .child(`${card.code ?? ""} · ${card.title}`),
          )
          .child(
            h_flex()
              .gap(6)
              .when(Boolean(ev?.absPath), (bar) =>
                bar.child(
                  div()
                    .id("open-native-media")
                    .px(10)
                    .p(4)
                    .rounded(6)
                    .bg(t.raised)
                    .text_size(11.5)
                    .text_color(t.accent)
                    .cursor_pointer()
                    .on_click((_e, cx) => {
                      cx.spawn(async () => {
                        await exec("open", [ev.absPath]);
                      });
                    })
                    .child(
                      ev.kind === "video" ? copy.openVideo : copy.openImage,
                    ),
                ),
              )
              .child(
                div()
                  .id("insp-del")
                  .px(8)
                  .p(4)
                  .rounded(6)
                  .bg(t.raised)
                  .text_size(11.5)
                  .text_color(t.blocked)
                  .cursor_pointer()
                  .on_click((_e, cx) =>
                    this.deleteCardById(card, cx, overlayId),
                  )
                  .child(copy.deleteBtn),
              )
              .child(
                div()
                  .id("insp-close")
                  .px(8)
                  .p(4)
                  .rounded(6)
                  .bg(t.raised)
                  .text_size(11.5)
                  .text_color(t.dim)
                  .cursor_pointer()
                  .on_click(() => overlayId && closeOverlay(overlayId))
                  .child(copy.closeBtn),
              ),
          ),
      )
      .when(Boolean(ev?.herdrRelPath), (el) =>
        el.child(
          image(`mods/lumi-board/media/${ev.herdrRelPath}`)
            .w_full()
            .h(248)
            .rounded(10)
            .border_1()
            .border_color(t.border)
            .flex_none(),
        ),
      )
      .when(Boolean(card.specMarkdown || card.summary), (el) =>
        el.child(
          div()
            .p(10)
            .rounded(8)
            .bg(t.background)
            .text_size(12)
            .text_color(t.muted)
            .child(card.specMarkdown ?? card.summary ?? ""),
        ),
      )
      .when(checklist.length > 0, (el) =>
        el.child(
          v_flex()
            .gap(4)
            .children(
              checklist.map((item, idx) =>
                div()
                  .id(`ic-${idx}`)
                  .text_size(12)
                  .text_color(item.passed ? t.done : t.muted)
                  .child(`${item.passed ? "✓" : "○"} ${item.label}`),
              ),
            ),
        ),
      )
      .when(card.column === "verify", (el) =>
        el.child(
          h_flex()
            .pt(6)
            .gap(8)
            .items_center()
            .child(
              div()
                .flex_1()
                .child(
                  Input.new(this.reworkInput)
                    .h(32)
                    .px(10)
                    .rounded(8)
                    .border_1()
                    .border_color(this.reworkFocused ? t.accent : t.input)
                    .bg(t.background)
                    .text_size(12)
                    .text_color(t.foreground),
                ),
            )
            .child(
              div()
                .id("btn-reject")
                .h(32)
                .px(12)
                .rounded(8)
                .border_1()
                .border_color(t.input)
                .bg(t.raised)
                .items_center()
                .flex()
                .text_size(12)
                .cursor_pointer()
                .on_click((_e, cx) => {
                  const reason =
                    this.reworkInput.value().trim() || copy.defaultRejectReason;
                  cx.spawn(async () => {
                    await runLumi(["reject", card.id, "--reason", reason]);
                    if (overlayId) closeOverlay(overlayId);
                  });
                })
                .child(copy.rejectBtn),
            )
            .child(
              div()
                .id("btn-approve")
                .h(32)
                .px(14)
                .rounded(8)
                .bg(t.solid)
                .text_color(t.solid_foreground)
                .items_center()
                .flex()
                .text_size(12)
                .font_semibold()
                .cursor_pointer()
                .on_click((_e, cx) =>
                  this.approveToHallOfFame(card, cx, overlayId),
                )
                .child(copy.approvedlgBtn),
            ),
        ),
      );
  }

  renderLiveAgentRow(liveAgent, t, copy) {
    const prov = inferProviderKey(liveAgent.app || liveAgent.program?.name);
    const isBlocked = liveAgent.status === "blocked";
    const isWorking = liveAgent.status === "working";
    const borderCol = isBlocked
      ? t.blocked
      : isWorking
        ? t.working
        : t.border;
    const meaningfulTab =
      liveAgent.tab_name && !/^\d+$/.test(String(liveAgent.tab_name))
        ? liveAgent.tab_name
        : "";
    const contextName =
      liveAgent.pane_name ||
      [liveAgent.space_name, meaningfulTab || liveAgent.title]
        .filter(Boolean)
        .join(" · ") ||
      liveAgent.address;

    return v_flex()
      .id(`live-ag-${liveAgent.address}`)
      .w_full()
      .min_w(0)
      .bg(t.surface)
      .border_1()
      .border_color(borderCol)
      .rounded(10)
      .p(10)
      .gap(6)
      .cursor_pointer()
      .hover((s) => s.bg(t.raised))
      .on_click(() => run("pane.focus", { terminal: liveAgent.address }))
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .text_size(10.5)
          .child(
            div()
              .id(`live-dot-${liveAgent.address}`)
              .text_color(isBlocked ? t.blocked : isWorking ? t.working : t.accent)
              .when(isBlocked || isWorking, (b) =>
                b.loop("opacity", { from: 0.45, to: 1, period: 1400 }),
              )
              .child(`● ${copy.liveSessionTag} · ${prov.label}`),
          )
          .child(
            div()
              .text_color(t.dim)
              .child(`⌘ ${liveAgent.address}`),
          ),
      )
      .child(
        div()
          .font_medium()
          .text_size(12.5)
          .text_color(t.foreground)
          .truncate()
          .child(contextName),
      )
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .pt(1)
          .child(
            div()
              .text_size(11)
              .text_color(t.muted)
              .child(liveAgent.status),
          )
          .child(
            div()
              .id(`track-live-${liveAgent.address}`)
              .px(8)
              .p(3)
              .rounded(5)
              .bg(t.canvas)
              .text_size(11)
              .text_color(t.accent)
              .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
              .on_click((_e, cx) => this.trackLiveAgentSession(liveAgent, cx))
              .child(copy.trackLiveBtn),
          ),
      );
  }

  render() {
    const p = props() ?? {};
    if (p.dialog === "spec" && p.card) {
      return this.renderSpecDialog(p.card, p.overlay);
    }
    if (p.dialog === "inspect" && p.card) {
      return this.renderInspectDialog(p.card, p.overlay);
    }

    const t = theme();
    const copy = this.tr();
    const liveAgents = agents();
    const agentByTerminal = new Map(liveAgents.map((a) => [a.address, a]));

    const trackedTerminals = new Set(
      this.cards
        .map((c) => c.workspace?.herdrTerminalId)
        .filter(Boolean),
    );
    const untrackedLiveAgents = liveAgents.filter(
      (a) => !trackedTerminals.has(a.address),
    );

    const colDefs = [
      { key: "idea", label: copy.cols.idea, dot: "accent" },
      { key: "todo", label: copy.cols.todo, dot: "working" },
      { key: "verify", label: copy.cols.verify, dot: "blocked" },
      { key: "done", label: copy.cols.done, dot: "done" },
    ];

    const visibleColumns =
      this.activeCol === "all"
        ? colDefs
        : colDefs.filter((c) => c.key === this.activeCol);

    const segTabs = [
      { key: "all", label: copy.allTab, w: copy.segWidths.all },
      { key: "idea", label: copy.cols.idea, w: copy.segWidths.idea },
      { key: "todo", label: copy.cols.todo, w: copy.segWidths.todo },
      { key: "verify", label: copy.cols.verify, w: copy.segWidths.verify },
      { key: "done", label: copy.cols.done, w: copy.segWidths.done },
    ];
    let pillLeft = 3;
    let pillWidth = segTabs[0].w;
    let cursorX = 3;
    for (const st of segTabs) {
      if (st.key === this.activeCol) {
        pillLeft = cursorX;
        pillWidth = st.w;
        break;
      }
      cursorX += st.w + 2;
    }

    return v_flex()
      .id("lumi-board-root")
      .size_full()
      .bg(t.chrome)
      .p(12)
      .gap(10)
      .text_size(13)
      .child(
        // ─── Top Capsule Bar: Breathing Chika + Sliding Segmented Control + Quick Input + EN/中文 ───
        h_flex()
          .items_center()
          .justify_between()
          .gap(10)
          .child(
            h_flex()
              .items_center()
              .gap(8)
              .child(
                div()
                  .id("chika-header-float")
                  .relative()
                  .w(26)
                  .h(26)
                  .flex()
                  .flex_none()
                  .loop("top", { from: 1, to: -1.5, period: 2800 })
                  .child(
                    image("mods/lumi-board/assets/chika-badge.png")
                      .w(26)
                      .h(26)
                      .rounded(13)
                      .flex_none(),
                  ),
              )
              .child(
                div()
                  .font_semibold()
                  .text_size(14)
                  .text_color(t.foreground)
                  .child(copy.boardTitle),
              )
              .child(
                h_flex()
                  .id("seg-track")
                  .relative()
                  .ml(6)
                  .p(3)
                  .gap(2)
                  .rounded(9)
                  .bg(t.surface)
                  .items_center()
                  .child(
                    div()
                      .id("seg-active-pill")
                      .absolute()
                      .top(3)
                      .left(pillLeft)
                      .w(pillWidth)
                      .h(24)
                      .rounded(7)
                      .bg(t.selected)
                      .spring("left", { response: 220, damping: 0.85 })
                      .spring("width", { response: 220, damping: 0.88 }),
                  )
                  .children(
                    segTabs.map((st) =>
                      div()
                        .id(`tab-${st.key}`)
                        .relative()
                        .w(st.w)
                        .h(24)
                        .rounded(7)
                        .flex()
                        .items_center()
                        .justify_center()
                        .cursor_pointer()
                        .text_size(11.5)
                        .text_color(
                          this.activeCol === st.key ? t.foreground : t.muted,
                        )
                        .on_click((_e, cx) => {
                          this.activeCol = st.key;
                          cx.notify();
                        })
                        .child(st.label),
                    ),
                  ),
              ),
          )
          .child(
            h_flex()
              .items_center()
              .gap(6)
              .child(
                div()
                  .id("quick-idea-spring-wrap")
                  .w(this.ideaFocused ? 268 : 196)
                  .spring("width", { response: 240, damping: 0.86 })
                  .child(
                    Input.new(this.ideaInput)
                      .h(30)
                      .px(10)
                      .rounded(8)
                      .border_1()
                      .border_color(this.ideaFocused ? t.accent : t.border)
                      .bg(t.background)
                      .text_size(12)
                      .text_color(t.foreground),
                  ),
              )
              .child(
                div()
                  .id("btn-add-idea")
                  .h(30)
                  .px(10)
                  .rounded(8)
                  .bg(t.solid)
                  .text_color(t.solid_foreground)
                  .items_center()
                  .flex()
                  .text_size(12)
                  .font_medium()
                  .cursor_pointer()
                  .on_click((_e, cx) => this.submitQuickIdea(cx))
                  .child(copy.addIdeaBtn),
              )
              .child(
                div()
                  .id("btn-summon-pet")
                  .h(30)
                  .px(10)
                  .rounded(8)
                  .border_1()
                  .border_color(t.border)
                  .bg(t.surface)
                  .items_center()
                  .flex()
                  .text_size(12)
                  .text_color(t.foreground)
                  .cursor_pointer()
                  .hover((s) => s.bg(t.raised))
                  .on_click((_e, cx) => {
                    cx.spawn(async () => {
                      await runLumi(["pet"]);
                    });
                  })
                  .child(copy.summonPetBtn),
              )
              .child(
                div()
                  .id("btn-toggle-lang")
                  .h(30)
                  .px(9)
                  .rounded(8)
                  .border_1()
                  .border_color(t.border)
                  .bg(t.surface)
                  .items_center()
                  .flex()
                  .text_size(11.5)
                  .text_color(t.muted)
                  .cursor_pointer()
                  .hover((s) => s.bg(t.raised).text_color(t.foreground))
                  .on_click((_e, cx) => this.toggleLanguage(cx))
                  .child(copy.langToggleBtn),
              ),
          ),
      )
      .child(
        // ─── Four Clean Vertical Kanban Lanes ───
        h_flex()
          .flex_1()
          .min_h(0)
          .gap(10)
          .children(
            visibleColumns.map((col) => {
              const colCards = this.cards.filter((c) => c.column === col.key);
              const liveRows = col.key === "todo" ? untrackedLiveAgents : [];
              const totalCount = colCards.length + liveRows.length;
              const dotColor = t[col.dot] ?? t.accent;

              return v_flex()
                .id(`lane-${col.key}`)
                .flex_1()
                .min_w(0)
                .min_h(0)
                .h_full()
                .bg(t.canvas)
                .border_1()
                .border_color(t.border)
                .rounded(12)
                .p(10)
                .gap(8)
                .child(
                  h_flex()
                    .items_center()
                    .justify_between()
                    .px(2)
                    .child(
                      h_flex()
                        .items_center()
                        .gap(6)
                        .child(div().w(7).h(7).rounded(4).bg(dotColor))
                        .child(
                          div()
                            .font_semibold()
                            .text_size(13)
                            .text_color(t.foreground)
                            .child(col.label),
                        ),
                    )
                    .child(
                      div()
                        .px(6)
                        .p(1)
                        .rounded(6)
                        .bg(t.surface)
                        .text_size(11)
                        .text_color(t.dim)
                        .child(String(totalCount)),
                    ),
                )
                .child(
                  v_flex()
                    .id(`lane-cards-${col.key}`)
                    .flex_1()
                    .min_h(0)
                    .gap(8)
                    .opacity(this.boardLoaded ? 1 : 0.3)
                    .transition("opacity", { duration: 220, easing: "ease-out" })
                    .overflow_y_scrollbar()
                    .children([
                      ...liveRows.map((la) =>
                        this.renderLiveAgentRow(la, t, copy),
                      ),
                      ...colCards.map((card) =>
                        this.renderCard(card, col.key, agentByTerminal, t, copy),
                      ),
                    ])
                    .when(totalCount === 0 && this.boardLoaded, (lane) =>
                      lane.child(
                        div()
                          .p(12)
                          .rounded(8)
                          .text_size(11.5)
                          .text_color(t.dim)
                          .child(copy.emptyHint[col.key] ?? ""),
                      ),
                    ),
                );
            }),
          ),
      );
  }

  renderCard(card, colKey, agentByTerminal, t, copy) {
    const rawTermId = card.workspace?.herdrTerminalId;
    const live = rawTermId ? agentByTerminal.get(rawTermId) : null;
    const effectiveBlocked =
      live?.status === "blocked" || card.todoState === "blocked";
    const effectiveWorking =
      live?.status === "working" || card.todoState === "building";

    const borderColor = effectiveBlocked
      ? t.blocked
      : effectiveWorking
        ? t.working
        : colKey === "done"
          ? t.done
          : t.border;

    const firstThumb = card.verification?.evidence?.find(
      (e) => e.herdrRelPath,
    )?.herdrRelPath;

    return v_flex()
      .id(`card-${card.id}`)
      .w_full()
      .min_w(0)
      .overflow_hidden()
      .bg(t.surface)
      .border_1()
      .border_color(borderColor)
      .rounded(10)
      .p(10)
      .gap(8)
      .cursor_pointer()
      .hover((s) => s.bg(t.raised))
      .on_click(() => {
        if (colKey === "idea") {
          openOverlay({
            mod: "lumi-board",
            kind: "dialog",
            width: 520,
            height: 310,
            props: { dialog: "spec", card, locale: this.locale },
          });
          return;
        }
        if (colKey === "todo" && live) {
          run("pane.focus", { terminal: live.address });
          return;
        }
        openOverlay({
          mod: "lumi-board",
          kind: "dialog",
          width: 720,
          height: 520,
          props: { dialog: "inspect", card, locale: this.locale },
        });
      })
      .when(
        Boolean(firstThumb && (colKey === "verify" || colKey === "done")),
        (el) =>
          el.child(
            image(`mods/lumi-board/media/${firstThumb}`)
              .w_full()
              .h(colKey === "verify" ? 124 : 88)
              .rounded(7)
              .border_1()
              .border_color(t.border)
              .flex_none(),
          ),
      )
      .when(colKey === "todo" || colKey === "done", (el) =>
        el.child(
          h_flex()
            .items_center()
            .justify_between()
            .text_size(11)
            .child(
              div()
                .text_color(t.muted)
                .child(
                  colKey === "done"
                    ? `EDITION ${card.trophy?.editionNumber ?? "#001"}`
                    : (card.assignee?.displayName ?? copy.unassigned),
                ),
            )
            .child(
              colKey === "todo"
                ? div()
                    .id(`st-${card.id}`)
                    .px(6)
                    .p(2)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_color(
                      effectiveBlocked
                        ? t.blocked
                        : effectiveWorking
                          ? t.working
                          : t.dim,
                    )
                    .when(effectiveBlocked || effectiveWorking, (b) =>
                      b.loop("opacity", {
                        from: 0.48,
                        to: 1,
                        period: effectiveBlocked ? 1100 : 1700,
                      }),
                    )
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click((_e, cx) => this.cycleTodoState(card, cx))
                    .child(
                      live?.status === "blocked"
                        ? copy.termBlocked
                        : live?.status === "working"
                          ? copy.termWorking
                          : (copy.todoLabels[card.todoState ?? "ready"] ??
                              copy.todoLabels.ready),
                    )
                : div()
                    .text_color(t.done)
                    .child(
                      `✓ ${card.assignee?.displayName ?? "Verified"}`,
                    ),
            ),
        ),
      )
      .child(
        div()
          .font_medium()
          .text_size(13)
          .text_color(t.foreground)
          .child(card.title),
      )
      .when(colKey === "idea", (el) =>
        el.child(
          h_flex()
            .items_center()
            .justify_between()
            .pt(2)
            .child(
              div()
                .text_size(11)
                .text_color(t.dim)
                .child(card.tags?.[0] ? `#${card.tags[0]}` : (card.code ?? "")),
            )
            .child(
              div()
                .id(`prom-${card.id}`)
                .px(8)
                .p(3)
                .rounded(6)
                .bg(t.canvas)
                .text_size(11.5)
                .text_color(t.accent)
                .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                .on_click(() =>
                  openOverlay({
                    mod: "lumi-board",
                    kind: "dialog",
                    width: 520,
                    height: 310,
                    props: { dialog: "spec", card, locale: this.locale },
                  }),
                )
                .child(copy.specBtn),
            ),
        ),
      )
      .when(colKey === "todo", (el) =>
        el.child(
          h_flex()
            .items_center()
            .justify_between()
            .pt(2)
            .child(
              live
                ? div()
                    .id(`foc-${card.id}`)
                    .px(7)
                    .p(3)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_size(11)
                    .text_color(t.foreground)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click(() => run("pane.focus", { terminal: live.address }))
                    .child(`⌘ ${live.address}`)
                : div()
                    .id(`run-${card.id}`)
                    .px(8)
                    .p(3)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_size(11)
                    .text_color(t.accent)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click((_e, cx) =>
                      this.dispatchCardAgent(
                        card,
                        card.assignee?.provider ?? "claude",
                        cx,
                      ),
                    )
                    .child(copy.dispatchBtn),
            )
            .child(
              h_flex()
                .gap(4)
                .child(
                  div()
                    .id(`up-${card.id}`)
                    .px(7)
                    .p(3)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_size(11)
                    .text_color(t.muted)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click((_e, cx) => this.pickAndSubmitVerify(card, cx))
                    .child(copy.uploadBtn),
                )
                .child(
                  div()
                    .id(`ver-${card.id}`)
                    .px(8)
                    .p(3)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_size(11)
                    .text_color(t.foreground)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click((_e, cx) => this.trySubmitVerifyDirect(card, cx))
                    .child(copy.verifyBtn),
                ),
            ),
        ),
      )
      .when(colKey === "verify", (el) =>
        el.child(
          h_flex()
            .items_center()
            .gap(6)
            .pt(2)
            .child(
              div()
                .id(`rev-${card.id}`)
                .flex_1()
                .p(5)
                .rounded(6)
                .bg(t.canvas)
                .items_center()
                .justify_center()
                .flex()
                .text_size(11.5)
                .text_color(t.muted)
                .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                .on_click(() =>
                  openOverlay({
                    mod: "lumi-board",
                    kind: "dialog",
                    width: 720,
                    height: 520,
                    props: { dialog: "inspect", card, locale: this.locale },
                  }),
                )
                .child(copy.reviewBtn),
            )
            .child(
              div()
                .id(`ok-${card.id}`)
                .flex_1()
                .p(5)
                .rounded(6)
                .bg(t.solid)
                .text_color(t.solid_foreground)
                .items_center()
                .justify_center()
                .flex()
                .text_size(11.5)
                .font_semibold()
                .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                .on_click((_e, cx) => this.approveToHallOfFame(card, cx))
                .child(copy.approveBtn),
            ),
        ),
      );
  }
}
