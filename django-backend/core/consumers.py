import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from .models import Appointment, ChatRoom, Meeting, Message, Notification, User
from .serializers import MessageSerializer


class GuardedConsumer(AsyncWebsocketConsumer):
    async def close_if_anonymous(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated or not user.is_active:
            await self.close(code=4401)
            return True
        return False


class ChatConsumer(GuardedConsumer):
    async def connect(self):
        if await self.close_if_anonymous():
            return
        self.room_id = self.scope["url_route"]["kwargs"]["room_id"]
        allowed = await self.user_can_access_room()
        if not allowed:
            await self.close(code=4403)
            return
        self.group_name = f"chat_{self.room_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        try:
            payload = json.loads(text_data or "{}")
        except json.JSONDecodeError:
            return
        content = (payload.get("message") or "").strip()
        if not content:
            return
        message = await self.create_message(content)
        if not message:
            await self.close(code=4403)
            return
        await self.channel_layer.group_send(self.group_name, {"type": "chat.message", "message": message})

    async def chat_message(self, event):
        await self.send(text_data=json.dumps(event["message"]))

    @database_sync_to_async
    def user_can_access_room(self):
        try:
            room = ChatRoom.objects.get(id=self.room_id)
        except ChatRoom.DoesNotExist:
            return False
        user = self.scope["user"]
        allowed = user.id in [room.doctor_id, room.patient_id]
        fixed = Appointment.objects.filter(doctor=room.doctor, patient=room.patient, status=Appointment.Status.BOOKED).exists()
        return allowed and fixed

    @database_sync_to_async
    def create_message(self, content):
        room = ChatRoom.objects.select_related("doctor", "patient").get(id=self.room_id)
        user = self.scope["user"]
        if not Appointment.objects.filter(doctor=room.doctor, patient=room.patient, status=Appointment.Status.BOOKED).exists():
            return None
        message = Message.objects.create(room=room, sender=user, content=content)
        recipient = room.patient if room.doctor_id == user.id else room.doctor
        Notification.objects.create(user=recipient, type=Notification.Type.CHAT, content=f"{user.name} sent you a message.")
        return MessageSerializer(Message.objects.select_related("sender").get(id=message.id)).data


class VideoConsumer(GuardedConsumer):
    async def connect(self):
        if await self.close_if_anonymous():
            return
        self.room_id = self.scope["url_route"]["kwargs"]["room_id"]
        meeting = await self.get_allowed_meeting()
        if not meeting:
            await self.close(code=4403)
            return
        self.group_name = f"video_{meeting['room_id']}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self.send(text_data=json.dumps({"type": "room_state", "participants": 1}))
        await self.channel_layer.group_send(
            self.group_name,
            {"type": "video.signal", "payload": {"type": "participant_joined", "userId": self.scope["user"].id}, "sender": self.channel_name},
        )

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        try:
            payload = json.loads(text_data or "{}")
        except json.JSONDecodeError:
            return
        await self.channel_layer.group_send(
            self.group_name,
            {"type": "video.signal", "payload": payload, "sender": self.channel_name},
        )

    async def video_signal(self, event):
        if event.get("sender") != self.channel_name:
            await self.send(text_data=json.dumps(event["payload"]))

    @database_sync_to_async
    def get_allowed_meeting(self):
        meeting = Meeting.objects.filter(room_id=self.room_id).first()
        if not meeting and str(self.room_id).isdigit():
            meeting = Meeting.objects.filter(id=self.room_id).first()
        if not meeting:
            return None
        user = self.scope["user"]
        allowed = user.role == User.Role.ADMIN or user.id in [meeting.doctor_id, meeting.patient_id]
        fixed = Appointment.objects.filter(doctor=meeting.doctor, patient=meeting.patient, status=Appointment.Status.BOOKED).exists()
        return {"room_id": meeting.room_id} if allowed and fixed else None


class CallConsumer(GuardedConsumer):
    async def connect(self):
        if await self.close_if_anonymous():
            return
        self.group_name = f"user_calls_{self.scope['user'].id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def call_event(self, event):
        await self.send(text_data=json.dumps(event["payload"]))
