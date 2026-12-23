import { useEffect, useState } from 'react';
import { BellRing, Plus, Loader2, Megaphone, CheckCircle2 } from 'lucide-react';
import { accountsService } from '../../services/receptionist';
import { queueService } from '../../services/queue';
import { useRealtimeEvents } from '../../lib/realtime';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { Button } from '../../components/ui/button';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { MacSelect } from '../../components/ui/select';
import { DoctorStatusControl } from '../../components/clinic/DoctorStatusControl';
import { toast } from '../../components/ui/toast-store';

export default function ReceptionistQueue() {
  const [tokens, setTokens] = useState([]);
  const [signals, setSignals] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusDoctorId, setStatusDoctorId] = useState('all');
  const [form, setForm] = useState({ patientId: '', doctorId: '', visitType: 'In-Person · Walk-In' });

  const load = async () => {
    setLoading(true);
    try {
      const [accts, queueRows] = await Promise.all([
        accountsService.getAllAccounts(),
        queueService.getDoctorQueue(),
      ]);
      setPatients(accts.patients);
      const activeDocs = accts.doctors.filter(d => d.isActive);
      setDoctors(activeDocs);
      if (activeDocs[0]) {
        setForm(prev => (prev.doctorId ? prev : { ...prev, doctorId: String(activeDocs[0].doctorId) }));
      }
      setTokens(queueRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useRealtimeEvents(['QUEUE_UPDATED', 'RECEPTION_SIGNAL', 'CALL_NEXT_SIGNAL', 'RECEPTION_SIGNAL_CLEARED'], (msg) => {
    queueService.getDoctorQueue().then(setTokens).catch(() => {});
    if ((msg.type === 'RECEPTION_SIGNAL' || msg.type === 'CALL_NEXT_SIGNAL') && msg.payload) {
      const sig = { id: Date.now(), ...msg.payload };
      setSignals((prev) => [sig, ...prev.slice(0, 4)]);
      toast.info(`Doctor Signal: ${sig.room || 'OPD Room'}`, `${sig.doctorName || 'Doctor'} requested next patient.`);
    }
  });

  const selectedDoctor = doctors.find(d => String(d.doctorId) === String(statusDoctorId)) || null;
  const visibleTokens = statusDoctorId === 'all'
    ? tokens
    : tokens.filter(t => String(t.doctorId) === String(statusDoctorId));

  const handleDismissSignal = async (id) => {
    setSignals((prev) => prev.filter((s) => s.id !== id));
    await queueService.dismissReceptionSignal(id);
    toast.success('Patient dispatched to consultation room.');
  };

  const handleIssue = async (e) => {
    e.preventDefault();
    try {
      const tok = await accountsService.issueWalkInToken(form);
      toast.success(`Token #${tok.tokenNumber} issued`, `${tok.patientName} queued for ${tok.room}.`);
      setDrawerOpen(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to issue token');
    }
  };

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Walk-In Intake</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">OPD Queue</h1>
            <p className="text-white/55 text-sm">Issue live tokens for patients arriving at the reception desk.</p>
          </div>
          <Button className="rounded-full h-11 px-6 gap-2" onClick={() => setDrawerOpen(true)}>
            <Plus className="w-4 h-4" /> Issue Walk-In Token
          </Button>
        </header>

        {doctors.length > 0 && (
          <div className="mac-surface rounded-[1.75rem] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="w-full lg:w-[270px] shrink-0">
              <MacSelect
                size="sm"
                value={statusDoctorId}
                onChange={(val) => {
                  setStatusDoctorId(val);
                  if (val !== 'all') setForm(prev => ({ ...prev, doctorId: String(val) }));
                }}
                ariaLabel="Filter OPD queue by doctor"
                options={[
                  { value: 'all', label: 'All Doctors', sublabel: `${tokens.length} total tokens` },
                  ...doctors.map(d => {
                    const count = tokens.filter(t => String(t.doctorId) === String(d.doctorId)).length;
                    return {
                      value: String(d.doctorId),
                      label: d.name,
                      sublabel: `${d.department} · ${count} in queue`,
                    };
                  }),
                ]}
              />
            </div>
            {selectedDoctor ? (
              <DoctorStatusControl
                compact
                doctorId={Number(selectedDoctor.doctorId)}
                currentStatus={selectedDoctor.clinicStatus}
              />
            ) : (
              <p className="text-xs text-white/45 px-2">Select a doctor to filter their patients and update live clinic status.</p>
            )}
          </div>
        )}

        {/* Live Doctor Signals (Offline In-Person Queue) */}
        {signals.length > 0 && (
          <div className="space-y-3">
            {signals.map(sig => (
              <div
                key={sig.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-[1.75rem] bg-amber-500/15 border border-amber-400/40"
              >
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-xl bg-amber-500/25 text-amber-300 flex items-center justify-center shrink-0 animate-pulse">
                    <Megaphone className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider text-amber-300">Live Signal · {sig.room}</p>
                    <p className="text-sm font-semibold text-white mt-0.5">
                      {sig.doctorName} requests next patient{sig.nextToken ? `: Token #${sig.nextToken} (${sig.nextPatientName})` : ''}
                    </p>
                    <p className="text-xs text-white/60 mt-0.5">{new Date(sig.signaledAt || sig.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="rounded-full gap-1.5 bg-amber-400 text-neutral-950 hover:bg-amber-300 shrink-0"
                  onClick={() => handleDismissSignal(sig.id)}
                >
                  <CheckCircle2 className="w-4 h-4" /> Sent Next Patient
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={selectedDoctor ? `opd-queue / ${selectedDoctor.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : 'reception / opd-queue'} />
            <span className="text-xs font-mono text-white/45 tabular-nums">{visibleTokens.length} tokens</span>
          </div>
          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-accent" /></div>
          ) : visibleTokens.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">
              {selectedDoctor ? `No patients currently queued for ${selectedDoctor.name}.` : 'No patients in the OPD queue yet.'}
            </div>
          ) : (
            <div>
              {visibleTokens.map((tok, idx) => (
                <EditorialListRow
                  key={tok.id}
                  index={`#${tok.tokenNumber}`}
                  title={tok.patientName}
                  subtitle={`${tok.patientUhid ? `${tok.patientUhid} · ` : ''}${tok.doctorName ? `${tok.doctorName} · ` : ''}${tok.visitType} · ${tok.room}`}
                  delay={idx * 0.04}
                  action={
                    <StatusPill
                      label={tok.status === 'IN_ROOM' ? 'Now Serving' : tok.status === 'DONE' ? 'Completed' : 'Waiting'}
                      tone={tok.status === 'IN_ROOM' ? 'teal' : tok.status === 'DONE' ? 'emerald' : 'amber'}
                      pulse={tok.status === 'IN_ROOM'}
                    />
                  }
                />
              ))}
            </div>
          )}
        </div>

        <SlideDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} windowLabel="queue / issue-token" title="Issue OPD Token" subtitle="Add a patient to a doctor's live waiting room.">
          <form onSubmit={handleIssue} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Patient (UHID)</label>
              <MacSelect
                required
                value={form.patientId}
                onChange={(val) => setForm({ ...form, patientId: val })}
                placeholder="Select patient..."
                ariaLabel="Patient (UHID)"
                options={patients.map(p => ({ value: p.patientId, label: `${p.loginId} — ${p.name}` }))}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Doctor</label>
              <MacSelect
                required
                value={form.doctorId}
                onChange={(val) => setForm({ ...form, doctorId: val })}
                placeholder="Select doctor..."
                ariaLabel="Doctor"
                options={doctors.map(d => ({ value: d.doctorId, label: `${d.loginId} — ${d.name}`, sublabel: d.department }))}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Visit Type</label>
              <MacSelect
                value={form.visitType}
                onChange={(val) => setForm({ ...form, visitType: val })}
                ariaLabel="Visit Type"
                options={['In-Person · Walk-In', 'In-Person · Follow-up', 'Video · Teleconsult']}
              />
            </div>
            <Button type="submit" className="w-full h-12 rounded-xl gap-2 mt-2">
              <BellRing className="w-4 h-4" /> Issue Live Token
            </Button>
          </form>
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
