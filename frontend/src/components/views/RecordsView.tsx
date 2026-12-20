import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  FileText,
  Loader2,
  Plus,
  ScanText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard, Textarea } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import {
  ashApi,
  normalizeExtractedLabData,
  type ExtractedAllergyHint,
  type ExtractedLabData,
  type ExtractedMedicineHint,
} from '../../services/api'
import { formatMonthDay, formatShortDate, uid } from '../../lib/utils'
import type {
  Allergy,
  FamilyMember,
  LabMarker,
  Language,
  MedicalRecord,
  Medicine,
  RecordCategory,
  VitalPoint,
} from '../../types/health'

interface RecordsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  records: MedicalRecord[]
  onAddRecord: (rec: MedicalRecord) => void
  onUpdateRecord?: (id: string, patch: Partial<MedicalRecord>) => void
  onDeleteRecord: (id: string) => void
  onAddVital?: (memberId: string, point: VitalPoint) => void
  onAddAllergy?: (allergy: Allergy) => void
  onAddMedicine?: (medicine: Medicine) => void
}

const CATEGORIES: Array<RecordCategory | 'All'> = [
  'All',
  'Lab Report',
  'Prescription',
  'Imaging',
  'Vaccination',
  'Vet Record',
]

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
const ALLOWED_MIME_PREFIXES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']

function matchMemberByPatientName(
  patientName: string | undefined,
  members: FamilyMember[]
): FamilyMember | undefined {
  if (!patientName || !patientName.trim()) return undefined
  const needle = patientName.toLowerCase().trim()
  return members.find((m) => {
    const en = m.name.toLowerCase().trim()
    const hi = (m.nameHi || '').toLowerCase().trim()
    const first = en.split(/\s+/)[0]
    return (
      (en && (needle === en || needle.includes(en) || en.includes(needle))) ||
      (first && first.length >= 3 && needle.includes(first)) ||
      (hi && needle.includes(hi))
    )
  })
}

export function RecordsView({
  t,
  language,
  members,
  selectedMemberId,
  records,
  onAddRecord,
  onUpdateRecord,
  onDeleteRecord,
  onAddVital,
  onAddAllergy,
  onAddMedicine,
}: RecordsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fallbackFileInputRef = useRef<HTMLInputElement>(null)
  const fileCacheRef = useRef<Map<string, File>>(new Map())
  const pollTimerRef = useRef<number | null>(null)
  const activeJobTokenRef = useRef(0)

  const [category, setCategory] = useState<RecordCategory | 'All'>('All')
  const [query, setQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(records[0]?.id || null)
  const [openAdd, setOpenAdd] = useState(false)

  // Add record modal state
  const [memberId, setMemberId] = useState(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
  const [title, setTitle] = useState('')
  const [newCategory, setNewCategory] = useState<RecordCategory>('Lab Report')
  const [provider, setProvider] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [summary, setSummary] = useState('')
  const [fileName, setFileName] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadMode, setUploadMode] = useState<'store' | 'scan'>('store')
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)

  // BDA extraction & review modal state
  const [extractRecord, setExtractRecord] = useState<MedicalRecord | null>(null)
  const [extracting, setExtracting] = useState(false)
  const [extractStatusText, setExtractStatusText] = useState('')
  const [extractError, setExtractError] = useState('')
  const [extractSource, setExtractSource] = useState('')
  const [detectedPatientName, setDetectedPatientName] = useState('')
  const [extractWarnings, setExtractWarnings] = useState<string[]>([])
  const [lastRawJson, setLastRawJson] = useState('')
  const [showJsonTools, setShowJsonTools] = useState(false)
  const [pasteJsonText, setPasteJsonText] = useState('')
  const [jsonCopied, setJsonCopied] = useState(false)

  // Editable extracted payload fields
  const [editMemberId, setEditMemberId] = useState('')
  const [editCategory, setEditCategory] = useState<RecordCategory>('Lab Report')
  const [editProvider, setEditProvider] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editSummary, setEditSummary] = useState('')
  const [editMarkers, setEditMarkers] = useState<LabMarker[]>([])
  const [saveVitals, setSaveVitals] = useState(false)
  const [editSystolic, setEditSystolic] = useState('')
  const [editDiastolic, setEditDiastolic] = useState('')
  const [editSugar, setEditSugar] = useState('')
  const [editHeartRate, setEditHeartRate] = useState('')
  const [editWeight, setEditWeight] = useState('')
  const [allergyHints, setAllergyHints] = useState<Array<ExtractedAllergyHint & { selected: boolean }>>([])
  const [medicineHints, setMedicineHints] = useState<Array<ExtractedMedicineHint & { selected: boolean }>>([])

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }

  useEffect(() => () => {
    activeJobTokenRef.current += 1
    stopPolling()
  }, [])

  const getMember = (id: string) => members.find((m) => m.id === id)

  const filtered = records.filter((rec) => {
    if (selectedMemberId !== 'all' && rec.memberId !== selectedMemberId) return false
    if (category !== 'All' && rec.category !== category) return false
    if (query.trim()) {
      const q = query.toLowerCase()
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.provider.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        (rec.markers || []).some((mk) => mk.name.toLowerCase().includes(q))
      )
    }
    return true
  })

  const applyExtractedToForm = (rec: MedicalRecord, rawInput: unknown) => {
    const data: ExtractedLabData = normalizeExtractedLabData(rawInput, rec.memberId)
    setLastRawJson(JSON.stringify(data, null, 2))
    if (data.memberId && members.some((m) => m.id === data.memberId)) {
      setEditMemberId(data.memberId)
    }
    setDetectedPatientName(data.patientName || '')
    setExtractWarnings(data.warnings || [])
    setEditCategory(data.category || rec.category)
    setEditProvider(data.provider || rec.provider)
    setEditDate(data.date || data.vitals?.date || rec.date)
    setEditSummary(data.summary || rec.summary)
    setEditMarkers(
      Array.isArray(data.markers) && data.markers.length > 0
        ? data.markers.map((mk) => ({ ...mk }))
        : rec.markers
        ? rec.markers.map((mk) => ({ ...mk }))
        : []
    )

    const v = data.vitals
    setEditSystolic(v?.systolic !== undefined ? String(v.systolic) : '')
    setEditDiastolic(v?.diastolic !== undefined ? String(v.diastolic) : '')
    setEditSugar(v?.sugar !== undefined ? String(v.sugar) : '')
    setEditHeartRate(v?.heartRate !== undefined ? String(v.heartRate) : '')
    setEditWeight(v?.weight !== undefined ? String(v.weight) : '')
    setSaveVitals(Boolean(v && (v.systolic || v.diastolic || v.sugar || v.heartRate || v.weight)))
    setAllergyHints((data.detectedAllergies || []).map((a) => ({ ...a, selected: true })))
    setMedicineHints((data.detectedMedications || []).map((m) => ({ ...m, selected: true })))
    setExtractSource(data.source || 'Amazon Bedrock Data Automation')
  }

  const runUnlimitedOcrFallback = async (
    rec: MedicalRecord,
    token: number,
    explicitFile?: File,
    priorBdaError?: string
  ) => {
    setExtracting(true)
    setExtractStatusText(
      language === 'hi'
        ? 'BDA अनुपलब्ध — Baidu Unlimited-OCR से स्कैन किया जा रहा है…'
        : priorBdaError
        ? 'BDA unavailable — falling back to Baidu Unlimited-OCR…'
        : 'Scanning with Baidu Unlimited-OCR (local fallback)…'
    )

    try {
      let fileToScan: File | Blob | undefined = explicitFile || fileCacheRef.current.get(rec.id)
      let scanFileName = explicitFile?.name || rec.fileName || 'report.pdf'
      let scanContentType = explicitFile?.type || ''

      if (!fileToScan && (rec.s3Key || rec.fileUrl)) {
        try {
          let fetchUrl = rec.fileUrl || ''
          if (rec.s3Key && ashApi.isEnabled()) {
            const refreshed = await ashApi.getViewUrl(rec.s3Key)
            fetchUrl = refreshed.viewUrl
          }
          if (fetchUrl) {
            const blobRes = await fetch(fetchUrl)
            if (blobRes.ok) {
              fileToScan = await blobRes.blob()
              scanContentType = fileToScan.type || scanContentType
            }
          }
        } catch {
          // If S3 CORS prevents direct blob fetch, ask user to pick the local file
        }
      }

      if (!fileToScan) {
        if (activeJobTokenRef.current !== token) return
        setExtracting(false)
        setExtractStatusText('')
        setExtractError(
          priorBdaError
            ? `${priorBdaError} — To run the local Baidu Unlimited-OCR fallback, click "Pick file for Unlimited-OCR" below.`
            : 'Click "Pick file for Unlimited-OCR" below to scan this document locally.'
        )
        return
      }

      const assignedMember = getMember(rec.memberId)
      const ocrRes = await ashApi.extractWithUnlimitedOcr({
        file: fileToScan,
        fileName: scanFileName,
        contentType: scanContentType,
        memberId: rec.memberId,
        memberName: assignedMember?.name,
        recordId: rec.id,
      })

      if (activeJobTokenRef.current !== token) return
      if (ocrRes.status === 'COMPLETED' && ocrRes.extracted) {
        setExtractError('')
        applyExtractedToForm(rec, {
          ...ocrRes.extracted,
          memberId: ocrRes.memberId || ocrRes.extracted.memberId || rec.memberId,
        })
        setExtracting(false)
        setExtractStatusText('')
        return
      }
      throw new Error(ocrRes.error || 'Unlimited-OCR did not return extracted data.')
    } catch (ocrErr) {
      if (activeJobTokenRef.current !== token) return
      setExtracting(false)
      setExtractStatusText('')
      const ocrMsg = ocrErr instanceof Error ? ocrErr.message : 'Local OCR server unavailable.'
      setExtractError(
        priorBdaError
          ? `BDA failed and local Unlimited-OCR fallback is offline (${ocrMsg}). Start ocr_fallback/start.ps1 or enter markers manually below.`
          : `Local Unlimited-OCR fallback failed (${ocrMsg}). Start ocr_fallback/start.ps1 or enter markers manually below.`
      )
    }
  }

  const openReviewModal = (rec: MedicalRecord, runBda: boolean) => {
    stopPolling()
    const token = activeJobTokenRef.current + 1
    activeJobTokenRef.current = token

    setExtractRecord(rec)
    setExtractError('')
    setExtractSource('')
    setDetectedPatientName('')
    setExtractWarnings([])
    setShowJsonTools(false)
    setPasteJsonText('')
    setJsonCopied(false)

    setEditMemberId(rec.memberId)
    setEditCategory(rec.category)
    setEditProvider(rec.provider)
    setEditDate(rec.date)
    setEditSummary(rec.summary)
    setEditMarkers(rec.markers ? rec.markers.map((mk) => ({ ...mk })) : [])
    setEditSystolic('')
    setEditDiastolic('')
    setEditSugar('')
    setEditHeartRate('')
    setEditWeight('')
    setSaveVitals(false)
    setAllergyHints([])
    setMedicineHints([])
    setLastRawJson(
      JSON.stringify(
        {
          memberId: rec.memberId,
          category: rec.category,
          provider: rec.provider,
          date: rec.date,
          summary: rec.summary,
          markers: rec.markers || [],
        },
        null,
        2
      )
    )

    if (!runBda) {
      setExtracting(false)
      setExtractStatusText('')
      return
    }

    if (!rec.s3Key || !ashApi.isEnabled()) {
      void runUnlimitedOcrFallback(rec, token)
      return
    }

    const assignedMember = getMember(rec.memberId)
    setExtracting(true)
    setExtractStatusText(
      language === 'hi'
        ? 'Amazon Bedrock Data Automation से दस्तावेज़ पढ़ा जा रहा है…'
        : 'Starting Amazon Bedrock Data Automation job…'
    )

    ashApi
      .startExtraction({
        s3Key: rec.s3Key,
        memberId: rec.memberId,
        memberName: assignedMember?.name,
        recordId: rec.id,
        scan: true,
      })
      .then((startRes) => {
        if (activeJobTokenRef.current !== token) return
        if (startRes.recordId && startRes.recordId !== rec.id) {
          throw new Error('Extraction response did not match the selected record.')
        }

        if (startRes.status === 'SKIPPED') {
          setExtracting(false)
          setExtractStatusText('')
          return
        }
        if (startRes.status === 'COMPLETED' && startRes.extracted) {
          applyExtractedToForm(rec, {
            ...startRes.extracted,
            memberId: startRes.memberId || startRes.extracted.memberId || rec.memberId,
          })
          setExtracting(false)
          setExtractStatusText('')
          return
        }
        if (startRes.status === 'FAILED') {
          void runUnlimitedOcrFallback(
            rec,
            token,
            undefined,
            startRes.error || 'BDA extraction job failed.'
          )
          return
        }

        setExtractStatusText(
          language === 'hi'
            ? 'BDA रिपोर्ट के मान और वाइटल्स निकाल रहा है…'
            : 'Extracting lab markers and vitals with BDA…'
        )
        const startedAt = Date.now()
        pollTimerRef.current = window.setInterval(async () => {
          if (activeJobTokenRef.current !== token) {
            stopPolling()
            return
          }
          if (Date.now() - startedAt > 90_000) {
            stopPolling()
            void runUnlimitedOcrFallback(
              rec,
              token,
              undefined,
              'BDA extraction timed out.'
            )
            return
          }
          try {
            const statusRes = await ashApi.getExtractionStatus(startRes.jobId)
            if (activeJobTokenRef.current !== token) return
            if (statusRes.recordId && statusRes.recordId !== rec.id) {
              stopPolling()
              setExtracting(false)
              setExtractError('Received extraction result for a different record; ignored for safety.')
              return
            }
            if (statusRes.status === 'COMPLETED' && statusRes.extracted) {
              stopPolling()
              applyExtractedToForm(rec, {
                ...statusRes.extracted,
                memberId: statusRes.memberId || statusRes.extracted.memberId || rec.memberId,
              })
              setExtracting(false)
              setExtractStatusText('')
            } else if (statusRes.status === 'FAILED') {
              stopPolling()
              void runUnlimitedOcrFallback(
                rec,
                token,
                undefined,
                statusRes.error || 'BDA extraction failed for this file.'
              )
            }
          } catch (pollErr) {
            if (activeJobTokenRef.current !== token) return
            stopPolling()
            void runUnlimitedOcrFallback(
              rec,
              token,
              undefined,
              pollErr instanceof Error ? pollErr.message : 'BDA status check failed.'
            )
          }
        }, 3000)
      })
      .catch((err) => {
        if (activeJobTokenRef.current !== token) return
        const msg = err instanceof Error ? err.message : 'BDA endpoint unavailable.'
        void runUnlimitedOcrFallback(rec, token, undefined, msg)
      })
  }

  const closeReviewModal = () => {
    activeJobTokenRef.current += 1
    stopPolling()
    setExtracting(false)
    setExtractStatusText('')
    setExtractRecord(null)
  }

  const handleFileChange = (f: File | null) => {
    setUploadError('')
    if (!f) {
      setSelectedFile(null)
      return
    }
    const lowerType = (f.type || '').toLowerCase()
    const validByExt = /\.(pdf|png|jpe?g|webp)$/i.test(f.name)
    if (!ALLOWED_MIME_PREFIXES.includes(lowerType) && !validByExt) {
      setUploadError('Unsupported file type. Please choose a PDF, JPEG, PNG, or WebP file.')
      setSelectedFile(null)
      return
    }
    if (f.size > MAX_UPLOAD_BYTES) {
      setUploadError('File is larger than 15 MB. Please upload a smaller PDF or compressed photo.')
      setSelectedFile(null)
      return
    }
    setSelectedFile(f)
    setFileName(f.name)
    if (newCategory === 'Lab Report' || newCategory === 'Prescription') {
      setUploadMode(ashApi.isEnabled() ? 'scan' : 'store')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setUploadError('')

    let s3Key: string | undefined
    let fileUrl: string | undefined
    const targetMemberId = memberId || members[0]?.id || ''
    if (!targetMemberId) {
      setUploadError('Please add a family member first.')
      return
    }

    if (selectedFile) {
      if (ashApi.isEnabled()) {
        setUploading(true)
        try {
          const uploaded = await ashApi.uploadFileToS3(selectedFile, 'records', targetMemberId)
          s3Key = uploaded.key
          fileUrl = uploaded.viewUrl
        } catch (err) {
          setUploading(false)
          setUploadError(
            err instanceof Error
              ? `S3 upload failed: ${err.message}. Please retry.`
              : 'File upload to AWS S3 failed. Please retry.'
          )
          return
        } finally {
          setUploading(false)
        }
      } else {
        fileUrl = URL.createObjectURL(selectedFile)
      }
    }

    const newRecord: MedicalRecord = {
      id: uid('rec'),
      memberId: targetMemberId,
      title: title.trim(),
      category: newCategory,
      date,
      provider: provider.trim() || 'Diagnostic Lab',
      fileName:
        selectedFile?.name ||
        fileName.trim() ||
        `${title.toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileUrl,
      s3Key,
      summary:
        summary.trim() ||
        (ashApi.isEnabled()
          ? s3Key
            ? 'Uploaded to AWS S3.'
            : 'Saved record metadata.'
          : 'Uploaded locally.'),
      scanStatus: 'none',
    }

    onAddRecord(newRecord)
    if (selectedFile) {
      fileCacheRef.current.set(newRecord.id, selectedFile)
    }
    setExpandedId(newRecord.id)

    const shouldScanAfterSave = Boolean(selectedFile && uploadMode === 'scan')

    setTitle('')
    setProvider('')
    setSummary('')
    setFileName('')
    setSelectedFile(null)
    setUploadMode('store')
    setUploadError('')
    setOpenAdd(false)

    if (shouldScanAfterSave) {
      openReviewModal(newRecord, true)
    }
  }

  const handleApplyPastedJson = () => {
    if (!extractRecord || !pasteJsonText.trim()) return
    try {
      const parsed = JSON.parse(pasteJsonText)
      applyExtractedToForm(extractRecord, parsed)
      setExtractError('')
      setShowJsonTools(false)
      setPasteJsonText('')
    } catch {
      setExtractError('Invalid JSON pasted. Please check formatting and try again.')
    }
  }

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(lastRawJson)
      setJsonCopied(true)
      window.setTimeout(() => setJsonCopied(false), 1800)
    } catch {
      setExtractError('Could not copy to clipboard.')
    }
  }

  const handleAddMarkerRow = () => {
    setEditMarkers((prev) => [
      ...prev,
      { name: '', value: 0, unit: 'mg/dL', normalRange: '', status: 'normal' },
    ])
  }

  const handleUpdateMarkerRow = (idx: number, patch: Partial<LabMarker>) => {
    setEditMarkers((prev) => prev.map((mk, i) => (i === idx ? { ...mk, ...patch } : mk)))
  }

  const handleRemoveMarkerRow = (idx: number) => {
    setEditMarkers((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleConfirmExtraction = (e: React.FormEvent) => {
    e.preventDefault()
    if (!extractRecord) return
    const targetMemberId = editMemberId || extractRecord.memberId
    const cleanMarkers = editMarkers
      .map((mk) => ({
        ...mk,
        name: mk.name.trim(),
        value: Number(mk.value),
        unit: mk.unit.trim(),
        normalRange: mk.normalRange.trim(),
      }))
      .filter((mk) => mk.name.length > 0 && Number.isFinite(mk.value))

    const hasAnyData =
      cleanMarkers.length > 0 ||
      Boolean(editSummary.trim() && editSummary.trim() !== extractRecord.summary)

    onUpdateRecord?.(extractRecord.id, {
      memberId: targetMemberId,
      category: editCategory,
      provider: editProvider.trim() || extractRecord.provider,
      date: editDate || extractRecord.date,
      summary: editSummary.trim() || extractRecord.summary,
      markers: cleanMarkers,
      scanStatus: extractSource || hasAnyData ? 'scanned' : extractRecord.scanStatus || 'none',
      extractedAt: new Date().toISOString(),
    })

    const hasVital =
      saveVitals && (editSystolic || editDiastolic || editSugar || editHeartRate || editWeight)
    if (hasVital && onAddVital) {
      const point: VitalPoint = {
        date: formatMonthDay(editDate || extractRecord.date, language),
        ...(editSystolic ? { systolic: Number(editSystolic) } : {}),
        ...(editDiastolic ? { diastolic: Number(editDiastolic) } : {}),
        ...(editSugar ? { sugar: Number(editSugar) } : {}),
        ...(editHeartRate ? { heartRate: Number(editHeartRate) } : {}),
        ...(editWeight ? { weight: Number(editWeight) } : {}),
      }
      onAddVital(targetMemberId, point)
    }

    if (onAddAllergy) {
      const year = Number((editDate || new Date().toISOString()).slice(0, 4)) || new Date().getFullYear()
      for (const a of allergyHints.filter((h) => h.selected)) {
        onAddAllergy({
          id: uid('alg'),
          memberId: targetMemberId,
          allergen: a.allergen,
          type: a.type || 'Medicine',
          severity: a.severity || 'Moderate',
          reaction: a.reaction || `Noted on ${extractRecord.title}`,
          diagnosedYear: year,
        })
      }
    }

    if (onAddMedicine) {
      for (const m of medicineHints.filter((h) => h.selected)) {
        onAddMedicine({
          id: uid('med'),
          memberId: targetMemberId,
          name: m.name,
          dosage: m.dosage || 'As prescribed',
          frequency: m.frequency || 'Once daily',
          times: ['Morning'],
          withFood: true,
          prescribedBy: editProvider.trim() || 'Doctor',
          purpose: m.purpose || `Extracted from ${extractRecord.title}`,
          refillsLeft: 1,
          daysLeft: 30,
          takenToday: false,
          alexaAlert: false,
          smsAlert: false,
          active: true,
        })
      }
    }

    closeReviewModal()
  }

  const matchedPatient = matchMemberByPatientName(detectedPatientName, members)
  const patientMismatch =
    Boolean(detectedPatientName) &&
    Boolean(matchedPatient) &&
    matchedPatient!.id !== editMemberId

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
            setDate(new Date().toISOString().slice(0, 10))
            setUploadError('')
            setUploadMode('store')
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
            const flaggedCount = (rec.markers || []).filter(
              (mk) => mk.status === 'high' || mk.status === 'low' || mk.status === 'borderline'
            ).length
            const markerCount = rec.markers?.length || 0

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
                        {flaggedCount > 0 ? (
                          <Badge tone="urgent">{flaggedCount} flagged</Badge>
                        ) : markerCount > 0 ? (
                          <Badge tone="olive">{markerCount} markers</Badge>
                        ) : rec.scanStatus === 'failed' ? (
                          <Badge tone="neutral">Scan failed</Badge>
                        ) : rec.s3Key ? (
                          <Badge tone="neutral">Not scanned</Badge>
                        ) : null}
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
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {onUpdateRecord && (
                          <>
                            {rec.s3Key && ashApi.isEnabled() && (
                              <button
                                type="button"
                                onClick={() => openReviewModal(rec, true)}
                                className="g2-control inline-flex h-8 items-center gap-1.5 bg-[var(--color-accent)] px-3 text-[12.5px] font-medium text-[var(--color-on-accent)] hover:opacity-90 cursor-pointer"
                              >
                                <ScanText className="h-3.5 w-3.5" />
                                {markerCount > 0
                                  ? language === 'hi'
                                    ? 'फिर से स्कैन'
                                    : 'Re-scan with BDA'
                                  : language === 'hi'
                                  ? 'BDA से पढ़ें'
                                  : 'Scan with BDA'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openReviewModal(rec, false)}
                              className="g2-control inline-flex h-8 items-center gap-1.5 bg-[var(--color-control-bg)] px-3 text-[12.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-control-hover)] cursor-pointer"
                            >
                              {language === 'hi' ? 'मार्कर जोड़ें' : markerCount > 0 ? 'Edit markers' : 'Add markers'}
                            </button>
                          </>
                        )}
                        {(rec.fileUrl || rec.s3Key) && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (rec.s3Key && ashApi.isEnabled()) {
                                try {
                                  const { viewUrl } = await ashApi.getViewUrl(rec.s3Key)
                                  window.open(viewUrl, '_blank', 'noopener,noreferrer')
                                  return
                                } catch (err) {
                                  console.error('Failed to refresh S3 view URL:', err)
                                }
                              }
                              if (rec.fileUrl) {
                                window.open(rec.fileUrl, '_blank', 'noopener,noreferrer')
                              }
                            }}
                            className="g2-control inline-flex h-8 items-center gap-1.5 bg-[var(--color-control-bg)] px-3 text-[12.5px] font-medium text-[var(--color-text)] hover:bg-[var(--color-control-hover)] cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View file
                          </button>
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

      {/* Add Record Modal with Store-only vs Scan-with-BDA-and-store choice */}
      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title={t.addRecord}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {uploadError && (
            <div className="flex items-start gap-2 rounded-[12px] bg-[var(--color-urgent-soft)] px-3.5 py-2.5 text-[13px] text-[var(--color-urgent)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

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
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lipid Panel or Chest X-Ray"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as RecordCategory)}
              >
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
              <Input
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="Lab / Clinic name"
              />
            </Field>
            <Field label="Attach document (PDF / Image, max 15 MB)">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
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

          {/* Explicit user choice: Store only vs Scan with BDA & store */}
          {selectedFile && (
            <div className="grid gap-2">
              <span className="text-[12px] font-medium text-[var(--color-muted-text)]">
                {language === 'hi' ? 'अपलोड विकल्प' : 'After uploading file'}
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setUploadMode('store')}
                  className={`flex flex-col items-start gap-0.5 rounded-[14px] border p-3 text-left cursor-pointer transition-colors ${
                    uploadMode === 'store'
                      ? 'border-[var(--color-text)] bg-[var(--color-surface)]'
                      : 'border-[var(--color-border)] bg-transparent hover:bg-[var(--color-control-bg)]'
                  }`}
                >
                  <span className="text-[13px] font-medium text-[var(--color-text)]">
                    {language === 'hi' ? 'सिर्फ सुरक्षित रखें' : 'Store only (no scan)'}
                  </span>
                  <span className="text-[12px] text-[var(--color-muted-text)]">
                    Saves file to S3. You can scan later anytime.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('scan')}
                  className={`flex flex-col items-start gap-0.5 rounded-[14px] border p-3 text-left cursor-pointer transition-colors ${
                    uploadMode === 'scan'
                      ? 'border-[var(--color-text)] bg-[var(--color-surface)]'
                      : 'border-[var(--color-border)] bg-transparent hover:bg-[var(--color-control-bg)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-text)]">
                    <ScanText className="h-3.5 w-3.5" />
                    {language === 'hi' ? 'BDA से स्कैन कर सहेजें' : 'Scan with BDA & store'}
                  </span>
                  <span className="text-[12px] text-[var(--color-muted-text)]">
                    Extracts lab markers & vitals to review for graphs.
                  </span>
                </button>
              </div>
            </div>
          )}

          <Field label="Notes / summary">
            <Textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Key findings or doctor remarks..."
            />
          </Field>

          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" type="button" onClick={() => setOpenAdd(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit" disabled={uploading}>
              {uploading
                ? 'Uploading…'
                : selectedFile && uploadMode === 'scan'
                ? 'Upload, scan & review'
                : t.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* BDA Extraction & Marker Review Modal */}
      <Modal
        open={Boolean(extractRecord)}
        onClose={closeReviewModal}
        title={
          extractRecord
            ? `${language === 'hi' ? 'रिपोर्ट विश्लेषण' : 'Extract & review'}: ${extractRecord.title}`
            : 'Extract & review'
        }
        subtitle={
          extractSource
            ? `Extracted via ${extractSource} — review member & values before saving to graphs.`
            : language === 'hi'
            ? 'Amazon Bedrock Data Automation से निकले मान जाँचें और सही सदस्य के ग्राफ में सहेजें।'
            : 'Verify the assigned family member and extracted values before saving to graphs.'
        }
        wide
      >
        {extracting ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--color-text)]" />
            <p className="text-[14px] font-medium text-[var(--color-text)]">{extractStatusText}</p>
            <p className="max-w-[44ch] text-[12.5px] text-[var(--color-muted-text)]">
              Multi-page PDFs typically take 10–30 seconds via AWS Bedrock Data Automation.
            </p>
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={() => {
                activeJobTokenRef.current += 1
                stopPolling()
                setExtracting(false)
                setExtractStatusText('')
              }}
              className="mt-2"
            >
              Skip scan & edit manually
            </Button>
          </div>
        ) : (
          <form onSubmit={handleConfirmExtraction} className="grid gap-4">
            {extractError && (
              <div className="flex items-start gap-2.5 rounded-[14px] bg-[var(--color-control-bg)] px-4 py-3 text-[13px] text-[var(--color-text)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-urgent)]" />
                <span>{extractError}</span>
              </div>
            )}

            {/* Patient name mismatch detector */}
            {patientMismatch && matchedPatient && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--color-urgent-soft)] px-4 py-3 text-[13px] text-[var(--color-urgent)]">
                <span>
                  Report mentions patient <strong>{detectedPatientName}</strong>, but is currently assigned to{' '}
                  <strong>{getMember(editMemberId)?.name}</strong>.
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => setEditMemberId(matchedPatient.id)}
                >
                  Switch to {matchedPatient.name}
                </Button>
              </div>
            )}

            {extractWarnings.length > 0 && (
              <div className="rounded-[12px] bg-[var(--color-control-bg)] px-4 py-2.5 text-[12.5px] text-[var(--color-muted-text)]">
                {extractWarnings.join(' · ')}
              </div>
            )}

            {/* Member assignment (always visible so JSON saves to the right user) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Save record & graphs for">
                <Select
                  value={editMemberId}
                  onChange={(e) => setEditMemberId(e.target.value)}
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {language === 'hi' ? m.nameHi : m.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Category">
                <Select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as RecordCategory)}
                >
                  <option value="Lab Report">Lab Report</option>
                  <option value="Prescription">Prescription</option>
                  <option value="Imaging">Imaging</option>
                  <option value="Vaccination">Vaccination</option>
                  <option value="Vet Record">Vet Record</option>
                </Select>
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t.provider}>
                <Input
                  value={editProvider}
                  onChange={(e) => setEditProvider(e.target.value)}
                  placeholder="Lab / Clinic name"
                />
              </Field>
              <Field label="Report date">
                <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
              </Field>
            </div>

            <Field label="Summary">
              <Textarea
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                placeholder="Key findings extracted from the report…"
              />
            </Field>

            {/* Optional vitals extracted from the report */}
            {onAddVital && (
              <div className="grid gap-3 rounded-[16px] bg-[var(--color-control-bg)] p-4">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--color-text)]">
                  <input
                    type="checkbox"
                    checked={saveVitals}
                    onChange={(e) => setSaveVitals(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {language === 'hi'
                    ? 'इन वाइटल मानों को Vitals trend ग्राफ में भी सहेजें'
                    : `Also save vitals to ${getMember(editMemberId)?.name || 'member'}'s Vitals trend graph`}
                </label>
                {saveVitals && (
                  <div className="grid gap-3 sm:grid-cols-5">
                    <Field label="Systolic">
                      <Input
                        type="number"
                        placeholder="120"
                        value={editSystolic}
                        onChange={(e) => setEditSystolic(e.target.value)}
                      />
                    </Field>
                    <Field label="Diastolic">
                      <Input
                        type="number"
                        placeholder="80"
                        value={editDiastolic}
                        onChange={(e) => setEditDiastolic(e.target.value)}
                      />
                    </Field>
                    <Field label="Sugar">
                      <Input
                        type="number"
                        placeholder="95"
                        value={editSugar}
                        onChange={(e) => setEditSugar(e.target.value)}
                      />
                    </Field>
                    <Field label="HR (bpm)">
                      <Input
                        type="number"
                        placeholder="72"
                        value={editHeartRate}
                        onChange={(e) => setEditHeartRate(e.target.value)}
                      />
                    </Field>
                    <Field label="Weight (kg)">
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="65"
                        value={editWeight}
                        onChange={(e) => setEditWeight(e.target.value)}
                      />
                    </Field>
                  </div>
                )}
              </div>
            )}

            {/* Detected Allergies from report/prescription */}
            {onAddAllergy && allergyHints.length > 0 && (
              <div className="grid gap-2 rounded-[16px] bg-[var(--color-control-bg)] p-4">
                <span className="text-[13px] font-medium text-[var(--color-text)]">
                  Detected allergies ({allergyHints.length})
                </span>
                {allergyHints.map((hint, idx) => (
                  <label
                    key={`${hint.allergen}-${idx}`}
                    className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--color-text)]"
                  >
                    <input
                      type="checkbox"
                      checked={hint.selected}
                      onChange={(e) =>
                        setAllergyHints((prev) =>
                          prev.map((h, i) => (i === idx ? { ...h, selected: e.target.checked } : h))
                        )
                      }
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <span>
                      <strong>{hint.allergen}</strong> · {hint.severity || 'Moderate'} ({hint.type || 'Medicine'})
                    </span>
                  </label>
                ))}
              </div>
            )}

            {/* Detected Medications from prescription */}
            {onAddMedicine && medicineHints.length > 0 && (
              <div className="grid gap-2 rounded-[16px] bg-[var(--color-control-bg)] p-4">
                <span className="text-[13px] font-medium text-[var(--color-text)]">
                  Detected medicines ({medicineHints.length})
                </span>
                {medicineHints.map((hint, idx) => (
                  <label
                    key={`${hint.name}-${idx}`}
                    className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--color-text)]"
                  >
                    <input
                      type="checkbox"
                      checked={hint.selected}
                      onChange={(e) =>
                        setMedicineHints((prev) =>
                          prev.map((h, i) => (i === idx ? { ...h, selected: e.target.checked } : h))
                        )
                      }
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <span>
                      <strong>{hint.name}</strong>
                      {hint.dosage ? ` · ${hint.dosage}` : ''}
                      {hint.frequency ? ` · ${hint.frequency}` : ''}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {/* Extracted Lab Markers */}
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--color-text)]">
                  {language === 'hi' ? 'लैब बायोमार्कर' : 'Lab biomarkers'} ({editMarkers.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={() => setShowJsonTools((v) => !v)}
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    JSON tools
                  </Button>
                  <Button variant="secondary" size="sm" type="button" onClick={handleAddMarkerRow}>
                    <Plus className="h-3.5 w-3.5" />
                    Add marker
                  </Button>
                </div>
              </div>

              {showJsonTools && (
                <div className="grid gap-2 rounded-[14px] bg-[var(--color-control-bg)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--color-muted-text)]">
                      Paste BDA JSON response to auto-fill all fields above
                    </span>
                    <Button variant="secondary" size="sm" type="button" onClick={handleCopyJson}>
                      <Copy className="h-3.5 w-3.5" />
                      {jsonCopied ? 'Copied' : 'Copy current'}
                    </Button>
                  </div>
                  <Textarea
                    value={pasteJsonText}
                    onChange={(e) => setPasteJsonText(e.target.value)}
                    placeholder='{"provider":"Dr Lal PathLabs","date":"2026-12-19","vitals":{"sugar":108},"markers":[{"name":"LDL","value":112,"unit":"mg/dL","normalRange":"< 100","status":"high"}]}'
                    className="font-mono text-[12px]"
                  />
                  <div className="flex justify-end">
                    <Button variant="primary" size="sm" type="button" onClick={handleApplyPastedJson}>
                      Apply JSON to form
                    </Button>
                  </div>
                </div>
              )}

              {editMarkers.length === 0 ? (
                <p className="rounded-[12px] bg-[var(--color-control-bg)] px-4 py-3 text-[13px] text-[var(--color-muted-text)]">
                  No biomarkers added yet. Click &ldquo;Add marker&rdquo; or paste BDA JSON above.
                </p>
              ) : (
                <div className="grid gap-2">
                  {editMarkers.map((mk, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-2 gap-2 rounded-[14px] bg-[var(--color-control-bg)] p-3 sm:grid-cols-[1.4fr_0.75fr_0.75fr_1fr_0.85fr_auto] sm:items-center"
                    >
                      <Input
                        aria-label="Marker name"
                        placeholder="e.g. LDL, HbA1c"
                        value={mk.name}
                        onChange={(e) => handleUpdateMarkerRow(idx, { name: e.target.value })}
                      />
                      <Input
                        aria-label="Marker value"
                        type="number"
                        step="any"
                        placeholder="Value"
                        value={Number.isNaN(mk.value) ? '' : mk.value}
                        onChange={(e) =>
                          handleUpdateMarkerRow(idx, { value: parseFloat(e.target.value) || 0 })
                        }
                      />
                      <Input
                        aria-label="Unit"
                        placeholder="mg/dL"
                        value={mk.unit}
                        onChange={(e) => handleUpdateMarkerRow(idx, { unit: e.target.value })}
                      />
                      <Input
                        aria-label="Normal range"
                        placeholder="< 100"
                        value={mk.normalRange}
                        onChange={(e) => handleUpdateMarkerRow(idx, { normalRange: e.target.value })}
                      />
                      <Select
                        aria-label="Status"
                        value={mk.status}
                        onChange={(e) =>
                          handleUpdateMarkerRow(idx, {
                            status: e.target.value as LabMarker['status'],
                          })
                        }
                      >
                        <option value="normal">normal</option>
                        <option value="borderline">borderline</option>
                        <option value="high">high</option>
                        <option value="low">low</option>
                      </Select>
                      <button
                        type="button"
                        onClick={() => handleRemoveMarkerRow(idx)}
                        aria-label="Remove marker"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer justify-self-end"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fallbackFileInputRef}
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f && extractRecord) {
                      fileCacheRef.current.set(extractRecord.id, f)
                      stopPolling()
                      const token = activeJobTokenRef.current + 1
                      activeJobTokenRef.current = token
                      void runUnlimitedOcrFallback(extractRecord, token, f)
                    }
                    e.target.value = ''
                  }}
                />
                {extractRecord && (
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={() => {
                      if (!extractRecord) return
                      if (fileCacheRef.current.has(extractRecord.id) || extractRecord.s3Key) {
                        stopPolling()
                        const token = activeJobTokenRef.current + 1
                        activeJobTokenRef.current = token
                        void runUnlimitedOcrFallback(extractRecord, token)
                      } else {
                        fallbackFileInputRef.current?.click()
                      }
                    }}
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Scan with Unlimited-OCR
                  </Button>
                )}
                {extractRecord?.s3Key && ashApi.isEnabled() && (
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={() => openReviewModal(extractRecord, true)}
                  >
                    <ScanText className="h-3.5 w-3.5" />
                    Retry BDA scan
                  </Button>
                )}
                {extractRecord && !fileCacheRef.current.has(extractRecord.id) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => fallbackFileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Pick file
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" type="button" onClick={closeReviewModal}>
                  {t.cancel}
                </Button>
                <Button variant="primary" type="submit">
                  <Check className="h-4 w-4" />
                  {language === 'hi' ? 'ग्राफ में सहेजें' : 'Confirm & save to graphs'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
