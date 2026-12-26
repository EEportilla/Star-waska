import type { DocumentType, ManagedUser, UserRole } from '@/types';

export interface ListUsersResponse {
  success: boolean;
  users: ManagedUser[];
  currentUserId: string | null;
  error?: string;
}

export interface CreateManagedUserInput {
  email: string;
  password: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  can_order?: boolean;
  document_type?: DocumentType | null;
  document_number?: string | null;
  company_name?: string | null;
  business_type?: string | null;
  default_address?: string | null;
  default_district?: string | null;
  credit_enabled?: boolean;
  credit_limit?: number;
}

export interface UpdateManagedUserInput {
  full_name?: string;
  phone?: string | null;
  role?: UserRole;
  is_active?: boolean;
  can_order?: boolean;
  document_type?: DocumentType | null;
  document_number?: string | null;
  company_name?: string | null;
  business_type?: string | null;
  default_address?: string | null;
  default_district?: string | null;
  credit_enabled?: boolean;
  credit_limit?: number;
  password?: string;
}

export interface MutateUserResponse {
  success: boolean;
  user?: ManagedUser;
  error?: string;
}

export async function fetchManagedUsers(): Promise<ListUsersResponse> {
  try {
    const res = await fetch('/api/admin/users', {
      method: 'GET',
      cache: 'no-store',
    });

    const data = (await res.json().catch(() => ({}))) as {
      users?: ManagedUser[];
      currentUserId?: string;
      error?: string;
    };

    if (!res.ok) {
      return {
        success: false,
        users: [],
        currentUserId: null,
        error: data.error || 'No se pudo cargar la lista de usuarios.',
      };
    }

    return {
      success: true,
      users: Array.isArray(data.users) ? data.users : [],
      currentUserId: data.currentUserId || null,
    };
  } catch {
    return {
      success: false,
      users: [],
      currentUserId: null,
      error: 'Error de conexión al consultar usuarios.',
    };
  }
}

export async function createManagedUser(
  input: CreateManagedUserInput
): Promise<MutateUserResponse> {
  try {
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const data = (await res.json().catch(() => ({}))) as {
      user?: ManagedUser;
      error?: string;
    };

    if (!res.ok || !data.user) {
      return {
        success: false,
        error: data.error || 'No se pudo crear el usuario.',
      };
    }

    return { success: true, user: data.user };
  } catch {
    return {
      success: false,
      error: 'Error de conexión al crear el usuario.',
    };
  }
}

export async function updateManagedUser(
  id: string,
  input: UpdateManagedUserInput
): Promise<MutateUserResponse> {
  try {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const data = (await res.json().catch(() => ({}))) as {
      user?: ManagedUser;
      error?: string;
    };

    if (!res.ok || !data.user) {
      return {
        success: false,
        error: data.error || 'No se pudo actualizar el usuario.',
      };
    }

    return { success: true, user: data.user };
  } catch {
    return {
      success: false,
      error: 'Error de conexión al actualizar el usuario.',
    };
  }
}
