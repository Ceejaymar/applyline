"use client";

import { create } from "zustand";

export type ToastMessage = {
  message: string;
  type: "error" | "success";
};

type ToastState = {
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (toast: ToastMessage) => void;
};

export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  dismissToast: () => set({ toast: null }),
  showToast: (toast) => set({ toast }),
}));
