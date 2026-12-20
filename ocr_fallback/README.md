# Baidu Unlimited-OCR Local Fallback

Runs **100% locally on your machine** (zero AWS dependency, zero changes to `backend/`).
Uses [`https://github.com/baidu/Unlimited-OCR`](https://github.com/baidu/Unlimited-OCR) (cloned to `ocr_fallback/Unlimited-OCR/`, gitignored so the repo stays lean).

Whenever **AWS Bedrock Data Automation (BDA)** fails or isn't enabled on a fresh AWS account, the frontend automatically falls back to this local server at `http://localhost:8787`.

## How it processes documents (in priority order)

1. **Digital PDFs (e.g., `sample_lab_report.pdf`):** Fast, exact text extraction via `pypdf` (`< 50ms`, works immediately without downloading multi-GB model weights).
2. **Scanned PDFs & Photos (via SGLang):** If a local Unlimited-OCR SGLang server is running on `http://127.0.0.1:10000`, sends page images there.
3. **Scanned PDFs & Photos (via Transformers GPU):** Loads `baidu/Unlimited-OCR-2` directly on your NVIDIA CUDA GPU (`model.infer` / `model.infer_multi`).

Every raw output is parsed by [`parser.py`](./parser.py) into the exact `ExtractedLabData` JSON schema (`patientName`, `provider`, `date`, `category`, `summary`, `vitals`, `markers[]`, `detectedAllergies[]`, `detectedMedications[]`, `warnings[]`).

## Quick Start (Windows PowerShell)

```powershell
cd ocr_fallback
.\start.ps1
```

To enable full **Unlimited-OCR 2 GPU vision parsing** for scanned PDFs/photos:

```powershell
.\ocr_fallback\.venv\Scripts\python.exe -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
.\ocr_fallback\.venv\Scripts\python.exe -m pip install transformers==4.52.1 huggingface-hub==0.36.0 tokenizers==0.21.4 addict==2.4.0 einops==0.8.2 easydict==1.13
```

## Optional Frontend Env Override

```env
VITE_OCR_FALLBACK_URL=http://localhost:8787
```
