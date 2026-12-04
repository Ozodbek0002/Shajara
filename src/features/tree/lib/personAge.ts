import type { Person } from '../../../shared/types/shajara';

export interface PersonAgeInfo {
  age: number | null;
  isDeceased: boolean;
  yearsLabel: string;
}

/**
 * Compute formatted lifespan text, deceased status, and age from birth/death years.
 */
export function getPersonAgeInfo(
  person: Pick<Person, 'birthYear' | 'deathYear' | 'isAlive'>,
  referenceYear = new Date().getFullYear(),
): PersonAgeInfo {
  const birthStr = (person.birthYear || '').trim();
  const deathStr = (person.deathYear || '').trim();
  const isDeceased = Boolean(deathStr) || person.isAlive === false;

  const birthNum = /^\d{1,4}$/.test(birthStr) ? Number(birthStr) : NaN;
  const deathNum = /^\d{1,4}$/.test(deathStr) ? Number(deathStr) : NaN;

  let age: number | null = null;
  if (Number.isFinite(birthNum) && birthNum > 0) {
    if (Number.isFinite(deathNum) && deathNum >= birthNum) {
      age = deathNum - birthNum;
    } else if (!isDeceased && referenceYear >= birthNum) {
      age = referenceYear - birthNum;
    }
  }

  const yearsLabel = birthStr
    ? deathStr
      ? `${birthStr}–${deathStr}`
      : `${birthStr}–...`
    : isDeceased
      ? 'Xotira'
      : 'Tirik';

  return { age, isDeceased, yearsLabel };
}
