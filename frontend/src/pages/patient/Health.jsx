import { useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Heart, Activity, Moon } from 'lucide-react';
import { motion } from 'framer-motion';
import { PageTransition } from '../../components/ui/page-transition';
import { MacWindowDots } from '../../components/ui/mac-row';
import { cn } from '../../lib/utils';

const mockData = {
  Today: [
    { time: '00:00', hr: 62, bp: 110 }, { time: '04:00', hr: 58, bp: 108 },
    { time: '08:00', hr: 75, bp: 120 }, { time: '12:00', hr: 82, bp: 125 },
    { time: '16:00', hr: 78, bp: 122 }, { time: '20:00', hr: 70, bp: 118 },
  ],
  '7 Days': [
    { time: 'Mon', hr: 72, bp: 118 }, { time: 'Tue', hr: 70, bp: 115 },
    { time: 'Wed', hr: 74, bp: 120 }, { time: 'Thu', hr: 71, bp: 119 },
    { time: 'Fri', hr: 75, bp: 122 }, { time: 'Sat', hr: 68, bp: 112 },
    { time: 'Sun', hr: 69, bp: 114 },
  ],
};

export default function Health() {
  const [range, setRange] = useState('7 Days');

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Biometrics</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Health Monitoring</h1>
            <p className="text-white/55 text-base">Track your vital signs smoothly over time.</p>
          </div>
          <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit">
            {['Today', '7 Days'].map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  'relative px-5 py-2 rounded-xl text-sm font-medium transition-colors',
                  range === r ? 'text-neutral-950' : 'text-white/60 hover:text-white'
                )}
              >
                {range === r && (
                  <motion.span
                    layoutId="health-range-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-xl"
                  />
                )}
                <span className="relative z-10">{r}</span>
              </button>
            ))}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { label: 'Avg Heart Rate', value: '71', unit: 'bpm', icon: Heart, accent: 'text-teal-400' },
            { label: 'Avg Blood Pressure', value: '118/78', unit: 'mmHg', icon: Activity, accent: 'text-blue-400' },
            { label: 'Avg Sleep', value: '7.2', unit: 'hrs', icon: Moon, accent: 'text-indigo-400' },
          ].map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="group mac-surface mac-surface-hover rounded-[2rem] p-7"
            >
              <item.icon className={cn('w-7 h-7 mb-6', item.accent)} />
              <p className="text-sm text-white/55 mb-1">{item.label}</p>
              <h3 className="text-4xl font-display font-medium text-white">
                {item.value} <span className="text-lg text-white/45 font-normal">{item.unit}</span>
              </h3>
            </motion.div>
          ))}
        </div>

        <div className="group mac-surface rounded-[2.25rem] p-7 md:p-10 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`vitals / ${range.toLowerCase()}`} />
            <span className="text-xs font-mono text-white/45">HR & Systolic BP</span>
          </div>

          <div className="h-80 md:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart key={range} data={mockData[range]} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorHr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient id="colorBp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#60a5fa" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="time" stroke="#a1a1aa" axisLine={false} tickLine={false} />
                <YAxis stroke="#a1a1aa" axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#121214', borderColor: 'rgba(255,255,255,0.15)', borderRadius: '1rem', color: '#fff' }} />
                <Area
                  type="monotone"
                  dataKey="hr"
                  name="Heart Rate (BPM)"
                  stroke="#2dd4bf"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorHr)"
                  dot={{ r: 4, fill: '#2dd4bf', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#5eead4' }}
                  isAnimationActive={true}
                  animationDuration={950}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="bp"
                  name="Systolic BP"
                  stroke="#60a5fa"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorBp)"
                  dot={{ r: 4, fill: '#60a5fa', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#93c5fd' }}
                  isAnimationActive={true}
                  animationDuration={1100}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
