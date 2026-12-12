import { create } from 'zustand';
import type { Alert } from '@mirra/core';

export const useCopyTarget = create<{ alert: Alert | null; open: (a: Alert) => void; close: () => void }>((set) => ({
  alert: null,
  open: (alert) => set({ alert }),
  close: () => set({ alert: null }),
}));
