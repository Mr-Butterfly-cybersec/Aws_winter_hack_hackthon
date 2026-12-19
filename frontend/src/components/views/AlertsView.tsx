import { useState } from 'react'
import { Bell, MessageSquare, Plus, Volume2 } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { uid } from '../../lib/utils'
import type { AlertLogEntry, AlertRule, FamilyMember, Language } from '../../types/health'

interface AlertsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  alertRules: AlertRule[]
  alertLogs: AlertLogEntry[]
  onToggleRule: (id: string, field: 'enabled' | 'alexaEnabled' | 'smsEnabled') => void
  onAddRule: (rule: AlertRule) => void
  onSimulateAlert: (rule: AlertRule, channel: 'Alexa' | 'SMS') => void
}

export function AlertsView({
  t,
  language,
  members,
  selectedMemberId,
  alertRules,
  alertLogs,
  onToggleRule,
  onAddRule,
  onSimulateAlert,
}: AlertsViewProps) {
  const [openAdd, setOpenAdd] = useState(false)
  const [memberId, setMemberId] = useState(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
  const [title, setTitle] = useState('')
  const [triggerType, setTriggerType] = useState<AlertRule['triggerType']>('Medicine')
  const [schedule, setSchedule] = useState('Daily · 08:30 AM')
  const [alexaDevice, setAlexaDevice] = useState('Living Room Echo Show')
  const [smsTarget, setSmsTarget] = useState('+91 98100 41200')
  const [alexaEnabled, setAlexaEnabled] = useState(true)
  const [smsEnabled, setSmsEnabled] = useState(true)

  const filtered =
    selectedMemberId === 'all'
      ? alertRules
      : alertRules.filter((r) => r.memberId === selectedMemberId)

  const getMember = (id: string) => members.find((m) => m.id === id)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onAddRule({
      id: uid('alr'),
      memberId: memberId || members[0].id,
      title: title.trim(),
      triggerType,
      schedule: schedule.trim() || 'Daily · 09:00 AM',
      alexaDevice: alexaDevice.trim() || 'Living Room Echo',
      smsTarget: smsTarget.trim() || '+91 98100 41200',
      alexaEnabled,
      smsEnabled,
      enabled: true,
    })
    setTitle('')
    setOpenAdd(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.alertsTitle}
          </h1>
          <p className="mt-2 max-w-[65ch] text-[14px] text-[var(--color-muted-text)]">
            {t.alertsSubtitle}
          </p>
        </div>
        <Button variant="primary" onClick={() => setOpenAdd(true)}>
          <Plus className="h-4 w-4" />
          {t.addAlertRule}
        </Button>
      </div>

      {/* Connected channel readiness summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <SurfaceCard className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--color-border)] bg-[var(--color-background)]">
              <Volume2 className="h-4 w-4 text-[var(--color-text)]" />
            </span>
            <div>
              <h2 className="text-[15px] font-medium text-[var(--color-text)]">Amazon Alexa Voice</h2>
              <p className="text-[12px] text-[var(--color-muted-text)]">
                3 household Echo devices · Ready for Alexa Skill API
              </p>
            </div>
          </div>
          <Badge tone="olive">Demo active</Badge>
        </SurfaceCard>

        <SurfaceCard className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--color-border)] bg-[var(--color-background)]">
              <MessageSquare className="h-4 w-4 text-[var(--color-text)]" />
            </span>
            <div>
              <h2 className="text-[15px] font-medium text-[var(--color-text)]">SMS Gateway (AWS SNS)</h2>
              <p className="text-[12px] text-[var(--color-muted-text)]">
                Indian +91 mobile delivery · Backend webhook pending
              </p>
            </div>
          </div>
          <Badge tone="olive">Demo active</Badge>
        </SurfaceCard>
      </div>

      {/* Alert Rules */}
      <div className="grid gap-3">
        {filtered.map((rule) => {
          const mem = getMember(rule.memberId)
          return (
            <SurfaceCard key={rule.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15px] font-medium text-[var(--color-text)]">{rule.title}</h3>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-[var(--color-muted-text)]">
                    {mem && (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[var(--color-text)]">
                          <MemberAvatar member={mem} size="xs" />
                          {(language === 'hi' ? mem.nameHi : mem.name).split(' ')[0]}
                        </span>
                        <span>·</span>
                      </>
                    )}
                    <span>{rule.triggerType}</span>
                    <span>·</span>
                    <span>{rule.schedule}</span>
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--color-text-secondary)]">
                    {t.alexaDevice}: {rule.alexaDevice} · {t.smsNumber}: {rule.smsTarget}
                  </p>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--color-text)]">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => onToggleRule(rule.id, 'enabled')}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  <span>{rule.enabled ? 'Active' : 'Paused'}</span>
                </label>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleRule(rule.id, 'alexaEnabled')}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                      rule.alexaEnabled
                        ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Alexa {rule.alexaEnabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRule(rule.id, 'smsEnabled')}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                      rule.smsEnabled
                        ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                        : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    SMS {rule.smsEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => onSimulateAlert(rule, 'Alexa')}>
                    <Volume2 className="h-3.5 w-3.5" />
                    {t.testAlexa}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => onSimulateAlert(rule, 'SMS')}>
                    <MessageSquare className="h-3.5 w-3.5" />
                    {t.testSms}
                  </Button>
                </div>
              </div>
            </SurfaceCard>
          )
        })}
      </div>

      {/* Delivery Log */}
      <SurfaceCard className="p-5 sm:p-6">
        <h2 className="font-editorial mb-4 text-[24px] leading-[30px] text-[var(--color-text)]">
          {t.deliveryLog}
        </h2>
        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[12px] font-medium text-[var(--color-muted-text)]">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Member</th>
                <th className="py-2 pr-4">Channel</th>
                <th className="py-2 pr-4">Message</th>
                <th className="py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {alertLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 pr-4 whitespace-nowrap text-[var(--color-muted-text)]">{log.timestamp}</td>
                  <td className="py-3 pr-4 font-medium text-[var(--color-text)]">{log.memberName}</td>
                  <td className="py-3 pr-4">
                    <Badge tone="neutral">{log.channel}</Badge>
                  </td>
                  <td className="py-3 pr-4 text-[var(--color-text)]">{log.message}</td>
                  <td className="py-3 text-right">
                    <Badge tone={log.status === 'Acknowledged' ? 'olive' : 'outline'}>
                      {log.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SurfaceCard>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title={t.addAlertRule}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <Field label="Family member">
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{language === 'hi' ? m.nameHi : m.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reminder title *">
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Evening BP tablet check" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Trigger type">
              <Select value={triggerType} onChange={(e) => setTriggerType(e.target.value as AlertRule['triggerType'])}>
                <option value="Medicine">Medicine</option>
                <option value="Appointment">Appointment</option>
                <option value="Refill">Refill</option>
                <option value="Period">Period</option>
                <option value="Emergency">Emergency</option>
              </Select>
            </Field>
            <Field label="Schedule">
              <Input value={schedule} onChange={(e) => setSchedule(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.alexaDevice}>
              <Input value={alexaDevice} onChange={(e) => setAlexaDevice(e.target.value)} />
            </Field>
            <Field label={t.smsNumber}>
              <Input value={smsTarget} onChange={(e) => setSmsTarget(e.target.value)} />
            </Field>
          </div>
          <div className="flex gap-5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[13px]">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={alexaEnabled} onChange={(e) => setAlexaEnabled(e.target.checked)} className="accent-[var(--color-accent)]" />
              Alexa announcement
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={smsEnabled} onChange={(e) => setSmsEnabled(e.target.checked)} className="accent-[var(--color-accent)]" />
              SMS delivery
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenAdd(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
