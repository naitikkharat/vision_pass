import React, { useState, useEffect } from 'react';
import {
  Camera,
  Play,
  Square,
  Settings,
  Upload,
  Activity,
  AlertOctagon,
  CheckCircle2,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';
import { VirtualLineCanvas } from '../components/VirtualLineCanvas';

export const CameraManagement = () => {
  const [cameras, setCameras] = useState([]);
  const [outages, setOutages] = useState([]);
  const [selectedCam, setSelectedCam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // Form State for Selected Camera
  const [lineCoords, setLineCoords] = useState([100, 240, 540, 240]);
  const [entryDirection, setEntryDirection] = useState('TOP_TO_BOTTOM');
  const [cooldownSeconds, setCooldownSeconds] = useState(15);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.60);
  const [sourceType, setSourceType] = useState('VIDEO_FILE');
  const [streamUrl, setStreamUrl] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [camList, outageList] = await Promise.all([
        api.getCameras(),
        api.getCameraOutages(),
      ]);
      setCameras(camList);
      setOutages(outageList);
      if (camList.length > 0) {
        const cur = selectedCam ? camList.find((c) => c.camera_id === selectedCam.camera_id) || camList[0] : camList[0];
        setSelectedCam(cur);
        setLineCoords(cur.crossing_line || [100, 240, 540, 240]);
        setEntryDirection(cur.entry_direction || 'TOP_TO_BOTTOM');
        setCooldownSeconds(cur.cooldown_seconds || 15);
        setConfidenceThreshold(cur.confidence_threshold || 0.60);
        setSourceType(cur.source_type || 'VIDEO_FILE');
        setStreamUrl(cur.stream_url || '');
      }
    } catch (err) {
      console.error('Error fetching camera data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSelectCamera = (cam) => {
    setSelectedCam(cam);
    setLineCoords(cam.crossing_line || [100, 240, 540, 240]);
    setEntryDirection(cam.entry_direction || 'TOP_TO_BOTTOM');
    setCooldownSeconds(cam.cooldown_seconds || 15);
    setConfidenceThreshold(cam.confidence_threshold || 0.60);
    setSourceType(cam.source_type || 'VIDEO_FILE');
    setStreamUrl(cam.stream_url || '');
    setSaveSuccess(false);
    setUploadSuccess(false);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!selectedCam) return;
    try {
      await api.updateCamera(selectedCam.camera_id, {
        source_type: sourceType,
        stream_url: streamUrl,
        crossing_line: lineCoords,
        entry_direction: entryDirection,
        cooldown_seconds: Number(cooldownSeconds),
        confidence_threshold: Number(confidenceThreshold),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      await fetchData();
    } catch (err) {
      alert(`Failed to update camera: ${err.message}`);
    }
  };

  const handleToggleWorker = async () => {
    if (!selectedCam) return;
    try {
      if (selectedCam.is_running) {
        await api.stopCamera(selectedCam.camera_id);
      } else {
        await api.startCamera(selectedCam.camera_id);
      }
      await fetchData();
    } catch (err) {
      alert(`Worker action failed: ${err.message}`);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedCam) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      await api.uploadCameraVideo(selectedCam.camera_id, formData);
      setUploadSuccess(true);
      setTimeout(() => setUploadSuccess(false), 3000);
      await fetchData();
    } catch (err) {
      alert(`Upload failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Camera & Virtual Crossing Line Engine</h1>
          <p className="text-xs text-slate-400 mt-1">
            Configure video sources (recorded video / RTSP), drag-and-drop virtual entrance line, and monitor outages
          </p>
        </div>

        {selectedCam && (
          <div className="flex items-center space-x-3">
            <Badge status={selectedCam.connection_status}>{selectedCam.connection_status}</Badge>
            <button
              onClick={handleToggleWorker}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-md ${
                selectedCam.is_running
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/20'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
              }`}
            >
              {selectedCam.is_running ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Worker</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Worker</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Main Grid: Left interactive line calibration, Right camera properties & upload */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Canvas */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-white">Interactive Virtual Crossing Line</h3>
              <p className="text-[11px] text-slate-400">
                Click and drag endpoints to position virtual detection line across camera gate
              </p>
            </div>
            <span className="text-[11px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              P1: [{lineCoords[0]}, {lineCoords[1]}] &rarr; P2: [{lineCoords[2]}, {lineCoords[3]}]
            </span>
          </div>

          <VirtualLineCanvas
            streamUrl={selectedCam?.is_running ? `/api/v1/cameras/${selectedCam.camera_id}/live_feed` : null}
            line={lineCoords}
            entryDirection={entryDirection}
            onChange={(newCoords) => setLineCoords(newCoords)}
          />

          <div className="text-[11px] text-slate-400 bg-slate-900/60 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
            <span>
              <strong>Calibration Tip:</strong> Place the line horizontally across the entrance doorway. As employees
              walk forward across the line, the vector classifies ENTRY or EXIT based on your direction mapping.
            </span>
          </div>
        </div>

        {/* Right: Camera Form & Video Upload */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-white pb-2 border-b border-slate-800 flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              <span>Camera Parameters & Tuning</span>
            </h3>

            {saveSuccess && (
              <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Camera parameters updated and reloaded!</span>
              </div>
            )}

            <form onSubmit={handleSaveConfig} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Source Type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
                >
                  <option value="VIDEO_FILE">Recorded Video File (Local Laptop File)</option>
                  <option value="RTSP_STREAM">Live Network Stream (RTSP / CCTV IP Camera)</option>
                  <option value="WEBCAM">Local Laptop Webcam (Index 0/1)</option>
                </select>
              </div>

              {sourceType === 'RTSP_STREAM' && (
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    RTSP Stream URL (Configurable CP Plus / ONVIF URL)
                  </label>
                  <input
                    type="text"
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    placeholder="rtsp://username:password@192.168.1.100:554/cam/realmonitor?channel=1&subtype=0"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    * Credentials are saved securely server-side; passwords are never sent in frontend responses.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Entry Direction</label>
                  <select
                    value={entryDirection}
                    onChange={(e) => setEntryDirection(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
                  >
                    <option value="TOP_TO_BOTTOM">Top to Bottom &rarr; ENTRY</option>
                    <option value="BOTTOM_TO_TOP">Bottom to Top &rarr; ENTRY</option>
                    <option value="LEFT_TO_RIGHT">Left to Right &rarr; ENTRY</option>
                    <option value="RIGHT_TO_LEFT">Right to Left &rarr; ENTRY</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Cooldown (Debounce)</label>
                  <input
                    type="number"
                    min="2"
                    max="120"
                    value={cooldownSeconds}
                    onChange={(e) => setCooldownSeconds(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">Seconds before same person can trigger again</p>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-semibold text-slate-300 mb-1">
                  <span>Recognition Confidence Threshold</span>
                  <span className="font-mono text-emerald-400">{Math.round(confidenceThreshold * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.30"
                  max="0.95"
                  step="0.05"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                  className="w-full accent-indigo-500 bg-slate-900"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>30% (Loose)</span>
                  <span>60% (Recommended)</span>
                  <span>95% (Strict)</span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors mt-2"
              >
                Save Line & Parameters
              </button>
            </form>
          </div>

          {/* Test Video Upload Box */}
          <div className="pt-4 border-t border-slate-800">
            <h4 className="text-xs font-bold text-white mb-1.5 flex items-center space-x-1.5">
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>Attach Authorized Test Footage</span>
            </h4>
            <p className="text-[11px] text-slate-400 mb-3">
              Upload custom entrance MP4/AVI recordings to validate face tracking without physical CCTV
            </p>

            {uploadSuccess && (
              <div className="mb-2 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
                Video uploaded successfully and assigned to camera!
              </div>
            )}

            <label className="cursor-pointer border border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-3 flex items-center justify-center space-x-2 bg-slate-900/60 transition-colors">
              <Upload className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-semibold text-slate-300">Choose MP4 or AVI File</span>
              <input type="file" accept="video/mp4,video/avi" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* Outage Log Table */}
      <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              <span>Camera Outage & Connection Log</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Tracks stream disconnects, automatic reconnection retries, and outage recovery times
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {outages.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">
              No outages recorded. Camera stream stability is 100%.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px]">
                  <th className="py-2 px-3">Camera</th>
                  <th className="py-2 px-3">Outage Start</th>
                  <th className="py-2 px-3">Recovery Time</th>
                  <th className="py-2 px-3">Downtime Duration</th>
                  <th className="py-2 px-3">Outage Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {outages.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-900/40">
                    <td className="py-2 px-3 font-mono text-cyan-300">{o.camera_id}</td>
                    <td className="py-2 px-3 font-mono text-rose-400">
                      {new Date(o.outage_start).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-mono text-emerald-400">
                      {o.outage_end ? new Date(o.outage_end).toLocaleString() : 'Currently Outage (Retrying)'}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-300">
                      {o.duration_seconds !== null ? `${o.duration_seconds}s` : 'Ongoing'}
                    </td>
                    <td className="py-2 px-3 text-slate-400">{o.reason || 'Network timeout'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
