import { http } from './http';

function hydrateNotification(n) {
  return {
    id: String(n.id),
    userId: n.userId,
    title: n.title,
    message: n.message,
    type: n.title?.toLowerCase().includes('dispensed') || n.title?.toLowerCase().includes('prescription')
      ? 'PHARMACY'
      : 'APPOINTMENT',
    read: Boolean(n.read),
    isRead: Boolean(n.read),
    createdAt: n.createdAt,
  };
}

export const notificationService = {
  async getNotifications() {
    const list = await http.get('/notifications');
    return Array.isArray(list) ? list.map(hydrateNotification) : [];
  },

  async markAsRead(id) {
    await http.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead() {
    await http.post('/notifications/read-all');
  },
};
