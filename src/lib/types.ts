export type PlanKey = '1m' | '3m' | '6m' | '12m'
export interface Gym { id: string; owner_id: string; owner_name: string; gym_name: string; city: string; phone: string; email: string
  plan: 'basic' | 'pro'; status: 'trial' | 'active' | 'expired' | 'suspended'; trial_ends_at: string; plan_ends_at: string | null
  gym_code: string; logo_url: string | null; plan_prices: Record<PlanKey, number>; templates_seeded: boolean; created_at: string }
export interface Member { id: string; gym_id: string; name: string; phone: string; gender: string; age: number | null; plan: PlanKey; fee: number
  start_date: string; expiry_date: string; trainer_id: string | null; workout_plan_id: string | null; photo_url: string | null; is_demo: boolean; created_at: string }
export interface Payment { id: string; member_id: string | null; member_name: string; member_phone: string; receipt_no: string; plan: PlanKey
  amount: number; mode: 'Cash' | 'UPI' | 'Card'; paid_at: string; valid_till: string }
export interface Trainer { id: string; name: string; phone: string; speciality: string }
export interface Day { day: string; focus: string; exercises: string }
export interface Workout { id: string; name: string; description: string; days: Day[] }
export interface Attendance { id: string; member_id: string; checked_in_at: string }
