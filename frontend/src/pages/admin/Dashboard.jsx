import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, CheckCircle2, CalendarDays, Receipt, Pill, TrendingUp,
  ArrowRight, PieChart as PieIcon, Activity,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar, Legend,
} from 'recharts';
import { useAuthStore } from '../../store/auth';
import { PageTransition } from '../../components/ui/page-transition';
import { MacSelect } from '../../components/ui/select';
import { MacWindowDots } from '../../components/ui/mac-row';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { adminService } from '../../services/admin';
import { billingService } from '../../services/billing';
import { pharmacyService } from '../../services/pharmacy';
import { useRealtimeEvents } from '../../lib/realtime';
import { formatINR, cn } from '../../lib/utils';

const DEPT_COLORS = [
  '#14b8a6', // teal
  '#8b5cf6', // violet
  '#38bdf8', // sky
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#10b981', // emerald
  '#eab308', // yellow
  '#ec4899', // pink
];

const DARK_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(19, 19, 23, 0.96)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '14px',
  color: '#f5f5f5',
  fontSize: '12px',
  boxShadow: '0 20px 50px -15px rgba(0,0,0,0.8)',
};

export default function AdminOverview() {
  const user = useAuthStore(state => state.user);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [pendingRxCount, setPendingRxCount] = useState(0);
  const [pendingBilling, setPendingBilling] = useState(0);
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [docs, pats, apts, orders, invoices] = await Promise.all([
        adminService.getDoctors(),
        adminService.getPatients(),
        adminService.getAppointments(),
        pharmacyService.getOrders(),
        billingService.getAllInvoices(),
      ]);
      setDoctors(docs);
      setPatients(pats);
      setAppointments(apts);
      setPendingRxCount(orders.filter(o => o.status === 'Pending').length);
      setPendingBilling(
        invoices.filter(i => i.status === 'Pending').reduce((s, i) => s + Number(i.patientDue || 0), 0)
      );
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Failed to load admin analytics:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time SSE auto-refresh after every consultation, booking, or pharmacy update
  useRealtimeEvents(
    ['APPOINTMENT_CHANGED', 'APPOINTMENT_UPDATED', 'QUEUE_UPDATED', 'RX_DISPENSED', 'PHARMACY_DISPENSED', 'INVOICE_PAID'],
    () => {
      loadData();
    }
  );

  // Map doctorId -> department
  const doctorDeptMap = useMemo(() => {
    const m = new Map();
    for (const d of doctors) {
      m.set(String(d.doctorId ?? d.id), d.department || 'General Medicine');
    }
    return m;
  }, [doctors]);

  const departments = useMemo(() => {
    const set = new Set();
    for (const d of doctors) if (d.department) set.add(d.department);
    return Array.from(set).sort();
  }, [doctors]);

  // Filter appointments by selected cause/department
  const filteredAppointments = useMemo(() => {
    if (selectedDept === 'ALL') return appointments;
    return appointments.filter(a => (doctorDeptMap.get(String(a.doctorId)) || 'General Medicine') === selectedDept);
  }, [appointments, selectedDept, doctorDeptMap]);

  // Summary metrics
  const metrics = useMemo(() => {
    const completed = filteredAppointments.filter(a => a.status === 'Completed').length;
    const upcoming = filteredAppointments.filter(a => a.status === 'Upcoming').length;
    const cancelled = filteredAppointments.filter(a => a.status === 'Cancelled').length;
    const uniquePatients = new Set(filteredAppointments.map(a => String(a.patientId))).size;
    const denom = completed + cancelled;
    const successRate = denom > 0 ? Math.round((completed / denom) * 100) : completed > 0 ? 100 : 0;
    return { completed, upcoming, cancelled, uniquePatients, successRate, total: filteredAppointments.length };
  }, [filteredAppointments]);

  // Department distribution (for Pie/Donut chart — always shows hospital-wide breakdown)
  const deptDistribution = useMemo(() => {
    const map = new Map();
    for (const a of appointments) {
      const dept = doctorDeptMap.get(String(a.doctorId)) || 'General Medicine';
      const entry = map.get(dept) || { name: dept, value: 0, patients: new Set(), completed: 0 };
      entry.value += 1;
      entry.patients.add(String(a.patientId));
      if (a.status === 'Completed') entry.completed += 1;
      map.set(dept, entry);
    }
    return Array.from(map.values())
      .map(e => ({ name: e.name, value: e.value, uniquePatients: e.patients.size, completed: e.completed }))
      .sort((a, b) => b.value - a.value);
  }, [appointments, doctorDeptMap]);

  // Daily hospital visits trend (past 7 working days + next 7 days)
  const dailyTrend = useMemo(() => {
    const map = new Map();
    for (const a of filteredAppointments) {
      const iso = String(a.date || '').split('T')[0];
      if (!iso) continue;
      const entry = map.get(iso) || { iso, label: iso.slice(5), completed: 0, upcoming: 0, total: 0 };
      entry.total += 1;
      if (a.status === 'Completed') entry.completed += 1;
      else if (a.status === 'Upcoming') entry.upcoming += 1;
      map.set(iso, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.iso.localeCompare(b.iso));
  }, [filteredAppointments]);

  // Per-doctor statistics (successful series, upcoming, cancelled, unique patients held)
  const doctorStats = useMemo(() => {
    const filteredDocs = selectedDept === 'ALL'
      ? doctors
      : doctors.filter(d => d.department === selectedDept);

    return filteredDocs.map(d => {
      const docId = String(d.doctorId ?? d.id);
      const docApts = appointments.filter(a => String(a.doctorId) === docId);
      const completed = docApts.filter(a => a.status === 'Completed').length;
      const upcoming = docApts.filter(a => a.status === 'Upcoming').length;
      const cancelled = docApts.filter(a => a.status === 'Cancelled').length;
      const uniquePatients = new Set(docApts.map(a => String(a.patientId))).size;
      const successRate = completed + cancelled > 0 ? Math.round((completed / (completed + cancelled)) * 100) : 100;
      const shortName = d.name.replace(/^Dr\.\s*/, '').split(' ')[0];
      return {
        id: docId,
        loginId: d.loginId,
        name: d.name,
        shortName,
        department: d.department || 'General Medicine',
        completed,
        upcoming,
        cancelled,
        total: docApts.length,
        uniquePatients,
        successRate,
      };
    }).sort((a, b) => b.completed - a.completed);
  }, [doctors, appointments, selectedDept]);

  const activeDoctorDetail = useMemo(() => {
    if (!selectedDoctor) return null;
    return doctorStats.find(d => d.id === selectedDoctor.id) || selectedDoctor;
  }, [selectedDoctor, doctorStats]);

  const doctorPieData = useMemo(() => {
    if (!activeDoctorDetail) return [];
    return [
      { name: 'Successful', value: activeDoctorDetail.completed, color: '#10b981' },
      { name: 'Upcoming', value: activeDoctorDetail.upcoming, color: '#14b8a6' },
      { name: 'Cancelled', value: activeDoctorDetail.cancelled, color: '#ef4444' },
    ].filter(x => x.value > 0);
  }, [activeDoctorDetail]);

  const stats = [
    {
      label: selectedDept === 'ALL' ? 'Total Patients' : `${selectedDept} Patients`,
      val: selectedDept === 'ALL' ? patients.length : metrics.uniquePatients,
      icon: Users,
      note: selectedDept === 'ALL' ? `${metrics.uniquePatients} with visits` : 'Unique patients in cause',
      to: '/admin/accounts',
    },
    {
      label: 'Successful Visits',
      val: metrics.completed,
      icon: CheckCircle2,
      note: `${metrics.successRate}% success rate`,
      to: '/admin/appointments',
    },
    {
      label: 'Upcoming Visits',
      val: metrics.upcoming,
      icon: CalendarDays,
      note: `${metrics.total} total visits`,
      to: '/admin/appointments',
    },
    {
      label: 'Pending Pharmacy',
      val: pendingRxCount,
      icon: Pill,
      note: `${formatINR(Math.round(pendingBilling))} due`,
      to: '/admin/pharmacy',
    },
  ];

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-12 py-10 max-w-7xl space-y-8">
        {/* Header + Live Sync + Cause/Department Filter */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">Administration</p>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live{lastUpdated ? ` · ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
              </span>
            </div>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">System Overview</h1>
            <p className="text-muted-foreground text-base">
              Welcome back, {user?.name}. Real-time hospital visits, cause analytics & doctor success rates.
            </p>
          </div>

          <div className="w-full sm:w-[240px] shrink-0">
            <label className="text-[11px] font-medium text-white/50 block mb-1.5 pl-1">Filter by Cause / Department</label>
            <MacSelect
              value={selectedDept}
              onChange={setSelectedDept}
              ariaLabel="Filter analytics by department"
              options={[
                { value: 'ALL', label: `All Departments (${appointments.length})` },
                ...deptDistribution.map(d => ({
                  value: d.name,
                  label: `${d.name} (${d.value})`,
                  sublabel: `${d.uniquePatients} patients · ${d.completed} completed`,
                })),
                ...departments
                  .filter(name => !deptDistribution.some(d => d.name === name))
                  .map(name => ({ value: name, label: `${name} (0)` })),
              ]}
            />
          </div>
        </header>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
          {stats.map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Link to={stat.to} className="block mac-surface mac-surface-hover p-6 rounded-[2rem] group">
                <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center mb-5 group-hover:bg-accent group-hover:text-white transition-colors">
                  <stat.icon className="w-5 h-5" />
                </div>
                <p className="text-muted-foreground text-xs font-medium mb-1 truncate">{stat.label}</p>
                <p className="text-4xl font-display font-medium tabular-nums">{stat.val}</p>
                <p className="text-xs text-accent mt-1">{stat.note}</p>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Row 1: Overall Daily Visits Trend + Cause/Department Pie Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 mac-surface rounded-[2rem] p-6 md:p-8">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-display font-medium">Hospital Patient Visits</h2>
                <p className="text-muted-foreground text-xs mt-0.5">
                  {selectedDept === 'ALL' ? 'All departments' : selectedDept} · Completed history & upcoming schedule
                </p>
              </div>
              <TrendingUp className="w-5 h-5 text-accent shrink-0" />
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cpCompleted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="cpUpcoming" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#d1d5db' }} />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Successful"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#cpCompleted)"
                    isAnimationActive
                  />
                  <Area
                    type="monotone"
                    dataKey="upcoming"
                    name="Upcoming"
                    stroke="#14b8a6"
                    strokeWidth={2.5}
                    fill="url(#cpUpcoming)"
                    isAnimationActive
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 mac-surface rounded-[2rem] p-6 md:p-8 flex flex-col">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-2xl font-display font-medium">Visits by Cause</h2>
                <p className="text-muted-foreground text-xs mt-0.5">Click a slice or row to filter the dashboard</p>
              </div>
              <PieIcon className="w-5 h-5 text-accent shrink-0" />
            </div>

            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={78}
                    paddingAngle={3}
                    onClick={(entry) => setSelectedDept(prev => (prev === entry.name ? 'ALL' : entry.name))}
                    className="cursor-pointer outline-none"
                    isAnimationActive
                  >
                    {deptDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={DEPT_COLORS[idx % DEPT_COLORS.length]}
                        opacity={selectedDept === 'ALL' || selectedDept === entry.name ? 1 : 0.3}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={DARK_TOOLTIP_STYLE}
                    formatter={(val, name, item) => [`${val} visits (${item.payload.uniquePatients} patients)`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
              {deptDistribution.map((entry, idx) => {
                const active = selectedDept === entry.name;
                return (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() => setSelectedDept(prev => (prev === entry.name ? 'ALL' : entry.name))}
                    className={cn(
                      'flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer text-left',
                      active
                        ? 'bg-white text-neutral-950 border-white font-semibold'
                        : 'bg-white/[0.03] border-white/[0.07] text-white/75 hover:bg-white/[0.08] hover:text-white'
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: DEPT_COLORS[idx % DEPT_COLORS.length] }}
                      />
                      <span className="truncate">{entry.name}</span>
                    </span>
                    <span className={cn('font-mono tabular-nums shrink-0', active ? 'text-neutral-950' : 'text-teal-300')}>
                      {entry.uniquePatients}p/{entry.value}v
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 2: Doctor Success Comparison BarChart */}
        <div className="mac-surface rounded-[2rem] p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-display font-medium">Doctor Success & Patient Load</h2>
              <p className="text-muted-foreground text-xs mt-0.5">
                Live successful vs. upcoming consultations per doctor — click any doctor card for their pie breakdown.
              </p>
            </div>
            <Link
              to="/admin/accounts"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors"
            >
              Manage Accounts <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={doctorStats} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="shortName" tick={{ fill: '#d1d5db', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed" name="Successful" fill="#10b981" radius={[8, 8, 0, 0]} isAnimationActive />
                <Bar dataKey="upcoming" name="Upcoming" fill="#14b8a6" radius={[8, 8, 0, 0]} isAnimationActive />
                <Bar dataKey="uniquePatients" name="Unique Patients" fill="#8b5cf6" radius={[8, 8, 0, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Interactive Per-Doctor Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {doctorStats.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedDoctor(doc)}
                className="p-4 rounded-2xl bg-white/[0.035] border border-white/[0.08] hover:border-teal-400/50 hover:bg-white/[0.06] transition-all text-left cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{doc.name}</p>
                    <p className="text-[11px] text-teal-400 truncate">{doc.department}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                    {doc.successRate}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-white/60 tabular-nums pt-2 border-t border-white/[0.07]">
                  <span><strong className="text-emerald-400">{doc.completed}</strong> ok</span>
                  <span><strong className="text-teal-300">{doc.upcoming}</strong> next</span>
                  <span><strong className="text-violet-300">{doc.uniquePatients}</strong> pts</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Quick Recent Appointments */}
        <div className="mac-surface rounded-[2rem] p-6 md:p-8 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`admin / recent-visits${selectedDept !== 'ALL' ? ` / ${selectedDept.toLowerCase()}` : ''}`} />
            <Link to="/admin/appointments" className="inline-flex items-center gap-1.5 text-xs text-teal-400 hover:underline">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredAppointments.slice(0, 6).map(apt => (
              <div key={apt.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.06]">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{apt.patientName}</p>
                  <p className="text-xs text-white/55 truncate">
                    {apt.doctorName} · {doctorDeptMap.get(String(apt.doctorId)) || 'General'} · {apt.date}
                  </p>
                </div>
                <span className={cn(
                  'text-[11px] font-medium px-2.5 py-1 rounded-full shrink-0',
                  apt.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-300' :
                  apt.status === 'Cancelled' ? 'bg-red-500/20 text-red-300' :
                  'bg-teal-500/20 text-teal-300'
                )}>
                  {apt.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Per-Doctor Pie Chart Inspector Drawer */}
        <SlideDrawer
          isOpen={!!activeDoctorDetail}
          onClose={() => setSelectedDoctor(null)}
          windowLabel={`analytics / ${activeDoctorDetail?.loginId || ''}`}
          title={activeDoctorDetail?.name || ''}
          subtitle={activeDoctorDetail ? `${activeDoctorDetail.department} · ${activeDoctorDetail.successRate}% Success Rate` : ''}
        >
          {activeDoctorDetail && (
            <div className="space-y-6">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={doctorPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={4}
                      isAnimationActive
                    >
                      {doctorPieData.map(item => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                  <p className="text-xs text-emerald-300/80 mb-1">Successful Visits</p>
                  <p className="text-3xl font-display font-medium text-emerald-300 tabular-nums">{activeDoctorDetail.completed}</p>
                </div>
                <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/25">
                  <p className="text-xs text-violet-300/80 mb-1">Unique Patients Held</p>
                  <p className="text-3xl font-display font-medium text-violet-300 tabular-nums">{activeDoctorDetail.uniquePatients}</p>
                </div>
                <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/25">
                  <p className="text-xs text-teal-300/80 mb-1">Upcoming Scheduled</p>
                  <p className="text-3xl font-display font-medium text-teal-300 tabular-nums">{activeDoctorDetail.upcoming}</p>
                </div>
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                  <p className="text-xs text-white/55 mb-1">Cancelled</p>
                  <p className="text-3xl font-display font-medium tabular-nums">{activeDoctorDetail.cancelled}</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-3 text-xs text-white/65">
                <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Updates automatically in real time after every completed consultation or booking.</span>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                <span className="text-white/50">Pending Billing (Hospital)</span>
                <span className="font-mono text-teal-300 inline-flex items-center gap-1">
                  <Receipt className="w-3.5 h-3.5" /> {formatINR(Math.round(pendingBilling))}
                </span>
              </div>
            </div>
          )}
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
