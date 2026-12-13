"""
WSGI config for frauddetection project.

It exposes the WSGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/5.1/howto/deployment/wsgi/
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'frauddetection.settings')

application = get_wsgi_application()

# Ensure database tables exist when running on Vercel with an empty DB
if os.environ.get('VERCEL'):
    try:
        from django.core.management import call_command
        from django.db import connection
        if 'detector_customuser' not in connection.introspection.table_names():
            call_command('migrate', interactive=False)
    except Exception as exc:
        print(f"Warning: auto-migrate skipped: {exc}")
