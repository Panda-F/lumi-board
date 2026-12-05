import React from "react";
import { LayoutGroup, motion } from "motion/react";
import { Drawer } from "vaul";

export const IOS_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 38,
  mass: 0.85,
};

export interface SegmentItem<T extends string> {
  key: T;
  label: string;
  count?: number;
}

/**
 * iOS 26 Liquid Glass Segmented Capsule Control
 */
export function LiquidSegmentedControl<T extends string>({
  id,
  items,
  value,
  onChange,
}: {
  id: string;
  items: SegmentItem<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <LayoutGroup id={id}>
      <div className="liquid-glass inline-flex items-center rounded-full p-1">
        {items.map((item) => {
          const active = item.key === value;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              className={`relative cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] transition-colors ${
                active
                  ? "text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {active && (
                <motion.div
                  layoutId={`${id}-pill`}
                  transition={IOS_SPRING}
                  className="absolute inset-0 rounded-full bg-white/95 shadow-[0_2px_8px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,1)] dark:bg-white/14 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono-code text-[11px] opacity-60">
                    {item.count}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/**
 * iOS 26 Tactile Round Glass Icon Button
 */
export const LiquidIconButton: React.FC<{
  onClick?: () => void;
  title?: string;
  active?: boolean;
  children: React.ReactNode;
}> = ({ onClick, title, active, children }) => (
  <motion.button
    whileTap={{ scale: 0.91 }}
    transition={IOS_SPRING}
    onClick={onClick}
    title={title}
    className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
      active
        ? "bg-[var(--ios-blue)] text-white shadow-sm"
        : "text-[var(--ink-secondary)] hover:bg-black/[0.05] hover:text-[var(--ink-primary)] dark:hover:bg-white/[0.09]"
    }`}
  >
    {children}
  </motion.button>
);

/**
 * Native-Physics iOS Bottom Sheet powered by Vaul
 */
export const IosSheet: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({
  open,
  onOpenChange,
  title,
  maxWidthClass = "max-w-3xl",
  children,
}) => (
  <Drawer.Root open={open} onOpenChange={onOpenChange}>
    <Drawer.Portal>
      <Drawer.Overlay className="fixed inset-0 z-40 bg-black/32 backdrop-blur-[3px]" />
      <Drawer.Content
        aria-describedby={undefined}
        className={`fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88vh] w-full ${maxWidthClass} flex-col rounded-t-[28px] bg-[#F8F9FB]/96 shadow-[0_-18px_50px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl outline-none dark:bg-[#151821]/96 dark:shadow-[0_-20px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.12)]`}
      >
        {/* iOS Native Grabber Handle */}
        <div className="flex shrink-0 flex-col items-center pt-3 pb-1">
          <div className="h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20" />
          <Drawer.Title className="sr-only">{title ?? "Sheet"}</Drawer.Title>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-8">
          {children}
        </div>
      </Drawer.Content>
    </Drawer.Portal>
  </Drawer.Root>
);
