export type AuthRouteName = 'PhoneInput' | 'OtpVerify';
export type MainTabRouteName = 'Discover' | 'Bookings' | 'Attendance' | 'Earnings';

export interface AuthStackParams {
  PhoneInput: undefined;
  OtpVerify: { phone: string };
}

export interface MainTabParams {
  Discover: undefined;
  Bookings: undefined;
  Attendance: { bookingId?: string } | undefined;
  Earnings: undefined;
}

export const WORKER_ROUTES = {
  auth: ['PhoneInput', 'OtpVerify'] as const,
  main: ['Discover', 'Bookings', 'Attendance', 'Earnings'] as const,
};
