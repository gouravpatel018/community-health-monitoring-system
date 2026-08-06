from django.urls import path

from . import views

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/token/refresh/", views.TokenRefreshView.as_view()),
    path("doctors/profile/", views.DoctorProfileView.as_view()),
    path("doctors/list/", views.list_doctors),
    path("doctors/reviews/", views.create_review),
    path("doctors/reviews/eligible/", views.review_eligible_doctors),
    path("doctors/<int:doctor_id>/reviews/", views.doctor_reviews),
    path("doctors/follow/", views.follows),
    path("patients/profile/", views.PatientProfileView.as_view()),
    path("appointments/", views.AppointmentListCreateView.as_view()),
    path("appointments/<int:pk>/cancel/", views.cancel_appointment),
    path("appointments/<int:pk>/status/", views.update_appointment_status),
    path("reports/symptoms/", views.symptoms),
    path("reports/", views.ReportListCreateView.as_view()),
    path("analytics/alerts/", views.list_alerts),
    path("analytics/alerts/<int:pk>/", views.get_alert),
    path("notifications/", views.notifications),
    path("notifications/read-all/", views.mark_all_notifications_read),
    path("notifications/<int:pk>/read/", views.mark_notification_read),
    path("chat/rooms/", views.ChatRoomsView.as_view()),
    path("chat/rooms/<int:room_id>/messages/", views.room_messages),
    path("meetings/", views.MeetingsView.as_view()),
    path("meetings/<int:pk>/status/", views.update_meeting_status),
    path("meetings/<int:pk>/call/", views.start_meeting_call),
    path("meetings/<int:pk>/reject-call/", views.reject_meeting_call),
]
