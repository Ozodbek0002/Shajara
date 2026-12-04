import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTreeLayout } from '../src/features/tree/lib/layoutEngine.ts';
import { parseImportedShajaraJson } from '../src/features/tree/lib/exportTree.ts';
import { deletePerson, getPersonDeletionImpact, addRelative } from '../src/features/tree/lib/treeMutations.ts';
import { getPersonAgeInfo } from '../src/features/tree/lib/personAge.ts';

test('Focus owner and direct parents stay centered when father has 5 siblings', () => {
  const tree = {
    rootFocusId: 'me',
    people: {
      bobo: { id: 'bobo', firstName: 'Bobo', lastName: 'X', gender: 'M' },
      buvi: { id: 'buvi', firstName: 'Buvi', lastName: 'X', gender: 'F' },
      father: { id: 'father', firstName: 'Otam', lastName: 'X', gender: 'M' },
      mother: { id: 'mother', firstName: 'Onam', lastName: 'X', gender: 'F' },
      u1: { id: 'u1', firstName: 'Amaki1', lastName: 'X', gender: 'M' },
      u1w: { id: 'u1w', firstName: 'Kelini1', lastName: 'X', gender: 'F' },
      u2: { id: 'u2', firstName: 'Amaki2', lastName: 'X', gender: 'M' },
      u3: { id: 'u3', firstName: 'Amaki3', lastName: 'X', gender: 'M' },
      u4: { id: 'u4', firstName: 'Amma4', lastName: 'X', gender: 'F' },
      u5: { id: 'u5', firstName: 'Amma5', lastName: 'X', gender: 'F' },
      me: { id: 'me', firstName: 'Ozodbek', lastName: 'X', gender: 'M' },
      wife: { id: 'wife', firstName: 'Maftuna', lastName: 'X', gender: 'F' },
      b1: { id: 'b1', firstName: 'Ukam1', lastName: 'X', gender: 'M' },
      b2: { id: 'b2', firstName: 'Ukam2', lastName: 'X', gender: 'M' },
      child: { id: 'child', firstName: 'Hadicha', lastName: 'X', gender: 'F' },
    },
    unions: {
      uGrand: { id: 'uGrand', partner1Id: 'bobo', partner2Id: 'buvi', childrenIds: ['father', 'u1', 'u2', 'u3', 'u4', 'u5'] },
      uUncle1: { id: 'uUncle1', partner1Id: 'u1', partner2Id: 'u1w', childrenIds: [] },
      uParents: { id: 'uParents', partner1Id: 'father', partner2Id: 'mother', childrenIds: ['me', 'b1', 'b2'] },
      uSelf: { id: 'uSelf', partner1Id: 'me', partner2Id: 'wife', childrenIds: ['child'] },
    },
  };

  const layout = computeTreeLayout(tree, 'vertical');
  const meNode = layout.nodes.me;
  const fatherNode = layout.nodes.father;
  const allNodes = Object.values(layout.nodes);

  for (let i = 0; i < allNodes.length; i++) {
    for (let j = i + 1; j < allNodes.length; j++) {
      const a = allNodes[i];
      const b = allNodes[j];
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      assert.equal(overlapX && overlapY, false, `Overlap detected between ${a.person.id} and ${b.person.id}`);
    }
  }

  const unclesLeft = ['u1', 'u2', 'u3', 'u4', 'u5'].filter((id) => layout.nodes[id].x < fatherNode.x);
  const unclesRight = ['u1', 'u2', 'u3', 'u4', 'u5'].filter((id) => layout.nodes[id].x > fatherNode.x);
  assert.ok(unclesLeft.length >= 2, `Expected >=2 uncles on left, got ${unclesLeft.length}`);
  assert.ok(unclesRight.length >= 2, `Expected >=2 uncles on right, got ${unclesRight.length}`);

  assert.ok(layout.nodes.b1.x < meNode.x || layout.nodes.b2.x < meNode.x);
  assert.ok(layout.nodes.b1.x > meNode.x || layout.nodes.b2.x > meNode.x);
});

test('parseImportedShajaraJson supports re-import of exported shajara-v1 JSON with empty names', () => {
  const exported = JSON.stringify({
    format: 'shajara-v1',
    title: 'Ozodovlar shajarasi',
    data: {
      rootFocusId: 'p1',
      people: {
        p1: { id: 'p1', firstName: 'Ozodbek', lastName: 'Ozodov', gender: 'M', isAlive: true },
        p2: { id: 'p2', firstName: '', lastName: '', gender: 'F', isAlive: true },
      },
      unions: {
        u1: { id: 'u1', partner1Id: 'p1', partner2Id: 'p2', childrenIds: [], marriageYear: '2026' },
      },
    },
  });

  const parsed = parseImportedShajaraJson(exported);
  assert.equal(parsed.title, 'Ozodovlar shajarasi');
  assert.equal(Object.keys(parsed.data.people).length, 2);
  assert.equal(parsed.data.people.p2.firstName, '');
  assert.equal(parsed.data.people.p2.gender, 'F');
  assert.equal(parsed.data.unions.u1.marriageYear, '2026');
});

test('Multi-spouse layout keeps extra wives beside shared partner with children directly underneath each wife', () => {
  const tree = {
    rootFocusId: 'men',
    people: {
      davlat: { id: 'davlat', firstName: 'Davlat', lastName: 'X', gender: 'M' },
      otabek: { id: 'otabek', firstName: 'Otabek', lastName: 'X', gender: 'M' },
      x1: { id: 'x1', firstName: 'Xotini1', lastName: 'X', gender: 'F' },
      x2: { id: 'x2', firstName: 'Xotini2', lastName: 'X', gender: 'F' },
      x3: { id: 'x3', firstName: 'Xotin3', lastName: 'X', gender: 'F' },
      x2c1: { id: 'x2c1', firstName: 'X2Bola1', lastName: 'X', gender: 'M' },
      x2c2: { id: 'x2c2', firstName: 'X2Bola2', lastName: 'X', gender: 'M' },
      x3c1: { id: 'x3c1', firstName: 'X3Bola1', lastName: 'X', gender: 'M' },
      bobo: { id: 'bobo', firstName: 'Ozodbek', lastName: 'X', gender: 'M' },
      buvi: { id: 'buvi', firstName: 'Bikajon', lastName: 'X', gender: 'F' },
      u1b1: { id: 'u1b1', firstName: 'Aka1', lastName: 'X', gender: 'M' },
      u1b2: { id: 'u1b2', firstName: 'Aka2', lastName: 'X', gender: 'M' },
      men: { id: 'men', firstName: 'Ozodbek', lastName: 'Ozodov', gender: 'M' },
    },
    unions: {
      uTop: { id: 'uTop', partner1Id: 'davlat', childrenIds: ['otabek'] },
      u1: { id: 'u1', partner1Id: 'otabek', partner2Id: 'x1', childrenIds: ['bobo', 'u1b1', 'u1b2'], marriageYear: '1930' },
      u2: { id: 'u2', partner1Id: 'otabek', partner2Id: 'x2', childrenIds: ['x2c1', 'x2c2'], marriageYear: '2026' },
      u3: { id: 'u3', partner1Id: 'otabek', partner2Id: 'x3', childrenIds: ['x3c1'], marriageYear: '2025' },
      uBobo: { id: 'uBobo', partner1Id: 'bobo', partner2Id: 'buvi', childrenIds: ['men'], marriageYear: '1965' },
    },
  };

  const layout = computeTreeLayout(tree, 'vertical');
  const allNodes = Object.values(layout.nodes);

  // Zero overlaps across all 13 cards
  for (let i = 0; i < allNodes.length; i++) {
    for (let j = i + 1; j < allNodes.length; j++) {
      const a = allNodes[i];
      const b = allNodes[j];
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      assert.equal(overlapX && overlapY, false, `Overlap between ${a.person.id} and ${b.person.id}`);
    }
  }

  // Extra wives must sit to the left of Otabek, with X3 outer-left and X2 inner-left next to Otabek
  assert.ok(layout.nodes.x3.x < layout.nodes.x2.x);
  assert.ok(layout.nodes.x2.x < layout.nodes.otabek.x);
  assert.ok(layout.nodes.otabek.x < layout.nodes.x1.x);

  // X2's children must sit directly underneath X2 (to the left of Otabek, NOT mixed with X1's spine!)
  assert.ok(layout.nodes.x2c2.x < layout.nodes.bobo.x);
  assert.ok(layout.nodes.x3c1.x < layout.nodes.x2c1.x);

  // X1's non-spine siblings stay to the right of the main spine, clear of X2/X3
  assert.ok(layout.nodes.bobo.x < layout.nodes.u1b1.x);
  assert.equal(layout.spouseBridges.length, 4);
});

test('deletePerson handles deleteDescendants true vs false cleanly', () => {
  const tree = {
    rootFocusId: 'men',
    people: {
      otabek: { id: 'otabek', firstName: 'Otabek', lastName: 'X', gender: 'M' },
      x1: { id: 'x1', firstName: 'Xotini1', lastName: 'X', gender: 'F' },
      x2: { id: 'x2', firstName: 'Xotini2', lastName: 'X', gender: 'F' },
      men: { id: 'men', firstName: 'Ozodbek', lastName: 'X', gender: 'M' },
      c1: { id: 'c1', firstName: 'Bola1', lastName: 'X', gender: 'M' },
      c2: { id: 'c2', firstName: 'Bola2', lastName: 'X', gender: 'F' },
      gc1: { id: 'gc1', firstName: 'Nevara1', lastName: 'X', gender: 'M' },
    },
    unions: {
      u1: { id: 'u1', partner1Id: 'otabek', partner2Id: 'x1', childrenIds: ['men'] },
      u2: { id: 'u2', partner1Id: 'otabek', partner2Id: 'x2', childrenIds: ['c1', 'c2'] },
      uC1: { id: 'uC1', partner1Id: 'c1', childrenIds: ['gc1'] },
    },
  };

  const impact = getPersonDeletionImpact(tree, 'x2');
  assert.deepEqual(impact.directChildrenIds.sort(), ['c1', 'c2']);
  assert.deepEqual(impact.descendantIds.sort(), ['c1', 'c2', 'gc1']);
  assert.equal(impact.remainingIfDeleteAll, 3); // otabek, x1, men remain

  // Option 1: Delete ONLY parent x2 (keep children under otabek)
  const onlyParentDeleted = deletePerson(tree, 'x2', { deleteDescendants: false });
  assert.equal(onlyParentDeleted.people.x2, undefined);
  assert.ok(onlyParentDeleted.people.c1);
  assert.ok(onlyParentDeleted.people.c2);
  assert.ok(onlyParentDeleted.people.gc1);
  assert.equal(onlyParentDeleted.unions.u2.partner1Id, 'otabek');
  assert.equal(onlyParentDeleted.unions.u2.partner2Id, undefined);
  assert.deepEqual(onlyParentDeleted.unions.u2.childrenIds, ['c1', 'c2']);

  // Option 2: Delete parent x2 AND all children/descendants from that marriage
  const withChildrenDeleted = deletePerson(tree, 'x2', { deleteDescendants: true });
  assert.equal(withChildrenDeleted.people.x2, undefined);
  assert.equal(withChildrenDeleted.people.c1, undefined);
  assert.equal(withChildrenDeleted.people.c2, undefined);
  assert.equal(withChildrenDeleted.people.gc1, undefined);
  assert.ok(withChildrenDeleted.people.otabek);
  assert.ok(withChildrenDeleted.people.x1);
  assert.ok(withChildrenDeleted.people.men);
  assert.equal(withChildrenDeleted.unions.u2.childrenIds.length, 0);
});

test('getPersonAgeInfo computes age & deceased status and father defaults (-20 birth, +63 death)', () => {
  const deceasedInfo = getPersonAgeInfo({ birthYear: '1917', deathYear: '1985', isAlive: false }, 2026);
  assert.equal(deceasedInfo.age, 68);
  assert.equal(deceasedInfo.isDeceased, true);
  assert.equal(deceasedInfo.yearsLabel, '1917–1985');

  const livingInfo = getPersonAgeInfo({ birthYear: '2002', isAlive: true }, 2026);
  assert.equal(livingInfo.age, 24);
  assert.equal(livingInfo.isDeceased, false);
  assert.equal(livingInfo.yearsLabel, '2002–...');

  const baseTree = {
    rootFocusId: 'child',
    people: {
      child: { id: 'child', firstName: 'Karim', lastName: 'X', gender: 'M', birthYear: '1941', isAlive: false },
    },
    unions: {},
  };
  const { nextTree, newPersonId } = addRelative(baseTree, 'child', 'father');
  const father = nextTree.people[newPersonId];
  assert.equal(father.firstName, '');
  assert.equal(father.lastName, '');
  assert.equal(father.gender, 'M');
  assert.equal(father.birthYear, '1921');
  assert.equal(father.deathYear, '1984');
  assert.equal(father.isAlive, false);
});
