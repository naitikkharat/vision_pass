import React, { useState, useEffect } from 'react';
import { ShieldAlert, Search, Filter, Eye, Clock, UserCheck } from 'lucide-react';
import { api } from '../api/client';
import { Modal } from '../components/Modal';

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionType, setActionType] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.getAuditLogs({
        action_type: actionType,
        page,
        limit: 25,
      });
      setLogs(res.items);
      setTotal(res.total);
    } catch (err) {
      console.error('Error fetching audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionType]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Security & Compliance Audit Trail</h1>
          <p className="text-xs text-slate-400 mt-1">
            Immutable log of administrator interventions, biometric enrollments, manual corrections, and camera settings
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value);
              setPage(1);
            }}
            className="bg-slate-900 border border-slate-700 text-xs text-white px-3 py-2 rounded-xl focus:outline-none"
          >
            <option value="">All Action Types</option>
            <option value="LOGIN">Admin Logins</option>
            <option value="ATTENDANCE_CORRECTION">Attendance Corrections</option>
            <option value="EMPLOYEE_CREATE">Employee Registrations</option>
            <option value="FACE_ENROLL">Biometric Enrollments</option>
            <option value="FACE_DELETE">Biometric Deletions</option>
            <option value="CAMERA_UPDATE">Camera Changes</option>
            <option value="REVIEW_RESOLVED">Review Resolutions</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Timestamp (UTC)</th>
                <th className="py-3 px-4">Action Type</th>
                <th className="py-3 px-4">Admin Identity</th>
                <th className="py-3 px-4">Target Entity</th>
                <th className="py-3 px-4">Reason / Notes</th>
                <th className="py-3 px-4 text-right">Inspection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Querying audit repository...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-500">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-cyan-300">
                      {new Date(log.change_timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-indigo-300">
                      {log.action_type}
                    </td>
                    <td className="py-3 px-4 font-semibold text-white">
                      {log.performed_by}
                    </td>
                    <td className="py-3 px-4 text-slate-400 font-mono">
                      {log.entity_type} {log.entity_id ? `(#${log.entity_id})` : ''}
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-md truncate">
                      {log.reason || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                        title="View Full Audit Snapshot"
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
            Page {page} of {Math.max(1, Math.ceil(total / 25))} (Total {total} entries)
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

      {/* Audit Detail Modal */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title={`Audit Record #${selectedLog?.id}: ${selectedLog?.action_type}`}
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div>
                <span className="text-slate-500 block">Performed By:</span>
                <span className="font-bold text-white">{selectedLog.performed_by}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Timestamp:</span>
                <span className="font-mono text-cyan-300">{new Date(selectedLog.change_timestamp).toISOString()}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Entity:</span>
                <span className="font-mono text-slate-200">
                  {selectedLog.entity_type} {selectedLog.entity_id ? `(#${selectedLog.entity_id})` : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">IP Address:</span>
                <span className="font-mono text-slate-300">{selectedLog.ip_address || '127.0.0.1 (Local)'}</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 font-semibold mb-1 block">Mandatory Reason:</span>
              <p className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-slate-200 leading-relaxed">
                {selectedLog.reason || 'None provided'}
              </p>
            </div>

            {selectedLog.original_values && (
              <div>
                <span className="text-slate-400 font-semibold mb-1 block">Original Values Prior to Change:</span>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-rose-300 overflow-x-auto">
                  {JSON.stringify(selectedLog.original_values, null, 2)}
                </pre>
              </div>
            )}

            {selectedLog.updated_values && (
              <div>
                <span className="text-slate-400 font-semibold mb-1 block">Updated Values:</span>
                <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-x-auto">
                  {JSON.stringify(selectedLog.updated_values, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
