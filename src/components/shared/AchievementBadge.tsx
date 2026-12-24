"use client";

import { useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { Trophy, Star, Flame, Target, Zap, Award, Heart, TrendingUp, Clock, Sparkles } from "lucide-react";

// ── Achievement definitions ──
export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  check: (stats: AchievementStats) => boolean;
  /** Kaç birim tamamlandı / hedef kaç — kilitli rozette ilerleme çubuğu için */
  progress: (stats: AchievementStats) => { current: number; target: number };
  /** İlerlemenin birimi ("seans", "puan", "gün"…) */
  unit: string;
}

export interface AchievementStats {
  totalSessions: number;
  totalScore: number;
  bestScore: number;
  uniqueGamesPlayed: number;
  sessionStreak: number;
  perfectGames: number; // games where all rounds correct
  thisWeekSessions: number;
  totalClients: number;
  notesWritten: number;
  goalsCompleted: number;
}

export interface EarnedAchievement {
  id: string;
  earnedAt: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Session milestones
  { id: "first-session", title: "İlk Adım", description: "İlk seans tamamlandı", icon: Star, check: (s) => s.totalSessions >= 1, progress: (s) => ({ current: s.totalSessions, target: 1 }), unit: "seans" },
  { id: "ten-sessions", title: "Düzenli Terapist", description: "10 seans tamamlandı", icon: Award, check: (s) => s.totalSessions >= 10, progress: (s) => ({ current: s.totalSessions, target: 10 }), unit: "seans" },
  { id: "fifty-sessions", title: "Deneyimli Uzman", description: "50 seans tamamlandı", icon: Trophy, check: (s) => s.totalSessions >= 50, progress: (s) => ({ current: s.totalSessions, target: 50 }), unit: "seans" },
  { id: "hundred-sessions", title: "Yüzüncü Seans", description: "100 seans başarıyla tamamlandı!", icon: Trophy, check: (s) => s.totalSessions >= 100, progress: (s) => ({ current: s.totalSessions, target: 100 }), unit: "seans" },

  // Score achievements
  { id: "high-scorer", title: "Yüksek Performans", description: "Tek seansta 200+ puan", icon: Zap, check: (s) => s.bestScore >= 200, progress: (s) => ({ current: s.bestScore, target: 200 }), unit: "puan" },
  { id: "perfect-game", title: "Kusursuz Oyun", description: "Bir oyunda tüm turlar doğru", icon: Sparkles, check: (s) => s.perfectGames >= 1, progress: (s) => ({ current: s.perfectGames, target: 1 }), unit: "oyun" },

  // Streak achievements
  { id: "three-day-streak", title: "Üç Gün Serisi", description: "3 gün üst üste seans yapıldı", icon: Flame, check: (s) => s.sessionStreak >= 3, progress: (s) => ({ current: s.sessionStreak, target: 3 }), unit: "gün" },
  { id: "week-streak", title: "Haftalık Seri", description: "7 gün üst üste seans yapıldı", icon: Flame, check: (s) => s.sessionStreak >= 7, progress: (s) => ({ current: s.sessionStreak, target: 7 }), unit: "gün" },

  // Diversity achievements
  { id: "explorer", title: "Kaşif", description: "Tüm oyun türlerini denedi", icon: Target, check: (s) => s.uniqueGamesPlayed >= 7, progress: (s) => ({ current: s.uniqueGamesPlayed, target: 7 }), unit: "oyun" },

  // Therapist achievements
  { id: "caring-therapist", title: "İlgili Terapist", description: "10+ seans notu yazıldı", icon: Heart, check: (s) => s.notesWritten >= 10, progress: (s) => ({ current: s.notesWritten, target: 10 }), unit: "not" },
  { id: "goal-setter", title: "Hedef Odaklı", description: "5 hedef tamamlandı", icon: TrendingUp, check: (s) => s.goalsCompleted >= 5, progress: (s) => ({ current: s.goalsCompleted, target: 5 }), unit: "hedef" },
  { id: "weekly-warrior", title: "Haftalık Savaşçı", description: "Bir haftada 10+ seans", icon: Clock, check: (s) => s.thisWeekSessions >= 10, progress: (s) => ({ current: s.thisWeekSessions, target: 10 }), unit: "seans" },
];

/** Başarım listesi: kazanılanlar üstte, kalanlar ne kadar kaldığını söyler. */
export function AchievementPanel({ stats, earned, onEarn }: {
  readonly stats: AchievementStats;
  readonly earned: readonly EarnedAchievement[];
  readonly onEarn?: (achievementId: string) => void;
}) {
  useEffect(() => {
    for (const a of ACHIEVEMENTS) if (!earned.some((e) => e.id === a.id) && a.check(stats)) onEarn?.(a.id);
  }, [stats, earned, onEarn]);

  const at = new Map(earned.map((e) => [e.id, e.earnedAt]));
  const list = [...ACHIEVEMENTS].sort((a, b) => Number(at.has(b.id)) - Number(at.has(a.id)));
  return (
    <ul className="rows">
      {list.map((a) => {
        const Icon = a.icon;
        const when = at.get(a.id);
        const { current, target } = a.progress(stats);
        return (
          <li key={a.id} className="row">
            <Icon size={19} strokeWidth={1.8} className="shrink-0" style={{ color: when ? "var(--color-primary)" : "var(--color-text-disabled)" }} />
            <span className="row-main"><strong>{a.title}</strong><small>{a.description}</small></span>
            <span className="num hint shrink-0">{when ? new Date(when).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : `${Math.min(current, target)} / ${target}`}</span>
          </li>
        );
      })}
    </ul>
  );
}
