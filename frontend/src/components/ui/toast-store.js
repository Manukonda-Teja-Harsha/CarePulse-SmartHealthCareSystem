import { create } from 'zustand';
export const useToastStore = create((set) => ({
    toasts: [],
    addToast: (toast) => {
        const id = Math.random().toString(36).substr(2, 9);
        set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
        setTimeout(() => {
            set((state) => ({ toasts: state.toasts.filter(t => t.id !== id) }));
        }, 4000);
    },
    removeToast: (id) => set((state) => ({ toasts: state.toasts.filter(t => t.id !== id) })),
}));
export const toast = {
    success: (message, description) => useToastStore.getState().addToast({ type: 'success', message, description }),
    error: (message, description) => useToastStore.getState().addToast({ type: 'error', message, description }),
    info: (message, description) => useToastStore.getState().addToast({ type: 'info', message, description }),
};
