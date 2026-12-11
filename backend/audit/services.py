import hashlib
import json
from typing import Any
from django.db import transaction
from django.utils import timezone
from .models import AuditLog

GENESIS_HASH = "0" * 64


def compute_audit_hash(
    *,
    sequence_no: int,
    actor_id: str,
    actor_role: str,
    facility_id: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details: dict[str, Any],
    created_iso: str,
    prev_hash: str,
) -> str:
    canonical_payload = json.dumps(
        {
            "seq": sequence_no,
            "actor_id": actor_id,
            "actor_role": actor_role,
            "facility_id": facility_id,
            "action": action,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "details": details,
            "ts": created_iso,
            "prev_hash": prev_hash,
        },
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical_payload.encode("utf-8")).hexdigest()


def extract_client_meta(request) -> tuple[str, str]:
    if request is None:
        return ("", "")
    xff = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "")
    ua = (request.META.get("HTTP_USER_AGENT", "") or "")[:255]
    return (ip[:64], ua)


def record_audit_event(
    *,
    action: str,
    entity_type: str,
    entity_id: str = "",
    actor=None,
    facility=None,
    details: dict[str, Any] | None = None,
    request=None,
) -> AuditLog:
    ip, ua = extract_client_meta(request)
    safe_details = details or {}
    actor_user = actor if (actor is not None and getattr(actor, "is_authenticated", False)) else None
    actor_role = getattr(actor_user, "role", "anonymous") if actor_user else "anonymous"
    resolved_facility = facility or (getattr(actor_user, "facility", None) if actor_user else None)

    with transaction.atomic():
        last = AuditLog.objects.select_for_update().order_by("-sequence_no").first()
        next_seq = (last.sequence_no + 1) if last else 1
        prev_hash = last.record_hash if last else GENESIS_HASH
        now = timezone.now().replace(microsecond=0)
        created_iso = now.isoformat()

        record_hash = compute_audit_hash(
            sequence_no=next_seq,
            actor_id=str(actor_user.id) if actor_user else "",
            actor_role=actor_role,
            facility_id=str(resolved_facility.id) if resolved_facility else "",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            details=safe_details,
            created_iso=created_iso,
            prev_hash=prev_hash,
        )

        return AuditLog.objects.create(
            sequence_no=next_seq,
            actor_user=actor_user,
            actor_role=actor_role,
            facility=resolved_facility,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id),
            details=safe_details,
            ip_address=ip,
            user_agent=ua,
            prev_hash=prev_hash,
            record_hash=record_hash,
            created_at=now,
        )


def verify_audit_chain(limit: int | None = None) -> dict[str, Any]:
    """Cryptographically verifies the entire SHA-256 audit hash chain for tamper detection."""
    qs = AuditLog.objects.order_by("sequence_no")
    if limit:
        qs = qs[:limit]

    expected_prev = GENESIS_HASH
    checked = 0
    for entry in qs:
        recomputed = compute_audit_hash(
            sequence_no=entry.sequence_no,
            actor_id=str(entry.actor_user_id) if entry.actor_user_id else "",
            actor_role=entry.actor_role,
            facility_id=str(entry.facility_id) if entry.facility_id else "",
            action=entry.action,
            entity_type=entry.entity_type,
            entity_id=entry.entity_id,
            details=entry.details or {},
            created_iso=entry.created_at.replace(microsecond=0).isoformat(),
            prev_hash=entry.prev_hash,
        )
        if entry.prev_hash != expected_prev or entry.record_hash != recomputed:
            return {
                "valid": False,
                "checked_records": checked,
                "broken_at_sequence": entry.sequence_no,
            }
        expected_prev = entry.record_hash
        checked += 1

    return {
        "valid": True,
        "checked_records": checked,
        "head_hash": expected_prev if checked > 0 else GENESIS_HASH,
    }
