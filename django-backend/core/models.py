import uuid

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email is required.")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, username=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("name", email.split("@")[0])
        return self.create_user(email, password, **extra_fields)


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class User(AbstractUser):
    class Role(models.TextChoices):
        PATIENT = "PATIENT", "Patient"
        DOCTOR = "DOCTOR", "Doctor"
        ADMIN = "ADMIN", "Admin"

    username = models.CharField(max_length=150, unique=True, blank=True)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=Role.choices)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name", "role"]

    objects = UserManager()

    def save(self, *args, **kwargs):
        self.email = self.email.lower()
        self.username = self.email
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class DoctorProfile(TimeStampedModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="doctor_profile")
    specialization = models.CharField(max_length=255)
    experience_years = models.PositiveIntegerField(default=0)
    bio = models.TextField(blank=True, default="")
    city = models.CharField(max_length=255)
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["specialization", "city"])]


class PatientProfile(TimeStampedModel):
    class Gender(models.TextChoices):
        MALE = "MALE", "Male"
        FEMALE = "FEMALE", "Female"
        OTHER = "OTHER", "Other"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="patient_profile")
    age = models.PositiveIntegerField()
    gender = models.CharField(max_length=10, choices=Gender.choices)
    city = models.CharField(max_length=255)
    blood_group = models.CharField(max_length=20, blank=True, default="")
    latitude = models.FloatField()
    longitude = models.FloatField()
    is_active = models.BooleanField(default=True)


class Appointment(TimeStampedModel):
    class Status(models.TextChoices):
        REQUESTED = "REQUESTED", "Requested"
        BOOKED = "BOOKED", "Booked"
        CANCELLED = "CANCELLED", "Cancelled"
        COMPLETED = "COMPLETED", "Completed"

    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="patient_appointments")
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="doctor_appointments")
    scheduled_time = models.DateTimeField()
    notes = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["doctor", "scheduled_time", "status"],
                condition=models.Q(status="BOOKED"),
                name="unique_booked_doctor_slot",
            )
        ]


class Symptom(TimeStampedModel):
    name = models.CharField(max_length=255, unique=True)
    is_active = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        self.name = self.name.lower().strip()
        super().save(*args, **kwargs)


class Report(TimeStampedModel):
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reports")
    city = models.CharField(max_length=255)
    notes = models.TextField(blank=True, default="")
    symptom_ids = models.ManyToManyField(Symptom, related_name="reports")
    symptom_signature = models.CharField(max_length=500, db_index=True)
    latitude = models.FloatField()
    longitude = models.FloatField()
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["city", "symptom_signature", "-created_at"])]


class OutbreakAlert(TimeStampedModel):
    city = models.CharField(max_length=255)
    symptom_signature = models.CharField(max_length=500)
    count = models.PositiveIntegerField()
    threshold_crossed_at = models.DateTimeField()
    date = models.DateField()
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["city", "symptom_signature", "date"], name="unique_daily_alert")
        ]


class Review(TimeStampedModel):
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reviews_written")
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reviews_received")
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)


class Follow(TimeStampedModel):
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="followed_doctors")
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="doctor_followers")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["patient", "doctor"], name="unique_doctor_follow")]


class ChatRoom(TimeStampedModel):
    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="doctor_chat_rooms")
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="patient_chat_rooms")
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["doctor", "patient"], name="unique_chat_room")]


class Message(TimeStampedModel):
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sent_messages")
    content = models.TextField()
    is_read = models.BooleanField(default=False)

    class Meta:
        indexes = [models.Index(fields=["room", "created_at"])]


class Meeting(TimeStampedModel):
    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        ONGOING = "ONGOING", "Ongoing"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    doctor = models.ForeignKey(User, on_delete=models.CASCADE, related_name="doctor_meetings")
    patient = models.ForeignKey(User, on_delete=models.CASCADE, related_name="patient_meetings")
    room_id = models.CharField(max_length=64, unique=True, default=uuid.uuid4)
    scheduled_time = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SCHEDULED)
    is_active = models.BooleanField(default=True)


class Notification(TimeStampedModel):
    class Type(models.TextChoices):
        CHAT = "CHAT", "Chat"
        ALERT = "ALERT", "Alert"
        SYSTEM = "SYSTEM", "System"
        APPOINTMENT = "APPOINTMENT", "Appointment"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=20, choices=Type.choices, default=Type.SYSTEM)
    content = models.TextField()
    is_read = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        indexes = [models.Index(fields=["user", "is_read"])]
