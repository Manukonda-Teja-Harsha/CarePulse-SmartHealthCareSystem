import { useState, useEffect } from 'react';
import { User, Mail, Phone, Calendar, Shield, Save, Stethoscope, Building, Lock, Loader2, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { Button } from '../../components/ui/button';
import { DatePicker } from '../../components/ui/date-picker';
import { toast } from '../../components/ui/toast-store';
import { PageTransition } from '../../components/ui/page-transition';
import { MacWindowDots } from '../../components/ui/mac-row';
import { patientService } from '../../services/patient';
import { doctorService } from '../../services/doctor';

export default function SharedProfile() {
  const user = useAuthStore(state => state.user);
  const completePasswordChange = useAuthStore(state => state.completePasswordChange);

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    dob: '',
    blood: '',
    specialty: '',
    hospital: '',
  });

  // Password Change state (available to ALL 4 roles: Patient, Receptionist, Doctor, Admin)
  const [pwForm, setPwForm] = useState({ current: '', next: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      if (!user) return;
      if (user.role === 'patient') {
        setIsLoading(true);
        try {
          const profile = await patientService.getProfile();
          setFormData(prev => ({
            ...prev,
            name: profile.name || user.name || '',
            email: profile.email || user.email || '',
            phone: profile.phone || user.phone || '',
            dob: profile.dateOfBirth || '',
            blood: profile.bloodGroup || '',
          }));
        } finally {
          setIsLoading(false);
        }
      } else if (user.role === 'doctor') {
        setIsLoading(true);
        try {
          const doc = await doctorService.getProfile();
          setFormData(prev => ({
            ...prev,
            name: doc.name || user.name || '',
            email: doc.email || user.email || '',
            phone: doc.phone || user.phone || '',
            specialty: doc.specialization || doc.department || '',
            hospital: doc.hospital || '',
          }));
        } finally {
          setIsLoading(false);
        }
      } else {
        setFormData(prev => ({
          ...prev,
          name: user.name || '',
          email: user.email || '',
          phone: user.phone || '',
        }));
      }
    }
    loadProfile();
  }, [user]);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      if (user?.role === 'patient') {
        await patientService.updateProfile({
          name: formData.name,
          phone: formData.phone,
          dateOfBirth: formData.dob,
          bloodGroup: formData.blood,
        });
      }
      toast.success('Profile updated');
      setIsEditing(false);
    } catch (err) {
      toast.error(err?.message || 'Unable to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess(false);
    if (pwForm.next.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (pwForm.next !== pwForm.confirm) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await completePasswordChange({ currentPassword: pwForm.current, newPassword: pwForm.next });
      setPwForm({ current: '', next: '', confirm: '' });
      setPwSuccess(true);
      toast.success('Password changed successfully');
    } catch (err) {
      setPwError(err?.message || 'Unable to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-4xl space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Account</p>
            <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">Profile & Security</h1>
            <p className="text-white/55 text-sm">View your unique hospital ID, personal details, and update your password.</p>
          </div>
          {!isEditing ? (
            <Button variant="outline" className="rounded-full border-white/15" onClick={() => setIsEditing(true)}>
              Edit Profile
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>Cancel</Button>
              <Button className="rounded-full gap-2" onClick={handleSaveProfile} disabled={isSaving}>
                <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </header>

        {/* Identity Card */}
        {isLoading ? (
          <div className="mac-surface rounded-[2.25rem] p-16 flex flex-col items-center justify-center text-white/55 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-accent" />
            <p className="text-sm">Loading profile...</p>
          </div>
        ) : (
          <div className="group mac-surface rounded-[2.25rem] p-8 space-y-8">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <MacWindowDots label={`${user?.role || 'account'} / profile`} />
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/25">
                {user?.loginId || 'ID'}
              </span>
            </div>

            <div className="flex items-center gap-6">
              <div className="w-20 h-20 rounded-2xl bg-accent/15 text-accent flex items-center justify-center font-display text-3xl font-semibold shrink-0">
                {(formData.name || 'U').charAt(0)}
              </div>
              <div>
                <h2 className="text-2xl font-display font-medium">{formData.name}</h2>
                <p className="text-sm text-white/55 capitalize inline-flex items-center gap-1.5 mt-1">
                  <Shield className="w-3.5 h-3.5 text-teal-400" /> {user?.role} Account · <span className="font-mono text-white/80">{user?.loginId}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="text-xs text-white/50 flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> Full Name</label>
                {isEditing ? (
                  <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm" />
                ) : (
                  <p className="text-base font-medium">{formData.name || '—'}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/50 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Mobile Number</label>
                {isEditing ? (
                  <input value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm font-mono" />
                ) : (
                  <p className="text-base font-mono">{formData.phone || '—'}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/50 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email</label>
                <p className="text-base text-white/80">{formData.email || '—'}</p>
              </div>

              {user?.role === 'patient' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/50 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Date of Birth</label>
                    {isEditing ? (
                      <DatePicker
                        value={formData.dob}
                        onChange={(iso) => setFormData({ ...formData, dob: iso })}
                        placeholder="Select date of birth"
                        ariaLabel="Date of Birth"
                      />
                    ) : (
                      <p className="text-base">{formData.dob || 'Not specified'}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/50">Blood Group</label>
                    {isEditing ? (
                      <input value={formData.blood} onChange={e => setFormData({ ...formData, blood: e.target.value })} className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm" />
                    ) : (
                      <p className="text-base">{formData.blood || 'Not specified'}</p>
                    )}
                  </div>
                </>
              )}

              {user?.role === 'doctor' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/50 flex items-center gap-1.5"><Stethoscope className="w-3.5 h-3.5" /> Specialty</label>
                    <p className="text-base">{formData.specialty || '—'}</p>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/50 flex items-center gap-1.5"><Building className="w-3.5 h-3.5" /> Hospital</label>
                    <p className="text-base">{formData.hospital || '—'}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Change Password Card (All 4 roles) */}
        <form onSubmit={handleChangePassword} className="group mac-surface rounded-[2.25rem] p-8 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-white/10">
            <span className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl font-display font-medium">Change Password</h2>
              <p className="text-xs text-white/50">Update the password for <span className="font-mono text-white/75">{user?.loginId}</span></p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Current Password</label>
              <input
                type="password"
                required
                value={pwForm.current}
                onChange={e => setPwForm({ ...pwForm, current: e.target.value })}
                className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">New Password</label>
              <input
                type="password"
                required
                value={pwForm.next}
                onChange={e => setPwForm({ ...pwForm, next: e.target.value })}
                placeholder="Min 6 characters"
                className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Confirm New Password</label>
              <input
                type="password"
                required
                value={pwForm.confirm}
                onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })}
                className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {pwError && <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs">{pwError}</div>}
          {pwSuccess && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Password updated successfully.
            </div>
          )}

          <div>
            <Button type="submit" disabled={pwSaving} className="rounded-full h-11 px-6">
              {pwSaving ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </div>
    </PageTransition>
  );
}
