"""Account preferences are only ever read and changed by the session owner."""
from django.contrib.auth import logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.response import Response

from .models import UserProfile
from .views import AuthThrottle


FLAGS = ("notify_family", "notify_comments", "notify_likes")


def serialize_preferences(user):
    return {
        "profile_visibility": user.profile_visibility,
        "has_password": user.has_usable_password(),
        **{key: getattr(user, key) for key in FLAGS},
    }


@api_view(["GET", "PATCH"])
def preferences(request):
    user = request.user
    if request.method == "PATCH":
        data = request.data
        if not isinstance(data, dict) or not data or set(data).difference((*FLAGS, "profile_visibility")):
            return Response("Choose a setting to update.", status=400)
        if "profile_visibility" in data and data["profile_visibility"] not in ("circle", "everyone", "connections", "private"):
            return Response("Choose who can see your profile.", status=400)
        if any(type(data[key]) is not bool for key in FLAGS if key in data):
            return Response("Choose whether to receive each notification.", status=400)
        for key, value in data.items():
            setattr(user, key, value)
        user.save(update_fields=list(data))
    return Response(serialize_preferences(user))


def password_confirmed(request, user):
    password = request.data.get("current_password") if isinstance(request.data, dict) else None
    return isinstance(password, str) and user.check_password(password)


@api_view(["POST"])
@throttle_classes([AuthThrottle])
def change_password(request):
    user = request.user
    if not password_confirmed(request, user):
        return Response("Your current password is incorrect.", status=400)
    password = request.data.get("new_password")
    if not isinstance(password, str) or password == request.data["current_password"]:
        return Response("Choose a different password.", status=400)
    try:
        validate_password(password, user)
    except ValidationError as error:
        return Response(" ".join(error.messages), status=400)
    user.set_password(password)
    user.save(update_fields=["password"])
    update_session_auth_hash(request, user)
    return Response("Password updated.")


@api_view(["POST"])
@throttle_classes([AuthThrottle])
def deactivate_account(request):
    with transaction.atomic():
        user = UserProfile.objects.select_for_update().get(pk=request.user.pk)
        if not password_confirmed(request, user):
            return Response("Your current password is incorrect.", status=400)
        if user.created_families.exists():
            return Response("Leave the HeartBoxes you manage before deactivating your account.", status=409)
        user.is_active = False
        user.save(update_fields=["is_active"])
    logout(request)
    return Response(status=204)
