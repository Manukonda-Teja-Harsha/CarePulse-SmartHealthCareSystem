import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { MacWindowDots } from './mac-row';

export function SlideDrawer({ isOpen, onClose, title, subtitle, windowLabel, children, footer }) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[96] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-lg h-full bg-[#111114]/95 backdrop-blur-2xl border-l border-white/[0.1] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 sm:px-7 pt-6 pb-5 border-b border-white/[0.08] shrink-0 space-y-4">
              <div className="flex items-center justify-between">
                <MacWindowDots label={windowLabel || 'inspector'} />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/70 hover:text-white flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <h2 className="text-2xl font-display font-medium text-white">{title}</h2>
                {subtitle && <p className="text-sm text-white/55 mt-0.5">{subtitle}</p>}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-5">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-5 sm:px-7 py-5 border-t border-white/[0.08] shrink-0 bg-black/20">
                {footer}
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
