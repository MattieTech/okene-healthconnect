from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from audit.services import record_audit_event
from authentication.models import User, UserRole


class Command(BaseCommand):
    help = (
        "Production cutover helper: deactivates @demo.okenehealth.ng synthetic accounts "
        "and provisions a real System Administrator account."
    )

    def add_arguments(self, parser):
        parser.add_argument("--admin-email", required=True, help="Real System Administrator email")
        parser.add_argument("--admin-phone", required=True, help="Real System Administrator phone (+234...)")
        parser.add_argument("--first-name", required=True, help="Administrator first name")
        parser.add_argument("--last-name", required=True, help="Administrator last name")
        parser.add_argument("--password", required=True, help="Strong initial password (min 12 chars)")
        parser.add_argument(
            "--deactivate-demo",
            action="store_true",
            default=True,
            help="Deactivate all @demo.okenehealth.ng synthetic accounts (default: True)",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        password: str = options["password"]
        if len(password) < 12:
            raise CommandError("Production System Administrator password must be at least 12 characters.")

        admin_email = options["admin_email"].strip().lower()
        admin, created = User.objects.update_or_create(
            email=admin_email,
            defaults={
                "phone": options["admin_phone"].strip(),
                "first_name": options["first_name"].strip(),
                "last_name": options["last_name"].strip(),
                "role": UserRole.SYSTEM_ADMIN,
                "is_staff": True,
                "is_superuser": True,
                "is_active": True,
                "can_access_sensitive_clinical": True,
                "mfa_enabled": True,
            },
        )
        admin.set_password(password)
        admin.save()

        deactivated_count = 0
        if options["deactivate_demo"]:
            deactivated_count = User.objects.filter(email__iendswith="@demo.okenehealth.ng", is_active=True).update(
                is_active=False
            )

        record_audit_event(
            actor=admin,
            action="PRODUCTION_CUTOVER_EXECUTED",
            entity_type="User",
            entity_id=str(admin.id),
            details={"created_admin": created, "deactivated_demo_accounts": deactivated_count},
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"Provisioned System Admin {admin.email} and deactivated {deactivated_count} synthetic demo account(s)."
            )
        )
