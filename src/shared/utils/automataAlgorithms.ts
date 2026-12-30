export interface AutomataTransition {
  targetid: string;
  label: string;
}

export interface AutomataNode {
  id: string;
  x: number;
  y: number;
  transitions: AutomataTransition[];
}

export interface AutomataNodeMap {
  [key: string]: AutomataNode;
}

export interface ConversionResult {
  nodeMap: AutomataNodeMap;
  startState: string;
  acceptStates: Set<string>;
  /** Mapping from generated DFA state id -> original state id(s) */
  stateGroups: Record<string, string[]>;
}

export interface FormalDefinition {
  states: string[];
  alphabet: string[];
  startState: string | null;
  acceptStates: string[];
  /** table[stateId][symbol] = list of target state ids */
  table: Record<string, Record<string, string[]>>;
  formatted: string;
}

const EPSILON_SYMBOLS = new Set(['ε', 'epsilon', 'λ', '']);

const splitSymbols = (label: string): string[] =>
  label
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

const isEpsilonSymbol = (symbol: string): boolean => EPSILON_SYMBOLS.has(symbol);

/**
 * Compute the epsilon-closure of a set of states in an NFA.
 */
export const getEpsilonClosure = (
  nodeMap: AutomataNodeMap,
  initialStates: Iterable<string>
): Set<string> => {
  const closure = new Set<string>(initialStates);
  const stack = Array.from(closure);

  while (stack.length > 0) {
    const stateId = stack.pop();
    if (!stateId) continue;
    const node = nodeMap[stateId];
    if (!node) continue;

    for (const transition of node.transitions) {
      const symbols = splitSymbols(transition.label);
      if (symbols.some(isEpsilonSymbol) && !closure.has(transition.targetid)) {
        closure.add(transition.targetid);
        stack.push(transition.targetid);
      }
    }
  }

  return closure;
};

/**
 * Collect the non-epsilon input alphabet of a finite automaton.
 */
export const getAlphabet = (nodeMap: AutomataNodeMap): string[] => {
  const alphabet = new Set<string>();
  for (const node of Object.values(nodeMap)) {
    for (const transition of node.transitions) {
      for (const symbol of splitSymbols(transition.label)) {
        if (!isEpsilonSymbol(symbol)) {
          alphabet.add(symbol);
        }
      }
    }
  }
  return Array.from(alphabet).sort();
};

const stateSetKey = (states: Iterable<string>): string =>
  Array.from(new Set(states)).sort().join(',');

/**
 * Convert an NFA (with optional epsilon transitions) into an equivalent DFA
 * using the Subset Construction algorithm.
 */
export const convertNfaToDfa = (
  nodeMap: AutomataNodeMap,
  startState: string,
  acceptStates: Set<string>
): ConversionResult => {
  const alphabet = getAlphabet(nodeMap);
  const startClosure = getEpsilonClosure(nodeMap, [startState]);
  const startKey = stateSetKey(startClosure);

  const keyToDfaId = new Map<string, string>();
  const stateGroups: Record<string, string[]> = {};
  const dfaNodeMap: AutomataNodeMap = {};
  const dfaAcceptStates = new Set<string>();

  const getOrCreateDfaState = (states: Set<string>): { id: string; isNew: boolean; key: string } => {
    const sorted = Array.from(states).sort();
    const key = sorted.join(',');
    const existing = keyToDfaId.get(key);
    if (existing) {
      return { id: existing, isNew: false, key };
    }
    const index = keyToDfaId.size;
    const id = `q${index}`;
    keyToDfaId.set(key, id);
    stateGroups[id] = sorted;

    // Arrange generated states in a readable grid
    const col = index % 4;
    const row = Math.floor(index / 4);
    dfaNodeMap[id] = {
      id,
      x: 150 + col * 180,
      y: 150 + row * 160,
      transitions: [],
    };

    if (sorted.some((s) => acceptStates.has(s))) {
      dfaAcceptStates.add(id);
    }

    return { id, isNew: true, key };
  };

  const initial = getOrCreateDfaState(startClosure);
  const queue: Array<{ dfaId: string; nfaStates: Set<string> }> = [
    { dfaId: initial.id, nfaStates: startClosure },
  ];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) continue;

    const targetLabels = new Map<string, string[]>();

    for (const symbol of alphabet) {
      const moveTargets = new Set<string>();
      for (const nfaId of current.nfaStates) {
        const node = nodeMap[nfaId];
        if (!node) continue;
        for (const transition of node.transitions) {
          if (splitSymbols(transition.label).includes(symbol)) {
            moveTargets.add(transition.targetid);
          }
        }
      }

      if (moveTargets.size === 0) continue;

      const closureTargets = getEpsilonClosure(nodeMap, moveTargets);
      const next = getOrCreateDfaState(closureTargets);
      if (next.isNew) {
        queue.push({ dfaId: next.id, nfaStates: closureTargets });
      }

      const existingLabels = targetLabels.get(next.id) ?? [];
      existingLabels.push(symbol);
      targetLabels.set(next.id, existingLabels);
    }

    dfaNodeMap[current.dfaId].transitions = Array.from(targetLabels.entries()).map(
      ([targetid, symbols]) => ({
        targetid,
        label: symbols.join(','),
      })
    );
  }

  return {
    nodeMap: dfaNodeMap,
    startState: startKey === stateSetKey(startClosure) ? initial.id : 'q0',
    acceptStates: dfaAcceptStates,
    stateGroups,
  };
};

const getReachableStates = (
  nodeMap: AutomataNodeMap,
  startState: string
): Set<string> => {
  const reachable = new Set<string>();
  const stack = [startState];
  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || reachable.has(id) || !nodeMap[id]) continue;
    reachable.add(id);
    for (const transition of nodeMap[id].transitions) {
      if (!reachable.has(transition.targetid)) {
        stack.push(transition.targetid);
      }
    }
  }
  return reachable;
};

/**
 * Minimize a DFA using partition refinement (Moore / Hopcroft-style equivalence classes).
 * Unreachable states are removed automatically.
 */
export const minimizeDfa = (
  nodeMap: AutomataNodeMap,
  startState: string,
  acceptStates: Set<string>
): ConversionResult => {
  const alphabet = getAlphabet(nodeMap);
  const reachable = getReachableStates(nodeMap, startState);

  const accepting: string[] = [];
  const nonAccepting: string[] = [];
  for (const stateId of Array.from(reachable).sort()) {
    if (acceptStates.has(stateId)) {
      accepting.push(stateId);
    } else {
      nonAccepting.push(stateId);
    }
  }

  let partitions: string[][] = [];
  if (accepting.length > 0) partitions.push(accepting);
  if (nonAccepting.length > 0) partitions.push(nonAccepting);

  const getTransitionTarget = (stateId: string, symbol: string): string | null => {
    const node = nodeMap[stateId];
    if (!node) return null;
    for (const transition of node.transitions) {
      if (splitSymbols(transition.label).includes(symbol)) {
        return transition.targetid;
      }
    }
    return null;
  };

  let changed = true;
  while (changed) {
    changed = false;
    const stateToGroup = new Map<string, number>();
    partitions.forEach((group, idx) => {
      for (const stateId of group) {
        stateToGroup.set(stateId, idx);
      }
    });

    const nextPartitions: string[][] = [];
    for (const group of partitions) {
      const buckets = new Map<string, string[]>();
      for (const stateId of group) {
        const signature = alphabet
          .map((symbol) => {
            const target = getTransitionTarget(stateId, symbol);
            if (!target) return '-1';
            const groupIdx = stateToGroup.get(target);
            return groupIdx !== undefined ? String(groupIdx) : '-1';
          })
          .join('|');
        const bucket = buckets.get(signature) ?? [];
        bucket.push(stateId);
        buckets.set(signature, bucket);
      }

      if (buckets.size > 1) {
        changed = true;
      }
      for (const bucket of Array.from(buckets.values())) {
        nextPartitions.push(bucket);
      }
    }

    partitions = nextPartitions;
  }

  const oldToNewId = new Map<string, string>();
  const stateGroups: Record<string, string[]> = {};
  const minNodeMap: AutomataNodeMap = {};
  const minAcceptStates = new Set<string>();

  partitions.forEach((group, idx) => {
    const newId = `q${idx}`;
    const sorted = [...group].sort();
    stateGroups[newId] = sorted;
    for (const oldId of sorted) {
      oldToNewId.set(oldId, newId);
    }

    const col = idx % 4;
    const row = Math.floor(idx / 4);
    minNodeMap[newId] = {
      id: newId,
      x: 150 + col * 180,
      y: 150 + row * 160,
      transitions: [],
    };

    if (sorted.some((oldId) => acceptStates.has(oldId))) {
      minAcceptStates.add(newId);
    }
  });

  partitions.forEach((group, idx) => {
    const representative = group[0];
    const newId = `q${idx}`;
    const targetLabels = new Map<string, string[]>();

    for (const symbol of alphabet) {
      const target = getTransitionTarget(representative, symbol);
      if (!target) continue;
      const mappedTarget = oldToNewId.get(target);
      if (!mappedTarget) continue;
      const labels = targetLabels.get(mappedTarget) ?? [];
      labels.push(symbol);
      targetLabels.set(mappedTarget, labels);
    }

    minNodeMap[newId].transitions = Array.from(targetLabels.entries()).map(
      ([targetid, symbols]) => ({
        targetid,
        label: symbols.join(','),
      })
    );
  });

  return {
    nodeMap: minNodeMap,
    startState: oldToNewId.get(startState) ?? 'q0',
    acceptStates: minAcceptStates,
    stateGroups,
  };
};

/**
 * Build the formal 5-tuple definition and transition matrix table
 * for a DFA or NFA.
 */
export const buildFormalDefinition = (
  nodeMap: AutomataNodeMap,
  startState: string | null,
  acceptStates: Set<string>,
  includeEpsilon = false
): FormalDefinition => {
  const states = Object.keys(nodeMap).sort();
  const baseAlphabet = getAlphabet(nodeMap);
  const hasEpsilon =
    includeEpsilon &&
    Object.values(nodeMap).some((node) =>
      node.transitions.some((t) => splitSymbols(t.label).some(isEpsilonSymbol))
    );
  const alphabet = hasEpsilon ? [...baseAlphabet, 'ε'] : baseAlphabet;

  const table: Record<string, Record<string, string[]>> = {};
  for (const stateId of states) {
    table[stateId] = {};
    for (const symbol of alphabet) {
      table[stateId][symbol] = [];
    }

    const node = nodeMap[stateId];
    for (const transition of node.transitions) {
      for (const symbol of splitSymbols(transition.label)) {
        const normalized = isEpsilonSymbol(symbol) ? 'ε' : symbol;
        if (!table[stateId][normalized]) continue;
        if (!table[stateId][normalized].includes(transition.targetid)) {
          table[stateId][normalized].push(transition.targetid);
        }
      }
    }

    for (const symbol of alphabet) {
      table[stateId][symbol].sort();
    }
  }

  const acceptList = Array.from(acceptStates).filter((s) => nodeMap[s]).sort();
  const formatted = [
    `M = (Q, Σ, δ, q₀, F)`,
    `Q = { ${states.join(', ')} }`,
    `Σ = { ${baseAlphabet.join(', ')} }`,
    `q₀ = ${startState ?? '∅'}`,
    `F = { ${acceptList.join(', ')} }`,
  ].join('\n');

  return {
    states,
    alphabet,
    startState,
    acceptStates: acceptList,
    table,
    formatted,
  };
};
