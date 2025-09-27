from django.urls import re_path
from detector.websocket_service import NotificationConsumer, AdminConsumer

websocket_urlpatterns = [
    re_path(r'ws/notifications/$', NotificationConsumer.as_asgi()),
    re_path(r'ws/admin/$', AdminConsumer.as_asgi()),
]
