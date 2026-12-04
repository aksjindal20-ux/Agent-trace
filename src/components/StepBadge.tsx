import {
  AlertTriangle,
  Brain,
  FileCode2,
  FileDiff,
  Terminal,
  User,
} from 'lucide-react';
import type { StepKind } from '../types/trace';

export const STEP_KIND_META: Record<
  StepKind,
  {
    label: string;
    badgeClass: string;
    activeRingClass: string;
    icon: typeof User;
  }
> = {
  user: {
    label: 'User',
    badgeClass: 'bg-sky-500/12 text-sky-300 border-sky-500/30',
    activeRingClass: 'border-sky-400/50',
    icon: User,
  },
  thinking: {
    label: 'Thinking',
    badgeClass: 'bg-violet-500/12 text-violet-300 border-violet-500/30',
    activeRingClass: 'border-violet-400/50',
    icon: Brain,
  },
  read: {
    label: 'Read',
    badgeClass: 'bg-blue-500/12 text-blue-300 border-blue-500/30',
    activeRingClass: 'border-blue-400/50',
    icon: FileCode2,
  },
  edit: {
    label: 'Edit',
    badgeClass: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
    activeRingClass: 'border-amber-400/50',
    icon: FileDiff,
  },
  bash: {
    label: 'Bash',
    badgeClass: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30',
    activeRingClass: 'border-emerald-400/50',
    icon: Terminal,
  },
  error: {
    label: 'Error',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
    activeRingClass: 'border-rose-400/60',
    icon: AlertTriangle,
  },
};

interface StepBadgeProps {
  kind: StepKind;
  showIcon?: boolean;
  size?: 'xs' | 'sm';
}

export function StepBadge({ kind, showIcon = false, size = 'xs' }: StepBadgeProps) {
  const meta = STEP_KIND_META[kind];
  const Icon = meta.icon;
  const sizeClass =
    size === 'sm'
      ? 'px-2 py-0.5 text-xs gap-1.5'
      : 'px-1.5 py-0.5 text-[11px] leading-tight gap-1';

  return (
    <span
      className={`inline-flex items-center font-mono font-medium border rounded-[4px] whitespace-nowrap shrink-0 ${meta.badgeClass} ${sizeClass}`}
    >
      {showIcon && <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {meta.label}
    </span>
  );
}
