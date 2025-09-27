import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string
from .models import Notification, AuditLog
from .sms_service import sms_service
import requests
import json
from datetime import datetime

class NotificationService:
    def __init__(self):
        self.email_enabled = getattr(settings, 'EMAIL_ENABLED', False)
        self.sms_enabled = getattr(settings, 'SMS_ENABLED', False)
        
    def create_notification(self, user, notification_type, title, message, priority='medium'):
        """Create a new notification for a user"""
        try:
            notification = Notification.objects.create(
                user=user,
                notification_type=notification_type,
                title=title,
                message=message,
                priority=priority
            )
            
            # Log the notification creation
            AuditLog.objects.create(
                user=user,
                action='notification',
                description=f'Notification created: {notification_type}',
                metadata={'notification_id': notification.id, 'priority': priority}
            )
            
            # Send email notification if enabled
            if user.email_notifications and self.email_enabled:
                self.send_email_notification(user, title, message)
            
            # Send SMS notification if enabled
            if user.sms_notifications and user.phone_number and self.sms_enabled:
                self.send_sms_notification(user.phone_number, message, user)
            
            return notification
            
        except Exception as e:
            print(f"Error creating notification: {e}")
            return None
    
    def send_email_notification(self, user, subject, message):
        """Send email notification"""
        try:
            # Use Django's email backend
            send_mail(
                subject=f'Fraud Detection Alert: {subject}',
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            
            AuditLog.objects.create(
                user=user,
                action='email_sent',
                description=f'Email notification sent: {subject}',
                metadata={'email': user.email}
            )
            
        except Exception as e:
            print(f"Error sending email: {e}")
    
    def send_sms_notification(self, phone_number, message, user=None):
        """Send SMS notification using SMS service"""
        try:
            return sms_service.send_sms(phone_number, message, user)
        except Exception as e:
            print(f"Error sending SMS: {e}")
            return False
    
    def send_fraud_alert(self, user, transaction, risk_score):
        """Send fraud alert notification"""
        title = "Fraud Alert - Suspicious Transaction Detected"
        message = f"""
        Dear {user.username},
        
        We have detected a potentially fraudulent transaction:
        
        Amount: ${transaction.amount}
        Risk Score: {risk_score}%
        Time: {transaction.created_at}
        
        Please review this transaction immediately. If this was not you, please contact our support team.
        
        Best regards,
        Fraud Detection System
        """
        
        priority = 'critical' if risk_score > 80 else 'high' if risk_score > 60 else 'medium'
        
        return self.create_notification(user, 'fraud_alert', title, message, priority)
    
    def send_login_alert(self, user, ip_address, device_info):
        """Send login alert notification"""
        title = "New Login Detected"
        message = f"""
        Dear {user.username},
        
        A new login was detected on your account:
        
        IP Address: {ip_address}
        Device: {device_info}
        Time: {datetime.now()}
        
        If this was not you, please change your password immediately.
        
        Best regards,
        Fraud Detection System
        """
        
        return self.create_notification(user, 'login_alert', title, message, 'medium')
    
    def mark_as_read(self, notification_id, user):
        """Mark a notification as read"""
        try:
            notification = Notification.objects.get(id=notification_id, user=user)
            notification.is_read = True
            notification.read_at = datetime.now()
            notification.save()
            
            return True
        except Notification.DoesNotExist:
            return False
    
    def get_unread_count(self, user):
        """Get count of unread notifications for a user"""
        return Notification.objects.filter(user=user, is_read=False).count()
    
    def get_notifications(self, user, limit=50):
        """Get notifications for a user"""
        return Notification.objects.filter(user=user).order_by('-created_at')[:limit]

# Global notification service instance
notification_service = NotificationService()
