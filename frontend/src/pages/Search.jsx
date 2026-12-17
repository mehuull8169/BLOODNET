import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import MapView from '../components/MapView';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function Search() {
  const [bloodGroup, setBloodGroup] = useState('A+');
  const [lat, setLat] = useState('19.0176');
  const [lng, setLng] = useState('72.8561');
  const [radiusKm, setRadiusKm] = useState('25');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [sortBy, setSortBy] = useState('score'); // 'score' | 'distance' | 'units'
  const [activeTab, setActiveTab] = useState('cards'); // 'cards' | 'map'
  const [filterChip, setFilterChip] = useState('all'); // 'all' | 'icu' | 'o2' | 'near'
  const [showCompatibility, setShowCompatibility] = useState(false);
  const [matrixData, setMatrixData] = useState(null);

  useEffect(() => {
    handleSearch(null, lat, lng, radiusKm);
    api.get('/search/compatibility-matrix').then(setMatrixData).catch(() => {});
  }, [bloodGroup, radiusKm]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = pos.coords.latitude.toFixed(4);
        const newLng = pos.coords.longitude.toFixed(4);
        setLat(newLat);
        setLng(newLng);
        setLocating(false);
        handleSearch(null, newLat, newLng, radiusKm);
      },
      () => {
        alert('Could not retrieve location. Using default Mumbai coordinates.');
        setLocating(false);
      }
    );
  };

  const handleSearch = async (e, curLat = lat, curLng = lng, curRadius = radiusKm) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const encodedGroup = encodeURIComponent(bloodGroup);
      const data = await api.get(
        `/search?blood_group=${encodedGroup}&lat=${curLat}&lng=${curLng}&radius_km=${curRadius}`
      );
      setResults(data);
    } catch (err) {
      setError(err.message || 'Failed to search blood availability');
    } finally {
      setLoading(false);
    }
  };

  // Filter & Sort
  const filteredResults = results
    .filter((r) => {
      const matchQuery =
        r.bank_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.city.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchQuery) return false;
      if (filterChip === 'icu') return (r.icu_beds_available || 0) > 0;
      if (filterChip === 'o2') return (r.oxygen_cylinders || 0) >= 15;
      if (filterChip === 'near') return r.distance_km <= 5.0;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'distance') return a.distance_km - b.distance_km;
      if (sortBy === 'units') return b.units - a.units;
      return b.score - a.score;
    });

  // Aggregates for Top Stat Cards (Dynamically reflects filtered view)
  const totalUnits = filteredResults.reduce((acc, curr) => acc + (curr.units || 0), 0);
  const totalICUBeds = filteredResults.reduce((acc, curr) => acc + (curr.icu_beds_available || 0), 0);
  const totalOxygen = filteredResults.reduce((acc, curr) => acc + (curr.oxygen_cylinders || 0), 0);
  const nearestDist = filteredResults.length > 0 ? Math.min(...filteredResults.map((r) => r.distance_km)).toFixed(1) : 0;

  return (
    <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner / Hero Header */}
      <div className="relative overflow-hidden rounded-3xl p-8 bg-gradient-to-br from-red-600 via-rose-600 to-red-800 text-white shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span>Live Emergency Network</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">
              Real-Time Blood & Emergency Resources
            </h1>
            <p className="text-red-100 text-sm leading-relaxed">
              Algorithmic dispatch & live availability across authenticated medical centers in Mumbai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleUseLocation}
              disabled={locating}
              className="px-4 py-2.5 rounded-xl bg-white text-red-600 hover:bg-red-50 font-bold text-xs shadow-lg transition flex items-center space-x-2"
            >
              <span>📍</span>
              <span>{locating ? 'Detecting GPS...' : 'Use My Live Location'}</span>
            </button>
            <Link
              to="/sos"
              className="px-4 py-2.5 rounded-xl bg-red-950/40 hover:bg-red-950/60 border border-white/20 text-white font-bold text-xs shadow-lg transition flex items-center space-x-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse"></span>
              <span>Raise Instant SOS</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Summary Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="page-card p-5 border border-gray-200/80 dark:border-white/10 rounded-2xl flex items-center space-x-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center text-2xl font-bold">
            🩸
          </div>
          <div>
            <div className="text-2xl font-black text-gray-900 dark:text-white">{totalUnits}</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Units of {bloodGroup}</div>
          </div>
        </div>

        <div className="page-card p-5 border border-gray-200/80 dark:border-white/10 rounded-2xl flex items-center space-x-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-2xl font-bold">
            🛏️
          </div>
          <div>
            <div className="text-2xl font-black text-gray-900 dark:text-white">{totalICUBeds}</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Available ICU Beds</div>
          </div>
        </div>

        <div className="page-card p-5 border border-gray-200/80 dark:border-white/10 rounded-2xl flex items-center space-x-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl font-bold">
            💨
          </div>
          <div>
            <div className="text-2xl font-black text-gray-900 dark:text-white">{totalOxygen}</div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Oxygen Cylinders</div>
          </div>
        </div>

        <div className="page-card p-5 border border-gray-200/80 dark:border-white/10 rounded-2xl flex items-center space-x-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-2xl font-bold">
            🚗
          </div>
          <div>
            <div className="text-2xl font-black text-gray-900 dark:text-white">
              {results.length > 0 ? `${nearestDist} km` : '—'}
            </div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Nearest Facility</div>
          </div>
        </div>
      </div>

      {/* Filter Chips & Search Bar */}
      <div className="page-card p-6 rounded-2xl border border-gray-200/80 dark:border-white/10 space-y-5 shadow-sm">
        {/* Blood Group Chips & Cross-Matching Guide Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <label className="label-text">Select Blood Group Needed</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBloodGroup(bg)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                    bloodGroup === bg
                      ? 'bg-red-600 text-white shadow-lg shadow-red-600/30 scale-105'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCompatibility(true)}
            className="self-start sm:self-end px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-500/10 dark:hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 text-xs font-bold transition flex items-center space-x-1.5"
          >
            <span>🩸 Compatibility Matrix</span>
          </button>
        </div>

        {/* Quick Filter Chips */}
        <div className="space-y-2.5 pt-2 border-t border-gray-100 dark:border-white/5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-500 mr-1">Quick Filter:</span>
            {[
              { id: 'all', label: 'All Hospitals' },
              { id: 'icu', label: '🛏️ Available ICU Beds (>0)' },
              { id: 'o2', label: '💨 High Oxygen Supply (≥15)' },
              { id: 'near', label: '📍 Within 5 km' }
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterChip(filterChip === chip.id ? 'all' : chip.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 ${
                  filterChip === chip.id
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/30 ring-2 ring-red-500/40'
                    : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10'
                }`}
              >
                <span>{chip.label}</span>
                {filterChip === chip.id && chip.id !== 'all' && <span className="text-[10px] opacity-75">✕</span>}
              </button>
            ))}
          </div>

          {/* Active Filter Live Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400 px-1">
            <div className="flex items-center space-x-2">
              <span>
                Showing <strong className="text-gray-900 dark:text-white font-extrabold">{filteredResults.length}</strong> of {results.length} available facilities
              </span>
              {filterChip !== 'all' && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400">
                  Filtered by: {filterChip === 'icu' ? 'Available ICU Beds' : filterChip === 'o2' ? 'High Oxygen Supply (≥15 Cylinders)' : 'Within 5 km'}
                </span>
              )}
            </div>
            {filterChip !== 'all' && (
              <button
                type="button"
                onClick={() => setFilterChip('all')}
                className="text-red-600 dark:text-red-400 hover:underline font-bold text-xs"
              >
                Clear Filter ✕
              </button>
            )}
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 items-center">
          <div className="md:col-span-5 relative">
            <input
              type="text"
              placeholder="Search hospital or area (e.g. Tata, KEM, Lilavati)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field pl-10"
            />
            <span className="absolute left-3.5 top-3.5 text-gray-400">🔍</span>
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="select-field"
            >
              <option value="score">Sort by Smart Score (Best Match)</option>
              <option value="distance">Sort by Distance (Closest First)</option>
              <option value="units">Sort by Stock Units (Highest First)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={radiusKm}
              onChange={(e) => {
                const newR = e.target.value;
                setRadiusKm(newR);
                handleSearch(null, lat, lng, newR);
              }}
              className="select-field font-semibold"
            >
              <option value="5">Radius: 5 km</option>
              <option value="10">Radius: 10 km</option>
              <option value="15">Radius: 15 km</option>
              <option value="25">Radius: 25 km</option>
              <option value="50">Radius: 50 km</option>
              <option value="100">Radius: 100 km</option>
            </select>
          </div>

          <div className="md:col-span-2 flex space-x-1.5 bg-gray-100 dark:bg-white/5 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('cards')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1 ${
                activeTab === 'cards'
                  ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>🗂️</span>
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1 ${
                activeTab === 'map'
                  ? 'bg-white dark:bg-gray-800 text-red-600 dark:text-red-400 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>🗺️</span>
              <span>Map</span>
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="notice-error flex justify-between items-center">
          <div>{error}</div>
          <button onClick={() => handleSearch()} className="btn-secondary px-3 py-1 text-xs">
            Retry
          </button>
        </div>
      )}

      {/* Hospital Cards Grid OR Interactive Map View */}
      {loading ? (
        <div className="p-16 text-center space-y-3 page-card rounded-2xl">
          <div className="inline-block w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
          <div className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Evaluating blood stock, distance & emergency medical resources...
          </div>
        </div>
      ) : activeTab === 'map' ? (
        <MapView
          hospitals={filteredResults}
          userLat={lat}
          userLng={lng}
          onSelectHospital={(h) => setSelectedHospital(h)}
        />
      ) : filteredResults.length === 0 ? (
        <div className="p-16 text-center space-y-3 page-card rounded-2xl">
          <div className="text-4xl">🏥</div>
          <div className="text-lg font-bold text-gray-900 dark:text-white">
            No matching facilities found within {radiusKm} km
          </div>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Try expanding the search radius or selecting universally compatible blood types like O-.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredResults.map((r, idx) => (
            <div
              key={`${r.bank_id}-${idx}`}
              className="page-card p-6 rounded-2xl border border-gray-200/80 dark:border-white/10 hover:border-red-500/50 dark:hover:border-red-500/50 transition-all duration-300 hover:shadow-xl flex flex-col justify-between group relative overflow-hidden"
            >
              {/* Top Accent Pill */}
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md">
                      {(r.score * 100).toFixed(0)}% MATCH
                    </span>
                    <span className="text-xs text-gray-400">📍 {r.distance_km} km away</span>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mt-1.5 group-hover:text-red-600 dark:group-hover:text-red-400 transition">
                    {r.bank_name}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{r.city} • Verified Center</p>
                </div>

                <div className="flex flex-col items-center">
                  <span className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center font-black text-base shadow-md">
                    {r.blood_group_available}
                  </span>
                  <span className="text-[10px] font-bold text-red-600 dark:text-red-400 mt-1">
                    {r.units} UNITS
                  </span>
                </div>
              </div>

              {/* Resource Badges Grid */}
              <div className="bg-gray-50 dark:bg-white/[0.03] p-3.5 rounded-xl border border-gray-100 dark:border-white/5 grid grid-cols-4 gap-2 text-center mb-5">
                <div title="Available ICU Beds">
                  <div className="text-sm font-black text-blue-600 dark:text-blue-400">{r.icu_beds_available}</div>
                  <div className="text-[10px] text-gray-500 uppercase font-semibold">ICU</div>
                </div>
                <div title="Oxygen Cylinders Available">
                  <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">{r.oxygen_cylinders}</div>
                  <div className="text-[10px] text-gray-500 uppercase font-semibold">O₂ Gas</div>
                </div>
                <div title="Available Ventilators">
                  <div className="text-sm font-black text-purple-600 dark:text-purple-400">{r.ventilators_available}</div>
                  <div className="text-[10px] text-gray-500 uppercase font-semibold">Vent</div>
                </div>
                <div title="Available Ambulances">
                  <div className="text-sm font-black text-amber-600 dark:text-amber-400">{r.ambulances_available}</div>
                  <div className="text-[10px] text-gray-500 uppercase font-semibold">Ambul</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2 pt-2 border-t border-gray-100 dark:border-white/5">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${r.lat},${r.lng}&travelmode=driving`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs text-center shadow-md shadow-blue-600/20 transition flex items-center justify-center space-x-1"
                  title="Direct Google Maps Driving Route"
                >
                  <span>🗺️</span>
                  <span>Route</span>
                </a>
                <a
                  href={`tel:${r.phone}`}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs text-center shadow-md shadow-red-600/20 transition flex items-center justify-center space-x-1.5"
                >
                  <span>📞 Call</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedHospital(r)}
                  className="p-2.5 rounded-xl border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-semibold transition"
                  title="View Hospital Details & Directions"
                >
                  ℹ️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Hospital Detail Modal */}
      {selectedHospital && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="page-card w-full max-w-lg rounded-3xl p-6 border border-gray-200 dark:border-white/10 shadow-2xl relative space-y-5">
            <button
              onClick={() => setSelectedHospital(null)}
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-gray-100 dark:bg-white/10 text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center text-sm font-bold"
            >
              ✕
            </button>

            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center text-xl font-bold">
                🏥
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900 dark:text-white">
                  {selectedHospital.bank_name}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">{selectedHospital.city} • Verified Facility</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-200/60 dark:border-white/10 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Contact Number:</span>
                <a href={`tel:${selectedHospital.phone}`} className="font-bold text-red-600 font-mono">
                  {selectedHospital.phone}
                </a>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Distance from Current Location:</span>
                <span className="font-bold text-gray-900 dark:text-white">{selectedHospital.distance_km} km</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Matched Blood Stock ({bloodGroup}):</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{selectedHospital.units} Units Ready</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Smart Compatibility Score:</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">{(selectedHospital.score * 100).toFixed(1)}%</span>
              </div>
            </div>

            {/* Emergency Medical Resources In Modal */}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Hospital Critical Resources</div>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <div className="text-lg font-black">{selectedHospital.icu_beds_available}</div>
                  <div className="text-[10px] uppercase font-bold">ICU Beds</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <div className="text-lg font-black">{selectedHospital.oxygen_cylinders}</div>
                  <div className="text-[10px] uppercase font-bold">O₂ Gas</div>
                </div>
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <div className="text-lg font-black">{selectedHospital.ventilators_available}</div>
                  <div className="text-[10px] uppercase font-bold">Ventilators</div>
                </div>
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <div className="text-lg font-black">{selectedHospital.ambulances_available}</div>
                  <div className="text-[10px] uppercase font-bold">Ambulances</div>
                </div>
              </div>
            </div>

            <div className="flex space-x-2 pt-2">
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${selectedHospital.lat},${selectedHospital.lng}&travelmode=driving`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs text-center shadow-lg transition flex items-center justify-center space-x-1"
              >
                <span>🗺️ Live Driving Directions</span>
              </a>
              <a
                href={`tel:${selectedHospital.phone}`}
                className="flex-1 py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs text-center shadow-lg transition"
              >
                📞 Direct Call
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Clinical Transfusion Compatibility Modal */}
      {showCompatibility && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="page-card w-full max-w-2xl rounded-3xl p-6 border border-gray-200 dark:border-white/10 shadow-2xl relative space-y-5 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowCompatibility(false)}
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-gray-100 dark:bg-white/10 text-gray-500 hover:text-gray-900 dark:hover:text-white flex items-center justify-center text-sm font-bold"
            >
              ✕
            </button>

            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center text-2xl font-bold">
                🩸
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900 dark:text-white">
                  Clinical Transfusion & Cross-Matching Matrix
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Immunological ABO/Rh compatibility rules & emergency whole-blood allocation standards
                </p>
              </div>
            </div>

            {matrixData && matrixData[bloodGroup] && (
              <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-2xl font-black text-purple-700 dark:text-purple-300">
                      Target Group: {bloodGroup}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-200 text-purple-900 dark:bg-purple-400/20 dark:text-purple-300">
                      {matrixData[bloodGroup].type_classification}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-red-600 dark:text-red-400">
                    {matrixData[bloodGroup].urgency_rating}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3 rounded-xl bg-white dark:bg-white/5 border border-purple-100 dark:border-white/5">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block mb-1">
                      ✓ Can Receive Red Cells From:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {matrixData[bloodGroup].can_receive_from.map((bg) => (
                        <span key={bg} className="px-2 py-0.5 rounded-md font-bold text-xs bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                          {bg}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-white/5 border border-purple-100 dark:border-white/5">
                    <span className="font-bold text-blue-600 dark:text-blue-400 block mb-1">
                      ➔ Can Safely Donate Red Cells To:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {matrixData[bloodGroup].can_donate_to.map((bg) => (
                        <span key={bg} className="px-2 py-0.5 rounded-md font-bold text-xs bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300">
                          {bg}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-gray-600 dark:text-gray-400 flex justify-between pt-1">
                  <span>Antigens on RBC: <b>{matrixData[bloodGroup].antigens}</b></span>
                  <span>Antibodies in Plasma: <b>{matrixData[bloodGroup].antibodies}</b></span>
                </div>
              </div>
            )}

            {/* Quick Reference Table for all 8 Groups */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                All 8 Blood Groups Transfusion Reference Table
              </h4>
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10 text-xs">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 dark:bg-white/5 font-bold">
                    <tr>
                      <th className="p-2.5">Blood Type</th>
                      <th className="p-2.5">Can Give Blood To</th>
                      <th className="p-2.5">Can Receive Blood From</th>
                      <th className="p-2.5">Clinical Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    <tr>
                      <td className="p-2 font-bold text-red-600">O-</td>
                      <td className="p-2">Everyone (Universal Donor)</td>
                      <td className="p-2 font-bold">O- only</td>
                      <td className="p-2 text-gray-500">Trauma emergency first-line</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold text-emerald-600">AB+</td>
                      <td className="p-2">AB+ only</td>
                      <td className="p-2 font-bold">Everyone (Universal Recipient)</td>
                      <td className="p-2 text-gray-500">Can receive any packed red cells</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">O+</td>
                      <td className="p-2">O+, A+, B+, AB+</td>
                      <td className="p-2">O+, O-</td>
                      <td className="p-2 text-gray-500">Most common in India</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">A+</td>
                      <td className="p-2">A+, AB+</td>
                      <td className="p-2">A+, A-, O+, O-</td>
                      <td className="p-2 text-gray-500">High clinical demand</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">B+</td>
                      <td className="p-2">B+, AB+</td>
                      <td className="p-2">B+, B-, O+, O-</td>
                      <td className="p-2 text-gray-500">High clinical demand</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-bold">A- / B- / AB-</td>
                      <td className="p-2">Respective Rh- and Rh+</td>
                      <td className="p-2">Respective negative & O-</td>
                      <td className="p-2 text-amber-600">Rare reserve blood</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <button
              onClick={() => setShowCompatibility(false)}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-800 dark:text-white rounded-xl text-xs font-bold transition"
            >
              Close Compatibility Guide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
