"""
Deterministic medical lab report & prescription parser for the local
Baidu PaddleOCR fallback service.

Turns raw OCR / PDF text into the exact JSON schema expected by the
Ashwini Kumar Shivir frontend (`ExtractedLabData` in frontend/src/services/api.ts).
"""

from __future__ import annotations

import re
from typing import Any

# Ordered from most specific to most general to avoid partial matches
MARKER_RULES: list[tuple[str, list[str], str, str]] = [
    ("LDL", [r"LDL\s*Cholesterol(?:\s*\(LDL-?C\))?", r"\bLDL-?C\b", r"\bLDL\b"], "mg/dL", "< 100"),
    ("HDL", [r"HDL\s*Cholesterol", r"\bHDL-?C\b", r"\bHDL\b"], "mg/dL", "> 40"),
    ("Total Cholesterol", [r"Total\s*Cholesterol"], "mg/dL", "< 200"),
    ("Triglycerides", [r"Triglycerides?"], "mg/dL", "< 150"),
    ("HbA1c", [r"\bHbA1c\b(?:\s*\([^)]*\))?", r"Glycated\s*Hemoglobin"], "%", "< 5.7"),
    ("Vitamin D", [r"25-?OH\s*Vitamin\s*D(?:\s*\([^)]*\))?", r"Vitamin\s*D\s*(?:\(25-?OH\)|Total)?", r"\bVit\.?\s*D\b"], "ng/mL", "30 - 100"),
    ("Hemoglobin", [r"\bHemoglobin(?:\s*\(Hb\))?", r"\bHaemoglobin\b"], "g/dL", "12.0 - 15.5"),
    ("TSH", [r"\bTSH\b(?:\s*\([^)]*\))?", r"Thyroid\s*Stimulating\s*Hormone"], "mIU/L", "0.4 - 4.0"),
    ("Creatinine", [r"(?:Serum\s*)?Creatinine"], "mg/dL", "0.6 - 1.1"),
    ("Ferritin", [r"(?:Serum\s*)?Ferritin"], "ng/mL", "15 - 150"),
    ("Fasting Glucose", [r"Fasting\s*(?:Blood\s*)?(?:Glucose|Sugar)(?:\s*\(?FBS\)?)?", r"\bFBS\b"], "mg/dL", "70 - 99"),
    ("Vitamin B12", [r"Vitamin\s*B-?12", r"\bVit\.?\s*B12\b"], "pg/mL", "200 - 900"),
    ("Uric Acid", [r"Uric\s*Acid"], "mg/dL", "3.5 - 7.2"),
    ("WBC", [r"\bWBC(?:\s*Count)?\b", r"Total\s*Leukocyte\s*Count"], "cells/uL", "4000 - 11000"),
    ("Platelets", [r"Platelets?(?:\s*Count)?"], "lakh/uL", "1.5 - 4.5"),
]

VALID_STATUSES = {"normal", "borderline", "high", "low"}


def _normalize_date(raw: str | None) -> str | None:
    if not raw:
        return None
    s = raw.strip()
    m_iso = re.search(r"(\d{4})-(\d{2})-(\d{2})", s)
    if m_iso:
        return m_iso.group(0)
    m_dmy = re.search(r"(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})", s)
    if m_dmy:
        dd, mm, yyyy = m_dmy.groups()
        if 1 <= int(mm) <= 12 and 1 <= int(dd) <= 31:
            return f"{yyyy}-{mm.zfill(2)}-{dd.zfill(2)}"
    return None


def _infer_status(value: float, normal_range: str) -> str:
    r = normal_range.replace(",", "").strip()
    if not r:
        return "normal"
    m_range = re.search(r"(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)", r, re.I)
    if m_range:
        lo, hi = float(m_range.group(1)), float(m_range.group(2))
        if value < lo:
            return "low"
        if value > hi:
            return "high"
        return "normal"
    m_lt = re.search(r"(?:<|≤|below|less than)\s*(\d+(?:\.\d+)?)", r, re.I)
    if m_lt:
        return "high" if value > float(m_lt.group(1)) else "normal"
    m_gt = re.search(r"(?:>|≥|above|greater than)\s*(\d+(?:\.\d+)?)", r, re.I)
    if m_gt:
        return "low" if value < float(m_gt.group(1)) else "normal"
    return "normal"


def _detect_category(text: str) -> str:
    lower = text.lower()
    if re.search(r"\b(x-?ray|mri|ct\s*scan|ultrasound|sonography|radiology)\b", lower):
        if not re.search(r"\b(ldl|hdl|hba1c|hemoglobin|cholesterol|tsh)\b", lower):
            return "Imaging"
    if re.search(r"\b(vaccin|immuniz|dose\s*\d)\b", lower) and not re.search(r"\blipid|hba1c\b", lower):
        return "Vaccination"
    if re.search(r"\b(veterinary|vet\s*clinic|canine|feline|breed)\b", lower):
        return "Vet Record"
    if re.search(r"\b(rx\b|prescription)\b", lower) and not re.search(r"\b(ldl|hdl|hba1c|reference\s*range)\b", lower):
        return "Prescription"
    return "Lab Report"


def _extract_provider(lines: list[str]) -> str | None:
    for line in lines[:5]:
        cleaned = line.strip()
        if len(cleaned) >= 4 and re.search(r"(lab|path|hospital|clinic|diagnostic|medical|health|centre|center)", cleaned, re.I):
            return cleaned[:120]
    return lines[0].strip()[:120] if lines else None


def _extract_patient_name(text: str) -> str | None:
    m = re.search(r"Patient\s*Name\s*[:\-]\s*([A-Za-z][A-Za-z.\s]{1,60})", text, re.I)
    if not m:
        return None
    name = m.group(1).strip()
    # Trim trailing metadata if OCR merged two columns onto one line
    name = re.split(r"\s{2,}|\bReport\s*Date\b|\bAge\b|\bDate\b|\bSample\b", name, maxsplit=1, flags=re.I)[0].strip()
    return name or None


def _extract_date(text: str) -> str | None:
    m = re.search(r"(?:Report\s*Date|Date|Collected\s*On)\s*[:\-]\s*(\d{1,4}[\/\-]\d{1,2}[\/\-]\d{2,4})", text, re.I)
    if m:
        d = _normalize_date(m.group(1))
        if d:
            return d
    m_any = re.search(r"\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})\b", text)
    return _normalize_date(m_any.group(1)) if m_any else None


def _extract_vitals(text: str, date: str | None) -> dict[str, Any]:
    vitals: dict[str, Any] = {}

    m_bp = re.search(r"(?:Blood\s*Pressure|\bBP\b)[^0-9]{0,20}(\d{2,3})\s*/\s*(\d{2,3})", text, re.I)
    if m_bp:
        sys_v, dia_v = int(m_bp.group(1)), int(m_bp.group(2))
        if 40 <= sys_v <= 300 and 30 <= dia_v <= 200:
            vitals["systolic"] = sys_v
            vitals["diastolic"] = dia_v

    m_sugar = re.search(r"(?:Fasting\s*(?:Blood\s*)?(?:Sugar|Glucose)|\bFBS\b)[^0-9]{0,24}(\d{2,3}(?:\.\d+)?)", text, re.I)
    if m_sugar:
        sv = float(m_sugar.group(1))
        if 20 <= sv <= 1000:
            vitals["sugar"] = int(sv) if sv.is_integer() else sv

    m_hr = re.search(r"(?:Pulse(?:\s*/\s*Heart\s*Rate)?|Heart\s*Rate|\bHR\b)[^0-9]{0,16}(\d{2,3})\s*(?:bpm)?", text, re.I)
    if m_hr:
        hr = int(m_hr.group(1))
        if 25 <= hr <= 260:
            vitals["heartRate"] = hr

    m_wt = re.search(r"(?:Body\s*)?Weight[^0-9]{0,16}(\d{1,3}(?:\.\d+)?)\s*kg", text, re.I)
    if m_wt:
        wt = float(m_wt.group(1))
        if 0.5 <= wt <= 400:
            vitals["weight"] = wt

    if vitals and date:
        vitals["date"] = date
    return vitals


def _extract_markers(lines: list[str]) -> list[dict[str, Any]]:
    seen: set[str] = set()
    markers: list[dict[str, Any]] = []

    for line in lines:
        for std_name, patterns, default_unit, default_range in MARKER_RULES:
            if std_name.lower() in seen:
                continue
            matched_end = None
            for pat in patterns:
                m = re.search(pat, line, re.I)
                if m:
                    matched_end = m.end()
                    break
            if matched_end is None:
                continue

            tail = line[matched_end:]
            # Ignore summary prose sentences that mention numbers inline without clean parameter layout
            if re.search(r"\b(elevated|normal\s+reference|follow\s+up|advice)\b", line, re.I):
                continue

            m_val = re.search(r"[:\s|]+(\d+(?:\.\d+)?)\s*(mg/dL|g/dL|ng/mL|pg/mL|mIU/L|%|cells/uL|lakh/uL)?", tail, re.I)
            if not m_val:
                continue

            val = float(m_val.group(1))
            unit = (m_val.group(2) or default_unit).strip()

            m_ref = re.search(r"((?:<|<=|>|>=|≤|≥)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?)", tail[m_val.end():], re.I)
            normal_range = m_ref.group(1).strip() if m_ref else default_range

            m_status = re.search(r"\b(HIGH|LOW|BORDERLINE|NORMAL)\b", tail, re.I)
            status = m_status.group(1).lower() if m_status else _infer_status(val, normal_range)
            if status not in VALID_STATUSES:
                status = "normal"

            seen.add(std_name.lower())
            markers.append(
                {
                    "name": std_name,
                    "value": int(val) if val.is_integer() else val,
                    "unit": unit,
                    "normalRange": normal_range,
                    "status": status,
                }
            )
            break

    return markers


def _extract_allergies(lines: list[str]) -> list[dict[str, Any]]:
    allergies: list[dict[str, Any]] = []
    in_section = False
    for line in lines:
        if re.search(r"Known\s*Allerg|Allergies", line, re.I):
            in_section = True
            continue
        if in_section:
            if re.search(r"^(Current|Medications|Clinical|Impression|Summary|Biomarker)", line, re.I):
                break
            cleaned = re.sub(r"^[-•*]\s*", "", line).strip()
            if not cleaned:
                continue
            m_name = re.match(r"([A-Za-z][A-Za-z\s]{1,40})", cleaned)
            if not m_name:
                continue
            allergen = m_name.group(1).strip()
            sev_m = re.search(r"Severity\s*[:\-]\s*(Mild|Moderate|Severe)", cleaned, re.I)
            rx_m = re.search(r"Reaction\s*[:\-]\s*([^|]+)", cleaned, re.I)
            atype = "Food" if re.search(r"food|peanut|milk|gluten|nut", cleaned, re.I) else "Medicine"
            allergies.append(
                {
                    "allergen": allergen,
                    "type": atype,
                    "severity": sev_m.group(1).capitalize() if sev_m else "Moderate",
                    "reaction": rx_m.group(1).strip() if rx_m else None,
                }
            )
    return allergies


def _extract_medications(lines: list[str]) -> list[dict[str, Any]]:
    meds: list[dict[str, Any]] = []
    in_section = False
    for line in lines:
        if re.search(r"(Current\s*/\s*Advised\s*Medications|Medications|Prescribed)", line, re.I):
            in_section = True
            continue
        if in_section:
            if re.search(r"^(Clinical|Impression|Summary|Notes|SYNTHETIC)", line, re.I):
                break
            cleaned = re.sub(r"^[-•*]\s*", "", line).strip()
            if not cleaned:
                continue
            parts = [p.strip() for p in cleaned.split("|")]
            name = parts[0]
            if not name or len(name) < 2:
                continue
            dosage_m = re.search(r"Dosage\s*[:\-]\s*([^|]+)", cleaned, re.I)
            freq_m = re.search(r"Frequency\s*[:\-]\s*([^|]+)", cleaned, re.I)
            purp_m = re.search(r"Purpose\s*[:\-]\s*([^|]+)", cleaned, re.I)
            meds.append(
                {
                    "name": name[:80],
                    "dosage": dosage_m.group(1).strip()[:40] if dosage_m else None,
                    "frequency": freq_m.group(1).strip()[:60] if freq_m else None,
                    "purpose": purp_m.group(1).strip()[:120] if purp_m else None,
                }
            )
    return meds


def _extract_summary(lines: list[str], markers: list[dict[str, Any]]) -> str:
    in_sum = False
    buf: list[str] = []
    for line in lines:
        if re.search(r"Clinical\s*Summary|Impression", line, re.I):
            in_sum = True
            continue
        if in_sum:
            if re.search(r"^SYNTHETIC\s+SAMPLE", line, re.I):
                break
            if line.strip():
                buf.append(line.strip())
    if buf:
        return " ".join(buf)[:600]
    if markers:
        flagged = [f"{m['name']} ({m['value']} {m['unit']}, {m['status']})" for m in markers if m["status"] != "normal"]
        if flagged:
            return f"Extracted {len(markers)} markers. Flagged: {', '.join(flagged[:5])}."
        return f"Extracted {len(markers)} markers; all within reference limits."
    return "Text extracted locally. Review details before saving."


def parse_medical_report_text(
    text: str,
    member_id: str | None = None,
    source_label: str = "Baidu PaddleOCR (Local Fallback)",
) -> dict[str, Any]:
    raw_lines = [ln.strip() for ln in (text or "").splitlines() if ln.strip()]
    provider = _extract_provider(raw_lines)
    patient_name = _extract_patient_name(text)
    report_date = _extract_date(text)
    category = _detect_category(text)
    vitals = _extract_vitals(text, report_date)
    markers = _extract_markers(raw_lines)
    allergies = _extract_allergies(raw_lines)
    medications = _extract_medications(raw_lines)
    summary = _extract_summary(raw_lines, markers)

    warnings: list[str] = []
    if not markers and not vitals and not medications:
        warnings.append("No numeric lab markers or vitals detected. Review text or enter values manually.")

    result: dict[str, Any] = {
        "category": category,
        "summary": summary,
        "markers": markers,
        "source": source_label,
    }
    if member_id:
        result["memberId"] = member_id
    if patient_name:
        result["patientName"] = patient_name
    if provider:
        result["provider"] = provider
    if report_date:
        result["date"] = report_date
    if vitals:
        result["vitals"] = vitals
    if allergies:
        result["detectedAllergies"] = allergies
    if medications:
        result["detectedMedications"] = medications
    if warnings:
        result["warnings"] = warnings
    return result
