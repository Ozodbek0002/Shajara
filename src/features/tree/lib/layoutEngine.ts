import type { LayoutOrientation, Person, ShajaraTreeData } from '../../../shared/types/shajara';

export interface PositionedPerson {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
  gen: number;
}

export interface SpouseBridge {
  unionId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  marriageYear?: string;
}

export interface ParentChildEdge {
  id: string;
  unionId: string;
  childId: string;
  path: string;
}

export interface TreeLayout {
  orientation: LayoutOrientation;
  nodes: Record<string, PositionedPerson>;
  spouseBridges: SpouseBridge[];
  edges: ParentChildEdge[];
  width: number;
  height: number;
  generations: number;
}

interface LayoutUnit {
  id: string;
  gen: number;
  memberIds: string[];
  unionId?: string;
  childrenUnitIds: string[];
  width: number;
  x: number;
  subtreeWidth: number;
}

const DIMS = {
  vertical: {
    cardW: 212,
    cardH: 102,
    spouseGap: 34,
    siblingGap: 42,
    genGap: 88,
    padding: 80,
  },
  horizontal: {
    cardW: 218,
    cardH: 94,
    spouseGap: 26,
    siblingGap: 36,
    genGap: 104,
    padding: 80,
  },
} as const;

/**
 * Trace direct ancestral person IDs upward from the focus person so the owner's
 * direct lineage can serve as the central spine of the layout.
 */
function collectDirectSpinePersonIds(tree: ShajaraTreeData, focusPersonId: string): Set<string> {
  const spine = new Set<string>();
  const unions = Object.values(tree.unions);
  let currentId: string | undefined = focusPersonId;

  while (currentId && !spine.has(currentId) && tree.people[currentId]) {
    spine.add(currentId);
    const parentUnion = unions.find((u) => u.childrenIds.includes(currentId!));
    if (!parentUnion) break;

    const p1 = tree.people[parentUnion.partner1Id];
    const p2 = parentUnion.partner2Id ? tree.people[parentUnion.partner2Id] : undefined;
    if (p1 && p1.gender === 'M') {
      currentId = p1.id;
    } else if (p2 && p2.gender === 'M') {
      currentId = p2.id;
    } else {
      currentId = p1?.id || p2?.id;
    }
  }
  return spine;
}

/**
 * Compute an overlap-free, multi-generation genealogy layout that keeps the
 * owner's direct lineage centered with siblings balanced symmetrically around it.
 */
export function computeTreeLayout(
  tree: ShajaraTreeData,
  orientation: LayoutOrientation = 'vertical',
): TreeLayout {
  const peopleIds = Object.keys(tree.people);
  if (peopleIds.length === 0) {
    return { orientation, nodes: {}, spouseBridges: [], edges: [], width: 600, height: 400, generations: 0 };
  }

  const cfg = DIMS[orientation];
  const unions = Object.values(tree.unions);

  // 1. Assign generation level via BFS across unions so parents, spouses, and children align strictly.
  const genMap = new Map<string, number>();
  const anchorStart = tree.rootFocusId && tree.people[tree.rootFocusId] ? tree.rootFocusId : peopleIds[0];

  const assignComponentGenerations = (startId: string) => {
    if (genMap.has(startId)) return;
    genMap.set(startId, 0);
    const queue: string[] = [startId];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const g = genMap.get(curr)!;

      for (const u of unions) {
        const isP1 = u.partner1Id === curr;
        const isP2 = u.partner2Id === curr;
        if (isP1 || isP2) {
          const other = isP1 ? u.partner2Id : u.partner1Id;
          if (other && tree.people[other] && !genMap.has(other)) {
            genMap.set(other, g);
            queue.push(other);
          }
          for (const cid of u.childrenIds) {
            if (tree.people[cid] && !genMap.has(cid)) {
              genMap.set(cid, g + 1);
              queue.push(cid);
            }
          }
        }
        if (u.childrenIds.includes(curr)) {
          if (u.partner1Id && tree.people[u.partner1Id] && !genMap.has(u.partner1Id)) {
            genMap.set(u.partner1Id, g - 1);
            queue.push(u.partner1Id);
          }
          if (u.partner2Id && tree.people[u.partner2Id] && !genMap.has(u.partner2Id)) {
            genMap.set(u.partner2Id, g - 1);
            queue.push(u.partner2Id);
          }
        }
      }
    }
  };

  assignComponentGenerations(anchorStart);
  for (const pid of peopleIds) {
    assignComponentGenerations(pid);
  }

  const minGen = Math.min(...genMap.values());
  const maxGen = Math.max(...genMap.values());
  for (const [pid, g] of genMap) {
    genMap.set(pid, g - minGen);
  }
  const generations = maxGen - minGen + 1;

  // 2. Group people into couple/single LayoutUnits (keeping union partners side by side).
  const personToUnit = new Map<string, string>();
  const units = new Map<string, LayoutUnit>();
  const unionToUnit = new Map<string, string>();

  const cardSpan = orientation === 'vertical' ? cfg.cardW : cfg.cardH;

  const sortedUnions = [...unions].sort((a, b) => {
    const aScore = (a.partner2Id ? 2 : 0) + a.childrenIds.length;
    const bScore = (b.partner2Id ? 2 : 0) + b.childrenIds.length;
    return bScore - aScore;
  });

  for (const u of sortedUnions) {
    const p1 = tree.people[u.partner1Id];
    const p2 = u.partner2Id ? tree.people[u.partner2Id] : undefined;
    if (!p1) continue;

    const p1Taken = personToUnit.has(p1.id);
    const p2Taken = p2 ? personToUnit.has(p2.id) : false;

    if (!p1Taken && (!p2 || !p2Taken)) {
      const members = p2 ? [p1.id, p2.id] : [p1.id];
      const uid = `unit-${u.id}`;
      const width = members.length === 2 ? cardSpan * 2 + cfg.spouseGap : cardSpan;
      units.set(uid, {
        id: uid,
        gen: genMap.get(p1.id) ?? 0,
        memberIds: members,
        unionId: u.id,
        childrenUnitIds: [],
        width,
        x: 0,
        subtreeWidth: width,
      });
      personToUnit.set(p1.id, uid);
      if (p2) personToUnit.set(p2.id, uid);
      unionToUnit.set(u.id, uid);
    } else if (!p1Taken && p2 && p2Taken) {
      const uid = `unit-s-${p1.id}`;
      units.set(uid, {
        id: uid,
        gen: genMap.get(p1.id) ?? 0,
        memberIds: [p1.id],
        unionId: u.id,
        childrenUnitIds: [],
        width: cardSpan,
        x: 0,
        subtreeWidth: cardSpan,
      });
      personToUnit.set(p1.id, uid);
      unionToUnit.set(u.id, personToUnit.get(p2.id)!);
    } else if (p1Taken && p2 && !p2Taken) {
      const existingUid = personToUnit.get(p1.id)!;
      const existingUnit = units.get(existingUid)!;
      if (existingUnit.memberIds.length === 1) {
        existingUnit.memberIds.push(p2.id);
        existingUnit.width = cardSpan * 2 + cfg.spouseGap;
        existingUnit.subtreeWidth = existingUnit.width;
        existingUnit.unionId = existingUnit.unionId || u.id;
        personToUnit.set(p2.id, existingUid);
        unionToUnit.set(u.id, existingUid);
      } else {
        const uid = `unit-s-${p2.id}`;
        units.set(uid, {
          id: uid,
          gen: genMap.get(p2.id) ?? 0,
          memberIds: [p2.id],
          unionId: u.id,
          childrenUnitIds: [],
          width: cardSpan,
          x: 0,
          subtreeWidth: cardSpan,
        });
        personToUnit.set(p2.id, uid);
        unionToUnit.set(u.id, existingUid);
      }
    } else {
      unionToUnit.set(u.id, personToUnit.get(p1.id)!);
    }
  }

  for (const pid of peopleIds) {
    if (!personToUnit.has(pid)) {
      const uid = `unit-p-${pid}`;
      units.set(uid, {
        id: uid,
        gen: genMap.get(pid) ?? 0,
        memberIds: [pid],
        childrenUnitIds: [],
        width: cardSpan,
        x: 0,
        subtreeWidth: cardSpan,
      });
      personToUnit.set(pid, uid);
    }
  }

  // 3. Wire parent -> child unit hierarchy (avoid duplicate child ownership).
  const hasParentUnit = new Set<string>();
  for (const u of unions) {
    const pUnitId = unionToUnit.get(u.id);
    if (!pUnitId) continue;
    const pUnit = units.get(pUnitId);
    if (!pUnit) continue;

    for (const cid of u.childrenIds) {
      const cUnitId = personToUnit.get(cid);
      if (!cUnitId || cUnitId === pUnitId || hasParentUnit.has(cUnitId)) continue;
      pUnit.childrenUnitIds.push(cUnitId);
      hasParentUnit.add(cUnitId);
    }
  }

  // Identify direct-spine units leading to the tree owner (rootFocusId)
  const spinePersonIds = collectDirectSpinePersonIds(tree, anchorStart);
  const spineUnitIds = new Set<string>();
  for (const pid of spinePersonIds) {
    const uid = personToUnit.get(pid);
    if (uid) spineUnitIds.add(uid);
  }

  // 4. Compute recursive subtree widths and symmetrically balance siblings around spine children.
  const visitedWidth = new Set<string>();
  const computeSubtreeWidth = (unitId: string): number => {
    if (visitedWidth.has(unitId)) return units.get(unitId)?.subtreeWidth ?? cardSpan;
    visitedWidth.add(unitId);
    const unit = units.get(unitId)!;
    if (unit.childrenUnitIds.length === 0) {
      unit.subtreeWidth = unit.width;
      return unit.subtreeWidth;
    }

    for (const cid of unit.childrenUnitIds) {
      computeSubtreeWidth(cid);
    }

    // Balance siblings around the owner's direct-lineage child so the owner stays centered
    const spineChildId = unit.childrenUnitIds.find((cid) => spineUnitIds.has(cid));
    if (spineChildId && unit.childrenUnitIds.length > 1) {
      const others = unit.childrenUnitIds.filter((cid) => cid !== spineChildId);
      const left: string[] = [];
      const right: string[] = [];
      let leftW = 0;
      let rightW = 0;

      for (const oid of others) {
        const w = units.get(oid)!.subtreeWidth + cfg.siblingGap;
        if (leftW <= rightW) {
          left.push(oid);
          leftW += w;
        } else {
          right.push(oid);
          rightW += w;
        }
      }
      unit.childrenUnitIds = [...left, spineChildId, ...right];
    }

    const childrenSum =
      unit.childrenUnitIds.reduce((acc, cid) => acc + units.get(cid)!.subtreeWidth, 0) +
      Math.max(0, unit.childrenUnitIds.length - 1) * cfg.siblingGap;
    unit.subtreeWidth = Math.max(unit.width, childrenSum);
    return unit.subtreeWidth;
  };

  const rootUnits = [...units.values()]
    .filter((u) => !hasParentUnit.has(u.id))
    .sort((a, b) => a.gen - b.gen);

  for (const r of rootUnits) computeSubtreeWidth(r.id);

  const placedUnits = new Set<string>();
  const placeSubtree = (unitId: string, startX: number) => {
    if (placedUnits.has(unitId)) return;
    placedUnits.add(unitId);
    const unit = units.get(unitId)!;
    unit.x = startX + (unit.subtreeWidth - unit.width) / 2;

    if (unit.childrenUnitIds.length === 0) return;
    const totalChildrenW =
      unit.childrenUnitIds.reduce((acc, cid) => acc + units.get(cid)!.subtreeWidth, 0) +
      Math.max(0, unit.childrenUnitIds.length - 1) * cfg.siblingGap;

    let cursorX = startX + Math.max(0, (unit.subtreeWidth - totalChildrenW) / 2);
    for (const cid of unit.childrenUnitIds) {
      placeSubtree(cid, cursorX);
      cursorX += units.get(cid)!.subtreeWidth + cfg.siblingGap;
    }
  };

  let rootCursor = cfg.padding;
  for (const r of rootUnits) {
    placeSubtree(r.id, rootCursor);
    rootCursor += r.subtreeWidth + cfg.siblingGap * 1.5;
  }

  // 5. Row-by-row collision resolution + spine-centered parent alignment (guarantees 0 overlaps).
  const unitsByGen = new Map<number, LayoutUnit[]>();
  for (const u of units.values()) {
    const arr = unitsByGen.get(u.gen) || [];
    arr.push(u);
    unitsByGen.set(u.gen, arr);
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let g = generations - 1; g >= 0; g--) {
      const row = unitsByGen.get(g) || [];
      for (const u of row) {
        if (u.childrenUnitIds.length > 0) {
          const spineChildId = spineUnitIds.has(u.id)
            ? u.childrenUnitIds.find((cid) => spineUnitIds.has(cid))
            : undefined;
          if (spineChildId && units.has(spineChildId)) {
            // Align spine parent directly above the direct-lineage child unit
            const sc = units.get(spineChildId)!;
            const targetMid = sc.x + sc.width / 2;
            u.x = targetMid - u.width / 2;
          } else {
            const firstChild = units.get(u.childrenUnitIds[0])!;
            const lastChild = units.get(u.childrenUnitIds[u.childrenUnitIds.length - 1])!;
            const targetMid = (firstChild.x + (lastChild.x + lastChild.width)) / 2;
            u.x = targetMid - u.width / 2;
          }
        }
      }
      row.sort((a, b) => a.x - b.x);
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1];
        const minAllowed = prev.x + prev.width + cfg.siblingGap;
        if (row[i].x < minAllowed) {
          row[i].x = minAllowed;
        }
      }
    }
  }

  // Normalize min X to cfg.padding
  const minX = Math.min(...[...units.values()].map((u) => u.x));
  const shiftX = cfg.padding - minX;
  for (const u of units.values()) {
    u.x += shiftX;
  }

  // 6. Convert unit positions into final card coordinates (Vertical vs Horizontal).
  const nodes: Record<string, PositionedPerson> = {};
  let maxRight = 0;
  let maxBottom = 0;

  for (const u of units.values()) {
    const genCoord = cfg.padding + u.gen * ((orientation === 'vertical' ? cfg.cardH : cfg.cardW) + cfg.genGap);
    u.memberIds.forEach((pid, idx) => {
      const person = tree.people[pid];
      if (!person) return;
      const offsetAlong = u.x + idx * (cardSpan + cfg.spouseGap);
      const x = orientation === 'vertical' ? offsetAlong : genCoord;
      const y = orientation === 'vertical' ? genCoord : offsetAlong;
      nodes[pid] = {
        person,
        x,
        y,
        width: cfg.cardW,
        height: cfg.cardH,
        gen: u.gen,
      };
      maxRight = Math.max(maxRight, x + cfg.cardW);
      maxBottom = Math.max(maxBottom, y + cfg.cardH);
    });
  }

  // 7. Build spouse bridges and smooth cubic Bézier parent-child connectors.
  const spouseBridges: SpouseBridge[] = [];
  const edges: ParentChildEdge[] = [];

  for (const u of unions) {
    const n1 = nodes[u.partner1Id];
    const n2 = u.partner2Id ? nodes[u.partner2Id] : undefined;
    if (!n1) continue;

    let originX: number;
    let originY: number;

    if (n2) {
      const leftNode = orientation === 'vertical' ? (n1.x <= n2.x ? n1 : n2) : (n1.y <= n2.y ? n1 : n2);
      const rightNode = leftNode === n1 ? n2 : n1;

      if (orientation === 'vertical') {
        const x1 = leftNode.x + leftNode.width;
        const y1 = leftNode.y + leftNode.height / 2;
        const x2 = rightNode.x;
        const y2 = rightNode.y + rightNode.height / 2;
        originX = (x1 + x2) / 2;
        originY = y1;
        spouseBridges.push({
          unionId: u.id,
          x1,
          y1,
          x2,
          y2,
          midX: originX,
          midY: originY,
          marriageYear: u.marriageYear,
        });
      } else {
        const x1 = leftNode.x + leftNode.width / 2;
        const y1 = leftNode.y + leftNode.height;
        const x2 = rightNode.x + rightNode.width / 2;
        const y2 = rightNode.y;
        originX = x1;
        originY = (y1 + y2) / 2;
        spouseBridges.push({
          unionId: u.id,
          x1,
          y1,
          x2,
          y2,
          midX: originX,
          midY: originY,
          marriageYear: u.marriageYear,
        });
      }
    } else {
      originX = orientation === 'vertical' ? n1.x + n1.width / 2 : n1.x + n1.width;
      originY = orientation === 'vertical' ? n1.y + n1.height : n1.y + n1.height / 2;
    }

    for (const cid of u.childrenIds) {
      const child = nodes[cid];
      if (!child) continue;

      if (orientation === 'vertical') {
        const targetX = child.x + child.width / 2;
        const targetY = child.y;
        const midY = (originY + targetY) / 2;
        const path = `M ${originX} ${originY} C ${originX} ${midY}, ${targetX} ${midY}, ${targetX} ${targetY}`;
        edges.push({ id: `${u.id}-${cid}`, unionId: u.id, childId: cid, path });
      } else {
        const targetX = child.x;
        const targetY = child.y + child.height / 2;
        const midX = (originX + targetX) / 2;
        const path = `M ${originX} ${originY} C ${midX} ${originY}, ${midX} ${targetY}, ${targetX} ${targetY}`;
        edges.push({ id: `${u.id}-${cid}`, unionId: u.id, childId: cid, path });
      }
    }
  }

  return {
    orientation,
    nodes,
    spouseBridges,
    edges,
    width: Math.max(800, maxRight + cfg.padding),
    height: Math.max(540, maxBottom + cfg.padding),
    generations,
  };
}
