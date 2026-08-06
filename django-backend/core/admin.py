from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import (
    Appointment,
    ChatRoom,
    DoctorProfile,
    Follow,
    Meeting,
    Message,
    Notification,
    OutbreakAlert,
    PatientProfile,
    Report,
    Review,
    Symptom,
    User,
)


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    model = User
    list_display = ("email", "name", "role", "is_active", "is_staff")
    list_filter = ("role", "is_active", "is_staff")
    ordering = ("email",)
    fieldsets = UserAdmin.fieldsets + (("Healthcare", {"fields": ("name", "role")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Healthcare", {"fields": ("email", "name", "role")}),)


for model in [
    DoctorProfile,
    PatientProfile,
    Appointment,
    Symptom,
    Report,
    OutbreakAlert,
    Review,
    Follow,
    ChatRoom,
    Message,
    Meeting,
    Notification,
]:
    admin.site.register(model)
