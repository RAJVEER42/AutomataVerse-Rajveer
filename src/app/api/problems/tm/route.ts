import { NextRequest, NextResponse } from 'next/server';
import { TM_PROBLEMS } from '../../../../simulators/tm/problemsets/problems';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const problemId = searchParams.get('id');

  if (!problemId) {
    // If no ID is provided, return all TM problems without accept/reject arrays
    const sanitizedProblems = Object.fromEntries(
      Object.entries(TM_PROBLEMS).map(([key, problem]) => {
        const { accept, reject, ...sanitizedProblem } = problem;
        return [key, sanitizedProblem];
      })
    );

    return NextResponse.json({
      problems: sanitizedProblems,
      count: Object.keys(sanitizedProblems).length
    });
  }

  // Get the problem by ID
  const problem = TM_PROBLEMS[problemId];

  if (!problem) {
    return NextResponse.json(
      { error: `Problem with ID "${problemId}" not found` },
      { status: 404 }
    );
  }

  // Return the sanitized problem without accept/reject arrays
  const { accept, reject, ...sanitizedProblem } = problem;
  return NextResponse.json({ problem: sanitizedProblem });
} 