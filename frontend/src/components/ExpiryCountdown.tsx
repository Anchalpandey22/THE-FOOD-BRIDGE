import React, { useEffect, useState } from 'react';
import { Clock, AlertTriangle, ShieldCheck, Ban } from 'lucide-react';
import { parseUtcDate } from '../lib/format';

interface ExpiryCountdownProps {
  expiresAt: string;
  compact?: boolean;
}

function compute(iso: string) {
  const exp = parseUtcDate(iso);
  if (!exp) return { level: 'expired' as const, label: 'Unknown', ms: 0 };
  const ms = exp.getTime() - Date.now();
  if (ms <= 0) return { level: 'expired' as const, label: 'Expired', ms: 0 };

  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  let label = '';
  if (days > 0) label = `${days}d ${hours}h left`;
  else if (hours > 0) label = `${hours}h ${mins}m left`;
  else label = `${mins}m ${String(secs).padStart(2, '0')}s left`;

  const minsLeft = ms / 60000;
  const level = minsLeft <= 120 ? 'red' : minsLeft <= 360 ? 'orange' : 'green';
  return { level, label, ms };
}

export const ExpiryCountdown: React.FC<ExpiryCountdownProps> = ({ expiresAt, compact = false }) => {
  const [state, setState] = useState(() => compute(expiresAt));

  useEffect(() => {
    const id = window.setInterval(() => setState(compute(expiresAt)), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  const styles = {
    green: 'bg-emeraldBrand-50 text-emeraldBrand-700 border-emeraldBrand-200',
    orange: 'bg-harvest-50 text-harvest-700 border-harvest-200',
    red: 'bg-rose-50 text-rose-700 border-rose-200',
    expired: 'bg-slate-100 text-slate-600 border-slate-200',
  }[state.level];

  const dot = {
    green: 'bg-emeraldBrand-500',
    orange: 'bg-harvest-500',
    red: 'bg-rose-500 animate-pulse',
    expired: 'bg-slate-400',
  }[state.level];

  const Icon =
    state.level === 'expired'
      ? Ban
      : state.level === 'red'
      ? AlertTriangle
      : state.level === 'orange'
      ? Clock
      : ShieldCheck;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tabular-nums ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <Icon className="h-3 w-3" />
      <span>{state.label}</span>
    </span>
  );
};
