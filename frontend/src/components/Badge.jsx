import React from 'react';

const colorStyles = {
  green: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  red: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  yellow: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  slate: 'bg-slate-700/30 text-slate-400 border-slate-700/50',
};

const statusMap = {
  PRESENT: 'emerald',
  ABSENT: 'rose',
  INCOMPLETE: 'amber',
  CORRECTED: 'blue',
  ENTRY: 'emerald',
  EXIT: 'blue',
  CONNECTED: 'emerald',
  DISCONNECTED: 'slate',
  ERROR: 'rose',
  RECONNECTING: 'amber',
  PENDING: 'purple',
  APPROVED: 'emerald',
  REJECTED: 'rose',
  UNRESOLVED: 'amber',
  ACTIVE: 'emerald',
  INACTIVE: 'slate',
};

export const Badge = ({ children, variant, status, className = '' }) => {
  const chosenVariant = variant || (status ? statusMap[status] : 'slate') || 'slate';
  const style = colorStyles[chosenVariant] || colorStyles.slate;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {status === 'CONNECTED' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />}
      {status === 'INCOMPLETE' && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mr-1.5" />}
      {status === 'ERROR' && <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mr-1.5" />}
      {children || status}
    </span>
  );
};
