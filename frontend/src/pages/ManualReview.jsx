import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  HelpCircle,
  UserCheck,
  Camera,
  Clock,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';

export const ManualReview = () => {
  const [reviews, setReviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Resolution Modal State
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [actionType, setActionType] = useState('ASSIGN'); // ASSIGN, REJECT, UNRESOLVED
  const [assignedEmpId, setAssignedEmpId] = useState('');
  const [assignedDirection, setAssignedDirection] = useState('ENTRY');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [reviewList, empList] = await Promise.all([
        api.getReviews('PENDING'),
        api.getEmployees('', true),
      ]);
      setReviews(reviewList);
      setEmployees(empList);
      if (empList.length > 0 && !assignedEmpId) {
        setAssignedEmpId(empList[0].id);
      }
    } catch (err) {
      console.error('Error fetching review queue:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenResolve = (rev, action) => {
    setSelectedReview(rev);
    setActionType(action);
    setAssignedDirection(rev.event_type === 'UNCERTAIN' ? 'ENTRY' : rev.event_type);
    setResolutionNotes('');
    setResolveModalOpen(true);
  };

  const handleConfirmResolve = async (e) => {
    e.preventDefault();
    if (!selectedReview) return;
    if (!resolutionNotes || resolutionNotes.trim().length < 5) {
      alert('A reason/note with at least 5 characters is required for audit verification.');
      return;
    }

    setSubmitting(true);
    try {
      await api.resolveReview(selectedReview.id, {
        action: actionType,
        assigned_employee_id: actionType === 'ASSIGN' ? Number(assignedEmpId) : null,
        event_type: assignedDirection,
        notes: resolutionNotes,
      });

      setResolveModalOpen(false);
      await fetchData();
    } catch (err) {
      alert(`Resolution failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Manual Verification Queue</h1>
          <p className="text-xs text-slate-400 mt-1">
            Review unknown faces, low-confidence matches, and crossing anomalies requiring human audit
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
            {reviews.length} Pending Cases
          </span>
        </div>
      </div>

      {/* Review Queue Cards */}
      {loading ? (
        <div className="py-16 text-center text-slate-500 text-xs">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          Loading review queue...
        </div>
      ) : reviews.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center border border-slate-800">
          <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-bold text-white">Review Queue is Clear!</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            All CCTV entrance crossings have been confidently identified or resolved. Unknown faces or partial matches
            will appear here for supervisor review.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="glass-panel glass-panel-hover rounded-2xl p-5 border border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold text-white">Uncertain / Unknown Face</span>
                  </div>
                  <Badge status={rev.event_type}>{rev.event_type}</Badge>
                </div>

                {/* Snapshot Image */}
                <div className="mt-4 flex items-center justify-center p-3 rounded-xl bg-black border border-slate-800">
                  {rev.snapshot_path ? (
                    <img
                      src={`/storage/${rev.snapshot_path}`}
                      alt="CCTV Face Snapshot"
                      className="w-40 h-40 object-cover rounded-lg shadow-md"
                    />
                  ) : (
                    <div className="w-40 h-40 flex flex-col items-center justify-center text-slate-600 bg-slate-900 rounded-lg">
                      <Camera className="w-8 h-8 mb-1" />
                      <span className="text-[10px]">No Snapshot Image</span>
                    </div>
                  )}
                </div>

                {/* Metadata */}
                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-500">Recorded Time:</span>
                    <span className="font-mono text-cyan-300 font-semibold">
                      {new Date(rev.detected_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-500">Camera Source:</span>
                    <span className="font-mono text-slate-300">{rev.camera_id}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800/60">
                    <span className="text-slate-500">Max Similarity Match:</span>
                    <span className="font-mono text-amber-400 font-bold">
                      {Math.round(rev.confidence * 100)}% (Below Threshold)
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Event Direction:</span>
                    <span className="font-semibold text-slate-300">{rev.event_type}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 pt-3 border-t border-slate-800 grid grid-cols-3 gap-2">
                <button
                  onClick={() => handleOpenResolve(rev, 'ASSIGN')}
                  className="py-2 px-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold flex items-center justify-center space-x-1 transition-colors"
                  title="Assign to registered employee"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assign</span>
                </button>
                <button
                  onClick={() => handleOpenResolve(rev, 'UNRESOLVED')}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center justify-center space-x-1 transition-colors"
                  title="Mark as Unresolved due to insufficient evidence"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Unresolved</span>
                </button>
                <button
                  onClick={() => handleOpenResolve(rev, 'REJECT')}
                  className="py-2 px-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-[11px] font-semibold flex items-center justify-center space-x-1 transition-colors"
                  title="Reject (Visitor / False Trigger)"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Resolution Modal */}
      <Modal
        isOpen={resolveModalOpen}
        onClose={() => setResolveModalOpen(false)}
        title={`Resolve Review Case #${selectedReview?.id} (${actionType})`}
      >
        <form onSubmit={handleConfirmResolve} className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            <p className="font-semibold text-white mb-1">Audit Policy:</p>
            <p className="text-slate-400">
              {actionType === 'ASSIGN'
                ? 'Assigning this crossing creates an official AttendanceEvent and recalculates daily totals for the selected employee.'
                : actionType === 'UNRESOLVED'
                ? 'Marking as Unresolved closes the review queue without creating an attendance record.'
                : 'Rejecting this event marks it as a non-employee visitor crossing or false trigger.'}
            </p>
          </div>

          {actionType === 'ASSIGN' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Assign to Registered Employee <span className="text-rose-400">*</span>
                </label>
                <select
                  value={assignedEmpId}
                  onChange={(e) => setAssignedEmpId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code}) - {e.department}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Direction to Record
                </label>
                <select
                  value={assignedDirection}
                  onChange={(e) => setAssignedDirection(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
                >
                  <option value="ENTRY">ENTRY</option>
                  <option value="EXIT">EXIT</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Audit Notes / Decision Reason <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows="3"
              required
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="e.g. Employee verified via secondary manual entrance log; facial angle was partially occluded by cap."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setResolveModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition-colors disabled:opacity-50"
            >
              {submitting ? 'Resolving...' : `Confirm ${actionType}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
