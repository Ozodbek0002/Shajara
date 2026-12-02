export type Gender = 'M' | 'F';

export type LangCode = 'uz' | 'uz_cyr' | 'ru' | 'en';

export type ThemeMode = 'dark' | 'light';

export type LayoutOrientation = 'vertical' | 'horizontal';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  birthYear?: string;
  deathYear?: string;
  birthPlace?: string;
  occupation?: string;
  bio?: string;
  avatarUrl?: string;
  isAlive?: boolean;
}

export interface Union {
  id: string;
  partner1Id: string;
  partner2Id?: string;
  childrenIds: string[];
  marriageYear?: string;
}

export interface ShajaraTreeData {
  rootFocusId?: string;
  people: Record<string, Person>;
  unions: Record<string, Union>;
}

export interface ShajaraTreeRecord {
  id: string;
  title: string;
  data: ShajaraTreeData;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export type RelativeRole = 'father' | 'mother' | 'spouse' | 'child' | 'sibling';
