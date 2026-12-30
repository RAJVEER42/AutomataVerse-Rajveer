'use client';

import React, { useMemo, useState } from 'react';
import { useTheme } from '../../app/context/ThemeContext';
import { AutomataNodeMap, buildFormalDefinition } from '../utils/automataAlgorithms';

export interface FormalDefinitionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  nodeMap: AutomataNodeMap;
  startState: string | null;
  acceptStates: Set<string>;
  includeEpsilon?: boolean;
}

const FormalDefinitionModal: React.FC<FormalDefinitionModalProps> = ({
  isOpen,
  onClose,
  title = 'Formal Definition & Transition Table',
  nodeMap,
  startState,
  acceptStates,
  includeEpsilon = false,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [copied, setCopied] = useState(false);

  const definition = useMemo(
    () => buildFormalDefinition(nodeMap, startState, acceptStates, includeEpsilon),
    [nodeMap, startState, acceptStates, includeEpsilon]
  );

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(definition.formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy formal definition:', error);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black bg-opacity-40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-lg shadow-lg p-6 ${
          isDark ? 'bg-gray-800 text-white' : 'bg-white text-gray-900'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close formal definition modal"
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

        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
              5-Tuple Definition
            </h4>
            <button
              type="button"
              onClick={handleCopy}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                isDark
                  ? 'bg-gray-700 hover:bg-gray-600 text-teal-300'
                  : 'bg-gray-100 hover:bg-gray-200 text-teal-700'
              }`}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <pre
            className={`p-3 rounded font-mono text-xs overflow-x-auto ${
              isDark ? 'bg-gray-900 text-gray-200' : 'bg-gray-50 text-gray-800 border border-gray-200'
            }`}
          >
            {definition.formatted}
          </pre>
        </div>

        <div>
          <h4 className={`text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
            Transition Function (δ)
          </h4>
          {definition.states.length === 0 ? (
            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
              Add states to generate a transition table.
            </p>
          ) : (
            <div className={`overflow-x-auto rounded border ${isDark ? 'border-gray-700' : 'border-gray-200'}`}>
              <table className="w-full text-sm">
                <thead className={isDark ? 'bg-gray-700 text-gray-200' : 'bg-gray-100 text-gray-700'}>
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">State</th>
                    {definition.alphabet.map((symbol) => (
                      <th key={symbol} className="px-3 py-2 text-center font-mono font-medium">
                        {symbol}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-gray-700' : 'divide-gray-200'}`}>
                  {definition.states.map((stateId) => {
                    const isStart = stateId === definition.startState;
                    const isAccept = definition.acceptStates.includes(stateId);
                    const marker = `${isStart ? '→' : ''}${isAccept ? '*' : ''}`;
                    return (
                      <tr key={stateId}>
                        <td className="px-3 py-2 font-mono font-medium">
                          {marker}
                          {stateId}
                        </td>
                        {definition.alphabet.map((symbol) => {
                          const targets = definition.table[stateId]?.[symbol] ?? [];
                          return (
                            <td key={symbol} className="px-3 py-2 text-center font-mono text-xs">
                              {targets.length > 0 ? targets.join(', ') : '∅'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className={`mt-2 text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            → marks start state, * marks accepting state.
          </p>
        </div>
      </div>
    </div>
  );
};

export default FormalDefinitionModal;
