import type { LayoutOrientation, Person, ShajaraTreeData, Union } from '../../../shared/types/shajara';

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
  path: string;
  badgeX: number;
  badgeY: number;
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

interface SecondaryAttachMeta {
  primaryUnitId: string;
  sharedPartnerId: string;
  side: 'left' | 'right';
  order: number;
}

interface LayoutUnit {
  id: string;
  gen: number;
  memberIds: string[];
  unionId?: string;
  childrenUnitIds: string[];
  attachedLeftIds: string[];
  attachedRightIds: string[];
  secondaryOf?: SecondaryAttachMeta;
  width: number;
  x: number;
  coreSubtreeWidth: number;
  subtreeWidth: number;
}

const DIMS = {
  vertical: {
    cardW: 212,
    cardH: 102,
    spouseGap: 48,
    siblingGap: 42,
    genGap: 104,
    padding: 84,
  },
  horizontal: {
    cardW: 218,
    cardH: 94,
    spouseGap: 36,
    siblingGap: 38,
    genGap: 118,
    padding: 84,
  },
} as const;

function collectDirectSpine(tree: ShajaraTreeData, focusPersonId: string): {
  personIds: Set<string>;
  unionIds: Set<string>;
} {
  const personIds = new Set<string>();
  const unionIds = new Set<string>();
  const unions = Object.values(tree.unions);
  let currentId: string | undefined = focusPersonId;

  while (currentId && !personIds.has(currentId) && tree.people[currentId]) {
    personIds.add(currentId);
    const parentUnion = unions.find((u) => u.childrenIds.includes(currentId!));
    if (!parentUnion) break;
    unionIds.add(parentUnion.id);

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
  return { personIds, unionIds };
}

/**
 * Compute an overlap-free, multi-generation genealogy layout that:
 * 1) Keeps the owner's direct spine centered with siblings balanced cleanly.
 * 2) Attaches extra spouses cleanly beside the shared partner with non-crossing arches
 *    and anchors each extra spouse's children directly underneath that spouse.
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
  const anchorStart = tree.rootFocusId && tree.people[tree.rootFocusId] ? tree.rootFocusId : peopleIds[0];
  const spine = collectDirectSpine(tree, anchorStart);

  // 1. Assign generation level via BFS across unions.
  const genMap = new Map<string, number>();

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

  // 2. Group people into primary couple units + attached secondary-spouse units.
  const personToUnit = new Map<string, string>();
  const units = new Map<string, LayoutUnit>();
  const unionToUnit = new Map<string, string>();
  const secondaryUnions: Union[] = [];

  const cardSpan = orientation === 'vertical' ? cfg.cardW : cfg.cardH;

  // Prioritize spine unions first, then couples with more children
  const sortedUnions = [...unions].sort((a, b) => {
    const aSpine = spine.unionIds.has(a.id) ? 1000 : 0;
    const bSpine = spine.unionIds.has(b.id) ? 1000 : 0;
    const aScore = aSpine + (a.partner2Id ? 10 : 0) + a.childrenIds.length;
    const bScore = bSpine + (b.partner2Id ? 10 : 0) + b.childrenIds.length;
    return bScore - aScore;
  });

  // Pass A: Form primary couple / single units first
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
        attachedLeftIds: [],
        attachedRightIds: [],
        width,
        x: 0,
        coreSubtreeWidth: width,
        subtreeWidth: width,
      });
      personToUnit.set(p1.id, uid);
      if (p2) personToUnit.set(p2.id, uid);
      unionToUnit.set(u.id, uid);
    } else {
      secondaryUnions.push(u);
    }
  }

  // Pass B: Attach extra spouses directly beside the shared partner in their primary unit
  for (const u of secondaryUnions) {
    const p1 = tree.people[u.partner1Id];
    const p2 = u.partner2Id ? tree.people[u.partner2Id] : undefined;
    if (!p1) continue;

    const p1Taken = personToUnit.has(p1.id);
    const p2Taken = p2 ? personToUnit.has(p2.id) : false;

    if (p1Taken && !p2) {
      // Single-parent leftover union: route children to p1's unit if needed
      unionToUnit.set(u.id, personToUnit.get(p1.id)!);
      continue;
    }

    if (p1Taken && p2 && !p2Taken) {
      const primaryUid = personToUnit.get(p1.id)!;
      const primaryUnit = units.get(primaryUid)!;
      if (primaryUnit.memberIds.length === 1 && primaryUnit.attachedLeftIds.length === 0 && primaryUnit.attachedRightIds.length === 0) {
        primaryUnit.memberIds.push(p2.id);
        primaryUnit.width = cardSpan * 2 + cfg.spouseGap;
        primaryUnit.coreSubtreeWidth = primaryUnit.width;
        primaryUnit.subtreeWidth = primaryUnit.width;
        primaryUnit.unionId = primaryUnit.unionId || u.id;
        personToUnit.set(p2.id, primaryUid);
        unionToUnit.set(u.id, primaryUid);
      } else {
        const isRightPartner = primaryUnit.memberIds[1] === p1.id;
        const side: 'left' | 'right' = isRightPartner ? 'right' : 'left';
        const secUid = `unit-sec-${u.id}`;
        const order = side === 'left' ? primaryUnit.attachedLeftIds.length : primaryUnit.attachedRightIds.length;
        units.set(secUid, {
          id: secUid,
          gen: genMap.get(p2.id) ?? primaryUnit.gen,
          memberIds: [p2.id],
          unionId: u.id,
          childrenUnitIds: [],
          attachedLeftIds: [],
          attachedRightIds: [],
          secondaryOf: { primaryUnitId: primaryUid, sharedPartnerId: p1.id, side, order },
          width: cardSpan,
          x: 0,
          coreSubtreeWidth: cardSpan,
          subtreeWidth: cardSpan,
        });
        if (side === 'left') {
          primaryUnit.attachedLeftIds.unshift(secUid); // outer-to-inner ordering (closest to partner is last)
        } else {
          primaryUnit.attachedRightIds.push(secUid);
        }
        personToUnit.set(p2.id, secUid);
        unionToUnit.set(u.id, secUid);
      }
    } else if (!p1Taken && p2 && p2Taken) {
      const primaryUid = personToUnit.get(p2.id)!;
      const primaryUnit = units.get(primaryUid)!;
      if (primaryUnit.memberIds.length === 1 && primaryUnit.attachedLeftIds.length === 0 && primaryUnit.attachedRightIds.length === 0) {
        primaryUnit.memberIds.unshift(p1.id);
        primaryUnit.width = cardSpan * 2 + cfg.spouseGap;
        primaryUnit.coreSubtreeWidth = primaryUnit.width;
        primaryUnit.subtreeWidth = primaryUnit.width;
        primaryUnit.unionId = primaryUnit.unionId || u.id;
        personToUnit.set(p1.id, primaryUid);
        unionToUnit.set(u.id, primaryUid);
      } else {
        const isRightPartner = primaryUnit.memberIds[1] === p2.id;
        const side: 'left' | 'right' = isRightPartner ? 'right' : 'left';
        const secUid = `unit-sec-${u.id}`;
        const order = side === 'left' ? primaryUnit.attachedLeftIds.length : primaryUnit.attachedRightIds.length;
        units.set(secUid, {
          id: secUid,
          gen: genMap.get(p1.id) ?? primaryUnit.gen,
          memberIds: [p1.id],
          unionId: u.id,
          childrenUnitIds: [],
          attachedLeftIds: [],
          attachedRightIds: [],
          secondaryOf: { primaryUnitId: primaryUid, sharedPartnerId: p2.id, side, order },
          width: cardSpan,
          x: 0,
          coreSubtreeWidth: cardSpan,
          subtreeWidth: cardSpan,
        });
        if (side === 'left') {
          primaryUnit.attachedLeftIds.unshift(secUid);
        } else {
          primaryUnit.attachedRightIds.push(secUid);
        }
        personToUnit.set(p1.id, secUid);
        unionToUnit.set(u.id, secUid);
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
        attachedLeftIds: [],
        attachedRightIds: [],
        width: cardSpan,
        x: 0,
        coreSubtreeWidth: cardSpan,
        subtreeWidth: cardSpan,
      });
      personToUnit.set(pid, uid);
    }
  }

  // 3. Wire parent -> child unit hierarchy (secondary spouse unions own their own children!).
  const hasParentUnit = new Set<string>();
  for (const u of sortedUnions) {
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

  const spineUnitIds = new Set<string>();
  for (const pid of spine.personIds) {
    const uid = personToUnit.get(pid);
    if (uid) spineUnitIds.add(uid);
  }

  // 4. Compute recursive subtree widths and keep extra spouses tightly grouped with their children.
  const visitedWidth = new Set<string>();
  const computeSubtreeWidth = (unitId: string): number => {
    if (visitedWidth.has(unitId)) return units.get(unitId)?.subtreeWidth ?? cardSpan;
    visitedWidth.add(unitId);
    const unit = units.get(unitId)!;

    for (const lid of unit.attachedLeftIds) computeSubtreeWidth(lid);
    for (const rid of unit.attachedRightIds) computeSubtreeWidth(rid);
    for (const cid of unit.childrenUnitIds) computeSubtreeWidth(cid);

    const spineChildId = unit.childrenUnitIds.find((cid) => spineUnitIds.has(cid));
    if (spineChildId && unit.childrenUnitIds.length > 1) {
      const others = unit.childrenUnitIds.filter((cid) => cid !== spineChildId);
      if (unit.attachedLeftIds.length > 0 && unit.attachedRightIds.length === 0) {
        // Keep extra wives clear on the left; send primary marriage's non-spine siblings to the right
        unit.childrenUnitIds = [spineChildId, ...others];
      } else if (unit.attachedRightIds.length > 0 && unit.attachedLeftIds.length === 0) {
        unit.childrenUnitIds = [...others, spineChildId];
      } else {
        // Balanced split on both sides of the spine child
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
    }

    const childrenSum =
      unit.childrenUnitIds.reduce((acc, cid) => acc + units.get(cid)!.subtreeWidth, 0) +
      Math.max(0, unit.childrenUnitIds.length - 1) * cfg.siblingGap;
    unit.coreSubtreeWidth = Math.max(unit.width, childrenSum);

    const leftSum = unit.attachedLeftIds.reduce(
      (acc, lid) => acc + units.get(lid)!.subtreeWidth + cfg.spouseGap,
      0,
    );
    const rightSum = unit.attachedRightIds.reduce(
      (acc, rid) => acc + units.get(rid)!.subtreeWidth + cfg.spouseGap,
      0,
    );
    unit.subtreeWidth = leftSum + unit.coreSubtreeWidth + rightSum;
    return unit.subtreeWidth;
  };

  // Secondary attached units belong to their primary unit, not as independent root trees
  const rootUnits = [...units.values()]
    .filter((u) => !hasParentUnit.has(u.id) && !u.secondaryOf)
    .sort((a, b) => a.gen - b.gen);

  for (const r of rootUnits) computeSubtreeWidth(r.id);

  const placedUnits = new Set<string>();
  const placeSubtree = (unitId: string, startX: number) => {
    if (placedUnits.has(unitId)) return;
    placedUnits.add(unitId);
    const unit = units.get(unitId)!;

    let cursorX = startX;
    for (const lid of unit.attachedLeftIds) {
      const lu = units.get(lid)!;
      placeSubtree(lid, cursorX);
      cursorX += lu.subtreeWidth + cfg.spouseGap;
    }

    const coreStart = cursorX;
    if (unit.childrenUnitIds.length === 0) {
      unit.x = coreStart + (unit.coreSubtreeWidth - unit.width) / 2;
    } else {
      const totalChildrenW =
        unit.childrenUnitIds.reduce((acc, cid) => acc + units.get(cid)!.subtreeWidth, 0) +
        Math.max(0, unit.childrenUnitIds.length - 1) * cfg.siblingGap;

      let childCursor = coreStart + Math.max(0, (unit.coreSubtreeWidth - totalChildrenW) / 2);
      for (const cid of unit.childrenUnitIds) {
        placeSubtree(cid, childCursor);
        childCursor += units.get(cid)!.subtreeWidth + cfg.siblingGap;
      }

      const spineChildId = spineUnitIds.has(unit.id)
        ? unit.childrenUnitIds.find((cid) => spineUnitIds.has(cid))
        : undefined;
      if (spineChildId && units.has(spineChildId)) {
        const sc = units.get(spineChildId)!;
        unit.x = sc.x + sc.width / 2 - unit.width / 2;
      } else {
        const firstChild = units.get(unit.childrenUnitIds[0])!;
        const lastChild = units.get(unit.childrenUnitIds[unit.childrenUnitIds.length - 1])!;
        unit.x = (firstChild.x + (lastChild.x + lastChild.width)) / 2 - unit.width / 2;
      }
    }

    cursorX = coreStart + unit.coreSubtreeWidth + cfg.spouseGap;
    for (const rid of unit.attachedRightIds) {
      const ru = units.get(rid)!;
      placeSubtree(rid, cursorX);
      cursorX += ru.subtreeWidth + cfg.spouseGap;
    }
  };

  let rootCursor = cfg.padding;
  for (const r of rootUnits) {
    placeSubtree(r.id, rootCursor);
    rootCursor += r.subtreeWidth + cfg.siblingGap * 1.5;
  }

  // 5. Row-by-row collision resolution + spine alignment (guarantees 0 overlaps).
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
            const sc = units.get(spineChildId)!;
            u.x = sc.x + sc.width / 2 - u.width / 2;
          } else {
            const firstChild = units.get(u.childrenUnitIds[0])!;
            const lastChild = units.get(u.childrenUnitIds[u.childrenUnitIds.length - 1])!;
            u.x = (firstChild.x + (lastChild.x + lastChild.width)) / 2 - u.width / 2;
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

  // 6. Convert unit positions into final card coordinates.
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

  // 7. Build clear marriage bridges (direct or arched above intermediate spouses) and child edges.
  const spouseBridges: SpouseBridge[] = [];
  const edges: ParentChildEdge[] = [];

  for (const u of sortedUnions) {
    const n1 = nodes[u.partner1Id];
    const n2 = u.partner2Id ? nodes[u.partner2Id] : undefined;
    if (!n1) continue;

    const ownerUnitId = unionToUnit.get(u.id);
    const ownerUnit = ownerUnitId ? units.get(ownerUnitId) : undefined;
    const isSecondary = Boolean(ownerUnit?.secondaryOf);

    let originX: number;
    let originY: number;

    if (n2) {
      const secMeta = ownerUnit?.secondaryOf;
      const secNode = secMeta ? (secMeta.sharedPartnerId === n1.person.id ? n2 : n1) : undefined;
      const sharedNode = secMeta ? (secMeta.sharedPartnerId === n1.person.id ? n1 : n2) : undefined;

      if (secMeta && secNode && sharedNode) {
        // Secondary marriage: connect shared partner <-> extra spouse cleanly, and drop children directly under extra spouse
        if (orientation === 'vertical') {
          const isLeft = secNode.x < sharedNode.x;
          if (secMeta.order === 0) {
            // Directly adjacent to shared partner: straight horizontal dashed line + badge close to extra spouse
            const x1 = isLeft ? secNode.x + secNode.width : sharedNode.x + sharedNode.width;
            const x2 = isLeft ? sharedNode.x : secNode.x;
            const y = sharedNode.y + sharedNode.height / 2;
            const badgeX = isLeft
              ? Math.min((x1 + x2) / 2, x1 + 30)
              : Math.max((x1 + x2) / 2, x2 - 30);
            spouseBridges.push({
              unionId: u.id,
              path: `M ${x1} ${y} L ${x2} ${y}`,
              badgeX,
              badgeY: y,
              marriageYear: u.marriageYear,
            });
          } else {
            // 2nd+ extra spouse: clean upper arch over intermediate spouse(s) so lines & badges never overlap
            const archH = 24 + (secMeta.order - 1) * 18;
            const startX = isLeft ? sharedNode.x + 28 : sharedNode.x + sharedNode.width - 28;
            const endX = isLeft ? secNode.x + secNode.width - 28 : secNode.x + 28;
            const topY = sharedNode.y;
            const path = `M ${startX} ${topY} C ${startX} ${topY - archH}, ${endX} ${topY - archH}, ${endX} ${topY}`;
            spouseBridges.push({
              unionId: u.id,
              path,
              badgeX: endX + (isLeft ? 20 : -20),
              badgeY: topY - archH * 0.72,
              marriageYear: u.marriageYear,
            });
          }
          originX = secNode.x + secNode.width / 2;
          originY = secNode.y + secNode.height;
        } else {
          // Horizontal orientation: extra spouses sit above/below shared partner
          const isAbove = secNode.y < sharedNode.y;
          if (secMeta.order === 0) {
            const x = sharedNode.x + sharedNode.width / 2;
            const y1 = isAbove ? secNode.y + secNode.height : sharedNode.y + sharedNode.height;
            const y2 = isAbove ? sharedNode.y : secNode.y;
            const badgeY = isAbove ? Math.min((y1 + y2) / 2, y1 + 20) : Math.max((y1 + y2) / 2, y2 - 20);
            spouseBridges.push({
              unionId: u.id,
              path: `M ${x} ${y1} L ${x} ${y2}`,
              badgeX: x,
              badgeY,
              marriageYear: u.marriageYear,
            });
          } else {
            const archW = 26 + (secMeta.order - 1) * 18;
            const leftX = sharedNode.x;
            const startY = isAbove ? sharedNode.y + 22 : sharedNode.y + sharedNode.height - 22;
            const endY = isAbove ? secNode.y + secNode.height - 22 : secNode.y + 22;
            const path = `M ${leftX} ${startY} C ${leftX - archW} ${startY}, ${leftX - archW} ${endY}, ${leftX} ${endY}`;
            spouseBridges.push({
              unionId: u.id,
              path,
              badgeX: leftX - archW * 0.78,
              badgeY: endY + (isAbove ? 14 : -14),
              marriageYear: u.marriageYear,
            });
          }
          originX = secNode.x + secNode.width;
          originY = secNode.y + secNode.height / 2;
        }
      } else {
        // Primary couple union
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
            path: `M ${x1} ${y1} L ${x2} ${y2}`,
            badgeX: originX,
            badgeY: originY,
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
            path: `M ${x1} ${y1} L ${x2} ${y2}`,
            badgeX: originX,
            badgeY: originY,
            marriageYear: u.marriageYear,
          });
        }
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
        const midY = isSecondary ? originY + (targetY - originY) * 0.5 : (originY + targetY) / 2;
        const path = `M ${originX} ${originY} C ${originX} ${midY}, ${targetX} ${midY}, ${targetX} ${targetY}`;
        edges.push({ id: `${u.id}-${cid}`, unionId: u.id, childId: cid, path });
      } else {
        const targetX = child.x;
        const targetY = child.y + child.height / 2;
        const midX = isSecondary ? originX + (targetX - originX) * 0.5 : (originX + targetX) / 2;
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
