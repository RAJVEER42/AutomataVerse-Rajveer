'use client';

import React, { useEffect } from 'react';
import { useTheme } from '../../app/context/ThemeContext';

export interface KeyboardShortcutItem {
  keys: string[];
  description: string;
}

export interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shortcuts?: KeyboardShortcutItem[];
}

const DEFAULT_SHORTCUTS: KeyboardShortcutItem[] = [
  { keys: ['Ctrl / Cmd', 'Z'], description: 'Undo last canvas change' },
  { keys: ['Ctrl / Cmd', 'Shift', 'Z'], description: 'Redo change' },
  { keys: ['Ctrl / Cmd', 'Y'], description: 'Redo change (alternative)' },
  { keys: ['?'], description: 'Toggle keyboard shortcuts guide' },
  { keys: ['Esc'], description: 'Close active dialog or modal' },
];

const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  shortcuts = DEFAULT_SHORTCUTS,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        className={`relative w-full max-w-md rounded-lg shadow-lg p-6 ${
          isDark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 id="shortcuts-modal-title" className="text-lg font-semibold">
            Keyboard Shortcuts
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts modal"
            className={`rounded-full p-1 ${isDark ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}
          >
            <svg className="h-5 w-5 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        <ul className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
          {shortcuts.map((shortcut, idx) => (
            <li key={idx} className="flex items-center justify-between py-2.5 text-sm">
              <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                {shortcut.description}
              </span>
              <span className="flex items-center gap-1">
                {shortcut.keys.map((key, keyIdx) => (
                  <React.Fragment key={keyIdx}>
                    {keyIdx > 0 && <span className="text-xs text-gray-400">+</span>}
                    <kbd
                      className={`px-2 py-0.5 text-xs font-mono rounded border ${
                        isDark
                          ? 'bg-gray-900 border-gray-600 text-gray-200'
                          : 'bg-gray-100 border-gray-300 text-gray-800'
                      }`}
                    >
                      {key}
                    </kbd>
                  </React.Fragment>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default KeyboardShortcutsModal;
