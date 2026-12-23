import { useState } from 'react';
import { Save } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { PageTransition } from '../../components/ui/page-transition';
import { toast } from '../../components/ui/toast-store';

export default function AdminSettings() {
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [settings, setSettings] = useState({
    platformName: 'CarePulse Hospital',
    supportEmail: 'support@carepulse.in',
    maintenanceMode: false,
    sessionTimeout: '60',
    maxAppointmentsPerDay: '20',
  });

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      setIsSuccess(true);
      toast.success('Settings saved', 'Platform configuration has been updated.');
      setTimeout(() => setIsSuccess(false), 2000);
    }, 600);
  };

  const handleResetDemoData = () => {
    localStorage.removeItem('carepulse-his-db-v6');
    toast.success('Data reset', 'Reloading default CarePulse dataset.');
    setTimeout(() => window.location.reload(), 600);
  };

  const toggle = (key) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-3xl">
        <div className="mb-10 flex flex-wrap justify-between items-end gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Administration</p>
            <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">Settings</h1>
            <p className="text-base text-muted-foreground">Configure CarePulse platform preferences.</p>
          </div>
          <Button className="gap-2 h-11 rounded-full px-6 min-w-[140px]" onClick={handleSave} isLoading={isSaving} isSuccess={isSuccess}>
            {!isSaving && !isSuccess && <><Save className="w-4 h-4" /> Save Changes</>}
            {isSaving && 'Saving...'}
            {isSuccess && 'Saved'}
          </Button>
        </div>

        <div className="space-y-6">
          <div className="mac-surface rounded-[2rem] p-8">
            <h3 className="text-xl font-display mb-6">General</h3>
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium">Hospital / Platform Name</label>
                <input
                  type="text"
                  value={settings.platformName}
                  onChange={e => setSettings(s => ({ ...s, platformName: e.target.value }))}
                  className="w-full h-11 bg-background border border-border rounded-xl px-4 text-sm focus:outline-none focus:border-accent"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Support Email</label>
                <input
                  type="email"
                  value={settings.supportEmail}
                  onChange={e => setSettings(s => ({ ...s, supportEmail: e.target.value }))}
                  className="w-full h-11 bg-background border border-border rounded-xl px-4 text-sm focus:outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Session Timeout (min)</label>
                  <input
                    type="number"
                    value={settings.sessionTimeout}
                    onChange={e => setSettings(s => ({ ...s, sessionTimeout: e.target.value }))}
                    className="w-full h-11 bg-background border border-border rounded-xl px-4 text-sm focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Appointments / Doctor</label>
                  <input
                    type="number"
                    value={settings.maxAppointmentsPerDay}
                    onChange={e => setSettings(s => ({ ...s, maxAppointmentsPerDay: e.target.value }))}
                    className="w-full h-11 bg-background border border-border rounded-xl px-4 text-sm focus:outline-none focus:border-accent"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mac-surface rounded-[2rem] p-8">
            <h3 className="text-xl font-display mb-4">Operations</h3>
            <div className="flex items-center justify-between py-2">
              <div>
                <div className="font-medium">Maintenance Mode</div>
                <div className="text-sm text-muted-foreground">Temporarily restrict non-admin access during updates</div>
              </div>
              <button
                type="button"
                onClick={() => toggle('maintenanceMode')}
                className={`relative w-14 h-7 rounded-full transition-colors duration-300 ${settings.maintenanceMode ? 'bg-accent' : 'bg-muted'}`}
              >
                <div className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow transition-transform duration-300 ${settings.maintenanceMode ? 'translate-x-7' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>

          <div className="mac-surface border-red-500/20 rounded-[2rem] p-8">
            <h3 className="text-xl font-display text-red-400 mb-4">Demo Data</h3>
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-medium">Reset Demo Database</div>
                <div className="text-sm text-muted-foreground">Restore all default Indian accounts, appointments, pharmacy orders, and INR invoices</div>
              </div>
              <Button
                variant="outline"
                className="border-red-500/40 text-red-400 hover:bg-red-500/10 rounded-full px-5 h-10 shrink-0"
                onClick={handleResetDemoData}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
