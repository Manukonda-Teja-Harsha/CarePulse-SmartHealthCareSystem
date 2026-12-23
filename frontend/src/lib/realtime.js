// ─────────────────────────────────────────────────────────────────────────────
// CarePulse Real-Time Event Bus (Spring Boot SSE + multi-tab BroadcastChannel)
// Receives live events from GET /api/v1/events across devices & networks.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef } from 'react';
import { API_BASE_URL, getStoredToken, clearHttpCache } from '../services/http';

const CHANNEL_NAME = 'carepulse-realtime-v1';
const STORAGE_PING_KEY = 'carepulse-realtime-ping';
const SSE_EVENTS = [
  'APPOINTMENT_CHANGED',
  'QUEUE_UPDATED',
  'CALL_NEXT_SIGNAL',
  'PRESCRIPTION_CREATED',
  'RX_DISPENSED',
  'INVOICE_PAID',
  'DOCTOR_STATUS_CHANGED',
  'NOTIFICATION_CREATED',
  'WEBRTC_SIGNAL',
];

let channel = null;
let eventSource = null;
let activeSseToken = '';
const localListeners = new Set();

function emitLocal(msg) {
  localListeners.forEach((fn) => fn(msg));
}

function getChannel() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (e) => {
      if (e.data?.type) emitLocal(e.data);
    };
  }
  return channel;
}

function ensureSseConnected() {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  const token = getStoredToken();
  if (!token) {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
      activeSseToken = '';
    }
    return;
  }
  if (eventSource && activeSseToken === token) return;
  if (eventSource) eventSource.close();

  activeSseToken = token;
  eventSource = new EventSource(`${API_BASE_URL}/events?token=${encodeURIComponent(token)}`);

  SSE_EVENTS.forEach((evName) => {
    eventSource.addEventListener(evName, (e) => {
      let payload = {};
      try {
        payload = e.data ? JSON.parse(e.data) : {};
      } catch {
        payload = {};
      }
      // Server pushed a real change — invalidate client GET cache so listeners see fresh records
      clearHttpCache();
      // Map backend SSE names to existing frontend listener aliases too
      emitLocal({ type: evName, payload, at: Date.now(), fromServer: true });
      if (evName === 'APPOINTMENT_CHANGED') emitLocal({ type: 'APPOINTMENT_UPDATED', payload, at: Date.now(), fromServer: true });
      if (evName === 'RX_DISPENSED') emitLocal({ type: 'PHARMACY_DISPENSED', payload, at: Date.now(), fromServer: true });
      if (evName === 'CALL_NEXT_SIGNAL') emitLocal({ type: 'RECEPTION_SIGNAL', payload, at: Date.now(), fromServer: true });
    });
  });

  eventSource.onerror = () => {
    // Browser EventSource auto-reconnects when backend restarts
  };
}

export function disconnectRealtime() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
    activeSseToken = '';
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_PING_KEY || !e.newValue) return;
    try {
      const msg = JSON.parse(e.newValue);
      if (msg?.type) emitLocal(msg);
    } catch {
      // ignore malformed ping
    }
  });
}

export function publishEvent(type, payload = {}) {
  const msg = { type, payload, at: Date.now() };
  emitLocal(msg);
  const ch = getChannel();
  if (ch) {
    try {
      ch.postMessage(msg);
    } catch {
      // ignore closed channel
    }
  }
  try {
    localStorage.setItem(STORAGE_PING_KEY, JSON.stringify(msg));
  } catch {
    // ignore quota
  }
}

export function useRealtimeEvents(types, handler) {
  const handlerRef = useRef(handler);
  const key = Array.isArray(types) ? types.join(',') : String(types || '*');

  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    getChannel();
    ensureSseConnected();
    const allow = key === '*' ? null : new Set(key.split(',').filter(Boolean));
    const listener = (msg) => {
      if (!allow || allow.has(msg.type)) {
        handlerRef.current?.(msg);
      }
    };
    localListeners.add(listener);
    return () => {
      localListeners.delete(listener);
    };
  }, [key]);
}
