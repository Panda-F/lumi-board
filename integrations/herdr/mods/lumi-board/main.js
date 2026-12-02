import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  agents,
  checking,
  openOverlay,
  run,
  theme,
  window,
} from "herdr";

const COLUMNS = [
  { key: "idea", label: "想法", badge: "💡" },
  { key: "todo", label: "TODO", badge: "🛠️" },
  { key: "verify", label: "待检验", badge: "🔍" },
  { key: "done", label: "已完成", badge: "👑" },
];

const LUMI_QUOTES = {
  idle: "露米待命中～有新灵感随时丢进第一列哦 🎀",
  working: "名侦探露米巡逻中！智能体正在全力施工 ⚡",
  blocked: "呜哇！有 Agent 卡住举手啦，快点卡片去救援 🚨",
  verify: "有任务进入「待检验」啦！快来看看实机截图过不过关 🔍",
};

/**
 * Native GPUI-kit Mod for Herdr (`~/.config/herdr-app/mods/lumi-board`).
 * Synchronizes with the local Lumi Board daemon (`127.0.0.1:43210`) while
 * binding live OSC 7501 agent statuses (`working`, `blocked`, `done`, `idle`)
 * directly from Herdr's runtime!
 */
export default class LumiBoardMod extends View {
  init(_props, cx) {
    this.cards = [];
    this.activeCol = "all";
    this.online = false;

    if (checking()) return;

    this.pollBoard(cx);
    cx.timer.every(4000, (cx) => {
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
    if (card.column === "todo" && card.todoState === "ready") {
      run("tab.new", {
        name: card.title.slice(0, 24),
        argv: ["claude"],
        task: `Implement Lumi Card [${card.id}]: ${card.title}`,
      });
    }
  }

  render() {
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
      .p(12)
      .gap(10)
      .text_size(13)
      .child(
        // Lumi Muse Companion Capsule Header
        h_flex()
          .id("lumi-capsule")
          .items_center()
          .justify_between()
          .bg(t.surface)
          .border(1)
          .border_color(t.border)
          .rounded(12)
          .p(10)
          .gap(10)
          .child(
            h_flex()
              .items_center()
              .gap(8)
              .child(
                image("mods/lumi-board/assets/lumi-avatar.png")
                  .w(32)
                  .h(32)
                  .rounded(16),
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
                          .child("Lumi Board 🎀"),
                      )
                      .child(
                        div()
                          .text_size(11)
                          .text_color(this.online ? t.done : t.muted)
                          .child(this.online ? "● Live" : "○ Local Markdown"),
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
        // Filter Pill Bar
        h_flex()
          .gap(4)
          .child(
            div()
              .id("filter-all")
              .px(8)
              .p(4)
              .rounded(8)
              .bg(this.activeCol === "all" ? t.selected : t.surface)
              .text_size(11)
              .text_color(this.activeCol === "all" ? t.foreground : t.muted)
              .on_click((_e, cx) => {
                this.activeCol = "all";
                cx.notify();
              })
              .child("四列全览"),
          )
          .children(
            COLUMNS.map((col) =>
              div()
                .id(`filter-${col.key}`)
                .px(8)
                .p(4)
                .rounded(8)
                .bg(this.activeCol === col.key ? t.selected : t.surface)
                .text_size(11)
                .text_color(
                  this.activeCol === col.key ? t.foreground : t.muted,
                )
                .on_click((_e, cx) => {
                  this.activeCol = col.key;
                  cx.notify();
                })
                .child(`${col.badge} ${col.label}`),
            ),
          ),
      )
      .child(
        // Four Vertical Kanban Columns
        h_flex()
          .flex_1()
          .gap(10)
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
                .rounded(12)
                .p(8)
                .gap(8)
                .child(
                  h_flex()
                    .items_center()
                    .justify_between()
                    .px(4)
                    .child(
                      div()
                        .font_semibold()
                        .text_color(t.foreground)
                        .child(`${col.badge} ${col.label}`),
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
                          live?.status === "blocked"
                            ? t.blocked
                            : live?.status === "working"
                              ? t.working
                              : col.key === "done"
                                ? t.done
                                : t.border;

                        return v_flex()
                          .id(`card-${card.id}`)
                          .bg(t.surface)
                          .border(1)
                          .border_color(statusColor)
                          .rounded(10)
                          .p(8)
                          .gap(6)
                          .hover((s) => s.bg(t.raised))
                          .on_click(() => this.handleCardAction(card))
                          .child(
                            div()
                              .font_semibold()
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
                                  .on_click((e, _cx) => {
                                    e.stopPropagation?.();
                                    openOverlay({
                                      mod: "lumi-board",
                                      kind: "dialog",
                                      width: 720,
                                      height: 480,
                                      props: { previewCard: card },
                                    });
                                  })
                                  .child("🎬 查看端到端截图/验证证据"),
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
                                    (col.key === "idea" ? "待孵化" : "未指派"),
                                ),
                              )
                              .when(Boolean(live), (row) =>
                                row.child(
                                  div()
                                    .text_color(statusColor)
                                    .child(`● ${live.status}`),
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
