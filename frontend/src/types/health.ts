export type MemberRelation =
  | 'self'
  | 'mom'
  | 'dad'
  | 'sister'
  | 'brother'
  | 'grandparent'
  | 'child'
  | 'spouse'
  | 'pet'

export type MemberMode = 'standard' | 'senior' | 'womens' | 'pet'

export interface FamilyMember {
  id: string
  name: string
  nameHi: string
  relation: MemberRelation
  age: number
  sex: 'female' | 'male' | 'other'
  bloodGroup: string
  species?: string
  weightKg: number
  heightCm?: number
  priority: boolean
  isSenior: boolean
  criticalCare?: boolean
  womensTracking: boolean
  phone: string
  emergencyContact: string
  emergencyPhone: string
  primaryDoctor: string
  notes?: string
  initials: string
  photoUrl?: string
}

export type MedicineTime = 'Morning' | 'Afternoon' | 'Evening' | 'Night'

export interface Medicine {
  id: string
  memberId: string
  name: string
  dosage: string
  frequency: string
  times: MedicineTime[]
  withFood: boolean
  prescribedBy: string
  purpose: string
  refillsLeft: number
  daysLeft: number
  takenToday: boolean
  alexaAlert: boolean
  smsAlert: boolean
  active: boolean
}

export type RecordCategory =
  | 'Lab Report'
  | 'Prescription'
  | 'Imaging'
  | 'Vaccination'
  | 'Vet Record'

export interface LabMarker {
  name: string
  value: number
  unit: string
  normalRange: string
  status: 'normal' | 'borderline' | 'high' | 'low'
}

export interface MedicalRecord {
  id: string
  memberId: string
  title: string
  category: RecordCategory
  date: string
  provider: string
  fileName: string
  fileUrl?: string
  s3Key?: string
  summary: string
  markers?: LabMarker[]
  scanStatus?: 'none' | 'scanned' | 'failed'
  extractedAt?: string
}

export interface Doctor {
  id: string
  name: string
  specialty: string
  clinic: string
  phone: string
  isVet?: boolean
  memberIds: string[]
  nextAppointment?: string
  nextReason?: string
  notes?: string
}

export interface Allergy {
  id: string
  memberId: string
  allergen: string
  type: 'Medicine' | 'Food' | 'Environmental' | 'Vaccine'
  severity: 'Mild' | 'Moderate' | 'Severe'
  reaction: string
  diagnosedYear: number
}

export interface Condition {
  id: string
  memberId: string
  name: string
  status: 'Active' | 'Managed' | 'Monitoring' | 'Resolved'
  diagnosedYear: number
  currentTreatment: string
  nextReview?: string
  doctorName: string
  notes?: string
}

export interface VitalPoint {
  date: string
  systolic?: number
  diastolic?: number
  sugar?: number
  heartRate?: number
  weight?: number
  spo2?: number
  temperatureF?: number
  adherence?: number
}

export interface CycleLog {
  id: string
  memberId: string
  startDate: string
  lengthDays: number
  periodDays: number
  flow: 'Light' | 'Medium' | 'Heavy'
  symptoms: string[]
  mood: 'Steady' | 'Tired' | 'Sensitive' | 'Energetic'
  notes?: string
}

export interface AlexaDevice {
  id: string
  name: string
  room: string
  deviceId?: string
  endpointUrl?: string
  configured: boolean
}

export interface AlertRule {
  id: string
  memberId: string
  title: string
  triggerType: 'Medicine' | 'Appointment' | 'Refill' | 'Period' | 'Emergency'
  schedule: string
  alexaEnabled: boolean
  smsEnabled: boolean
  emailEnabled?: boolean
  alexaDevice: string
  smsTarget: string
  emailTarget?: string
  enabled: boolean
}

export interface AlertLogEntry {
  id: string
  timestamp: string
  memberName: string
  channel: 'Alexa' | 'SMS' | 'Email' | 'Alexa + SMS'
  message: string
  status: 'Simulated' | 'Demo' | 'Sent' | 'Acknowledged'
}

export type AppSection =
  | 'overview'
  | 'family'
  | 'medicines'
  | 'records'
  | 'doctors'
  | 'conditions'
  | 'analytics'
  | 'alerts'
  | 'womens'
  | 'senior'
  | 'critical'
  | 'winter'

export type ThemeMode = 'light' | 'dark' | 'contrast'
export type FontChoice = 'editorial' | 'sans' | 'accessible' | 'serif'
export type TextSizeChoice = 'md' | 'lg' | 'xl'
export type Language = 'en' | 'hi'
