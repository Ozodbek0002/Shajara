import type { Person, RelativeRole, ShajaraTreeData, Union } from '@/shared/types/shajara';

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

  const newPerson: Person = {
    id: newId,
    firstName: '',
    lastName: '',
    gender: defaultGender,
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

export function deletePerson(tree: ShajaraTreeData, personId: string): ShajaraTreeData {
  const keys = Object.keys(tree.people);
  if (keys.length <= 1 || !tree.people[personId]) {
    return tree;
  }

  const nextPeople = { ...tree.people };
  delete nextPeople[personId];

  const nextUnions: Record<string, Union> = {};
  for (const union of Object.values(tree.unions)) {
    const remainingChildren = union.childrenIds.filter((id) => id !== personId);
    let p1 = union.partner1Id === personId ? '' : union.partner1Id;
    let p2 = union.partner2Id === personId ? undefined : union.partner2Id;

    if (!p1 && p2) {
      p1 = p2;
      p2 = undefined;
    }

    if (!p1 && remainingChildren.length === 0) continue;
    if (!p1 && remainingChildren.length > 0) {
      // Drop empty union if no parents left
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
    tree.rootFocusId === personId ? Object.keys(nextPeople)[0] : tree.rootFocusId;

  return {
    rootFocusId: fallbackFocus,
    people: nextPeople,
    unions: nextUnions,
  };
}
