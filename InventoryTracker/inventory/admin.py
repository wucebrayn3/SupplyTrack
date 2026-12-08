from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import ApiToken, Profile, RequestEvent, RestockRequest, Supply, Transaction

User = get_user_model()


class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False
    extra = 1
    verbose_name_plural = "Role and department"


class UserAdmin(BaseUserAdmin):
    inlines = [ProfileInline]
    list_display = ("username", "get_full_name", "email", "role", "department", "is_active", "is_superuser")

    @admin.display(description="Role")
    def role(self, obj):
        return getattr(obj.profile, "role", "—")

    @admin.display(description="Department")
    def department(self, obj):
        return getattr(obj.profile, "department", "") or "—"


admin.site.unregister(User)
admin.site.register(User, UserAdmin)


class RequestEventInline(admin.TabularInline):
    model = RequestEvent
    extra = 0
    readonly_fields = ("at", "actor", "action", "note")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "department")
    list_filter = ("role", "department")
    search_fields = ("user__username", "user__first_name", "user__last_name")


@admin.register(Supply)
class SupplyAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "department", "qty", "min_qty")
    list_filter = ("department", "category")
    search_fields = ("name",)


@admin.register(RestockRequest)
class RestockRequestAdmin(admin.ModelAdmin):
    list_display = ("code", "item_name", "department", "qty", "status", "requested_by_name", "created_at")
    list_filter = ("status", "department")
    search_fields = ("code", "item_name", "requested_by_name")
    inlines = [RequestEventInline]


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ("date", "type", "item_name", "qty", "department", "user_name", "request_code")
    list_filter = ("type", "department")
    search_fields = ("item_name", "user_name", "request_code")


@admin.register(ApiToken)
class ApiTokenAdmin(admin.ModelAdmin):
    list_display = ("user", "created_at")
    readonly_fields = ("key",)
