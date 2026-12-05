import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  agents,
  checking,
  closeOverlay,
  openOverlay,
  props,
  run,
  theme,
  window,
} from "herdr";

const COLUMNS = [
  { key: "idea", label: "想法" },
  { key: "todo", label: "TODO" },
  { key: "verify", label: "待检验" },
  { key: "done", label: "已完成" },
];

const LUMI_QUOTES = {
  idle: "书记待命中 · 按 N 或通过 MCP 记录新灵感",
  working: "千花侦探巡检中 · 智能体正在后台施工",
  blocked: "注意：有终端处于等待确认阻塞状态，点击卡片直达",
  verify: "有任务已提交实机验证证据，请审阅后盖章归档",
};

/**
 * Native GPUI-kit Mod for Herdr (`~/.config/herdr-app/mods/lumi-board`).
 * Connects live to Lumi Board daemon (`127.0.0.1:43210`) + Herdr OSC 7501 `agents()`.
 */
export default class LumiBoardMod extends View {
  init(_props, cx) {
    this.cards = [];
    this.activeCol = "all";
    this.online = false;

    if (checking()) return;
    if (props()?.previewCard) return;

    this.pollBoard(cx);
    cx.timer.every(3500, (cx) => {
      if (window()?.visible === false) return;
      this.pollBoard(cx);
    });
  }

  pollBoard(cx) {
    cx.spawn(async (cx) => {
      try {
        const res = await fetch("http://127.0.0.1:43210/api/v1/cards");
        if (res.ok) {
          const payload = await res.json();
          this.cards = Array.isArray(payload.cards) ? payload.cards : [];
          this.online = true;
        } else {
          this.online = false;
        }
      } catch (_err) {
        this.online = false;
      }
      cx.notify();
    });
  }

  approveCardInDialog(card, overlayId, cx) {
    cx.spawn(async (_cx) => {
      try {
        await fetch(
          `http://127.0.0.1:43210/api/v1/cards/${encodeURIComponent(card.id)}/transition`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetColumn: "done", actor: "human" }),
          },
        );
      } catch (_e) {
        // Ignore network error
      }
      if (overlayId) closeOverlay(overlayId);
    });
  }

  currentMood(liveAgents) {
    if (liveAgents.some((a) => a.status === "blocked")) return "blocked";
    if (this.cards.some((c) => c.column === "verify")) return "verify";
    if (liveAgents.some((a) => a.status === "working")) return "working";
    return "idle";
  }

  handleCardAction(card) {
    const terminalId = card.workspace?.herdrTerminalId;
    if (terminalId) {
      run("pane.focus", { terminal: terminalId });
      return;
    }
    if (card.column === "todo") {
      run("tab.new", {
        name: `${card.code ?? ""} ${card.title}`.trim().slice(0, 24),
        argv: ["claude"],
        task: `Implement Lumi Card [${card.code ?? card.id}]: ${card.title}\n\n${card.specMarkdown ?? ""}`,
      });
    }
  }

  renderDialog(card, overlayId) {
    const t = theme();
    const checklist = card.verification?.checklist ?? [];
    const evidence = card.verification?.evidence ?? [];

    return v_flex()
      .id("lumi-dialog")
      .size_full()
      .bg(t.surface)
      .p(16)
      .gap(12)
      .text_size(13)
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .child(
            div()
              .font_semibold()
              .text_size(15)
              .text_color(t.foreground)
              .child(`${card.code ?? ""} · ${card.title}`),
          )
          .child(
            div()
              .id("close-dlg")
              .px(8)
              .p(4)
              .rounded(6)
              .bg(t.raised)
              .text_size(12)
              .text_color(t.muted)
              .on_click(() => overlayId && closeOverlay(overlayId))
              .child("关闭"),
          ),
      )
      .child(
        div()
          .text_size(12)
          .text_color(t.muted)
          .child(card.specMarkdown ?? card.summary ?? ""),
      )
      .child(
        v_flex()
          .gap(4)
          .children(
            evidence.map((ev, i) =>
              h_flex()
                .id(`ev-${i}`)
                .p(8)
                .rounded(8)
                .bg(t.canvas)
                .border(1)
                .border_color(t.border)
                .justify_between()
                .child(
                  div()
                    .text_size(12)
                    .text_color(t.foreground)
                    .child(`[${ev.kind.toUpperCase()}] ${ev.caption}`),
                )
                .child(
                  div()
                    .text_size(11)
                    .text_color(t.accent)
                    .child(ev.uri),
                ),
            ),
          ),
      )
      .child(
        v_flex()
          .flex_1()
          .gap(4)
          .overflow_y_scrollbar()
          .children(
            checklist.map((item, idx) =>
              div()
                .id(`chk-${idx}`)
                .text_size(12)
                .text_color(item.passed ? t.done : t.muted)
                .child(`${item.passed ? "✓" : "○"} ${item.label}`),
            ),
          ),
      )
      .when(card.column === "verify", (el) =>
        el.child(
          h_flex()
            .justify_between()
            .child(
              div()
                .text_size(11)
                .text_color(t.dim)
                .child("高清视频逐帧审阅请访问 http://127.0.0.1:43210"),
            )
            .child(
              div()
                .id("btn-approve")
                .px(12)
                .p(6)
                .rounded(8)
                .bg(t.solid)
                .text_size(12)
                .font_semibold()
                .text_color(t.solid_foreground)
                .on_click((_e, cx) =>
                  this.approveCardInDialog(card, overlayId, cx),
                )
                .child("✓ 盖章验收通过"),
            ),
        ),
      );
  }

  render() {
    const p = props();
    if (p?.previewCard) {
      return this.renderDialog(p.previewCard, p.overlay);
    }

    const t = theme();
    const liveAgents = agents();
    const mood = this.currentMood(liveAgents);
    const agentByTerminal = new Map(liveAgents.map((a) => [a.address, a]));

    const visibleColumns =
      this.activeCol === "all"
        ? COLUMNS
        : COLUMNS.filter((c) => c.key === this.activeCol);

    return v_flex()
      .id("lumi-root")
      .size_full()
      .bg(t.chrome)
      .p(10)
      .gap(8)
      .text_size(13)
      .child(
        // Lumi Secretary Companion Header
        h_flex()
          .id("lumi-capsule")
          .items_center()
          .justify_between()
          .bg(t.surface)
          .border(1)
          .border_color(t.border)
          .rounded(10)
          .p(8)
          .gap(10)
          .child(
            h_flex()
              .items_center()
              .gap(8)
              .child(
                image("mods/lumi-board/assets/lumi-avatar.png")
                  .w(30)
                  .h(30)
                  .rounded(15),
              )
              .child(
                v_flex()
                  .gap(2)
                  .child(
                    h_flex()
                      .items_center()
                      .gap(6)
                      .child(
                        div()
                          .font_semibold()
                          .text_color(t.foreground)
                          .child("Lumi Board"),
                      )
                      .child(
                        div()
                          .text_size(11)
                          .text_color(this.online ? t.done : t.muted)
                          .child(
                            this.online
                              ? "● Live Daemon"
                              : "○ Run 'lumi start'",
                          ),
                      ),
                  )
                  .child(
                    div()
                      .text_size(11)
                      .text_color(t.muted)
                      .truncate()
                      .child(LUMI_QUOTES[mood]),
                  ),
              ),
          ),
      )
      .child(
        // Column Filter Strip
        h_flex()
          .gap(4)
          .child(
            div()
              .id("filter-all")
              .px(8)
              .p(4)
              .rounded(6)
              .bg(this.activeCol === "all" ? t.selected : t.surface)
              .text_size(11)
              .text_color(this.activeCol === "all" ? t.foreground : t.muted)
              .on_click((_e, cx) => {
                this.activeCol = "all";
                cx.notify();
              })
              .child("全部"),
          )
          .children(
            COLUMNS.map((col) =>
              div()
                .id(`filter-${col.key}`)
                .px(8)
                .p(4)
                .rounded(6)
                .bg(this.activeCol === col.key ? t.selected : t.surface)
                .text_size(11)
                .text_color(
                  this.activeCol === col.key ? t.foreground : t.muted,
                )
                .on_click((_e, cx) => {
                  this.activeCol = col.key;
                  cx.notify();
                })
                .child(col.label),
            ),
          ),
      )
      .child(
        // Four Vertical Kanban Lanes
        h_flex()
          .flex_1()
          .gap(8)
          .children(
            visibleColumns.map((col) => {
              const colCards = this.cards.filter((c) => c.column === col.key);
              return v_flex()
                .id(`col-${col.key}`)
                .flex_1()
                .size_full()
                .bg(t.canvas)
                .border(1)
                .border_color(t.border)
                .rounded(10)
                .p(8)
                .gap(6)
                .child(
                  h_flex()
                    .items_center()
                    .justify_between()
                    .px(2)
                    .child(
                      div()
                        .font_semibold()
                        .text_size(12)
                        .text_color(t.foreground)
                        .child(col.label),
                    )
                    .child(
                      div()
                        .text_size(11)
                        .text_color(t.dim)
                        .child(String(colCards.length)),
                    ),
                )
                .child(
                  v_flex()
                    .flex_1()
                    .gap(6)
                    .overflow_y_scrollbar()
                    .children(
                      colCards.map((card) => {
                        const live = card.workspace?.herdrTerminalId
                          ? agentByTerminal.get(
                              card.workspace.herdrTerminalId,
                            )
                          : null;
                        const statusColor =
                          live?.status === "blocked" ||
                          card.todoState === "blocked"
                            ? t.blocked
                            : live?.status === "working" ||
                                card.todoState === "building"
                              ? t.working
                              : col.key === "done"
                                ? t.done
                                : t.border;

                        return v_flex()
                          .id(`card-${card.id}`)
                          .bg(t.surface)
                          .border(1)
                          .border_color(statusColor)
                          .rounded(8)
                          .p(8)
                          .gap(5)
                          .hover((s) => s.bg(t.raised))
                          .on_click(() => this.handleCardAction(card))
                          .child(
                            div()
                              .font_semibold()
                              .text_size(12)
                              .text_color(t.foreground)
                              .child(card.title),
                          )
                          .when(
                            Boolean(card.verification?.evidence?.[0]?.uri),
                            (el) =>
                              el.child(
                                div()
                                  .id(`proof-${card.id}`)
                                  .text_size(11)
                                  .text_color(t.accent)
                                  .on_mouse_down("left", (_e, cx) =>
                                    cx.stop_propagation(),
                                  )
                                  .on_click(() => {
                                    openOverlay({
                                      mod: "lumi-board",
                                      kind: "dialog",
                                      width: 640,
                                      height: 420,
                                      props: { previewCard: card },
                                    });
                                  })
                                  .child(
                                    `审阅验证证据 (${card.verification.evidence.length}) →`,
                                  ),
                              ),
                          )
                          .child(
                            h_flex()
                              .items_center()
                              .justify_between()
                              .text_size(11)
                              .text_color(t.muted)
                              .child(
                                div().child(
                                  card.assignee?.displayName ??
                                    card.code ??
                                    "-",
                                ),
                              )
                              .when(
                                Boolean(card.workspace?.herdrTerminalId),
                                (row) =>
                                  row.child(
                                    div()
                                      .text_color(statusColor)
                                      .child(
                                        `⌘ ${card.workspace.herdrTerminalId}${live ? ` · ${live.status}` : ""}`,
                                      ),
                                  ),
                              ),
                          );
                      }),
                    ),
                );
            }),
          ),
      );
  }
}
