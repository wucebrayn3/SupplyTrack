from django.urls import path

from . import api

urlpatterns = [
    path("health/", api.health_view),
    path("login/", api.login_view),
    path("logout/", api.logout_view),
    path("state/", api.state_view),
    path("supplies/", api.supplies_view),
    path("supplies/<int:pk>/", api.supply_detail_view),
    path("supplies/<int:pk>/consume/", api.consume_view),
    path("requests/", api.requests_view),
    path("requests/<int:pk>/approve-supervisor/", api.supervisor_approve_view),
    path("requests/<int:pk>/decline-supervisor/", api.supervisor_decline_view),
    path("requests/<int:pk>/forward/", api.forward_view),
    path("requests/<int:pk>/approve-supplies/", api.supplies_approve_view),
    path("requests/<int:pk>/decline-supplies/", api.supplies_decline_view),
    path("requests/<int:pk>/receive/", api.receive_view),
    path("accounts/", api.accounts_view),
    path("accounts/<int:pk>/", api.account_detail_view),
    path("accounts/<int:pk>/active/", api.account_active_view),
]
