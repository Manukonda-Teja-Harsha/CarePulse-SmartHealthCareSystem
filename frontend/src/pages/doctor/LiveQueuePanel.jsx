import { useEffect, useState } from 'react';
import { BellRing, RotateCcw, Loader2, UserCheck, Megaphone } from 'lucide-react';
import { queueService } from '../../services/queue';
import { http } from '../../services/http';
import { useRealtimeEvents } from '../../lib/realtime';
import { DoctorStatusControl } from '../../components/clinic/DoctorStatusControl';
import { Button } from '../../components/ui/button';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { toast } from '../../components/ui/toast-store';

export default function LiveQueuePanel() {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);
  const [signaling, setSignaling] = useState(false);
  const [clinicStatus, setClinicStatus] = useState('ON_TIME');
  const [doctorRoom, setDoctorRoom] = useState('OPD Room');

  const loadQueue = async () => {
    setLoading(true);
    try {
      const [data, docs] = await Promise.all([
        queueService.getDoctorQueue(),
        http.get('/doctors', { auth: false }).catch(() => []),
      ]);
      setTokens(data);
      const myDocId = data[0]?.doctorId;
      const myDoc = myDocId && Array.isArray(docs) ? docs.find(d => String(d.id) === String(myDocId)) : null;
      if (myDoc?.clinicStatus) setClinicStatus(myDoc.clinicStatus);
      if (data[0]?.room || myDoc?.room) setDoctorRoom(data[0]?.room || myDoc.room);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  useRealtimeEvents(['QUEUE_UPDATED', 'DOCTOR_STATUS_CHANGED'], (msg) => {
    if (msg.type === 'DOCTOR_STATUS_CHANGED' && msg.payload?.clinicStatus) {
      setClinicStatus(msg.payload.clinicStatus);
    }
    queueService.getDoctorQueue().then(setTokens);
  });

  const handleSignalReception = async () => {
    setSignaling(true);
    try {
      const sig = await queueService.signalReceptionNext();
      toast.success(
        'Signal sent to Reception',
        sig.nextToken ? `Asked Reception to send Token #${sig.nextToken} (${sig.nextPatientName}) to ${sig.room}.` : `Reception notified: ${sig.room} is ready.`
      );
    } finally {
      setSignaling(false);
    }
  };

  const handleCallNext = async () => {
    setAdvancing(true);
    try {
      const updated = await queueService.callNextPatient();
      setTokens(updated);
      const nowServing = updated.find(t => t.status === 'IN_ROOM');
      if (nowServing) {
        toast.success(`Now serving Token #${nowServing.tokenNumber}`, `${nowServing.patientName} called to ${nowServing.room}.`);
      } else {
        toast.success('Queue complete', 'All patients in the queue have been seen.');
      }
    } finally {
      setAdvancing(false);
    }
  };

  const handleReset = async () => {
    const updated = await queueService.resetDemoQueue();
    setTokens(updated);
    toast.info('Demo OPD queue reset.');
  };

  const current = tokens.find(t => t.status === 'IN_ROOM');
  const waitingCount = tokens.filter(t => t.status === 'WAITING').length;
  const doneCount = tokens.filter(t => t.status === 'DONE').length;

  return (
    <div className="px-6 md:px-10 lg:px-14 py-8 max-w-6xl space-y-7">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">Live OPD Queue</h1>
          <p className="text-sm text-white/55">Advance room tokens in real time — patient wait times update automatically.</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" className="rounded-full h-11 px-4 gap-2 border-white/15" onClick={handleReset}>
            <RotateCcw className="w-4 h-4" /> Reset Demo
          </Button>
          <Button
            variant="outline"
            className="rounded-full h-11 px-5 gap-2 border-amber-400/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:text-amber-200"
            onClick={handleSignalReception}
            disabled={signaling}
          >
            <Megaphone className="w-4 h-4" /> {signaling ? 'Signaling...' : 'Signal Reception: Send Next'}
          </Button>
          <Button className="rounded-full h-11 px-6 gap-2" onClick={handleCallNext} disabled={advancing}>
            <BellRing className="w-4 h-4" /> {waitingCount > 0 || current ? 'Call Next Patient' : 'Queue Complete'}
          </Button>
        </div>
      </div>

      <DoctorStatusControl
        currentStatus={clinicStatus}
        onUpdated={(u) => u?.clinicStatus && setClinicStatus(u.clinicStatus)}
      />

      {/* Live Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="mac-surface rounded-[2rem] p-6">
          <p className="text-xs text-white/55 mb-1">Now Serving</p>
          <p className="text-4xl font-display font-medium tabular-nums text-teal-400">
            {current ? `#${current.tokenNumber}` : '—'}
          </p>
          <p className="text-xs text-white/60 mt-1 truncate">{current ? `${current.patientName} · ${current.room}` : 'No active patient'}</p>
        </div>
        <div className="mac-surface rounded-[2rem] p-6">
          <p className="text-xs text-white/55 mb-1">Waiting</p>
          <p className="text-4xl font-display font-medium tabular-nums text-white">{waitingCount}</p>
          <p className="text-xs text-amber-300 mt-1 tabular-nums">~{waitingCount * 6} min remaining</p>
        </div>
        <div className="mac-surface rounded-[2rem] p-6">
          <p className="text-xs text-white/55 mb-1">Completed Today</p>
          <p className="text-4xl font-display font-medium tabular-nums text-emerald-400">{doneCount}</p>
          <p className="text-xs text-white/55 mt-1 inline-flex items-center gap-1"><UserCheck className="w-3.5 h-3.5" /> Consultations logged</p>
        </div>
      </div>

      {/* Queue Rows */}
      <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <MacWindowDots label={`opd / ${doctorRoom.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
          <span className="text-xs font-mono text-white/45 tabular-nums">{tokens.length} tokens</span>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-accent" />
          </div>
        ) : (
          <div>
            {tokens.map((tok, idx) => (
              <EditorialListRow
                key={tok.id}
                index={`#${tok.tokenNumber}`}
                title={tok.patientName}
                subtitle={`${tok.visitType} · ${tok.room}`}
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
    </div>
  );
}
