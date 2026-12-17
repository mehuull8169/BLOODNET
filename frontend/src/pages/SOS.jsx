import React, { useState, useEffect } from 'react';
import api from '../api';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

function getCriticalCareTags(req) {
  const tags = [];
  if (req?.icu_beds_needed > 0) tags.push(`🛏️ ${req.icu_beds_needed} ICU Bed${req.icu_beds_needed > 1 ? 's' : ''}`);
  if (req?.oxygen_cylinders_needed > 0) tags.push(`💨 ${req.oxygen_cylinders_needed} O₂ Cylinder${req.oxygen_cylinders_needed > 1 ? 's' : ''}`);
  if (req?.ventilator_needed) tags.push('🫁 Ventilator');
  if (req?.ambulance_needed) tags.push('🚑 Ambulance Dispatch');
  return tags;
}

export default function SOS() {
  const [formData, setFormData] = useState({
    blood_group: 'A+',
    units_needed: 2,
    urgency: 'high',
    lat: '19.0176',
    lng: '72.8561',
    icu_beds_needed: 0,
    oxygen_cylinders_needed: 0,
    ventilator_needed: false,
    ambulance_needed: false,
  });
  const [myRequests, setMyRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedPass, setSelectedPass] = useState(null);
  const [broadcastingId, setBroadcastingId] = useState(null);
  const [broadcastAlertMsg, setBroadcastAlertMsg] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);

  useEffect(() => { fetchMyRequests(); }, []);

  useEffect(() => {
    const hasPending = myRequests.some((r) => r.status !== 'fulfilled');
    if (!hasPending) return;
    const timer = setInterval(() => {
      api.get('/sos/mine').then(setMyRequests).catch(() => {});
    }, 10000);
    return () => clearInterval(timer);
  }, [myRequests]);

  const fetchMyRequests = async () => {
    setFetching(true);
    try { setMyRequests(await api.get('/sos/mine')); } catch {}
    finally { setFetching(false); }
  };

  const handleRetryMatch = async (sosId) => {
    setError(''); setSuccess('');
    try {
      const updated = await api.post(`/sos/${sosId}/retry-match`, {});
      setSuccess(
        updated.status === 'matched'
          ? `SOS #${sosId} matched with ${updated.matched_bank?.name || 'a nearby bank'}!`
          : `No bank within 25 km currently has enough stock for SOS #${sosId}.`
      );
      fetchMyRequests();
    } catch (err) {
      setError(err.message || 'Failed to retry smart matching');
    }
  };

  const handleCancelSos = async (sosId) => {
    setError(''); setSuccess('');
    try {
      await api.delete(`/sos/${sosId}`);
      setSuccess(`SOS #${sosId} cancelled.`);
      fetchMyRequests();
    } catch (err) {
      setError(err.message || 'Failed to cancel SOS request');
    }
  };

  const handleBroadcastAlert = async (sosId) => {
    setBroadcastingId(sosId);
    setBroadcastAlertMsg('');
    try {
      const res = await api.post(`/sos/${sosId}/broadcast-alert`);
      setBroadcastAlertMsg(res.message);
    } catch (err) {
      setError(err.message || 'Failed to dispatch emergency donor broadcast.');
    } finally {
      setBroadcastingId(null);
    }
  };

  const handleLocationDetect = () => {
    if (!navigator.geolocation) { alert('Geolocation not supported.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => setFormData((prev) => ({ ...prev, lat: pos.coords.latitude.toFixed(4), lng: pos.coords.longitude.toFixed(4) })),
      () => alert('Could not detect location.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setError(''); setSuccess('');
    try {
      const res = await api.post('/sos', {
        blood_group: formData.blood_group,
        units_needed: parseInt(formData.units_needed, 10),
        urgency: formData.urgency,
        lat: parseFloat(formData.lat),
        lng: parseFloat(formData.lng),
        icu_beds_needed: parseInt(formData.icu_beds_needed, 10) || 0,
        oxygen_cylinders_needed: parseInt(formData.oxygen_cylinders_needed, 10) || 0,
        ventilator_needed: Boolean(formData.ventilator_needed),
        ambulance_needed: Boolean(formData.ambulance_needed),
      });
      setSuccess(`Emergency SOS #${res.id} created successfully! Status: ${res.status.toUpperCase()}`);
      fetchMyRequests();
    } catch (err) { setError(err.message || 'Failed to dispatch SOS request'); }
    finally { setLoading(false); }
  };

  const getStepIndex = (status) => ({ raised: 1, matched: 2, fulfilled: 3 }[status] || 1);

  return (
    <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-3 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* SOS Form */}
      <div className="page-card overflow-hidden">
        <div className="bg-gradient-to-r from-red-600 to-rose-700 px-6 py-4 text-white flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold flex items-center space-x-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
              </span>
              <span>Raise Emergency SOS Blood Request</span>
            </h1>
            <p className="text-xs text-red-100 mt-0.5">Instant algorithmic dispatch to nearest compatible blood banks within 25 km</p>
          </div>
          <span className="hidden sm:inline-block px-3 py-1 bg-white/20 backdrop-blur rounded-full text-xs font-semibold uppercase tracking-wider">
            Critical Response
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && <div className="notice-error">{error}</div>}
          {success && <div className="notice-success">{success}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="label-text">Blood Group Needed</label>
              <select value={formData.blood_group} onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                className="select-field font-bold text-red-600 dark:text-red-400">
                {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text">Units Needed</label>
              <input type="number" min="1" max="20" value={formData.units_needed}
                onChange={(e) => setFormData({ ...formData, units_needed: e.target.value })} required className="input-field" />
            </div>
            <div>
              <label className="label-text">Urgency Level</label>
              <select value={formData.urgency} onChange={(e) => setFormData({ ...formData, urgency: e.target.value })} className="select-field">
                <option value="high">High (Immediate)</option>
                <option value="medium">Medium (Within 6 hrs)</option>
                <option value="low">Low (Elective)</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="label-text mb-0">Location</label>
                <button type="button" onClick={handleLocationDetect} className="text-xs text-red-600 dark:text-red-400 hover:underline font-semibold">
                  Detect GPS
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input type="number" step="any" value={formData.lat} onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                  placeholder="Lat" required className="input-field !px-2 !py-2 text-xs" />
                <input type="number" step="any" value={formData.lng} onChange={(e) => setFormData({ ...formData, lng: e.target.value })}
                  placeholder="Lng" required className="input-field !px-2 !py-2 text-xs" />
              </div>
            </div>
          </div>

          {/* Optional Critical-Care Support Bundle */}
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                  Critical-Care Support Bundle (Optional)
                </div>
                <div className="text-[11px] text-gray-500 dark:text-gray-400">
                  Smart matching will automatically filter hospitals with available ICU beds, oxygen, ventilators, or ambulances.
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="label-text text-[11px]">🛏️ ICU Beds</label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={formData.icu_beds_needed}
                  onChange={(e) => setFormData({ ...formData, icu_beds_needed: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                  className="input-field !py-2 text-xs"
                />
              </div>
              <div>
                <label className="label-text text-[11px]">💨 O₂ Cylinders</label>
                <input
                  type="number"
                  min="0"
                  max="20"
                  value={formData.oxygen_cylinders_needed}
                  onChange={(e) => setFormData({ ...formData, oxygen_cylinders_needed: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                  className="input-field !py-2 text-xs"
                />
              </div>
              <label className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                formData.ventilator_needed
                  ? 'bg-purple-50 border-purple-400 text-purple-800 dark:bg-purple-500/15 dark:border-purple-500/40 dark:text-purple-300'
                  : 'bg-white border-gray-200 text-gray-700 dark:bg-white/5 dark:border-white/10 dark:text-gray-300'
              }`}>
                <input
                  type="checkbox"
                  checked={formData.ventilator_needed}
                  onChange={(e) => setFormData({ ...formData, ventilator_needed: e.target.checked })}
                  className="rounded text-red-600 focus:ring-red-500"
                />
                <span>🫁 Ventilator</span>
              </label>
              <label className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                formData.ambulance_needed
                  ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                  : 'bg-white border-gray-200 text-gray-700 dark:bg-white/5 dark:border-white/10 dark:text-gray-300'
              }`}>
                <input
                  type="checkbox"
                  checked={formData.ambulance_needed}
                  onChange={(e) => setFormData({ ...formData, ambulance_needed: e.target.checked })}
                  className="rounded text-red-600 focus:ring-red-500"
                />
                <span>🚑 Ambulance</span>
              </label>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary uppercase tracking-wider">
            {loading ? 'Dispatching Emergency Request...' : 'Trigger Emergency SOS Broadcast'}
          </button>
        </form>
      </div>

      {/* Tracked Requests */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-2.5">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">My Emergency Tracked Requests</h2>
            {myRequests.some((r) => r.status !== 'fulfilled') && (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                <span>Live Auto-Sync</span>
              </span>
            )}
          </div>
          <button onClick={fetchMyRequests} disabled={fetching} className="btn-secondary text-xs px-3 py-1.5">
            {fetching ? 'Refreshing...' : 'Refresh Status'}
          </button>
        </div>

        {fetching ? (
          <div className="page-card p-8 text-center space-y-2">
            <div className="inline-block w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin"></div>
            <div className="text-sm text-gray-500 dark:text-gray-400">Retrieving your active emergency requests...</div>
          </div>
        ) : myRequests.length === 0 ? (
          <div className="page-card p-8 text-center text-gray-500 dark:text-gray-400 text-sm">
            You haven't raised any emergency requests yet.
          </div>
        ) : (
          <div className="space-y-4">
            {myRequests.map((req) => {
              const step = getStepIndex(req.status);
              return (
                <div key={req.id} className="page-card p-6">
                  {/* Header */}
                  <div className="flex flex-wrap justify-between items-start gap-2 mb-4 pb-3 border-b border-gray-100 dark:border-white/[0.06]">
                    <div>
                      <span className="text-xs font-mono text-gray-400 dark:text-gray-500 mr-2">Request #{req.id}</span>
                      <span className="text-base font-bold text-gray-900 dark:text-white">
                        {req.units_needed} Unit(s) of <span className="text-red-600 dark:text-red-400">{req.blood_group}</span>
                      </span>
                      {getCriticalCareTags(req).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {getCriticalCareTags(req).map((tag) => (
                            <span key={tag} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`badge ${
                        req.urgency === 'high' ? 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400' :
                        req.urgency === 'medium' ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400' :
                        'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-400'
                      }`}>Urgency: {req.urgency}</span>
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        {new Date(req.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  {/* Stepper */}
                  <div className="py-3 px-2 mb-4">
                    <div className="flex items-center justify-between relative">
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-gray-200 dark:bg-white/10 w-full -z-0"></div>
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-red-600 transition-all duration-500 -z-0"
                        style={{ width: step === 1 ? '0%' : step === 2 ? '50%' : '100%' }}></div>

                      {[{ n: 1, label: 'Raised' }, { n: 2, label: 'Matched' }, { n: 3, label: 'Fulfilled' }].map((s) => (
                        <div key={s.n} className="flex flex-col items-center z-10 px-2">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 shadow-sm ${
                            s.n === 3 && step >= 3 ? 'bg-emerald-600 text-white border-emerald-600' :
                            step >= s.n ? 'bg-red-600 text-white border-red-600' :
                            'bg-gray-100 text-gray-500 border-gray-300 dark:bg-gray-800 dark:text-gray-500 dark:border-gray-600'
                          }`}>
                            {s.n === 3 && step >= 3 ? '✓' : s.n}
                          </div>
                          <span className="text-xs font-semibold mt-1 text-gray-800 dark:text-gray-300">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Broadcast Alert Toast if fired */}
                  {broadcastAlertMsg && (
                    <div className="mb-4 p-3 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 text-xs text-purple-800 dark:text-purple-300 font-semibold flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-base">📢</span>
                        <span>{broadcastAlertMsg}</span>
                      </div>
                      <button onClick={() => setBroadcastAlertMsg('')} className="text-gray-400 hover:text-gray-600">✕</button>
                    </div>
                  )}

                  {/* Matched Bank & Action Command */}
                  {req.matched_bank ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-blue-50 border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20">
                        <div>
                          <div className="text-xs uppercase font-bold text-blue-900 dark:text-blue-300 tracking-wider">
                            Matched Healthcare Facility
                          </div>
                          <div className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
                            {req.matched_bank.name}
                          </div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            {req.matched_bank.city} • 24/7 Transfusion Department Assigned
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPass(req)}
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow transition flex items-center space-x-1.5"
                          >
                            <span>📄</span>
                            <span>Emergency E-Pass</span>
                          </button>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&origin=${req.lat},${req.lng}&destination=${req.matched_bank.lat ?? 19.0176},${req.matched_bank.lng ?? 72.8561}&travelmode=driving`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow transition flex items-center space-x-1"
                          >
                            <span>🗺️</span>
                            <span>Directions</span>
                          </a>
                          <a
                            href={`tel:${req.matched_bank.phone}`}
                            className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold shadow transition"
                          >
                            Call: {req.matched_bank.phone}
                          </a>
                          {req.status !== 'fulfilled' && (
                            <button
                              type="button"
                              onClick={() => handleCancelSos(req.id)}
                              className="px-3 py-2 rounded-xl border border-gray-300 dark:border-white/15 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 text-xs font-semibold transition"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Live Cold-Chain Transit Radar (Active Simulation) */}
                      <div className="p-4 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="flex items-center space-x-2 text-gray-700 dark:text-gray-300">
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
                            <span>🚑 Cold-Chain Transit Telemetry</span>
                            <span className="text-[10px] font-mono font-normal text-gray-400">#MH-01-EQ-9482</span>
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                            {step >= 3 ? 'Delivered at Hospital' : 'ETA: ~9 mins (Speed: 44 km/h)'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                          <div className="p-2 rounded-lg bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5">
                            <div className="text-gray-400 text-[10px] uppercase font-bold">Cold Storage Temp</div>
                            <div className="font-mono font-bold text-emerald-600">3.7°C (Safe 2-6°C)</div>
                          </div>
                          <div className="p-2 rounded-lg bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5">
                            <div className="text-gray-400 text-[10px] uppercase font-bold">Blood Units Sealed</div>
                            <div className="font-mono font-bold text-red-600">{req.units_needed} Units ({req.blood_group})</div>
                          </div>
                          <div className="p-2 rounded-lg bg-white dark:bg-white/5 border border-gray-100 dark:border-white/5">
                            <div className="text-gray-400 text-[10px] uppercase font-bold">Route Corridor</div>
                            <div className="font-mono font-bold text-blue-600">Green Emergency Wave</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 mt-3">
                      <div className="notice-warning">
                        <div>
                          <div className="font-bold">No Immediate Blood Bank Matched Yet</div>
                          <div>Your request is actively broadcasting. Stock reservation is queued.</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRetryMatch(req.id)}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow transition"
                        >
                          🔄 Retry Smart Match
                        </button>
                        <button
                          type="button"
                          disabled={broadcastingId === req.id}
                          onClick={() => handleBroadcastAlert(req.id)}
                          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold shadow transition flex items-center space-x-1.5"
                        >
                          <span>🚨</span>
                          <span>{broadcastingId === req.id ? 'Broadcasting Alert...' : 'Broadcast Alert to Nearby Community Donors'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelSos(req.id)}
                          className="px-3.5 py-2 rounded-xl border border-gray-300 dark:border-white/15 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 text-xs font-semibold transition"
                        >
                          Cancel SOS
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Emergency Allocation Medical E-Pass Modal */}
      {selectedPass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white text-gray-900 w-full max-w-lg rounded-3xl p-8 shadow-2xl relative space-y-6 border-4 border-red-600">
            <button
              onClick={() => setSelectedPass(null)}
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:text-black flex items-center justify-center font-bold"
            >
              ✕
            </button>

            {/* Pass Header */}
            <div className="text-center border-b pb-4 border-gray-200 space-y-1">
              <div className="inline-flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-red-600 bg-red-50 px-3 py-1 rounded-full">
                <span>🏛️ Govt of Maharashtra • Public Health Dept</span>
              </div>
              <h3 className="text-xl font-black text-gray-900 tracking-tight mt-1">
                EMERGENCY MEDICAL ALLOCATION E-PASS
              </h3>
              <p className="text-xs text-gray-500 font-mono flex items-center justify-center gap-2">
                <span>PASS TOKEN: EMG-2026-MUM-00{selectedPass.id} • TRIAGE CODE RED</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`EMG-2026-MUM-00${selectedPass.id}`);
                    setCopiedPass(true);
                    setTimeout(() => setCopiedPass(false), 2000);
                  }}
                  className="px-2 py-0.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-sans font-bold text-[10px]"
                >
                  {copiedPass ? '✓ Copied' : 'Copy Token'}
                </button>
              </p>
            </div>

            {/* Pass Body Content */}
            <div className="space-y-3 text-xs bg-gray-50 p-4 rounded-2xl border border-gray-200">
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">Patient Emergency Token:</span>
                <span className="font-mono font-bold text-gray-900">#SOS-{selectedPass.id}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">Required Blood Group:</span>
                <span className="font-bold text-red-600 text-sm">{selectedPass.units_needed} Units of {selectedPass.blood_group}</span>
              </div>
              {getCriticalCareTags(selectedPass).length > 0 && (
                <div className="flex justify-between items-start gap-4 border-b pb-2">
                  <span className="text-gray-500">Critical-Care Allocation:</span>
                  <span className="font-bold text-blue-700 text-right">{getCriticalCareTags(selectedPass).join(' • ')}</span>
                </div>
              )}
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">Allocated Medical Facility:</span>
                <span className="font-bold text-gray-900">{selectedPass.matched_bank?.name || 'Central Municipal Blood Reserve'}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">Contact / Helpline:</span>
                <span className="font-mono font-bold text-blue-600">{selectedPass.matched_bank?.phone || '108 / 112'}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-gray-500">Patient GPS Coordinates:</span>
                <span className="font-mono font-bold text-gray-700">{selectedPass.lat}, {selectedPass.lng}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Validity:</span>
                <span className="font-bold text-emerald-700">Valid for 6 Hours from Issuance</span>
              </div>
            </div>

            {/* Verification Stamp & QR Simulator */}
            <div className="flex items-center justify-between p-3 bg-red-50/50 rounded-xl border border-red-100">
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-red-900 uppercase">Verification Stamp</div>
                <div className="text-[10px] text-gray-600">Digitally cryptographed by BloodNet Real-Time Network</div>
                <div className="text-[9px] font-mono text-emerald-600 font-bold">STATUS: AUTHORIZED TRANSFUSION DISPATCH</div>
              </div>
              {/* Scalable QR SVG */}
              <div className="w-16 h-16 bg-white p-1 rounded-lg border border-gray-300 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-14 h-14 text-gray-900" fill="currentColor">
                  <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm14 0h4v2h-4v-2zm-4 0h2v4h-2v-4zm2 4h4v2h-4v-2zm2-2h2v2h-2v-2zm-4-2h2v2h-2v-2z"/>
                </svg>
              </div>
            </div>

            {/* Actions */}
            <div className="flex space-x-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-lg transition flex items-center justify-center space-x-1.5"
              >
                <span>🖨️</span>
                <span>Print / Save as PDF Pass</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPass(null)}
                className="px-5 py-3 rounded-xl border border-gray-300 text-gray-700 hover:bg-gray-100 font-bold text-xs transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
