import React, { useState, useEffect } from 'react';
import { Clock, Search, Filter, Calendar, Download, Eye, FileText, FileSpreadsheet } from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';

export const AttendanceHistory = () => {
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [eventType, setEventType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Drilldown modal
  const [selectedEvent, setSelectedEvent] = useState(null);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await api.getEvents({
        event_type: eventType,
        start_date: startDate,
        end_date: endDate,
        status: statusFilter,
        page,
        limit: 25,
      });
      setEvents(res.items);
      setTotal(res.total);
    } catch (err) {
      console.error('Error fetching event history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [page, eventType, startDate, endDate, statusFilter]);

  const handleDownloadCsv = () => {
    window.open(api.getEventsExportUrl('csv', { event_type: eventType, start_date: startDate, end_date: endDate }), '_blank');
  };

  const handleDownloadExcel = () => {
    window.open(api.getEventsExportUrl('excel', { event_type: eventType, start_date: startDate, end_date: endDate }), '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">CCTV Attendance Event Logs</h1>
          <p className="text-xs text-slate-400 mt-1">
            Complete chronological audit trail of all confirmed and reviewed entry/exit crossing events
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={handleDownloadCsv}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-600 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleDownloadExcel}
            className="px-3 py-1.5 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 text-xs font-semibold text-white flex items-center space-x-1.5 transition-colors shadow-md"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-white" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-panel rounded-2xl p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Start Date */}
          <div className="flex items-center space-x-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-500">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          {/* End Date */}
          <div className="flex items-center space-x-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-500">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          {/* Event Type */}
          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            className="bg-slate-900 border border-slate-700 text-xs text-white px-3 py-2 rounded-xl focus:outline-none"
          >
            <option value="">All Crossing Types</option>
            <option value="ENTRY">ENTRY Only</option>
            <option value="EXIT">EXIT Only</option>
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-900 border border-slate-700 text-xs text-white px-3 py-2 rounded-xl focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="MANUALLY_CORRECTED">MANUALLY_CORRECTED</option>
            <option value="FLAGGED">FLAGGED</option>
          </select>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Total Recorded Crossings: <span className="font-bold text-white">{total}</span>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Event Timestamp</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Crossing Type</th>
                <th className="py-3 px-4">Gate Camera</th>
                <th className="py-3 px-4">Match Confidence</th>
                <th className="py-3 px-4">Person Track ID</th>
                <th className="py-3 px-4">Processing Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading event history...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    No events matched the chosen filters.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-cyan-300">
                      {new Date(ev.event_timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{ev.employee_name || 'Unknown'}</div>
                      <div className="text-[10px] font-mono text-slate-400">{ev.employee_code || 'N/A'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge status={ev.event_type}>{ev.event_type}</Badge>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">{ev.camera_id}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-mono text-emerald-400 font-bold">
                          {Math.round(ev.confidence * 100)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      #{ev.track_id || 'N/A'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge status={ev.processing_status}>{ev.processing_status}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedEvent(ev)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                        title="View Detailed Metadata"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-900/40 flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {page} of {Math.max(1, Math.ceil(total / 25))}
          </span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= Math.ceil(total / 25)}
              className="px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Drilldown Modal */}
      <Modal
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title="Attendance Crossing Event Metadata"
      >
        {selectedEvent && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div>
                <span className="text-slate-500 block">Event UUID:</span>
                <span className="font-mono text-slate-200 text-[11px] select-all">{selectedEvent.event_uuid}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Recorded Timestamp:</span>
                <span className="font-mono text-cyan-300">{new Date(selectedEvent.event_timestamp).toISOString()}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Employee:</span>
                <span className="font-bold text-white">{selectedEvent.employee_name} ({selectedEvent.employee_code})</span>
              </div>
              <div>
                <span className="text-slate-500 block">Direction / Action:</span>
                <Badge status={selectedEvent.event_type}>{selectedEvent.event_type}</Badge>
              </div>
              <div>
                <span className="text-slate-500 block">Gate Camera:</span>
                <span className="font-mono text-slate-200">{selectedEvent.camera_id}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Match Confidence:</span>
                <span className="font-mono text-emerald-400 font-bold">{Math.round(selectedEvent.confidence * 100)}%</span>
              </div>
              <div>
                <span className="text-slate-500 block">Multi-Object Track ID:</span>
                <span className="font-mono text-slate-200">{selectedEvent.track_id || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Audit Status:</span>
                <Badge status={selectedEvent.processing_status}>{selectedEvent.processing_status}</Badge>
              </div>
            </div>

            {selectedEvent.snapshot_path && (
              <div>
                <span className="text-slate-400 font-semibold mb-2 block">Captured Face Snapshot at Crossing:</span>
                <div className="p-2 rounded-xl bg-black border border-slate-800 inline-block">
                  <img
                    src={`/storage/${selectedEvent.snapshot_path}`}
                    alt="Detected Face Crop"
                    className="w-32 h-32 object-cover rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
