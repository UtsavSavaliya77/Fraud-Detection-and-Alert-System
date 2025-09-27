from django.urls import path
from . import views
from . import admin_views

urlpatterns = [
    # Legacy template URLs (kept for backward compatibility)
    path('', views.home, name='home'),
    path('dashboard/', views.dashboard, name='dashboard'),
    path('detect-fraud/', views.detect_fraud, name='detect_fraud'),
    path('profile/', views.profile, name='profile'),
    path('add-bank-account/', views.add_bank_account, name='add_bank_account'),
    path('make-transaction/', views.make_transaction, name='make_transaction'),
    path('transaction-history/', views.transaction_history, name='transaction_history'),
    path('login/', views.user_login, name='user_login'),
    path('logout/', views.user_logout, name='user_logout'),
    path('register/', views.register, name='register'),
    
    # API endpoints
    path('api/register/', views.api_register, name='api_register'),
    path('api/login/', views.api_login, name='api_login'),
    path('api/logout/', views.api_logout, name='api_logout'),
    path('api/profile/', views.api_profile, name='api_profile'),
    path('api/dashboard/', views.api_dashboard, name='api_dashboard'),
    path('api/detect-fraud/', views.api_detect_fraud, name='api_detect_fraud'),
    path('api/add-bank-account/', views.api_add_bank_account, name='api_add_bank_account'),
    path('api/make-transaction/', views.api_make_transaction, name='api_make_transaction'),
    path('api/transaction-history/', views.api_transaction_history, name='api_transaction_history'),
    path('api/get-account-holder-details/', views.get_account_holder_details, name='api_get_account_holder_details'),
    
    # MFA endpoints
    path('api/mfa/verify/', views.api_mfa_verify, name='api_mfa_verify'),
    path('api/mfa/status/', views.api_mfa_status, name='api_mfa_status'),
    path('api/mfa/setup/', views.api_mfa_setup, name='api_mfa_setup'),
    path('api/mfa/verify-setup/', views.api_mfa_verify_setup, name='api_mfa_verify_setup'),
    path('api/mfa/disable/', views.api_mfa_disable, name='api_mfa_disable'),
    path('api/mfa/regenerate-backup-codes/', views.api_mfa_regenerate_backup_codes, name='api_mfa_regenerate_backup_codes'),
    
    # Notification endpoints
    path('api/notifications/', views.api_notifications, name='api_notifications'),
    path('api/notifications/<int:notification_id>/mark-read/', views.api_mark_notification_read, name='api_mark_notification_read'),
    path('api/notifications/mark-all-read/', views.api_mark_all_notifications_read, name='api_mark_all_notifications_read'),
    path('api/test-notification/', views.api_test_notification, name='api_test_notification'),
    
    # Report endpoints
    path('api/reports/transaction/', views.api_export_transaction_report, name='api_export_transaction_report'),
    path('api/reports/user-activity/', views.api_export_user_activity_report, name='api_export_user_activity_report'),
    path('api/reports/fraud-analysis/', views.api_export_fraud_analysis_report, name='api_export_fraud_analysis_report'),
    path('api/reports/audit-log/', views.api_export_audit_log_report, name='api_export_audit_log_report'),
    
    # Audit Log endpoints
    path('api/audit-logs/', views.api_audit_logs, name='api_audit_logs'),
    
    # Performance Monitoring endpoints
    path('api/performance/metrics/', views.api_performance_metrics, name='api_performance_metrics'),
    path('api/performance/summary/', views.api_performance_summary, name='api_performance_summary'),
    path('api/performance/cache-stats/', views.api_cache_stats, name='api_cache_stats'),
    path('api/performance/clear-cache/', views.api_clear_cache, name='api_clear_cache'),
    
    # Admin endpoints
    path('api/admin/dashboard/', admin_views.admin_dashboard, name='admin_dashboard'),
    path('api/admin/users/', admin_views.admin_users, name='admin_users'),
    path('api/admin/transactions/', admin_views.admin_transactions, name='admin_transactions'),
    path('api/admin/manual-fraud-review/', admin_views.manual_fraud_review, name='manual_fraud_review'),
    path('api/admin/notifications/', admin_views.admin_notifications, name='admin_notifications'),
    path('api/admin/audit-logs/', admin_views.admin_audit_logs, name='admin_audit_logs'),
    path('api/admin/reports/audit-log/', admin_views.admin_export_audit_log_report, name='admin_export_audit_log_report'),
    path('api/admin/export-report/', admin_views.export_admin_report, name='export_admin_report'),
    
    # User management endpoints
    path('api/profile/update/', views.api_profile_update, name='api_profile_update'),
    path('api/change-password/', views.api_change_password, name='api_change_password'),
    path('api/profile/notification-settings/', views.api_update_notification_settings, name='api_update_notification_settings'),
    
    # Utility endpoints
    path('predict/', views.predict, name='predict'),
    path('api/test-connection/', views.api_test_connection, name='api_test_connection'),
    path('api/simple-test/', views.api_simple_test, name='api_simple_test'),
    path('api/create-sample-transactions/', views.api_create_sample_transactions, name='api_create_sample_transactions'),
    path('api/test-report-download/', views.api_test_report_download, name='api_test_report_download'),
    
    # Advanced ML endpoints
    path('api/ml/train/', views.api_train_ml_model, name='api_train_ml_model'),
    path('api/ml/ab-test/setup/', views.api_setup_ab_test, name='api_setup_ab_test'),
    path('api/ml/ab-test/results/', views.api_get_ab_test_results, name='api_get_ab_test_results'),
    path('api/ml/performance/', views.api_get_ml_performance, name='api_get_ml_performance'),
    path('api/ml/report/', views.api_generate_ml_report, name='api_generate_ml_report'),
    
    # SMS endpoints
    path('api/sms/test/', views.api_test_sms_service, name='api_test_sms_service'),
    path('api/sms/send-test/', views.api_send_test_sms, name='api_send_test_sms'),
    
    # Real-time endpoints
    path('api/realtime/stats/', views.api_get_real_time_stats, name='api_get_real_time_stats'),
    
    # Advanced fraud detection endpoints
    path('api/advanced-features/', views.api_advanced_features, name='api_advanced_features'),
    path('api/risk-analysis/', views.api_risk_analysis, name='api_risk_analysis'),
    path('api/feature-importance/', views.api_feature_importance, name='api_feature_importance'),
    path('api/confirm-transaction/', views.api_confirm_transaction, name='api_confirm_transaction'),
    path('api/test-transaction/', views.api_test_transaction_creation, name='api_test_transaction_creation'),
] 