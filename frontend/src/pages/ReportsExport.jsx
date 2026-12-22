import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Download, Calendar, Filter, Sparkles } from 'lucide-react';
import { api } from '../api/client';

export const ReportsExport = () => {
  const [reportType, setReportType] = useState('daily'); // 'daily' or 'events'
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [department, setDepartment] = useState('');

  const handleDownload = (format) => {
    let url = '';
    if (reportType === 'daily') {
      url = api.getDailyExportUrl(format, targetDate);
    } else {
      url = api.getEventsExportUrl(format, {
        start_date: startDate,
        end_date: endDate,
      });
    }
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="pb-2 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-white tracking-tight">Reports & Compliance Export Hub</h1>
        <p className="text-xs text-slate-400 mt-1">
          Export standardized CSV and Excel workbooks for payroll processing, labor audits, and shift analytics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Daily Summary Card */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Daily Attendance Summary Report</h3>
                <p className="text-xs text-slate-400">First arrival, final exit, gross elapsed, net inside, and lateness</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Select Workday</label>
                <div className="flex items-center space-x-2 bg-slate-900 px-3 py-2 rounded-xl border border-slate-700 text-xs">
                  <Calendar className="w-4 h-4 text-indigo-400" />
                  <input
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="bg-transparent text-white focus:outline-none w-full"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-[11px] space-y-1">
                <p className="font-semibold text-slate-300">Included Fields:</p>
                <p>&bull; Employee ID, Full Name, Department</p>
                <p>&bull; First Arrival, Final Departure (ISO timestamp)</p>
                <p>&bull; Gross Time, Net Inside, Time Outside (Hours & Mins)</p>
                <p>&bull; Late Arrival / Early Departure status</p>
                <p>&bull; Incomplete warnings and Manual Correction audit notes</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center space-x-3">
            <button
              onClick={() => {
                setReportType('daily');
                handleDownload('csv');
              }}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center space-x-2 transition-colors"
            >
              <FileText className="w-4 h-4 text-blue-400" />
              <span>Download CSV</span>
            </button>
            <button
              onClick={() => {
                setReportType('daily');
                handleDownload('excel');
              }}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-emerald-600/20"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Download Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Detailed Events Log Card */}
        <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center space-x-3 pb-3 border-b border-slate-800">
              <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Raw Crossing Events Ledger</h3>
                <p className="text-xs text-slate-400">Audit-level event log for every camera passage</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl text-xs text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 px-3 py-2 rounded-xl text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-slate-400 text-[11px] space-y-1">
                <p className="font-semibold text-slate-300">Included Fields:</p>
                <p>&bull; Unique Event UUID</p>
                <p>&bull; Exact Crossing Timestamp</p>
                <p>&bull; Event Type (ENTRY vs EXIT)</p>
                <p>&bull; Camera Source ID & Multi-Person Track ID</p>
                <p>&bull; Facial Match Confidence %</p>
                <p>&bull; Processing Status (CONFIRMED / FLAGGED / CORRECTED)</p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center space-x-3">
            <button
              onClick={() => {
                setReportType('events');
                handleDownload('csv');
              }}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center justify-center space-x-2 transition-colors"
            >
              <FileText className="w-4 h-4 text-blue-400" />
              <span>Download CSV</span>
            </button>
            <button
              onClick={() => {
                setReportType('events');
                handleDownload('excel');
              }}
              className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-colors shadow-lg shadow-purple-600/20"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Download Excel (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
