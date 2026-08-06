from rest_framework.permissions import BasePermission


class IsRole(BasePermission):
    roles = ()

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in self.roles)


def role_permission(*roles):
    return type("RolePermission", (IsRole,), {"roles": roles})
