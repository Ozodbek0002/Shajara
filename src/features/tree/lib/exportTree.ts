import type { Person, ShajaraTreeData, ThemeMode, Union } from '../../../shared/types/shajara';
import type { TreeLayout } from './layoutEngine';
import { getPersonAgeInfo } from './personAge.ts';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Serialize the computed Shajara layout into a crisp standalone Vector SVG string.
 */
export function buildTreeSvgString(layout: TreeLayout, title: string, theme: ThemeMode): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#030914' : '#f7f5ef';
  const cardBg = isDark ? '#0d1829' : '#ffffff';
  const cardBorder = isDark ? '#1e3a3a' : '#d5dfd8';
  const textMain = isDark ? '#f1f7f4' : '#0f1f17';
  const textMuted = isDark ? '#8ba298' : '#586960';
  const lineStroke = isDark ? '#2dd4bf' : '#059669';
  const spouseStroke = isDark ? '#fbbf24' : '#d97706';

  const headerH = 56;
  const totalW = Math.ceil(layout.width);
  const totalH = Math.ceil(layout.height + headerH);

  const edgesXml = layout.edges
    .map(
      (edge) =>
        `<path d="${edge.path}" fill="none" stroke="${lineStroke}" stroke-opacity="0.55" stroke-width="2.2" stroke-linecap="round" />`,
    )
    .join('\n');

  const bridgesXml = layout.spouseBridges
    .map((b) => {
      const line = `<path d="${b.path}" fill="none" stroke="${spouseStroke}" stroke-opacity="0.72" stroke-width="2" stroke-dasharray="5 4" />`;
      if (!b.marriageYear) return line;
      const badge = `
        <g transform="translate(${b.badgeX}, ${b.badgeY})">
          <rect x="-20" y="-10" width="40" height="20" rx="10" fill="${cardBg}" stroke="${spouseStroke}" stroke-opacity="0.65" />
          <text x="0" y="3.5" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="9.5" font-weight="700" fill="${spouseStroke}">${escapeXml(b.marriageYear)}</text>
        </g>`;
      return `${line}${badge}`;
    })
    .join('\n');

  const nodesXml = Object.values(layout.nodes)
    .map((n) => {
      const p = n.person;
      const fullName = escapeXml(`${p.firstName} ${p.lastName}`.trim() || 'Ism kiritilmagan');
      const ageInfo = getPersonAgeInfo(p);
      const yearsText =
        ageInfo.age !== null
          ? `${ageInfo.yearsLabel} • ${ageInfo.age} y.${ageInfo.isDeceased ? ' ✿' : ''}`
          : ageInfo.isDeceased
            ? `${ageInfo.yearsLabel} ✿`
            : ageInfo.yearsLabel;
      const years = escapeXml(yearsText);
      const roleSub = escapeXml(p.occupation || p.birthPlace || (p.gender === 'M' ? 'Erkak' : 'Ayol'));
      const initials = escapeXml(`${p.firstName[0] || ''}${p.lastName[0] || ''}`.toUpperCase() || '?');
      const avatarFill = p.gender === 'F' ? '#f59e0b' : '#10b981';

      return `
        <g transform="translate(${n.x}, ${n.y})">
          <rect width="${n.width}" height="${n.height}" rx="18" fill="${cardBg}" stroke="${cardBorder}" stroke-width="1.5" />
          <circle cx="34" cy="${n.height / 2}" r="20" fill="${avatarFill}" fill-opacity="0.18" stroke="${avatarFill}" stroke-width="1.5" />
          <text x="34" y="${n.height / 2 + 5}" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="800" fill="${avatarFill}">${initials}</text>
          <text x="64" y="${n.height / 2 - 11}" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13.5" font-weight="700" fill="${textMain}">${fullName.slice(0, 20)}</text>
          <text x="64" y="${n.height / 2 + 7}" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="600" fill="${lineStroke}">${years}</text>
          <text x="64" y="${n.height / 2 + 23}" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10.5" fill="${textMuted}">${roleSub.slice(0, 22)}</text>
        </g>
      `;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <rect width="${totalW}" height="${totalH}" fill="${bg}" />
  <text x="36" y="36" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="${textMain}">${escapeXml(title)}</text>
  <text x="${totalW - 36}" y="35" text-anchor="end" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="12" font-weight="600" fill="${textMuted}">Shajara • Nasabnoma</text>
  <g transform="translate(0, ${headerH})">
    ${bridgesXml}
    ${edgesXml}
    ${nodesXml}
  </g>
</svg>`;
}

export function downloadSvg(layout: TreeLayout, title: string, theme: ThemeMode) {
  const svg = buildTreeSvgString(layout, title, theme);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}.svg`);
}

export async function downloadPng(layout: TreeLayout, title: string, theme: ThemeMode) {
  const svg = buildTreeSvgString(layout, title, theme);
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas konteksti ochilmadi');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('PNG eksport qilishda xatolik');
    triggerDownload(pngBlob, `${slugify(title)}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function printTreeAsPdf(layout: TreeLayout, title: string, theme: ThemeMode) {
  const svg = buildTreeSvgString(layout, title, theme);
  const win = window.open('', '_blank', 'width=1100,height=780');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!doctype html>
<html>
<head>
  <title>${escapeXml(title)} — Shajara PDF</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    body { margin: 0; display: flex; justify-content: center; align-items: center; background: #fff; }
    svg { max-width: 100%; height: auto; }
  </style>
</head>
<body>${svg}<script>window.onload=function(){setTimeout(function(){window.print();},200);};</script></body>
</html>`);
  win.document.close();
}

export function downloadShajaraJson(tree: ShajaraTreeData, title: string) {
  const payload = {
    format: 'shajara-v1',
    exportedAt: new Date().toISOString(),
    title,
    data: tree,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${slugify(title)}.shajara.json`);
}

/**
 * Parse and sanitize an exported `.shajara.json` (or raw ShajaraTreeData JSON) file.
 */
export function parseImportedShajaraJson(rawText: string): { title?: string; data: ShajaraTreeData } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Fayl yaroqli JSON formatida emas.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Shajara fayli noto‘g‘ri tuzilgan.');
  }

  const record = parsed as Record<string, unknown>;
  const rawTitle = typeof record.title === 'string' && record.title.trim() ? record.title.trim() : undefined;
  const candidate = (record.data && typeof record.data === 'object' ? record.data : record) as Record<string, unknown>;

  const rawPeople = candidate.people;
  if (!rawPeople || typeof rawPeople !== 'object' || Array.isArray(rawPeople)) {
    throw new Error('Shajara faylida "people" ro‘yxati topilmadi.');
  }

  const people: Record<string, Person> = {};
  for (const [key, value] of Object.entries(rawPeople as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const p = value as Record<string, unknown>;
    const id = typeof p.id === 'string' && p.id.trim() ? p.id.trim() : key;
    const firstName = typeof p.firstName === 'string' ? p.firstName.trim() : '';
    const lastName = typeof p.lastName === 'string' ? p.lastName.trim() : '';

    people[id] = {
      id,
      firstName,
      lastName,
      gender: p.gender === 'F' ? 'F' : 'M',
      birthYear: typeof p.birthYear === 'string' ? p.birthYear : undefined,
      deathYear: typeof p.deathYear === 'string' ? p.deathYear : undefined,
      birthPlace: typeof p.birthPlace === 'string' ? p.birthPlace : undefined,
      occupation: typeof p.occupation === 'string' ? p.occupation : undefined,
      bio: typeof p.bio === 'string' ? p.bio : undefined,
      avatarUrl: typeof p.avatarUrl === 'string' ? p.avatarUrl : undefined,
      isAlive: typeof p.isAlive === 'boolean' ? p.isAlive : !p.deathYear,
    };
  }

  const personIds = Object.keys(people);
  if (personIds.length === 0) {
    throw new Error('Shajara faylida birorta ham shaxs topilmadi.');
  }

  const unions: Record<string, Union> = {};
  const rawUnions = candidate.unions;
  if (rawUnions && typeof rawUnions === 'object' && !Array.isArray(rawUnions)) {
    for (const [key, value] of Object.entries(rawUnions as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue;
      const u = value as Record<string, unknown>;
      const id = typeof u.id === 'string' && u.id.trim() ? u.id.trim() : key;
      const partner1Id = typeof u.partner1Id === 'string' ? u.partner1Id : '';
      if (!partner1Id || !people[partner1Id]) continue;
      const partner2Id =
        typeof u.partner2Id === 'string' && people[u.partner2Id] ? u.partner2Id : undefined;
      const childrenIds = Array.isArray(u.childrenIds)
        ? u.childrenIds.filter((cid): cid is string => typeof cid === 'string' && Boolean(people[cid]))
        : [];
      unions[id] = {
        id,
        partner1Id,
        partner2Id,
        childrenIds,
        marriageYear: typeof u.marriageYear === 'string' ? u.marriageYear : undefined,
      };
    }
  }

  const rootFocusId =
    typeof candidate.rootFocusId === 'string' && people[candidate.rootFocusId]
      ? candidate.rootFocusId
      : personIds[0];

  return {
    title: rawTitle,
    data: { rootFocusId, people, unions },
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'shajara-daraxti'
  );
}
