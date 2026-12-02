import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTreeLayout } from '../src/features/tree/lib/layoutEngine.ts';
import { parseImportedShajaraJson } from '../src/features/tree/lib/exportTree.ts';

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
