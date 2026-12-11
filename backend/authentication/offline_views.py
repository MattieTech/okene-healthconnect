from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_audit_event
from authentication.models import OfflineDevice, OfflineSyncRecord, UserRole


class OfflineDeviceSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_role = serializers.CharField(source="user.role", read_only=True)

    class Meta:
        model = OfflineDevice
        fields = [
            "id",
            "device_id",
            "device_label",
            "user_name",
            "user_role",
            "is_revoked",
            "revoked_at",
            "last_sync_at",
            "created_at",
        ]


class OfflineDeviceListAndRegisterView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.role in {UserRole.SYSTEM_ADMIN, UserRole.LGA_SUPERVISOR}:
            qs = OfflineDevice.objects.select_related("user").all()
        elif user.role == UserRole.PHC_ADMIN and user.facility_id:
            qs = OfflineDevice.objects.filter(facility_id=user.facility_id).select_related("user")
        else:
            qs = OfflineDevice.objects.filter(user=user).select_related("user")
        return Response({"results": OfflineDeviceSerializer(qs[:40], many=True).data})

    def post(self, request):
        device_id = str(request.data.get("device_id", "")).strip()
        device_label = str(request.data.get("device_label", "")).strip() or "Okene Field Browser/Tablet"
        if not device_id:
            return Response({"detail": "device_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        device, created = OfflineDevice.objects.get_or_create(
            user=request.user,
            device_id=device_id[:128],
            defaults={
                "facility_id": request.user.facility_id,
                "device_label": device_label[:120],
            },
        )
        if device.is_revoked:
            return Response(
                {"code": "DEVICE_REVOKED", "detail": "This offline device has been remotely revoked by an administrator."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not created and device.device_label != device_label[:120]:
            device.device_label = device_label[:120]
            device.save(update_fields=["device_label"])

        return Response(OfflineDeviceSerializer(device).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class OfflineDeviceRevokeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        device = get_object_or_404(OfflineDevice, id=pk)
        user = request.user
        allowed = (
            device.user_id == user.id
            or user.role == UserRole.SYSTEM_ADMIN
            or (user.role == UserRole.PHC_ADMIN and user.facility_id and device.facility_id == user.facility_id)
        )
        if not allowed:
            return Response({"detail": "Not authorised to revoke this device."}, status=status.HTTP_403_FORBIDDEN)

        device.is_revoked = True
        device.revoked_at = timezone.now()
        device.revoked_by = user
        device.save(update_fields=["is_revoked", "revoked_at", "revoked_by"])

        record_audit_event(
            actor=user,
            action="OFFLINE_DEVICE_REVOKED",
            entity_type="OfflineDevice",
            entity_id=str(device.id),
            request=request,
            details={"device_id": device.device_id, "owner_id": str(device.user_id)},
        )
        return Response(OfflineDeviceSerializer(device).data)


class OfflineBatchSyncView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        device_id = str(request.data.get("device_id", "")).strip()
        records = request.data.get("records", [])
        if not device_id or not isinstance(records, list):
            return Response({"detail": "device_id and records[] are required."}, status=status.HTTP_400_BAD_REQUEST)

        device = OfflineDevice.objects.filter(user=request.user, device_id=device_id).first()
        if not device:
            return Response({"detail": "Device is not registered for offline sync."}, status=status.HTTP_403_FORBIDDEN)
        if device.is_revoked:
            return Response(
                {"code": "DEVICE_REVOKED", "detail": "Sync blocked: this device has been remotely revoked."},
                status=status.HTTP_403_FORBIDDEN,
            )

        synced_ids: list[str] = []
        conflicts: list[dict] = []

        for item in records:
            if not isinstance(item, dict):
                continue
            client_id = str(item.get("client_record_id", "")).strip()
            record_type = str(item.get("record_type", "field_capture")).strip()
            payload = item.get("payload", {})
            resolution = str(item.get("conflict_resolution", "")).strip()
            captured_raw = str(item.get("client_captured_at", "")).strip()
            captured_at = parse_datetime(captured_raw) if captured_raw else timezone.now()
            if captured_at is None:
                captured_at = timezone.now()
            if timezone.is_naive(captured_at):
                captured_at = timezone.make_aware(captured_at)

            if not client_id:
                continue

            existing = OfflineSyncRecord.objects.filter(client_record_id=client_id).first()
            if existing:
                if existing.server_updated_at > captured_at and resolution != "keep_local_overwrite":
                    conflicts.append(
                        {
                            "client_record_id": client_id,
                            "record_type": record_type,
                            "server_updated_at": existing.server_updated_at.isoformat(),
                            "server_summary": existing.payload_summary,
                            "reason": "Server record is newer than offline capture timestamp.",
                        }
                    )
                    continue
                existing.payload_summary = payload if isinstance(payload, dict) else {}
                existing.client_captured_at = captured_at
                existing.save()
            else:
                OfflineSyncRecord.objects.create(
                    client_record_id=client_id,
                    device=device,
                    user=request.user,
                    record_type=record_type[:48],
                    payload_summary=payload if isinstance(payload, dict) else {},
                    client_captured_at=captured_at,
                )
            synced_ids.append(client_id)

        device.last_sync_at = timezone.now()
        device.save(update_fields=["last_sync_at"])

        record_audit_event(
            actor=request.user,
            action="OFFLINE_BATCH_SYNCED",
            entity_type="OfflineDevice",
            entity_id=str(device.id),
            request=request,
            details={"synced_count": len(synced_ids), "conflict_count": len(conflicts)},
        )

        return Response(
            {
                "synced_ids": synced_ids,
                "conflicts": conflicts,
                "last_sync_at": device.last_sync_at.isoformat(),
            }
        )
