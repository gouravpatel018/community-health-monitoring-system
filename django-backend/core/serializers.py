from django.contrib.auth import authenticate
from django.db.models import Avg
from rest_framework import serializers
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


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "email", "name", "role", "created_at")


class AuthSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(username=attrs["email"].lower(), password=attrs["password"])
        if not user:
            raise serializers.ValidationError({"detail": "Invalid credentials."})
        if not user.is_active:
            raise serializers.ValidationError({"detail": "Account is inactive."})
        attrs["user"] = user
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ("id", "email", "password", "name", "role")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


def auth_payload(user):
    refresh = RefreshToken.for_user(user)
    return {
        "user": UserSerializer(user).data,
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class DoctorProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = DoctorProfile
        fields = (
            "id",
            "user",
            "specialization",
            "experience_years",
            "bio",
            "city",
            "rating",
            "is_active",
            "created_at",
            "updated_at",
        )


class PatientProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = PatientProfile
        fields = (
            "id",
            "user",
            "age",
            "gender",
            "city",
            "blood_group",
            "latitude",
            "longitude",
            "is_active",
            "created_at",
            "updated_at",
        )


class AppointmentSerializer(serializers.ModelSerializer):
    doctor = UserSerializer(read_only=True)
    patient = UserSerializer(read_only=True)

    class Meta:
        model = Appointment
        fields = ("id", "patient", "doctor", "scheduled_time", "notes", "status", "is_active", "created_at", "updated_at")


class AppointmentCreateSerializer(serializers.ModelSerializer):
    doctor = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role=User.Role.DOCTOR, is_active=True))

    class Meta:
        model = Appointment
        fields = ("doctor", "scheduled_time", "notes")

    def validate_doctor(self, doctor):
        if not DoctorProfile.objects.filter(user=doctor, is_active=True).exists():
            raise serializers.ValidationError("Doctor profile is not active.")
        return doctor


class SymptomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Symptom
        fields = ("id", "name", "is_active", "created_at", "updated_at")


class ReportSerializer(serializers.ModelSerializer):
    patient = UserSerializer(read_only=True)
    symptom_ids = SymptomSerializer(many=True, read_only=True)

    class Meta:
        model = Report
        fields = (
            "id",
            "patient",
            "city",
            "notes",
            "symptom_ids",
            "symptom_signature",
            "latitude",
            "longitude",
            "is_active",
            "created_at",
            "updated_at",
        )


class ReportCreateSerializer(serializers.Serializer):
    city = serializers.CharField()
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    symptom_ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False)
    latitude = serializers.FloatField()
    longitude = serializers.FloatField()

    def validate_symptom_ids(self, ids):
        symptoms = list(Symptom.objects.filter(id__in=ids, is_active=True))
        if len(symptoms) != len(set(ids)):
            raise serializers.ValidationError("One or more symptoms are invalid.")
        self.symptoms = symptoms
        return ids


class OutbreakAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = OutbreakAlert
        fields = ("id", "city", "symptom_signature", "count", "threshold_crossed_at", "date", "is_active", "created_at", "updated_at")


class ReviewSerializer(serializers.ModelSerializer):
    patient = UserSerializer(read_only=True)

    class Meta:
        model = Review
        fields = ("id", "patient", "doctor", "rating", "comment", "is_active", "created_at", "updated_at")
        read_only_fields = ("patient",)

    def validate_rating(self, rating):
        if rating < 1 or rating > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return rating

    def create(self, validated_data):
        review = Review.objects.create(patient=self.context["request"].user, **validated_data)
        rating = Review.objects.filter(doctor=review.doctor, is_active=True).aggregate(value=Avg("rating"))["value"] or 0
        DoctorProfile.objects.filter(user=review.doctor).update(rating=round(rating, 1))
        return review


class FollowSerializer(serializers.ModelSerializer):
    doctor = UserSerializer(read_only=True)

    class Meta:
        model = Follow
        fields = ("id", "patient", "doctor", "created_at", "updated_at")
        read_only_fields = ("patient", "doctor")


class ChatRoomSerializer(serializers.ModelSerializer):
    doctor = UserSerializer(read_only=True)
    patient = UserSerializer(read_only=True)
    can_chat = serializers.SerializerMethodField()

    class Meta:
        model = ChatRoom
        fields = ("id", "doctor", "patient", "can_chat", "is_active", "created_at", "updated_at")

    def get_can_chat(self, room):
        return Appointment.objects.filter(
            doctor=room.doctor,
            patient=room.patient,
            status=Appointment.Status.BOOKED,
        ).exists()


class MessageSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)

    class Meta:
        model = Message
        fields = ("id", "room", "sender", "content", "is_read", "created_at", "updated_at")


class MeetingSerializer(serializers.ModelSerializer):
    doctor = UserSerializer(read_only=True)
    patient = UserSerializer(read_only=True)
    can_call = serializers.SerializerMethodField()

    class Meta:
        model = Meeting
        fields = ("id", "doctor", "patient", "room_id", "scheduled_time", "status", "can_call", "is_active", "created_at", "updated_at")

    def get_can_call(self, meeting):
        return Appointment.objects.filter(
            doctor=meeting.doctor,
            patient=meeting.patient,
            status=Appointment.Status.BOOKED,
        ).exists()


class MeetingCreateSerializer(serializers.ModelSerializer):
    doctor = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role=User.Role.DOCTOR, is_active=True))

    class Meta:
        model = Meeting
        fields = ("doctor", "scheduled_time")


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ("id", "user", "type", "content", "is_read", "is_active", "created_at", "updated_at")
        read_only_fields = ("user",)
