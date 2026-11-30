import { useCallback, useEffect, useRef, useState } from 'react';
import type { Message } from '../types';

export type WsStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface UseWebSocketOptions {
  token: string | null;
  currentMatchId: string | null;
  onMessage?: (message: Message) => void;
  onError?: (error: string) => void;
}

const RAW_API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '');
const WS_BASE_URL = (
  import.meta.env.VITE_WS_URL || RAW_API_URL.replace(/^http/, 'ws')
).replace(/\/$/, '');
const RECONNECT_DELAY_MS = 2500;
const PING_INTERVAL_MS = 25000;

/**
 * Manages a real-time WebSocket connection to `${VITE_WS_URL}/ws?token=...`
 * with automatic 2.5s reconnect on close while authenticated and keepalive ping.
 */
export function useWebSocket({
  token,
  currentMatchId,
  onMessage,
  onError,
}: UseWebSocketOptions) {
  const [status, setStatus] = useState<WsStatus>(token ? 'connecting' : 'offline');
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);

  const currentMatchIdRef = useRef(currentMatchId);
  const onMessageRef = useRef(onMessage);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    currentMatchIdRef.current = currentMatchId;
  }, [currentMatchId]);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (!token) {
      setStatus('offline');
      return;
    }

    let isUnmounted = false;

    const clearTimers = () => {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };

    const connect = () => {
      if (isUnmounted) return;
      clearTimers();
      setStatus((prev) => (prev === 'offline' ? 'connecting' : prev));

      try {
        const url = `${WS_BASE_URL}/ws?token=${encodeURIComponent(token)}`;
        const socket = new WebSocket(url);
        wsRef.current = socket;

        socket.onopen = () => {
          if (isUnmounted) return;
          setStatus('connected');
          pingTimerRef.current = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, PING_INTERVAL_MS);
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (!data || typeof data !== 'object') return;

            if (data.type === 'message' && typeof data.id === 'string') {
              const incoming: Message = {
                id: data.id,
                match_id: data.match_id,
                sender_id: data.sender_id,
                content: data.content,
                created_at: data.created_at,
              };
              if (!currentMatchIdRef.current || incoming.match_id === currentMatchIdRef.current) {
                onMessageRef.current?.(incoming);
              }
            } else if (data.type === 'error' && typeof data.error === 'string') {
              onErrorRef.current?.(data.error);
            }
          } catch {
            // Ignore malformed frames
          }
        };

        socket.onclose = () => {
          if (isUnmounted) return;
          clearTimers();
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(connect, RECONNECT_DELAY_MS);
        };

        socket.onerror = () => {
          socket.close();
        };
      } catch {
        if (!isUnmounted) {
          clearTimers();
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(connect, RECONNECT_DELAY_MS);
        }
      }
    };

    connect();

    return () => {
      isUnmounted = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token]);

  const sendMessage = useCallback((matchId: string, content: string): boolean => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'message',
          match_id: matchId,
          content,
        })
      );
      return true;
    }
    return false;
  }, []);

  return { status, sendMessage };
}
