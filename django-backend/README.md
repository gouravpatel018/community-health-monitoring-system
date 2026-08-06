# Community Health Monitoring System Backend

Django REST Framework + Channels backend for the Community Health Monitoring System.

## Setup

```powershell
cd django-backend
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed
python -m daphne -b 127.0.0.1 -p 8000 healthcare.asgi:application
```

For REST-only development, you can also use:

```powershell
cd django-backend
python manage.py runserver 127.0.0.1:8000
```

The frontend defaults already match this backend:

- API: `http://127.0.0.1:8000/api`
- WebSocket: `ws://127.0.0.1:8000/ws`

## Demo logins

- `admin@health.test` / `123456`
- `doctor@health.test` / `123456`
- `patient@health.test` / `123456`
