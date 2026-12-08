/// <reference types="vite/client" />

interface Window {
  webkit?: {
    messageHandlers?: {
      lumiHost?: {
        postMessage: (payload: unknown) => void;
      };
    };
  };
  __onLumiHostEvent?: (payload: {
    type: string;
    locale?: "en" | "zh";
    stats?: {
      counts: { idea: number; todo: number; verify: number; done: number };
    };
    topTodoTitle?: string;
    blockedCount?: number;
    petState?: {
      xp: number;
      affinity: number;
      ramenCoins: number;
      scale?: number;
    };
    command?: string;
    hovered?: boolean;
    rx?: number;
    ry?: number;
    dragVx?: number;
    dragging?: boolean;
  }) => void;
}
