import base64
import io
import time
from datetime import date
from typing import Any

import qrcode
import qrcode.image.svg
from django.db.models import Q

from audit.models import WorkflowTiming
from authentication.models import normalize_nigerian_phone
from .models import Patient


def generate_qr_svg_data_uri(qr_token: str) -> str:
    """
    Generates an ISO/IEC 18004 compliant SVG QR code encoding ONLY the opaque UUID token.
    Never embeds PII, patient names, or clinical information (HOD Section 5.3).
    """
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(str(qr_token))
    qr.make(fit=True)
    img = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/svg+xml;base64,{encoded}"


def find_duplicate_candidates(
    *,
    first_name: str,
    last_name: str,
    date_of_birth: date,
    phone: str = "",
    exclude_patient_id=None,
) -> list[dict[str, Any]]:
    """
    Detects potential duplicate patient records using a combination of patient name,
    date of birth, and normalized telephone number (HOD Section 4.1, page 7).
    Never auto-merges; returns structured candidates for human verification.
    """
    clean_first = first_name.strip().lower()
    clean_last = last_name.strip().lower()
    norm_phone = normalize_nigerian_phone(phone) or ""

    query = Q(last_name__iexact=clean_last, date_of_birth=date_of_birth) | Q(
        first_name__iexact=clean_first, last_name__iexact=clean_last
    )
    if norm_phone:
        query |= Q(phone=norm_phone)

    qs = Patient.objects.select_related("primary_facility").filter(is_active=True).filter(query)
    if exclude_patient_id:
        qs = qs.exclude(pk=exclude_patient_id)

    candidates: list[dict[str, Any]] = []
    for pat in qs[:10]:
        reasons: list[str] = []
        score = 0

        same_first = pat.first_name.strip().lower() == clean_first
        same_last = pat.last_name.strip().lower() == clean_last
        same_dob = pat.date_of_birth == date_of_birth
        same_phone = bool(norm_phone and pat.phone == norm_phone)

        if same_first and same_last:
            reasons.append("Exact full name match")
            score += 45
        elif same_last:
            reasons.append("Matching surname")
            score += 20

        if same_dob:
            reasons.append("Matching date of birth")
            score += 35

        if same_phone:
            reasons.append("Matching telephone number")
            score += 40

        if score >= 55:
            candidates.append(
                {
                    "id": str(pat.id),
                    "patient_number": pat.patient_number,
                    "full_name": pat.full_name,
                    "date_of_birth": pat.date_of_birth.isoformat(),
                    "sex": pat.sex,
                    "phone": pat.phone,
                    "ward": pat.ward,
                    "primary_facility_name": pat.primary_facility.name,
                    "confidence_score": min(score, 100),
                    "match_reasons": reasons,
                }
            )

    candidates.sort(key=lambda item: item["confidence_score"], reverse=True)
    return candidates


def record_workflow_latency(
    *,
    metric_name: str,
    started_monotonic: float,
    facility=None,
    actor_role: str = "",
    success: bool = True,
) -> None:
    elapsed_ms = max(int((time.monotonic() - started_monotonic) * 1000), 1)
    WorkflowTiming.objects.create(
        facility=facility,
        actor_role=actor_role,
        metric_name=metric_name,
        duration_ms=elapsed_ms,
        success=success,
    )
