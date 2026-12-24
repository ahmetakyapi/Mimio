"use client";

import { useEffect, useState } from "react";
import { Star, Flame, Award } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface MilestoneEvent {
  id: string;
  type: "streak" | "first-game" | "session-count" | "all-games";
  title: string;
  description: string;
  icon: LucideIcon;
}

// Milestone store (similar to ToastContainer pattern)
const MilestoneStore = {
  items: [] as MilestoneEvent[],
  listeners: new Set<() => void>(),
};

export function showMilestone(event: Omit<MilestoneEvent, "id">) {
  const id = `ms-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
  MilestoneStore.items = [...MilestoneStore.items, { ...event, id }];
  MilestoneStore.listeners.forEach(fn => fn());
  setTimeout(() => {
    MilestoneStore.items = MilestoneStore.items.filter(t => t.id !== id);
    MilestoneStore.listeners.forEach(fn => fn());
  }, 5500);
}

// Predefined milestone triggers
export function checkAndShowMilestones(stats: {
  totalSessions: number;
  sessionStreak: number;
  /** Yedinci oyun ilk kez bu seansla oynandı. */
  completedAllGames: boolean;
}) {
  const { totalSessions, sessionStreak, completedAllGames } = stats;

  // Session milestones
  const sessionMilestones = [10, 25, 50, 100, 250, 500];
  if (sessionMilestones.includes(totalSessions)) {
    showMilestone({
      type: "session-count",
      title: `${totalSessions}. Seans`,
      description: `Bugüne kadar ${totalSessions} seans tamamlandı.`,
      icon: Award,
    });
  }

  // Streak milestones
  if (sessionStreak === 3 || sessionStreak === 7 || sessionStreak === 14 || sessionStreak === 30) {
    showMilestone({
      type: "streak",
      title: `${sessionStreak} Gün Üst Üste`,
      description: `${sessionStreak} gündür her gün seans var.`,
      icon: Flame,
    });
  }

  // All games played
  if (completedAllGames) {
    showMilestone({
      type: "all-games",
      title: "Bütün Oyunlar Denendi",
      description: "Yedi oyunun yedisi de en az bir kez oynandı.",
      icon: Star,
    });
  }
}

export function MilestoneContainer() {
  const [items, setItems] = useState<MilestoneEvent[]>([]);

  useEffect(() => {
    const sync = () => setItems([...MilestoneStore.items]);
    MilestoneStore.listeners.add(sync);
    return () => { MilestoneStore.listeners.delete(sync); };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="toasts" data-top role="status" aria-live="polite">
      {items.map(({ id, icon: Icon, title, description }) => (
        <div key={id} className="toast">
          <Icon size={20} strokeWidth={1.9} />
          <span><strong>{title}</strong><small>{description}</small></span>
        </div>
      ))}
    </div>
  );
}
