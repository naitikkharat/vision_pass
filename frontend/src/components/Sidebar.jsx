import React from 'react';
import {
  LayoutDashboard,
  Video,
  CalendarCheck2,
  Clock,
  Users,
  CalendarDays,
  AlertTriangle,
  Camera,
  FileSpreadsheet,
  ShieldAlert,
} from 'lucide-react';

export const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitoring', icon: Video },
  { id: 'daily-summary', label: 'Daily Summary', icon: CalendarCheck2 },
  { id: 'history', label: 'Attendance History', icon: Clock },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'shifts', label: 'Shift Schedules', icon: CalendarDays },
  { id: 'reviews', label: 'Review Queue', icon: AlertTriangle, hasBadge: true },
  { id: 'cameras', label: 'Camera Settings', icon: Camera },
  { id: 'reports', label: 'Reports & Export', icon: FileSpreadsheet },
  { id: 'audit', label: 'Audit Logs', icon: ShieldAlert },
];

export const Sidebar = ({ activeTab, onSelectTab, pendingReviewsCount = 0 }) => {
  return (
    <aside className="w-64 border-r border-slate-800 bg-slate-950/60 backdrop-blur-md flex flex-col justify-between py-6 px-3 shrink-0">
      <div className="space-y-1">
        <div className="px-3 pb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Core Modules
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/80'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-indigo-400'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.hasBadge && pendingReviewsCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    isActive
                      ? 'bg-white text-indigo-700'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {pendingReviewsCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="p-3 mx-2 rounded-xl border border-slate-800/80 bg-slate-900/40 text-xs text-slate-400">
        <p className="font-semibold text-slate-300">Edge CCTV Attendance</p>
        <p className="text-[11px] text-slate-500 mt-0.5">Running locally on laptop</p>
        <div className="mt-2 flex items-center space-x-1.5 text-[10px] text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Worker Engine Active</span>
        </div>
      </div>
    </aside>
  );
};
