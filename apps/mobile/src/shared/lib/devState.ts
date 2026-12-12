import { create } from 'zustand';

// Dev-only switch to preview every screen state.
export const DEV_STATES = ['live', 'loading', 'empty', 'error', 'offline', 'rate_limited'] as const;
export type DevState = (typeof DEV_STATES)[number];

// On web dev builds, ?devState=loading etc. sets the starting state (used by screenshot scripts).
function initialState(): DevState {
  if (!__DEV__) return 'live';
  const q = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  const v = new URLSearchParams(q).get('devState');
  return (DEV_STATES as readonly string[]).includes(v ?? '') ? (v as DevState) : 'live';
}

export const useDevState = create<{ state: DevState; set: (s: DevState) => void }>((set) => ({
  state: initialState(),
  set: (state) => set({ state }),
}));
