import { Shield, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { Button } from '../../components/ui/button';

export default function DoctorSettings() {
  const logout = useAuthStore(state => state.logout);

  return (
    <div className="p-6 md:p-12 lg:p-16 max-w-4xl">
      <div className="mb-12">
        <h1 className="text-5xl font-display font-medium tracking-tight mb-4">Settings</h1>
        <p className="text-xl text-muted-foreground">Manage your professional account.</p>
      </div>

      <div className="space-y-8">
        <div className="bg-card border border-border rounded-[2rem] p-8 md:p-10">
          <div className="flex items-center gap-4 mb-8 border-b border-border/50 pb-6">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center text-foreground">
              <Shield className="w-5 h-5" />
            </div>
            <h2 className="text-2xl font-display">Account</h2>
          </div>
          <div className="flex flex-col gap-4">
            <Button
              variant="outline"
              className="w-full md:w-auto self-start gap-2 h-12 border-red-500/20 text-red-500 hover:bg-red-500/10 hover:text-red-500"
              onClick={logout}
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
