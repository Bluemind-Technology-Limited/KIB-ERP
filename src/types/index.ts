// Roles are dynamic (managed under Administration → Manage Roles); the value
// stored on a user is the role key, e.g. "SUPER_ADMIN" or a custom key.
export type UserRole = string;

export interface ModulePermission {
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
}

/** Effective permissions returned by GET /auth/me for the signed-in user. */
export interface RolePermissions {
  views: string[];
  modules: Record<string, ModulePermission>;
}

// User shape mirrors the Prisma User returned by GET /auth/me (camelCase).
export interface User {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  hasSeenTour?: boolean; // Track if user has completed onboarding tour
  phoneNumber?: string;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerVisit {
  id?: string;
  rep_id: string;
  customer_name: string;
  check_in_lat: number;
  check_in_lng: number;
  verified_via_mapbox?: boolean;
  visit_image_r2_url?: string;
  notes?: string;
  created_at?: string;
}

export interface SfaOrder {
  id?: string;
  distributor_id: string;
  created_by: string;
  total_amount: number;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  created_at?: string;
}

export interface ErpBatch {
  id?: string;
  batch_number: string;
  recipe_id: string;
  target_quantity: number;
  actual_yield?: number;
  status: 'SCHEDULED' | 'PROCESSING' | 'COMPLETED' | 'WASTED';
  scheduled_start?: string;
  actual_end?: string;
  created_by: string;
}
