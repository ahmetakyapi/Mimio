"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";

const ICONS = { success: CircleCheck, info: Info, warning: CircleAlert };

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "info" | "warning";
}

const ToastStore = {
  items: [] as ToastItem[],
  listeners: new Set<() => void>(),
};

export function useToasts() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const sync = () => setItems([...ToastStore.items]);
    ToastStore.listeners.add(sync);
    return () => { ToastStore.listeners.delete(sync); };
  }, []);
  return items;
}

export function showToast(message: string, type: ToastItem["type"] = "success") {
  const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
  ToastStore.items = [...ToastStore.items, { id, message, type }];
  ToastStore.listeners.forEach(fn => fn());
  setTimeout(() => {
    ToastStore.items = ToastStore.items.filter(t => t.id !== id);
    ToastStore.listeners.forEach(fn => fn());
  }, 3800);
}

export function ToastContainer() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return <div key={t.id} className="toast" data-type={t.type}><Icon size={18} strokeWidth={2} aria-hidden="true" /><span>{t.message}</span></div>;
      })}
    </div>
  );
}
