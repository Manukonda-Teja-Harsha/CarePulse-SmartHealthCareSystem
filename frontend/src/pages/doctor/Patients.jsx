import { useState, useEffect } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { doctorService } from '../../services/doctor';
import { toast } from '../../components/ui/toast-store';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';

export default function DoctorPatients() {
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function loadPatients() {
      setIsLoading(true);
      try {
        const data = await doctorService.getPatients();
        setPatients(data);
      } catch (err) {
        console.error('Failed to load doctor patients:', err);
        toast.error(err?.message || 'Unable to load patients');
      } finally {
        setIsLoading(false);
      }
    }
    loadPatients();
  }, []);

  const filtered = patients.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Directory</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight">Patients</h1>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/60 w-4 h-4 z-10 pointer-events-none" />
            <input
              type="text"
              placeholder="Search patients by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
          </div>
        </header>

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label="clinical / patients" />
            <span className="text-xs font-mono text-white/45">{filtered.length} records</span>
          </div>

          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-white/55 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-accent" />
              <p className="text-sm">Loading patients...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">
              No patients found matching "{searchTerm}".
            </div>
          ) : (
            <div>
              {filtered.map((patient, idx) => (
                <EditorialListRow
                  key={patient.id}
                  index={idx}
                  title={patient.name}
                  subtitle={`${patient.age} yrs · ${patient.gender} · Allergies: ${patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None'}`}
                  badge={patient.bloodGroup}
                  badgeClass="bg-red-500/15 text-red-300"
                  to={`/doctor/patients/${patient.id}`}
                  delay={idx * 0.05}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
