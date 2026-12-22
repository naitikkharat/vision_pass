import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Camera,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Shield,
  Upload,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';

export const EmployeeManagement = () => {
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add / Edit Modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empForm, setEmpForm] = useState({
    employee_code: '',
    full_name: '',
    department: 'Engineering',
    email: '',
    phone: '',
    shift_schedule_id: '',
    notes: '',
  });

  // Face Enrollment Modal
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [targetEmp, setTargetEmp] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollResult, setEnrollResult] = useState(null);
  const [enrollError, setEnrollError] = useState('');

  // Delete Biometrics Modal
  const [deleteBioModalOpen, setDeleteBioModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('Biometric data retention policy deletion');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [empList, shiftList] = await Promise.all([api.getEmployees(), api.getShifts()]);
      setEmployees(empList);
      setShifts(shiftList);
      if (shiftList.length > 0 && !empForm.shift_schedule_id) {
        setEmpForm((prev) => ({ ...prev, shift_schedule_id: shiftList[0].id }));
      }
    } catch (err) {
      console.error('Error fetching employees:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenAdd = () => {
    setEditingEmp(null);
    setEmpForm({
      employee_code: `EMP${String(employees.length + 1).padStart(3, '0')}`,
      full_name: '',
      department: 'Engineering',
      email: '',
      phone: '',
      shift_schedule_id: shifts[0]?.id || '',
      notes: '',
    });
    setEmpModalOpen(true);
  };

  const handleOpenEdit = (emp) => {
    setEditingEmp(emp);
    setEmpForm({
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      department: emp.department,
      email: emp.email || '',
      phone: emp.phone || '',
      shift_schedule_id: emp.shift_schedule_id || (shifts[0]?.id || ''),
      notes: emp.notes || '',
    });
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    try {
      if (editingEmp) {
        await api.updateEmployee(editingEmp.id, empForm);
      } else {
        await api.createEmployee(empForm);
      }
      setEmpModalOpen(false);
      await fetchData();
    } catch (err) {
      alert(`Error saving employee: ${err.message}`);
    }
  };

  // Open Face Enrollment Modal
  const handleOpenEnroll = (emp) => {
    setTargetEmp(emp);
    setSelectedFile(null);
    setPreviewUrl(null);
    setEnrollResult(null);
    setEnrollError('');
    setEnrollModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setEnrollResult(null);
      setEnrollError('');
    }
  };

  const handleUploadFace = async (e) => {
    e.preventDefault();
    if (!selectedFile || !targetEmp) return;

    setEnrolling(true);
    setEnrollError('');
    setEnrollResult(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await api.enrollFace(targetEmp.id, formData);
      setEnrollResult(res);
      await fetchData();
    } catch (err) {
      setEnrollError(err.message || 'Face enrollment failed quality checks');
    } finally {
      setEnrolling(false);
    }
  };

  // Delete Biometrics
  const handleOpenDeleteBio = (emp) => {
    setTargetEmp(emp);
    setDeleteBioModalOpen(true);
  };

  const handleConfirmDeleteBio = async () => {
    if (!targetEmp) return;
    try {
      await api.deleteBiometrics(targetEmp.id, deleteReason);
      setDeleteBioModalOpen(false);
      await fetchData();
    } catch (err) {
      alert(`Error deleting biometrics: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Employee Directory & Biometrics</h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage staff profiles, shifts, and high-security 128D facial embeddings
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition-all ml-auto sm:ml-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {/* Employee List Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-900/90 border-b border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Photo / Biometric</th>
                <th className="py-3 px-4">Employee ID</th>
                <th className="py-3 px-4">Full Name</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Assigned Shift</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Biometrics Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-medium">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading employees...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500">
                    No employees enrolled yet.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => {
                  const hasBiometrics = emp.face_enrollments && emp.face_enrollments.length > 0;
                  const latestEnrollment = hasBiometrics ? emp.face_enrollments[0] : null;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-900/40 transition-colors">
                      {/* Photo Thumbnail */}
                      <td className="py-3 px-4">
                        {latestEnrollment?.photo_path ? (
                          <img
                            src={`/storage/${latestEnrollment.photo_path}`}
                            alt={emp.full_name}
                            className="w-10 h-10 rounded-xl object-cover border border-slate-700 shadow-sm"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500">
                            <Users className="w-5 h-5" />
                          </div>
                        )}
                      </td>

                      {/* Code */}
                      <td className="py-3 px-4 font-mono font-bold text-cyan-300">
                        {emp.employee_code}
                      </td>

                      {/* Name */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-white text-sm">{emp.full_name}</div>
                        <div className="text-[10px] text-slate-400">
                          {emp.is_active ? (
                            <span className="text-emerald-400">Active</span>
                          ) : (
                            <span className="text-slate-500">Inactive</span>
                          )}
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-3 px-4 text-slate-300">{emp.department}</td>

                      {/* Shift */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
                          {emp.shift_schedule?.name || 'General Shift'}
                        </span>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4 text-slate-400">
                        <div>{emp.email || '-'}</div>
                        <div className="text-[11px] font-mono">{emp.phone || ''}</div>
                      </td>

                      {/* Biometric Status */}
                      <td className="py-3 px-4">
                        {hasBiometrics ? (
                          <div className="flex flex-col space-y-0.5">
                            <span className="inline-flex items-center text-emerald-400 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Enrolled (128-D)
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              Quality Score: {latestEnrollment.quality_score}
                            </span>
                          </div>
                        ) : (
                          <span className="text-amber-400 text-xs font-semibold flex items-center">
                            <AlertCircle className="w-3.5 h-3.5 mr-1" />
                            No Face Enrolled
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleOpenEnroll(emp)}
                            className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 transition-colors"
                            title="Enroll or Re-enroll Face Photo"
                          >
                            <Camera className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(emp)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                            title="Edit Details"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {hasBiometrics && (
                            <button
                              onClick={() => handleOpenDeleteBio(emp)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors"
                              title="Delete Biometric Embeddings (Retention / GDPR)"
                            >
                              <Shield className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Employee Modal */}
      <Modal
        isOpen={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title={editingEmp ? `Edit Employee: ${editingEmp.full_name}` : 'Register New Employee'}
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Employee Code / ID <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={empForm.employee_code}
                onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
                disabled={!!editingEmp}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={empForm.full_name}
                onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Department</label>
              <select
                value={empForm.department}
                onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="Engineering">Engineering</option>
                <option value="Product Design">Product Design</option>
                <option value="Operations">Operations</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Finance">Finance</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Work Schedule / Shift
              </label>
              <select
                value={empForm.shift_schedule_id}
                onChange={(e) => setEmpForm({ ...empForm, shift_schedule_id: Number(e.target.value) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              >
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
              <input
                type="text"
                value={empForm.phone}
                onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setEmpModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              {editingEmp ? 'Save Changes' : 'Register Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Face Enrollment Modal */}
      <Modal
        isOpen={enrollModalOpen}
        onClose={() => setEnrollModalOpen(false)}
        title={`Enroll Face Biometrics: ${targetEmp?.full_name} (${targetEmp?.employee_code})`}
      >
        <form onSubmit={handleUploadFace} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <p className="font-semibold text-white mb-1">Face Quality Requirements:</p>
            <ul className="list-disc list-inside text-slate-400 space-y-0.5">
              <li>Clear, well-lit frontal portrait photo</li>
              <li>Only one person in the photograph</li>
              <li>Avoid motion blur, heavy shadows, or sunglasses</li>
              <li>Generates a 128-dimensional numerical vector embedding</li>
            </ul>
          </div>

          {enrollError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{enrollError}</span>
            </div>
          )}

          {enrollResult && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center justify-between">
              <span className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Face enrolled successfully! (Quality score: {enrollResult.quality_score})</span>
              </span>
            </div>
          )}

          <div className="border-2 border-dashed border-slate-700 rounded-2xl p-6 text-center hover:border-indigo-500 transition-colors">
            {previewUrl ? (
              <div className="flex flex-col items-center">
                <img
                  src={previewUrl}
                  alt="Selected Preview"
                  className="w-36 h-36 object-cover rounded-2xl border-2 border-indigo-500 shadow-lg mb-3"
                />
                <label className="cursor-pointer text-xs text-indigo-400 hover:text-indigo-300 font-medium">
                  <span>Change Photo</span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            ) : (
              <label className="cursor-pointer flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-sm font-semibold text-slate-200">Upload Employee Portrait</span>
                <span className="text-xs text-slate-500 mt-1">PNG, JPG, or WEBP up to 5MB</span>
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setEnrollModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors"
            >
              Done
            </button>
            <button
              type="submit"
              disabled={!selectedFile || enrolling}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {enrolling ? 'Validating Face Quality...' : 'Validate & Enroll Face'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Biometrics Confirmation Modal */}
      <Modal
        isOpen={deleteBioModalOpen}
        onClose={() => setDeleteBioModalOpen(false)}
        title={`Delete Biometric Data: ${targetEmp?.full_name}`}
      >
        <div className="space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300">
            <p className="font-semibold text-rose-200 mb-1">Permanent Biometric Deletion:</p>
            <p>
              This action will permanently delete all stored face embeddings and reference biometric photos for{' '}
              <strong className="text-white">{targetEmp?.full_name}</strong>. Attendance events previously recorded will
              remain in history.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Deletion Reason (for Audit Log) <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-800">
            <button
              onClick={() => setDeleteBioModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmDeleteBio}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
            >
              Confirm Deletion
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
