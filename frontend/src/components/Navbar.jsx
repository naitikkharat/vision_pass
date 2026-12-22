import React, { useState, useEffect } from 'react';
import { Camera, LogOut, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge } from './Badge';

export const Navbar = ({ cameraStatus = 'CONNECTED' }) => {
  const { user, logout } = useAuth();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-950/70 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Brand */}
      <div className="flex items-center space-x-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Camera className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <span className="font-bold text-base tracking-tight text-white">VisionPass</span>
            <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              AI CCTV
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium">Employee Attendance Intelligence</p>
        </div>
      </div>

      {/* Center status & Clock */}
      <div className="hidden md:flex items-center space-x-6 text-xs">
        <div className="flex items-center space-x-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800 font-mono text-slate-300">
          <span className="text-slate-500">SYSTEM TIME:</span>
          <span className="font-semibold text-cyan-400">{time.toLocaleTimeString()}</span>
          <span className="text-slate-600">|</span>
          <span>{time.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-slate-400">CAMERA:</span>
          <Badge status={cameraStatus}>{cameraStatus}</Badge>
        </div>
      </div>

      {/* User profile & Logout */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">
          <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-slate-300">
            <User className="w-3.5 h-3.5" />
          </div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-semibold text-slate-200 leading-none">{user?.full_name || user?.username || 'Admin'}</p>
            <p className="text-[10px] text-indigo-400 font-mono leading-tight mt-0.5">{user?.role || 'SUPERADMIN'}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
