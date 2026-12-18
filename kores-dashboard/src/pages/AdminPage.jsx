import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Shield,
  UserPlus,
  Users,
  Search,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Save,
  KeyRound,
  Lock,
  Globe,
} from 'lucide-react';
import { apiRequest } from '../utils/api.js';
import StatusBadge from '../components/StatusBadge.jsx';

const ROLE_BADGE = {
  ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
  EMPLOYEE: 'bg-blue-50 text-blue-700 border-blue-200',
  CLIENT: 'bg-amber-50 text-amber-800 border-amber-200',
};

function computeVisibleCount(shipments, user, vis) {
  if (!vis) return shipments.length;
  const hidden = new Set(vis.hiddenShipmentIds || []);
  const allowedShipments = new Set(vis.allowedShipmentIds || []);
  const allowedDatasets = new Set(vis.allowedDatasetIds || []);
  const allowedDests = new Set(vis.allowedDestinations || []);
  const allowedConsignees = new Set(vis.allowedConsignees || []);

  return shipments.filter((s) => {
    if (hidden.has(s.id)) return false;
    if (vis.mode === 'ALL') return true;

    const hasDs = allowedDatasets.size > 0;
    const hasDest = allowedDests.size > 0;
    const hasCon = allowedConsignees.size > 0;
    const hasShip = allowedShipments.size > 0;

    if (!hasDs && !hasDest && !hasCon && !hasShip) return false;
    if (hasDs && !allowedDatasets.has(s.datasetId)) return false;
    if (hasShip && allowedShipments.has(s.id)) return true;
    if (!hasDest && !hasCon) return hasDs && !hasShip;
    if (hasDest && !allowedDests.has((s.destination || '').trim())) return false;
    if (hasCon && !allowedConsignees.has((s.consignee || '').trim())) return false;
    return true;
  }).length;
}

export default function AdminPage({ currentUserId }) {
  const [users, setUsers] = useState([]);
  const [options, setOptions] = useState({ destinations: [], consignees: [], datasets: [], shipments: [] });
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Create account form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('EMPLOYEE');
  const [newVisMode, setNewVisMode] = useState('ALL');
  const [creating, setCreating] = useState(false);

  // Selected user's editable visibility state
  const [visDraft, setVisDraft] = useState(null);
  const [shipmentSearch, setShipmentSearch] = useState('');
  const [savingVis, setSavingVis] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [resetPassword, setResetPassword] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [uRes, optRes] = await Promise.all([
        apiRequest('/users'),
        apiRequest('/admin/visibility-options'),
      ]);
      const loadedUsers = uRes.users || [];
      setUsers(loadedUsers);
      setOptions(optRes);
      setSelectedUserId((prev) => {
        if (prev && loadedUsers.some((u) => u.id === prev)) return prev;
        return loadedUsers[0]?.id || null;
      });
    } catch (e) {
      setError(e.message || 'Failed to load administration data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  useEffect(() => {
    if (selectedUser) {
      setVisDraft({
        mode: selectedUser.visibility?.mode || (selectedUser.role === 'CLIENT' ? 'RESTRICTED' : 'ALL'),
        allowedDestinations: [...(selectedUser.visibility?.allowedDestinations || [])],
        allowedConsignees: [...(selectedUser.visibility?.allowedConsignees || [])],
        allowedDatasetIds: [...(selectedUser.visibility?.allowedDatasetIds || [])],
        allowedShipmentIds: [...(selectedUser.visibility?.allowedShipmentIds || [])],
        hiddenShipmentIds: [...(selectedUser.visibility?.hiddenShipmentIds || [])],
      });
      setResetPassword('');
    } else {
      setVisDraft(null);
    }
  }, [selectedUser]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, userSearch, roleFilter]);

  const filteredShipments = useMemo(() => {
    const q = shipmentSearch.trim().toLowerCase();
    const list = options.shipments || [];
    if (!q) return list;
    return list.filter((s) =>
      [s.containerNumber, s.billOfLading, s.invoiceNumber, s.destination, s.consignee, s.carrier]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [options.shipments, shipmentSearch]);

  const visibleCount = useMemo(
    () => (selectedUser && visDraft ? computeVisibleCount(options.shipments || [], selectedUser, visDraft) : 0),
    [options.shipments, selectedUser, visDraft]
  );

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    setBanner('');
    try {
      const res = await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: newRole,
          visibility: { mode: newVisMode },
        }),
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('EMPLOYEE');
      setNewVisMode('ALL');
      setShowCreateForm(false);
      setBanner(`Created ${res.user.role} account for ${res.user.email}.`);
      await loadAll();
      setSelectedUserId(res.user.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateUser = async (patch, successMsg) => {
    if (!selectedUser) return;
    setSavingUser(true);
    setError('');
    setBanner('');
    try {
      const res = await apiRequest(`/users/${selectedUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? res.user : u)));
      setBanner(successMsg || 'Account updated.');
      if (patch.password) setResetPassword('');
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingUser(false);
    }
  };

  const toggleArrayItem = (field, value) => {
    setVisDraft((prev) => {
      if (!prev) return prev;
      const current = new Set(prev[field] || []);
      if (current.has(value)) current.delete(value);
      else current.add(value);
      return { ...prev, [field]: Array.from(current) };
    });
  };

  const toggleShipmentAllow = (shipmentId) => {
    setVisDraft((prev) => {
      if (!prev) return prev;
      const allowed = new Set(prev.allowedShipmentIds || []);
      const hidden = new Set(prev.hiddenShipmentIds || []);
      if (allowed.has(shipmentId)) {
        allowed.delete(shipmentId);
      } else {
        allowed.add(shipmentId);
        hidden.delete(shipmentId);
      }
      return { ...prev, allowedShipmentIds: Array.from(allowed), hiddenShipmentIds: Array.from(hidden) };
    });
  };

  const toggleShipmentHide = (shipmentId) => {
    setVisDraft((prev) => {
      if (!prev) return prev;
      const allowed = new Set(prev.allowedShipmentIds || []);
      const hidden = new Set(prev.hiddenShipmentIds || []);
      if (hidden.has(shipmentId)) {
        hidden.delete(shipmentId);
      } else {
        hidden.add(shipmentId);
        allowed.delete(shipmentId);
      }
      return { ...prev, allowedShipmentIds: Array.from(allowed), hiddenShipmentIds: Array.from(hidden) };
    });
  };

  const handleSaveVisibility = async () => {
    if (!selectedUser || !visDraft) return;
    setSavingVis(true);
    setError('');
    setBanner('');
    try {
      const res = await apiRequest(`/users/${selectedUser.id}/visibility`, {
        method: 'PUT',
        body: JSON.stringify(visDraft),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === selectedUser.id ? { ...u, visibility: res.visibility } : u))
      );
      setBanner(`Saved shipment visibility for ${selectedUser.name}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingVis(false);
    }
  };

  if (loading) {
    return (
      <div className="card p-10 text-center text-sm text-text-secondary">
        Loading administration console…
      </div>
    );
  }

  const isSelf = selectedUser?.id === currentUserId;

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navy-primary text-white flex items-center justify-center flex-shrink-0">
            <Shield size={20} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-text-primary">Administration & Access Control</h2>
            <p className="text-xs text-text-secondary">
              Manage employee & client accounts, assign roles, and control per-user shipment visibility.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="btn-primary text-xs py-2 px-3 self-start sm:self-auto"
        >
          <UserPlus size={15} />
          {showCreateForm ? 'Close New Account' : 'Create Account'}
        </button>
      </div>

      {banner && (
        <div className="card p-3.5 border-green-200 bg-green-50 text-green-800 text-sm flex items-center gap-2">
          <CheckCircle2 size={16} className="text-success flex-shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="card p-3.5 border-red-200 bg-red-50 text-danger text-sm flex items-center gap-2">
          <AlertTriangle size={16} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Create User Collapsible Panel */}
      {showCreateForm && (
        <form onSubmit={handleCreateUser} className="card p-5 space-y-4 border-accent/30">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <h3 className="text-sm font-semibold text-text-primary">Create Employee or Client Account</h3>
            <span className="text-[11px] text-text-secondary">
              Clients default to Restricted visibility (read-only)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Full Name</label>
              <input
                className="input"
                required
                minLength={2}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Jane Doe"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Email</label>
              <input
                className="input"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@company.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Password (12+ chars)</label>
              <input
                className="input"
                type="password"
                required
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 12 characters"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Role</label>
              <select
                className="select"
                value={newRole}
                onChange={(e) => {
                  const r = e.target.value;
                  setNewRole(r);
                  setNewVisMode(r === 'CLIENT' ? 'RESTRICTED' : 'ALL');
                }}
              >
                <option value="EMPLOYEE">Employee (Full Ops)</option>
                <option value="CLIENT">Client (Read-Only)</option>
                <option value="ADMIN">Admin (Full Access)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Initial Visibility</label>
              <select
                className="select"
                value={newVisMode}
                onChange={(e) => setNewVisMode(e.target.value)}
              >
                <option value="ALL">All Shipments</option>
                <option value="RESTRICTED">Restricted Scope</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreateForm(false)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="btn-primary text-xs">
              <UserPlus size={14} />
              {creating ? 'Creating…' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Main Split View: Users List (left) + Selected User Role & Visibility Controls (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Accounts List */}
        <div className="lg:col-span-4 card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">Accounts ({filteredUsers.length})</h3>
            </div>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="input pl-8 h-8 text-xs"
                placeholder="Search name or email…"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-1 flex-wrap">
              {['ALL', 'ADMIN', 'EMPLOYEE', 'CLIENT'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    roleFilter === r
                      ? 'bg-navy-primary text-white'
                      : 'bg-gray-100 text-text-secondary hover:bg-gray-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 max-h-[34rem] overflow-y-auto pr-1">
            {filteredUsers.map((u) => {
              const selected = u.id === selectedUserId;
              const isRestricted = u.visibility?.mode === 'RESTRICTED';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedUserId(u.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    selected
                      ? 'border-accent bg-blue-50/60 shadow-xs'
                      : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-text-primary truncate">{u.name}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${ROLE_BADGE[u.role] || ''}`}>
                      {u.role}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary truncate mt-0.5">{u.email}</p>
                  <div className="flex items-center gap-2 mt-2 text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded ${
                        u.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="text-text-secondary flex items-center gap-1">
                      {isRestricted ? <Lock size={10} /> : <Globe size={10} />}
                      {isRestricted ? 'Restricted' : 'All Shipments'}
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredUsers.length === 0 && (
              <p className="text-xs text-text-secondary text-center py-6">No matching accounts.</p>
            )}
          </div>
        </div>

        {/* Selected User Controls */}
        <div className="lg:col-span-8 space-y-5">
          {selectedUser && visDraft ? (
            <>
              {/* Role & Account Status Card */}
              <div className="card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-text-primary">{selectedUser.name}</h3>
                      {isSelf && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-text-secondary font-medium">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary">{selectedUser.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-bg border border-gray-200 font-medium text-text-primary">
                      Visible: <strong>{visibleCount}</strong> / {options.shipments?.length || 0} shipments
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">Role Assignment</label>
                    <select
                      className="select"
                      disabled={savingUser || isSelf}
                      title={isSelf ? 'You cannot change your own role' : 'Assign user role'}
                      value={selectedUser.role}
                      onChange={(e) =>
                        handleUpdateUser({ role: e.target.value }, `Updated ${selectedUser.name} role to ${e.target.value}.`)
                      }
                    >
                      <option value="ADMIN">ADMIN (Full Access)</option>
                      <option value="EMPLOYEE">EMPLOYEE (Ops & Entry)</option>
                      <option value="CLIENT">CLIENT (Read-Only Dashboard)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">Account Status</label>
                    <button
                      type="button"
                      disabled={savingUser || isSelf}
                      title={isSelf ? 'You cannot deactivate your own account' : 'Toggle active status'}
                      onClick={() =>
                        handleUpdateUser(
                          { isActive: !selectedUser.isActive },
                          `${selectedUser.name} is now ${!selectedUser.isActive ? 'active' : 'inactive'}.`
                        )
                      }
                      className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                        selectedUser.isActive
                          ? 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                          : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                      } ${isSelf ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      {selectedUser.isActive ? 'Active (Click to Deactivate)' : 'Inactive (Click to Activate)'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-text-secondary mb-1">Reset Password</label>
                    <div className="flex gap-1.5">
                      <input
                        type="password"
                        className="input text-xs"
                        placeholder="New 12+ char password"
                        value={resetPassword}
                        onChange={(e) => setResetPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        disabled={savingUser || resetPassword.length < 12}
                        onClick={() =>
                          handleUpdateUser({ password: resetPassword }, `Password updated for ${selectedUser.name}.`)
                        }
                        className="btn-secondary text-xs px-2.5 disabled:opacity-50"
                        title="Set new password (min 12 characters)"
                      >
                        <KeyRound size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Shipment Visibility Controls */}
              <div className="card p-5 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                  <div>
                    <h4 className="text-sm font-semibold text-text-primary">Shipment Visibility Controls</h4>
                    <p className="text-xs text-text-secondary">
                      Control which destinations, consignees, workbooks, or specific shipments this user can see.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingVis}
                    onClick={handleSaveVisibility}
                    className="btn-primary text-xs py-2 px-3 self-start sm:self-auto"
                  >
                    <Save size={14} />
                    {savingVis ? 'Saving…' : 'Save Visibility'}
                  </button>
                </div>

                {/* Mode Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setVisDraft((p) => ({ ...p, mode: 'ALL' }))}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      visDraft.mode === 'ALL'
                        ? 'border-accent bg-blue-50/60'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-text-primary">
                      <Globe size={15} className="text-accent" /> All Shipments
                    </div>
                    <p className="text-xs text-text-secondary mt-1">
                      User sees all non-excluded shipments (minus any explicitly hidden records below).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVisDraft((p) => ({ ...p, mode: 'RESTRICTED' }))}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      visDraft.mode === 'RESTRICTED'
                        ? 'border-accent bg-blue-50/60'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-text-primary">
                      <Lock size={15} className="text-warning" /> Restricted Scope
                    </div>
                    <p className="text-xs text-text-secondary mt-1">
                      User sees only selected destinations, consignees, workbooks, or explicitly allowed shipments.
                    </p>
                  </button>
                </div>

                {/* Scope Checkboxes when RESTRICTED */}
                {visDraft.mode === 'RESTRICTED' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    {/* Destinations */}
                    <div className="border border-gray-100 rounded-xl p-3 bg-bg/60">
                      <p className="text-xs font-semibold text-text-primary mb-2">
                        Allowed Destinations ({visDraft.allowedDestinations.length})
                      </p>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {(options.destinations || []).map((dest) => (
                          <label key={dest} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={visDraft.allowedDestinations.includes(dest)}
                              onChange={() => toggleArrayItem('allowedDestinations', dest)}
                              className="rounded border-gray-300 text-accent focus:ring-accent"
                            />
                            <span className="truncate">{dest}</span>
                          </label>
                        ))}
                        {(options.destinations || []).length === 0 && (
                          <p className="text-[11px] text-text-secondary">No destinations yet.</p>
                        )}
                      </div>
                    </div>

                    {/* Consignees */}
                    <div className="border border-gray-100 rounded-xl p-3 bg-bg/60">
                      <p className="text-xs font-semibold text-text-primary mb-2">
                        Allowed Consignees ({visDraft.allowedConsignees.length})
                      </p>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {(options.consignees || []).map((con) => (
                          <label key={con} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={visDraft.allowedConsignees.includes(con)}
                              onChange={() => toggleArrayItem('allowedConsignees', con)}
                              className="rounded border-gray-300 text-accent focus:ring-accent"
                            />
                            <span className="truncate">{con}</span>
                          </label>
                        ))}
                        {(options.consignees || []).length === 0 && (
                          <p className="text-[11px] text-text-secondary">No consignees yet.</p>
                        )}
                      </div>
                    </div>

                    {/* Datasets */}
                    <div className="border border-gray-100 rounded-xl p-3 bg-bg/60">
                      <p className="text-xs font-semibold text-text-primary mb-2">
                        Allowed Workbooks ({visDraft.allowedDatasetIds.length})
                      </p>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {(options.datasets || []).map((ds) => (
                          <label key={ds.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={visDraft.allowedDatasetIds.includes(ds.id)}
                              onChange={() => toggleArrayItem('allowedDatasetIds', ds.id)}
                              className="rounded border-gray-300 text-accent focus:ring-accent"
                            />
                            <span className="truncate">{ds.fileName}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Per-Shipment Overrides */}
                <div className="space-y-3 pt-2 border-t border-gray-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-semibold text-text-primary uppercase tracking-wider">
                        Per-Shipment Visibility Overrides
                      </h5>
                      <p className="text-[11px] text-text-secondary">
                        Allowed: {visDraft.allowedShipmentIds.length} · Hidden: {visDraft.hiddenShipmentIds.length}
                      </p>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        className="input pl-8 h-8 text-xs"
                        placeholder="Filter container, BL, consignee…"
                        value={shipmentSearch}
                        onChange={(e) => setShipmentSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="border border-gray-100 rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-bg sticky top-0 border-b border-gray-100 text-text-secondary">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Container / BL</th>
                          <th className="text-left px-3 py-2 font-semibold">Destination</th>
                          <th className="text-left px-3 py-2 font-semibold">Consignee</th>
                          <th className="text-left px-3 py-2 font-semibold">Status</th>
                          <th className="text-right px-3 py-2 font-semibold">Override</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredShipments.slice(0, 100).map((s) => {
                          const isAllowed = visDraft.allowedShipmentIds.includes(s.id);
                          const isHidden = visDraft.hiddenShipmentIds.includes(s.id);
                          return (
                            <tr key={s.id} className={isHidden ? 'bg-red-50/40' : isAllowed ? 'bg-green-50/40' : ''}>
                              <td className="px-3 py-2">
                                <div className="font-mono font-medium text-text-primary">
                                  {s.containerNumber || '—'}
                                </div>
                                <div className="text-[10px] text-text-secondary">
                                  {s.billOfLading || s.invoiceNumber || '—'}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-text-primary">{s.destination || '—'}</td>
                              <td className="px-3 py-2 text-text-secondary truncate max-w-32">
                                {s.consignee || '—'}
                              </td>
                              <td className="px-3 py-2">
                                <StatusBadge status={s.status} />
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {visDraft.mode === 'RESTRICTED' && (
                                    <button
                                      type="button"
                                      onClick={() => toggleShipmentAllow(s.id)}
                                      className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${
                                        isAllowed
                                          ? 'bg-success text-white'
                                          : 'bg-gray-100 text-text-secondary hover:bg-gray-200'
                                      }`}
                                      title="Explicitly allow this shipment"
                                    >
                                      <Eye size={11} /> Allow
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => toggleShipmentHide(s.id)}
                                    className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${
                                      isHidden
                                        ? 'bg-danger text-white'
                                        : 'bg-gray-100 text-text-secondary hover:bg-gray-200'
                                    }`}
                                    title="Explicitly hide this shipment"
                                  >
                                    <EyeOff size={11} /> Hide
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredShipments.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-3 py-6 text-center text-text-secondary">
                              No shipments match your filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="card p-10 text-center text-sm text-text-secondary">
              Select a user account on the left to manage roles and shipment visibility.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
