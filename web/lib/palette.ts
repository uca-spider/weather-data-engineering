export const PALETTE = {
  light: {
    background: "#F8FAFC",
    panel: "#FFFFFF",
    border: "#E2E8F0",
    text: "#0F172A",
    muted: "#475569",
    healthy: "#047857",
    running: "#0369A1",
    delayed: "#B45309",
    failed: "#B91C1C",
    paused: "#64748B",
    source1: "#6D28D9",
    source2: "#0F766E",
    source3: "#BE185D",
    source4: "#334155",
  },
  dark: {
    background: "#0B1220",
    panel: "#151E2E",
    border: "#263247",
    text: "#E6EDF7",
    muted: "#94A3B8",
    healthy: "#34D399",
    running: "#38BDF8",
    delayed: "#FBBF24",
    failed: "#F87171",
    paused: "#64748B",
    source1: "#A78BFA",
    source2: "#2DD4BF",
    source3: "#F472B6",
    source4: "#CBD5E1",
  },
} as const;

export type Palette = { [K in keyof (typeof PALETTE)["light"]]: string };
export type PaletteKey = keyof Palette;
