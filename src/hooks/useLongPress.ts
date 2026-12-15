import { useCallback, useRef } from 'react';
import type React from 'react';
import { triggerHaptic } from '../core/storage';

interface UseLongPressOptions {
  onLongPress: () => void;
  onTap?: () => void;
  delayMs?: number;
}

/**
 * Reliable 500ms long-press gesture for touch & mouse that cleanly separates
 * tap from hold and cancels if the finger scrolls/drags away.
 */
export function useLongPress({
  onLongPress,
  onTap,
  delayMs = 500,
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      longPressFiredRef.current = false;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        longPressFiredRef.current = true;
        triggerHaptic('tap');
        onLongPress();
      }, delayMs);
    },
    [clearTimer, delayMs, onLongPress],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startPosRef.current) return;
      const dx = Math.abs(e.clientX - startPosRef.current.x);
      const dy = Math.abs(e.clientY - startPosRef.current.y);
      if (dx > 10 || dy > 10) {
        clearTimer();
      }
    },
    [clearTimer],
  );

  const onPointerUp = useCallback(() => {
    clearTimer();
    if (!longPressFiredRef.current && startPosRef.current && onTap) {
      onTap();
    }
    startPosRef.current = null;
  }, [clearTimer, onTap]);

  const onPointerCancel = useCallback(() => {
    clearTimer();
    startPosRef.current = null;
  }, [clearTimer]);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onPointerLeave: onPointerCancel,
    onContextMenu,
  };
}
