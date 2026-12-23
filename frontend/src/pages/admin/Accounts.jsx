import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Users, UserCog, Headset, Plus, Search, KeyRound, Copy, Check, Power, Loader2 } from 'lucide-react';
import { accountsService } from '../../services/receptionist';
import { adminService } from '../../services/admin';
import { useRealtimeEvents } from '../../lib/realtime';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { Button } from '../../components/ui/button';
import { MacSelect } from '../../components/ui/select';
import { DatePicker } from '../../components/ui/date-picker';
import { toast } from '../../components/ui/toast-store';
import { cn } from '../../lib/utils';

const TABS = [
  { key: 'patients', label: 'Patients', icon: Users },
  { key: 'doctors', label: 'Doctors', icon: UserCog },
  { key: 'receptionists', label: 'Receptionists', icon: Headset },
];

export default function AdminAccounts({ defaultTab = 'patients' }) {
  const [tab, setTab] = useState(defaultTab);
  const [data, setData] = useState({ patients: [], doctors: [], receptionists: [] });
  const [appointments, setAppointments] = useState([]);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [credsResult, setCredsResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [selected, setSelected] = useState(null);

  const [form, setForm] = useState({ name: '', phone: '', department: 'Cardiology', specialization: '', room: 'Room 201', dateOfBirth: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [res, apts] = await Promise.all([
        accountsService.getAllAccounts(),
        adminService.getAppointments(),
      ]);
      setData(res);
      setAppointments(apts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useRealtimeEvents(['APPOINTMENT_CHANGED', 'APPOINTMENT_UPDATED'], () => {
    adminService.getAppointments().then(setAppointments).catch(() => {});
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      let res;
      if (tab === 'patients') {
        res = await accountsService.registerPatient(form);
      } else if (tab === 'doctors') {
        res = await accountsService.createDoctor(form);
      } else {
        res = await accountsService.createReceptionist(form);
      }
      setCredsResult(res);
      setForm({ name: '', phone: '', department: 'Cardiology', specialization: '', room: 'Room 201', dateOfBirth: '' });
      toast.success(`Account created: ${res.loginId}`);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to create account');
    }
  };

  const handleResetPw = async (acct) => {
    try {
      const res = await accountsService.resetPassword(acct.userId);
      setCredsResult(res);
      setSelected(null);
      setCreateOpen(true);
      toast.success(`Password reset for ${res.loginId}`);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to reset password');
    }
  };

  const handleToggle = async (acct) => {
    try {
      const res = await accountsService.toggleAccountStatus(acct.userId);
      toast.success(`${acct.loginId} is now ${res.isActive ? 'Active' : 'Inactive'}`);
      setSelected(prev => prev ? { ...prev, isActive: res.isActive } : null);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to update status');
    }
  };

  const copyCreds = async () => {
    if (!credsResult) return;
    await navigator.clipboard?.writeText(`CarePulse Login\nID: ${credsResult.loginId}\nPassword: ${credsResult.tempPassword}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const doctorDeptMap = useMemo(() => {
    const m = new Map();
    for (const d of data.doctors || []) {
      m.set(String(d.doctorId ?? d.userId), d.department || 'General Medicine');
    }
    return m;
  }, [data.doctors]);

  const departments = useMemo(() => {
    const set = new Set();
    for (const d of data.doctors || []) if (d.department) set.add(d.department);
    return Array.from(set).sort();
  }, [data.doctors]);

  // Precompute per-patient departments & per-doctor stats
  const patientDeptsMap = useMemo(() => {
    const m = new Map();
    for (const a of appointments) {
      const key = String(a.patientId);
      const dept = doctorDeptMap.get(String(a.doctorId)) || 'General Medicine';
      if (!m.has(key)) m.set(key, new Set());
      m.get(key).add(dept);
    }
    return m;
  }, [appointments, doctorDeptMap]);

  const doctorStatsMap = useMemo(() => {
    const m = new Map();
    for (const a of appointments) {
      const key = String(a.doctorId);
      const entry = m.get(key) || { completed: 0, upcoming: 0, cancelled: 0, patients: new Set() };
      entry.patients.add(String(a.patientId));
      if (a.status === 'Completed') entry.completed += 1;
      else if (a.status === 'Upcoming') entry.upcoming += 1;
      else if (a.status === 'Cancelled') entry.cancelled += 1;
      m.set(key, entry);
    }
    return m;
  }, [appointments]);

  const list = data[tab] || [];
  const q = search.trim().toLowerCase();
  const filtered = list.filter(a => {
    const matchesSearch = !q || a.name.toLowerCase().includes(q) || a.loginId.toLowerCase().includes(q) || (a.phone || '').includes(q);
    if (!matchesSearch) return false;
    if (deptFilter === 'ALL') return true;
    if (tab === 'doctors') return a.department === deptFilter;
    if (tab === 'patients') {
      const depts = patientDeptsMap.get(String(a.patientId ?? a.userId));
      return depts ? depts.has(deptFilter) : false;
    }
    return true;
  });

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Full Access Control</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Accounts</h1>
            <p className="text-white/55 text-sm">Admin manages every Patient, Doctor, and Receptionist ID, status, and password reset.</p>
          </div>
          <Button className="rounded-full h-11 px-6 gap-2" onClick={() => { setCredsResult(null); setCreateOpen(true); }}>
            <Plus className="w-4 h-4" /> Add {tab === 'patients' ? 'Patient' : tab === 'doctors' ? 'Doctor' : 'Receptionist'}
          </Button>
        </header>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll">
            {TABS.map(t => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => { setTab(t.key); setSearch(''); setDeptFilter('ALL'); }}
                  className={cn(
                    'relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                    active ? 'text-neutral-950' : 'text-white/60 hover:text-white'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-acct-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-xl"
                    />
                  )}
                  <Icon className="w-4 h-4 relative z-10" />
                  <span className="relative z-10">{t.label} ({(data[t.key] || []).length})</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
            {tab !== 'receptionists' && (
              <MacSelect
                value={deptFilter}
                onChange={setDeptFilter}
                ariaLabel="Filter by cause or department"
                className="w-full sm:w-[205px]"
                options={[
                  { value: 'ALL', label: 'All Causes / Depts' },
                  ...departments.map(dept => {
                    const count = tab === 'doctors'
                      ? (data.doctors || []).filter(d => d.department === dept).length
                      : (data.patients || []).filter(p => patientDeptsMap.get(String(p.patientId ?? p.userId))?.has(dept)).length;
                    return { value: dept, label: `${dept} (${count})` };
                  }),
                ]}
              />
            )}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60 z-10 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, or phone..."
                className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
              />
            </div>
          </div>
        </div>

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`admin / accounts / ${tab}`} />
            <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} accounts</span>
          </div>
          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-accent" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">No matching accounts.</div>
          ) : (
            <div>
              {filtered.map((acct, idx) => {
                const dStat = tab === 'doctors' ? doctorStatsMap.get(String(acct.doctorId ?? acct.userId)) : null;
                const pDepts = tab === 'patients' ? Array.from(patientDeptsMap.get(String(acct.patientId ?? acct.userId)) || []) : [];
                return (
                <EditorialListRow
                  key={acct.userId}
                  index={idx}
                  title={acct.name}
                  subtitle={`${acct.loginId} · ${acct.phone || '—'}${acct.department ? ` · ${acct.department}` : pDepts.length ? ` · ${pDepts.join(', ')}` : ''}`}
                  onClick={() => setSelected(acct)}
                  delay={idx * 0.04}
                  action={
                    <div className="flex items-center gap-2">
                      {dStat && (
                        <StatusPill label={`${dStat.completed} ok · ${dStat.patients.size} pts`} tone="teal" />
                      )}
                      {acct.mustChangePassword && <StatusPill label="Temp PW" tone="amber" />}
                      <StatusPill label={acct.isActive ? 'Active' : 'Inactive'} tone={acct.isActive ? 'emerald' : 'red'} />
                    </div>
                  }
                />
                );
              })}
            </div>
          )}
        </div>

        {/* Account Inspector Drawer */}
        <SlideDrawer
          isOpen={!!selected}
          onClose={() => setSelected(null)}
          windowLabel={`admin / ${selected?.loginId || ''}`}
          title={selected?.name || ''}
          subtitle={selected ? `${selected.loginId} · ${selected.role.toUpperCase()}` : ''}
          footer={
            selected && (
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11 rounded-xl gap-2 border-white/15" onClick={() => handleResetPw(selected)}>
                  <KeyRound className="w-4 h-4" /> Reset Password
                </Button>
                <Button
                  variant="outline"
                  className={cn('flex-1 h-11 rounded-xl gap-2', selected.isActive ? 'text-red-400 border-red-500/30 hover:bg-red-500/10' : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10')}
                  onClick={() => handleToggle(selected)}
                >
                  <Power className="w-4 h-4" /> {selected.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            )
          }
        >
          {selected && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/50 mb-1">Login ID</p>
                <p className="font-mono text-teal-400 font-semibold">{selected.loginId}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/50 mb-1">Phone</p>
                <p className="font-mono">{selected.phone || '—'}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/50 mb-1">Status</p>
                <StatusPill label={selected.isActive ? 'Active' : 'Inactive'} tone={selected.isActive ? 'emerald' : 'red'} />
              </div>
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
                <p className="text-xs text-white/50 mb-1">Password State</p>
                <p className="text-xs">{selected.mustChangePassword ? 'Temp (change pending)' : 'Set by user/admin'}</p>
              </div>
            </div>
          )}
        </SlideDrawer>

        {/* Create Account / Credentials Result Drawer */}
        <SlideDrawer
          isOpen={createOpen}
          onClose={() => { setCreateOpen(false); setCredsResult(null); }}
          windowLabel={credsResult ? 'credentials / generated' : `create / ${tab}`}
          title={credsResult ? 'Account Credentials Ready' : `New ${tab === 'patients' ? 'Patient' : tab === 'doctors' ? 'Doctor' : 'Receptionist'}`}
          subtitle={credsResult ? 'Share securely — password can be changed in Profile.' : 'ID is auto-generated sequentially.'}
        >
          {credsResult ? (
            <div className="space-y-4">
              <div className="p-6 rounded-2xl bg-white/[0.04] border border-teal-500/30 space-y-4">
                <p className="text-lg font-display font-medium">{credsResult.name}</p>
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <p className="text-xs text-white/50">Login ID</p>
                    <p className="font-mono text-lg text-teal-400 font-semibold">{credsResult.loginId}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/50">Temporary Password</p>
                    <p className="font-mono text-lg text-white font-semibold">{credsResult.tempPassword}</p>
                  </div>
                </div>
              </div>
              <Button className="w-full h-11 rounded-xl gap-2" onClick={copyCreds}>
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy Credentials'}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Full Name *</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Mobile Number *</label>
                <input required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm font-mono" />
              </div>
              {tab === 'doctors' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/70">Department</label>
                    <MacSelect
                      value={form.department}
                      onChange={(val) => setForm({ ...form, department: val })}
                      options={['Cardiology', 'Neurology', 'Orthopedics', 'Dermatology', 'Pediatrics', 'ENT', 'Gynecology', 'General Medicine']}
                      ariaLabel="Department"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/70">Room</label>
                    <input value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm" />
                  </div>
                </>
              )}
              {tab === 'patients' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/70">Date of Birth</label>
                  <DatePicker
                    value={form.dateOfBirth}
                    onChange={(iso) => setForm({ ...form, dateOfBirth: iso })}
                    placeholder="Select date of birth"
                    ariaLabel="Date of Birth"
                  />
                </div>
              )}
              <Button type="submit" className="w-full h-12 rounded-xl mt-2">Create Account</Button>
            </form>
          )}
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
