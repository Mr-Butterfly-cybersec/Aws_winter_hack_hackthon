import { useRef, useState } from 'react'
import { ChevronDown, ChevronUp, FileText, Plus, Search, Trash2, Upload } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard, Textarea } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { ashApi } from '../../services/api'
import { formatShortDate, uid } from '../../lib/utils'
import type { FamilyMember, Language, MedicalRecord, RecordCategory } from '../../types/health'

interface RecordsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  records: MedicalRecord[]
  onAddRecord: (rec: MedicalRecord) => void
  onDeleteRecord: (id: string) => void
}

const CATEGORIES: Array<RecordCategory | 'All'> = [
  'All',
  'Lab Report',
  'Prescription',
  'Imaging',
  'Vaccination',
  'Vet Record',
]

export function RecordsView({
  t,
  language,
  members,
  selectedMemberId,
  records,
  onAddRecord,
  onDeleteRecord,
}: RecordsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [category, setCategory] = useState<RecordCategory | 'All'>('All')
  const [query, setQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(records[0]?.id || null)
  const [openAdd, setOpenAdd] = useState(false)

  const [memberId, setMemberId] = useState(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
  const [title, setTitle] = useState('')
  const [newCategory, setNewCategory] = useState<RecordCategory>('Lab Report')
  const [provider, setProvider] = useState('')
  const [date, setDate] = useState('2026-12-19')
  const [summary, setSummary] = useState('')
  const [fileName, setFileName] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  const getMember = (id: string) => members.find((m) => m.id === id)

  const filtered = records.filter((rec) => {
    if (selectedMemberId !== 'all' && rec.memberId !== selectedMemberId) return false
    if (category !== 'All' && rec.category !== category) return false
    if (query.trim()) {
      const q = query.toLowerCase()
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.provider.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q)
      )
    }
    return true
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    let s3Key: string | undefined
    let fileUrl: string | undefined
    const targetMemberId = memberId || members[0].id

    if (selectedFile) {
      if (ashApi.isEnabled()) {
        setUploading(true)
        try {
          const uploaded = await ashApi.uploadFileToS3(selectedFile, 'records', targetMemberId)
          s3Key = uploaded.key
          fileUrl = uploaded.viewUrl
        } catch (err) {
          console.error('S3 upload failed, storing metadata locally:', err)
        } finally {
          setUploading(false)
        }
      } else {
        fileUrl = URL.createObjectURL(selectedFile)
      }
    }

    onAddRecord({
      id: uid('rec'),
      memberId: targetMemberId,
      title: title.trim(),
      category: newCategory,
      date,
      provider: provider.trim() || 'Diagnostic Lab',
      fileName: selectedFile?.name || fileName.trim() || `${title.toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileUrl,
      s3Key,
      summary: summary.trim() || 'Uploaded locally in frontend demo mode.',
    })
    setTitle('')
    setProvider('')
    setSummary('')
    setFileName('')
    setSelectedFile(null)
    setOpenAdd(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.recordsTitle}
          </h1>
          <p className="mt-2 max-w-[62ch] text-[14px] text-[var(--color-muted-text)]">
            {t.recordsSubtitle}
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setMemberId(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
            setOpenAdd(true)
          }}
        >
          <Plus className="h-4 w-4" />
          {t.addRecord}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-[6px] border px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors ${
                category === cat
                  ? 'border-[var(--color-text)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'border-[var(--color-border)] bg-transparent text-[var(--color-muted-text)] hover:bg-[var(--color-surface)]'
              }`}
            >
              {cat === 'All' ? t.allCategories : cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="pl-9 bg-[var(--color-surface)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
          {t.emptyRecords}
        </SurfaceCard>
      ) : (
        <div className="grid gap-3">
          {filtered.map((rec) => {
            const mem = getMember(rec.memberId)
            const open = expandedId === rec.id
            return (
              <SurfaceCard key={rec.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : rec.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-4 p-5 text-left cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-text)]">
                      <FileText className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-medium text-[var(--color-text)]">
                          {rec.title}
                        </h3>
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
                        <span>{rec.category}</span>
                        <span>·</span>
                        <span>{rec.provider}</span>
                        <span>·</span>
                        <span>{formatShortDate(rec.date, language)}</span>
                      </p>
                    </div>
                  </div>
                  {open ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--color-muted-text)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-muted-text)]" />
                  )}
                </button>

                {open && (
                  <div className="border-t border-[var(--color-border)] bg-[var(--color-background)]/60 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="max-w-[70ch] text-[14px] leading-[22px] text-[var(--color-text)]">
                        {rec.summary}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        {rec.fileUrl && (
                          <a
                            href={rec.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="g2-control inline-flex h-8 items-center gap-1.5 bg-[var(--color-control-bg)] px-3 text-[12.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-control-hover)]"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View file
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label={t.delete}
                          className="g2-control inline-flex h-8 w-8 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:text-[var(--color-urgent)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {rec.markers && rec.markers.length > 0 && (
                      <div className="mt-4 w-full min-w-0 overflow-x-auto">
                        <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-[12px] font-medium text-[var(--color-muted-text)]">
                              <th className="py-2 pr-4">Biomarker</th>
                              <th className="py-2 pr-4">Value</th>
                              <th className="py-2 pr-4">Reference range</th>
                              <th className="py-2 text-right">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-border)]">
                            {rec.markers.map((mk) => (
                              <tr key={mk.name}>
                                <td className="py-2 pr-4 font-medium text-[var(--color-text)]">{mk.name}</td>
                                <td className="py-2 pr-4 tabular-nums text-[var(--color-text)]">
                                  {mk.value} {mk.unit}
                                </td>
                                <td className="py-2 pr-4 tabular-nums text-[var(--color-muted-text)]">
                                  {mk.normalRange}
                                </td>
                                <td className="py-2 text-right">
                                  <Badge
                                    tone={
                                      mk.status === 'normal'
                                        ? 'olive'
                                        : mk.status === 'high' || mk.status === 'low'
                                        ? 'urgent'
                                        : 'neutral'
                                    }
                                  >
                                    {mk.status}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </SurfaceCard>
            )
          })}
        </div>
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title={t.addRecord}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <Field label="Family member">
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {language === 'hi' ? m.nameHi : m.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Report title *">
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lipid Panel or Chest X-Ray" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value as RecordCategory)}>
                <option value="Lab Report">Lab Report</option>
                <option value="Prescription">Prescription</option>
                <option value="Imaging">Imaging</option>
                <option value="Vaccination">Vaccination</option>
                <option value="Vet Record">Vet Record</option>
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.provider}>
              <Input value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="Lab / Clinic name" />
            </Field>
            <Field label="Attach document (PDF / Image)">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null
                  setSelectedFile(f)
                  if (f) setFileName(f.name)
                }}
              />
              <Button
                variant="secondary"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-[40px] w-full justify-start overflow-hidden"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {selectedFile ? selectedFile.name : 'Choose PDF or photo'}
                </span>
              </Button>
            </Field>
          </div>
          <Field label="Notes / summary">
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Key findings or doctor remarks..." />
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenAdd(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit" disabled={uploading}>
              {uploading ? 'Uploading…' : t.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
