import type { Day } from '../../lib/types'
const week = (rows: [string, string][]): Day[] => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  .map((day, i) => ({ day, focus: rows[i][0], exercises: rows[i][1] }))
export const TEMPLATES = [
  { name: 'Beginner', description: 'Learn the basic movements safely.', days: week([
    ['Full body A', 'Goblet squat 3x12\nPush-ups 3x10\nLat pulldown 3x12\nPlank 3x30s'],
    ['Cardio + core', 'Treadmill walk 20 min\nCrunches 3x15\nLeg raises 3x12'],
    ['Full body B', 'Leg press 3x12\nDumbbell shoulder press 3x10\nSeated row 3x12\nGlute bridge 3x15'],
    ['Cardio + mobility', 'Cycling 20 min\nStretching 15 min'],
    ['Full body C', 'Dumbbell lunge 3x10\nIncline press 3x10\nDumbbell row 3x10\nBiceps curl 3x12'],
    ['Active recovery', 'Cross trainer 20 min\nFoam rolling 10 min']]) },
  { name: 'Fat Loss', description: 'Circuits and cardio to burn calories.', days: week([
    ['HIIT + legs', 'Squats 4x15\nLunges 3x12\n10 rounds 30s sprint / 60s walk'],
    ['Upper circuit', 'Push-ups, rows, shoulder press, battle rope: 4 rounds'],
    ['Steady cardio', 'Incline walk 40 min\nPlank 3x45s'],
    ['Lower circuit', 'Kettlebell swing 4x20\nStep-ups 3x15\nDeadlift 3x10'],
    ['Full body HIIT', 'Burpees, mountain climbers, jumping jacks, squats: 5 rounds'],
    ['Cardio + abs', 'Cycling 30 min\nRussian twist 3x20\nLeg raises 3x15']]) },
  { name: 'Muscle Gain', description: 'Push / Pull / Legs, twice a week.', days: week([
    ['Push', 'Bench press 4x8\nOverhead press 3x10\nIncline dumbbell press 3x10\nTriceps pushdown 3x12'],
    ['Pull', 'Deadlift 4x6\nPull-ups 3x8\nBarbell row 3x10\nBarbell curl 3x12'],
    ['Legs', 'Back squat 4x8\nLeg press 3x12\nRomanian deadlift 3x10\nCalf raise 4x15'],
    ['Push', 'Incline bench 4x8\nDumbbell shoulder press 3x10\nLateral raise 3x15\nDips 3x10'],
    ['Pull', 'Lat pulldown 4x10\nSeated row 3x10\nFace pull 3x15\nHammer curl 3x12'],
    ['Legs', 'Front squat 4x8\nWalking lunge 3x12\nLeg curl 3x12\nHanging knee raise 3x15']]) },
]
