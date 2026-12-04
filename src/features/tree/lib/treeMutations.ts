import type { Person, RelativeRole, ShajaraTreeData, Union } from '../../../shared/types/shajara';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function findParentUnion(tree: ShajaraTreeData, personId: string): Union | undefined {
  return Object.values(tree.unions).find((u) => u.childrenIds.includes(personId));
}

export function findPartnerUnions(tree: ShajaraTreeData, personId: string): Union[] {
  return Object.values(tree.unions).filter((u) => u.partner1Id === personId || u.partner2Id === personId);
}

/**
 * Add a connected relative (father, mother, spouse, child, or sibling) around an anchor person.
 */
export function addRelative(
  tree: ShajaraTreeData,
  anchorId: string,
  role: RelativeRole,
): { nextTree: ShajaraTreeData; newPersonId: string } {
  const anchor = tree.people[anchorId];
  if (!anchor) {
    throw new Error('Tanlangan shaxs topilmadi');
  }

  const nextPeople = { ...tree.people };
  const nextUnions = { ...tree.unions };
  const newId = makeId('p');
  const currentYear = String(new Date().getFullYear());

  const defaultGender =
    role === 'father'
      ? 'M'
      : role === 'mother'
        ? 'F'
        : role === 'spouse'
          ? anchor.gender === 'M'
            ? 'F'
            : 'M'
          : 'M';

  const anchorBirthStr = (anchor.birthYear || '').trim();
  const anchorBirthNum = /^\d{1,4}$/.test(anchorBirthStr) ? Number(anchorBirthStr) : NaN;
  const fatherBirthNum =
    role === 'father' && Number.isFinite(anchorBirthNum) && anchorBirthNum > 20
      ? anchorBirthNum - 20
      : undefined;

  const newPerson: Person = {
    id: newId,
    firstName: '',
    lastName: '',
    gender: defaultGender,
    birthYear: fatherBirthNum !== undefined ? String(fatherBirthNum) : undefined,
    deathYear: fatherBirthNum !== undefined ? String(fatherBirthNum + 63) : undefined,
    isAlive: role !== 'father' && role !== 'mother',
  };
  nextPeople[newId] = newPerson;

  if (role === 'spouse') {
    const existingSingleUnion = Object.values(nextUnions).find(
      (u) => (u.partner1Id === anchorId && !u.partner2Id) || (u.partner2Id === anchorId && !u.partner1Id),
    );
    if (existingSingleUnion) {
      nextUnions[existingSingleUnion.id] = {
        ...existingSingleUnion,
        partner1Id: existingSingleUnion.partner1Id || newId,
        partner2Id: existingSingleUnion.partner2Id || newId,
        marriageYear: existingSingleUnion.marriageYear || currentYear,
      };
    } else {
      const uid = makeId('u');
      nextUnions[uid] = {
        id: uid,
        partner1Id: anchorId,
        partner2Id: newId,
        childrenIds: [],
        marriageYear: currentYear,
      };
    }
  } else if (role === 'child') {
    const partnerUnions = Object.values(nextUnions).filter(
      (u) => u.partner1Id === anchorId || u.partner2Id === anchorId,
    );
    if (partnerUnions.length > 0) {
      const targetUnion = partnerUnions[0];
      nextUnions[targetUnion.id] = {
        ...targetUnion,
        childrenIds: [...targetUnion.childrenIds, newId],
      };
    } else {
      const uid = makeId('u');
      nextUnions[uid] = {
        id: uid,
        partner1Id: anchorId,
        childrenIds: [newId],
      };
    }
  } else if (role === 'father' || role === 'mother') {
    const parentUnion = Object.values(nextUnions).find((u) => u.childrenIds.includes(anchorId));
    if (parentUnion) {
      if (role === 'father' && (!parentUnion.partner1Id || !nextPeople[parentUnion.partner1Id])) {
        nextUnions[parentUnion.id] = {
          ...parentUnion,
          partner1Id: newId,
          marriageYear: parentUnion.marriageYear || (parentUnion.partner2Id ? currentYear : undefined),
        };
      } else if (!parentUnion.partner2Id) {
        nextUnions[parentUnion.id] = {
          ...parentUnion,
          partner2Id: newId,
          marriageYear: parentUnion.marriageYear || (parentUnion.partner1Id ? currentYear : undefined),
        };
      } else {
        // Both parent slots already filled: create separate parent union
        const uid = makeId('u');
        nextUnions[uid] = { id: uid, partner1Id: newId, childrenIds: [anchorId] };
      }
    } else {
      const uid = makeId('u');
      nextUnions[uid] = {
        id: uid,
        partner1Id: newId,
        childrenIds: [anchorId],
      };
    }
  } else if (role === 'sibling') {
    const parentUnion = Object.values(nextUnions).find((u) => u.childrenIds.includes(anchorId));
    if (parentUnion) {
      nextUnions[parentUnion.id] = {
        ...parentUnion,
        childrenIds: [...parentUnion.childrenIds, newId],
      };
    } else {
      // Create an anchor parent so siblings connect cleanly
      const parentId = makeId('p');
      nextPeople[parentId] = {
        id: parentId,
        firstName: '',
        lastName: '',
        gender: 'M',
        isAlive: true,
      };
      const uid = makeId('u');
      nextUnions[uid] = {
        id: uid,
        partner1Id: parentId,
        childrenIds: [anchorId, newId],
      };
    }
  }

  return {
    nextTree: {
      ...tree,
      people: nextPeople,
      unions: nextUnions,
    },
    newPersonId: newId,
  };
}

export function addChildToUnion(
  tree: ShajaraTreeData,
  unionId: string,
): { nextTree: ShajaraTreeData; newPersonId: string } {
  const targetUnion = tree.unions[unionId];
  if (!targetUnion) {
    throw new Error('Oila birligi topilmadi');
  }
  const newId = makeId('p');
  const nextPeople = {
    ...tree.people,
    [newId]: {
      id: newId,
      firstName: '',
      lastName: '',
      gender: 'M' as const,
      isAlive: true,
    },
  };
  const nextUnions = {
    ...tree.unions,
    [unionId]: {
      ...targetUnion,
      childrenIds: [...targetUnion.childrenIds, newId],
    },
  };
  return {
    nextTree: {
      ...tree,
      people: nextPeople,
      unions: nextUnions,
    },
    newPersonId: newId,
  };
}

export function updatePerson(
  tree: ShajaraTreeData,
  personId: string,
  patch: Partial<Person>,
): ShajaraTreeData {
  const existing = tree.people[personId];
  if (!existing) return tree;
  return {
    ...tree,
    people: {
      ...tree.people,
      [personId]: { ...existing, ...patch },
    },
  };
}

export function updateUnionMarriageYear(
  tree: ShajaraTreeData,
  unionId: string,
  marriageYear: string,
): ShajaraTreeData {
  const existing = tree.unions[unionId];
  if (!existing) return tree;
  const trimmed = marriageYear.trim();
  return {
    ...tree,
    unions: {
      ...tree.unions,
      [unionId]: {
        ...existing,
        marriageYear: trimmed || undefined,
      },
    },
  };
}

export interface PersonDeletionImpact {
  directChildrenIds: string[];
  descendantIds: string[];
  remainingIfDeleteAll: number;
}

/**
 * Inspect how many children and recursive descendants belong to a person's marriage(s).
 */
export function getPersonDeletionImpact(tree: ShajaraTreeData, personId: string): PersonDeletionImpact {
  const partnerUnions = findPartnerUnions(tree, personId);
  const directSet = new Set<string>();
  for (const u of partnerUnions) {
    for (const cid of u.childrenIds) {
      if (tree.people[cid]) directSet.add(cid);
    }
  }

  const descendantSet = new Set<string>();
  const queue = [...directSet];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (descendantSet.has(curr)) continue;
    descendantSet.add(curr);
    for (const u of findPartnerUnions(tree, curr)) {
      for (const cid of u.childrenIds) {
        if (tree.people[cid] && !descendantSet.has(cid)) {
          queue.push(cid);
        }
      }
    }
  }

  const totalPeople = Object.keys(tree.people).length;
  return {
    directChildrenIds: [...directSet],
    descendantIds: [...descendantSet],
    remainingIfDeleteAll: Math.max(0, totalPeople - (1 + descendantSet.size)),
  };
}

export function deletePerson(
  tree: ShajaraTreeData,
  personId: string,
  options: { deleteDescendants?: boolean } = {},
): ShajaraTreeData {
  const keys = Object.keys(tree.people);
  if (keys.length <= 1 || !tree.people[personId]) {
    return tree;
  }

  const impact = getPersonDeletionImpact(tree, personId);
  const deleteDescendants = Boolean(options.deleteDescendants);
  if (deleteDescendants && impact.remainingIfDeleteAll === 0) {
    return tree;
  }

  const toRemove = new Set<string>([personId]);
  if (deleteDescendants) {
    for (const did of impact.descendantIds) {
      toRemove.add(did);
    }
  }

  const nextPeople = { ...tree.people };
  for (const id of toRemove) {
    delete nextPeople[id];
  }
  const remainingIds = Object.keys(nextPeople);
  if (remainingIds.length === 0) {
    return tree;
  }

  const nextUnions: Record<string, Union> = {};
  for (const union of Object.values(tree.unions)) {
    const remainingChildren = union.childrenIds.filter((id) => !toRemove.has(id) && Boolean(nextPeople[id]));
    let p1 = toRemove.has(union.partner1Id) ? '' : union.partner1Id;
    let p2 = union.partner2Id && toRemove.has(union.partner2Id) ? undefined : union.partner2Id;

    if (!p1 && p2) {
      p1 = p2;
      p2 = undefined;
    }

    // If neither parent remains, drop the marriage union (children stay safely in nextPeople)
    if (!p1) {
      continue;
    }

    nextUnions[union.id] = {
      ...union,
      partner1Id: p1,
      partner2Id: p2,
      childrenIds: remainingChildren,
    };
  }

  const fallbackFocus =
    !tree.rootFocusId || toRemove.has(tree.rootFocusId) ? remainingIds[0] : tree.rootFocusId;

  return {
    rootFocusId: fallbackFocus,
    people: nextPeople,
    unions: nextUnions,
  };
}
