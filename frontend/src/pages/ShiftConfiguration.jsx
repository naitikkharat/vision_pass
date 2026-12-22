import React, { useState, useEffect } from 'react';
import { CalendarDays, Plus, Edit2, Clock, Check, Moon, Sun } from 'lucide-react';
import { api } from '../api/client';
import { Modal } from '../components/Modal';

export const ShiftConfiguration = () => {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    start_time: '09:00:00',
    end_time: '18:00:00',
    grace_period_minutes: 15,
    early_exit_threshold_minutes: 15,
    working_days: 'MON,TUE,WED,THU,FRI',
    break_duration_minutes: 60,
    is_overnight: false,
    is_default: false,
  });

  const fetchShifts = async () => {
    setLoading(true);
    try {
      const data = await api.getShifts();
      setShifts(data);
    } catch (err) {
      console.error('Error fetching shifts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
  }, []);

  const handleOpenAdd = () => {
    setEditingShift(null);
    setForm({
      name: '',
      code: `SHIFT_${shifts.length + 1}`,
      start_time: '09:00:00',
      end_time: '18:00:00',
      grace_period_minutes: 15,
      early_exit_threshold_minutes: 15,
      working_days: 'MON,TUE,WED,THU,FRI',
      break_duration_minutes: 60,
      is_overnight: false,
      is_default: false,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (shift) => {
    setEditingShift(shift);
    setForm({
      name: shift.name,
      code: shift.code,
      start_time: shift.start_time,
      end_time: shift.end_time,
      grace_period_minutes: shift.grace_period_minutes,
      early_exit_threshold_minutes: shift.early_exit_threshold_minutes,
      working_days: shift.working_days,
      break_duration_minutes: shift.break_duration_minutes,
      is_overnight: shift.is_overnight,
      is_default: shift.is_default,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingShift) {
        await api.updateShift(editingShift.id, form);
      } else {
        await api.createShift(form);
      }
      setModalOpen(false);
      await fetchShifts();
    } catch (err) {
      alert(`Failed to save shift: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Work Shifts & Grace Periods</h1>
          <p className="text-xs text-slate-400 mt-1">
            Define working hours, late arrival tolerances, early departure limits, and overnight schedules
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Shift Schedule</span>
        </button>
      </div>

      {/* Shifts Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-500 text-xs">
            Loading schedules...
          </div>
        ) : (
          shifts.map((shift) => (
            <div
              key={shift.id}
              className="glass-panel glass-panel-hover rounded-2xl p-6 border border-slate-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {shift.is_overnight ? <Moon className="w-5 h-5 text-purple-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{shift.name}</h3>
                      <p className="text-[11px] font-mono text-slate-400">{shift.code}</p>
                    </div>
                  </div>

                  {shift.is_default && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      DEFAULT
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-400">Working Hours:</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {shift.start_time.substring(0, 5)} &rarr; {shift.end_time.substring(0, 5)}
                      {shift.is_overnight && ' (Overnight +1d)'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-400">Grace Period (Lateness):</span>
                    <span className="font-semibold text-emerald-400">+{shift.grace_period_minutes} minutes</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-400">Early Exit Threshold:</span>
                    <span className="font-semibold text-amber-400">-{shift.early_exit_threshold_minutes} minutes</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                    <span className="text-slate-400">Break Allocation:</span>
                    <span className="text-slate-300">{shift.break_duration_minutes} minutes</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-400">Working Days:</span>
                    <span className="font-mono text-[11px] text-slate-300">{shift.working_days}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-800 flex justify-end">
                <button
                  onClick={() => handleOpenEdit(shift)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white border border-slate-700 flex items-center space-x-1.5 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Schedule</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Shift Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingShift ? `Edit Shift: ${editingShift.name}` : 'Create Work Schedule'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Shift Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Standard General Shift"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Shift Code <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g. SHIFT_GEN"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Start Time (HH:MM:SS)</label>
              <input
                type="text"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">End Time (HH:MM:SS)</label>
              <input
                type="text"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Grace Period for Late Arrival (Minutes)
              </label>
              <input
                type="number"
                min="0"
                max="120"
                value={form.grace_period_minutes}
                onChange={(e) => setForm({ ...form, grace_period_minutes: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Early Departure Threshold (Minutes)
              </label>
              <input
                type="number"
                min="0"
                max="120"
                value={form.early_exit_threshold_minutes}
                onChange={(e) => setForm({ ...form, early_exit_threshold_minutes: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Break Allocation (Minutes)
              </label>
              <input
                type="number"
                min="0"
                value={form.break_duration_minutes}
                onChange={(e) => setForm({ ...form, break_duration_minutes: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Working Days</label>
              <input
                type="text"
                value={form.working_days}
                onChange={(e) => setForm({ ...form, working_days: e.target.value })}
                placeholder="MON,TUE,WED,THU,FRI"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="flex items-center space-x-6 pt-2">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_overnight}
                onChange={(e) => setForm({ ...form, is_overnight: e.target.checked })}
                className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
              />
              <span className="text-slate-300">Overnight Shift (Crosses Midnight)</span>
            </label>

            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
              />
              <span className="text-slate-300">Set as System Default Shift</span>
            </label>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
            >
              Save Shift
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
