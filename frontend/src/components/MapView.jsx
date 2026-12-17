import React, { useEffect, useRef } from 'react';

export default function MapView({ hospitals, userLat, userLng, onSelectHospital }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    if (!window.L || !mapContainerRef.current) return;

    const L = window.L;

    // Center on user location or first hospital or Dadar Mumbai
    const initialLat = parseFloat(userLat) || 19.0176;
    const initialLng = parseFloat(userLng) || 72.8561;

    // Clean up previous instance if any
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
    }

    // Initialize Map
    const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 12);
    mapInstanceRef.current = map;

    // 100% Free OpenStreetMap standard tiles (Zero API key required)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    // Custom Icon for User's Location
    const userIcon = L.divIcon({
      className: 'custom-user-pin',
      html: `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;">
          <div style="position:absolute;width:28px;height:28px;background:rgba(59,130,246,0.3);border-radius:50%;animation:ping 2s cubic-bezier(0,0,0.2,1) infinite;"></div>
          <div style="width:16px;height:16px;background:#2563eb;border:3px solid #ffffff;border-radius:50%;box-shadow:0 0 10px rgba(0,0,0,0.4);"></div>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([initialLat, initialLng], { icon: userIcon })
      .addTo(map)
      .bindPopup('<b>📍 Your Location</b><br/>Search origin point')
      .openPopup();

    // Custom Hospital Pin Icons
    hospitals.forEach((h) => {
      const isHighStock = h.units >= 10;
      const color = isHighStock ? '#dc2626' : '#f59e0b';

      const hospitalIcon = L.divIcon({
        className: 'custom-hospital-pin',
        html: `
          <div style="
            background:${color};
            color:#ffffff;
            font-size:11px;
            font-weight:bold;
            padding:4px 8px;
            border-radius:12px;
            border:2px solid #ffffff;
            box-shadow:0 4px 12px rgba(0,0,0,0.35);
            display:flex;
            align-items:center;
            gap:4px;
            white-space:nowrap;
            cursor:pointer;
          ">
            <span>🏥</span>
            <span>${h.blood_group_available} (${h.units})</span>
          </div>
        `,
        iconSize: [80, 30],
        iconAnchor: [40, 15],
      });

      const marker = L.marker([h.lat, h.lng], { icon: hospitalIcon }).addTo(map);

      // Popup Content
      const popupHtml = `
        <div style="font-family:Inter,sans-serif;padding:4px;min-width:200px;">
          <h4 style="margin:0 0 4px;font-size:14px;font-weight:bold;color:#111827;">${h.bank_name}</h4>
          <p style="margin:0 0 6px;font-size:11px;color:#6b7280;">📍 ${h.city} • <b>${h.distance_km} km away</b></p>
          <div style="background:#f3f4f6;padding:6px;border-radius:8px;font-size:11px;margin-bottom:8px;">
            <div>🩸 <b>${h.blood_group_available}:</b> ${h.units} Units Ready</div>
            <div>🛏️ <b>ICU Beds:</b> ${h.icu_beds_available} | 💨 <b>O₂:</b> ${h.oxygen_cylinders}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <a href="https://www.google.com/maps/dir/?api=1&origin=${initialLat},${initialLng}&destination=${h.lat},${h.lng}&travelmode=driving" target="_blank" rel="noreferrer" style="flex:1;text-align:center;background:#2563eb;color:#ffffff;padding:6px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:11px;">
              🗺️ Navigate
            </a>
            <a href="tel:${h.phone}" style="flex:1;text-align:center;background:#dc2626;color:#ffffff;padding:6px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:11px;">
              📞 Call
            </a>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
    });

    // Fit bounds if hospitals exist
    if (hospitals.length > 0) {
      const group = L.featureGroup([
        L.marker([initialLat, initialLng]),
        ...hospitals.map((h) => L.marker([h.lat, h.lng])),
      ]);
      map.fitBounds(group.getBounds().pad(0.15));
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [hospitals, userLat, userLng]);

  return (
    <div className="page-card overflow-hidden rounded-2xl border border-gray-200/80 dark:border-white/10 shadow-lg relative">
      <div className="p-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center bg-gray-50 dark:bg-white/[0.02]">
        <div className="flex items-center space-x-2">
          <span className="text-lg">🗺️</span>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Interactive Emergency Heatmap & GPS Pins</h3>
            <p className="text-xs text-gray-500">Live distance and available stock radius visualization</p>
          </div>
        </div>
        <div className="flex items-center space-x-3 text-xs">
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
            <span className="text-gray-600 dark:text-gray-400">You</span>
          </span>
          <span className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
            <span className="text-gray-600 dark:text-gray-400">Blood Bank</span>
          </span>
        </div>
      </div>
      <div ref={mapContainerRef} className="w-full h-[520px] z-0" />
    </div>
  );
}
