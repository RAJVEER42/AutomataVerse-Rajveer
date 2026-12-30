import { NextRequest, NextResponse } from 'next/server';
import { DFA_PROBLEMS } from '../../../../simulators/dfa/problemsets/problems';
import { NFA_PROBLEMS } from '../../../../simulators/nfa/problemsets/problems';
import { PDA_PROBLEMS } from '../../../../simulators/pda/problemsets/problems';
import { TM_PROBLEMS } from '../../../../simulators/tm/problemsets/problems';

type LanguageProblemType = 'dfa' | 'nfa' | 'pda' | 'tm';

interface ProblemWithCases {
  accept: string[];
  reject: string[];
}

interface CheckRequestBody {
  type?: string;
  id?: string;
  /** Map of input string -> whether the user's machine accepted it */
  results?: Record<string, boolean>;
}

const PROBLEM_MAPS: Record<LanguageProblemType, Record<string, ProblemWithCases>> = {
  dfa: DFA_PROBLEMS,
  nfa: NFA_PROBLEMS,
  pda: PDA_PROBLEMS,
  tm: TM_PROBLEMS,
};

const isLanguageProblemType = (value: string): value is LanguageProblemType =>
  value === 'dfa' || value === 'nfa' || value === 'pda' || value === 'tm';

/**
 * POST /api/problems/check
 * Grades a user's machine outputs against the hidden accept/reject cases
 * without leaking the expected answers.
 */
export async function POST(request: NextRequest) {
  let body: CheckRequestBody;
  try {
    body = (await request.json()) as CheckRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const { type, id, results } = body;

  if (!type || !id || !isLanguageProblemType(type)) {
    return NextResponse.json(
      { error: 'Please provide a valid problem type (dfa, nfa, pda, tm) and id' },
      { status: 400 }
    );
  }

  const problem = PROBLEM_MAPS[type][id];
  if (!problem) {
    return NextResponse.json(
      { error: `Problem "${id}" not found for type "${type}"` },
      { status: 404 }
    );
  }

  if (!results || typeof results !== 'object' || Array.isArray(results)) {
    // Return only counts and test case inputs? No — keep test cases hidden and ask for results map
    return NextResponse.json(
      {
        error: 'Request must include a "results" object mapping test inputs to booleans',
        totalCases: problem.accept.length + problem.reject.length,
      },
      { status: 400 }
    );
  }

  const allCases: Array<{ input: string; expected: boolean }> = [
    ...problem.accept.map((input) => ({ input, expected: true })),
    ...problem.reject.map((input) => ({ input, expected: false })),
  ];

  let passedCount = 0;
  const missingInputs: string[] = [];

  for (const testCase of allCases) {
    if (!(testCase.input in results)) {
      missingInputs.push(testCase.input);
      continue;
    }
    if (Boolean(results[testCase.input]) === testCase.expected) {
      passedCount++;
    }
  }

  const totalCount = allCases.length;
  const passed = missingInputs.length === 0 && passedCount === totalCount;

  return NextResponse.json({
    passed,
    passedCount,
    totalCount,
    missingCount: missingInputs.length,
    score: totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0,
  });
}
