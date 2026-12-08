"""JSON API for the SupplyTrack React client.

The client is a single-page app; every mutation returns the caller's freshly
scoped state so the UI never has to guess what changed.
"""

import json
from functools import wraps

from django.contrib.auth import authenticate, get_user_model
from django.db import transaction as db_transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from .models import ApiToken, Profile, RequestEvent, RestockRequest, Supply, Transaction

User = get_user_model()

SA = Profile.ROLE_SA
SUPERVISOR = Profile.ROLE_SUPERVISOR
SUPPLIES = Profile.ROLE_SUPPLIES


def _profile(user):
    profile, _ = Profile.objects.get_or_create(user=user, defaults={"role": SA, "department": ""})
    return profile


def _body(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except (ValueError, UnicodeDecodeError):
        return {}


def _error(message, status=400):
    return JsonResponse({"error": message}, status=status)


def _iso(value):
    return value.isoformat() if value else None


def _user_json(user, profile=None):
    profile = profile or _profile(user)
    return {
        "id": str(user.pk),
        "username": user.username,
        "name": f"{user.first_name} {user.last_name}".strip() or user.username,
        "role": profile.role,
        "email": user.email,
        "department": profile.department or None,
        "active": user.is_active,
        "createdAt": user.date_joined.isoformat(),
    }


def _supply_json(item):
    return {
        "id": str(item.pk),
        "name": item.name,
        "category": item.category,
        "description": item.description,
        "qty": item.qty,
        "min": item.min_qty,
        "department": item.department,
    }


def _txn_json(txn):
    return {
        "id": str(txn.pk),
        "date": txn.date.isoformat(),
        "itemId": str(txn.item_id) if txn.item_id else "",
        "itemName": txn.item_name,
        "type": txn.type,
        "qty": txn.qty,
        "remarks": txn.remarks,
        "user": txn.user_name,
        "department": txn.department,
        "requestCode": txn.request_code or None,
    }


def _request_json(req):
    return {
        "id": str(req.pk),
        "code": req.code,
        "itemId": str(req.item_id) if req.item_id else "",
        "itemName": req.item_name,
        "category": req.category,
        "qty": req.qty,
        "reason": req.reason,
        "department": req.department,
        "requestedById": str(req.requested_by_id) if req.requested_by_id else "",
        "requestedBy": req.requested_by_name,
        "createdAt": req.created_at.isoformat(),
        "status": req.status,
        "supervisorName": req.supervisor_name or None,
        "supervisorRemarks": req.supervisor_remarks or None,
        "supervisorAt": _iso(req.supervisor_at),
        "forwardedAt": _iso(req.forwarded_at),
        "suppliesName": req.supplies_name or None,
        "suppliesRemarks": req.supplies_remarks or None,
        "suppliesAt": _iso(req.supplies_at),
        "receivedQty": req.received_qty,
        "receivedAt": _iso(req.received_at),
        "events": [
            {"at": e.at.isoformat(), "actor": e.actor, "action": e.action, "note": e.note or None}
            for e in req.events.all()
        ],
    }


def state(user):
    profile = _profile(user)
    role, department = profile.role, profile.department

    if user.is_superuser:
        profiles = Profile.objects.select_related("user").all()
        supplies = Supply.objects.all()
        requests = RestockRequest.objects.all()
        txns = Transaction.objects.all()
    elif role == SUPERVISOR:
        profiles = Profile.objects.select_related("user").filter(Q(department=department) | Q(role=SUPERVISOR))
        supplies = Supply.objects.filter(department=department)
        requests = RestockRequest.objects.filter(department=department)
        txns = Transaction.objects.filter(department=department)
    elif role == SUPPLIES:
        profiles = Profile.objects.select_related("user").filter(role=SUPERVISOR)
        supplies = Supply.objects.all()
        requests = RestockRequest.objects.all()
        txns = Transaction.objects.all()
    else:
        profiles = Profile.objects.select_related("user").filter(user=user)
        supplies = Supply.objects.filter(department=department)
        requests = RestockRequest.objects.filter(requested_by=user)
        txns = Transaction.objects.filter(department=department)

    return {
        "user": _user_json(user, profile),
        "users": [_user_json(p.user, p) for p in profiles],
        "supplies": [_supply_json(s) for s in supplies],
        "txns": [_txn_json(t) for t in txns.select_related("item")],
        "requests": [_request_json(r) for r in requests.prefetch_related("events")],
    }


def _ok(user, **extra):
    payload = state(user)
    payload.update(extra)
    return JsonResponse(payload)


def require_token(view):
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        header = request.META.get("HTTP_AUTHORIZATION", "")
        key = header.split(" ", 1)[1].strip() if header.lower().startswith("token ") else ""
        token = ApiToken.objects.select_related("user").filter(key=key).first() if key else None
        if not token or not token.user.is_active:
            return _error("Not authenticated.", 401)
        request.api_user = token.user
        return view(request, *args, **kwargs)

    return wrapper


def _guard(user, role=None, department=None):
    """Return an error string when the caller fails a role/department rule."""
    profile = _profile(user)
    if role and profile.role != role:
        return "You are not allowed to perform this action."
    if department is not None and profile.department != department:
        return "This record belongs to another department."
    return None


# --- authentication -------------------------------------------------------


@csrf_exempt
def login_view(request):
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    body = _body(request)
    username = (body.get("username") or "").strip()
    password = body.get("password") or ""
    if not username or not password:
        return _error("Enter both username and password.", 401)
    user = authenticate(request, username=username, password=password)
    if user is None:
        return _error("Incorrect username or password.", 401)
    if not user.is_active:
        return _error("This account is deactivated. Contact your supervisor.", 403)
    token, _ = ApiToken.objects.get_or_create(user=user)
    payload = state(user)
    return JsonResponse({"token": token.key, "state": payload})


@csrf_exempt
@require_token
def logout_view(request):
    ApiToken.objects.filter(user=request.api_user).delete()
    return JsonResponse({"ok": True})


@require_token
def state_view(request):
    if request.method != "GET":
        return _error("Method not allowed.", 405)
    return JsonResponse(state(request.api_user))


def health_view(request):
    return JsonResponse({"status": "ok", "service": "inventory-tracker"})


# --- inventory ------------------------------------------------------------


@csrf_exempt
@require_token
def supplies_view(request):
    user = request.api_user
    profile = _profile(user)
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    if profile.role != SA or not profile.department:
        return _error("Only student assistants can manage inventory.")
    body = _body(request)
    name = (body.get("name") or "").strip()
    category = (body.get("category") or "").strip()
    description = (body.get("description") or "").strip()
    qty = body.get("qty")
    minimum = body.get("min")
    if not name or not category:
        return _error("Supply name and category are required.")
    if not isinstance(qty, int) or isinstance(qty, bool) or qty < 0:
        return _error("Opening quantity must be a whole number of 0 or more.")
    if not isinstance(minimum, int) or isinstance(minimum, bool) or minimum < 0:
        return _error("Minimum stock level must be a whole number of 0 or more.")

    with db_transaction.atomic():
        item = Supply.objects.create(
            name=name, category=category, description=description, qty=qty, min_qty=minimum, department=profile.department
        )
        if qty > 0:
            Transaction.objects.create(
                item=item,
                item_name=item.name,
                type=Transaction.RESTOCK,
                qty=qty,
                remarks="Opening balance",
                user_name=_user_json(user, profile)["name"],
                department=profile.department,
            )
    return _ok(user)


@csrf_exempt
@require_token
def supply_detail_view(request, pk):
    user = request.api_user
    profile = _profile(user)
    item = Supply.objects.filter(pk=pk).first()
    if request.method == "DELETE":
        if profile.role != SA:
            return _error("Only student assistants can manage inventory.")
        if not item or item.department != profile.department:
            return _error("Supply item not found in your department.")
        item.delete()
        return _ok(user)

    if request.method != "PATCH":
        return _error("Method not allowed.", 405)
    if profile.role != SA:
        return _error("Only student assistants can manage inventory.")
    if not item or item.department != profile.department:
        return _error("Supply item not found in your department.")
    body = _body(request)
    name = (body.get("name") or "").strip()
    category = (body.get("category") or "").strip()
    minimum = body.get("min")
    if not name or not category:
        return _error("Supply name and category are required.")
    if not isinstance(minimum, int) or isinstance(minimum, bool) or minimum < 0:
        return _error("Minimum stock level must be a whole number of 0 or more.")
    item.name = name
    item.category = category
    item.description = (body.get("description") or "").strip()
    item.min_qty = minimum
    item.save()
    return _ok(user)


@csrf_exempt
@require_token
def consume_view(request, pk):
    user = request.api_user
    profile = _profile(user)
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    if profile.role != SA or not profile.department:
        return _error("Only student assistants can consume supplies.")
    item = Supply.objects.filter(pk=pk, department=profile.department).first()
    if not item:
        return _error("Please select a supply item.")
    body = _body(request)
    qty = body.get("qty")
    remarks = (body.get("remarks") or "").strip()
    if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
        return _error("Quantity must be a whole number greater than zero.")
    if not remarks:
        return _error("Please state the purpose of consumption.")
    if qty > item.qty:
        return _error(f"Cannot release {qty}. Only {item.qty} available.")

    with db_transaction.atomic():
        item.qty -= qty
        item.save(update_fields=["qty"])
        Transaction.objects.create(
            item=item,
            item_name=item.name,
            type=Transaction.CONSUME,
            qty=qty,
            remarks=remarks,
            user_name=_user_json(user, profile)["name"],
            department=profile.department,
        )
    return _ok(user)


# --- restock request workflow --------------------------------------------


@csrf_exempt
@require_token
def requests_view(request):
    user = request.api_user
    profile = _profile(user)
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    if profile.role != SA or not profile.department:
        return _error("Only student assistants can submit restock requests.")
    body = _body(request)
    item = Supply.objects.filter(pk=body.get("itemId"), department=profile.department).first()
    if not item:
        return _error("Please select a supply item.")
    qty = body.get("qty")
    reason = (body.get("reason") or "").strip()
    if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
        return _error("Requested quantity must be a whole number greater than zero.")
    if not reason:
        return _error("Please explain why the restock is needed.")

    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req = RestockRequest.objects.create(
            code=RestockRequest.next_code(),
            item=item,
            item_name=item.name,
            category=item.category,
            qty=qty,
            reason=reason,
            department=profile.department,
            requested_by=user,
            requested_by_name=name,
            created_at=now,
        )
        RequestEvent.objects.create(
            request=req,
            at=now,
            actor=name,
            action="Request submitted",
            note="Sent to the department supervisor for review.",
        )
    return _ok(user)


def _request_for(user, profile, pk, role):
    req = RestockRequest.objects.filter(pk=pk).first()
    if profile.role != role:
        return None, {
            SUPERVISOR: "Only supervisors can respond to requests.",
            SUPPLIES: "Only the supplies office can respond to forwarded requests.",
        }.get(role, "Not allowed.")
    if not req:
        return None, "Request not found."
    if role == SUPERVISOR and (not profile.department or req.department != profile.department):
        return None, "You can only manage requests from your own department."
    return req, None


@csrf_exempt
@require_token
def supervisor_approve_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req, error = _request_for(user, profile, pk, SUPERVISOR)
    if error:
        return _error(error, 403 if error.startswith("Only") else 400)
    if req.status != RestockRequest.PENDING_SUPERVISOR:
        return _error("This request is no longer awaiting supervisor approval.")
    remarks = (_body(request).get("remarks") or "").strip()
    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req.status = RestockRequest.APPROVED_SUPERVISOR
        req.supervisor_name = name
        req.supervisor_remarks = remarks
        req.supervisor_at = now
        req.save()
        RequestEvent.objects.create(request=req, at=now, actor=name, action="Approved by supervisor", note=remarks)
    return _ok(user)


@csrf_exempt
@require_token
def supervisor_decline_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req, error = _request_for(user, profile, pk, SUPERVISOR)
    if error:
        return _error(error, 403 if error.startswith("Only") else 400)
    if req.status != RestockRequest.PENDING_SUPERVISOR:
        return _error("This request is no longer awaiting supervisor approval.")
    reason = (_body(request).get("reason") or "").strip()
    if not reason:
        return _error("Please give a reason for declining the request.")
    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req.status = RestockRequest.DECLINED_SUPERVISOR
        req.supervisor_name = name
        req.supervisor_remarks = reason
        req.supervisor_at = now
        req.save()
        RequestEvent.objects.create(request=req, at=now, actor=name, action="Declined by supervisor", note=reason)
    return _ok(user)


@csrf_exempt
@require_token
def forward_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req, error = _request_for(user, profile, pk, SUPERVISOR)
    if error:
        return _error(error, 403 if error.startswith("Only") else 400)
    if req.status != RestockRequest.APPROVED_SUPERVISOR:
        return _error("Only supervisor-approved requests can be forwarded.")
    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req.status = RestockRequest.PENDING_SUPPLIES
        req.forwarded_at = now
        req.save()
        RequestEvent.objects.create(request=req, at=now, actor=name, action="Forwarded to supplies office")
    return _ok(user)


@csrf_exempt
@require_token
def supplies_approve_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req, error = _request_for(user, profile, pk, SUPPLIES)
    if error:
        return _error(error, 403 if error.startswith("Only") else 400)
    if req.status != RestockRequest.PENDING_SUPPLIES:
        return _error("This request is not awaiting the supplies office.")
    remarks = (_body(request).get("remarks") or "").strip()
    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req.status = RestockRequest.AWAITING_RESTOCK
        req.supplies_name = name
        req.supplies_remarks = remarks
        req.supplies_at = now
        req.save()
        RequestEvent.objects.create(request=req, at=now, actor=name, action="Approved by supplies office", note=remarks)
    return _ok(user)


@csrf_exempt
@require_token
def supplies_decline_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req, error = _request_for(user, profile, pk, SUPPLIES)
    if error:
        return _error(error, 403 if error.startswith("Only") else 400)
    if req.status != RestockRequest.PENDING_SUPPLIES:
        return _error("This request is not awaiting the supplies office.")
    reason = (_body(request).get("reason") or "").strip()
    if not reason:
        return _error("Please give a reason for declining the request.")
    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        req.status = RestockRequest.DECLINED_SUPPLIES
        req.supplies_name = name
        req.supplies_remarks = reason
        req.supplies_at = now
        req.save()
        RequestEvent.objects.create(request=req, at=now, actor=name, action="Declined by supplies office", note=reason)
    return _ok(user)


@csrf_exempt
@require_token
def receive_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    req = RestockRequest.objects.filter(pk=pk).first()
    if profile.role != SA or not profile.department:
        return _error("Only student assistants can record restocks.", 403)
    if not req or req.department != profile.department:
        return _error("This request is not in your department.")
    if req.status != RestockRequest.AWAITING_RESTOCK:
        return _error("This request has not been approved by the supplies office yet.")
    body = _body(request)
    qty = body.get("qty")
    remarks = (body.get("remarks") or "").strip()
    if not isinstance(qty, int) or isinstance(qty, bool) or qty <= 0:
        return _error("Received quantity must be a whole number greater than zero.")
    item = Supply.objects.filter(pk=req.item_id).first()
    if not item:
        return _error("The supply item for this request no longer exists.")

    now = timezone.now()
    name = _user_json(user, profile)["name"]
    with db_transaction.atomic():
        item.qty += qty
        item.save(update_fields=["qty"])
        Transaction.objects.create(
            item=item,
            item_name=req.item_name,
            type=Transaction.RESTOCK,
            qty=qty,
            remarks=remarks or f"Restock for {req.code}",
            user_name=name,
            department=req.department,
            request_code=req.code,
        )
        req.status = RestockRequest.COMPLETED
        req.received_qty = qty
        req.received_at = now
        req.save()
        RequestEvent.objects.create(
            request=req, at=now, actor=name, action="Restock recorded", note=f"{qty} units added to inventory."
        )
    return _ok(user)


# --- accounts -------------------------------------------------------------


def _split_name(name):
    parts = name.split()
    return (parts[0], " ".join(parts[1:])) if parts else ("", "")


@csrf_exempt
@require_token
def accounts_view(request):
    user, profile = request.api_user, _profile(request.api_user)
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    if profile.role != SUPERVISOR or not profile.department:
        return _error("Only supervisors can create accounts.", 403)
    body = _body(request)
    name = (body.get("name") or "").strip()
    username = (body.get("username") or "").strip()
    email = (body.get("email") or "").strip()
    password = body.get("password") or ""
    role = body.get("role")
    department = (body.get("department") or "").strip()
    if not name or not username or not email or not password:
        return _error("All fields are required.")
    if role not in (SA, SUPERVISOR):
        return _error("Choose a valid role.")
    if role == SA and department != profile.department:
        return _error(f"You can only create student assistants for {profile.department}.")
    if role == SUPERVISOR and Profile.objects.filter(role=SUPERVISOR, department=department).exists():
        return _error(f"{department} already has a supervisor.")
    if User.objects.filter(username__iexact=username).exists():
        return _error("That username is already taken.")

    first, last = _split_name(name)
    with db_transaction.atomic():
        account = User.objects.create_user(username=username, email=email, password=password, first_name=first, last_name=last)
        Profile.objects.create(user=account, role=role, department=department)
    return _ok(user)


@csrf_exempt
@require_token
def account_detail_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    if request.method != "PATCH":
        return _error("Method not allowed.", 405)
    target = User.objects.filter(pk=pk).select_related("profile").first()
    if profile.role != SUPERVISOR:
        return _error("Only supervisors can manage accounts.", 403)
    if not target:
        return _error("Account not found.", 404)
    target_profile = _profile(target)
    is_own_department_sa = target_profile.role == SA and target_profile.department == profile.department
    if not is_own_department_sa and target.pk != user.pk:
        return _error("You can only manage student assistants in your own department.", 403)
    body = _body(request)
    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip()
    if not name or not email:
        return _error("Name and email are required.")
    first, last = _split_name(name)
    target.first_name = first
    target.last_name = last
    target.email = email
    if body.get("password"):
        target.set_password(body["password"])
    target.save()
    return _ok(user)


@csrf_exempt
@require_token
def account_active_view(request, pk):
    user, profile = request.api_user, _profile(request.api_user)
    if request.method != "POST":
        return _error("Method not allowed.", 405)
    target = User.objects.filter(pk=pk).select_related("profile").first()
    if profile.role != SUPERVISOR:
        return _error("Only supervisors can manage accounts.", 403)
    if not target:
        return _error("Account not found.", 404)
    if target.pk == user.pk:
        return _error("You cannot deactivate your own account.")
    target_profile = _profile(target)
    if target_profile.role != SA or target_profile.department != profile.department:
        return _error("You can only manage student assistants in your own department.", 403)
    active = bool(_body(request).get("active"))
    target.is_active = active
    target.save(update_fields=["is_active"])
    if not active:
        ApiToken.objects.filter(user=target).delete()
    return _ok(user)
