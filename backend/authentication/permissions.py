from rest_framework.permissions import BasePermission


class HasRolePermission(BasePermission):
    """
    Enforces backend Role-Based Access Control (RBAC) against `view.required_permission`
    or `view.allowed_roles`. Never trusts client-supplied role hints.
    """

    message = "Your assigned healthcare role does not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not getattr(user, "is_active", False):
            return False

        allowed_roles = getattr(view, "allowed_roles", None)
        if allowed_roles is not None and not user.has_any_role(allowed_roles):
            return False

        required_perm = getattr(view, "required_permission", None)
        if required_perm:
            if isinstance(required_perm, (list, tuple, set)):
                return any(user.has_role_permission(p) for p in required_perm)
            return user.has_role_permission(required_perm)

        return True
