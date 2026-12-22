import React, { useState, useEffect } from 'react';
import {
  Users,
  LogIn,
  LogOut,
  Clock,
  AlertTriangle,
  Camera,
  Activity,
  ArrowUpRight,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { api } from '../api/client';
import { StatCard } from '../components/StatCard';
import { Badge } from '../components/Badge';

export const Overview = ({ onNavigate }) => {
  const [stats, setStats] = useState(null);
  const [liveEvents, setLiveEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOverview = async (showSpin = false) => {
    if (showSpin) setRefreshing(true);
    try {
      const [overviewData, recentEvents] = await Promise.all([
        api.getOverview(),
        api.getLiveEvents(8)
      ]);
      setStats(overviewData);
      setLiveEvents(recentEvents);
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(() => fetchOverview(), 5000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const primaryCamera = stats?.cameras?.[0] || { camera_id: 'CAM_ENTRANCE_01', name: 'Main Gate', status: 'DISCONNECTED', is_running: false };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800/80">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Executive Attendance Overview</h1>
          <p className="text-xs text-slate-400 mt-1">Real-time CCTV recognition status and entrance analytics for today</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => fetchOverview(true)}
            disabled={refreshing}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 flex items-center space-x-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => onNavigate('live')}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 flex items-center space-x-1.5 transition-all"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Live Camera Feed</span>
          </button>
        </div>
      </div>

      {/* Primary Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Active Staff"
          value={stats?.active_employees || 0}
          subtitle="Enrolled Employees"
          icon={Users}
          color="indigo"
        />
        <StatCard
          title="Currently Inside"
          value={stats?.currently_inside || 0}
          subtitle="On Premises Now"
          icon={Activity}
          color="emerald"
          badgeText="Live State"
        />
        <StatCard
          title="Entries Today"
          value={stats?.confirmed_entries_today || 0}
          subtitle="Confirmed Gate Entries"
          icon={LogIn}
          color="blue"
        />
        <StatCard
          title="Exits Today"
          value={stats?.confirmed_exits_today || 0}
          subtitle="Confirmed Gate Exits"
          icon={LogOut}
          color="purple"
        />
        <StatCard
          title="Late Arrivals"
          value={stats?.late_arrivals || 0}
          subtitle="Past Grace Period"
          icon={Clock}
          color={stats?.late_arrivals > 0 ? "amber" : "indigo"}
          badgeVariant={stats?.late_arrivals > 0 ? "warning" : "default"}
          badgeText={stats?.late_arrivals > 0 ? "Action Req" : "Normal"}
        />
        <StatCard
          title="Pending Reviews"
          value={stats?.pending_reviews || 0}
          subtitle="Unknown / Uncertain"
          icon={AlertTriangle}
          color={stats?.pending_reviews > 0 ? "rose" : "indigo"}
          badgeVariant={stats?.pending_reviews > 0 ? "warning" : "default"}
          badgeText={stats?.pending_reviews > 0 ? "Requires Audit" : "Clear"}
        />
      </div>

      {/* Second Row: Camera Status Banner & Recent Live Detections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Camera State Card */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{primaryCamera.name}</h3>
                  <p className="text-[11px] font-mono text-slate-400">{primaryCamera.camera_id}</p>
                </div>
              </div>
              <Badge status={primaryCamera.status}>{primaryCamera.status}</Badge>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                <span className="text-slate-400">Processing Worker:</span>
                <span className={`font-semibold ${primaryCamera.is_running ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {primaryCamera.is_running ? 'Active & Running' : 'Idle / Stopped'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                <span className="text-slate-400">Recognition Model:</span>
                <span className="font-mono text-cyan-300">OpenCV YuNet + SFace (128-D)</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800/60">
                <span className="text-slate-400">Tracking Algorithm:</span>
                <span className="font-mono text-indigo-300">Centroid Trajectory & Crossing Vector</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-400">Incomplete Records:</span>
                <span className="font-bold text-amber-400">{stats?.incomplete_records || 0} flagged</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 flex gap-2">
            <button
              onClick={() => onNavigate('cameras')}
              className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors text-center"
            >
              Configure Line & Stream
            </button>
            <button
              onClick={() => onNavigate('reviews')}
              className="py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-300 border border-amber-500/30 transition-colors"
            >
              Review Queue ({stats?.pending_reviews || 0})
            </button>
          </div>
        </div>

        {/* Right: Recent Live Crossing Stream */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 lg:col-span-2">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white">Recent Confirmed Crossings</h3>
              <p className="text-xs text-slate-400 mt-0.5">Live verified entries and exits recorded by CCTV</p>
            </div>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 font-medium transition-colors"
            >
              <span>View All History</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            {liveEvents.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs">
                No attendance crossings recorded yet today. Start the camera worker to begin tracking!
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Direction</th>
                    <th className="py-2.5 px-3">Match Confidence</th>
                    <th className="py-2.5 px-3">Gate Camera</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-medium">
                  {liveEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-900/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-cyan-300">
                        {new Date(ev.event_timestamp).toLocaleTimeString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{ev.employee_name || 'Unknown'}</div>
                        <div className="text-[10px] font-mono text-slate-400">{ev.employee_code}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge status={ev.event_type}>{ev.event_type}</Badge>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center space-x-1.5">
                          <div className="w-12 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                              style={{ width: `${Math.round(ev.confidence * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-300">
                            {Math.round(ev.confidence * 100)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{ev.camera_id}</td>
                      <td className="py-2.5 px-3">
                        <Badge status={ev.processing_status}>{ev.processing_status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
