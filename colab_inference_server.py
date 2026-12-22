"""
SmartCareer / Kariyerium — OOM-Safe Qwen2.5-VL-7B + XAI FastAPI Inference Server (Google Colab T4)

Özellikler:
- Unsloth 4-bit Qwen2.5-VL-7B çıkarımı (T4 15 GB VRAM / 12.7 GB RAM uyumlu)
- Sayfa bazlı (896x1280, dpi=140, max_new_tokens=1536) bellek korumalı PDF işleme
- Thread-safe inference kilidi + agresif GPU/RAM temizliği (gc.collect + torch.cuda.empty_cache)
- Çok sayfalı CV birleştirme (merge_cv_pages) ve 5 boyutlu XAI puanlama (build_xai_cv_analysis)
- Otomatik /tmp/cloudflared tünel başlatıcısı
"""

from __future__ import annotations

import gc
import io
import json
import os
import re
import stat
import subprocess
import threading
import time
import traceback
import urllib.request
from typing import Any

import fitz  # pymupdf
import json_repair
import nest_asyncio
import torch
import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from unsloth import FastVisionModel

# ---------------------------------------------------------------------------
# Yapılandırma
# ---------------------------------------------------------------------------
MODEL_NAME = os.environ.get(
    "VLM_MODEL_NAME",
    "unsloth/Qwen2.5-VL-7B-Instruct-bnb-4bit",
)
ADAPTER_PATH = os.environ.get("VLM_ADAPTER_PATH", "").strip()
PROVIDER_NAME = "Qwen2.5-VL-7B (Custom QLoRA)"
MODEL_TAG = os.environ.get("VLM_MODEL_TAG", "qwen25-vl-7b-smartcareer-v1")

PDF_DPI = 140
MAX_IMAGE_SIZE = (896, 1280)
MAX_NEW_TOKENS = 1536
MAX_PAGES = int(os.environ.get("VLM_MAX_PAGES", "6"))
SERVER_PORT = int(os.environ.get("VLM_PORT", "8000"))

CV_EXTRACTION_PROMPT = """Sen bir uzman CV (özgeçmiş) ayrıştırma ve kanıt çıkarma asistanısın.
Verilen CV sayfası görselini dikkatlice oku ve YALNIZCA görselde açıkça görünen bilgileri çıkar.
Bilgi uydurma, tahmin etme veya görselde olmayan beceri/deneyim/eğitim/sertifika ekleme.
CV'nin üst kısmında adayın adı ve unvanının hemen altında yer alan tanıtıcı giriş paragrafını özellikle ara. Bu paragraf "Özet", "Hakkında", "Profil" veya benzeri bir başlıkla etiketlenmemiş olsa bile; adayın deneyimini, uzmanlığını, hedefini ya da mesleki odağını tanıtan metinse tamamını anlamı ve dili korunacak şekilde "summary" alanına çıkar.
Bu giriş paragrafını iş deneyimi maddeleri, iletişim bilgileri veya sayfa başlığıyla karıştırma. Açıkça aday tanıtımı olan paragrafı tercih et; yalnızca böyle bir paragraf/özet metni yoksa summary için boş metin ("") döndür. Eksik özeti becerilerden veya tahminlerden kendin yazma.
Yalnızca geçerli bir JSON nesnesi döndür; başka açıklama veya markdown ekleme.

Beklenen JSON yapısı:
{
  "personalInfo": {
    "firstName": null,
    "lastName": null,
    "email": null,
    "phone": null,
    "location": null,
    "linkedIn": null,
    "website": null
  },
  "summary": "CV'de Özet/Hakkında başlığı altında bulunan metin veya ad ve unvanın hemen altındaki başlıksız tanıtıcı giriş paragrafı; hiçbiri yoksa boş metin",
  "skills": [
    {
      "name": "Beceri adı",
      "standardizedName": "Standart ad",
      "category": "Frontend|Backend|Language|Database|DevOps|Cloud|AI/ML|Tools|Soft Skill|General",
      "level": "Beginner|Intermediate|Expert",
      "evidenceText": "Görseldeki ilgili kısa alıntı",
      "section": "Bölüm adı",
      "confidence": 0.9
    }
  ],
  "experiences": [
    {
      "position": "Pozisyon",
      "company": "Şirket",
      "period": "Tarih aralığı",
      "durationMonths": null,
      "isCurrent": false,
      "description": "Görev ve sorumluluk özeti",
      "sourceSnippet": "Görseldeki kısa kanıt satırı"
    }
  ],
  "educations": [
    {
      "school": "Okul / Üniversite",
      "department": "Bölüm",
      "degree": "Derece (Lisans, Yüksek Lisans vb.)",
      "period": "Tarih aralığı",
      "sourceSnippet": "Görseldeki kısa kanıt satırı"
    }
  ],
  "projects": [
    {
      "title": "Proje adı",
      "description": "Proje açıklaması",
      "technologies": ["Kullanılan teknolojiler"],
      "link": null,
      "sourceSnippet": "Görseldeki kısa kanıt satırı"
    }
  ],
  "certificates": [
    {
      "name": "Sertifika adı",
      "issuer": "Veren kurum",
      "period": "Tarih",
      "sourceSnippet": "Görseldeki kısa kanıt satırı"
    }
  ],
  "languages": [
    {
      "name": "Dil adı",
      "proficiency": "Seviye (ör. B2, İleri, Native)",
      "sourceSnippet": "Görseldeki kısa kanıt satırı"
    }
  ]
}"""


# ---------------------------------------------------------------------------
# Tip Güvenli Yardımcılar
# ---------------------------------------------------------------------------
def safe_list(value: Any) -> list[Any]:
    if isinstance(value, list):
        return value
    if value is None:
        return []
    if isinstance(value, tuple):
        return list(value)
    return []


def safe_dict(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    return {}


def safe_str(value: Any, default: str = "") -> str:
    if value is None:
        return default
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, (int, float, bool)):
        return str(value).strip()
    return default


def safe_opt_str(value: Any) -> str | None:
    text = safe_str(value, "")
    return text if text else None


def safe_bool(value: Any, default: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        low = value.strip().lower()
        if low in {"true", "1", "yes", "evet", "devam", "halen"}:
            return True
        if low in {"false", "0", "no", "hayır"}:
            return False
    return default


def safe_int_or_none(value: Any) -> int | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        num = int(round(float(value)))
        return num if num >= 0 else None
    except (TypeError, ValueError):
        return None


def safe_confidence(value: Any, default: float = 0.85) -> float:
    try:
        num = float(value)
        if 0.0 <= num <= 1.0:
            return round(num, 3)
        if 1.0 < num <= 100.0:
            return round(num / 100.0, 3)
    except (TypeError, ValueError):
        pass
    return default


# ---------------------------------------------------------------------------
# Model Yükleme ve Çıkarım Kilidi
# ---------------------------------------------------------------------------
inference_lock = threading.Lock()
_model = None
_processor = None


def load_vlm_model():
    global _model, _processor
    if _model is not None and _processor is not None:
        return _model, _processor

    target_model = ADAPTER_PATH if (ADAPTER_PATH and os.path.exists(ADAPTER_PATH)) else MODEL_NAME
    print(f"[VLM] Model yükleniyor: {target_model}")

    model, processor = FastVisionModel.from_pretrained(
        model_name=target_model,
        load_in_4bit=True,
        use_gradient_checkpointing=False,
    )
    FastVisionModel.for_inference(model)
    model.eval()

    _model = model
    _processor = processor
    if torch.cuda.is_available():
        allocated_gb = torch.cuda.memory_allocated() / (1024**3)
        print(f"[VLM] Model hazır. GPU ayrılan bellek: {allocated_gb:.2f} GB")
    return _model, _processor


def parse_model_json(raw_text: str) -> dict[str, Any]:
    cleaned = safe_str(raw_text)
    cleaned = re.sub(r"^\s*```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```\s*$", "", cleaned).strip()

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start >= 0 and end > start:
        cleaned = cleaned[start : end + 1]

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        parsed = json_repair.loads(cleaned)

    return safe_dict(parsed)


def render_pdf_pages(pdf_bytes: bytes) -> list[Image.Image]:
    """PDF sayfalarını T4 dostu (dpi=140, max 896x1280) RGB görsellere çevirir."""
    images: list[Image.Image] = []
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    try:
        page_count = min(len(doc), MAX_PAGES)
        for idx in range(page_count):
            page = doc[idx]
            pix = page.get_pixmap(dpi=PDF_DPI, alpha=False)
            try:
                img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                img.thumbnail(MAX_IMAGE_SIZE, Image.Resampling.LANCZOS)
                images.append(img)
            finally:
                del pix
    finally:
        doc.close()
    return images


def infer_single_page(image: Image.Image) -> dict[str, Any]:
    """Tek bir sayfa görseli üzerinde bellek-güvenli ve kilitli Qwen2.5-VL çıkarımı yapar."""
    model, processor = load_vlm_model()

    messages = [
        {
            "role": "user",
            "content": [
                {"type": "image"},
                {"type": "text", "text": CV_EXTRACTION_PROMPT},
            ],
        }
    ]
    input_text = processor.apply_chat_template(messages, add_generation_prompt=True)

    inputs = None
    output_ids = None
    generated_ids = None

    with inference_lock:
        try:
            inputs = processor(
                text=input_text,
                images=image,
                add_special_tokens=False,
                return_tensors="pt",
            )
            if torch.cuda.is_available():
                inputs = {
                    k: (v.to("cuda") if hasattr(v, "to") else v)
                    for k, v in inputs.items()
                }

            input_len = inputs["input_ids"].shape[1]
            with torch.inference_mode():
                output_ids = model.generate(
                    **inputs,
                    max_new_tokens=MAX_NEW_TOKENS,
                    use_cache=True,
                    do_sample=False,
                )

            generated_ids = output_ids[:, input_len:]
            decoded = processor.batch_decode(generated_ids, skip_special_tokens=True)
            raw_text = decoded[0].strip() if decoded else "{}"
            return parse_model_json(raw_text)
        finally:
            try:
                del inputs, output_ids, generated_ids
            except UnboundLocalError:
                pass
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()


# ---------------------------------------------------------------------------
# Çok Sayfalı Birleştirme ve 5 Boyutlu XAI Skorlama
# ---------------------------------------------------------------------------
def merge_cv_pages(pages_data: list[dict[str, Any]]) -> dict[str, Any]:
    personal_info: dict[str, str | None] = {
        "firstName": None,
        "lastName": None,
        "email": None,
        "phone": None,
        "location": None,
        "linkedIn": None,
        "website": None,
    }
    summaries: list[str] = []

    skills: list[dict[str, Any]] = []
    seen_skills: set[str] = set()

    experiences: list[dict[str, Any]] = []
    seen_exps: set[tuple[str, str, str]] = set()

    educations: list[dict[str, Any]] = []
    seen_edus: set[tuple[str, str, str]] = set()

    projects: list[dict[str, Any]] = []
    seen_projects: set[str] = set()

    certificates: list[dict[str, Any]] = []
    seen_certs: set[tuple[str, str]] = set()

    languages: list[dict[str, Any]] = []
    seen_langs: set[str] = set()

    valid_levels = {"Beginner", "Intermediate", "Expert"}

    for raw_page in safe_list(pages_data):
        page = safe_dict(raw_page)

        p_info = safe_dict(page.get("personalInfo"))
        for key in personal_info:
            if not personal_info[key]:
                val = safe_opt_str(p_info.get(key))
                if val:
                    personal_info[key] = val

        summary_part = safe_opt_str(page.get("summary"))
        if summary_part and summary_part not in summaries:
            summaries.append(summary_part)

        for raw_skill in safe_list(page.get("skills")):
            if isinstance(raw_skill, str):
                name = raw_skill.strip()
                if not name:
                    continue
                skill_obj = {
                    "name": name,
                    "standardizedName": name,
                    "category": "General",
                    "evidenceText": name,
                    "confidence": 0.85,
                }
            else:
                s = safe_dict(raw_skill)
                name = safe_str(s.get("name") or s.get("standardizedName"))
                if not name:
                    continue
                std_name = safe_str(s.get("standardizedName"), name)
                level = safe_opt_str(s.get("level"))
                skill_obj = {
                    "name": name,
                    "standardizedName": std_name,
                    "category": safe_str(s.get("category"), "General"),
                    **({"level": level} if level in valid_levels else {}),
                    "evidenceText": safe_str(s.get("evidenceText"), name),
                    **({"section": safe_str(s.get("section"))} if safe_opt_str(s.get("section")) else {}),
                    "confidence": safe_confidence(s.get("confidence"), 0.85),
                }
            dedup_key = skill_obj["standardizedName"].lower()
            if dedup_key not in seen_skills:
                seen_skills.add(dedup_key)
                skills.append(skill_obj)

        for raw_exp in safe_list(page.get("experiences")):
            e = safe_dict(raw_exp)
            position = safe_str(e.get("position") or e.get("title"))
            company = safe_str(e.get("company"))
            if not position and not company:
                continue
            position = position or "Belirtilmemiş"
            company = company or "Belirtilmemiş"
            period = safe_opt_str(e.get("period"))
            desc = safe_str(e.get("description"))
            snippet = safe_str(e.get("sourceSnippet"), f"{position} - {company}")
            key = (position.lower(), company.lower(), (period or "").lower())
            if key in seen_exps:
                continue
            seen_exps.add(key)
            exp_obj: dict[str, Any] = {
                "position": position,
                "company": company,
                "description": desc,
                "isCurrent": safe_bool(e.get("isCurrent"), False),
                "sourceSnippet": snippet,
            }
            if period:
                exp_obj["period"] = period
            duration = safe_int_or_none(e.get("durationMonths"))
            if duration is not None:
                exp_obj["durationMonths"] = duration
            experiences.append(exp_obj)

        for raw_edu in safe_list(page.get("educations") or page.get("education")):
            ed = safe_dict(raw_edu)
            school = safe_str(ed.get("school") or ed.get("institution"))
            department = safe_str(ed.get("department") or ed.get("field_of_study"), "Belirtilmemiş")
            if not school:
                continue
            degree = safe_opt_str(ed.get("degree"))
            period = safe_opt_str(ed.get("period"))
            snippet = safe_str(ed.get("sourceSnippet"), f"{school} - {department}")
            key = (school.lower(), department.lower(), (period or "").lower())
            if key in seen_edus:
                continue
            seen_edus.add(key)
            edu_obj: dict[str, Any] = {
                "school": school,
                "department": department,
                "sourceSnippet": snippet,
            }
            if degree:
                edu_obj["degree"] = degree
            if period:
                edu_obj["period"] = period
            educations.append(edu_obj)

        for raw_proj in safe_list(page.get("projects")):
            p = safe_dict(raw_proj)
            title = safe_str(p.get("title") or p.get("name"))
            if not title:
                continue
            key = title.lower()
            if key in seen_projects:
                continue
            seen_projects.add(key)
            techs = [safe_str(t) for t in safe_list(p.get("technologies")) if safe_str(t)]
            desc = safe_opt_str(p.get("description"))
            link = safe_opt_str(p.get("link"))
            snippet = safe_str(p.get("sourceSnippet"), desc or title)
            proj_obj: dict[str, Any] = {
                "title": title,
                "technologies": techs,
                "link": link,
                "sourceSnippet": snippet,
            }
            if desc:
                proj_obj["description"] = desc
            projects.append(proj_obj)

        for raw_cert in safe_list(page.get("certificates")):
            c = safe_dict(raw_cert)
            name = safe_str(c.get("name"))
            if not name:
                continue
            issuer = safe_opt_str(c.get("issuer"))
            period = safe_opt_str(c.get("period") or c.get("date"))
            snippet = safe_str(c.get("sourceSnippet"), f"{name}{f' ({issuer})' if issuer else ''}")
            key = (name.lower(), (issuer or "").lower())
            if key in seen_certs:
                continue
            seen_certs.add(key)
            cert_obj: dict[str, Any] = {
                "name": name,
                "sourceSnippet": snippet,
            }
            if issuer:
                cert_obj["issuer"] = issuer
            if period:
                cert_obj["period"] = period
            certificates.append(cert_obj)

        for raw_lang in safe_list(page.get("languages")):
            if isinstance(raw_lang, str):
                name = raw_lang.strip()
                prof = None
                snippet = name
            else:
                lg = safe_dict(raw_lang)
                name = safe_str(lg.get("name"))
                prof = safe_opt_str(lg.get("proficiency") or lg.get("level"))
                snippet = safe_str(lg.get("sourceSnippet"), f"{name}{f' - {prof}' if prof else ''}")
            if not name:
                continue
            key = name.lower()
            if key in seen_langs:
                continue
            seen_langs.add(key)
            lang_obj: dict[str, Any] = {
                "name": name,
                "sourceSnippet": snippet,
            }
            if prof:
                lang_obj["proficiency"] = prof
            languages.append(lang_obj)

    email_val = personal_info.get("email")
    if email_val and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email_val):
        personal_info["email"] = None

    combined_summary = " ".join(summaries).strip()
    if not combined_summary:
        parts = []
        if personal_info.get("firstName") or personal_info.get("lastName"):
            full_name = " ".join(filter(None, [personal_info.get("firstName"), personal_info.get("lastName")]))
            parts.append(f"{full_name} için CV analizi.")
        parts.append(
            f"{len(skills)} yetenek, {len(experiences)} deneyim, {len(educations)} eğitim, {len(projects)} proje ve {len(certificates)} sertifika tespit edildi."
        )
        combined_summary = " ".join(parts)

    return {
        "personalInfo": personal_info,
        "summary": combined_summary,
        "skills": skills,
        "experiences": experiences,
        "educations": educations,
        "projects": projects,
        "certificates": certificates,
        "languages": languages,
    }


def _clamp(value: float) -> int:
    return max(0, min(100, int(round(value))))


def build_xai_cv_analysis(merged: dict[str, Any]) -> dict[str, Any]:
    data = safe_dict(merged)
    personal_info = safe_dict(data.get("personalInfo"))
    skills = safe_list(data.get("skills"))
    experiences = safe_list(data.get("experiences"))
    educations = safe_list(data.get("educations"))
    projects = safe_list(data.get("projects"))
    certificates = safe_list(data.get("certificates"))
    languages = safe_list(data.get("languages"))
    summary = safe_str(data.get("summary"), "CV özeti görsel analizle çıkarıldı.")

    has_contact = any(safe_opt_str(personal_info.get(k)) for k in ("email", "phone", "location", "linkedIn"))
    section_checks = [
        bool(has_contact),
        bool(skills),
        bool(experiences),
        bool(educations),
        bool(projects or certificates),
        bool(languages),
    ]
    section_completeness = _clamp((sum(1 for ok in section_checks if ok) / len(section_checks)) * 100)

    exp_with_desc = sum(1 for e in experiences if len(safe_str(safe_dict(e).get("description"))) >= 25)
    proj_with_desc = sum(1 for p in projects if len(safe_str(safe_dict(p).get("description"))) >= 15)
    detail_points = 35 if len(summary) >= 40 else 15
    if experiences:
        detail_points += (exp_with_desc / len(experiences)) * 40
    if projects:
        detail_points += (proj_with_desc / len(projects)) * 25
    elif educations:
        detail_points += 20
    detail_clarity = _clamp(detail_points)

    evidence_items = (
        [safe_str(safe_dict(s).get("evidenceText")) for s in skills]
        + [safe_str(safe_dict(e).get("sourceSnippet")) for e in experiences]
        + [safe_str(safe_dict(ed).get("sourceSnippet")) for ed in educations]
        + [safe_str(safe_dict(p).get("sourceSnippet")) for p in projects]
        + [safe_str(safe_dict(c).get("sourceSnippet")) for c in certificates]
    )
    non_empty_evidence = sum(1 for item in evidence_items if len(item) >= 3)
    evidence_support = _clamp((non_empty_evidence / max(1, len(evidence_items))) * 100) if evidence_items else 20

    metric_pattern = re.compile(r"(\d+%|\d+\+|\b\d{2,}\b|artış|azalt|iyileştir|improved|reduced|increased|built|led|tasarla|geliştir)", re.IGNORECASE)
    metric_hits = sum(
        1
        for item in experiences + projects
        if metric_pattern.search(safe_str(safe_dict(item).get("description")))
    )
    total_work_items = len(experiences) + len(projects)
    achievement_clarity = _clamp(30 + (metric_hits / max(1, total_work_items)) * 70) if total_work_items else 25

    dated_items = sum(
        1 for item in experiences + educations + certificates if safe_opt_str(safe_dict(item).get("period"))
    )
    total_dated_candidates = len(experiences) + len(educations) + len(certificates)
    org_base = 40 if has_contact else 20
    org_dates = (dated_items / max(1, total_dated_candidates)) * 60 if total_dated_candidates else 30
    organization = _clamp(org_base + org_dates)

    score_breakdown = {
        "sectionCompleteness": section_completeness,
        "detailClarity": detail_clarity,
        "evidenceSupport": evidence_support,
        "achievementClarity": achievement_clarity,
        "organization": organization,
    }
    overall_score = _clamp(
        section_completeness * 0.25
        + detail_clarity * 0.20
        + evidence_support * 0.20
        + achievement_clarity * 0.20
        + organization * 0.15
    )

    strengths: list[str] = []
    weaknesses: list[str] = []
    recommendations: list[str] = []

    if len(skills) >= 5:
        strengths.append(f"CV üzerinde kanıtlanabilir {len(skills)} yetenek net biçimde tespit edildi.")
    else:
        weaknesses.append("CV'de doğrudan kanıtlanabilir yetenek sayısı sınırlı.")
        recommendations.append("Teknik ve araç yetkinliklerinizi kullandığınız projeler veya deneyim maddeleriyle eşleştirerek ekleyin.")

    if experiences:
        strengths.append(f"{len(experiences)} adet iş/staj deneyimi kanıt satırlarıyla sunuldu.")
    else:
        weaknesses.append("CV'de açık bir iş deneyimi bölümü tespit edilemedi.")
        recommendations.append("Varsa staj, yarı zamanlı çalışma veya gönüllü teknik deneyimlerinizi tarih aralıklarıyla ekleyin.")

    if educations:
        strengths.append(f"{len(educations)} eğitim kaydı okul ve bölüm bilgileriyle doğrulandı.")
    else:
        weaknesses.append("Eğitim bölümü net biçimde yer almıyor.")
        recommendations.append("Okul, bölüm, derece ve mezuniyet/başlangıç tarihlerini ekleyin.")

    if projects or certificates:
        strengths.append(f"{len(projects)} proje ve {len(certificates)} sertifika ile teknik profil destekleniyor.")
    else:
        recommendations.append("Portföy projeleri ve sertifikalar ekleyerek kanıt çeşitliliğini artırın.")

    if metric_hits == 0 and total_work_items > 0:
        weaknesses.append("Deneyim ve proje açıklamalarında ölçülebilir katkı/metrik kullanımı zayıf.")
        recommendations.append("Deneyim maddelerinde somut çıktıları (yüzde iyileşme, kullanıcı sayısı, performans kazanımı) vurgulayın.")

    if total_dated_candidates > 0 and dated_items < total_dated_candidates:
        weaknesses.append("Bazı deneyim, eğitim veya sertifika kayıtlarında tarih/dönem bilgisi eksik.")
        recommendations.append("Tüm zaman çizelgesi öğelerine başlangıç ve bitiş tarihleri ekleyin.")

    rationale = (
        f"5 boyutlu XAI kalite skoru: Bölüm Bütünlüğü %{section_completeness} (%25 ağırlık), "
        f"Açıklık %{detail_clarity} (%20), Kanıt Desteği %{evidence_support} (%20), "
        f"Başarı Anlatımı %{achievement_clarity} (%20) ve Düzen %{organization} (%15) ölçütlerinden hesaplandı."
    )

    return {
        "personalInfo": personal_info,
        "summary": summary,
        "skills": skills,
        "experiences": experiences,
        "educations": educations,
        "projects": projects,
        "certificates": certificates,
        "languages": languages,
        "scoreBreakdown": score_breakdown,
        "scoreRationale": rationale,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "recommendations": recommendations,
        "overallScore": overall_score,
    }


# ---------------------------------------------------------------------------
# FastAPI Uygulaması
# ---------------------------------------------------------------------------
app = FastAPI(title="SmartCareer Qwen2.5-VL-7B + XAI Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "provider": PROVIDER_NAME,
        "model": MODEL_TAG,
        "cuda_available": torch.cuda.is_available(),
    }


@app.post("/analyze-cv")
async def analyze_cv(file: UploadFile = File(...)):
    page_images: list[Image.Image] = []
    try:
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise HTTPException(status_code=400, detail="Boş PDF dosyası gönderildi.")

        page_images = render_pdf_pages(pdf_bytes)
        if not page_images:
            raise HTTPException(status_code=422, detail="PDF içinde işlenecek sayfa bulunamadı.")

        page_results: list[dict[str, Any]] = []
        for idx, img in enumerate(page_images):
            print(f"[VLM] Sayfa {idx + 1}/{len(page_images)} işleniyor ({img.size[0]}x{img.size[1]})...")
            try:
                page_json = infer_single_page(img)
                page_results.append(page_json)
            finally:
                img.close()
                gc.collect()
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()

        merged = merge_cv_pages(page_results)
        xai_analysis = build_xai_cv_analysis(merged)

        return {
            "provider": PROVIDER_NAME,
            "model": MODEL_TAG,
            "data": xai_analysis,
        }
    except HTTPException:
        raise
    except Exception:
        err_trace = traceback.format_exc()
        print("[VLM_FATAL_ERROR]\n", err_trace)
        raise HTTPException(status_code=500, detail=err_trace)
    finally:
        for img in page_images:
            try:
                img.close()
            except Exception:
                pass
        page_images.clear()
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


# ---------------------------------------------------------------------------
# Cloudflared Tünel Başlatıcı ve Sunucu Giriş Noktası
# ---------------------------------------------------------------------------
def ensure_cloudflared(binary_path: str = "/tmp/cloudflared") -> str:
    if os.path.exists(binary_path):
        return binary_path
    url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
    print(f"[TUNNEL] cloudflared indiriliyor: {url}")
    urllib.request.urlretrieve(url, binary_path)
    os.chmod(binary_path, os.stat(binary_path).st_mode | stat.S_IEXEC)
    return binary_path


def start_cloudflared_tunnel(port: int = SERVER_PORT) -> subprocess.Popen | None:
    try:
        binary = ensure_cloudflared("/tmp/cloudflared")
        proc = subprocess.Popen(
            [binary, "tunnel", "--url", f"http://localhost:{port}", "--no-autoupdate"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )

        def _watch_tunnel_output():
            if not proc.stdout:
                return
            url_pattern = re.compile(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")
            announced = False
            for line in proc.stdout:
                match = url_pattern.search(line)
                if match and not announced:
                    announced = True
                    public_url = match.group(0)
                    print("\n" + "=" * 72)
                    print(f"🚀 CANLI CUSTOM_VLM_URL: {public_url}")
                    print(f"   backend/.env içine şunu yazın: CUSTOM_VLM_URL=\"{public_url}\"")
                    print("=" * 72 + "\n", flush=True)

        threading.Thread(target=_watch_tunnel_output, daemon=True).start()
        return proc
    except Exception as exc:
        print(f"[TUNNEL_WARNING] cloudflared başlatılamadı: {exc}")
        return None


if __name__ == "__main__":
    nest_asyncio.apply()
    load_vlm_model()
    tunnel_proc = start_cloudflared_tunnel(SERVER_PORT)
    time.sleep(2)
    try:
        uvicorn.run(app, host="0.0.0.0", port=SERVER_PORT, log_level="info")
    finally:
        if tunnel_proc is not None:
            tunnel_proc.terminate()
