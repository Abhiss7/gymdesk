import { createContext, useContext } from 'react'
import type { Gym, Member, Payment, Trainer, Workout, Attendance } from '../../lib/types'
export interface Data { members: Member[]; payments: Payment[]; trainers: Trainer[]; workouts: Workout[]; attendance: Attendance[] }
export interface Ctx extends Data { gym: Gym; reload: () => Promise<void>; reloadGym: () => Promise<void> }
export const OwnerCtx = createContext<Ctx>(null!)
export const useOwner = () => useContext(OwnerCtx)
