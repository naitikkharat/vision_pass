import React, { useState, useEffect } from 'react';
import { Camera, Play, Square, RefreshCw, AlertCircle, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';

export const LiveAttendance = () => {
  const [cameras, setCameras] = useState([]);
  const [selectedCamId, setSelectedCamId] = useState('CAM_ENTRANCE_01');
  const [liveEvents, setLiveEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedTimestamp, setFeedTimestamp] = useState(Date.now());
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [cams, events] = await Promise.all([
        api.getCameras(),
        api.getLiveEvents(30)
      ]);
      setCameras(cams);
      if (cams.length > 0 && !selectedCamId) {
        setSelectedCamId(cams[0].camera_id);
      }
      setLiveEvents(events);
    } catch (err) {
      console.error('Error fetching live data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      api.getLiveEvents(30).then(setLiveEvents).catch(console.error);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const activeCam = cameras.find((c) => c.camera_id === selectedCamId) || cameras[0];

  const handleToggleCamera = async () => {
    if (!activeCam) return;
    setActionLoading(true);
    try {
      if (activeCam.is_running) {
        await api.stopCamera(activeCam.camera_id);
      } else {
        await api.startCamera(activeCam.camera_id);
      }
      setFeedTimestamp(Date.now());
      await fetchData();
    } catch (err) {
      alert(`Camera action failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Live CCTV Stream & Event Monitor</h1>
          <p className="text-xs text-slate-400 mt-1">Real-time video feed with AI face recognition and crossing line tracking</p>
        </div>

        <div className="flex items-center space-x-3">
          {cameras.length > 1 && (
            <select
              value={selectedCamId}
              onChange={(e) => setSelectedCamId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none"
            >
              {cameras.map((c) => (
                <option key={c.camera_id} value={c.camera_id}>
                  {c.name} ({c.camera_id})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleToggleCamera}
            disabled={actionLoading}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-md disabled:opacity-50 ${
              activeCam?.is_running
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
            }`}
          >
            {activeCam?.is_running ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Stream Worker</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Stream Worker</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Grid: Live Player on Left (55%), Real-time Event Feed on Right (45%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Video Player */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                <h3 className="text-sm font-bold text-white">{activeCam?.name || 'Entrance Gate Camera'}</h3>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-mono text-slate-400">FPS: ~25</span>
                <Badge status={activeCam?.connection_status || 'CONNECTED'} />
              </div>
            </div>

            {/* Video Container */}
            <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-black border border-slate-700/80 shadow-2xl flex items-center justify-center">
              {activeCam?.is_running ? (
                <img
                  src={`/api/v1/cameras/${activeCam.camera_id}/live_feed?t=${feedTimestamp}`}
                  alt="Live CCTV Feed"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    console.log('Stream reloading...');
                  }}
                />
              ) : (
                <div className="text-center p-6 text-slate-500">
                  <Camera className="w-12 h-12 mx-auto mb-3 opacity-40 text-indigo-400" />
                  <p className="text-sm font-semibold text-slate-300">Camera Worker is currently Idle</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Click "Start Stream Worker" to begin processing video & detecting crossings
                  </p>
                </div>
              )}

              {/* Live Overlay Pill */}
              {activeCam?.is_running && (
                <div className="absolute top-3 left-3 px-2 py-1 rounded bg-rose-600/90 text-[10px] font-bold text-white uppercase tracking-wider flex items-center space-x-1.5 shadow-md">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>LIVE AI INFERENCE</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-slate-500">Virtual Line Direction:</span>{' '}
              <span className="font-semibold text-cyan-300">{activeCam?.entry_direction || 'TOP_TO_BOTTOM'}</span>
            </div>
            <div>
              <span className="text-slate-500">Confidence Threshold:</span>{' '}
              <span className="font-mono text-emerald-400">{Math.round((activeCam?.confidence_threshold || 0.6) * 100)}%</span>
            </div>
            <div>
              <span className="text-slate-500">Cooldown:</span>{' '}
              <span className="font-mono text-slate-300">{activeCam?.cooldown_seconds || 15}s</span>
            </div>
          </div>
        </div>

        {/* Live Event Stream Table */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-white">Live Crossing Feed</h3>
                <p className="text-[11px] text-slate-400">Auto-refreshing every 3 seconds</p>
              </div>
              <span className="text-xs font-mono text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-lg border border-indigo-500/20">
                {liveEvents.length} Recent Events
              </span>
            </div>

            <div className="overflow-y-auto max-h-[460px] space-y-2 pr-1">
              {liveEvents.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs">
                  No events logged yet. Walking avatars will register crossings here!
                </div>
              ) : (
                liveEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700 transition-all flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-xs text-indigo-300 shrink-0">
                        {ev.employee_name ? ev.employee_name.charAt(0) : '?'}
                      </div>
                      <div>
                        <div className="font-semibold text-white">{ev.employee_name || 'Unknown Face'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {ev.employee_code || 'N/A'} | Track #{ev.track_id || '-'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="flex items-center justify-end space-x-1.5 mb-1">
                        <Badge status={ev.event_type}>{ev.event_type}</Badge>
                      </div>
                      <span className="font-mono text-[11px] text-cyan-300">
                        {new Date(ev.event_timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center space-x-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Duplicate events suppressed within {activeCam?.cooldown_seconds || 15}s cooldown</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
