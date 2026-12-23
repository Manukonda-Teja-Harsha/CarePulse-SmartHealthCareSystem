import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, UserPlus, Printer, Copy, Check, Loader2 } from 'lucide-react';
import { accountsService } from '../../services/receptionist';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { Button } from '../../components/ui/button';
import { MacSelect } from '../../components/ui/select';
import { DatePicker } from '../../components/ui/date-picker';
import { toast } from '../../components/ui/toast-store';

export default function ReceptionistPatients() {
  const [searchParams] = useSearchParams();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(searchParams.get('new') === '1');
  const [slip, setSlip] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    dateOfBirth: '',
    gender: 'FEMALE',
    bloodGroup: 'O+',
    address: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const { patients: list } = await accountsService.getAllAccounts();
      setPatients(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await accountsService.registerPatient(form);
      setSlip(created);
      setForm({ name: '', phone: '', dateOfBirth: '', gender: 'FEMALE', bloodGroup: 'O+', address: '' });
      toast.success(`Patient registered as ${created.uhid}`, 'Hand over the welcome slip with initial password.');
      load();
    } catch (err) {
      toast.error(err?.message || 'Registration failed');
    } finally {
      setSaving(false);
    }
  };

  const copyCreds = async () => {
    if (!slip) return;
    await navigator.clipboard?.writeText(`CarePulse Login\nUHID: ${slip.uhid}\nInitial Password (Phone): ${slip.tempPassword}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const q = search.trim().toLowerCase();
  const filtered = patients.filter(p =>
    !q || p.name.toLowerCase().includes(q) || p.loginId.toLowerCase().includes(q) || p.phone.includes(q)
  );

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Front Desk Intake</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Patients</h1>
            <p className="text-white/55 text-sm">Auto-generates sequential UHID + phone number as temporary first-login password.</p>
          </div>
          <Button className="rounded-full h-11 px-6 gap-2" onClick={() => { setSlip(null); setDrawerOpen(true); }}>
            <UserPlus className="w-4 h-4" /> Register New Patient
          </Button>
        </header>

        <div className="relative max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60 z-10 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by UHID, name, or phone..."
            className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
          />
        </div>

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label="reception / patients" />
            <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} patients</span>
          </div>

          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-accent" /></div>
          ) : (
            <div>
              {filtered.map((p, idx) => (
                <EditorialListRow
                  key={p.userId}
                  index={idx}
                  title={p.name}
                  subtitle={`${p.loginId} · +91 ${p.phone} · ${p.age} yrs · ${p.bloodGroup}`}
                  delay={idx * 0.04}
                  action={
                    <StatusPill
                      label={p.mustChangePassword ? 'Temp Password' : 'Active'}
                      tone={p.mustChangePassword ? 'amber' : 'emerald'}
                    />
                  }
                />
              ))}
            </div>
          )}
        </div>

        <SlideDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          windowLabel="intake / new-patient"
          title={slip ? 'Patient Welcome Slip' : 'Register New Patient'}
          subtitle={slip ? 'Share these credentials with the patient.' : 'System auto-generates UHID & initial password.'}
        >
          {slip ? (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl bg-white/[0.04] border border-teal-500/30 space-y-4">
                <div>
                  <p className="text-xs text-white/50">Patient Name</p>
                  <p className="text-xl font-display font-medium">{slip.name}</p>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <p className="text-xs text-white/50">Login ID (UHID)</p>
                    <p className="font-mono text-lg text-teal-400 font-semibold">{slip.uhid}</p>
                  </div>
                  <div>
                    <p className="text-xs text-white/50">Initial Password</p>
                    <p className="font-mono text-lg text-white font-semibold">{slip.tempPassword}</p>
                  </div>
                </div>
                <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                  Patient will be prompted to set their own permanent password on first login.
                </p>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1 h-11 rounded-xl gap-2 border-white/15" onClick={copyCreds}>
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button className="flex-1 h-11 rounded-xl gap-2" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" /> Print Slip
                </Button>
              </div>
              <Button variant="outline" className="w-full h-11 rounded-xl border-white/15" onClick={() => setSlip(null)}>
                Register Another Patient
              </Button>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Full Name *</label>
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ramesh Kumar" className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Mobile Number (10 digits — becomes temp password) *</label>
                <input required value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm font-mono focus:outline-none focus:border-accent" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/70">Date of Birth</label>
                  <DatePicker
                    value={form.dateOfBirth}
                    onChange={(iso) => setForm({ ...form, dateOfBirth: iso })}
                    placeholder="Select DOB"
                    ariaLabel="Date of Birth"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-white/70">Blood Group</label>
                  <MacSelect
                    value={form.bloodGroup}
                    onChange={(val) => setForm({ ...form, bloodGroup: val })}
                    ariaLabel="Blood Group"
                    options={['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Gender</label>
                <MacSelect
                  value={form.gender}
                  onChange={(val) => setForm({ ...form, gender: val })}
                  ariaLabel="Gender"
                  options={[
                    { value: 'FEMALE', label: 'Female' },
                    { value: 'MALE', label: 'Male' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Address</label>
                <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="City / Area" className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent" />
              </div>
              <Button type="submit" disabled={saving} className="w-full h-12 rounded-xl mt-2">
                {saving ? 'Generating UHID...' : 'Create Patient & Generate UHID'}
              </Button>
            </form>
          )}
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
