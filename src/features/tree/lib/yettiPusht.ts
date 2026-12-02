import type { Person, ShajaraTreeData } from '@/shared/types/shajara';
import { findParentUnion } from '@/features/tree/lib/treeMutations';

export interface AncestorStep {
  level: number;
  pushtLabel: string;
  person: Person;
}

const PUSHT_LABELS = [
  '1. O‘zi',
  '2. Ota / Ona',
  '3. Bobo / Buvi',
  '4. Katta bobo',
  '5. Tug‘ (5-ajdod)',
  '6. Ud (6-ajdod)',
  '7. Pusht (7-ajdod)',
];

/**
 * Trace up to 7 direct ancestral generations (Yetti pusht) from a selected person.
 */
export function computeYettiPusht(
  tree: ShajaraTreeData,
  focusPersonId?: string,
): {
  steps: AncestorStep[];
  lineagePersonIds: Set<string>;
  lineageUnionIds: Set<string>;
} {
  const lineagePersonIds = new Set<string>();
  const lineageUnionIds = new Set<string>();
  const steps: AncestorStep[] = [];

  if (!focusPersonId || !tree.people[focusPersonId]) {
    return { steps, lineagePersonIds, lineageUnionIds };
  }

  let currentId: string | undefined = focusPersonId;
  const visited = new Set<string>();

  for (let i = 0; i < 7 && currentId; i++) {
    if (visited.has(currentId)) break;
    visited.add(currentId);

    const person = tree.people[currentId];
    if (!person) break;

    lineagePersonIds.add(person.id);
    steps.push({
      level: i + 1,
      pushtLabel: PUSHT_LABELS[i] || `${i + 1}-ajdod`,
      person,
    });

    const parentUnion = findParentUnion(tree, currentId);
    if (!parentUnion) break;

    lineageUnionIds.add(parentUnion.id);
    const p1 = tree.people[parentUnion.partner1Id];
    const p2 = parentUnion.partner2Id ? tree.people[parentUnion.partner2Id] : undefined;

    // Prefer paternal line when both parents exist, else whichever parent exists
    if (p1 && p1.gender === 'M') {
      currentId = p1.id;
      if (p2) lineagePersonIds.add(p2.id);
    } else if (p2 && p2.gender === 'M') {
      currentId = p2.id;
      if (p1) lineagePersonIds.add(p1.id);
    } else {
      currentId = p1?.id || p2?.id;
    }
  }

  return { steps, lineagePersonIds, lineageUnionIds };
}
