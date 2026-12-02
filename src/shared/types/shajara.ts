export type Gender = 'M' | 'F';

export type LangCode = 'uz' | 'uz_cyr' | 'ru' | 'en';

export type ThemeMode = 'dark' | 'light';

export type LayoutOrientation = 'vertical' | 'horizontal';

export type UserRole = 'user' | 'admin';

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
  role: UserRole;
  createdAt?: string;
}

export type RelativeRole = 'father' | 'mother' | 'spouse' | 'child' | 'sibling';

export type ActivityAction =
  | 'REGISTER'
  | 'LOGIN'
  | 'LOGOUT'
  | 'CREATE_TREE'
  | 'UPDATE_TREE'
  | 'DELETE_TREE'
  | 'ADD_MEMBER'
  | 'UPDATE_MEMBER'
  | 'DELETE_MEMBER'
  | 'EXPORT_TREE';

export interface ActivityLogEntry {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  action: ActivityAction;
  targetTitle?: string;
  details?: string;
  createdAt: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  treeCount: number;
  memberCount: number;
  lastActiveAt: string | null;
}

export interface AdminTreeSummary {
  id: string;
  userId: string;
  ownerName: string;
  ownerEmail: string;
  title: string;
  memberCount: number;
  unionCount: number;
  updatedAt: string;
  data: ShajaraTreeData;
}

export interface AdminOverviewResponse {
  stats: {
    totalUsers: number;
    totalTrees: number;
    totalMembers: number;
    totalActivities: number;
  };
  users: AdminUserSummary[];
  trees: AdminTreeSummary[];
  activities: ActivityLogEntry[];
}
