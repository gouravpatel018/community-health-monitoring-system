from datetime import timedelta

from django.conf import settings
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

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
from .permissions import role_permission
from .serializers import (
    AppointmentCreateSerializer,
    AppointmentSerializer,
    AuthSerializer,
    ChatRoomSerializer,
    DoctorProfileSerializer,
    FollowSerializer,
    MeetingCreateSerializer,
    MeetingSerializer,
    MessageSerializer,
    NotificationSerializer,
    OutbreakAlertSerializer,
    PatientProfileSerializer,
    RegisterSerializer,
    ReportCreateSerializer,
    ReportSerializer,
    ReviewSerializer,
    SymptomSerializer,
    auth_payload,
)


def symptom_signature(symptoms):
    return "|".join(sorted(symptom.name.lower().strip() for symptom in symptoms))


def create_notification(user, type, content):
    return Notification.objects.create(user=user, type=type, content=content)


def send_call_event(user_id, payload):
    channel_layer = get_channel_layer()
    async_to_sync(channel_layer.group_send)(
        f"user_calls_{user_id}",
        {"type": "call.event", "payload": payload},
    )


def fixed_appointment_exists(patient, doctor):
    return Appointment.objects.filter(patient=patient, doctor=doctor, status=Appointment.Status.BOOKED).exists()


def stop_video_meetings_for_appointment(appointment):
    channel_layer = get_channel_layer()
    meetings = Meeting.objects.filter(patient=appointment.patient, doctor=appointment.doctor).exclude(status=Meeting.Status.CANCELLED)
    for meeting in meetings:
        async_to_sync(channel_layer.group_send)(
            f"video_{meeting.room_id}",
            {
                "type": "video.signal",
                "payload": {
                    "type": "appointment_cancelled",
                    "meetingId": meeting.id,
                    "message": "Appointment was cancelled. Video call has ended.",
                },
                "sender": None,
            },
        )
        send_call_event(
            appointment.patient_id,
            {"type": "appointment_cancelled", "meeting": MeetingSerializer(meeting).data},
        )
        send_call_event(
            appointment.doctor_id,
            {"type": "appointment_cancelled", "meeting": MeetingSerializer(meeting).data},
        )
        meeting.status = Meeting.Status.CANCELLED
        meeting.save(update_fields=["status", "updated_at"])


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = AuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(auth_payload(serializer.validated_data["user"]))


class TokenRefreshView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get("refresh")
        if not token:
            return Response({"detail": "Refresh token is required."}, status=status.HTTP_400_BAD_REQUEST)
        refresh = RefreshToken(token)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})


class DoctorProfileView(APIView):
    permission_classes = [role_permission(User.Role.DOCTOR)]

    def get(self, request):
        profile = get_object_or_404(DoctorProfile.objects.select_related("user"), user=request.user)
        return Response(DoctorProfileSerializer(profile).data)

    def post(self, request):
        if DoctorProfile.objects.filter(user=request.user).exists():
            return Response({"detail": "Doctor profile already exists. Use PUT to update."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = DoctorProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save(user=request.user)
        return Response(DoctorProfileSerializer(profile).data, status=status.HTTP_201_CREATED)

    def put(self, request):
        profile = get_object_or_404(DoctorProfile, user=request.user)
        serializer = DoctorProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return Response(DoctorProfileSerializer(serializer.save()).data)


class PatientProfileView(APIView):
    permission_classes = [role_permission(User.Role.PATIENT)]

    def get(self, request):
        profile = get_object_or_404(PatientProfile.objects.select_related("user"), user=request.user)
        return Response(PatientProfileSerializer(profile).data)

    def post(self, request):
        if PatientProfile.objects.filter(user=request.user).exists():
            return Response({"detail": "Patient profile already exists. Use PUT to update."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = PatientProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = serializer.save(user=request.user)
        return Response(PatientProfileSerializer(profile).data, status=status.HTTP_201_CREATED)

    def put(self, request):
        profile = get_object_or_404(PatientProfile, user=request.user)
        serializer = PatientProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        return Response(PatientProfileSerializer(serializer.save()).data)


@api_view(["GET"])
def list_doctors(request):
    doctors = DoctorProfile.objects.filter(is_active=True, user__is_active=True).select_related("user")
    specialization = request.query_params.get("specialization")
    city = request.query_params.get("city")
    if specialization:
        doctors = doctors.filter(specialization__icontains=specialization)
    if city:
        doctors = doctors.filter(city__icontains=city)
    return Response(DoctorProfileSerializer(doctors.order_by("-rating"), many=True).data)


class AppointmentListCreateView(APIView):
    def get(self, request):
        appointments = Appointment.objects.select_related("doctor", "patient")
        if request.user.role == User.Role.DOCTOR:
            appointments = appointments.filter(doctor=request.user)
        elif request.user.role == User.Role.PATIENT:
            appointments = appointments.filter(patient=request.user)
        return Response(AppointmentSerializer(appointments.order_by("-scheduled_time"), many=True).data)

    def post(self, request):
        if request.user.role not in [User.Role.PATIENT, User.Role.DOCTOR]:
            return Response({"detail": "Only patients and doctors can request appointments."}, status=status.HTTP_403_FORBIDDEN)
        serializer = AppointmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data["doctor"].id == request.user.id:
            return Response({"detail": "You cannot request an appointment with yourself."}, status=status.HTTP_400_BAD_REQUEST)
        appointment = serializer.save(patient=request.user, status=Appointment.Status.REQUESTED)
        create_notification(
            appointment.doctor,
            Notification.Type.APPOINTMENT,
            f"{request.user.name} requested an appointment for {appointment.scheduled_time}.",
        )
        return Response(AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
def cancel_appointment(request, pk):
    appointment = get_object_or_404(Appointment, id=pk)
    if request.user.id not in [appointment.patient_id, appointment.doctor_id] and request.user.role != User.Role.ADMIN:
        return Response({"detail": "You are not part of this appointment."}, status=status.HTTP_403_FORBIDDEN)
    if appointment.status not in [Appointment.Status.REQUESTED, Appointment.Status.BOOKED]:
        return Response({"detail": "Only requested or booked appointments can be cancelled."}, status=status.HTTP_400_BAD_REQUEST)
    was_booked = appointment.status == Appointment.Status.BOOKED
    appointment.status = Appointment.Status.CANCELLED
    appointment.save(update_fields=["status", "updated_at"])
    recipient = appointment.doctor if request.user.id == appointment.patient_id else appointment.patient
    create_notification(recipient, Notification.Type.APPOINTMENT, f"{request.user.name} cancelled the appointment for {appointment.scheduled_time}.")
    if was_booked:
        stop_video_meetings_for_appointment(appointment)
    return Response(AppointmentSerializer(appointment).data)


@api_view(["PATCH"])
def update_appointment_status(request, pk):
    appointment = get_object_or_404(Appointment, id=pk)
    allowed = request.user.role == User.Role.ADMIN or appointment.doctor_id == request.user.id
    if not allowed:
        return Response({"detail": "Only the doctor can update appointment status."}, status=status.HTTP_403_FORBIDDEN)

    next_status = request.data.get("status", appointment.status)
    valid_transitions = {
        Appointment.Status.REQUESTED: [Appointment.Status.BOOKED, Appointment.Status.CANCELLED],
        Appointment.Status.BOOKED: [Appointment.Status.COMPLETED, Appointment.Status.CANCELLED],
    }
    if next_status not in valid_transitions.get(appointment.status, []):
        return Response({"detail": f"Cannot change appointment from {appointment.status} to {next_status}."}, status=status.HTTP_400_BAD_REQUEST)
    if next_status == Appointment.Status.BOOKED and Appointment.objects.filter(
        doctor=appointment.doctor,
        scheduled_time=appointment.scheduled_time,
        status=Appointment.Status.BOOKED,
    ).exclude(id=appointment.id).exists():
        return Response({"detail": "This time slot is already booked."}, status=status.HTTP_400_BAD_REQUEST)

    appointment.status = next_status
    appointment.save(update_fields=["status", "updated_at"])
    if next_status == Appointment.Status.BOOKED:
        content = f"Dr. {appointment.doctor.name} accepted your appointment for {appointment.scheduled_time}."
    elif next_status == Appointment.Status.CANCELLED:
        content = f"Dr. {appointment.doctor.name} rejected your appointment request for {appointment.scheduled_time}."
    else:
        content = f"Your appointment with Dr. {appointment.doctor.name} is marked {next_status.lower()}."
    create_notification(appointment.patient, Notification.Type.APPOINTMENT, content)
    if next_status == Appointment.Status.CANCELLED:
        stop_video_meetings_for_appointment(appointment)
    return Response(AppointmentSerializer(appointment).data)


@api_view(["GET", "POST"])
def symptoms(request):
    if request.method == "GET":
        qs = Symptom.objects.filter(is_active=True).order_by("name")
        return Response(SymptomSerializer(qs, many=True).data)
    if request.user.role != User.Role.ADMIN:
        return Response({"detail": "Only admins can create symptoms."}, status=status.HTTP_403_FORBIDDEN)
    serializer = SymptomSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    return Response(SymptomSerializer(serializer.save()).data, status=status.HTTP_201_CREATED)


def check_outbreak(city, signature):
    since = timezone.now() - timedelta(days=1)
    count = Report.objects.filter(city=city, symptom_signature=signature, created_at__gte=since).count()
    if count < settings.OUTBREAK_THRESHOLD:
        return None
    alert, _ = OutbreakAlert.objects.update_or_create(
        city=city,
        symptom_signature=signature,
        date=timezone.localdate(),
        defaults={"count": count, "threshold_crossed_at": timezone.now()},
    )
    for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
        create_notification(admin, Notification.Type.ALERT, f"Outbreak signal in {city}: {signature} reached {count} reports.")
    return alert


class ReportListCreateView(APIView):
    def get(self, request):
        reports = Report.objects.prefetch_related("symptom_ids").select_related("patient")
        if request.user.role == User.Role.PATIENT:
            reports = reports.filter(patient=request.user)
        elif request.user.role == User.Role.DOCTOR:
            patient_ids = (
                Appointment.objects.filter(doctor=request.user, status__in=[Appointment.Status.BOOKED, Appointment.Status.COMPLETED])
                .values_list("patient_id", flat=True)
                .distinct()
            )
            reports = reports.filter(patient_id__in=patient_ids)
        return Response(ReportSerializer(reports.order_by("-created_at"), many=True).data)

    def post(self, request):
        if request.user.role != User.Role.PATIENT:
            return Response({"detail": "Only patients can create reports."}, status=status.HTTP_403_FORBIDDEN)
        serializer = ReportCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        symptoms_list = serializer.symptoms
        signature = symptom_signature(symptoms_list)
        report = Report.objects.create(
            patient=request.user,
            city=serializer.validated_data["city"],
            notes=serializer.validated_data.get("notes", ""),
            symptom_signature=signature,
            latitude=serializer.validated_data["latitude"],
            longitude=serializer.validated_data["longitude"],
        )
        report.symptom_ids.set(symptoms_list)
        check_outbreak(report.city, signature)
        return Response(ReportSerializer(report).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def list_alerts(request):
    alerts = OutbreakAlert.objects.all()
    city = request.query_params.get("city")
    if city:
        alerts = alerts.filter(city__icontains=city)
    return Response(OutbreakAlertSerializer(alerts.order_by("-threshold_crossed_at"), many=True).data)


@api_view(["GET"])
def get_alert(request, pk):
    return Response(OutbreakAlertSerializer(get_object_or_404(OutbreakAlert, id=pk)).data)


@api_view(["POST"])
def create_review(request):
    if request.user.role not in [User.Role.PATIENT, User.Role.DOCTOR]:
        return Response({"detail": "Only patients and doctors taking consultancy can review doctors."}, status=status.HTTP_403_FORBIDDEN)
    doctor_id = request.data.get("doctor")
    if not Appointment.objects.filter(
        patient=request.user,
        doctor_id=doctor_id,
        status=Appointment.Status.COMPLETED,
    ).exists():
        return Response(
            {"detail": "You can review only doctors after a completed consultancy."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if Review.objects.filter(patient=request.user, doctor_id=doctor_id, is_active=True).exists():
        return Response({"detail": "You have already reviewed this doctor."}, status=status.HTTP_400_BAD_REQUEST)
    serializer = ReviewSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    review = serializer.save()
    return Response(ReviewSerializer(review).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def review_eligible_doctors(request):
    if request.user.role not in [User.Role.PATIENT, User.Role.DOCTOR]:
        return Response({"detail": "Only patients and doctors taking consultancy can review doctors."}, status=status.HTTP_403_FORBIDDEN)
    reviewed_ids = Review.objects.filter(patient=request.user, is_active=True).values_list("doctor_id", flat=True)
    doctor_ids = (
        Appointment.objects.filter(patient=request.user, status=Appointment.Status.COMPLETED)
        .exclude(doctor_id__in=reviewed_ids)
        .values_list("doctor_id", flat=True)
        .distinct()
    )
    doctors = DoctorProfile.objects.filter(user_id__in=doctor_ids, is_active=True).select_related("user").order_by("user__name")
    return Response(DoctorProfileSerializer(doctors, many=True).data)


@api_view(["GET"])
def doctor_reviews(request, doctor_id):
    reviews = Review.objects.filter(doctor_id=doctor_id, is_active=True).select_related("patient").order_by("-created_at")
    return Response(ReviewSerializer(reviews, many=True).data)


@api_view(["GET", "POST"])
def follows(request):
    if request.user.role != User.Role.PATIENT:
        return Response({"detail": "Only patients can follow doctors."}, status=status.HTTP_403_FORBIDDEN)
    if request.method == "GET":
        qs = Follow.objects.filter(patient=request.user).select_related("doctor").order_by("-created_at")
        return Response(FollowSerializer(qs, many=True).data)
    doctor = get_object_or_404(User, id=request.data.get("doctor"), role=User.Role.DOCTOR)
    follow = Follow.objects.filter(patient=request.user, doctor=doctor).first()
    if follow:
        follow.delete()
        return Response({"followed": False})
    follow = Follow.objects.create(patient=request.user, doctor=doctor)
    data = {"followed": True, **FollowSerializer(follow).data}
    return Response(data, status=status.HTTP_201_CREATED)


class ChatRoomsView(APIView):
    def get(self, request):
        rooms = ChatRoom.objects.select_related("doctor", "patient")
        if request.user.role == User.Role.DOCTOR:
            rooms = rooms.filter(Q(doctor=request.user) | Q(patient=request.user))
        elif request.user.role == User.Role.PATIENT:
            rooms = rooms.filter(patient=request.user)
        return Response(ChatRoomSerializer(rooms.order_by("-updated_at"), many=True, context={"request": request}).data)

    def post(self, request):
        if request.user.role not in [User.Role.PATIENT, User.Role.DOCTOR]:
            return Response({"detail": "Only patients and doctors can start chat rooms."}, status=status.HTTP_403_FORBIDDEN)
        doctor = get_object_or_404(User, id=request.data.get("doctor_id"), role=User.Role.DOCTOR, is_active=True)
        if doctor.id == request.user.id:
            return Response({"detail": "You cannot chat with yourself as a consultant."}, status=status.HTTP_400_BAD_REQUEST)
        if not fixed_appointment_exists(request.user, doctor):
            return Response({"detail": "Chat is available only after the doctor accepts a fixed appointment."}, status=status.HTTP_400_BAD_REQUEST)
        room, _ = ChatRoom.objects.get_or_create(doctor=doctor, patient=request.user)
        return Response(ChatRoomSerializer(room, context={"request": request}).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
def room_messages(request, room_id):
    room = get_object_or_404(ChatRoom, id=room_id)
    allowed = request.user.role == User.Role.ADMIN or request.user.id in [room.doctor_id, room.patient_id]
    if not allowed:
        return Response({"detail": "You are not part of this room."}, status=status.HTTP_403_FORBIDDEN)
    messages = Message.objects.filter(room=room).select_related("sender").order_by("created_at")
    return Response(MessageSerializer(messages, many=True).data)


class MeetingsView(APIView):
    def get(self, request):
        meetings = Meeting.objects.select_related("doctor", "patient")
        if request.user.role == User.Role.DOCTOR:
            meetings = meetings.filter(Q(doctor=request.user) | Q(patient=request.user))
        elif request.user.role == User.Role.PATIENT:
            meetings = meetings.filter(patient=request.user)
        return Response(MeetingSerializer(meetings.order_by("-scheduled_time"), many=True, context={"request": request}).data)

    def post(self, request):
        if request.user.role not in [User.Role.PATIENT, User.Role.DOCTOR]:
            return Response({"detail": "Only patients and doctors can create meetings."}, status=status.HTTP_403_FORBIDDEN)
        serializer = MeetingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        doctor = serializer.validated_data["doctor"]
        if doctor.id == request.user.id:
            return Response({"detail": "You cannot create a meeting with yourself."}, status=status.HTTP_400_BAD_REQUEST)
        if not fixed_appointment_exists(request.user, doctor):
            return Response({"detail": "Video meetings are available only after the doctor accepts a fixed appointment."}, status=status.HTTP_400_BAD_REQUEST)
        meeting = serializer.save(patient=request.user)
        create_notification(
            meeting.doctor,
            Notification.Type.SYSTEM,
            f"{request.user.name} created a video meeting for {meeting.scheduled_time}.",
        )
        return Response(MeetingSerializer(meeting, context={"request": request}).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
def update_meeting_status(request, pk):
    meeting = get_object_or_404(Meeting, id=pk)
    allowed = request.user.role == User.Role.ADMIN or request.user.id in [meeting.doctor_id, meeting.patient_id]
    if not allowed:
        return Response({"detail": "You are not part of this meeting."}, status=status.HTTP_403_FORBIDDEN)
    meeting.status = request.data.get("status", meeting.status)
    meeting.save(update_fields=["status", "updated_at"])
    return Response(MeetingSerializer(meeting).data)


def meeting_call_recipient(meeting, caller):
    if caller.id == meeting.patient_id:
        return meeting.doctor
    if caller.id == meeting.doctor_id:
        return meeting.patient
    return None


@api_view(["POST"])
def start_meeting_call(request, pk):
    meeting = get_object_or_404(Meeting.objects.select_related("doctor", "patient"), id=pk)
    recipient = meeting_call_recipient(meeting, request.user)
    if not recipient and request.user.role != User.Role.ADMIN:
        return Response({"detail": "You are not part of this meeting."}, status=status.HTTP_403_FORBIDDEN)
    if not recipient:
        return Response({"detail": "Admins cannot start calls for a participant."}, status=status.HTTP_400_BAD_REQUEST)
    if not fixed_appointment_exists(meeting.patient, meeting.doctor):
        return Response({"detail": "Video calls are available only while the appointment is fixed."}, status=status.HTTP_400_BAD_REQUEST)

    if meeting.status == Meeting.Status.SCHEDULED:
        meeting.status = Meeting.Status.ONGOING
        meeting.save(update_fields=["status", "updated_at"])

    send_call_event(
        recipient.id,
        {
            "type": "incoming_call",
            "meeting": MeetingSerializer(meeting, context={"request": request}).data,
            "caller": {"id": request.user.id, "name": request.user.name, "email": request.user.email, "role": request.user.role},
        },
    )
    return Response(MeetingSerializer(meeting, context={"request": request}).data)


@api_view(["POST"])
def reject_meeting_call(request, pk):
    meeting = get_object_or_404(Meeting.objects.select_related("doctor", "patient"), id=pk)
    caller = meeting_call_recipient(meeting, request.user)
    if not caller and request.user.role != User.Role.ADMIN:
        return Response({"detail": "You are not part of this meeting."}, status=status.HTTP_403_FORBIDDEN)
    if not caller:
        return Response({"detail": "Admins cannot reject calls for a participant."}, status=status.HTTP_400_BAD_REQUEST)

    send_call_event(
        caller.id,
        {
            "type": "call_rejected",
            "meeting": MeetingSerializer(meeting).data,
            "rejected_by": {"id": request.user.id, "name": request.user.name, "email": request.user.email, "role": request.user.role},
        },
    )
    return Response({"message": "Call rejected."})


@api_view(["GET"])
def notifications(request):
    qs = Notification.objects.filter(user=request.user).order_by("-created_at")
    return Response(NotificationSerializer(qs, many=True).data)


@api_view(["PATCH"])
def mark_notification_read(request, pk):
    notification = get_object_or_404(Notification, id=pk, user=request.user)
    notification.is_read = True
    notification.save(update_fields=["is_read", "updated_at"])
    return Response(NotificationSerializer(notification).data)


@api_view(["PATCH"])
def mark_all_notifications_read(request):
    Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return Response({"message": "All notifications marked as read."})
