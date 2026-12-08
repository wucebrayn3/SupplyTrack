import secrets

from django.conf import settings
from django.db import models
from django.utils import timezone


class Profile(models.Model):
    ROLE_SA = "sa"
    ROLE_SUPERVISOR = "supervisor"
    ROLE_SUPPLIES = "supplies"
    ROLE_CHOICES = [
        (ROLE_SA, "Student Assistant"),
        (ROLE_SUPERVISOR, "Supervisor"),
        (ROLE_SUPPLIES, "Supplies Office"),
    ]

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_SA)
    department = models.CharField(max_length=20, blank=True, default="")

    def __str__(self):
        return f"{self.user.get_username()} · {self.role}"


def generate_api_token():
    return secrets.token_hex(24)


class ApiToken(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="api_token")
    key = models.CharField(max_length=64, unique=True, default=generate_api_token)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Token for {self.user.get_username()}"


class Supply(models.Model):
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=40)
    description = models.CharField(max_length=200, blank=True, default="")
    qty = models.PositiveIntegerField(default=0)
    min_qty = models.PositiveIntegerField(default=0)
    department = models.CharField(max_length=20, db_index=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["id"]
        verbose_name_plural = "supplies"

    def __str__(self):
        return f"{self.name} · {self.department}"


class RestockRequest(models.Model):
    PENDING_SUPERVISOR = "pending_supervisor"
    APPROVED_SUPERVISOR = "approved_supervisor"
    PENDING_SUPPLIES = "pending_supplies"
    AWAITING_RESTOCK = "awaiting_restock"
    COMPLETED = "completed"
    DECLINED_SUPERVISOR = "declined_supervisor"
    DECLINED_SUPPLIES = "declined_supplies"
    STATUS_CHOICES = [
        (PENDING_SUPERVISOR, "Pending supervisor"),
        (APPROVED_SUPERVISOR, "Awaiting forward"),
        (PENDING_SUPPLIES, "At supplies office"),
        (AWAITING_RESTOCK, "Ready to restock"),
        (COMPLETED, "Completed"),
        (DECLINED_SUPERVISOR, "Declined by supervisor"),
        (DECLINED_SUPPLIES, "Declined by supplies"),
    ]

    code = models.CharField(max_length=24, unique=True)
    item = models.ForeignKey(Supply, null=True, blank=True, on_delete=models.SET_NULL, related_name="requests")
    item_name = models.CharField(max_length=120)
    category = models.CharField(max_length=40)
    qty = models.PositiveIntegerField()
    reason = models.TextField()
    department = models.CharField(max_length=20, db_index=True)
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="restock_requests"
    )
    requested_by_name = models.CharField(max_length=120)
    created_at = models.DateTimeField(default=timezone.now)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default=PENDING_SUPERVISOR)
    supervisor_name = models.CharField(max_length=120, blank=True, default="")
    supervisor_remarks = models.TextField(blank=True, default="")
    supervisor_at = models.DateTimeField(null=True, blank=True)
    forwarded_at = models.DateTimeField(null=True, blank=True)
    supplies_name = models.CharField(max_length=120, blank=True, default="")
    supplies_remarks = models.TextField(blank=True, default="")
    supplies_at = models.DateTimeField(null=True, blank=True)
    received_qty = models.PositiveIntegerField(null=True, blank=True)
    received_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.code} · {self.item_name}"

    @classmethod
    def next_code(cls):
        year = timezone.now().year
        highest = 0
        for code in cls.objects.filter(code__startswith=f"REQ-{year}-").values_list("code", flat=True):
            try:
                highest = max(highest, int(code.rsplit("-", 1)[1]))
            except (IndexError, ValueError):
                continue
        return f"REQ-{year}-{highest + 1:03d}"


class RequestEvent(models.Model):
    request = models.ForeignKey(RestockRequest, on_delete=models.CASCADE, related_name="events")
    at = models.DateTimeField(default=timezone.now)
    actor = models.CharField(max_length=120)
    action = models.CharField(max_length=120)
    note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["at", "id"]

    def __str__(self):
        return f"{self.action} · {self.actor}"


class Transaction(models.Model):
    RESTOCK = "RESTOCK"
    CONSUME = "CONSUME"
    TYPE_CHOICES = [(RESTOCK, "Restock"), (CONSUME, "Consume")]

    date = models.DateField(default=timezone.localdate)
    item = models.ForeignKey(Supply, null=True, blank=True, on_delete=models.SET_NULL, related_name="transactions")
    item_name = models.CharField(max_length=120)
    type = models.CharField(max_length=12, choices=TYPE_CHOICES)
    qty = models.PositiveIntegerField()
    remarks = models.CharField(max_length=200, blank=True, default="")
    user_name = models.CharField(max_length=120)
    department = models.CharField(max_length=20, db_index=True)
    request_code = models.CharField(max_length=24, blank=True, default="")

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.type} {self.qty} × {self.item_name}"
