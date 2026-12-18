import { TICK_RATE } from '../config.js';

export const SWIFT_TIME_RATIO = 0.55;

export function swiftTickBudget(parsedLevel) {
  const par = Math.max(1, Number(parsedLevel?.par || 1));
  const loopSec = Math.max(1, Number(parsedLevel?.loopSeconds || 10));
  return Math.round(par * loopSec * TICK_RATE * SWIFT_TIME_RATIO);
}

/**
 * Evaluates mastery medals earned for a completed level clear:
 * - Swift: total recorded ticks across all chapters <= swiftTickBudget(parsedLevel)
 * - Flawless: cleared within par chapters with zero deaths and zero retries/undos
 */
export function evaluateMedals({
  parsedLevel,
  completedRecordings = [],
  chaptersUsed = completedRecordings.length,
  deathsInRun = 0,
  retriesInRun = 0
} = {}) {
  const par = Math.max(1, Number(parsedLevel?.par || 1));
  let totalTicks = 0;
  for (let i = 0; i < completedRecordings.length; i++) {
    const rec = completedRecordings[i];
    if (rec && typeof rec.length === 'number') {
      totalTicks += rec.length;
    }
  }

  const budget = swiftTickBudget(parsedLevel);
  const swift = totalTicks > 0 && totalTicks <= budget;
  const flawless = chaptersUsed <= par && deathsInRun === 0 && retriesInRun === 0;

  return {
    swift,
    flawless,
    totalTicks,
    swiftBudgetTicks: budget
  };
}

export function formatMedalLabels(medals) {
  const out = [];
  if (!medals) return out;
  if (medals.swift) out.push('Swift');
  if (medals.flawless) out.push('Flawless');
  return out;
}

export function countMedals(medalsByLevel) {
  if (!medalsByLevel || typeof medalsByLevel !== 'object') return 0;
  let total = 0;
  const keys = Object.keys(medalsByLevel);
  for (let i = 0; i < keys.length; i++) {
    const entry = medalsByLevel[keys[i]];
    if (entry && entry.swift) total++;
    if (entry && entry.flawless) total++;
  }
  return total;
}
