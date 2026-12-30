'use client';

import { useCallback, useEffect, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export interface UseUndoRedoResult<T> {
  state: T;
  set: (next: T | ((prev: T) => T)) => void;
  undo: () => void;
  redo: () => void;
  reset: (initial: T) => void;
  canUndo: boolean;
  canRedo: boolean;
}

/**
 * Generic undo/redo state hook with optional Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z / Ctrl+Y bindings.
 */
export function useUndoRedo<T>(
  initialState: T,
  options?: { maxHistory?: number; enableKeyboard?: boolean }
): UseUndoRedoResult<T> {
  const maxHistory = options?.maxHistory ?? 50;
  const enableKeyboard = options?.enableKeyboard ?? false;

  const [history, setHistory] = useState<HistoryState<T>>({
    past: [],
    present: initialState,
    future: [],
  });

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setHistory((curr) => {
        const resolved =
          typeof next === 'function' ? (next as (prev: T) => T)(curr.present) : next;
        if (Object.is(resolved, curr.present)) {
          return curr;
        }
        const nextPast = [...curr.past, curr.present];
        if (nextPast.length > maxHistory) {
          nextPast.shift();
        }
        return {
          past: nextPast,
          present: resolved,
          future: [],
        };
      });
    },
    [maxHistory]
  );

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }, []);

  const reset = useCallback((initial: T) => {
    setHistory({
      past: [],
      present: initial,
      future: [],
    });
  }, []);

  useEffect(() => {
    if (!enableKeyboard) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isEditable) return;

      const isMod = event.ctrlKey || event.metaKey;
      if (!isMod) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboard, undo, redo]);

  return {
    state: history.present,
    set,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
