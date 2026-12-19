import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Mic,
  Square,
} from 'lucide-react'
import { Button, Input, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { useSpeechInput } from '../../hooks/useSpeechInput'
import { cn, formatShortDate } from '../../lib/utils'
import type {
  AlertRule,
  Allergy,
  AppSection,
  Doctor,
  FamilyMember,
  Language,
  MedicalRecord,
  Medicine,
} from '../../types/health'

interface OverviewViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  medicines: Medicine[]
  records: MedicalRecord[]
  doctors: Doctor[]
  allergies: Allergy[]
  alertRules: AlertRule[]
  quickNotes: Array<{ id: string; text: string; createdAt: string; memberName: string; viaVoice: boolean }>
  onAddQuickNote: (text: string, viaVoice: boolean) => void
  onToggleMedicineTaken: (id: string) => void
  onSelectMember: (id: string) => void
  onEditPhoto: (member: FamilyMember) => void
  onNavigate: (section: AppSection) => void
  onOpenEmergency: (memberId: string) => void
}

export function OverviewView({
  t,
  language,
  members,
  selectedMemberId,
  medicines,
  records,
  doctors,
  allergies,
  alertRules,
  quickNotes,
  onAddQuickNote,
  onToggleMedicineTaken,
  onSelectMember,
  onEditPhoto,
  onNavigate,
  onOpenEmergency,
}: OverviewViewProps) {
  const [noteText, setNoteText] = useState('')
  const [voiceFlag, setVoiceFlag] = useState(false)

  const speech = useSpeechInput(language, (transcript) => {
    setNoteText((prev) => (prev ? `${prev} ${transcript}` : transcript))
    setVoiceFlag(true)
  })

  const filteredMeds =
    selectedMemberId === 'all'
      ? medicines
      : medicines.filter((m) => m.memberId === selectedMemberId)
  const filteredRecords =
    selectedMemberId === 'all'
      ? records
      : records.filter((r) => r.memberId === selectedMemberId)
  const filteredDoctors =
    selectedMemberId === 'all'
      ? doctors
      : doctors.filter((d) => d.memberIds.includes(selectedMemberId))
  const filteredAlerts =
    selectedMemberId === 'all'
      ? alertRules.filter((a) => a.enabled)
      : alertRules.filter((a) => a.enabled && a.memberId === selectedMemberId)

  const dueCount = filteredMeds.filter((m) => m.active && !m.takenToday).length
  const nextDoctor = [...filteredDoctors]
    .filter((d) => d.nextAppointment)
    .sort((a, b) => (a.nextAppointment || '').localeCompare(b.nextAppointment || ''))[0]

  const getMember = (id: string) => members.find((m) => m.id === id)
  const selectedMember = selectedMemberId === 'all' ? null : getMember(selectedMemberId)
  const seniorMembers = members.filter((m) => m.isSenior || m.priority)

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteText.trim()) return
    onAddQuickNote(noteText.trim(), voiceFlag)
    setNoteText('')
    setVoiceFlag(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-7">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div className="flex items-center gap-3.5 min-w-0">
          {selectedMember && (
            <button
              type="button"
              onClick={() => {
                onSelectMember('all')
                onNavigate('family')
              }}
              title={t.allFamily}
              aria-label={t.allFamily}
              className="g2-control inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          {selectedMember && (
            <button
              type="button"
              onClick={() => onEditPhoto(selectedMember)}
              title="Update photo"
              className="group relative shrink-0 cursor-pointer"
            >
              <MemberAvatar member={selectedMember} size="lg" />
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text)]">
                <Camera className="h-3 w-3" />
              </span>
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-editorial text-[32px] leading-[36px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
              {selectedMember
                ? language === 'hi'
                  ? selectedMember.nameHi
                  : selectedMember.name
                : t.householdOverview}
            </h1>
            <p className="mt-1.5 text-[14px] text-[var(--color-muted-text)]">
              {selectedMember
                ? `${selectedMember.age} yrs · ${selectedMember.bloodGroup} · ${selectedMember.primaryDoctor}`
                : language === 'hi'
                ? 'आज की दवाइयाँ, रिपोर्ट, अपॉइंटमेंट और अलर्ट।'
                : 'Daily medicines, lab reports, upcoming visits, and household reminders.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => onNavigate('analytics')}>
            {t.navAnalytics}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="urgent"
            size="sm"
            onClick={() => onOpenEmergency(selectedMember?.id || seniorMembers[0]?.id || members[0]?.id)}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {t.emergencyMode}
          </Button>
        </div>
      </div>

      {/* Flowing open summary row — no boxed KPI grid */}
      <dl className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-4 px-1 py-2">
        <button
          type="button"
          onClick={() => onNavigate('medicines')}
          className="text-left transition-opacity hover:opacity-75 cursor-pointer"
        >
          <dt className="text-[12.5px] text-[var(--color-muted-text)]">{t.medsDueToday}</dt>
          <dd className="font-editorial mt-1 text-[34px] leading-[36px] tabular-nums text-[var(--color-text)]">
            {dueCount}
            <span className="ml-2 font-sans text-[12.5px] font-normal text-[var(--color-text-secondary)]">
              ({filteredMeds.filter((m) => m.takenToday).length}/{filteredMeds.length} taken)
            </span>
          </dd>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('doctors')}
          className="text-left transition-opacity hover:opacity-75 cursor-pointer"
        >
          <dt className="text-[12.5px] text-[var(--color-muted-text)]">{t.upcomingVisits}</dt>
          <dd className="font-editorial mt-1 text-[34px] leading-[36px] tabular-nums text-[var(--color-text)]">
            {filteredDoctors.filter((d) => d.nextAppointment).length}
            <span className="ml-2 font-sans text-[12.5px] font-normal text-[var(--color-text-secondary)]">
              {nextDoctor?.nextAppointment
                ? formatShortDate(nextDoctor.nextAppointment, language)
                : 'None'}
            </span>
          </dd>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('records')}
          className="text-left transition-opacity hover:opacity-75 cursor-pointer"
        >
          <dt className="text-[12.5px] text-[var(--color-muted-text)]">{t.navRecords}</dt>
          <dd className="font-editorial mt-1 text-[34px] leading-[36px] tabular-nums text-[var(--color-text)]">
            {filteredRecords.length}
            <span className="ml-2 font-sans text-[12.5px] font-normal text-[var(--color-text-secondary)]">
              {allergies.filter((a) => selectedMemberId === 'all' || a.memberId === selectedMemberId).length}{' '}
              {t.allergiesHeading.toLowerCase()}
            </span>
          </dd>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('alerts')}
          className="text-left transition-opacity hover:opacity-75 cursor-pointer"
        >
          <dt className="text-[12.5px] text-[var(--color-muted-text)]">{t.activeAlerts}</dt>
          <dd className="font-editorial mt-1 text-[34px] leading-[36px] tabular-nums text-[var(--color-text)]">
            {filteredAlerts.length}
            <span className="ml-2 font-sans text-[12.5px] font-normal text-[var(--color-text-secondary)]">
              Alexa, SMS & Email
            </span>
          </dd>
        </button>
      </dl>

      {/* Main Two-Column Workspace */}
      <div
        className={cn(
          'grid min-w-0 gap-6',
          selectedMemberId === 'all' ? 'lg:grid-cols-[1.35fr_0.65fr]' : 'lg:grid-cols-[1.3fr_0.7fr]'
        )}
      >
        {/* Daily Medicine List — clean typography, zero badge soup, no strikethrough */}
        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
              {t.dailyChecklist}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('medicines')}
              className="text-[13px] font-medium text-[var(--color-muted-text)] underline hover:text-[var(--color-text)] cursor-pointer"
            >
              {t.viewAll}
            </button>
          </div>

          {filteredMeds.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-[var(--color-muted-text)]">
              {selectedMember
                ? t.emptyMeds
                : language === 'hi'
                  ? 'अभी पूरे परिवार के लिए कोई सक्रिय दवा दर्ज नहीं है।'
                  : 'No active medicines logged for your household yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--color-border)]">
              {filteredMeds.slice(0, 6).map((med) => {
                const mem = getMember(med.memberId)
                const isLow = med.daysLeft <= 7
                return (
                  <div
                    key={med.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleMedicineTaken(med.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                          med.takenToday
                            ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-muted)] text-[var(--color-on-accent)]'
                            : 'border-[var(--color-border-strong)] bg-[var(--color-background)]'
                        )}
                      >
                        {med.takenToday && <Check className="h-3 w-3" strokeWidth={2.5} />}
                      </span>

                      <div className={cn('min-w-0', med.takenToday && 'opacity-55')}>
                        <div className="text-[14.5px] font-medium text-[var(--color-text)]">
                          {med.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-[var(--color-muted-text)]">
                          {mem && selectedMemberId === 'all' && (
                            <>
                              <span className="inline-flex items-center gap-1.5 text-[var(--color-text)]">
                                <MemberAvatar member={mem} size="xs" />
                                {(language === 'hi' ? mem.nameHi : mem.name).split(' ')[0]}
                              </span>
                              <span>·</span>
                            </>
                          )}
                          <span>{med.dosage}</span>
                          <span>·</span>
                          <span>{med.times.join(', ')}</span>
                          <span>·</span>
                          <span>{med.withFood ? t.withFood : t.withoutFood}</span>
                          {isLow && (
                            <>
                              <span>·</span>
                              <span className="font-medium text-[var(--color-urgent)]">
                                Low supply ({med.daysLeft}d left)
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <span
                      className={cn(
                        'hidden shrink-0 text-[12px] font-medium sm:inline',
                        med.takenToday
                          ? 'text-[var(--color-olive-muted)]'
                          : 'text-[var(--color-text-secondary)]'
                      )}
                    >
                      {med.takenToday ? t.taken : 'Due'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </SurfaceCard>

        {/* Right Column: Selected Member Details / Next Appointment / Allergies */}
        <div className="grid gap-6 content-start">
          {selectedMember ? (
            <SurfaceCard className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {t.allergiesHeading}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('conditions')}
                  className="text-[12.5px] font-medium text-[var(--color-muted-text)] underline hover:text-[var(--color-text)] cursor-pointer"
                >
                  {t.viewAll}
                </button>
              </div>
              {(() => {
                const memAllergies = allergies.filter((a) => a.memberId === selectedMember.id)
                if (memAllergies.length === 0) {
                  return (
                    <span className="inline-flex rounded-full bg-[var(--color-control-bg)] px-3 py-1 text-[12.5px] text-[var(--color-text-secondary)]">
                      {language === 'hi' ? 'कोई एलर्जी दर्ज नहीं' : 'No allergies recorded'}
                    </span>
                  )
                }
                return (
                  <div className="flex flex-wrap gap-2">
                    {memAllergies.map((a) => (
                      <span
                        key={a.id}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium',
                          a.severity === 'Severe'
                            ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                            : 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                        )}
                      >
                        {a.severity === 'Severe' && <AlertTriangle className="h-3.5 w-3.5" />}
                        <span>{a.allergen}</span>
                        <span className="opacity-75">· {a.severity}</span>
                      </span>
                    ))}
                  </div>
                )
              })()}
            </SurfaceCard>
          ) : (
            <SurfaceCard className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {t.allergiesHeading}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('conditions')}
                  className="text-[12.5px] font-medium text-[var(--color-muted-text)] underline hover:text-[var(--color-text)] cursor-pointer"
                >
                  {t.viewAll}
                </button>
              </div>
              {allergies.length === 0 ? (
                <p className="text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi' ? 'अभी कोई एलर्जी दर्ज नहीं है।' : 'No household allergies recorded yet.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {allergies.map((a) => {
                    const mem = getMember(a.memberId)
                    return (
                      <span
                        key={a.id}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium',
                          a.severity === 'Severe'
                            ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                            : 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                        )}
                      >
                        {mem && <MemberAvatar member={mem} size="xs" />}
                        <span>{a.allergen}</span>
                        <span className="opacity-75">· {a.severity}</span>
                      </span>
                    )
                  })}
                </div>
              )}
            </SurfaceCard>
          )}

          {nextDoctor && (
            <SurfaceCard className="p-5">
              <div className="text-[12px] font-medium text-[var(--color-muted-text)]">
                {t.nextDoctorVisit}
              </div>
              <h3 className="font-editorial mt-1 text-[22px] leading-[28px] text-[var(--color-text)]">
                {nextDoctor.name}
              </h3>
              <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                {nextDoctor.specialty} · {nextDoctor.clinic}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-[13px]">
                <span className="font-medium text-[var(--color-text)]">
                  {nextDoctor.nextAppointment
                    ? formatShortDate(nextDoctor.nextAppointment, language)
                    : '—'}
                </span>
                <span className="text-[var(--color-muted-text)]">{nextDoctor.nextReason}</span>
              </div>
            </SurfaceCard>
          )}
        </div>
      </div>

      {/* Voice / Text Quick Note */}
      <SurfaceCard className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-medium text-[var(--color-text)]">{t.quickVoiceLog}</h2>
          <span className="text-[12px] text-[var(--color-muted-text)]">
            {language === 'hi' ? 'आवाज़ भाषा: हिंदी (hi-IN)' : 'Voice language: English (en-IN)'}
          </span>
        </div>
        <form onSubmit={handleSaveNote} className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={t.quickVoicePlaceholder}
            className="flex-1 bg-[var(--color-background)]"
          />
          <div className="flex gap-2">
            <Button
              variant={speech.listening ? 'urgent' : 'secondary'}
              type="button"
              onClick={speech.start}
              className="flex-1 sm:flex-none shrink-0"
            >
              {speech.listening ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{t.voiceListening}</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  <span>{t.voiceStart}</span>
                </>
              )}
            </Button>
            <Button variant="primary" type="submit" className="flex-1 sm:flex-none shrink-0 h-[38px]">
              {t.saveNote}
            </Button>
          </div>
        </form>

        {quickNotes.length > 0 && (
          <div className="mt-4 grid gap-2 border-t border-[var(--color-border)] pt-3">
            {quickNotes.slice(0, 3).map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 text-[13px]"
              >
                <span className="text-[var(--color-text)]">{n.text}</span>
                <span className="text-[12px] text-[var(--color-text-secondary)]">
                  {n.memberName} · {n.createdAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      {/* Recent Records */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
            {t.recentRecords}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="text-[13px] font-medium text-[var(--color-muted-text)] underline hover:text-[var(--color-text)] cursor-pointer"
          >
            {t.viewAll}
          </button>
        </div>

        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[12px] font-medium text-[var(--color-muted-text)]">
                <th className="py-2.5 pr-4">Record</th>
                <th className="py-2.5 pr-4">Member</th>
                <th className="py-2.5 pr-4">Type</th>
                <th className="py-2.5 pr-4">Provider</th>
                <th className="py-2.5 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {filteredRecords.slice(0, 4).map((rec) => {
                const mem = getMember(rec.memberId)
                return (
                  <tr key={rec.id}>
                    <td className="py-3 pr-4 font-medium text-[var(--color-text)]">{rec.title}</td>
                    <td className="py-3 pr-4 text-[var(--color-muted-text)]">
                      {mem ? (
                        <span className="inline-flex items-center gap-2">
                          <MemberAvatar member={mem} size="xs" />
                          {(language === 'hi' ? mem.nameHi : mem.name).split(' ')[0]}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 pr-4 text-[var(--color-muted-text)]">{rec.category}</td>
                    <td className="py-3 pr-4 text-[var(--color-muted-text)]">{rec.provider}</td>
                    <td className="py-3 text-right tabular-nums text-[var(--color-muted-text)]">
                      {formatShortDate(rec.date, language)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </SurfaceCard>
    </div>
  )
}
