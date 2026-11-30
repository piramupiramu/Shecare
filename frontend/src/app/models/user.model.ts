export type UserRole = 'user' | 'facility_owner' | 'admin';

export interface User {
  id: number;
  username: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  roleId?: number;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}
