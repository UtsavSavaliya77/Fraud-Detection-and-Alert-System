# Generated manually to fix missing notification fields

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('detector', '0013_delete_frauddetectionmodel_delete_performancemetrics_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='customuser',
            name='email_notifications',
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name='customuser',
            name='sms_notifications',
            field=models.BooleanField(default=False),
        ),
    ]
