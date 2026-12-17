import React, { useState, useEffect } from 'react';
import api from '../api';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function Community() {
  const [profile, setProfile] = useState({
    is_donor: false,
    blood_group: 'A+',
    phone: '',
    city: 'Mumbai',
    is_eligible: true,
    days_remaining_cooldown: 0,
  });
  const [camps, setCamps] = useState([]);
  const [nearbyDonors, setNearbyDonors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState('camps'); // 'camps' | 'donor_profile' | 'all_donors'
  const [showCampModal, setShowCampModal] = useState(false);
  const [campForm, setCampForm] = useState({
    title: '',
    organizer: '',
    venue: '',
    city: 'Mumbai',
    date_str: '',
    time_str: '9:00 AM - 5:00 PM',
    contact_phone: '',
    target_units: 150,
  });
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const canCreateCamp = user.role === 'admin' || user.role === 'blood_bank';

  useEffect(() => {
    fetchProfile();
    fetchCamps();
    fetchDonors();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await api.get('/donors/me');
      setProfile({
        is_donor: data.is_donor || false,
        blood_group: data.blood_group || 'A+',
        phone: data.phone || '',
        city: data.city || 'Mumbai',
        is_eligible: data.is_eligible,
        days_remaining_cooldown: data.days_remaining_cooldown || 0,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCamps = async () => {
    try {
      setCamps(await api.get('/camps'));
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDonors = async () => {
    try {
      setNearbyDonors(await api.get('/donors/nearby'));
    } catch (e) {
      console.error(e);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      const res = await api.put('/donors/me', {
        is_donor: profile.is_donor,
        blood_group: profile.blood_group,
        phone: profile.phone,
        city: profile.city,
      });
      setMessage(res.message);
      fetchProfile();
      fetchDonors();
    } catch (err) {
      alert(err.message || 'Failed to update donor status');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterCamp = async (campId) => {
    try {
      const res = await api.post(`/camps/${campId}/register`, {});
      alert(res.message);
      fetchCamps();
    } catch (e) {
      alert(e.message || 'Failed to register');
    }
  };

  const handleCreateCamp = async (e) => {
    e.preventDefault();
    try {
      await api.post('/camps', {
        ...campForm,
        target_units: parseInt(campForm.target_units, 10) || 100,
      });
      setMessage(`Donation camp '${campForm.title}' published!`);
      setShowCampModal(false);
      setCampForm({
        title: '', organizer: '', venue: '', city: 'Mumbai',
        date_str: '', time_str: '9:00 AM - 5:00 PM', contact_phone: '', target_units: 150,
      });
      fetchCamps();
    } catch (err) {
      alert(err.message || 'Failed to publish camp');
    }
  };

  return (
    <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-3 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Header */}
      <div className="rounded-3xl p-8 bg-gradient-to-r from-red-700 via-rose-700 to-red-900 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative z-10 space-y-2 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider">
            <span>🤝 Community & NGO Network</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-black">Donor Network & Blood Camps</h1>
          <p className="text-red-100 text-sm">
            Sign up as a voluntary citizen donor, check clinical cooldown eligibility, and participate in organized donation drives across Mumbai.
          </p>
        </div>
        {canCreateCamp && (
          <button
            type="button"
            onClick={() => setShowCampModal(true)}
            className="relative z-10 px-5 py-3 rounded-xl bg-white text-red-700 hover:bg-red-50 font-bold text-xs shadow-lg transition self-start md:self-auto"
          >
            + Organize New Blood Camp
          </button>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 dark:border-white/10 space-x-6 text-sm font-bold">
        {[
          { id: 'camps', label: `Upcoming Donation Camps (${camps.length})`, icon: '⛺' },
          { id: 'donor_profile', label: 'My Voluntary Donor Status', icon: '🩸' },
          { id: 'all_donors', label: `Community Donors Network (${nearbyDonors.length})`, icon: '👥' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 border-b-2 flex items-center space-x-2 transition ${
              activeTab === tab.id
                ? 'border-red-600 text-red-600 dark:text-red-400'
                : 'border-transparent text-gray-500 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Donation Camps */}
      {activeTab === 'camps' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {camps.map((camp) => (
            <div key={camp.id} className="page-card p-6 rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4 hover:border-red-500/50 transition">
              <div>
                <span className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-widest bg-red-50 dark:bg-red-500/10 px-2 py-0.5 rounded-md">
                  {camp.organizer}
                </span>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mt-2">{camp.title}</h3>
                <p className="text-xs text-gray-500 mt-1">📍 {camp.venue}</p>

                <div className="bg-gray-50 dark:bg-white/[0.03] p-3 rounded-xl border border-gray-100 dark:border-white/5 mt-4 space-y-1.5 text-xs text-gray-700 dark:text-gray-300">
                  <div>📅 <b>Date:</b> {camp.date_str}</div>
                  <div>⏰ <b>Time:</b> {camp.time_str}</div>
                  <div>📞 <b>Contact:</b> {camp.contact_phone}</div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-500 mb-1.5">
                  <span>Registered Donors: <b>{camp.registered_donors_count}</b></span>
                  <span>Target: <b>{camp.target_units} Units</b></span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-2 overflow-hidden mb-4">
                  <div
                    className="bg-red-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (camp.registered_donors_count / camp.target_units) * 100)}%` }}
                  ></div>
                </div>

                <button
                  onClick={() => handleRegisterCamp(camp.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md transition"
                >
                  Register to Donate at this Camp
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: My Donor Profile */}
      {activeTab === 'donor_profile' && (
        <div className="max-w-2xl mx-auto page-card p-8 rounded-3xl border border-gray-200 dark:border-white/10 shadow-lg space-y-6">
          <div className="flex items-center space-x-3">
            <span className="text-3xl">🩸</span>
            <div>
              <h2 className="text-xl font-black text-gray-900 dark:text-white">Voluntary Donor Registration</h2>
              <p className="text-xs text-gray-500">Allow emergency SOS broadcasts and nearby hospitals to alert you when your blood group is needed.</p>
            </div>
          </div>

          {message && <div className="notice-success">{message}</div>}

          {/* Eligibility Card */}
          <div className={`p-4 rounded-2xl border text-xs flex items-center space-x-3 ${
            profile.is_eligible
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
              : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-800 dark:text-amber-300'
          }`}>
            <span className="text-2xl">{profile.is_eligible ? '✅' : '⏳'}</span>
            <div>
              <div className="font-bold text-sm">
                {profile.is_eligible ? 'Eligible for Blood Donation' : `Donation Cooldown Active (${profile.days_remaining_cooldown} days left)`}
              </div>
              <div className="text-[11px] opacity-80 mt-0.5">
                Standard clinical guidelines recommend a mandatory 90-day interval between voluntary blood donations.
              </div>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-white/[0.02] border border-gray-100 dark:border-white/5 flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-gray-900 dark:text-white block">Active Voluntary Donor</span>
                <span className="text-xs text-gray-500">Toggle whether you are currently ready to receive emergency donor alerts</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.is_donor}
                  onChange={(e) => setProfile({ ...profile, is_donor: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-text">My Blood Group</label>
                <select
                  value={profile.blood_group}
                  onChange={(e) => setProfile({ ...profile, blood_group: e.target.value })}
                  className="select-field font-bold text-red-600"
                >
                  {BLOOD_GROUPS.map((bg) => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>

              <div>
                <label className="label-text">Contact Mobile</label>
                <input
                  type="text"
                  placeholder="+91-98765-43210"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Saving...' : 'Save & Update Donor Status'}
            </button>
          </form>
        </div>
      )}

      {/* Tab 3: Community Donors */}
      {activeTab === 'all_donors' && (
        <div className="page-card rounded-2xl border border-gray-200 dark:border-white/10 overflow-hidden">
          <div className="p-4 bg-gray-50 dark:bg-white/[0.02] border-b border-gray-100 dark:border-white/10 flex justify-between items-center">
            <span className="font-bold text-sm text-gray-900 dark:text-white">Registered Citizen Volunteers</span>
            <span className="text-xs text-gray-500">Opted-in for Rare Blood Assistance</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-header">
                <tr>
                  <th className="px-6 py-3.5">Volunteer Name</th>
                  <th className="px-6 py-3.5 text-center">Blood Group</th>
                  <th className="px-6 py-3.5 text-center">City</th>
                  <th className="px-6 py-3.5 text-center">Clinical Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                {nearbyDonors.map((d) => (
                  <tr key={d.id} className="table-row">
                    <td className="px-6 py-4 font-bold text-gray-900 dark:text-white flex items-center space-x-2">
                      <span>👤</span>
                      <span>{d.name}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-red-100 text-red-700 border border-red-200 dark:bg-red-500/10 dark:text-red-400">
                        {d.blood_group || 'O+'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center text-xs text-gray-500">{d.city}</td>
                    <td className="px-6 py-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        d.is_eligible
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/10 dark:text-amber-400'
                      }`}>
                        {d.is_eligible ? 'Eligible' : 'Cooldown'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Camp Modal (Admin / Blood Bank Officer) */}
      {showCampModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="page-card w-full max-w-lg rounded-3xl p-6 border border-gray-200 dark:border-white/10 shadow-2xl relative space-y-4">
            <button
              onClick={() => setShowCampModal(false)}
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-gray-100 dark:bg-white/10 text-gray-500 hover:text-black dark:hover:text-white flex items-center justify-center font-bold"
            >
              ✕
            </button>
            <h3 className="text-xl font-black text-gray-900 dark:text-white">Organize Blood Donation Camp</h3>
            <form onSubmit={handleCreateCamp} className="space-y-3">
              <div>
                <label className="label-text">Camp Title</label>
                <input type="text" required value={campForm.title}
                  onChange={(e) => setCampForm({ ...campForm, title: e.target.value })}
                  placeholder="e.g. Andheri Civic Blood Drive 2026" className="input-field" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Organizer (NGO / Hospital)</label>
                  <input type="text" required value={campForm.organizer}
                    onChange={(e) => setCampForm({ ...campForm, organizer: e.target.value })}
                    placeholder="KEM Hospital & Red Cross" className="input-field" />
                </div>
                <div>
                  <label className="label-text">Contact Phone</label>
                  <input type="text" required value={campForm.contact_phone}
                    onChange={(e) => setCampForm({ ...campForm, contact_phone: e.target.value })}
                    placeholder="+91-22-2410-7000" className="input-field" />
                </div>
              </div>
              <div>
                <label className="label-text">Venue</label>
                <input type="text" required value={campForm.venue}
                  onChange={(e) => setCampForm({ ...campForm, venue: e.target.value })}
                  placeholder="Andheri Sports Complex, Mumbai" className="input-field" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label-text">Date</label>
                  <input type="text" required value={campForm.date_str}
                    onChange={(e) => setCampForm({ ...campForm, date_str: e.target.value })}
                    placeholder="Sunday, Dec 27" className="input-field" />
                </div>
                <div>
                  <label className="label-text">Time</label>
                  <input type="text" required value={campForm.time_str}
                    onChange={(e) => setCampForm({ ...campForm, time_str: e.target.value })}
                    className="input-field" />
                </div>
                <div>
                  <label className="label-text">Target Units</label>
                  <input type="number" min="10" required value={campForm.target_units}
                    onChange={(e) => setCampForm({ ...campForm, target_units: e.target.value })}
                    className="input-field" />
                </div>
              </div>
              <button type="submit" className="btn-primary">Publish Blood Camp</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
