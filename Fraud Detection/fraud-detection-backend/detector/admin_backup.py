from django.contrib import admin
from django.db import transaction
from django.contrib import messages
from django import forms
from .models import (
    CustomUser, UserLoginHistory, BankAccount, Transaction, FraudDetectionModel, 
    BankTransaction, Notification, AuditLog, FailedLoginAttempt, SystemConfiguration, PerformanceMetrics
)

class BankAccountAdminForm(forms.ModelForm):
    class Meta:
        model = BankAccount
        fields = '__all__'
    
    def clean(self):
        cleaned_data = super().clean()
        user = cleaned_data.get('user')
        
        if not user:
            raise forms.ValidationError("User field is required.")
        
        # Check if user exists
        if not CustomUser.objects.filter(id=user.id).exists():
            raise forms.ValidationError("Selected user does not exist.")
        
        return cleaned_data

class BankTransactionAdminForm(forms.ModelForm):
    class Meta:
        model = BankTransaction
        fields = '__all__'
    
    def clean(self):
        cleaned_data = super().clean()
        sender = cleaned_data.get('sender')
        
        if not sender:
            raise forms.ValidationError("Sender field is required.")
        
        # Check if sender exists
        if not BankAccount.objects.filter(id=sender.id).exists():
            raise forms.ValidationError("Selected sender account does not exist.")
        
        return cleaned_data
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Make some fields optional since they're auto-generated
        if 'reference_id' in self.fields:
            self.fields['reference_id'].required = False
        if 'failed_login_attempts' in self.fields:
            self.fields['failed_login_attempts'].required = False
            self.fields['failed_login_attempts'].initial = 0

# Register your models here.

@admin.register(BankAccount)
class BankAccountAdmin(admin.ModelAdmin):
    form = BankAccountAdminForm
    list_display = ['account_holder_name', 'bank_name', 'account_number', 'user', 'current_balance', 'is_primary', 'is_active']
    list_filter = ['bank_name', 'is_primary', 'is_active', 'verification_status', 'risk_level']
    search_fields = ['account_holder_name', 'account_number', 'bank_name']
    readonly_fields = ['created_at', 'updated_at']
    actions = ['activate_accounts', 'deactivate_accounts', 'mark_as_verified', 'mark_as_rejected']
    fieldsets = (
        ('Account Information', {
            'fields': ('user', 'account_holder_name', 'account_number', 'bank_name', 'ifsc_code', 'branch_name')
        }),
        ('Contact Information', {
            'fields': ('mobile_number',)
        }),
        ('Account Settings', {
            'fields': ('current_balance', 'is_primary', 'is_active', 'risk_level', 'verification_status')
        }),
        ('Transaction Limits', {
            'fields': ('daily_transaction_limit', 'monthly_transaction_limit'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    def activate_accounts(self, request, queryset):
        updated = queryset.update(is_active=True)
        self.message_user(request, f'{updated} account(s) were successfully activated.')
    activate_accounts.short_description = "Activate selected accounts"
    
    def deactivate_accounts(self, request, queryset):
        updated = queryset.update(is_active=False)
        self.message_user(request, f'{updated} account(s) were successfully deactivated.')
    deactivate_accounts.short_description = "Deactivate selected accounts"
    
    def mark_as_verified(self, request, queryset):
        updated = queryset.update(verification_status='verified')
        self.message_user(request, f'{updated} account(s) were marked as verified.')
    mark_as_verified.short_description = "Mark selected accounts as verified"
    
    def mark_as_rejected(self, request, queryset):
        updated = queryset.update(verification_status='rejected')
        self.message_user(request, f'{updated} account(s) were marked as rejected.')
    mark_as_rejected.short_description = "Mark selected accounts as rejected"
    
    def save_model(self, request, obj, form, change):
        """Override save_model to handle foreign key constraints"""
        try:
            # Ensure user is set
            if not obj.user_id:
                raise ValueError("User field is required")
            
            # Check if user exists
            if not CustomUser.objects.filter(id=obj.user_id).exists():
                raise ValueError("Selected user does not exist")
            
            # Save the model
            super().save_model(request, obj, form, change)
            
        except Exception as e:
            messages.error(request, f"Error saving bank account: {str(e)}")
            raise
    
    def get_form(self, request, obj=None, **kwargs):
        """Override get_form to ensure proper field handling"""
        form = super().get_form(request, obj, **kwargs)
        
        # Make user field required and add help text
        if 'user' in form.base_fields:
            form.base_fields['user'].required = True
            form.base_fields['user'].help_text = "Select the user who owns this bank account"
        
        return form
    
    def delete_model(self, request, obj):
        """Override delete_model to handle foreign key relationships"""
        try:
            with transaction.atomic():
                # Delete associated transactions first
                sent_transactions = BankTransaction.objects.filter(sender=obj)
                received_transactions = BankTransaction.objects.filter(receiver=obj)
                
                deleted_sent = sent_transactions.count()
                deleted_received = received_transactions.count()
                
                sent_transactions.delete()
                received_transactions.delete()
                
                # Now delete the bank account
                obj.delete()
                
                # Show success message
                if deleted_sent > 0 or deleted_received > 0:
                    messages.success(request, f"Bank account '{obj.account_holder_name}' deleted successfully. Also deleted {deleted_sent} sent transactions and {deleted_received} received transactions.")
                else:
                    messages.success(request, f"Bank account '{obj.account_holder_name}' deleted successfully.")
                    
        except Exception as e:
            messages.error(request, f"Error deleting bank account: {str(e)}")
            raise
    
    def delete_queryset(self, request, queryset):
        """Override delete_queryset for bulk deletions"""
        try:
            with transaction.atomic():
                total_accounts = queryset.count()
                total_transactions = 0
                
                for account in queryset:
                    # Count and delete associated transactions
                    sent_transactions = BankTransaction.objects.filter(sender=account)
                    received_transactions = BankTransaction.objects.filter(receiver=account)
                    
                    total_transactions += sent_transactions.count() + received_transactions.count()
                    
                    sent_transactions.delete()
                    received_transactions.delete()
                
                # Delete the bank accounts
                queryset.delete()
                
                # Show success message
                if total_transactions > 0:
                    messages.success(request, f"Successfully deleted {total_accounts} bank account(s) and {total_transactions} associated transaction(s).")
                else:
                    messages.success(request, f"Successfully deleted {total_accounts} bank account(s).")
                    
        except Exception as e:
            messages.error(request, f"Error deleting bank accounts: {str(e)}")
            raise

@admin.register(BankTransaction)
class BankTransactionAdmin(admin.ModelAdmin):
    form = BankTransactionAdminForm
    list_display = ['reference_id', 'sender', 'receiver_account_number', 'amount', 'status', 'is_fraudulent', 'transaction_date']
    list_filter = ['status', 'is_fraudulent', 'transaction_type', 'transaction_date']
    search_fields = ['reference_id', 'sender__account_holder_name', 'receiver_account_number']
    readonly_fields = ['reference_id', 'transaction_date']
    date_hierarchy = 'transaction_date'
    actions = ['mark_as_completed', 'mark_as_failed', 'mark_as_fraudulent', 'mark_as_legitimate', 'mark_for_review']
    exclude = ['reference_id']  # Exclude auto-generated field from add form
    fieldsets = (
        ('Transaction Information', {
            'fields': ('sender', 'receiver', 'receiver_account_number', 'receiver_bank_name', 'receiver_ifsc_code', 'amount', 'remarks', 'status')
        }),
        ('Fraud Detection', {
            'fields': ('risk_percentage', 'is_fraudulent', 'ml_model_version', 'ml_prediction_confidence'),
            'classes': ('collapse',)
        }),
        ('Review Information', {
            'fields': ('manual_review_status', 'review_notes', 'reviewed_by', 'reviewed_at'),
            'classes': ('collapse',)
        }),
        ('Transaction Details', {
            'fields': ('transaction_type', 'category', 'location_data', 'device_fingerprint'),
            'classes': ('collapse',)
        }),
        ('System Information', {
            'fields': ('device_id', 'ip_address', 'failed_login_attempts', 'transaction_date'),
            'classes': ('collapse',)
        }),
    )
    
    def mark_as_completed(self, request, queryset):
        updated = queryset.update(status='completed')
        self.message_user(request, f'{updated} transaction(s) were marked as completed.')
    mark_as_completed.short_description = "Mark selected transactions as completed"
    
    def mark_as_failed(self, request, queryset):
        updated = queryset.update(status='failed')
        self.message_user(request, f'{updated} transaction(s) were marked as failed.')
    mark_as_failed.short_description = "Mark selected transactions as failed"
    
    def mark_as_fraudulent(self, request, queryset):
        updated = queryset.update(is_fraudulent=True, manual_review_status='fraudulent')
        self.message_user(request, f'{updated} transaction(s) were marked as fraudulent.')
    mark_as_fraudulent.short_description = "Mark selected transactions as fraudulent"
    
    def mark_as_legitimate(self, request, queryset):
        updated = queryset.update(is_fraudulent=False, manual_review_status='legitimate')
        self.message_user(request, f'{updated} transaction(s) were marked as legitimate.')
    mark_as_legitimate.short_description = "Mark selected transactions as legitimate"
    
    def mark_for_review(self, request, queryset):
        updated = queryset.update(status='under_review', manual_review_status='pending_review')
        self.message_user(request, f'{updated} transaction(s) were marked for review.')
    mark_for_review.short_description = "Mark selected transactions for review"
    
    def save_model(self, request, obj, form, change):
        """Override save_model to handle foreign key constraints"""
        try:
            # Ensure sender is set
            if not obj.sender_id:
                raise ValueError("Sender field is required")
            
            # Check if sender exists
            if not BankAccount.objects.filter(id=obj.sender_id).exists():
                raise ValueError("Selected sender account does not exist")
            
            # Save the model
            super().save_model(request, obj, form, change)
            
        except Exception as e:
            messages.error(request, f"Error saving bank transaction: {str(e)}")
            raise

@admin.register(CustomUser)
class CustomUserAdmin(admin.ModelAdmin):
    list_display = ['username', 'email', 'first_name', 'last_name', 'is_active', 'mfa_enabled', 'created_at']
    list_filter = ['is_active', 'mfa_enabled', 'account_locked', 'created_at']
    search_fields = ['username', 'email', 'first_name', 'last_name']
    readonly_fields = ['created_at', 'updated_at', 'last_activity']
    fieldsets = (
        ('Basic Information', {
            'fields': ('username', 'email', 'first_name', 'last_name', 'password')
        }),
        ('Security Settings', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')
        }),
        ('MFA & Security', {
            'fields': ('mfa_enabled', 'totp_secret', 'backup_codes', 'account_locked', 'lock_reason', 'lock_expiry'),
            'classes': ('collapse',)
        }),
        ('Password Management', {
            'fields': ('last_password_change', 'password_expiry_date'),
            'classes': ('collapse',)
        }),
        ('Notification Preferences', {
            'fields': ('email_notifications', 'sms_notifications', 'phone_number'),
            'classes': ('collapse',)
        }),
        ('Activity Tracking', {
            'fields': ('ip_address', 'device_id', 'last_login_ip', 'last_login_device', 'failed_login_attempts', 'login_count', 'last_activity'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    
    def delete_model(self, request, obj):
        """Override delete_model to handle user-related deletions"""
        try:
            with transaction.atomic():
                # Delete associated data first
                user_transactions = BankTransaction.objects.filter(sender__user=obj)
                user_accounts = BankAccount.objects.filter(user=obj)
                
                deleted_transactions = user_transactions.count()
                deleted_accounts = user_accounts.count()
                
                user_transactions.delete()
                user_accounts.delete()
                
                # Now delete the user
                obj.delete()
                
                # Show success message
                if deleted_transactions > 0 or deleted_accounts > 0:
                    messages.success(request, f"User '{obj.username}' deleted successfully. Also deleted {deleted_accounts} bank account(s) and {deleted_transactions} transaction(s).")
                else:
                    messages.success(request, f"User '{obj.username}' deleted successfully.")
                    
        except Exception as e:
            messages.error(request, f"Error deleting user: {str(e)}")
            raise

@admin.register(UserLoginHistory)
class UserLoginHistoryAdmin(admin.ModelAdmin):
    list_display = ['user', 'login_time', 'ip_address', 'device_id', 'success']
    list_filter = ['success', 'login_time']
    search_fields = ['user__username', 'ip_address', 'device_id']
    readonly_fields = ['login_time']

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ['user', 'notification_type', 'title', 'priority', 'is_read', 'created_at']
    list_filter = ['notification_type', 'priority', 'is_read', 'created_at']
    search_fields = ['user__username', 'title', 'message']
    readonly_fields = ['created_at', 'read_at']

@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ['user', 'action', 'severity', 'ip_address', 'created_at']
    list_filter = ['action', 'severity', 'created_at']
    search_fields = ['user__username', 'action', 'description', 'ip_address']
    readonly_fields = ['created_at']

@admin.register(FailedLoginAttempt)
class FailedLoginAttemptAdmin(admin.ModelAdmin):
    list_display = ['username', 'ip_address', 'device_id', 'attempt_time', 'failure_reason']
    list_filter = ['attempt_time']
    search_fields = ['username', 'ip_address', 'device_id']
    readonly_fields = ['attempt_time']

@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ['merchant', 'amount', 'trans_date_time', 'is_fraud']
    list_filter = ['is_fraud', 'trans_date_time']
    search_fields = ['merchant', 'first_name', 'last_name']
    readonly_fields = ['trans_date_time']

@admin.register(FraudDetectionModel)
class FraudDetectionModelAdmin(admin.ModelAdmin):
    list_display = ['name', 'version', 'accuracy', 'is_active', 'created_at']
    list_filter = ['is_active', 'created_at']
    search_fields = ['name', 'version']
    readonly_fields = ['created_at', 'model_file_path']

@admin.register(SystemConfiguration)
class SystemConfigurationAdmin(admin.ModelAdmin):
    list_display = ['key', 'value', 'description', 'category', 'is_encrypted']
    list_filter = ['category', 'is_encrypted', 'created_at']
    search_fields = ['key', 'description']
    readonly_fields = ['created_at', 'updated_at']

@admin.register(PerformanceMetrics)
class PerformanceMetricsAdmin(admin.ModelAdmin):
    list_display = ['metric_name', 'metric_value', 'metric_unit', 'category', 'timestamp']
    list_filter = ['metric_name', 'category', 'timestamp']
    search_fields = ['metric_name', 'category']
    readonly_fields = ['timestamp']
