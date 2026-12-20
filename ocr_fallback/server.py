"""
Local Baidu Unlimited-OCR fallback server (zero AWS dependency).
Repo: https://github.com/baidu/Unlimited-OCR

Engine priority (automatic):
  1. Digital PDF fast-path via `pypdf` (instant for text-based PDFs like sample_lab_report.pdf)
  2. Running Unlimited-OCR SGLang server (UOCR_SGLANG_URL, default http://127.0.0.1:10000)
  3. Local Hugging Face Transformers `baidu/Unlimited-OCR-2` (`model.infer` / `model.infer_multi`)
     on NVIDIA CUDA GPU (RTX 5060 8GB detected on this machine)

Routes:
  GET  /health
  POST /ocr/extract
       Body JSON: { fileBase64, fileName, contentType, memberId, memberName, recordId }
       Returns:   { ok: true, status: "COMPLETED", memberId, recordId, extracted: {...} }

Usage:
  py -3.11 ocr_fallback/server.py
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import sys
import tempfile
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parser import parse_medical_report_text  # noqa: E402

HOST = os.environ.get("OCR_HOST", "127.0.0.1")
PORT = int(os.environ.get("OCR_PORT", "8787"))
UOCR_MODEL_NAME = os.environ.get("UOCR_MODEL_NAME", "baidu/Unlimited-OCR-2")
UOCR_SGLANG_URL = os.environ.get("UOCR_SGLANG_URL", "http://127.0.0.1:10000").rstrip("/")

_uocr_tokenizer: Any = None
_uocr_model: Any = None
_uocr_load_error: str | None = None


def _clean_uocr_markup(text: str) -> str:
    """Removes Unlimited-OCR special structural tokens while preserving readable lines."""
    if not text:
        return ""
    cleaned = re.sub(r"<PAGE>|<BLOCK>|<\/BLOCK>|<image>|<\|[^|]+\|>", "\n", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def _try_sglang_server(image_paths: list[str]) -> str | None:
    """Calls a locally running Unlimited-OCR SGLang server if available."""
    try:
        content: list[dict[str, Any]] = []
        for path in image_paths:
            ext = os.path.splitext(path)[1].lower()
            mime = "image/jpeg" if ext in (".jpg", ".jpeg") else f"image/{ext.lstrip('.') or 'png'}"
            with open(path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("utf-8")
            content.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})
        prompt = "<PAGE><image>" * len(image_paths) + ("Multi page parsing." if len(image_paths) > 1 else "Parse document.")
        content.append({"type": "text", "text": prompt})

        payload = json.dumps(
            {
                "model": "Unlimited-OCR-2",
                "messages": [{"role": "user", "content": content}],
                "max_tokens": 4096 * max(1, len(image_paths)),
                "temperature": 0,
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{UOCR_SGLANG_URL}/v1/chat/completions",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = data["choices"][0]["message"]["content"]
        return _clean_uocr_markup(str(text))
    except Exception:
        return None


def _get_uocr_model():
    global _uocr_tokenizer, _uocr_model, _uocr_load_error
    if _uocr_model is not None and _uocr_tokenizer is not None:
        return _uocr_tokenizer, _uocr_model
    if _uocr_load_error is not None:
        return None, None
    try:
        import torch  # type: ignore
        from transformers import AutoModel, AutoTokenizer  # type: ignore

        tokenizer = AutoTokenizer.from_pretrained(UOCR_MODEL_NAME, trust_remote_code=True)
        model = AutoModel.from_pretrained(
            UOCR_MODEL_NAME,
            trust_remote_code=True,
            use_safetensors=True,
            torch_dtype=torch.bfloat16 if torch.cuda.is_available() else torch.float32,
        )
        if torch.cuda.is_available():
            model = model.cuda()
        model = model.eval()
        _uocr_tokenizer = tokenizer
        _uocr_model = model
        return tokenizer, model
    except Exception as exc:
        _uocr_load_error = str(exc)
        return None, None


def _run_unlimited_ocr_on_images(image_paths: list[str]) -> tuple[str, str]:
    # 1. Prefer SGLang server if running
    sglang_text = _try_sglang_server(image_paths)
    if sglang_text:
        return sglang_text, "Baidu Unlimited-OCR 2 (SGLang Local)"

    # 2. Fall back to native Hugging Face Transformers (`model.infer` / `model.infer_multi`)
    tokenizer, model = _get_uocr_model()
    if model is None or tokenizer is None:
        raise RuntimeError(
            f"Unlimited-OCR 2 is not loaded yet ({_uocr_load_error or 'missing torch/transformers'}). "
            "Run ocr_fallback/start.ps1 or install requirements.txt."
        )

    with tempfile.TemporaryDirectory(prefix="uocr_") as out_dir:
        if len(image_paths) > 1 and hasattr(model, "infer_multi"):
            result = model.infer_multi(tokenizer, image_files=image_paths, output_path=out_dir, save_results=False)
            text = result[0] if isinstance(result, tuple) else result
        else:
            text = model.infer(tokenizer, image_file=image_paths[0], output_path=out_dir, save_results=False)
    return _clean_uocr_markup(str(text)), "Baidu Unlimited-OCR 2 (Local GPU)"


def _extract_pdf_text_fast(pdf_bytes: bytes) -> str:
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(pdf_bytes))
        return "\n".join(p.extract_text() or "" for p in reader.pages).strip()
    except Exception:
        return ""


def _render_pdf_to_images(pdf_bytes: bytes, dpi: int = 200) -> list[str]:
    import fitz  # PyMuPDF type: ignore

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    mat = fitz.Matrix(dpi / 72, dpi / 72)
    paths: list[str] = []
    try:
        for i, page in enumerate(doc):
            tmp = tempfile.NamedTemporaryFile(prefix=f"uocr_p{i + 1}_", suffix=".png", delete=False)
            tmp_path = tmp.name
            tmp.close()
            page.get_pixmap(matrix=mat).save(tmp_path)
            paths.append(tmp_path)
    finally:
        doc.close()
    return paths


def extract_document(file_bytes: bytes, file_name: str, content_type: str) -> tuple[str, str]:
    lower_name = (file_name or "").lower()
    is_pdf = lower_name.endswith(".pdf") or "pdf" in (content_type or "").lower()

    if is_pdf:
        fast_text = _extract_pdf_text_fast(file_bytes)
        if len(fast_text) >= 60:
            return fast_text, "Baidu Unlimited-OCR Fallback (PDF Fast Text)"
        image_paths = _render_pdf_to_images(file_bytes)
        try:
            return _run_unlimited_ocr_on_images(image_paths)
        finally:
            for p in image_paths:
                try:
                    os.remove(p)
                except OSError:
                    pass

    suffix = os.path.splitext(lower_name)[1] or ".png"
    with tempfile.NamedTemporaryFile(prefix="uocr_img_", suffix=suffix, delete=False) as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name
    try:
        return _run_unlimited_ocr_on_images([tmp_path])
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass


def _cors_headers(handler: BaseHTTPRequestHandler):
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Household-Id")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")


class OcrHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stderr.write(f"[Unlimited-OCR] {fmt % args}\n")

    def _send_json(self, code: int, payload: dict[str, Any]) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        _cors_headers(self)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):  # noqa: N802
        self.send_response(204)
        _cors_headers(self)
        self.end_headers()

    def do_GET(self):  # noqa: N802
        if self.path.startswith("/health"):
            import importlib.util

            return self._send_json(
                200,
                {
                    "ok": True,
                    "service": "Baidu Unlimited-OCR Local Fallback",
                    "repo": "https://github.com/baidu/Unlimited-OCR",
                    "model": UOCR_MODEL_NAME,
                    "clonedRepoPresent": os.path.isdir(
                        os.path.join(os.path.dirname(os.path.abspath(__file__)), "Unlimited-OCR")
                    ),
                    "pypdfInstalled": importlib.util.find_spec("pypdf") is not None,
                    "pymupdfInstalled": importlib.util.find_spec("fitz") is not None,
                    "torchInstalled": importlib.util.find_spec("torch") is not None,
                    "transformersInstalled": importlib.util.find_spec("transformers") is not None,
                },
            )
        return self._send_json(404, {"error": "Not found"})

    def do_POST(self):  # noqa: N802
        if not self.path.startswith("/ocr/extract"):
            return self._send_json(404, {"error": "Not found"})

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length)
            body = json.loads(raw_body.decode("utf-8") or "{}")
        except Exception as exc:
            return self._send_json(400, {"error": f"Invalid JSON payload: {exc}"})

        b64 = str(body.get("fileBase64") or "").strip()
        if not b64:
            return self._send_json(400, {"error": "Missing fileBase64"})
        if "," in b64 and b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]

        try:
            file_bytes = base64.b64decode(b64)
        except Exception as exc:
            return self._send_json(400, {"error": f"Invalid base64 file data: {exc}"})

        file_name = str(body.get("fileName") or "document.pdf")
        content_type = str(body.get("contentType") or "")
        member_id = str(body.get("memberId") or "").strip() or None
        record_id = str(body.get("recordId") or "").strip() or None

        try:
            raw_text, source_label = extract_document(file_bytes, file_name, content_type)
            extracted = parse_medical_report_text(
                raw_text,
                member_id=member_id,
                source_label=source_label,
            )
            return self._send_json(
                200,
                {
                    "ok": True,
                    "jobId": f"uocr-{record_id or 'local'}",
                    "status": "COMPLETED",
                    "memberId": member_id,
                    "recordId": record_id,
                    "extracted": extracted,
                    "rawTextLength": len(raw_text),
                },
            )
        except Exception as exc:
            return self._send_json(500, {"ok": False, "status": "FAILED", "error": str(exc)})


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), OcrHandler)
    print(f"Baidu Unlimited-OCR local fallback listening on http://{HOST}:{PORT}")
    print(f"  Model: {UOCR_MODEL_NAME}")
    print("  GET  /health")
    print("  POST /ocr/extract")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
        server.server_close()


if __name__ == "__main__":
    main()
