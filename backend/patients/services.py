import base64
import os
import time
from datetime import date
from typing import Any

import qrcode
from django.db.models import Q

from audit.models import WorkflowTiming
from authentication.models import normalize_nigerian_phone
from .models import Patient


def _is_finder_module(r: int, c: int, size: int) -> bool:
    return (
        (r < 7 and c < 7)
        or (r < 7 and c >= size - 7)
        or (r >= size - 7 and c < 7)
    )


def _finder_svg(x: int, y: int) -> str:
    """Styled 7x7 finder pattern in Okene berry (#A91F55) & accent (#E83E78)."""
    return (
        f'<rect x="{x}" y="{y}" width="7" height="7" rx="1.6" fill="#A91F55"/>'
        f'<rect x="{x + 1}" y="{y + 1}" width="5" height="5" rx="1.1" fill="#FFFFFF"/>'
        f'<rect x="{x + 2}" y="{y + 2}" width="3" height="3" rx="0.8" fill="#E83E78"/>'
    )


def generate_qr_svg_data_uri(qr_token: str) -> str:
    """
    Generates a branded, ISO/IEC 18004 compliant SVG QR code with High (30%) error correction,
    Okene HealthConnect center logo, and a direct verification URL (zero PII stored in QR).
    """
    base_url = os.getenv("FRONTEND_BASE_URL", "https://okenehealthconnect.vercel.app").strip().rstrip("/")
    verify_url = f"{base_url}/verify-card/{qr_token}"

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=10,
        border=2,
    )
    qr.add_data(verify_url)
    qr.make(fit=True)
    matrix = qr.get_matrix()
    size = len(matrix)
    border = 2
    total = size + border * 2

    # Clear a centered square (~22% of matrix) for the Okene HealthConnect logo mark
    logo_span = max(7, int(size * 0.22))
    if logo_span % 2 != size % 2:
        logo_span += 1
    logo_start = (size - logo_span) // 2
    logo_end = logo_start + logo_span

    parts: list[str] = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} {total}" shape-rendering="geometricPrecision">',
        f'<rect width="{total}" height="{total}" rx="2.4" fill="#FFFFFF"/>',
    ]

    # Finder patterns
    parts.append(_finder_svg(border, border))
    parts.append(_finder_svg(border + size - 7, border))
    parts.append(_finder_svg(border, border + size - 7))

    # Data modules (rounded berry squares, skipping finder patterns & center logo cutout)
    for r in range(size):
        for c in range(size):
            if not matrix[r][c]:
                continue
            if _is_finder_module(r, c, size):
                continue
            if logo_start <= r < logo_end and logo_start <= c < logo_end:
                continue
            parts.append(
                f'<rect x="{border + c + 0.08:.2f}" y="{border + r + 0.08:.2f}" '
                f'width="0.84" height="0.84" rx="0.24" fill="#A91F55"/>'
            )

    # Center logo badge (white backing + blush rounded square + heart & medical cross)
    lx = border + logo_start
    ly = border + logo_start
    pad = 0.35
    bx = lx + pad
    by = ly + pad
    bs = logo_span - pad * 2
    parts.append(f'<rect x="{lx}" y="{ly}" width="{logo_span}" height="{logo_span}" rx="1.4" fill="#FFFFFF"/>')
    parts.append(f'<rect x="{bx:.2f}" y="{by:.2f}" width="{bs:.2f}" height="{bs:.2f}" rx="1.2" fill="#FCE7EF" stroke="#F2DDE6" stroke-width="0.2"/>')
    parts.append(
        f'<g transform="translate({bx:.2f} {by:.2f}) scale({bs / 40:.4f})">'
        '<path d="M20 30.5s-9.5-5.6-9.5-12.4c0-3.2 2.4-5.6 5.4-5.6 1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3 0 5.4 2.4 5.4 5.6 0 6.8-9.5 12.4-9.5 12.4Z" '
        'fill="#FFFFFF" stroke="#E83E78" stroke-width="2.4" stroke-linejoin="round"/>'
        '<path d="M20 17v7M16.5 20.5h7" stroke="#A91F55" stroke-width="2.4" stroke-linecap="round"/>'
        "</g>"
    )
    parts.append("</svg>")

    svg_bytes = "".join(parts).encode("utf-8")
    encoded = base64.b64encode(svg_bytes).decode("ascii")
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
