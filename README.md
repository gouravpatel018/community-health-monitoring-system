# Community Health Monitoring System

Community Health Monitoring System is a React + Django project for patient/doctor workflows, symptom reporting, outbreak alerts, appointments, chat, and video meeting signaling.

## Project Structure

```text
community-health-monitoring-system/
  src/                React frontend source
  django-backend/     Django REST + Channels backend
  package.json        Frontend scripts and dependencies
  .env.example        Frontend API/WebSocket defaults
```

## Requirements

- Node.js and npm
- Python 3.12+

## Backend Setup

```bash
cd django-backend
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed
python -m daphne -b 127.0.0.1 -p 8000 healthcare.asgi:application
```

The Django backend runs at:

```text
API: http://127.0.0.1:8000/api
WS:  ws://127.0.0.1:8000/ws
```

## Frontend Setup

```bash
npm install
npm run dev
```

The React app runs at:

```text
http://127.0.0.1:5173
```

To change those values, copy `.env.example` to `.env` and edit:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000/api
VITE_WS_BASE_URL=ws://127.0.0.1:8000/ws
```

## Demo Logins

After running `python manage.py seed`:

- `admin@health.test` / `123456`
- `doctor@health.test` / `123456`
- `patient@health.test` / `123456`

## Included Features

- JWT login/register with persisted access token
- Role-aware dashboard
- Patient and doctor profile forms
- Doctor listing, follow, appointment booking, and chat room creation
- Appointment status updates
- Symptom report submission and outbreak alert view
- Notifications with mark-read action
- Reviews and followed doctors
- WebSocket chat
- WebRTC meeting UI with backend signaling socket

## API Notes

Protected endpoints must accept:

```text
Authorization: Bearer <access_token>
```

WebSocket endpoints must accept token query params:

```text
ws://127.0.0.1:8000/ws/chat/<room-id>/?token=<access_token>
ws://127.0.0.1:8000/ws/video/<room-id>/?token=<access_token>
```
