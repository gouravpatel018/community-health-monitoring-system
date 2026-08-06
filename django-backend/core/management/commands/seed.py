from django.core.management.base import BaseCommand

from core.models import DoctorProfile, PatientProfile, Symptom, User


class Command(BaseCommand):
    help = "Seed demo healthcare users, profiles, and symptoms."

    def handle(self, *args, **options):
        admin = self.upsert_user("admin@health.test", "123456", "Admin User", User.Role.ADMIN)
        doctor = self.upsert_user("doctor@health.test", "123456", "Dr. Aditi Sharma", User.Role.DOCTOR)
        patient = self.upsert_user("patient@health.test", "123456", "Rahul Patient", User.Role.PATIENT)

        DoctorProfile.objects.update_or_create(
            user=doctor,
            defaults={
                "specialization": "Cardiology",
                "experience_years": 8,
                "bio": "Heart health and preventive care specialist.",
                "city": "Indore",
                "rating": 4.8,
            },
        )
        PatientProfile.objects.update_or_create(
            user=patient,
            defaults={
                "age": 25,
                "gender": PatientProfile.Gender.MALE,
                "city": "Indore",
                "blood_group": "O+",
                "latitude": 22.7,
                "longitude": 75.8,
            },
        )
        for name in ["fever", "cough", "headache", "fatigue", "sore throat", "body ache"]:
            Symptom.objects.update_or_create(name=name, defaults={"is_active": True})

        self.stdout.write(self.style.SUCCESS("Seed complete"))
        self.stdout.write(f"Admin: {admin.email} 123456")
        self.stdout.write(f"Doctor: {doctor.email} 123456")
        self.stdout.write(f"Patient: {patient.email} 123456")

    def upsert_user(self, email, password, name, role):
        user = User.objects.filter(email=email).first()
        if not user:
            return User.objects.create_user(email=email, password=password, name=name, role=role)
        user.name = name
        user.role = role
        user.is_active = True
        user.set_password(password)
        user.save()
        return user
