import {
  AlertTriangle,
  Compass,
  Droplets,
  Flame,
  HeartPulse,
  Layers,
  MapPin,
  Navigation,
  Search,
  Shield,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Building, CampusLocation, LocationCategory } from '../types';

const CATEGORY_OPTIONS: { id: 'all' | LocationCategory; label: string }[] = [
  { id: 'all', label: 'All Points' },
  { id: 'security_office', label: 'Security Office' },
  { id: 'medical_room', label: 'Medical Room' },
  { id: 'emergency_exit', label: 'Emergency Exits' },
  { id: 'fire_equipment', label: 'Fire Safety' },
  { id: 'assembly_point', label: 'Assembly Points' },
  { id: 'academic', label: 'Academic' },
  { id: 'business_school', label: 'Business School' },
  { id: 'computer_lab', label: 'Computer Labs' },
  { id: 'library', label: 'Library' },
  { id: 'canteen', label: 'Canteen' },
  { id: 'hostel', label: 'Hostel' },
  { id: 'parking', label: 'Parking' },
  { id: 'washroom', label: 'Washrooms' },
  { id: 'drinking_water', label: 'Drinking Water' },
];

function getCategoryColor(cat: LocationCategory, isEmergency: boolean): string {
  if (cat === 'fire_equipment' || cat === 'emergency_exit') return '#DC2626';
  if (cat === 'medical_room') return '#059669';
  if (cat === 'security_office' || cat === 'assembly_point') return '#2563EB';
  if (isEmergency) return '#D97706';
  return '#0B192C';
}

export function CampusMapModule() {
  const { overview, user, setRoute, setPrefilledBuildingId } = useApp();
  const buildings = overview?.buildings ?? [];
  const floors = overview?.floors ?? [];
  const rooms = overview?.rooms ?? [];
  const locations = overview?.campus_locations ?? [];

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | LocationCategory>('all');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(buildings[0]?.id || '');
  const [selectedFloorId, setSelectedFloorId] = useState<string>('');
  const [selectedLocation, setSelectedLocation] = useState<CampusLocation | null>(null);

  // Navigation assistance
  const [navFromId, setNavFromId] = useState<string>(locations[0]?.id || '');
  const [navToId, setNavToId] = useState<string>(locations[1]?.id || '');

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((loc) => {
      if (emergencyOnly && !loc.isEmergencyPoint) return false;
      if (categoryFilter !== 'all' && loc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q) ||
        loc.floorLabel.toLowerCase().includes(q)
      );
    });
  }, [locations, search, categoryFilter, emergencyOnly]);

  const activeBuilding: Building | undefined = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || buildings[0],
    [buildings, selectedBuildingId]
  );

  const buildingFloors = useMemo(
    () => floors.filter((f) => f.buildingId === activeBuilding?.id),
    [floors, activeBuilding]
  );

  const activeFloor = useMemo(() => {
    if (selectedFloorId) {
      const found = buildingFloors.find((f) => f.id === selectedFloorId);
      if (found) return found;
    }
    return buildingFloors[0];
  }, [buildingFloors, selectedFloorId]);

  const floorRooms = useMemo(
    () =>
      rooms.filter(
        (r) =>
          r.buildingId === activeBuilding?.id &&
          (!activeFloor || r.floorId === activeFloor.id)
      ),
    [rooms, activeBuilding, activeFloor]
  );

  const navFrom = locations.find((l) => l.id === navFromId);
  const navTo = locations.find((l) => l.id === navToId);

  const navGuidance = useMemo(() => {
    if (!navFrom || !navTo) return null;
    const dx = navTo.mapX - navFrom.mapX;
    const dy = navTo.mapY - navFrom.mapY;
    const approxMeters = Math.round(Math.hypot(dx, dy) * 3.8);
    const dirNS = dy < -4 ? 'North' : dy > 4 ? 'South' : '';
    const dirEW = dx > 4 ? 'East' : dx < -4 ? 'West' : '';
    const bearing = [dirNS, dirEW].filter(Boolean).join('-') || 'Adjacent zone';
    return {
      approxMeters,
      walkMinutes: Math.max(1, Math.round(approxMeters / 65)),
      bearing,
    };
  }, [navFrom, navTo]);

  const handleTriggerAction = (
    target: 'sos' | 'incidents' | 'medical' | 'hostel',
    bldId?: string
  ) => {
    if (bldId) setPrefilledBuildingId(bldId);
    setRoute(user ? target : 'auth');
  };

  return (
    <div className="space-y-6">
      {/* Sample Notice Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Sample Layout Notice:</strong> Campus blocks, room positions, and emergency exits are clearly labeled sample coordinates until verified NIET Greater Noida blueprints are uploaded by your Campus Administrator.
          </span>
        </div>
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => setRoute('admin')}
            className="font-semibold underline hover:text-amber-800"
          >
            Upload Floor Plans in Admin
          </button>
        )}
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search labs, exits, medical bay, library, hostels..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEmergencyOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                emergencyOnly
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Highlight Emergency Points
            </button>

            <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
                className="p-2 text-slate-600 hover:text-[#0B192C] dark:text-slate-300"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                className="p-2 text-slate-600 hover:text-[#0B192C] dark:text-slate-300"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategoryFilter(opt.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                categoryFilter === opt.id
                  ? 'bg-[#0B192C] text-white dark:bg-blue-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Interactive Campus Map + Details Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Vector Campus Map */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-[#0B192C] dark:text-white">
              NIET Greater Noida Interactive Campus Grid (Sample Layout)
            </span>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <Shield className="h-3.5 w-3.5 text-blue-600" /> Security / Assembly
              </span>
              <span className="inline-flex items-center gap-1">
                <HeartPulse className="h-3.5 w-3.5 text-emerald-600" /> Medical
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-red-600" /> Fire / Exit
              </span>
            </div>
          </div>

          <div className="overflow-auto rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#070D19]">
            <div
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
                width: '100%',
                minWidth: '640px',
              }}
            >
              <svg
                viewBox="0 0 100 96"
                className="h-[440px] w-full select-none"
                role="img"
                aria-label="Interactive NIET Campus Map"
              >
                {/* Campus Roads & Pathways */}
                <defs>
                  <pattern id="campus-grid" width="5" height="5" patternUnits="userSpaceOnUse">
                    <path
                      d="M 5 0 L 0 0 0 5"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.06"
                      strokeWidth="0.2"
                    />
                  </pattern>
                </defs>
                <rect width="100" height="96" fill="url(#campus-grid)" className="text-slate-500" />
                <path
                  d="M 8 41 H 95 M 43 8 V 90 M 8 66 H 95"
                  stroke="#94A3B8"
                  strokeOpacity="0.4"
                  strokeWidth="1.8"
                  strokeDasharray="1.5 1"
                  fill="none"
                />
                <text x="8" y="39.5" fontSize="2.1" fill="#64748B" fontWeight="600">
                  Main Academic Spine Road (Sample)
                </text>
                <text x="8" y="64.5" fontSize="2.1" fill="#64748B" fontWeight="600">
                  Hostel &amp; Assembly Perimeter Path (Sample)
                </text>

                {/* Navigation route line if selected */}
                {navFrom && navTo && navFrom.id !== navTo.id && (
                  <line
                    x1={navFrom.mapX}
                    y1={navFrom.mapY}
                    x2={navTo.mapX}
                    y2={navTo.mapY}
                    stroke="#2563EB"
                    strokeWidth="0.9"
                    strokeDasharray="1.4 1"
                  />
                )}

                {/* Buildings */}
                {buildings.map((b) => {
                  const isSel = activeBuilding?.id === b.id;
                  return (
                    <g
                      key={b.id}
                      onClick={() => {
                        setSelectedBuildingId(b.id);
                        setSelectedFloorId('');
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={b.mapX}
                        y={b.mapY}
                        width={b.width}
                        height={b.height}
                        rx="1.6"
                        fill={isSel ? '#1E3A8A' : '#0B192C'}
                        fillOpacity={isSel ? 0.94 : 0.84}
                        stroke={isSel ? '#60A5FA' : '#334155'}
                        strokeWidth={isSel ? '0.8' : '0.4'}
                      />
                      <text
                        x={b.mapX + 1.6}
                        y={b.mapY + 4.4}
                        fontSize="2.5"
                        fontWeight="700"
                        fill="#FFFFFF"
                      >
                        {b.code}
                      </text>
                      <text
                        x={b.mapX + 1.6}
                        y={b.mapY + 7.4}
                        fontSize="1.9"
                        fill="#CBD5E1"
                      >
                        {b.category}
                      </text>
                      <text
                        x={b.mapX + 1.6}
                        y={b.mapY + b.height - 2}
                        fontSize="1.6"
                        fill={b.verifiedByAdmin ? '#86EFAC' : '#FDE68A'}
                      >
                        {b.verifiedByAdmin ? 'Verified' : 'Sample Layout'}
                      </text>
                    </g>
                  );
                })}

                {/* Interactive Campus Location Markers */}
                {filteredLocations.map((loc) => {
                  const color = getCategoryColor(loc.category, loc.isEmergencyPoint);
                  const isSel = selectedLocation?.id === loc.id;
                  return (
                    <g
                      key={loc.id}
                      onClick={() => {
                        setSelectedLocation(loc);
                        setSelectedBuildingId(loc.buildingId);
                      }}
                      className="cursor-pointer"
                    >
                      {loc.isEmergencyPoint && (
                        <circle
                          cx={loc.mapX}
                          cy={loc.mapY}
                          r="2.9"
                          fill={color}
                          fillOpacity="0.22"
                        />
                      )}
                      <circle
                        cx={loc.mapX}
                        cy={loc.mapY}
                        r={isSel ? '2.1' : '1.6'}
                        fill={color}
                        stroke="#FFFFFF"
                        strokeWidth="0.55"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Walking Navigation Assistant */}
          <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 sm:col-span-3">
              <Navigation className="h-4 w-4 shrink-0 text-blue-600" />
              <span className="text-xs font-semibold text-[#0B192C] dark:text-white">
                Campus Route Helper
              </span>
            </div>
            <div className="sm:col-span-3">
              <select
                value={navFromId}
                onChange={(e) => setNavFromId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    From: {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                value={navToId}
                onChange={(e) => setNavToId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    To: {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center text-xs text-slate-600 sm:col-span-3 dark:text-slate-300">
              {navGuidance ? (
                <span className="font-mono tabular-nums">
                  ~{navGuidance.approxMeters}m · {navGuidance.walkMinutes} min ({navGuidance.bearing})
                </span>
              ) : (
                <span>Select 2 points</span>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel: Selected Building / Indoor Floor Plan + Location Directory */}
        <div className="space-y-5 lg:col-span-4">
          {activeBuilding && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {activeBuilding.code} · {activeBuilding.verifiedByAdmin ? 'Verified' : 'Sample Layout'}
                  </p>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-[#0B192C] dark:text-white">
                    {activeBuilding.name}
                  </h3>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {activeBuilding.description}
              </p>

              {/* Indoor Floor Switcher */}
              <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-blue-600" />
                    Indoor Floor Plan
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {buildingFloors.map((flr) => (
                    <button
                      key={flr.id}
                      type="button"
                      onClick={() => setSelectedFloorId(flr.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        activeFloor?.id === flr.id
                          ? 'bg-[#0B192C] text-white dark:bg-blue-600'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {flr.label}
                    </button>
                  ))}
                </div>

                {/* Floor Plan Visual (Uploaded by Admin or Clean Sample Schematic) */}
                {activeFloor?.floorPlanImageUrl ? (
                  <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                    <img
                      src={activeFloor.floorPlanImageUrl}
                      alt={`${activeBuilding.name} ${activeFloor.label} floor plan`}
                      referrerPolicy="no-referrer"
                      className="max-h-48 w-full object-contain bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Indoor Room Markers ({floorRooms.length}) · Sample Layout
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {floorRooms.length === 0 ? (
                        <p className="text-xs text-slate-500">No rooms configured on this floor yet.</p>
                      ) : (
                        floorRooms.map((rm) => (
                          <div
                            key={rm.id}
                            className="flex items-center justify-between rounded bg-white px-2.5 py-1.5 text-xs border border-slate-200 dark:bg-slate-950 dark:border-slate-800"
                          >
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {rm.name}
                            </span>
                            <span className="text-[11px] text-slate-500">{rm.roomType}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleTriggerAction('sos', activeBuilding.id)}
                  className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Trigger SOS Here
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerAction('incidents', activeBuilding.id)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Report Hazard
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerAction('medical', activeBuilding.id)}
                  className="rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
                >
                  Medical Help Here
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerAction('hostel', activeBuilding.id)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Visitor / Hostel Info
                </button>
              </div>
            </div>
          )}

          {/* Selected Marker Detail or Filtered Directory */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#0B192C] dark:text-white">
              <Compass className="h-4 w-4 text-blue-600" />
              Matching Campus Locations ({filteredLocations.length})
            </h3>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {filteredLocations.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    setSelectedLocation(loc);
                    setSelectedBuildingId(loc.buildingId);
                  }}
                  className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                    selectedLocation?.id === loc.id
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0B192C] dark:text-white">
                      {loc.name}
                    </span>
                    {loc.category === 'drinking_water' && (
                      <Droplets className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    )}
                    {loc.isEmergencyPoint && (
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {loc.floorLabel} · {loc.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
