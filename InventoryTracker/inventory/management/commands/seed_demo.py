"""Seed the database with the demo data used by the React client.

Run with:  python manage.py seed_demo
Existing demo records are replaced; superusers are kept.
"""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from inventory.models import ApiToken, Profile, RequestEvent, RestockRequest, Supply, Transaction

User = get_user_model()

USERS = [
    ("sup.bsit", "Rina Delos Santos", "supervisor", "BSIT", "super123", 210),
    ("sup.bsa", "Marco Villanueva", "supervisor", "BSA", "super123", 205),
    ("sup.bspa", "Lorna Evangelista", "supervisor", "BSPA", "super123", 198),
    ("sup.bssw", "Dennis Ocampo", "supervisor", "BSSW", "super123", 190),
    ("sup.btvted", "Carmela Nuñez", "supervisor", "BTVTEd", "super123", 184),
    ("sa.santos", "Maria Santos", "sa", "BSIT", "assist123", 120),
    ("sa.reyes", "John Reyes", "sa", "BSIT", "assist123", 98),
    ("sa.cruz", "Ana Cruz", "sa", "BSA", "assist123", 75),
    ("sa.lim", "Kate Lim", "sa", "BSA", "assist123", 60),
    ("sa.mendoza", "Paolo Mendoza", "sa", "BSPA", "assist123", 45),
    ("sa.aquino", "Grace Aquino", "sa", "BSPA", "assist123", 38),
    ("sa.bautista", "Ruth Bautista", "sa", "BSSW", "assist123", 33),
    ("sa.salazar", "Ivan Salazar", "sa", "BSSW", "assist123", 27),
    ("sa.pascual", "Joel Pascual", "sa", "BTVTEd", "assist123", 21),
    ("sa.domingo", "Mika Domingo", "sa", "BTVTEd", "assist123", 14),
    ("supplies.office", "Central Supplies Office", "supplies", "", "supply123", 365),
]

# key, name, category, description, qty, min, department
SUPPLIES = [
    ("s1", "Bond Paper A4 (ream)", "Paper", "80gsm, 500 sheets per ream", 42, 20, "BSIT"),
    ("s2", "Ballpoint Pen, Black", "Writing", "Box of 12", 8, 10, "BSIT"),
    ("s3", "Folder, Long Brown", "Filing", "Pack of 50", 15, 10, "BSIT"),
    ("s4", "Printer Ink Cartridge", "Printing", "Black, compatible with office printers", 3, 4, "BSIT"),
    ("s5", "Stapler Wire No. 35", "Desk Items", "Box of 1000", 25, 12, "BSIT"),
    ("s6", "Correction Tape", "Writing", "Single roll", 4, 6, "BSIT"),
    ("s7", "Sticky Notes 3x3", "Paper", "Pad of 100 sheets", 30, 10, "BSIT"),
    ("s8", "Disinfectant Wipes", "Cleaning", "Canister of 80", 0, 5, "BSIT"),
    ("s9", "Yellow Pad (pad)", "Writing", "80 leaves, ruled", 24, 10, "BSA"),
    ("s10", "Accounting Ledger Book", "Filing", "500 pages, hard cover", 6, 5, "BSA"),
    ("s11", "Ballpen, Blue", "Writing", "Box of 12", 30, 12, "BSA"),
    ("s12", "Legal Paper A4 (ream)", "Paper", "70gsm, 500 sheets per ream", 4, 6, "BSA"),
    ("s13", "Calculator, 12-digit", "Desk Items", "Solar and battery", 3, 3, "BSA"),
    ("s14", "Bond Paper A4 (ream)", "Paper", "80gsm, 500 sheets per ream", 26, 12, "BSPA"),
    ("s15", "Ballpoint Pen, Black", "Writing", "Box of 12", 14, 6, "BSPA"),
    ("s16", "Case Folder, Long", "Filing", "Pack of 25", 28, 12, "BSSW"),
    ("s17", "Correction Tape", "Writing", "Single roll", 12, 6, "BSSW"),
    ("s18", "Manila Paper (pack)", "Paper", "Pack of 20 sheets", 18, 8, "BTVTEd"),
    ("s19", "Whiteboard Marker, Black", "Writing", "Box of 12", 11, 6, "BTVTEd"),
]

# item_key, type, qty, remarks, user name, department, days ago, request code
TXNS = [
    ("s2", "CONSUME", 4, "Released to faculty", "Maria Santos", "BSIT", 0, ""),
    ("s1", "RESTOCK", 20, "Monthly delivery", "John Reyes", "BSIT", 1, "REQ-2026-005"),
    ("s4", "CONSUME", 2, "IT lab printer", "Ana Cruz", "BSA", 2, ""),
    ("s6", "CONSUME", 3, "Admin office request", "Maria Santos", "BSIT", 3, ""),
    ("s3", "RESTOCK", 10, "Restock received", "John Reyes", "BSIT", 4, ""),
    ("s9", "CONSUME", 6, "Review materials", "Kate Lim", "BSA", 5, ""),
    ("s11", "CONSUME", 5, "Quiz printing", "Ana Cruz", "BSA", 6, ""),
    ("s8", "RESTOCK", 10, "Delivered by supplies", "Maria Santos", "BSIT", 7, "REQ-2026-002"),
    ("s13", "CONSUME", 1, "Borrowed for exam", "Kate Lim", "BSA", 8, ""),
]

# code, item, qty, reason, sa, days ago, status, supervisor remarks, supplies remarks
REQUESTS = [
    ("REQ-2026-001", "s2", 20, "Stock is below minimum and faculty keep requesting pens.", "sa.santos", 2,
     "pending_supervisor", "", ""),
    ("REQ-2026-003", "s4", 6, "Printer ink used by the IT laboratory is almost out.", "sa.reyes", 4,
     "pending_supplies", "Approved. Needed for the laboratory printers.", ""),
    ("REQ-2026-004", "s6", 12, "Correction tape stock is low for the midterm period.", "sa.santos", 6,
     "awaiting_restock", "Approved for midterm week.", "Released for pickup at the supplies office."),
    ("REQ-2026-006", "s12", 20, "Need paper for the accounting week activities.", "sa.cruz", 7,
     "declined_supplies", "Approved, endorsed to the supplies office.",
     "Request exceeds the quarterly paper allocation. Resubmit a smaller quantity next week."),
    ("REQ-2026-002", "s8", 10, "Consumable cleaning supply for the department office.", "sa.reyes", 9,
     "completed", "Approved.", "Approved for release."),
    ("REQ-2026-007", "s13", 4, "Calculators for the accounting review sessions.", "sa.lim", 1,
     "pending_supervisor", "", ""),
]

# Two completed cycles per student assistant in the newer departments.
COMPLETED_PLANS = [
    ("REQ-2026-008", "s14", 10, "Bond paper ran out during the public administration seminar.", "sa.mendoza", 19),
    ("REQ-2026-009", "s15", 6, "Pens are below minimum after the barangay outreach activity.", "sa.mendoza", 6),
    ("REQ-2026-010", "s15", 4, "Extra pens needed for the BSPA qualifying examination.", "sa.aquino", 17),
    ("REQ-2026-011", "s14", 8, "Paper restock for the department case documentation.", "sa.aquino", 4),
    ("REQ-2026-012", "s16", 12, "Case folders for the social work field practicum files.", "sa.bautista", 15),
    ("REQ-2026-013", "s17", 5, "Correction tape used up during case note encoding.", "sa.bautista", 3),
    ("REQ-2026-014", "s17", 6, "Case conference encoding needs new correction tape.", "sa.salazar", 13),
    ("REQ-2026-015", "s16", 10, "Folders for the incoming BSSW accreditation visit.", "sa.salazar", 2),
    ("REQ-2026-016", "s18", 8, "Manila paper for the teaching demonstration materials.", "sa.pascual", 11),
    ("REQ-2026-017", "s19", 6, "Markers for the BTVTEd practicum classroom.", "sa.pascual", 8),
    ("REQ-2026-018", "s18", 10, "Instructional materials for the competencies workshop.", "sa.domingo", 9),
    ("REQ-2026-019", "s19", 4, "Markers replaced after the demo teaching week.", "sa.domingo", 5),
]

SUPERVISOR_BY_DEPARTMENT = {
    "BSA": "Marco Villanueva",
    "BSIT": "Rina Delos Santos",
    "BSPA": "Lorna Evangelista",
    "BSSW": "Dennis Ocampo",
    "BTVTEd": "Carmela Nuñez",
}

SUPPLIES_OFFICE = "Central Supplies Office"


class Command(BaseCommand):
    help = "Load the SupplyTrack demo data (users, inventory, requests, transactions)."

    def handle(self, *args, **options):
        now = timezone.now()
        with transaction.atomic():
            Transaction.objects.all().delete()
            RequestEvent.objects.all().delete()
            RestockRequest.objects.all().delete()
            Supply.objects.all().delete()
            ApiToken.objects.all().delete()
            Profile.objects.all().delete()
            User.objects.filter(is_superuser=False).delete()

            users = {}
            for username, name, role, department, password, days in USERS:
                first, _, last = name.partition(" ")
                user = User.objects.create_user(
                    username=username,
                    email=f"{name.lower().replace(' ', '.')}@dll.edu.ph" if role != "supplies" else "supplies@dll.edu.ph",
                    password=password,
                    first_name=first,
                    last_name=last,
                )
                user.date_joined = now - timedelta(days=days)
                user.save(update_fields=["date_joined"])
                Profile.objects.create(user=user, role=role, department=department)
                users[username] = (user, name)

            supplies = {}
            for key, name, category, description, qty, minimum, department in SUPPLIES:
                supplies[key] = Supply.objects.create(
                    name=name, category=category, description=description, qty=qty, min_qty=minimum, department=department
                )

            for item_key, txn_type, qty, remarks, user_name, department, days, code in TXNS:
                Transaction.objects.create(
                    date=(now - timedelta(days=days)).date(),
                    item=supplies[item_key],
                    item_name=supplies[item_key].name,
                    type=txn_type,
                    qty=qty,
                    remarks=remarks,
                    user_name=user_name,
                    department=department,
                    request_code=code,
                )

            for code, item_key, qty, reason, sa_username, days, status, supervisor_remarks, supplies_remarks in REQUESTS:
                item = supplies[item_key]
                sa, sa_name = users[sa_username]
                supervisor_name = SUPERVISOR_BY_DEPARTMENT[item.department]
                submitted = now - timedelta(days=days)
                approved = now - timedelta(days=days - 1)
                released = now - timedelta(days=days - 2)
                received = now - timedelta(days=days - 2)
                events = [RequestEvent(request_id=None, at=submitted, actor=sa_name, action="Request submitted",
                                       note=f"Sent to the {item.department} supervisor for review.")]
                req = RestockRequest.objects.create(
                    code=code, item=item, item_name=item.name, category=item.category, qty=qty, reason=reason,
                    department=item.department, requested_by=sa, requested_by_name=sa_name,
                    created_at=submitted, status=status,
                )
                if status in ("pending_supplies", "awaiting_restock", "declined_supplies", "completed"):
                    req.supervisor_name = supervisor_name
                    req.supervisor_remarks = supervisor_remarks
                    req.supervisor_at = approved
                    req.forwarded_at = approved
                    events.append(RequestEvent(request=req, at=approved, actor=supervisor_name,
                                              action="Approved by supervisor", note=supervisor_remarks))
                    events.append(RequestEvent(request=req, at=approved, actor=supervisor_name,
                                              action="Forwarded to supplies office"))
                if status in ("awaiting_restock", "declined_supplies", "completed"):
                    req.supplies_name = SUPPLIES_OFFICE
                    req.supplies_remarks = supplies_remarks
                    req.supplies_at = released
                    action = "Declined by supplies office" if status == "declined_supplies" else "Approved by supplies office"
                    events.append(RequestEvent(request=req, at=released, actor=SUPPLIES_OFFICE, action=action,
                                              note=supplies_remarks))
                if status == "completed":
                    req.received_qty = qty
                    req.received_at = received
                    events.append(RequestEvent(request=req, at=received, actor=sa_name, action="Restock recorded",
                                              note=f"{qty} units added to inventory."))
                req.save()
                for event in events:
                    event.request = req
                    event.save()

            for code, item_key, qty, reason, sa_username, days in COMPLETED_PLANS:
                item = supplies[item_key]
                sa, sa_name = users[sa_username]
                supervisor_name = SUPERVISOR_BY_DEPARTMENT[item.department]
                submitted = now - timedelta(days=days + 3)
                approved = now - timedelta(days=days + 2)
                released = now - timedelta(days=days + 1)
                received = now - timedelta(days=days)
                req = RestockRequest.objects.create(
                    code=code, item=item, item_name=item.name, category=item.category, qty=qty, reason=reason,
                    department=item.department, requested_by=sa, requested_by_name=sa_name,
                    created_at=submitted, status="completed",
                    supervisor_name=supervisor_name, supervisor_remarks="Approved. Endorsed to the supplies office.",
                    supervisor_at=approved, forwarded_at=approved,
                    supplies_name=SUPPLIES_OFFICE, supplies_remarks="Approved for release.", supplies_at=released,
                    received_qty=qty, received_at=received,
                )
                RequestEvent.objects.bulk_create([
                    RequestEvent(request=req, at=submitted, actor=sa_name, action="Request submitted",
                                 note=f"Sent to the {item.department} supervisor for review."),
                    RequestEvent(request=req, at=approved, actor=supervisor_name, action="Approved by supervisor",
                                 note="Approved. Endorsed to the supplies office."),
                    RequestEvent(request=req, at=approved, actor=supervisor_name, action="Forwarded to supplies office"),
                    RequestEvent(request=req, at=released, actor=SUPPLIES_OFFICE, action="Approved by supplies office",
                                 note="Approved for release."),
                    RequestEvent(request=req, at=received, actor=sa_name, action="Restock recorded",
                                 note=f"{qty} units added to inventory."),
                ])
                Transaction.objects.create(
                    date=received.date(), item=item, item_name=item.name, type="RESTOCK", qty=qty,
                    remarks="Request completed - stock received.", user_name=sa_name,
                    department=item.department, request_code=code,
                )

        self.stdout.write(self.style.SUCCESS(
            f"Seeded {len(USERS)} users, {len(SUPPLIES)} supplies, "
            f"{len(REQUESTS) + len(COMPLETED_PLANS)} requests, {len(TXNS) + len(COMPLETED_PLANS)} transactions."
        ))
