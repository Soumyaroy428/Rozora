export type UserRole = 'WORKER' | 'EMPLOYER' | 'ADMIN';

export interface AuthUser {
  id: string;
  phone: string;
  role: UserRole;
  kycStatus: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: {
    code: string;
    message: string;
  };
}
