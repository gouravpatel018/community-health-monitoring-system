from django.urls import re_path

from .consumers import CallConsumer, ChatConsumer, VideoConsumer

websocket_urlpatterns = [
    re_path(r"^ws/calls/?$", CallConsumer.as_asgi()),
    re_path(r"^ws/chat/(?P<room_id>[^/]+)/?$", ChatConsumer.as_asgi()),
    re_path(r"^ws/video/(?P<room_id>[^/]+)/?$", VideoConsumer.as_asgi()),
]
