import { http } from './http';

/**
 * Auth Service — backed by Spring Security + Stateless JWT + BCrypt on TiDB Cloud.
 */
export const authService = {
  async login({ identifier, email, password }) {
    const data = await http.post(
      '/auth/login',
      { identifier: identifier ?? email, password },
      { auth: false }
    );
    return { token: data.token, user: data.user };
  },

  async changePassword({ currentPassword, newPassword }) {
    const updated = await http.post('/auth/change-password', {
      currentPassword: currentPassword || '',
      newPassword,
    });
    localStorage.setItem('user', JSON.stringify(updated));
    return updated;
  },

  async getCurrentUser() {
    return http.get('/auth/me');
  },

  async logout() {
    // Stateless JWT — token removed client-side in auth store
  },
};
