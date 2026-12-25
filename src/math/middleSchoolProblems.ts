import type {
  CartesianGraphSpec,
  GradeLevelId,
  MathProblem,
} from '../types';

let msProblemCounter = 0;

function nextId(): string {
  return `ms_${++msProblemCounter}`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function fmtSigned(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function fmtCoord(x: number, y: number): string {
  return `(${fmtSigned(x)}, ${fmtSigned(y)})`;
}

function shuffleWithCorrect(
  correct: string,
  distractors: string[],
): { choices: string[]; correctIndex: number } {
  const unique = Array.from(new Set([correct, ...distractors.filter((d) => d !== correct)])).slice(
    0,
    3,
  );
  let safety = 0;
  while (unique.length < 3 && safety < 40) {
    safety++;
    const n = Number(correct.replace('−', '-'));
    const fallback = Number.isFinite(n)
      ? fmtSigned(n + (safety % 2 === 0 ? safety : -safety))
      : `${correct} (${safety})`;
    if (!unique.includes(fallback)) unique.push(fallback);
  }
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return {
    choices: unique,
    correctIndex: unique.indexOf(correct),
  };
}

function makeSignedDistractors(answer: number, spread: number, allowNegative = true): string[] {
  const minVal = allowNegative ? -999 : 0;
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + spread,
    answer - spread,
    -answer,
  ].filter((v) => v >= minVal && v !== answer);

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const set = new Set<number>();
  for (const c of candidates) {
    if (set.size >= 2) break;
    set.add(c);
  }
  let guard = 0;
  while (set.size < 2 && guard < 30) {
    guard++;
    const v = Math.max(minVal, answer + randInt(-Math.max(3, spread), Math.max(3, spread)));
    if (v !== answer) set.add(v);
  }
  return Array.from(set).map(fmtSigned);
}

/**
 * 1. RATIOS & PERCENTS (G6–G7)
 * - Tier 1–2 / G6: Simplify ratios, equivalent ratios, unit rates, friendly percentages (25% of 80)
 * - Tier 3–5 / G7: Proportions, percent increase/decrease, percent change
 */
export function generateRatiosProblem(tier: number, gradeHint?: GradeLevelId): MathProblem {
  const isG7 = gradeHint === 7 || (gradeHint === undefined && tier >= 4);

  if (!isG7) {
    const kind = tier <= 2 ? pickOne(['unit_rate', 'equiv_ratio', 'simplify_ratio', 'percent_of']) : pickOne(['percent_of', 'unit_rate', 'equiv_ratio', 'percent_of']);

    if (kind === 'simplify_ratio') {
      const a = pickOne([1, 2, 3, 4, 5]);
      let b = pickOne([2, 3, 4, 5, 6, 7]);
      while (gcd(a, b) !== 1 || a === b) {
        b = randInt(2, 7);
      }
      const mult = randInt(2, 5);
      const ans = `${a} : ${b}`;
      const { choices, correctIndex } = shuffleWithCorrect(ans, [
        `${b} : ${a}`,
        `${a} : ${b + 1}`,
        `${a + 1} : ${b}`,
      ]);
      return {
        id: nextId(),
        tier,
        skill: 'ratios',
        inputMode: 'choice',
        promptLabel: 'Simplify the ratio!',
        expression: `${a * mult} : ${b * mult} = ?`,
        choices,
        correctIndex,
        hintText: `Divide both numbers by their greatest common factor (${mult})!`,
        hintVisual: {
          type: 'steps',
          step1: `Divide both sides by ${mult}`,
          step2: `${a * mult}÷${mult} : ${b * mult}÷${mult} = ${a} : ${b}`,
          accent: 0x26c6da,
        },
      };
    }

    if (kind === 'equiv_ratio') {
      const a = randInt(2, 5);
      const b = randInt(3, 7);
      const mult = randInt(2, 5);
      const ans = b * mult;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(ans),
        makeSignedDistractors(ans, mult, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'ratios',
        promptLabel: 'Complete the equivalent ratio!',
        expression: `${a} : ${b}  =  ${a * mult} : ?`,
        choices,
        correctIndex,
        hintText: `${a} × ${mult} = ${a * mult}, so multiply ${b} by ${mult} too!`,
        hintVisual: {
          type: 'steps',
          step1: `Scale factor: ${a * mult} ÷ ${a} = ${mult}`,
          step2: `${b} × ${mult} = ?`,
          accent: 0x26c6da,
        },
      };
    }

    if (kind === 'unit_rate') {
      const unitPrice = randInt(3, 12);
      const qty = randInt(3, 8);
      const total = unitPrice * qty;
      const item = pickOne(['gems', 'potions', 'scrolls', 'apples', 'books']);
      const { choices, correctIndex } = shuffleWithCorrect(
        String(unitPrice),
        makeSignedDistractors(unitPrice, 3, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'ratios',
        promptLabel: `Find the unit rate (per 1)!`,
        expression: `${total} ${item} for ${qty} knights → ? each`,
        choices,
        correctIndex,
        hintText: `Divide the total (${total}) by the number of groups (${qty}) to get the rate for 1!`,
        hintVisual: {
          type: 'steps',
          step1: `Unit rate = total ÷ count`,
          step2: `${total} ÷ ${qty} = ?`,
          accent: 0x26c6da,
        },
      };
    }

    // Friendly percentages: e.g. 25% of 80, 10% of 140, 50% of 64, 20% of 50, 75% of 40
    const pctChoices: { pct: number; baseStep: number; hint: string }[] = [
      { pct: 50, baseStep: 2, hint: '50% is half (÷ 2)' },
      { pct: 25, baseStep: 4, hint: '25% is one quarter (÷ 4)' },
      { pct: 10, baseStep: 10, hint: '10% is one tenth (÷ 10)' },
      { pct: 20, baseStep: 5, hint: '20% is one fifth (÷ 5)' },
      { pct: 75, baseStep: 4, hint: '75% is three quarters (÷ 4, then × 3)' },
      { pct: 30, baseStep: 10, hint: 'Find 10% first, then × 3' },
    ];
    const spec = pickOne(pctChoices);
    const mult = randInt(2, spec.baseStep === 10 ? 12 : 18);
    const whole = spec.baseStep * mult;
    const ans = Math.round((spec.pct * whole) / 100);
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      makeSignedDistractors(ans, Math.max(4, Math.round(ans * 0.25)), false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'ratios',
      promptLabel: 'Find the percentage!',
      expression: `${spec.pct}% of ${whole} = ?`,
      choices,
      correctIndex,
      hintText: `${spec.hint}! Calculate ${spec.pct}% of ${whole}.`,
      hintVisual: {
        type: 'steps',
        step1: spec.hint,
        step2: `(${spec.pct} ÷ 100) × ${whole} = ?`,
        accent: 0x26c6da,
      },
    };
  }

  // G7 / Tier 4–5: Proportions & Percent Change
  const kind = pickOne(['proportion', 'percent_increase', 'percent_decrease', 'percent_change']);

  if (kind === 'proportion') {
    const a = randInt(2, 6);
    let b = randInt(3, 8);
    while (a === b) b = randInt(3, 8);
    const mult = randInt(2, 6);
    const ans = a * mult;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      makeSignedDistractors(ans, mult, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'ratios',
      promptLabel: 'Solve the proportion for x!',
      expression: `${a} / ${b}  =  x / ${b * mult}`,
      choices,
      correctIndex,
      hintText: `Notice ${b} × ${mult} = ${b * mult}. Multiply the numerator ${a} by ${mult} too!`,
      hintVisual: {
        type: 'steps',
        step1: `${b * mult} ÷ ${b} = ${mult}`,
        step2: `x = ${a} × ${mult} = ?`,
        accent: 0x26c6da,
      },
    };
  }

  if (kind === 'percent_increase' || kind === 'percent_decrease') {
    const isInc = kind === 'percent_increase';
    const pct = pickOne([10, 20, 25, 50]);
    const base = pickOne([20, 40, 60, 80, 100, 120]);
    const delta = Math.round((base * pct) / 100);
    const ans = isInc ? base + delta : base - delta;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      makeSignedDistractors(ans, delta, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'ratios',
      promptLabel: isInc ? 'Find the new value after percent increase!' : 'Find the sale price after percent off!',
      expression: isInc ? `${base} increased by ${pct}% = ?` : `${base} decreased by ${pct}% = ?`,
      choices,
      correctIndex,
      hintText: `First find ${pct}% of ${base} (= ${delta}), then ${isInc ? 'add' : 'subtract'} it!`,
      hintVisual: {
        type: 'steps',
        step1: `${pct}% of ${base} = ${delta}`,
        step2: `${base} ${isInc ? '+' : '−'} ${delta} = ?`,
        accent: 0x26c6da,
      },
    };
  }

  // Percent change: e.g. From 20 to 25: what % increase?
  const pct = pickOne([10, 20, 25, 50]);
  const start = pickOne([20, 40, 50, 60, 80, 100]);
  const isUp = Math.random() < 0.65;
  const delta = Math.round((start * pct) / 100);
  const end = isUp ? start + delta : start - delta;
  const ans = `${pct}%`;
  const altPcts = [10, 15, 20, 25, 30, 40, 50].filter((p) => p !== pct);
  const { choices, correctIndex } = shuffleWithCorrect(ans, [
    `${pickOne(altPcts)}%`,
    `${pickOne(altPcts.filter((p) => p !== pct))}%`,
    `${pct + 10}%`,
  ]);
  return {
    id: nextId(),
    tier,
    skill: 'ratios',
    inputMode: 'choice',
    promptLabel: `Find the percent ${isUp ? 'increase' : 'decrease'}!`,
    expression: `From ${start} to ${end}: ? ${isUp ? 'increase' : 'decrease'}`,
    choices,
    correctIndex,
    hintText: `Change is ${delta}. Divide change by original: ${delta} ÷ ${start} = ${pct}%!`,
    hintVisual: {
      type: 'steps',
      step1: `Change = |${end} − ${start}| = ${delta}`,
      step2: `(${delta} ÷ ${start}) × 100% = ?`,
      accent: 0x26c6da,
    },
  };
}

/**
 * 2. NEGATIVES & INTEGERS (G6–G7)
 * - Tier 1–2 / G6: Comparing negative numbers, absolute value, number-line jumps
 * - Tier 3–5 / G7: Adding, subtracting, multiplying, and dividing integers
 */
export function generateNegativesProblem(tier: number, gradeHint?: GradeLevelId): MathProblem {
  const isG6 = gradeHint === 6 || (gradeHint === undefined && tier <= 2);

  if (isG6) {
    const kind = pickOne(['compare', 'abs', 'number_line', 'opposite']);

    if (kind === 'compare') {
      const a = randInt(-12, 6);
      let b = randInt(-12, 6);
      while (b === a) b = randInt(-12, 6);
      // Ensure at least one is negative
      const left = a >= 0 && b >= 0 ? -Math.max(1, a) : a;
      const right = b;
      const ans = left < right ? '<' : left > right ? '>' : '=';
      return {
        id: nextId(),
        tier,
        skill: 'negatives',
        inputMode: 'choice',
        promptLabel: 'Compare the integers on the number line!',
        expression: `${fmtSigned(left)}   ?   ${fmtSigned(right)}`,
        choices: ['<', '=', '>'],
        correctIndex: ans === '<' ? 0 : ans === '=' ? 1 : 2,
        hintText: `Numbers farther to the RIGHT on the number line are greater. Compare ${fmtSigned(left)} and ${fmtSigned(right)}!`,
        hintVisual: {
          type: 'steps',
          step1: `Left ←  −10 ... −5 ... 0 ... +5  → Right`,
          step2: `${fmtSigned(left)} is ${left < right ? 'left of' : 'right of'} ${fmtSigned(right)}`,
          accent: 0x7e57c2,
        },
      };
    }

    if (kind === 'abs') {
      const n = -randInt(2, 18);
      const ans = Math.abs(n);
      const { choices, correctIndex } = shuffleWithCorrect(String(ans), [
        fmtSigned(n),
        String(ans + 1),
        String(Math.max(0, ans - 1)),
      ]);
      return {
        id: nextId(),
        tier,
        skill: 'negatives',
        inputMode: 'choice',
        promptLabel: 'Find the absolute value (distance from 0)!',
        expression: `|${fmtSigned(n)}| = ?`,
        choices,
        correctIndex,
        hintText: `Absolute value is always non-negative — it measures how many steps ${fmtSigned(n)} is from 0!`,
        hintVisual: {
          type: 'steps',
          step1: `Distance from 0 to ${fmtSigned(n)}`,
          step2: `|${fmtSigned(n)}| = ${ans}`,
          accent: 0x7e57c2,
        },
      };
    }

    if (kind === 'opposite') {
      const n = Math.random() < 0.65 ? -randInt(2, 15) : randInt(2, 15);
      const ans = -n;
      const { choices, correctIndex } = shuffleWithCorrect(fmtSigned(ans), [
        fmtSigned(n),
        fmtSigned(ans + 2),
        '0',
      ]);
      return {
        id: nextId(),
        tier,
        skill: 'negatives',
        inputMode: 'choice',
        promptLabel: 'Find the opposite integer!',
        expression: `Opposite of ${fmtSigned(n)} = ?`,
        choices,
        correctIndex,
        hintText: `Opposites are the same distance from 0 on the other side of the number line!`,
        hintVisual: {
          type: 'steps',
          step1: `Flip the sign across 0`,
          step2: `Opposite of ${fmtSigned(n)} → ${fmtSigned(ans)}`,
          accent: 0x7e57c2,
        },
      };
    }

    // Number-line jump
    const start = randInt(-8, -1);
    const jump = randInt(2, 11);
    const ans = start + jump;
    const { choices, correctIndex } = shuffleWithCorrect(
      fmtSigned(ans),
      makeSignedDistractors(ans, 3, true),
    );
    return {
      id: nextId(),
      tier,
      skill: 'negatives',
      inputMode: 'choice',
      promptLabel: 'Hop along the number line!',
      expression: `${fmtSigned(start)} + ${jump} = ?`,
      choices,
      correctIndex,
      hintText: `Start at ${fmtSigned(start)} and hop ${jump} steps to the RIGHT!`,
      hintVisual: {
        type: 'steps',
        step1: `Start at ${fmtSigned(start)} on the number line`,
        step2: `Move +${jump} to the right → ?`,
        accent: 0x7e57c2,
      },
    };
  }

  // G7 / Tier 3–5: Adding, Subtracting, Multiplying, Dividing Integers
  const opPool = tier >= 4 ? (['add', 'sub', 'mul', 'div'] as const) : (['add', 'sub', 'mul'] as const);
  const op = pickOne(opPool);

  if (op === 'add') {
    const a = randInt(-12, 9);
    let b = randInt(-12, 9);
    if (a >= 0 && b >= 0) b = -randInt(2, 12);
    const ans = a + b;
    const { choices, correctIndex } = shuffleWithCorrect(
      fmtSigned(ans),
      makeSignedDistractors(ans, 4, true),
    );
    const bStr = b < 0 ? `(${fmtSigned(b)})` : String(b);
    return {
      id: nextId(),
      tier,
      skill: 'negatives',
      inputMode: 'choice',
      promptLabel: 'Add the integers!',
      expression: `${fmtSigned(a)} + ${bStr} = ?`,
      choices,
      correctIndex,
      hintText: `Start at ${fmtSigned(a)} and move ${Math.abs(b)} steps ${b >= 0 ? 'right' : 'left'}!`,
      hintVisual: {
        type: 'steps',
        step1: `Start at ${fmtSigned(a)}`,
        step2: `Move ${b >= 0 ? `+${b} right` : `${fmtSigned(b)} left`} → ?`,
        accent: 0x7e57c2,
      },
    };
  }

  if (op === 'sub') {
    const a = randInt(-10, 8);
    const b = randInt(-9, 10);
    const ans = a - b;
    const { choices, correctIndex } = shuffleWithCorrect(
      fmtSigned(ans),
      makeSignedDistractors(ans, 4, true),
    );
    const bStr = b < 0 ? `(${fmtSigned(b)})` : String(b);
    return {
      id: nextId(),
      tier,
      skill: 'negatives',
      inputMode: 'choice',
      promptLabel: 'Subtract the integers!',
      expression: `${fmtSigned(a)} − ${bStr} = ?`,
      choices,
      correctIndex,
      hintText:
        b < 0
          ? `Subtracting a negative is the same as adding! ${fmtSigned(a)} + ${Math.abs(b)}`
          : `Start at ${fmtSigned(a)} and move ${b} steps left!`,
      hintVisual: {
        type: 'steps',
        step1: b < 0 ? `− (${fmtSigned(b)}) becomes + ${Math.abs(b)}` : `Start at ${fmtSigned(a)}`,
        step2: b < 0 ? `${fmtSigned(a)} + ${Math.abs(b)} = ?` : `Move ${b} left → ?`,
        accent: 0x7e57c2,
      },
    };
  }

  if (op === 'mul') {
    const a = Math.random() < 0.7 ? -randInt(2, 9) : randInt(2, 9);
    const b = a > 0 ? -randInt(2, 9) : Math.random() < 0.5 ? -randInt(2, 8) : randInt(2, 9);
    const ans = a * b;
    const { choices, correctIndex } = shuffleWithCorrect(
      fmtSigned(ans),
      [fmtSigned(-ans), fmtSigned(ans + a), fmtSigned(ans - b)],
    );
    const bStr = b < 0 ? `(${fmtSigned(b)})` : String(b);
    const sameSign = (a < 0 && b < 0) || (a > 0 && b > 0);
    return {
      id: nextId(),
      tier,
      skill: 'negatives',
      inputMode: 'choice',
      promptLabel: 'Multiply the integers!',
      expression: `${fmtSigned(a)} × ${bStr} = ?`,
      choices,
      correctIndex,
      hintText: `${sameSign ? 'Same signs → POSITIVE (+)' : 'Different signs → NEGATIVE (−)'}! Multiply ${Math.abs(a)} × ${Math.abs(b)}.`,
      hintVisual: {
        type: 'steps',
        step1: sameSign ? 'Negative × Negative = Positive' : 'Positive × Negative = Negative',
        step2: `${Math.abs(a)} × ${Math.abs(b)} = ${Math.abs(ans)} → ${sameSign ? '+' : '−'}`,
        accent: 0x7e57c2,
      },
    };
  }

  // Division of integers
  const divisor = Math.random() < 0.65 ? -randInt(2, 9) : randInt(2, 9);
  const quotient = divisor > 0 ? -randInt(2, 9) : Math.random() < 0.5 ? -randInt(2, 8) : randInt(2, 9);
  const dividend = divisor * quotient;
  const { choices, correctIndex } = shuffleWithCorrect(
    fmtSigned(quotient),
    [fmtSigned(-quotient), fmtSigned(quotient + 1), fmtSigned(quotient - 1)],
  );
  const dStr = divisor < 0 ? `(${fmtSigned(divisor)})` : String(divisor);
  const sameSign = (dividend < 0 && divisor < 0) || (dividend > 0 && divisor > 0);
  return {
    id: nextId(),
    tier,
    skill: 'negatives',
    inputMode: 'choice',
    promptLabel: 'Divide the integers!',
    expression: `${fmtSigned(dividend)} ÷ ${dStr} = ?`,
    choices,
    correctIndex,
    hintText: `${sameSign ? 'Same signs → POSITIVE (+)' : 'Different signs → NEGATIVE (−)'}! Divide ${Math.abs(dividend)} ÷ ${Math.abs(divisor)}.`,
    hintVisual: {
      type: 'steps',
      step1: sameSign ? 'Same signs give a positive answer' : 'Opposite signs give a negative answer',
      step2: `${Math.abs(dividend)} ÷ ${Math.abs(divisor)} = ${Math.abs(quotient)}`,
      accent: 0x7e57c2,
    },
  };
}

/**
 * 3. PRE-ALGEBRA: PEMDAS, EQUATIONS & INEQUALITIES (G6–G8)
 * - Tier 1–2 / G6: Order of operations (PEMDAS) & One-step equations (x + a = b, ax = b, x ÷ a = b)
 * - Tier 3–4 / G7: Two-step equations (2x − 3 = 9, 3x + 4 = 19, x/2 + 5 = 9)
 * - Tier 5 / G8: Multi-step equations & Multi-step inequalities (2x + 3 > 11 → x > 4)
 */
export function generatePreAlgebraProblem(tier: number, gradeHint?: GradeLevelId): MathProblem {
  const level =
    gradeHint === 6
      ? 'g6'
      : gradeHint === 7
        ? 'g7'
        : gradeHint === 8
          ? 'g8'
          : tier <= 2
            ? 'g6'
            : tier <= 4
              ? 'g7'
              : 'g8';

  if (level === 'g6') {
    const isPemdas = Math.random() < 0.5;
    if (isPemdas) {
      const variant = randInt(0, 3);
      if (variant === 0) {
        // Parentheses first: (a + b) × c
        const a = randInt(3, 9);
        const b = randInt(2, 8);
        const c = randInt(3, 8);
        const ans = (a + b) * c;
        const { choices, correctIndex } = shuffleWithCorrect(
          String(ans),
          [String(a + b * c), ...makeSignedDistractors(ans, c, false)],
        );
        return {
          id: nextId(),
          tier,
          skill: 'pre_algebra',
          promptLabel: 'Use PEMDAS! Parentheses first!',
          expression: `(${a} + ${b}) × ${c} = ?`,
          choices,
          correctIndex,
          hintText: `PEMDAS: Solve inside parentheses first (${a} + ${b} = ${a + b}), then multiply by ${c}!`,
          hintVisual: {
            type: 'steps',
            step1: `Parentheses: ${a} + ${b} = ${a + b}`,
            step2: `${a + b} × ${c} = ?`,
            accent: 0xec407a,
          },
        };
      }
      if (variant === 1) {
        // c + a × b or c − a × b
        const a = randInt(3, 9);
        const b = randInt(2, 7);
        const prod = a * b;
        const isSub = Math.random() < 0.5;
        const c = isSub ? prod + randInt(5, 25) : randInt(6, 24);
        const ans = isSub ? c - prod : c + prod;
        const op = isSub ? '−' : '+';
        const { choices, correctIndex } = shuffleWithCorrect(
          String(ans),
          makeSignedDistractors(ans, 6, false),
        );
        return {
          id: nextId(),
          tier,
          skill: 'pre_algebra',
          promptLabel: 'Use PEMDAS! Multiply before +/−!',
          expression: `${c} ${op} ${a} × ${b} = ?`,
          choices,
          correctIndex,
          hintText: `PEMDAS: Multiply ${a} × ${b} = ${prod} first, then do ${c} ${op} ${prod}!`,
          hintVisual: {
            type: 'steps',
            step1: `Multiply first: ${a} × ${b} = ${prod}`,
            step2: `${c} ${op} ${prod} = ?`,
            accent: 0xec407a,
          },
        };
      }
      if (variant === 2) {
        // Division then add/sub: dividend ÷ divisor + extra
        const d = randInt(3, 9);
        const q = randInt(3, 10);
        const dividend = d * q;
        const extra = randInt(4, 18);
        const ans = q + extra;
        const { choices, correctIndex } = shuffleWithCorrect(
          String(ans),
          makeSignedDistractors(ans, 5, false),
        );
        return {
          id: nextId(),
          tier,
          skill: 'pre_algebra',
          promptLabel: 'Use PEMDAS! Divide first!',
          expression: `${dividend} ÷ ${d} + ${extra} = ?`,
          choices,
          correctIndex,
          hintText: `PEMDAS: Divide ${dividend} ÷ ${d} = ${q} first, then add ${extra}!`,
          hintVisual: {
            type: 'steps',
            step1: `Divide first: ${dividend} ÷ ${d} = ${q}`,
            step2: `${q} + ${extra} = ?`,
            accent: 0xec407a,
          },
        };
      }
      // Exponent + multiplication: 2² + 3 × 4
      const base = pickOne([2, 3, 4, 5]);
      const sq = base * base;
      const a = randInt(2, 6);
      const b = randInt(2, 5);
      const ans = sq + a * b;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(ans),
        makeSignedDistractors(ans, 5, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Use PEMDAS! Exponents & Multiply first!',
        expression: `${base}² + ${a} × ${b} = ?`,
        choices,
        correctIndex,
        hintText: `First compute ${base}² = ${sq} and ${a} × ${b} = ${a * b}, then add them!`,
        hintVisual: {
          type: 'steps',
          step1: `${base}² = ${sq}  and  ${a} × ${b} = ${a * b}`,
          step2: `${sq} + ${a * b} = ?`,
          accent: 0xec407a,
        },
      };
    }

    // One-step equation: x + a = b, x − a = b, a·x = b, x ÷ a = b
    const eqKind = pickOne(['add', 'sub', 'mul', 'div']);
    if (eqKind === 'add') {
      const x = randInt(4, 24);
      const a = randInt(5, 19);
      const sum = x + a;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(x),
        makeSignedDistractors(x, 4, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Solve the one-step equation for x!',
        expression: `x + ${a} = ${sum}`,
        choices,
        correctIndex,
        hintText: `Undo + ${a} by subtracting ${a} from both sides: x = ${sum} − ${a}!`,
        hintVisual: {
          type: 'steps',
          step1: `Subtract ${a} from both sides`,
          step2: `x = ${sum} − ${a} = ?`,
          accent: 0xec407a,
        },
      };
    }
    if (eqKind === 'sub') {
      const a = randInt(4, 16);
      const rhs = randInt(5, 22);
      const x = rhs + a;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(x),
        makeSignedDistractors(x, 4, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Solve the one-step equation for x!',
        expression: `x − ${a} = ${rhs}`,
        choices,
        correctIndex,
        hintText: `Undo − ${a} by adding ${a} to both sides: x = ${rhs} + ${a}!`,
        hintVisual: {
          type: 'steps',
          step1: `Add ${a} to both sides`,
          step2: `x = ${rhs} + ${a} = ?`,
          accent: 0xec407a,
        },
      };
    }
    if (eqKind === 'mul') {
      const a = randInt(3, 12);
      const x = randInt(3, 12);
      const prod = a * x;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(x),
        makeSignedDistractors(x, 3, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Solve the one-step equation for x!',
        expression: `${a}x = ${prod}`,
        choices,
        correctIndex,
        hintText: `Divide both sides by ${a}: x = ${prod} ÷ ${a}!`,
        hintVisual: {
          type: 'steps',
          step1: `Divide both sides by ${a}`,
          step2: `x = ${prod} ÷ ${a} = ?`,
          accent: 0xec407a,
        },
      };
    }
    const a = randInt(2, 9);
    const rhs = randInt(3, 12);
    const x = a * rhs;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(x),
      makeSignedDistractors(x, a, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'pre_algebra',
      promptLabel: 'Solve the one-step equation for x!',
      expression: `x ÷ ${a} = ${rhs}`,
      choices,
      correctIndex,
      hintText: `Undo ÷ ${a} by multiplying both sides by ${a}: x = ${rhs} × ${a}!`,
      hintVisual: {
        type: 'steps',
        step1: `Multiply both sides by ${a}`,
        step2: `x = ${rhs} × ${a} = ?`,
        accent: 0xec407a,
      },
    };
  }

  if (level === 'g7') {
    // Two-step equations: ax + b = c, ax − b = c, x/a + b = c
    const kind = pickOne(['ax_plus_b', 'ax_minus_b', 'x_div_a_plus_b']);
    if (kind === 'ax_plus_b') {
      const a = randInt(2, 7);
      const x = randInt(2, 11);
      const b = randInt(2, 15);
      const c = a * x + b;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(x),
        makeSignedDistractors(x, 3, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Solve the two-step equation for x!',
        expression: `${a}x + ${b} = ${c}`,
        choices,
        correctIndex,
        hintText: `First subtract ${b} from both sides (${a}x = ${c - b}), then divide by ${a}!`,
        hintVisual: {
          type: 'steps',
          step1: `${a}x = ${c} − ${b} = ${c - b}`,
          step2: `x = ${c - b} ÷ ${a} = ?`,
          accent: 0xec407a,
        },
      };
    }
    if (kind === 'ax_minus_b') {
      const a = randInt(2, 7);
      const x = randInt(2, 11);
      const b = randInt(2, Math.min(15, a * x - 1));
      const c = a * x - b;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(x),
        makeSignedDistractors(x, 3, false),
      );
      return {
        id: nextId(),
        tier,
        skill: 'pre_algebra',
        promptLabel: 'Solve the two-step equation for x!',
        expression: `${a}x − ${b} = ${c}`,
        choices,
        correctIndex,
        hintText: `First add ${b} to both sides (${a}x = ${c + b}), then divide by ${a}!`,
        hintVisual: {
          type: 'steps',
          step1: `${a}x = ${c} + ${b} = ${c + b}`,
          step2: `x = ${c + b} ÷ ${a} = ?`,
          accent: 0xec407a,
        },
      };
    }
    const a = pickOne([2, 3, 4, 5]);
    const q = randInt(2, 8);
    const x = a * q;
    const b = randInt(2, 9);
    const c = q + b;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(x),
      makeSignedDistractors(x, a, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'pre_algebra',
      promptLabel: 'Solve the two-step equation for x!',
      expression: `x / ${a} + ${b} = ${c}`,
      choices,
      correctIndex,
      hintText: `First subtract ${b} (x / ${a} = ${q}), then multiply both sides by ${a}!`,
      hintVisual: {
        type: 'steps',
        step1: `x / ${a} = ${c} − ${b} = ${q}`,
        step2: `x = ${q} × ${a} = ?`,
        accent: 0xec407a,
      },
    };
  }

  // G8 / Tier 5: Multi-step inequalities & multi-step equations
  const kind = pickOne(['ineq_pos', 'ineq_sub', 'distributive_eq', 'both_sides_eq']);

  if (kind === 'ineq_pos' || kind === 'ineq_sub') {
    const a = randInt(2, 6);
    const bound = randInt(2, 9);
    const b = randInt(2, 12);
    const sym = pickOne(['>', '<', '≥', '≤']);
    const isSub = kind === 'ineq_sub';
    const rhs = isSub ? a * bound - b : a * bound + b;
    const ans = `x ${sym} ${bound}`;
    const flipped = sym === '>' ? '<' : sym === '<' ? '>' : sym === '≥' ? '≤' : '≥';
    const { choices, correctIndex } = shuffleWithCorrect(ans, [
      `x ${flipped} ${bound}`,
      `x ${sym} ${bound + 2}`,
      `x ${sym} ${Math.max(1, bound - 1)}`,
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'pre_algebra',
      inputMode: 'choice',
      promptLabel: 'Solve the inequality for x!',
      expression: `${a}x ${isSub ? '−' : '+'} ${b} ${sym} ${rhs}`,
      choices,
      correctIndex,
      hintText: `${isSub ? `Add ${b}` : `Subtract ${b}`} on both sides (${a}x ${sym} ${a * bound}), then divide by ${a}!`,
      hintVisual: {
        type: 'steps',
        step1: `${a}x ${sym} ${a * bound}`,
        step2: `x ${sym} ${a * bound} ÷ ${a} → ${ans}`,
        accent: 0xec407a,
      },
    };
  }

  if (kind === 'distributive_eq') {
    const a = randInt(2, 5);
    const x = randInt(2, 9);
    const b = randInt(2, 7);
    const rhs = a * (x + b);
    const { choices, correctIndex } = shuffleWithCorrect(
      String(x),
      makeSignedDistractors(x, 3, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'pre_algebra',
      promptLabel: 'Solve the multi-step equation for x!',
      expression: `${a}(x + ${b}) = ${rhs}`,
      choices,
      correctIndex,
      hintText: `Divide both sides by ${a} first (x + ${b} = ${x + b}), then subtract ${b}!`,
      hintVisual: {
        type: 'steps',
        step1: `x + ${b} = ${rhs} ÷ ${a} = ${x + b}`,
        step2: `x = ${x + b} − ${b} = ?`,
        accent: 0xec407a,
      },
    };
  }

  // Both sides: (k + d)x − b = kx + c  -> dx = b + c
  const k = randInt(2, 5);
  const d = randInt(2, 4);
  const x = randInt(2, 8);
  const b = randInt(2, 9);
  const c = d * x - b;
  const rhsText = c >= 0 ? `${k}x + ${c}` : `${k}x − ${Math.abs(c)}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(x),
    makeSignedDistractors(x, 3, false),
  );
  return {
    id: nextId(),
    tier,
    skill: 'pre_algebra',
    promptLabel: 'Solve with x on both sides!',
    expression: `${k + d}x − ${b} = ${rhsText}`,
    choices,
    correctIndex,
    hintText: `Subtract ${k}x from both sides (${d}x − ${b} = ${fmtSigned(c)}), then add ${b} and divide by ${d}!`,
    hintVisual: {
      type: 'steps',
      step1: `${d}x = ${d * x}`,
      step2: `x = ${d * x} ÷ ${d} = ?`,
      accent: 0xec407a,
    },
  };
}

/**
 * 4. CARTESIAN COORDINATES, PLOTTING & LINEAR GRAPHS (G6–G8)
 * - G6 / Tier 1–2: Quadrant I & 4-quadrant coordinate identification + interactive plotting
 * - G7 / Tier 3: All 4 quadrants identification, quadrant names (I–IV), interactive plotting
 * - G8 / Tier 4–5: Linear equations y = mx + b, finding slope m and y-intercept b from plotted lines/points
 */
export function generateCoordinatesProblem(tier: number, gradeHint?: GradeLevelId): MathProblem {
  const level =
    gradeHint === 6
      ? 'g6'
      : gradeHint === 7
        ? 'g7'
        : gradeHint === 8
          ? 'g8'
          : tier <= 2
            ? 'g6'
            : tier === 3
              ? 'g7'
              : 'g8';

  if (level === 'g6') {
    const useAll4 = tier >= 2 && Math.random() < 0.45;
    const isInteractivePlot = Math.random() < 0.42;

    if (!useAll4) {
      // Quadrant I (0..6)
      const x = randInt(1, 5);
      const y = randInt(1, 5);
      if (isInteractivePlot) {
        const graph: CartesianGraphSpec = {
          quadrants: 'quad1',
          minX: 0,
          maxX: 6,
          minY: 0,
          maxY: 6,
          targetPoint: { x, y },
        };
        return {
          id: nextId(),
          tier,
          skill: 'coordinates',
          inputMode: 'plot',
          promptLabel: `Plot the golden star at (${x}, ${y})!`,
          expression: `(${x}, ${y})`,
          choices: [fmtCoord(x, y), fmtCoord(y, x), fmtCoord(x + 1, y)],
          correctIndex: 0,
          correctAnswer: fmtCoord(x, y),
          visualGraph: graph,
          hintText: `Start at (0, 0): move ${x} right along the x-axis, then ${y} up along the y-axis!`,
          hintVisual: {
            type: 'steps',
            step1: `x = ${x} → go ${x} steps RIGHT`,
            step2: `y = ${y} → go ${y} steps UP`,
            accent: 0x00897b,
          },
        };
      }

      const graph: CartesianGraphSpec = {
        quadrants: 'quad1',
        minX: 0,
        maxX: 6,
        minY: 0,
        maxY: 6,
        points: [{ x, y, label: '★', color: 0xffca28 }],
      };
      const correct = fmtCoord(x, y);
      const swap = x !== y ? fmtCoord(y, x) : fmtCoord(x + 1, y);
      const nearby = fmtCoord(x, Math.max(0, y === 5 ? 4 : y + 1));
      const { choices, correctIndex } = shuffleWithCorrect(correct, [swap, nearby, fmtCoord(Math.max(1, x - 1), y)]);
      return {
        id: nextId(),
        tier,
        skill: 'coordinates',
        inputMode: 'choice',
        promptLabel: 'What are the coordinates (x, y) of ★?',
        expression: '',
        choices,
        correctIndex,
        visualGraph: graph,
        hintText: `Read x (across) first, then y (up): ★ is at ${x} across and ${y} up!`,
        hintVisual: {
          type: 'steps',
          step1: `Across (x-axis): ${x}`,
          step2: `Up (y-axis): ${y}  →  (${x}, ${y})`,
          accent: 0x00897b,
        },
      };
    }

    // G6 All 4 quadrants identification (-4..4)
    let x = pickOne([-4, -3, -2, -1, 1, 2, 3, 4]);
    let y = pickOne([-4, -3, -2, -1, 1, 2, 3, 4]);
    if (x > 0 && y > 0) x = -x; // Ensure negative coordinate appears
    const graph: CartesianGraphSpec = {
      quadrants: 'all4',
      minX: -4,
      maxX: 4,
      minY: -4,
      maxY: 4,
      points: [{ x, y, label: '★', color: 0xffca28 }],
    };
    const correct = fmtCoord(x, y);
    const { choices, correctIndex } = shuffleWithCorrect(correct, [
      fmtCoord(y, x),
      fmtCoord(-x, y),
      fmtCoord(x, -y),
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'coordinates',
      inputMode: 'choice',
      promptLabel: 'Identify the coordinates (x, y) of ★!',
      expression: '',
      choices,
      correctIndex,
      visualGraph: graph,
      hintText: `From (0, 0), move ${Math.abs(x)} ${x < 0 ? 'LEFT (−)' : 'RIGHT (+)'} for x, then ${Math.abs(y)} ${y < 0 ? 'DOWN (−)' : 'UP (+)'} for y!`,
      hintVisual: {
        type: 'steps',
        step1: `x = ${fmtSigned(x)} (${x < 0 ? 'left' : 'right'})`,
        step2: `y = ${fmtSigned(y)} (${y < 0 ? 'down' : 'up'})`,
        accent: 0x00897b,
      },
    };
  }

  if (level === 'g7') {
    const mode = pickOne(['plot_all4', 'identify_all4', 'which_quadrant']);
    let x = pickOne([-4, -3, -2, -1, 1, 2, 3, 4]);
    const y = pickOne([-4, -3, -2, -1, 1, 2, 3, 4]);
    if (mode !== 'which_quadrant' && x > 0 && y > 0) x = -x;

    if (mode === 'plot_all4') {
      const graph: CartesianGraphSpec = {
        quadrants: 'all4',
        minX: -4,
        maxX: 4,
        minY: -4,
        maxY: 4,
        targetPoint: { x, y },
      };
      const coordStr = fmtCoord(x, y);
      return {
        id: nextId(),
        tier,
        skill: 'coordinates',
        inputMode: 'plot',
        promptLabel: `Plot the star at ${coordStr}!`,
        expression: coordStr,
        choices: [coordStr, fmtCoord(-x, y), fmtCoord(y, x)],
        correctIndex: 0,
        correctAnswer: coordStr,
        visualGraph: graph,
        hintText: `Start at (0, 0): move ${Math.abs(x)} ${x < 0 ? 'LEFT' : 'RIGHT'}, then ${Math.abs(y)} ${y < 0 ? 'DOWN' : 'UP'}!`,
        hintVisual: {
          type: 'steps',
          step1: `x = ${fmtSigned(x)} → ${Math.abs(x)} ${x < 0 ? 'left' : 'right'}`,
          step2: `y = ${fmtSigned(y)} → ${Math.abs(y)} ${y < 0 ? 'down' : 'up'}`,
          accent: 0x00897b,
        },
      };
    }

    if (mode === 'which_quadrant') {
      const quad =
        x > 0 && y > 0
          ? 'Quadrant I'
          : x < 0 && y > 0
            ? 'Quadrant II'
            : x < 0 && y < 0
              ? 'Quadrant III'
              : 'Quadrant IV';
      const others = ['Quadrant I', 'Quadrant II', 'Quadrant III', 'Quadrant IV'].filter((q) => q !== quad);
      const { choices, correctIndex } = shuffleWithCorrect(quad, others);
      const graph: CartesianGraphSpec = {
        quadrants: 'all4',
        minX: -4,
        maxX: 4,
        minY: -4,
        maxY: 4,
        points: [{ x, y, label: '★', color: 0xffca28 }],
        showQuadrantLabels: true,
      };
      return {
        id: nextId(),
        tier,
        skill: 'coordinates',
        inputMode: 'choice',
        promptLabel: `Which quadrant is ${fmtCoord(x, y)} in?`,
        expression: '',
        choices,
        correctIndex,
        visualGraph: graph,
        hintText: `Quadrants go counter-clockwise from top-right: I (+,+), II (−,+), III (−,−), IV (+,−)!`,
        hintVisual: {
          type: 'steps',
          step1: `I: (+,+)   II: (−,+)`,
          step2: `III: (−,−)   IV: (+,−)  →  ${quad}`,
          accent: 0x00897b,
        },
      };
    }

    // identify_all4
    const graph: CartesianGraphSpec = {
      quadrants: 'all4',
      minX: -4,
      maxX: 4,
      minY: -4,
      maxY: 4,
      points: [{ x, y, label: '★', color: 0xffca28 }],
    };
    const correct = fmtCoord(x, y);
    const { choices, correctIndex } = shuffleWithCorrect(correct, [
      fmtCoord(y, x),
      fmtCoord(-x, y),
      fmtCoord(x, -y),
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'coordinates',
      inputMode: 'choice',
      promptLabel: 'Find the coordinates of ★!',
      expression: '',
      choices,
      correctIndex,
      visualGraph: graph,
      hintText: `Check x (left/right from 0) first, then y (up/down from 0)!`,
      hintVisual: {
        type: 'steps',
        step1: `x = ${fmtSigned(x)}`,
        step2: `y = ${fmtSigned(y)}  →  ${correct}`,
        accent: 0x00897b,
      },
    };
  }

  // G8 / Tier 4–5: Linear equations y = mx + b, slope, y-intercept
  const m = pickOne([-2, -1, 1, 2, 3]);
  const b = pickOne([-2, -1, 0, 1, 2]);
  const x1 = 0;
  const y1 = b;
  const x2 = m > 0 ? (b + m <= 4 ? 1 : -1) : b - m <= 4 ? -1 : 1;
  const y2 = m * x2 + b;

  const graph: CartesianGraphSpec = {
    quadrants: 'all4',
    minX: -4,
    maxX: 4,
    minY: -4,
    maxY: 4,
    line: { m, b, color: 0x00897b },
    points: [
      { x: x1, y: y1, label: 'A', color: 0xffca28 },
      { x: x2, y: y2, label: 'B', color: 0xff7043 },
    ],
  };

  const ask = pickOne(['slope', 'intercept', 'equation']);
  if (ask === 'slope') {
    const correct = fmtSigned(m);
    const { choices, correctIndex } = shuffleWithCorrect(correct, [
      fmtSigned(-m),
      fmtSigned(b === m ? m + 1 : b),
      fmtSigned(m + 2),
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'coordinates',
      inputMode: 'choice',
      promptLabel: 'What is the slope (m) of this line?',
      expression: '',
      choices,
      correctIndex,
      visualGraph: graph,
      hintText: `Slope = rise ÷ run! From A${fmtCoord(x1, y1)} to B${fmtCoord(x2, y2)}, rise = ${fmtSigned(y2 - y1)} and run = ${fmtSigned(x2 - x1)}.`,
      hintVisual: {
        type: 'steps',
        step1: `rise = ${fmtSigned(y2 - y1)},  run = ${fmtSigned(x2 - x1)}`,
        step2: `m = rise ÷ run = ${correct}`,
        accent: 0x00897b,
      },
    };
  }

  if (ask === 'intercept') {
    const correct = fmtSigned(b);
    const { choices, correctIndex } = shuffleWithCorrect(correct, [
      fmtSigned(m === b ? b + 1 : m),
      fmtSigned(-b === b ? b + 2 : -b),
      fmtSigned(b + 1),
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'coordinates',
      inputMode: 'choice',
      promptLabel: 'What is the y-intercept (b) of this line?',
      expression: '',
      choices,
      correctIndex,
      visualGraph: graph,
      hintText: `The y-intercept is where the line crosses the vertical y-axis (at x = 0)!`,
      hintVisual: {
        type: 'steps',
        step1: `Look at point A on the y-axis (x = 0)`,
        step2: `y-intercept b = ${correct}`,
        accent: 0x00897b,
      },
    };
  }

  const formatLineEq = (slope: number, intercept: number): string => {
    const mx = slope === 1 ? 'x' : slope === -1 ? '−x' : `${fmtSigned(slope)}x`;
    if (intercept === 0) return `y = ${mx}`;
    return intercept > 0 ? `y = ${mx} + ${intercept}` : `y = ${mx} − ${Math.abs(intercept)}`;
  };
  const correctEq = formatLineEq(m, b);
  const { choices, correctIndex } = shuffleWithCorrect(correctEq, [
    formatLineEq(-m, b),
    formatLineEq(m, b === 0 ? 1 : -b),
    formatLineEq(m === 1 ? 2 : 1, b),
  ]);
  return {
    id: nextId(),
    tier,
    skill: 'coordinates',
    inputMode: 'choice',
    promptLabel: 'Which equation matches the line?',
    expression: '',
    choices,
    correctIndex,
    visualGraph: graph,
    hintText: `Use y = mx + b! The y-intercept is b = ${fmtSigned(b)} and the slope is m = ${fmtSigned(m)}.`,
    hintVisual: {
      type: 'steps',
      step1: `m (slope) = ${fmtSigned(m)},  b (y-int) = ${fmtSigned(b)}`,
      step2: `${correctEq}`,
      accent: 0x00897b,
    },
  };
}

/**
 * 5. POWERS, ROOTS & PYTHAGOREAN THEOREM (G8)
 * - Tier 1–2: Squares & small powers (3², 2⁴, 10³)
 * - Tier 3: Perfect square roots & cube roots (√81, ∛27)
 * - Tier 4: Exponent laws (2³ × 2² = 2^?) & a² + b²
 * - Tier 5 / G8: Pythagorean theorem on right triangles (with right-triangle diagram!)
 */
export function generatePowersProblem(tier: number, gradeHint?: GradeLevelId): MathProblem {
  const pool =
    gradeHint === 8
      ? (['pythagoras', 'pythagoras', 'sqrt', 'power', 'exp_law'] as const)
      : tier <= 2
        ? (['power', 'power', 'sqrt'] as const)
        : tier === 3
          ? (['sqrt', 'power', 'cuberoot'] as const)
          : tier === 4
            ? (['exp_law', 'sqrt', 'pythagoras'] as const)
            : (['pythagoras', 'pythagoras', 'exp_law', 'sqrt'] as const);

  const kind = pickOne(pool);

  if (kind === 'power') {
    const specs = [
      { base: 2, exp: 3, sup: '³', ans: 8 },
      { base: 2, exp: 4, sup: '⁴', ans: 16 },
      { base: 2, exp: 5, sup: '⁵', ans: 32 },
      { base: 3, exp: 2, sup: '²', ans: 9 },
      { base: 3, exp: 3, sup: '³', ans: 27 },
      { base: 4, exp: 2, sup: '²', ans: 16 },
      { base: 4, exp: 3, sup: '³', ans: 64 },
      { base: 5, exp: 2, sup: '²', ans: 25 },
      { base: 5, exp: 3, sup: '³', ans: 125 },
      { base: 6, exp: 2, sup: '²', ans: 36 },
      { base: 7, exp: 2, sup: '²', ans: 49 },
      { base: 8, exp: 2, sup: '²', ans: 64 },
      { base: 9, exp: 2, sup: '²', ans: 81 },
      { base: 10, exp: 3, sup: '³', ans: 1000 },
    ];
    const s = pickOne(specs);
    const { choices, correctIndex } = shuffleWithCorrect(
      String(s.ans),
      [String(s.base * s.exp), ...makeSignedDistractors(s.ans, Math.max(4, s.base), false)],
    );
    const expanded = Array(s.exp).fill(s.base).join(' × ');
    return {
      id: nextId(),
      tier,
      skill: 'powers',
      promptLabel: 'Evaluate the exponent!',
      expression: `${s.base}${s.sup} = ?`,
      choices,
      correctIndex,
      hintText: `${s.base}${s.sup} means multiply ${s.base} by itself ${s.exp} times: ${expanded}!`,
      hintVisual: {
        type: 'steps',
        step1: `${s.base}${s.sup} = ${expanded}`,
        step2: `= ${s.ans}`,
        accent: 0xff7043,
      },
    };
  }

  if (kind === 'sqrt') {
    const root = randInt(3, 12);
    const sq = root * root;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(root),
      makeSignedDistractors(root, 3, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'powers',
      promptLabel: 'Find the square root!',
      expression: `√${sq} = ?`,
      choices,
      correctIndex,
      hintText: `Ask: what positive number multiplied by itself equals ${sq}?`,
      hintVisual: {
        type: 'steps',
        step1: `? × ? = ${sq}`,
        step2: `${root} × ${root} = ${sq}  →  ${root}`,
        accent: 0xff7043,
      },
    };
  }

  if (kind === 'cuberoot') {
    const root = pickOne([2, 3, 4, 5]);
    const cube = root * root * root;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(root),
      makeSignedDistractors(root, 2, false),
    );
    return {
      id: nextId(),
      tier,
      skill: 'powers',
      promptLabel: 'Find the cube root!',
      expression: `∛${cube} = ?`,
      choices,
      correctIndex,
      hintText: `What number multiplied by itself 3 times equals ${cube}?`,
      hintVisual: {
        type: 'steps',
        step1: `? × ? × ? = ${cube}`,
        step2: `${root} × ${root} × ${root} = ${cube}`,
        accent: 0xff7043,
      },
    };
  }

  if (kind === 'exp_law') {
    const sups: Record<number, string> = {
      1: '¹',
      2: '²',
      3: '³',
      4: '⁴',
      5: '⁵',
      6: '⁶',
      7: '⁷',
      8: '⁸',
      9: '⁹',
    };
    const base = pickOne([2, 3, 5, 7, 10]);
    const isMul = Math.random() < 0.6;
    const e1 = isMul ? randInt(2, 5) : randInt(5, 9);
    const e2 = isMul ? randInt(2, 4) : randInt(2, e1 - 1);
    const ans = isMul ? e1 + e2 : e1 - e2;
    const op = isMul ? '×' : '÷';
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      [String(isMul ? e1 * e2 : e1 + e2), String(ans + 1), String(Math.max(1, ans - 1))],
    );
    return {
      id: nextId(),
      tier,
      skill: 'powers',
      promptLabel: 'Use the exponent rule! Find the missing power!',
      expression: `${base}${sups[e1]} ${op} ${base}${sups[e2]} = ${base}^?`,
      choices,
      correctIndex,
      hintText: isMul
        ? `When multiplying with the same base, ADD the exponents: ${e1} + ${e2}!`
        : `When dividing with the same base, SUBTRACT the exponents: ${e1} − ${e2}!`,
      hintVisual: {
        type: 'steps',
        step1: isMul ? 'Same base × → Add exponents' : 'Same base ÷ → Subtract exponents',
        step2: `${e1} ${isMul ? '+' : '−'} ${e2} = ?`,
        accent: 0xff7043,
      },
    };
  }

  // Pythagorean theorem on right triangles!
  const triples: [number, number, number][] = [
    [3, 4, 5],
    [6, 8, 10],
    [5, 12, 13],
    [8, 15, 17],
    [9, 12, 15],
  ];
  const [a, b, c] = pickOne(triples);
  const findHyp = Math.random() < 0.65;
  const ans = findHyp ? c : b;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    makeSignedDistractors(ans, 3, false),
  );
  return {
    id: nextId(),
    tier,
    skill: 'powers',
    promptLabel: 'Use the Pythagorean Theorem (a² + b² = c²)!',
    expression: findHyp ? `a = ${a}, b = ${b}\nc = ?` : `a = ${a}, c = ${c}\nb = ?`,
    choices,
    correctIndex,
    visualShape: {
      kind: 'triangle',
      fillColor: 0xffab91,
      strokeColor: 0x4a2c18,
      rightAngleCorner: true,
      sideLabels: findHyp ? [`${b}`, `${c === ans ? 'c = ?' : c}`, `${a}`] : [`b = ?`, `${c}`, `${a}`],
    },
    hintText: findHyp
      ? `a² + b² = c² → ${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}. Now take √${c * c}!`
      : `b² = c² − a² → ${c}² − ${a}² = ${c * c} − ${a * a} = ${b * b}. Now take √${b * b}!`,
    hintVisual: {
      type: 'steps',
      step1: findHyp ? `${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}` : `${c}² − ${a}² = ${c * c} − ${a * a} = ${b * b}`,
      step2: findHyp ? `c = √${c * c} = ?` : `b = √${b * b} = ?`,
      accent: 0xff7043,
    },
  };
}

/**
 * 6. GRADE 7 CIRCLE GEOMETRY (Area & Circumference of Circles)
 */
export function generateCircleGeometryProblem(tier: number): MathProblem {
  const askArea = Math.random() < 0.5;
  const r = randInt(2, 9);
  const d = r * 2;
  if (askArea) {
    const ans = `${r * r}π`;
    const { choices, correctIndex } = shuffleWithCorrect(ans, [
      `${2 * r}π`,
      `${r * r + r}π`,
      `${Math.max(2, r * r - r)}π`,
    ]);
    return {
      id: nextId(),
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: 'Find the area of the circle (A = πr²)!',
      expression: `r = ${r} cm\nArea = ?`,
      choices,
      correctIndex,
      visualShape: {
        kind: 'circle',
        fillColor: 0x80deea,
        strokeColor: 0x006064,
        caption: `r = ${r} cm`,
      },
      hintText: `Area of a circle is A = π × r². Square the radius: ${r} × ${r} = ${r * r}, so A = ${r * r}π!`,
      hintVisual: {
        type: 'steps',
        step1: `A = π × r²`,
        step2: `r² = ${r} × ${r} = ${r * r} → ${r * r}π`,
        accent: 0x00acc1,
      },
    };
  }

  const useDiameter = Math.random() < 0.45;
  const ans = `${d}π`;
  const { choices, correctIndex } = shuffleWithCorrect(ans, [
    `${r * r}π`,
    `${r}π`,
    `${d + 2}π`,
  ]);
  return {
    id: nextId(),
    tier,
    skill: 'shapes',
    inputMode: 'choice',
    promptLabel: 'Find the circumference (C = 2πr = πd)!',
    expression: useDiameter ? `d = ${d} cm\nC = ?` : `r = ${r} cm\nC = ?`,
    choices,
    correctIndex,
    visualShape: {
      kind: 'circle',
      fillColor: 0xce93d8,
      strokeColor: 0x4a148c,
      caption: useDiameter ? `d = ${d} cm` : `r = ${r} cm`,
    },
    hintText: useDiameter
      ? `Circumference is C = π × d. With diameter d = ${d}, C = ${d}π!`
      : `Circumference is C = 2 × π × r. With radius r = ${r}, 2 × ${r} = ${d}, so C = ${d}π!`,
    hintVisual: {
      type: 'steps',
      step1: useDiameter ? `C = π × d` : `C = 2 × π × r`,
      step2: useDiameter ? `C = ${d}π` : `2 × ${r} = ${d} → ${d}π`,
      accent: 0x00acc1,
    },
  };
}
