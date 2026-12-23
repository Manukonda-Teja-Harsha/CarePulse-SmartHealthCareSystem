import { create } from 'zustand';
import { authService } from '../services/auth';
import { clearHttpCache } from '../services/http';
import { disconnectRealtime } from '../lib/realtime';

export const useAuthStore = create((set) => {
  const storedToken = localStorage.getItem('token');
  const storedUserRaw = localStorage.getItem('user');
  let initialUser = null;
  try {
    initialUser = storedUserRaw ? JSON.parse(storedUserRaw) : null;
  } catch {
    initialUser = null;
  }

  return {
    user: initialUser,
    token: storedToken,
    isAuthenticated: !!storedToken && !!initialUser,
    isLoading: false,
    isCheckingAuth: !!storedToken,
    error: null,

    clearError: () => set({ error: null }),

    initAuth: async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        set({ isCheckingAuth: false, isAuthenticated: false, user: null, token: null });
        return;
      }
      set({ isCheckingAuth: true });
      try {
        const user = await authService.getCurrentUser();
        localStorage.setItem('user', JSON.stringify(user));
        set({ user, token, isAuthenticated: true, isCheckingAuth: false, error: null });
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false, isCheckingAuth: false });
      }
    },

    login: async (identifier, password) => {
      set({ isLoading: true, error: null });
      try {
        const { token, user } = await authService.login({ identifier, password });
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        set({ user, token, isAuthenticated: true, isLoading: false, error: null });
        return user;
      } catch (err) {
        const message = err?.message || 'Login failed. Please check your ID and password.';
        set({ isLoading: false, error: message });
        throw err;
      }
    },

    completePasswordChange: async (payload) => {
      const updatedUser = await authService.changePassword(payload);
      set({ user: updatedUser });
      return updatedUser;
    },

    logout: async () => {
      set({ isLoading: true });
      try {
        await authService.logout();
      } finally {
        disconnectRealtime();
        clearHttpCache();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
      }
    },
  };
});
