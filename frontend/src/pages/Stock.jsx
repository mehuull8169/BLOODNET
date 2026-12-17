import React, { useState, useEffect } from 'react';
import api from '../api';

const ALL_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function Stock() {
  const [stockList, setStockList] = useState([]);
  const [editableUnits, setEditableUnits] = useState({});
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Hospital Emergency Resources State (persisted to backend BloodBank table)
  const [bankInfo, setBankInfo] = useState(null);
  const [resources, setResources] = useState({
    icu_beds_available: 5,
    oxygen_cylinders: 15,
    ventilators_available: 4,
    ambulances_available: 2,
  });
  const [savingResource, setSavingResource] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passResult, setPassResult] = useState(null);
  const [passError, setPassError] = useState('');
  const [verifyingPass, setVerifyingPass] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const playEmergencyAudioChime = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch {}
  };

  useEffect(() => {
    fetchStock();
    fetchResources();
    fetchIncomingRequests();
    const timer = setInterval(() => {
      api.get('/sos/bank').then(setIncomingRequests).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  const handleVerifyPass = async (e, explicitToken = null) => {
    if (e) e.preventDefault();
    const code = (explicitToken ?? passInput).trim();
    if (!code) return;
    setVerifyingPass(true);
    setPassError('');
    setPassResult(null);
    try {
      const data = await api.get(`/sos/verify-pass/${encodeURIComponent(code)}`);
      setPassResult(data);
    } catch (err) {
      setPassError(err.message || 'Pass verification failed');
    } finally {
      setVerifyingPass(false);
    }
  };

  const fetchResources = async () => {
    try {
      const bank = await api.get('/inventory/resources');
      setBankInfo(bank);
      setResources({
        icu_beds_available: bank.icu_beds_available ?? 5,
        oxygen_cylinders: bank.oxygen_cylinders ?? 15,
        ventilators_available: bank.ventilators_available ?? 4,
        ambulances_available: bank.ambulances_available ?? 2,
      });
    } catch {}
  };

  const handleResourceDelta = async (field, delta) => {
    const nextVal = Math.max(0, (resources[field] ?? 0) + delta);
    const updated = { ...resources, [field]: nextVal };
    setResources(updated);
    setSavingResource(true);
    setError('');
    try {
      const saved = await api.put('/inventory/resources', { [field]: nextVal });
      setBankInfo(saved);
      setMessage(`Saved ${field.replace(/_/g, ' ')} = ${nextVal} to database.`);
    } catch (err) {
      setError(err.message || 'Failed to save emergency resource count');
      fetchResources();
    } finally {
      setSavingResource(false);
    }
  };

  const fetchStock = async () => {
    setLoading(true); setError('');
    try {
      const data = await api.get('/inventory');
      setStockList(data);
      const unitMap = {};
      data.forEach((item) => { unitMap[item.id] = item.units; });
      setEditableUnits(unitMap);
    } catch (err) { setError(err.message || 'Failed to load stock'); }
    finally { setLoading(false); }
  };

  const fetchIncomingRequests = async () => {
    try { setIncomingRequests(await api.get('/sos/bank')); } catch {}
  };

  const handleUnitChange = (id, val) => {
    setEditableUnits((prev) => ({ ...prev, [id]: Math.max(0, parseInt(val, 10) || 0) }));
  };

  const handleSaveItem = async (item) => {
    setSavingId(item.id); setMessage(''); setError('');
    try {
      const newUnits = editableUnits[item.id] ?? item.units;
      await api.put(`/inventory/${item.id}`, { units: newUnits });
      setMessage(`Updated stock for ${item.blood_group} to ${newUnits} units.`);
      fetchStock();
    } catch (err) { setError(err.message || 'Failed to update stock'); }
    finally { setSavingId(null); }
  };

  const handleFulfillRequest = async (sosId) => {
    try {
      await api.patch(`/sos/${sosId}/status`, { status: 'fulfilled' });
      setMessage(`SOS Request #${sosId} has been marked as FULFILLED! Blood & allocated critical-care resources deducted.`);
      fetchIncomingRequests(); fetchStock(); fetchResources();
    } catch (err) { setError(err.message || 'Failed to update SOS status'); }
  };

  if (user.role !== 'blood_bank' && user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="page-card p-6">
          <h2 className="text-xl font-bold mb-2 text-red-600">Access Restricted</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">Only registered Blood Bank Officers have access to this portal.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="section-title flex items-center flex-wrap gap-2">
            <span>Facility & Blood Bank Inventory</span>
            {user.role === 'admin' && (
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300">
                Admin Superuser Mode
              </span>
            )}
          </h1>
          <p className="section-subtitle mt-1">
            {bankInfo ? `${bankInfo.name} (${bankInfo.city}) • ` : ''}
            {user.role === 'admin'
              ? 'Overseeing municipal blood bank facility inventory and emergency stock dispatch.'
              : 'Keep stock and emergency resources updated for algorithmic allocation.'}
          </p>
        </div>
        <button onClick={() => { fetchStock(); fetchResources(); fetchIncomingRequests(); }} className="btn-secondary text-xs self-start sm:self-auto flex items-center space-x-1">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {/* Active Emergency Distress Radar for Blood Bank Officer */}
      {incomingRequests.some((r) => r.status === 'matched') && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-800 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center space-x-3">
            <span className="text-2xl">🚨</span>
            <div>
              <div className="font-black text-sm uppercase tracking-wider">CRITICAL HOSPITAL DISPATCH ALERT</div>
              <div className="text-xs text-red-100">You have incoming emergency SOS blood requests awaiting dispatch!</div>
            </div>
          </div>
          <button
            onClick={playEmergencyAudioChime}
            className="px-4 py-2 bg-white text-red-600 rounded-xl text-xs font-bold shadow hover:bg-red-50 transition flex items-center space-x-1.5 self-start sm:self-auto"
          >
            <span>🔔</span>
            <span>Sound Emergency Alert</span>
          </button>
        </div>
      )}

      {/* Emergency Medical Resources Overview Card */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="page-card p-4 text-center space-y-1">
          <div className="text-2xl mb-1">🛏️</div>
          <div className="text-xl font-extrabold text-blue-600 dark:text-blue-400">{resources.icu_beds_available}</div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">ICU Beds Free</div>
          <div className="flex justify-center space-x-1 pt-1">
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('icu_beds_available', -1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >-</button>
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('icu_beds_available', 1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >+</button>
          </div>
        </div>
        <div className="page-card p-4 text-center space-y-1">
          <div className="text-2xl mb-1">💨</div>
          <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">{resources.oxygen_cylinders}</div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">O₂ Cylinders</div>
          <div className="flex justify-center space-x-1 pt-1">
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('oxygen_cylinders', -1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >-</button>
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('oxygen_cylinders', 1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >+</button>
          </div>
        </div>
        <div className="page-card p-4 text-center space-y-1">
          <div className="text-2xl mb-1">🫁</div>
          <div className="text-xl font-extrabold text-purple-600 dark:text-purple-400">{resources.ventilators_available}</div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Ventilators</div>
          <div className="flex justify-center space-x-1 pt-1">
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('ventilators_available', -1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >-</button>
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('ventilators_available', 1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >+</button>
          </div>
        </div>
        <div className="page-card p-4 text-center space-y-1">
          <div className="text-2xl mb-1">🚑</div>
          <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400">{resources.ambulances_available}</div>
          <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Ambulances</div>
          <div className="flex justify-center space-x-1 pt-1">
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('ambulances_available', -1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >-</button>
            <button
              disabled={savingResource}
              onClick={() => handleResourceDelta('ambulances_available', 1)}
              className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-xs font-bold hover:bg-gray-200 dark:hover:bg-white/20"
            >+</button>
          </div>
        </div>
      </div>

      {/* Messages */}
      {message && <div className="notice-success">{message}</div>}
      {error && <div className="notice-error">{error}</div>}

      {/* Stock Table */}
      <div className="page-card overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-white/[0.08] bg-gray-50 dark:bg-white/[0.02] flex justify-between items-center">
          <span className="font-semibold text-gray-800 dark:text-gray-200 text-sm">All 8 Blood Group Reservoirs</span>
          <span className="text-xs text-gray-500 dark:text-gray-500">Live Inventory Count</span>
        </div>

        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="inline-block w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
            <div className="text-sm font-medium text-gray-500 dark:text-gray-400">Loading inventory records...</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-header">
                <tr>
                  <th className="px-6 py-3.5">Blood Group</th>
                  <th className="px-6 py-3.5">Available Units</th>
                  <th className="px-6 py-3.5">Quick Adjust</th>
                  <th className="px-6 py-3.5 text-center">Last Updated</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                {stockList.map((item) => {
                  const currentVal = editableUnits[item.id] ?? item.units;
                  const isModified = currentVal !== item.units;
                  return (
                    <tr key={item.id} className="table-row">
                      <td className="table-cell">
                        <span className="inline-block px-3 py-1 rounded-lg text-sm font-bold bg-red-100 text-red-700 border border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30">
                          {item.blood_group}
                        </span>
                      </td>
                      <td className="table-cell">
                        <input type="number" min="0" value={currentVal}
                          onChange={(e) => handleUnitChange(item.id, e.target.value)}
                          className={`w-28 px-3 py-1.5 border rounded-xl text-sm font-semibold text-center focus:ring-2 focus:ring-red-500 focus:outline-none transition-all
                            ${isModified
                              ? 'border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-300 dark:bg-amber-500/10 dark:border-amber-500/40 dark:text-amber-300'
                              : 'border-gray-300 bg-white dark:bg-white/5 dark:border-white/10 dark:text-white'
                            }`}
                        />
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-1.5">
                          {[{ label: '+1', delta: 1 }, { label: '+5', delta: 5 }, { label: '-1', delta: -1 }].map((btn) => (
                            <button key={btn.label} type="button"
                              onClick={() => handleUnitChange(item.id, Math.max(0, currentVal + btn.delta))}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold transition
                                bg-gray-100 hover:bg-gray-200 text-gray-700
                                dark:bg-white/10 dark:hover:bg-white/15 dark:text-gray-300">
                              {btn.label}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="table-cell text-center text-xs text-gray-500 dark:text-gray-500">
                        {new Date(item.updated_at).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="table-cell text-right">
                        <button type="button" disabled={savingId === item.id} onClick={() => handleSaveItem(item)}
                          className={`px-4 py-1.5 rounded-xl text-xs font-bold transition shadow-sm ${
                            isModified
                              ? 'bg-amber-600 hover:bg-amber-700 text-white animate-pulse'
                              : 'bg-red-600 hover:bg-red-700 text-white'
                          }`}>
                          {savingId === item.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hospital Counter E-Pass Verification */}
      <div className="page-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
              <span>🪪</span>
              <span>Emergency E-Pass Counter Verification</span>
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Verify a patient&apos;s Emergency Allocation E-Pass token (e.g., <span className="font-mono">EMG-2026-MUM-001</span>) before releasing blood units.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => handleVerifyPass(e)} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="Enter E-Pass Token (e.g. EMG-2026-MUM-001 or SOS ID)"
            className="input-field flex-1 font-mono text-sm"
          />
          <button type="submit" disabled={verifyingPass} className="btn-primary sm:w-auto px-6">
            {verifyingPass ? 'Verifying...' : 'Verify E-Pass'}
          </button>
        </form>

        {passError && <div className="notice-error">{passError}</div>}

        {passResult && (
          <div className={`p-4 rounded-2xl border text-xs space-y-2 ${
            passResult.valid && passResult.assigned_to_this_bank
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-200'
              : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-200'
          }`}>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span className="font-black text-sm">
                {passResult.valid && passResult.assigned_to_this_bank
                  ? `✅ AUTHORIZED PASS: ${passResult.pass_token}`
                  : !passResult.assigned_to_this_bank
                    ? `⚠️ ASSIGNED TO ANOTHER BANK: ${passResult.matched_bank_name}`
                    : `⏳ PASS NOT YET MATCHED (${passResult.status.toUpperCase()})`}
              </span>
              <span className="px-2.5 py-0.5 rounded-full font-bold uppercase bg-white/80 dark:bg-black/30">
                Status: {passResult.status}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div><span className="opacity-70">Patient:</span> <b>{passResult.patient_name}</b></div>
              <div><span className="opacity-70">Blood:</span> <b>{passResult.units_needed}u {passResult.blood_group}</b></div>
              <div><span className="opacity-70">Urgency:</span> <b className="uppercase">{passResult.urgency}</b></div>
              <div><span className="opacity-70">Facility:</span> <b>{passResult.matched_bank_name}</b></div>
            </div>
            {(passResult.icu_beds_needed > 0 || passResult.oxygen_cylinders_needed > 0 || passResult.ventilator_needed || passResult.ambulance_needed) && (
              <div className="pt-1 font-semibold">
                Critical-Care Support:{' '}
                {[
                  passResult.icu_beds_needed > 0 && `🛏️ ${passResult.icu_beds_needed} ICU Bed`,
                  passResult.oxygen_cylinders_needed > 0 && `💨 ${passResult.oxygen_cylinders_needed} O₂ Cylinders`,
                  passResult.ventilator_needed && '🫁 Ventilator',
                  passResult.ambulance_needed && '🚑 Ambulance',
                ].filter(Boolean).join(' • ')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Incoming Emergency Requests */}
      <div className="page-card p-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Emergency Requests Matched to Your Bank</h2>
        <p className="text-xs text-gray-500 dark:text-gray-500 mb-4">
          When blood units are prepared and delivered, mark the request as fulfilled.
        </p>

        {incomingRequests.length === 0 ? (
          <div className="p-6 text-center text-xs border border-dashed rounded-xl
            text-gray-400 border-gray-200 dark:text-gray-500 dark:border-white/10">
            No incoming matched requests at this moment.
          </div>
        ) : (
          <div className="space-y-3">
            {incomingRequests.map((req) => (
              <div key={req.id} className="p-4 rounded-xl border flex flex-col sm:flex-row justify-between sm:items-center gap-3
                border-gray-200 bg-gray-50/50 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div>
                  <div className="font-bold text-sm text-gray-900 dark:text-white">
                    SOS #{req.id}: {req.units_needed} Unit(s) of <span className="text-red-600 dark:text-red-400">{req.blood_group}</span>
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Urgency: <span className="font-semibold uppercase">{req.urgency}</span> • Status:{' '}
                    <span className="font-bold uppercase text-blue-700 dark:text-blue-400">{req.status}</span>
                  </div>
                  {(req.icu_beds_needed > 0 || req.oxygen_cylinders_needed > 0 || req.ventilator_needed || req.ambulance_needed) && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {req.icu_beds_needed > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                          🛏️ {req.icu_beds_needed} ICU
                        </span>
                      )}
                      {req.oxygen_cylinders_needed > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          💨 {req.oxygen_cylinders_needed} O₂
                        </span>
                      )}
                      {req.ventilator_needed && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300">
                          🫁 Ventilator
                        </span>
                      )}
                      {req.ambulance_needed && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          🚑 Ambulance
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const token = `EMG-2026-MUM-00${req.id}`;
                      setPassInput(token);
                      handleVerifyPass(null, token);
                    }}
                    className="px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition"
                  >
                    Verify Pass
                  </button>
                  {req.status === 'fulfilled' ? (
                    <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400">✓ Fulfilled</span>
                  ) : (
                    <button onClick={() => handleFulfillRequest(req.id)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow transition">
                      Mark as Fulfilled
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
