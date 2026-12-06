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

const COLUMNS = [
  { key: "idea", label: "想法", dot: "accent" },
  { key: "todo", label: "TODO", dot: "working" },
  { key: "verify", label: "待检验", dot: "blocked" },
  { key: "done", label: "已完成", dot: "done" },
];

const TODO_LABELS = {
  ready: "待开工",
  building: "施工中",
  blocked: "待确认",
};

const AGENT_CHOICES = [
  { key: "claude", label: "Claude Code", cmd: ["claude"] },
  { key: "codex", label: "Codex", cmd: ["codex", "--no-daemon"] },
  { key: "agy", label: "Antigravity", cmd: ["agy"] },
];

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

/**
 * Flagship Native GPUI Kanban Plugin for Herdr (`mods/lumi-board`).
 * Zero web-server dependency: reads/writes `~/.lumi` directly via `lumi` CLI + `watchFolder()`,
 * renders E2E screenshots natively via `image("mods/lumi-board/media/...")`,
 * and links directly to live Herdr agent panes (`agents()`, `pane.focus`, `tab.new`).
 */
export default class LumiBoardMod extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    const p = props() ?? {};

    // Dialog Mode A: Spec Incubator (Idea -> TODO)
    if (p.dialog === "spec" && p.card) {
      this.specAgent = "claude";
      this.specFocused = true;
      this.specInput = InputState.new({
        value:
          p.card.specMarkdown ??
          `实现 ${p.card.title}，完成后附实机截图或录屏提交待检验`,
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
          // Fallback gentle refresh if folder not created yet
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

  cycleTodoState(card, cx) {
    const order = ["ready", "building", "blocked"];
    const next = order[(order.indexOf(card.todoState ?? "ready") + 1) % 3];
    cx.spawn(async (cx) => {
      await runLumi(["progress", card.id, "--state", next]);
      this.reloadBoard(cx);
    });
  }

  dispatchCardAgent(card, agentKey, cx) {
    const choice =
      AGENT_CHOICES.find((a) => a.key === agentKey) ?? AGENT_CHOICES[0];
    const prompt = `请完成看板任务 [${card.code ?? card.id}]：${card.title}\n\n技术方案：\n${card.specMarkdown ?? card.summary ?? ""}\n\n完成后请通过 lumi_submit_for_verification 或 lumi verify 附上真实截图或录屏进入待检验列。`;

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
    cx.spawn(async (cx) => {
      try {
        const picked = await pickFiles({
          prompt: "选择端到端实机截图或录屏 (待检验必填证据)",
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
            title: "Lumi 门禁拦截",
            body: r.stderr || "附加验证证据失败",
            level: "warning",
          });
        } else {
          notify({
            title: "已提交至待检验",
            body: `${card.code ?? ""} 实机截图已归档`,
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
    if (!card.verification?.evidence?.length) {
      notify({
        title: "千花书记 · 纸折扇拦截！",
        body: "啪！没有实机截图或录屏不能进入「待检验」哦，请点「传图」选择证据～",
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
    cx.spawn(async (cx) => {
      await runLumi(["approve", card.id]);
      if (overlayToClose) closeOverlay(overlayToClose);
      notify({
        title: "大成功 · 已入驻荣誉墙！",
        body: `${card.title} 已盖章归档，快去犒劳一碗拉面吧！`,
        level: "info",
      });
      this.reloadBoard(cx);
    });
  }

  // ─── Dialog Renderer A: Spec Incubator ───
  renderSpecDialog(card, overlayId) {
    const t = theme();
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
              .child(`立项排方案 · ${card.code ?? ""}`),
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
              .child("关闭"),
          ),
      )
      .child(
        div().text_size(13.5).font_medium().text_color(t.foreground).child(card.title),
      )
      .child(
        v_flex()
          .gap(6)
          .child(
            div().text_size(11.5).text_color(t.dim).child("技术方案摘要 (Spec)"),
          )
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
          .child(div().text_size(11.5).text_color(t.dim).child("指派智能体"))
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
              .child("仅移入 TODO"),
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
              .child("▶ 立项并拉起终端开工"),
          ),
      );
  }

  // ─── Dialog Renderer B: E2E Inspection & Lightbox ───
  renderInspectDialog(card, overlayId) {
    const t = theme();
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
                      ev.kind === "video" ? "▶ 播放原片录屏" : "↗ 系统大图预览",
                    ),
                ),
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
                  .child("关闭"),
              ),
          ),
      )
      .when(Boolean(ev?.herdrRelPath), (el) =>
        el.child(
          v_flex()
            .w_full()
            .h(250)
            .rounded(10)
            .bg(t.background)
            .border_1()
            .border_color(t.border)
            .items_center()
            .justify_center()
            .overflow_hidden()
            .child(
              image(`mods/lumi-board/media/${ev.herdrRelPath}`)
                .w_full()
                .h(248)
                .flex_none(),
            ),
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
                    this.reworkInput.value().trim() || "视觉细节需微调";
                  cx.spawn(async () => {
                    await runLumi(["reject", card.id, "--reason", reason]);
                    if (overlayId) closeOverlay(overlayId);
                  });
                })
                .child("打回重修"),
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
                .child("✓ 验收通过"),
            ),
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
    const liveAgents = agents();
    const agentByTerminal = new Map(liveAgents.map((a) => [a.address, a]));

    const visibleColumns =
      this.activeCol === "all"
        ? COLUMNS
        : COLUMNS.filter((c) => c.key === this.activeCol);

    // Sliding iOS Segmented Pill geometry for native GPUI `.spring("left")` & `.spring("width")`
    const segTabs = [
      { key: "all", label: "四列全览", w: 68 },
      { key: "idea", label: "想法", w: 46 },
      { key: "todo", label: "TODO", w: 54 },
      { key: "verify", label: "待检验", w: 56 },
      { key: "done", label: "已完成", w: 56 },
    ];
    let pillLeft = 3;
    let pillWidth = 68;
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
        // ─── Clean Top Capsule Bar: Breathing Chika + Sliding Segmented Control + Spring Input ───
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
                  .child("Lumi 看板"),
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
                  .w(this.ideaFocused ? 276 : 204)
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
                  .child("+ 灵感"),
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
                  .child("🎀 召唤千花桌宠"),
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
                        .child(String(colCards.length)),
                    ),
                )
                .child(
                  v_flex()
                    .id(`lane-cards-${col.key}`)
                    .flex_1()
                    .min_h(0)
                    .gap(8)
                    .opacity(this.boardLoaded ? 1 : 0.25)
                    .transition("opacity", { duration: 220, easing: "ease-out" })
                    .overflow_y_scrollbar()
                    .children(
                      colCards.map((card) =>
                        this.renderCard(card, col.key, agentByTerminal, t),
                      ),
                    ),
                );
            }),
          ),
      );
  }

  renderCard(card, colKey, agentByTerminal, t) {
    const termId = card.workspace?.herdrTerminalId;
    const live = termId ? agentByTerminal.get(termId) : null;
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
            props: { dialog: "spec", card },
          });
          return;
        }
        if (colKey === "todo" && termId) {
          run("pane.focus", { terminal: termId });
          return;
        }
        openOverlay({
          mod: "lumi-board",
          kind: "dialog",
          width: 720,
          height: 520,
          props: { dialog: "inspect", card },
        });
      })
      // Native GPUI E2E Screenshot Preview on Verify & Done Cards!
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
      // Top Metadata Strip for TODO & Done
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
                    : (card.assignee?.displayName ?? "未指派"),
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
                        ? "● 终端阻塞"
                        : live?.status === "working"
                          ? "● 终端运行中"
                          : (TODO_LABELS[card.todoState ?? "ready"] ?? "待开工"),
                    )
                : div()
                    .text_color(t.done)
                    .child(
                      `✓ ${card.trophy?.metrics?.cycleTimeMinutes ?? 30}m`,
                    ),
            ),
        ),
      )
      // Concise Title (Zero Paragraph Dump!)
      .child(
        div()
          .font_medium()
          .text_size(13)
          .text_color(t.foreground)
          .child(card.title),
      )
      // Stage-Specific Compact Action Bar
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
                    props: { dialog: "spec", card },
                  }),
                )
                .child("立项 →"),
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
              termId
                ? div()
                    .id(`foc-${card.id}`)
                    .px(7)
                    .p(3)
                    .rounded(5)
                    .bg(t.canvas)
                    .text_size(11)
                    .text_color(t.foreground)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .on_click(() => run("pane.focus", { terminal: termId }))
                    .child(`⌘ ${termId}`)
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
                    .child("▶ 派单终端"),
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
                    .child("传图"),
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
                    .child("提测"),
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
                    props: { dialog: "inspect", card },
                  }),
                )
                .child("审阅 / 打回"),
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
                .child("✓ 通过"),
            ),
        ),
      );
  }
}
