from django.core.management.base import BaseCommand
from appointments.services import mark_missed_appointments


class Command(BaseCommand):
    help = "Marks overdue scheduled appointments as missed, creates CHW follow-up tasks, and triggers preventive alerts."

    def handle(self, *args, **options):
        summary = mark_missed_appointments()
        self.stdout.write(
            self.style.SUCCESS(
                f"Processed missed appointments (cutoff {summary['cutoff_date']}): "
                f"{summary['marked_missed']} missed, {summary['follow_up_tasks_created']} follow-up tasks, "
                f"{summary['preventive_alerts_created']} preventive alerts."
            )
        )
