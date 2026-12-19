import { useState } from 'react'
import { Bell, Mail, MessageSquare, Plus, Trash2, Volume2 } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { uid } from '../../lib/utils'
import type {
  AlertLogEntry,
  AlertRule,
  AlexaDevice,
  FamilyMember,
  Language,
} from '../../types/health'

interface AlertsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  alertRules: AlertRule[]
  alertLogs: AlertLogEntry[]
  alexaDevices: AlexaDevice[]
  defaultEmail?: string
  onToggleRule: (id: string, field: 'enabled' | 'alexaEnabled' | 'smsEnabled' | 'emailEnabled') => void
  onAddRule: (rule: AlertRule) => void
  onDeleteRule?: (id: string) => void
  onSimulateAlert: (rule: AlertRule, channel: 'Alexa' | 'SMS' | 'Email') => void
  onAddAlexaDevice: (device: AlexaDevice) => void
  onToggleAlexaDevice: (id: string) => void
  onDeleteAlexaDevice: (id: string) => void
  onTestAlexaDevice: (device: AlexaDevice) => void
}

export function AlertsView({
  t,
  language,
  members,
  selectedMemberId,
  alertRules,
  alertLogs,
  alexaDevices,
  defaultEmail = '',
  onToggleRule,
  onAddRule,
  onDeleteRule,
  onSimulateAlert,
  onAddAlexaDevice,
  onToggleAlexaDevice,
  onDeleteAlexaDevice,
  onTestAlexaDevice,
}: AlertsViewProps) {
  const [openAdd, setOpenAdd] = useState(false)
  const [memberId, setMemberId] = useState(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
  const [title, setTitle] = useState('')
  const [triggerType, setTriggerType] = useState<AlertRule['triggerType']>('Medicine')
  const [schedule, setSchedule] = useState('Daily · 08:30 AM')
  const [alexaDevice, setAlexaDevice] = useState(alexaDevices[0]?.name || 'Living Room Echo Show')
  const [smsTarget, setSmsTarget] = useState('')
  const [emailTarget, setEmailTarget] = useState(defaultEmail)
  const [alexaEnabled, setAlexaEnabled] = useState(true)
  const [smsEnabled, setSmsEnabled] = useState(true)
  const [emailEnabled, setEmailEnabled] = useState(true)

  // Add Alexa device modal state
  const [openAddDevice, setOpenAddDevice] = useState(false)
  const [deviceName, setDeviceName] = useState('')
  const [deviceRoom, setDeviceRoom] = useState('')
  const [deviceId, setDeviceId] = useState('')
  const [deviceEndpoint, setDeviceEndpoint] = useState('')
  const [deviceConfigured, setDeviceConfigured] = useState(true)

  const configuredCount = alexaDevices.filter((d) => d.configured).length

  const filtered =
    selectedMemberId === 'all'
      ? alertRules
      : alertRules.filter((r) => r.memberId === selectedMemberId)

  const getMember = (id: string) => members.find((m) => m.id === id)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const destMemberId = memberId || members[0]?.id
    if (!destMemberId) return
    onAddRule({
      id: uid('alr'),
      memberId: destMemberId,
      title: title.trim(),
      triggerType,
      schedule: schedule.trim() || 'Daily · 09:00 AM',
      alexaDevice: alexaDevice.trim() || alexaDevices[0]?.name || 'Unconfigured Echo',
      smsTarget: smsTarget.trim() || 'Not set',
      emailTarget: emailTarget.trim() || defaultEmail || undefined,
      alexaEnabled,
      smsEnabled,
      emailEnabled,
      enabled: true,
    })
    setTitle('')
    setOpenAdd(false)
  }

  const handleSubmitDevice = (e: React.FormEvent) => {
    e.preventDefault()
    if (!deviceName.trim()) return
    const newDevice: AlexaDevice = {
      id: uid('echo'),
      name: deviceName.trim(),
      room: deviceRoom.trim() || 'Home',
      deviceId: deviceId.trim() || undefined,
      endpointUrl: deviceEndpoint.trim() || undefined,
      configured: deviceConfigured,
    }
    onAddAlexaDevice(newDevice)
    setAlexaDevice(newDevice.name)
    setDeviceName('')
    setDeviceRoom('')
    setDeviceId('')
    setDeviceEndpoint('')
    setDeviceConfigured(true)
    setOpenAddDevice(false)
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
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setOpenAddDevice(true)}>
            <Volume2 className="h-4 w-4" />
            Add Alexa device
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setMemberId(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
              setEmailTarget((prev) => prev || defaultEmail)
              setAlexaDevice(alexaDevices[0]?.name || 'Living Room Echo Show')
              setOpenAdd(true)
            }}
          >
            <Plus className="h-4 w-4" />
            {t.addAlertRule}
          </Button>
        </div>
      </div>

      {/* Connected channel readiness summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SurfaceCard className="flex items-start justify-between gap-3 p-5">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--color-border)] bg-[var(--color-background)]">
              <Volume2 className="h-4 w-4 text-[var(--color-text)]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-medium text-[var(--color-text)]">Amazon Alexa</h2>
              <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                {configuredCount > 0
                  ? `${configuredCount} Echo device${configuredCount > 1 ? 's' : ''} configured`
                  : 'Not configured · shows demo banner'}
              </p>
            </div>
          </div>
          <Badge tone={configuredCount > 0 ? 'olive' : 'neutral'}>
            {configuredCount > 0 ? 'Configured' : 'Demo'}
          </Badge>
        </SurfaceCard>

        <SurfaceCard className="flex items-start justify-between gap-3 p-5">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--color-border)] bg-[var(--color-background)]">
              <MessageSquare className="h-4 w-4 text-[var(--color-text)]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-medium text-[var(--color-text)]">SMS (AWS SNS)</h2>
              <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                Phone kept for reference · appears on dashboard
              </p>
            </div>
          </div>
          <Badge tone="neutral">Demo</Badge>
        </SurfaceCard>

        <SurfaceCard className="flex items-start justify-between gap-3 p-5">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--color-border)] bg-[var(--color-background)]">
              <Mail className="h-4 w-4 text-[var(--color-text)]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-medium text-[var(--color-text)]">Email (SMTP)</h2>
              <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                Direct email via Lambda + Nodemailer
              </p>
            </div>
          </div>
          <Badge tone="olive">SMTP ready</Badge>
        </SurfaceCard>
      </div>

      {/* Alexa Devices Configuration */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              Alexa devices
            </h2>
            <p className="text-[12.5px] text-[var(--color-muted-text)]">
              Add an Echo device to configure voice reminders. If none is configured, Alexa alerts display as Demo banners on this dashboard.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setOpenAddDevice(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add device
          </Button>
        </div>

        {alexaDevices.length === 0 ? (
          <div className="rounded-[14px] bg-[var(--color-control-bg)] px-4 py-5 text-center text-[13.5px] text-[var(--color-muted-text)]">
            No Alexa device configured yet. Alerts will show as a brief <strong>DEMO</strong> notification right on the dashboard.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {alexaDevices.map((dev) => (
              <div
                key={dev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[var(--color-control-bg)] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-medium text-[var(--color-text)] truncate">
                      {dev.name}
                    </span>
                    <Badge tone={dev.configured ? 'olive' : 'neutral'}>
                      {dev.configured ? 'Configured' : 'Not configured'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)] truncate">
                    {dev.room}
                    {dev.deviceId ? ` · ID: ${dev.deviceId}` : ''}
                    {dev.endpointUrl ? ' · Custom endpoint linked' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onToggleAlexaDevice(dev.id)}
                  >
                    {dev.configured ? 'Pause' : 'Enable'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onTestAlexaDevice(dev)}
                  >
                    Test
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete ${dev.name}`}
                    onClick={() => onDeleteAlexaDevice(dev.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SurfaceCard>

      {/* Alert Rules */}
      {filtered.length === 0 ? (
        <SurfaceCard className="p-8 text-center text-[14px] text-[var(--color-muted-text)]">
          No alert rules yet. Click <strong>{t.addAlertRule}</strong> to schedule medicine, appointment, or SMTP email alerts.
        </SurfaceCard>
      ) : (
        <div className="grid gap-3">
          {filtered.map((rule) => {
            const mem = getMember(rule.memberId)
            const emailOn = rule.emailEnabled ?? Boolean(rule.emailTarget)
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
                      {t.alexaDevice}: {rule.alexaDevice} · {t.smsNumber}: {rule.smsTarget} (Demo)
                      {rule.emailTarget ? ` · Email: ${rule.emailTarget}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--color-text)]">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() => onToggleRule(rule.id, 'enabled')}
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span>{rule.enabled ? 'Active' : 'Paused'}</span>
                    </label>
                    {onDeleteRule && (
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={t.delete}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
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
                      SMS Demo {rule.smsEnabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id, 'emailEnabled')}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer ${
                        emailOn
                          ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                          : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                      }`}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email {emailOn ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => onSimulateAlert(rule, 'Alexa')}>
                      <Volume2 className="h-3.5 w-3.5" />
                      {configuredCount > 0 ? t.testAlexa : 'Demo Alexa'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => onSimulateAlert(rule, 'SMS')}>
                      <MessageSquare className="h-3.5 w-3.5" />
                      Demo SMS
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => onSimulateAlert(rule, 'Email')}>
                      <Mail className="h-3.5 w-3.5" />
                      Send email
                    </Button>
                  </div>
                </div>
              </SurfaceCard>
            )
          })}
        </div>
      )}

      {/* Delivery Log */}
      <SurfaceCard className="p-5 sm:p-6">
        <h2 className="font-editorial mb-4 text-[24px] leading-[30px] text-[var(--color-text)]">
          {t.deliveryLog}
        </h2>
        {alertLogs.length === 0 ? (
          <p className="text-[13.5px] text-[var(--color-muted-text)]">No alerts triggered yet.</p>
        ) : (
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
                      <Badge
                        tone={
                          log.status === 'Acknowledged' || log.status === 'Sent'
                            ? 'olive'
                            : 'outline'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>

      {/* Add Alert Rule Modal */}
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
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Evening BP tablet check"
            />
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
              <Input
                list="ash-alexa-device-list"
                value={alexaDevice}
                onChange={(e) => setAlexaDevice(e.target.value)}
                placeholder="Living Room Echo Show"
              />
              <datalist id="ash-alexa-device-list">
                {alexaDevices.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </Field>
            <Field label={`${t.smsNumber} (Demo)`}>
              <Input value={smsTarget} onChange={(e) => setSmsTarget(e.target.value)} />
            </Field>
          </div>
          <Field label="Email address (SMTP / Nodemailer)">
            <Input
              type="email"
              value={emailTarget}
              onChange={(e) => setEmailTarget(e.target.value)}
              placeholder="name@example.com"
            />
          </Field>
          <div className="flex flex-wrap gap-4 rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[13px]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={alexaEnabled}
                onChange={(e) => setAlexaEnabled(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              Alexa voice
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => setSmsEnabled(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              SMS (Demo banner)
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => setEmailEnabled(e.target.checked)}
                className="accent-[var(--color-accent)]"
              />
              Email (SMTP)
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" type="button" onClick={() => setOpenAdd(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Alexa Device Modal */}
      <Modal
        open={openAddDevice}
        onClose={() => setOpenAddDevice(false)}
        title="Add & configure Alexa device"
        subtitle="Connect an Echo speaker or Echo Show label for voice announcements."
      >
        <form onSubmit={handleSubmitDevice} className="grid gap-4">
          <Field label="Device name *">
            <Input
              required
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="e.g. Bedroom Echo Dot"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Room / location">
              <Input
                value={deviceRoom}
                onChange={(e) => setDeviceRoom(e.target.value)}
                placeholder="e.g. Mom's room"
              />
            </Field>
            <Field label="Echo Device ID (optional)">
              <Input
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                placeholder="amzn1.ask.device..."
              />
            </Field>
          </div>
          <Field label="Alexa Skill webhook / endpoint URL (optional)">
            <Input
              type="url"
              value={deviceEndpoint}
              onChange={(e) => setDeviceEndpoint(e.target.value)}
              placeholder="https://.../alexa/webhook"
            />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 rounded-[12px] bg-[var(--color-control-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={deviceConfigured}
              onChange={(e) => setDeviceConfigured(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            Mark device as configured (uncheck to preview as Demo banner)
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" type="button" onClick={() => setOpenAddDevice(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit">
              Save device
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
