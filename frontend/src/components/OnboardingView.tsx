import { useRef, useState } from 'react'
import { ArrowRight, Camera, Check, Home, Loader2, LocateFixed, MapPin, Trash2, UserPlus } from 'lucide-react'
import { BrandMark } from './ui/BrandMark'
import { FloatingBubbles } from './ui/FloatingBubbles'
import { MemberAvatar, readPhotoFileAsDataUrl } from './ui/MemberAvatar'
import { Button, Field, Input, Select, SurfaceCard } from './ui/primitives'
import { geocodeCity, type SavedWeatherLocation } from '../services/weather'
import { uid } from '../lib/utils'
import type { FamilyMember, Language, MemberRelation } from '../types/health'

interface OnboardingViewProps {
  t: Record<string, string>
  language: Language
  userEmail: string
  initialHouseholdName?: string
  onLanguageChange: (lang: Language) => void
  onSignOut: () => void
  onComplete: (payload: {
    householdName: string
    primaryPhone: string
    location?: SavedWeatherLocation | null
    member: FamilyMember
    memberPhotoFile?: File | null
  }) => Promise<void>
}

export function OnboardingView({
  t,
  language,
  userEmail,
  initialHouseholdName = '',
  onLanguageChange,
  onSignOut,
  onComplete,
}: OnboardingViewProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [householdName, setHouseholdName] = useState(initialHouseholdName)
  const [primaryPhone, setPrimaryPhone] = useState('')
  const [cityQuery, setCityQuery] = useState('')
  const [resolvedLocation, setResolvedLocation] = useState<SavedWeatherLocation | null>(null)
  const [locLoading, setLocLoading] = useState(false)
  const [locError, setLocError] = useState('')

  // First family member
  const [name, setName] = useState('')
  const [nameHi, setNameHi] = useState('')
  const [relation, setRelation] = useState<MemberRelation>('self')
  const [age, setAge] = useState('30')
  const [sex, setSex] = useState<'female' | 'male' | 'other'>('male')
  const [bloodGroup, setBloodGroup] = useState('O+')
  const [weightKg, setWeightKg] = useState('68')
  const [species, setSpecies] = useState('')
  const [primaryDoctor, setPrimaryDoctor] = useState('')
  const [isSenior, setIsSenior] = useState(false)
  const [womensTracking, setWomensTracking] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined)
  const [photoFile, setPhotoFile] = useState<File | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const preview = await readPhotoFileAsDataUrl(file)
      setPhotoPreview(preview)
      setPhotoFile(file)
    } catch {
      // ignore invalid file
    }
    e.target.value = ''
  }

  const handleDetectGps = () => {
    setLocError('')
    if (!navigator.geolocation) {
      setLocError('Location is not supported in this browser.')
      return
    }
    setLocLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc: SavedWeatherLocation = {
          city: cityQuery.trim() || 'Your location',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }
        setResolvedLocation(loc)
        if (!cityQuery.trim()) setCityQuery('Your location')
        setLocLoading(false)
      },
      () => {
        setLocLoading(false)
        setLocError('Permission denied — please enter your city name.')
      },
      { timeout: 8000 }
    )
  }

  const handleNextStep = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLocError('')
    if (!householdName.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया अपने परिवार / घर का नाम दर्ज करें।'
          : 'Please enter a name for your household.'
      )
      return
    }

    // Resolve typed city name to coordinates for Open-Meteo if not already resolved
    const trimmedCity = cityQuery.trim()
    if (trimmedCity && (!resolvedLocation || resolvedLocation.city.toLowerCase() !== trimmedCity.toLowerCase())) {
      setLocLoading(true)
      try {
        const geo = await geocodeCity(trimmedCity)
        setResolvedLocation({
          city: geo.name,
          country: geo.country,
          latitude: geo.latitude,
          longitude: geo.longitude,
        })
        setCityQuery(geo.name)
      } catch (err) {
        setLocLoading(false)
        setLocError(
          err instanceof Error
            ? err.message
            : 'Could not find that city. Try another nearby city or leave blank.'
        )
        return
      } finally {
        setLocLoading(false)
      }
    }

    setStep(2)
  }

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError(
        language === 'hi'
          ? 'कृपया पहले सदस्य का नाम दर्ज करें।'
          : 'Please enter the first member’s name.'
      )
      return
    }

    const parts = name.trim().split(/\s+/)
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : name.trim().slice(0, 2).toUpperCase()

    const numericAge = Number(age) || 30
    const seniorFlag = isSenior || (relation !== 'pet' && numericAge >= 60)

    const member: FamilyMember = {
      id: uid('mem'),
      name: name.trim(),
      nameHi: nameHi.trim() || name.trim(),
      relation,
      age: numericAge,
      sex,
      bloodGroup: bloodGroup.trim() || 'Unknown',
      species: relation === 'pet' ? species.trim() || 'Dog' : undefined,
      weightKg: Number(weightKg) || 65,
      priority: seniorFlag,
      isSenior: seniorFlag,
      womensTracking: relation !== 'pet' && sex === 'female' && womensTracking,
      phone: primaryPhone.trim() || '',
      emergencyContact: name.trim(),
      emergencyPhone: primaryPhone.trim() || '',
      primaryDoctor: primaryDoctor.trim() || 'Family Physician',
      initials,
      photoUrl: photoPreview,
    }

    setSubmitting(true)
    try {
      await onComplete({
        householdName: householdName.trim(),
        primaryPhone: primaryPhone.trim(),
        location: resolvedLocation,
        member,
        memberPhotoFile: photoFile,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete setup. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const previewInitials = name.trim()
    ? name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
    : 'ME'

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[var(--color-background)] text-[var(--color-text)]">
      <FloatingBubbles />

      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 bg-[var(--color-background)]/75 backdrop-blur-lg px-5 lg:px-12">
        <BrandMark language={language} compact />
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onLanguageChange(language === 'en' ? 'hi' : 'en')}
          >
            {language === 'en' ? 'हिंदी' : 'English'}
          </Button>
          <Button variant="ghost" size="sm" onClick={onSignOut}>
            {t.signOut}
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-center px-5 py-10 sm:py-14">
        <div className="panel-enter mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[13px] font-medium">
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
                step === 1
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
              }`}
            >
              {step === 2 ? <Check className="h-3.5 w-3.5" /> : '1'}
            </span>
            <span className={step === 1 ? 'text-[var(--color-text)]' : 'text-[var(--color-muted-text)]'}>
              {language === 'hi' ? 'परिवार का नाम' : 'Household'}
            </span>
            <span className="h-[1px] w-6 bg-[var(--color-border-strong)]" />
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
                step === 2
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)]'
              }`}
            >
              2
            </span>
            <span className={step === 2 ? 'text-[var(--color-text)]' : 'text-[var(--color-muted-text)]'}>
              {language === 'hi' ? 'पहला सदस्य' : 'First member'}
            </span>
          </div>

          <span className="hidden truncate text-[12px] text-[var(--color-text-secondary)] sm:inline">
            {userEmail}
          </span>
        </div>

        <SurfaceCard className="panel-enter p-6 sm:p-8">
          {step === 1 ? (
            <form onSubmit={handleNextStep} className="grid gap-5">
              <div>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]">
                  <Home className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h1 className="font-editorial text-[32px] leading-[36px] text-[var(--color-text)] sm:text-[36px] sm:leading-[40px]">
                  {language === 'hi'
                    ? 'अपना परिवार सेटअप करें'
                    : 'Set up your household'}
                </h1>
                <p className="mt-2 max-w-[54ch] text-[14px] leading-[22px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'आपका पूरा परिवार का डेटा सुरक्षित रूप से Amazon DynamoDB में अलग रखा जाएगा।'
                    : 'Your family’s records, medicines, and alerts stay privately isolated inside your own AWS household workspace.'}
                </p>
              </div>

              <Field label={language === 'hi' ? 'परिवार / घर का नाम *' : 'Household name *'}>
                <Input
                  required
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  placeholder={language === 'hi' ? 'जैसे: पटेल परिवार' : 'e.g. Patel Family'}
                />
              </Field>

              <Field
                label={
                  language === 'hi'
                    ? 'प्राथमिक SMS / आपातकालीन फ़ोन (वैकल्पिक)'
                    : 'Primary SMS / emergency phone (optional)'
                }
              >
                <Input
                  type="tel"
                  value={primaryPhone}
                  onChange={(e) => setPrimaryPhone(e.target.value)}
                  placeholder="+91 98100 00000"
                />
              </Field>

              <Field
                label={
                  language === 'hi'
                    ? 'शहर / स्थान (लाइव मौसम और AQI अलर्ट के लिए)'
                    : 'City / location (for live Open-Meteo weather & AQI alerts)'
                }
              >
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={cityQuery}
                    onChange={(e) => {
                      setCityQuery(e.target.value)
                      setLocError('')
                      if (
                        resolvedLocation &&
                        resolvedLocation.city.toLowerCase() !== e.target.value.trim().toLowerCase()
                      ) {
                        setResolvedLocation(null)
                      }
                    }}
                    placeholder={
                      language === 'hi'
                        ? 'जैसे: New Delhi, Jaipur, Lucknow'
                        : 'e.g. New Delhi, Jaipur, Mumbai'
                    }
                    className="min-w-[180px] flex-1"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleDetectGps}
                    disabled={locLoading}
                  >
                    {locLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LocateFixed className="h-4 w-4" />
                    )}
                    GPS
                  </Button>
                </div>
                {resolvedLocation && (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[var(--color-olive-muted)]">
                    <MapPin className="h-3.5 w-3.5" />
                    {resolvedLocation.city}
                    {resolvedLocation.country ? `, ${resolvedLocation.country}` : ''} — ready for live weather
                  </p>
                )}
                {locError && (
                  <p role="alert" className="mt-1 text-[12px] text-[var(--color-urgent)]">
                    {locError}
                  </p>
                )}
              </Field>

              {error && (
                <p role="alert" className="text-[13px] text-[var(--color-urgent)]">
                  {error}
                </p>
              )}

              <div className="flex justify-end pt-2">
                <Button type="submit" size="lg" disabled={locLoading} className="w-full sm:w-auto px-6">
                  <span>{language === 'hi' ? 'आगे बढ़ें' : 'Continue'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleFinish} className="grid gap-4">
              <div className="mb-1">
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]">
                  <UserPlus className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <h1 className="font-editorial text-[30px] leading-[34px] text-[var(--color-text)] sm:text-[34px] sm:leading-[38px]">
                  {language === 'hi'
                    ? 'पहला सदस्य जोड़ें'
                    : 'Add your first member'}
                </h1>
                <p className="mt-1.5 text-[14px] text-[var(--color-muted-text)]">
                  {language === 'hi'
                    ? 'पहले खुद को या माता-पिता को जोड़ें — बाकी सदस्य आप डैशबोर्ड से कभी भी जोड़ सकते हैं।'
                    : `Start ${householdName} by adding yourself, a parent, or a pet. You can add everyone else anytime.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 rounded-[18px] bg-[var(--color-control-bg)] p-4">
                <MemberAvatar
                  member={{
                    name: name || 'First member',
                    initials: previewInitials,
                    photoUrl: photoPreview,
                    relation,
                  }}
                  size="xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-[var(--color-text)]">
                    {language === 'hi' ? 'प्रोफ़ाइल फ़ोटो (वैकल्पिक)' : 'Profile photo (optional)'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                      <Camera className="h-3.5 w-3.5" />
                      {photoPreview ? 'Change photo' : 'Upload photo'}
                    </Button>
                    {photoPreview && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setPhotoPreview(undefined)
                          setPhotoFile(null)
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={language === 'hi' ? 'पूरा नाम *' : 'Full name *'}>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rohan Patel"
                  />
                </Field>
                <Field label={language === 'hi' ? 'हिंदी में नाम (वैकल्पिक)' : 'Name in Hindi (optional)'}>
                  <Input
                    value={nameHi}
                    onChange={(e) => setNameHi(e.target.value)}
                    placeholder="जैसे: रोहन पटेल"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={language === 'hi' ? 'संबंध' : 'Relationship'}>
                  <Select
                    value={relation}
                    onChange={(e) => {
                      const r = e.target.value as MemberRelation
                      setRelation(r)
                      if (r === 'mom' || r === 'sister' || r === 'spouse') setSex('female')
                      if (r === 'dad' || r === 'brother') setSex('male')
                      if (r === 'grandparent') setIsSenior(true)
                    }}
                  >
                    <option value="self">Self</option>
                    <option value="mom">Mom</option>
                    <option value="dad">Dad</option>
                    <option value="sister">Sister</option>
                    <option value="brother">Brother</option>
                    <option value="grandparent">Grandparent</option>
                    <option value="spouse">Spouse</option>
                    <option value="child">Child</option>
                    <option value="pet">Pet (Dog / Cat)</option>
                  </Select>
                </Field>
                <Field label={language === 'hi' ? 'उम्र (वर्ष)' : 'Age (years)'}>
                  <Input type="number" min="0" max="120" value={age} onChange={(e) => setAge(e.target.value)} />
                </Field>
                <Field label={language === 'hi' ? 'ब्लड ग्रुप' : 'Blood group'}>
                  <Input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="O+, B+" />
                </Field>
              </div>

              {relation === 'pet' && (
                <Field label="Species / Breed">
                  <Input value={species} onChange={(e) => setSpecies(e.target.value)} placeholder="e.g. Golden Retriever" />
                </Field>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Sex">
                  <Select value={sex} onChange={(e) => setSex(e.target.value as 'female' | 'male' | 'other')}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </Select>
                </Field>
                <Field label="Weight (kg)">
                  <Input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                </Field>
                <Field label="Primary doctor (optional)">
                  <Input value={primaryDoctor} onChange={(e) => setPrimaryDoctor(e.target.value)} placeholder="Dr. ..." />
                </Field>
              </div>

              {relation !== 'pet' && (
                <div className="flex flex-wrap gap-5 rounded-[16px] bg-[var(--color-control-bg)] p-3.5 text-[14px]">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isSenior}
                      onChange={(e) => setIsSenior(e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <span>{language === 'hi' ? 'वरिष्ठ प्राथमिकता देखभाल' : 'Senior priority care'}</span>
                  </label>
                  {sex === 'female' && (
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={womensTracking}
                        onChange={(e) => setWomensTracking(e.target.checked)}
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span>{language === 'hi' ? 'महिला स्वास्थ्य ट्रैकिंग' : 'Women’s cycle tracking'}</span>
                    </label>
                  )}
                </div>
              )}

              {error && (
                <p role="alert" className="text-[13px] text-[var(--color-urgent)]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button variant="secondary" type="button" onClick={() => setStep(1)} disabled={submitting}>
                  {language === 'hi' ? 'पीछे' : 'Back'}
                </Button>
                <Button type="submit" size="lg" disabled={submitting} className="px-6">
                  <span>
                    {submitting
                      ? language === 'hi'
                        ? 'सहेजा जा रहा है…'
                        : 'Saving to AWS…'
                      : language === 'hi'
                        ? 'डैशबोर्ड खोलें'
                        : 'Finish & open dashboard'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          )}
        </SurfaceCard>
      </main>
    </div>
  )
}
