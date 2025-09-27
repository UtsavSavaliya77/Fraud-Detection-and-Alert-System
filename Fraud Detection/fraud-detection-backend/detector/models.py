from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from django.core.validators import RegexValidator
from django.core.cache import cache
from django.conf import settings

# Create your models here.

class CustomUser(AbstractUser):
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    device_id = models.CharField(max_length=100, null=True, blank=True)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    last_login_device = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    # Add field to store total failed login attempts
    failed_login_attempts = models.PositiveIntegerField(default=0)
    # Add notification preferences
    email_notifications = models.BooleanField(default=True)
    sms_notifications = models.BooleanField(default=False)
    phone_number = models.CharField(max_length=15, blank=True, null=True)
    
    # MFA fields
    mfa_enabled = models.BooleanField(default=False)
    totp_secret = models.CharField(max_length=32, blank=True, null=True)
    backup_codes = models.JSONField(default=list, blank=True)
    
    # Enhanced security fields
    last_password_change = models.DateTimeField(null=True, blank=True)
    password_expiry_date = models.DateTimeField(null=True, blank=True)
    account_locked = models.BooleanField(default=False)
    lock_reason = models.TextField(blank=True, null=True)
    lock_expiry = models.DateTimeField(null=True, blank=True)
    
    # Performance tracking
    login_count = models.PositiveIntegerField(default=0)
    last_activity = models.DateTimeField(null=True, blank=True)
    
    # Cache key for user data
    @property
    def cache_key(self):
        return f"user_data_{self.id}"
    
    def update_last_activity(self):
        """Update user's last activity timestamp"""
        self.last_activity = timezone.now()
        self.save(update_fields=['last_activity'])
        # Cache the updated data
        cache.set(self.cache_key, self, timeout=3600)  # Cache for 1 hour
    
    def get_cached_data(self):
        """Get cached user data"""
        return cache.get(self.cache_key)
    
    def clear_cache(self):
        """Clear user's cached data"""
        cache.delete(self.cache_key)

    def __str__(self):
        return self.username

class Notification(models.Model):
    NOTIFICATION_TYPES = [
        ('fraud_alert', 'Fraud Alert'),
        ('login_alert', 'Login Alert'),
        ('transaction_alert', 'Transaction Alert'),
        ('system_alert', 'System Alert'),
        ('security_alert', 'Security Alert'),
        ('password_expiry', 'Password Expiry'),
        ('account_lock', 'Account Lock'),
    ]
    
    PRIORITY_LEVELS = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('critical', 'Critical'),
    ]
    
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=20, choices=NOTIFICATION_TYPES)
    title = models.CharField(max_length=200)
    message = models.TextField()
    priority = models.CharField(max_length=10, choices=PRIORITY_LEVELS, default='medium')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)
    
    # Enhanced notification fields
    action_required = models.BooleanField(default=False)
    action_url = models.URLField(blank=True, null=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read']),
            models.Index(fields=['notification_type', 'created_at']),
            models.Index(fields=['priority', 'created_at']),
        ]
    
    def __str__(self):
        return f"{self.notification_type} - {self.user.username} - {self.created_at}"
    
    def is_expired(self):
        """Check if notification has expired"""
        if self.expires_at:
            return timezone.now() > self.expires_at
        return False

class AuditLog(models.Model):
    ACTION_TYPES = [
        ('login', 'User Login'),
        ('logout', 'User Logout'),
        ('login_failed', 'Login Failed'),
        ('mfa_login', 'MFA Login'),
        ('mfa_backup_used', 'MFA Backup Used'),
        ('mfa_setup', 'MFA Setup'),
        ('mfa_disabled', 'MFA Disabled'),
        ('password_change', 'Password Change'),
        ('password_reset', 'Password Reset'),
        ('transaction', 'Transaction'),
        ('fraud_detection', 'Fraud Detection'),
        ('manual_review', 'Manual Review'),
        ('profile_update', 'Profile Update'),
        ('admin_action', 'Admin Action'),
        ('notification', 'Notification'),
        ('account_lock', 'Account Lock'),
        ('account_unlock', 'Account Unlock'),
        ('report_generated', 'Report Generated'),
        ('data_export', 'Data Export'),
        ('system_event', 'System Event'),
    ]
    
    SEVERITY_LEVELS = [
        ('info', 'Info'),
        ('warning', 'Warning'),
        ('error', 'Error'),
        ('critical', 'Critical'),
    ]
    
    user = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True)
    action = models.CharField(max_length=20, choices=ACTION_TYPES)
    description = models.TextField()
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    metadata = models.JSONField(default=dict, blank=True)
    
    # Enhanced audit fields
    severity = models.CharField(max_length=10, choices=SEVERITY_LEVELS, default='info')
    session_id = models.CharField(max_length=100, blank=True, null=True)
    request_id = models.CharField(max_length=100, blank=True, null=True)
    response_time = models.FloatField(null=True, blank=True)  # in milliseconds
    status_code = models.IntegerField(null=True, blank=True)
    affected_resource = models.CharField(max_length=200, blank=True, null=True)
    risk_score = models.FloatField(null=True, blank=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'action', 'created_at']),
            models.Index(fields=['action', 'severity', 'created_at']),
            models.Index(fields=['ip_address', 'created_at']),
            models.Index(fields=['session_id', 'created_at']),
        ]
    
    def __str__(self):
        return f"{self.action} - {self.user.username if self.user else 'System'} - {self.created_at}"
    
    @classmethod
    def log_event(cls, user=None, action='', description='', severity='info', **kwargs):
        """Convenience method to log audit events"""
        try:
            return cls.objects.create(
                user=user,
                action=action,
                description=description,
                severity=severity,
                **kwargs
            )
        except Exception as e:
            # Fallback logging if database fails
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to log audit event: {e}")

class UserLoginHistory(models.Model):
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='login_history')
    login_time = models.DateTimeField(auto_now_add=True)
    ip_address = models.GenericIPAddressField()
    device_id = models.CharField(max_length=100)
    user_agent = models.TextField(blank=True)
    success = models.BooleanField(default=True)
    failure_reason = models.CharField(max_length=200, blank=True, null=True)
    
    # Enhanced login tracking
    session_id = models.CharField(max_length=100, blank=True, null=True)
    login_method = models.CharField(max_length=20, default='password')  # password, mfa, sso
    location_data = models.JSONField(default=dict, blank=True)
    risk_score = models.FloatField(null=True, blank=True)
    
    class Meta:
        ordering = ['-login_time']
        indexes = [
            models.Index(fields=['user', 'login_time']),
            models.Index(fields=['ip_address', 'login_time']),
            models.Index(fields=['success', 'login_time']),
        ]
    
    def __str__(self):
        return f"{self.user.username} - {self.login_time} - {self.ip_address}"

class FailedLoginAttempt(models.Model):
    username = models.CharField(max_length=150)
    ip_address = models.GenericIPAddressField()
    device_id = models.CharField(max_length=100)
    attempt_time = models.DateTimeField(auto_now_add=True)
    user_agent = models.TextField(blank=True)
    
    # Enhanced failed login tracking
    failure_reason = models.CharField(max_length=200, blank=True, null=True)
    captcha_required = models.BooleanField(default=False)
    account_locked = models.BooleanField(default=False)
    risk_score = models.FloatField(null=True, blank=True)
    
    class Meta:
        ordering = ['-attempt_time']
        indexes = [
            models.Index(fields=['username', 'attempt_time']),
            models.Index(fields=['ip_address', 'attempt_time']),
        ]
    
    def __str__(self):
        return f"Failed login: {self.username} - {self.attempt_time}"



class BankAccount(models.Model):
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='bank_accounts')
    account_holder_name = models.CharField(max_length=100)
    account_number = models.CharField(
        max_length=20,
        validators=[RegexValidator(r'^\d{9,18}$', 'Enter a valid account number (9-18 digits)')]
    )
    bank_name = models.CharField(max_length=100)
    ifsc_code = models.CharField(
        max_length=11,
        validators=[RegexValidator(r'^[A-Z]{4}0[A-Z0-9]{6}$', 'Enter a valid IFSC code')]
    )
    branch_name = models.CharField(max_length=100)
    mobile_number = models.CharField(
        max_length=10,
        validators=[RegexValidator(r'^\d{10}$', 'Enter a valid 10-digit mobile number')]
    )
    current_balance = models.DecimalField(max_digits=12, decimal_places=2, default=1000000)
    is_primary = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Enhanced account security
    last_transaction_date = models.DateTimeField(null=True, blank=True)
    daily_transaction_limit = models.DecimalField(max_digits=12, decimal_places=2, default=100000)
    monthly_transaction_limit = models.DecimalField(max_digits=12, decimal_places=2, default=1000000)
    risk_level = models.CharField(max_length=20, default='low')  # low, medium, high
    verification_status = models.CharField(max_length=20, default='pending')  # pending, verified, rejected
    
    class Meta:
        indexes = [
            models.Index(fields=['user', 'is_active']),
            models.Index(fields=['account_number', 'ifsc_code']),
        ]
    
    def __str__(self):
        return f"{self.account_holder_name} - {self.bank_name} - {self.account_number}"

class BankTransaction(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
        ('under_review', 'Under Review'),
    ]
    
    sender = models.ForeignKey(BankAccount, on_delete=models.CASCADE, related_name='sent_transactions')
    receiver = models.ForeignKey(BankAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name='received_transactions')
    receiver_account_number = models.CharField(max_length=20, default='')
    receiver_bank_name = models.CharField(max_length=100, default='')
    receiver_ifsc_code = models.CharField(max_length=11, default='')
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    remarks = models.CharField(max_length=200, null=True, blank=True)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='pending')
    reference_id = models.CharField(max_length=50, unique=True)
    transaction_date = models.DateTimeField(auto_now_add=True)
    
    # Fraud detection fields
    risk_percentage = models.FloatField(default=0)
    is_fraudulent = models.BooleanField(default=False)
    device_id = models.CharField(max_length=255, null=True, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    failed_login_attempts = models.IntegerField(default=0)
    
    # Advanced fraud detection fields
    enhanced_risk_score = models.FloatField(default=0)
    risk_factors = models.JSONField(default=dict, blank=True)
    velocity_features = models.JSONField(default=dict, blank=True)
    device_features = models.JSONField(default=dict, blank=True)
    geographic_features = models.JSONField(default=dict, blank=True)
    temporal_features = models.JSONField(default=dict, blank=True)
    amount_features = models.JSONField(default=dict, blank=True)
    merchant_features = models.JSONField(default=dict, blank=True)
    
    # Enhanced transaction tracking
    ml_model_version = models.CharField(max_length=20, blank=True, null=True)
    ml_prediction_confidence = models.FloatField(null=True, blank=True)
    manual_review_status = models.CharField(max_length=20, blank=True, null=True)
    review_notes = models.TextField(blank=True, null=True)
    reviewed_by = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_transactions')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    
    # Transaction metadata
    transaction_type = models.CharField(max_length=20, default='transfer')  # transfer, payment, withdrawal
    category = models.CharField(max_length=50, blank=True, null=True)
    location_data = models.JSONField(default=dict, blank=True)
    device_fingerprint = models.JSONField(default=dict, blank=True)
    
    class Meta:
        ordering = ['-transaction_date']
        indexes = [
            models.Index(fields=['sender', 'transaction_date']),
            models.Index(fields=['status', 'transaction_date']),
            models.Index(fields=['is_fraudulent', 'transaction_date']),
            models.Index(fields=['reference_id']),
        ]
    
    def __str__(self):
        return f"{self.sender.bank_name} -> {self.receiver_bank_name} ({self.amount})"
    
    def save(self, *args, **kwargs):
        # Generate a unique reference ID if not set
        if not self.reference_id:
            self.reference_id = f"TXN{timezone.now().strftime('%Y%m%d%H%M%S')}{self.sender.id}"
        super().save(*args, **kwargs)
        
        # Update sender's last transaction date
        if self.status == 'completed':
            self.sender.last_transaction_date = self.transaction_date
            self.sender.save(update_fields=['last_transaction_date'])


