"""
ASGI config for frauddetection project.

It exposes the ASGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/4.2/howto/deployment/asgi/
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'frauddetection.settings')
django_asgi_application = get_asgi_application()

# Ensure database tables exist when running on Vercel with an empty DB
if os.environ.get('VERCEL'):
    try:
        from django.core.management import call_command
        from django.db import connection
        if 'detector_customuser' not in connection.introspection.table_names():
            call_command('migrate', interactive=False)
    except Exception as exc:
        print(f"Warning: auto-migrate skipped: {exc}")

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from .routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    "http": django_asgi_application,
    "websocket": AuthMiddlewareStack(
        URLRouter(
            websocket_urlpatterns
        )
    ),
})
