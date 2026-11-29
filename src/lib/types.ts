export interface Hour { weekday: number; open: string; close: string }
export interface Business {
  name: string; phone: string; email: string; instagram: string; address: string; city: string; maps_url: string;
  hours: Hour[]; rating: { value: number; count: number };
}
export interface Service { id: number; slug: string; name: string; description: string; duration_min: number; price_cents: number }
export interface Barber { id: number; slug: string; name: string; title: string; bio: string; photo_url: string; service_ids: number[] }
export interface Slot { time: string; barber_ids: number[] }
export interface Availability { date: string; slots: Slot[] }
export type ApptStatus = 'confirmada' | 'en_curso' | 'completada' | 'no_asistio' | 'cancelada';
export interface AppointmentInfo {
  code: string; status: ApptStatus; starts_at: string; ends_at?: string; service: string; barber: string;
  price_cents?: number; customer_first_name?: string; can_cancel?: boolean;
}
