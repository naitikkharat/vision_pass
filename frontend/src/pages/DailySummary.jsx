import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Filter,
  Download,
  Edit3,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Search,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';

export const DailySummary = () => {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [department, setDepartment] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  // Manual Correction Modal State
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [correctionType, setCorrectionType] = useState('RECORD_OVERRIDE'); // or ENTRY, EXIT
  const [correctedArrival, setCorrectedArrival] = useState('');
  const [correctedDeparture, setCorrectedDeparture] = useState('');
  const [correctedStatus, setCorrectedStatus] = useState('CORRECTED');
  const [correctionReason, setCorrectionReason] = useState('');
  const [submittingCorrection, setSubmittingCorrection] = useState(false);
  const [correctionError, setCorrectionError] = useState('');

  const fetchDailyRecords = async () => {
    setLoading(true);
    try {
      const data = await api.getDailySummary(selectedDate, department, statusFilter);
      setRecords(data);
    } catch (err) {
      console.error('Failed to fetch daily summary:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDailyRecords();
  }, [selectedDate, department, statusFilter]);

  const handleOpenCorrection = (rec) => {
    setSelectedRecord(rec);
    setCorrectedArrival(rec.first_arrival ? rec.first_arrival.substring(0, 19) : `${selectedDate}T09:00:00`);
    setCorrectedDeparture(rec.final_departure ? rec.final_departure.substring(0, 19) : `${selectedDate}T18:00:00`);
    setCorrectedStatus('CORRECTED');
    setCorrectionReason('');
    setCorrectionError('');
    setCorrectionModalOpen(true);
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!correctionReason || correctionReason.trim().length < 5) {
      setCorrectionError('A detailed reason (at least 5 characters) is required for audit logging.');
      return;
    }

    setSubmittingCorrection(true);
    setCorrectionError('');

    try {
      await api.correctAttendance({
        employee_id: selectedRecord.employee_id,
        record_date: selectedDate,
        event_type: correctionType,
        first_arrival: correctedArrival ? new Date(correctedArrival).toISOString() : null,
        final_departure: correctedDeparture ? new Date(correctedDeparture).toISOString() : null,
        status: correctedStatus,
        reason: correctionReason,
      });

      setCorrectionModalOpen(false);
      await fetchDailyRecords();
    } catch (err) {
      setCorrectionError(err.message || 'Correction failed');
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const handleDownloadCsv = () => {
    window.open(api.getDailyExportUrl('csv', selectedDate), '_blank');
  };

  const handleDownloadExcel = () => {
    window.open(api.getDailyExportUrl('excel', selectedDate), '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Workday Daily Summary</h1>
          <p className="text-xs text-slate-400 mt-1">
            Calculated arrival, departure, gross time, net inside, and lateness metrics
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2.5">
          <button
            onClick={handleDownloadCsv}
            className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-600 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            <span>CSV Export</span>
          </button>
          <button
            onClick={handleDownloadExcel}
            className="px-3 py-1.5 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 text-xs font-semibold text-white flex items-center space-x-1.5 transition-colors shadow-md shadow-emerald-700/20"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-white" />
            <span>Excel (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-panel rounded-2xl p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Date Picker */}
          <div className="flex items-center space-x-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          {/* Department Filter */}
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-xs text-white px-3 py-2 rounded-xl focus:outline-none"
          >
            <option value="">All Departments</option>
            <option value="Engineering">Engineering</option>
            <option value="Product Design">Product Design</option>
            <option value="Operations">Operations</option>
            <option value="Human Resources">Human Resources</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-900 border border-slate-700 text-xs text-white px-3 py-2 rounded-xl focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PRESENT">Present</option>
            <option value="INCOMPLETE">Incomplete (Warning)</option>
            <option value="ABSENT">Absent</option>
            <option value="CORRECTED">Corrected</option>
          </select>
        </div>

        <div className="text-xs text-slate-400 font-mono">
          Showing <span className="font-bold text-white">{records.length}</span> employee records
        </div>
      </div>

      {/* Daily Records Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4">First Arrival</th>
                <th className="py-3 px-4">Final Exit</th>
                <th className="py-3 px-4">Gross Time</th>
                <th className="py-3 px-4">Net Inside</th>
                <th className="py-3 px-4">Outside</th>
                <th className="py-3 px-4">Passages</th>
                <th className="py-3 px-4">Status & Flags</th>
                <th className="py-3 px-4 text-right">Admin Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Calculating attendance metrics...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    No records found for {selectedDate}.
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-900/40 transition-colors">
                    {/* Employee */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-white text-sm">{r.employee_name}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {r.employee_code} &bull; {r.department}
                      </div>
                    </td>

                    {/* Schedule */}
                    <td className="py-3 px-4 text-slate-300">
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px]">
                        {r.shift_name || 'General Shift'}
                      </span>
                    </td>

                    {/* First Arrival */}
                    <td className="py-3 px-4">
                      {r.first_arrival ? (
                        <div>
                          <div className="font-mono text-cyan-300 font-semibold">
                            {new Date(r.first_arrival).toLocaleTimeString()}
                          </div>
                          {r.is_late && (
                            <span className="text-[10px] text-amber-400 font-semibold flex items-center space-x-0.5">
                              <span>Late +{r.late_minutes}m</span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Final Departure */}
                    <td className="py-3 px-4">
                      {r.final_departure ? (
                        <div>
                          <div className="font-mono text-purple-300 font-semibold">
                            {new Date(r.final_departure).toLocaleTimeString()}
                          </div>
                          {r.is_early_departure && (
                            <span className="text-[10px] text-amber-400 font-semibold">
                              Early -{r.early_departure_minutes}m
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* Gross Time */}
                    <td className="py-3 px-4 font-mono font-semibold text-slate-200">
                      {r.gross_elapsed_formatted}
                    </td>

                    {/* Net Time Inside */}
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                      {r.net_time_inside_formatted}
                    </td>

                    {/* Time Outside */}
                    <td className="py-3 px-4 font-mono text-amber-300/90">
                      {r.time_outside_formatted}
                    </td>

                    {/* Passages */}
                    <td className="py-3 px-4 text-[11px]">
                      <span className="text-emerald-400 font-bold">{r.total_entries} in</span> /{' '}
                      <span className="text-purple-400 font-bold">{r.total_exits} out</span>
                    </td>

                    {/* Status & Flags */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col space-y-1 items-start">
                        <Badge status={r.status}>{r.status}</Badge>
                        {r.is_manually_corrected && (
                          <span className="text-[10px] text-blue-400 font-mono italic">
                            [Manually Corrected]
                          </span>
                        )}
                        {r.status === 'INCOMPLETE' && (
                          <span className="text-[10px] text-amber-400 font-medium flex items-center space-x-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>Missing Exit</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenCorrection(r)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[11px] font-semibold flex items-center space-x-1 ml-auto transition-colors"
                        title="Correct Missed or Error Attendance Event"
                      >
                        <Edit3 className="w-3 h-3 text-indigo-400" />
                        <span>Correct</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Correction Modal */}
      <Modal
        isOpen={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title={`Manual Attendance Correction: ${selectedRecord?.employee_name} (${selectedRecord?.employee_code})`}
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <p className="font-semibold text-white mb-1">Audit Policy Requirement:</p>
            <p className="text-slate-400">
              Every manual change is permanently recorded in the immutable audit log with original values, new values,
              your administrator identity, and mandatory reason.
            </p>
          </div>

          {correctionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
              {correctionError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Correction Mode
            </label>
            <select
              value={correctionType}
              onChange={(e) => setCorrectionType(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="RECORD_OVERRIDE">Override Arrival / Departure Timestamps</option>
              <option value="ENTRY">Insert Missed Entry Event</option>
              <option value="EXIT">Insert Missed Exit Event</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                First Arrival Timestamp
              </label>
              <input
                type="datetime-local"
                value={correctedArrival}
                onChange={(e) => setCorrectedArrival(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Final Departure Timestamp
              </label>
              <input
                type="datetime-local"
                value={correctedDeparture}
                onChange={(e) => setCorrectedDeparture(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Adjusted Status
            </label>
            <select
              value={correctedStatus}
              onChange={(e) => setCorrectedStatus(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="CORRECTED">CORRECTED</option>
              <option value="PRESENT">PRESENT</option>
              <option value="ABSENT">ABSENT</option>
              <option value="ON_LEAVE">ON_LEAVE</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Mandatory Reason for Correction <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows="3"
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              required
              placeholder="e.g. Employee card was verified on manual gate register; CCTV was temporarily obscured during exit."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setCorrectionModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingCorrection}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {submittingCorrection ? 'Logging to Audit...' : 'Save & Log Correction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
