from django.shortcuts import render
from django.http import JsonResponse
from django.contrib.auth.decorators import login_required, user_passes_test
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.db.models import Q, Count, Sum, Avg, Max, Min
from django.utils import timezone
from datetime import datetime, timedelta
import json
from .models import (
    CustomUser, BankTransaction, Notification, 
    AuditLog, BankAccount, UserLoginHistory, FailedLoginAttempt
)
from .notification_service import notification_service
from .report_service import report_service
from .mfa_service import mfa_service
from .views import log_audit_event

def is_admin(user):
    """Check if user is admin"""
    return user.is_staff or user.is_superuser

@login_required
@user_passes_test(is_admin)
def admin_dashboard(request):
    """Admin dashboard with analytics"""
    try:
        # Get date range from request
        days = int(request.GET.get('days', 30))
        end_date = timezone.now()
        start_date = end_date - timedelta(days=days)
        
        # Get basic statistics
        total_users = CustomUser.objects.count()
        active_users = CustomUser.objects.filter(last_login__gte=start_date).count()
        total_transactions = BankTransaction.objects.filter(transaction_date__gte=start_date).count()
        fraudulent_transactions = BankTransaction.objects.filter(
            transaction_date__gte=start_date, 
            is_fraudulent=True
        ).count()
        
        # Calculate fraud rate
        fraud_rate = (fraudulent_transactions / total_transactions * 100) if total_transactions > 0 else 0
        
        # Get high-risk transactions
        high_risk_transactions = BankTransaction.objects.filter(
            transaction_date__gte=start_date,
            risk_percentage__gte=70
        ).count()
        
        # Get transaction trends
        daily_transactions = BankTransaction.objects.filter(
            transaction_date__gte=start_date
        ).extra(
            select={'day': 'date(transaction_date)'}
        ).values('day').annotate(
            count=Count('id'),
            fraud_count=Count('id', filter=Q(is_fraudulent=True)),
            avg_risk=Avg('risk_percentage')
        ).order_by('day')
        
        # Get user activity
        user_activity = UserLoginHistory.objects.filter(
            login_time__gte=start_date
        ).extra(
            select={'day': 'date(login_time)'}
        ).values('day').annotate(
            login_count=Count('id')
        ).order_by('day')
        
        # Get top users by transaction count
        top_users = CustomUser.objects.annotate(
            transaction_count=Count('bank_accounts__sent_transactions')
        ).order_by('-transaction_count')[:10]
        
        # Get recent fraud alerts
        recent_fraud = BankTransaction.objects.filter(
            is_fraudulent=True
        ).order_by('-transaction_date')[:10]
        
        # Get system notifications
        recent_notifications = Notification.objects.filter(
            notification_type='fraud_alert'
        ).order_by('-created_at')[:10]
        
        # Get audit logs
        recent_audit_logs = AuditLog.objects.order_by('-created_at')[:20]
        
        dashboard_data = {
            'summary': {
                'total_users': total_users,
                'active_users': active_users,
                'total_transactions': total_transactions,
                'fraudulent_transactions': fraudulent_transactions,
                'fraud_rate': round(fraud_rate, 2),
                'high_risk_transactions': high_risk_transactions,
                'period_days': days
            },
            'trends': {
                'daily_transactions': list(daily_transactions),
                'user_activity': list(user_activity)
            },
            'top_users': [
                {
                    'username': user.username,
                    'email': user.email,
                    'transaction_count': user.transaction_count,
                    'last_login': user.last_login.isoformat() if user.last_login else None
                } for user in top_users
            ],
            'recent_fraud': [
                {
                    'id': tx.id,
                    'reference_id': tx.reference_id,
                    'amount': float(tx.amount),
                    'user': tx.sender.user.username,
                    'risk_score': tx.risk_percentage,
                    'date': tx.transaction_date.isoformat(),
                    'status': tx.status
                } for tx in recent_fraud
            ],
            'recent_notifications': [
                {
                    'id': notif.id,
                    'title': notif.title,
                    'message': notif.message,
                    'priority': notif.priority,
                    'created_at': notif.created_at.isoformat(),
                    'user': notif.user.username
                } for notif in recent_notifications
            ],
            'audit_logs': [
                {
                    'id': log.id,
                    'action': log.action,
                    'description': log.description,
                    'user': log.user.username if log.user else 'System',
                    'created_at': log.created_at.isoformat(),
                    'ip_address': log.ip_address
                } for log in recent_audit_logs
            ]
        }
        
        return JsonResponse({
            'success': True,
            'dashboard': dashboard_data
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def admin_users(request):
    """Get all users with filtering"""
    try:
        # Get filter parameters
        search = request.GET.get('search', '')
        status = request.GET.get('status', '')
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        
        # Build query
        users = CustomUser.objects.all()
        
        if search:
            users = users.filter(
                Q(username__icontains=search) |
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search)
            )
        
        if status == 'active':
            users = users.filter(is_active=True)
        elif status == 'inactive':
            users = users.filter(is_active=False)
        
        # Get total count
        total_count = users.count()
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        users = users[start:end]
        
        # Prepare user data
        users_data = []
        for user in users:
            user_data = {
                'id': user.id,
                'username': user.username,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'is_active': user.is_active,
                'is_staff': user.is_staff,
                'date_joined': user.date_joined.isoformat(),
                'last_login': user.last_login.isoformat() if user.last_login else None,
                'failed_login_attempts': user.failed_login_attempts,
                'transaction_count': user.bank_accounts.aggregate(
                    total=Count('sent_transactions')
                )['total'] or 0,
                'mfa_enabled': getattr(user, 'mfa_enabled', False)
            }
            users_data.append(user_data)
        
        return JsonResponse({
            'success': True,
            'users': users_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def admin_transactions(request):
    """Get all transactions with advanced filtering"""
    try:
        # Get filter parameters
        search = request.GET.get('search', '')
        user_id = request.GET.get('user_id', '')
        fraud_status = request.GET.get('fraud_status', '')
        risk_min = request.GET.get('risk_min', '')
        risk_max = request.GET.get('risk_max', '')
        date_from = request.GET.get('date_from', '')
        date_to = request.GET.get('date_to', '')
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        
        # Build query
        transactions = BankTransaction.objects.select_related('sender__user').all()
        
        if search:
            transactions = transactions.filter(
                Q(reference_id__icontains=search) |
                Q(sender__user__username__icontains=search) |
                Q(receiver_account_number__icontains=search)
            )
        
        if user_id:
            transactions = transactions.filter(sender__user_id=user_id)
        
        if fraud_status == 'fraudulent':
            transactions = transactions.filter(is_fraudulent=True)
        elif fraud_status == 'legitimate':
            transactions = transactions.filter(is_fraudulent=False)
        
        if risk_min:
            transactions = transactions.filter(risk_percentage__gte=float(risk_min))
        
        if risk_max:
            transactions = transactions.filter(risk_percentage__lte=float(risk_max))
        
        if date_from:
            transactions = transactions.filter(transaction_date__gte=date_from)
        
        if date_to:
            transactions = transactions.filter(transaction_date__lte=date_to)
        
        # Get total count
        total_count = transactions.count()
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        transactions = transactions[start:end]
        
        # Prepare transaction data
        transactions_data = []
        for tx in transactions:
            tx_data = {
                'id': tx.id,
                'reference_id': tx.reference_id,
                'amount': float(tx.amount),
                'user': tx.sender.user.username,
                'user_id': tx.sender.user.id,
                'sender_account': tx.sender.account_number,
                'receiver_account': tx.receiver_account_number,
                'status': tx.status,
                'risk_percentage': tx.risk_percentage,
                'is_fraudulent': tx.is_fraudulent,
                'transaction_date': tx.transaction_date.isoformat(),
                'remarks': tx.remarks,
                'ip_address': tx.ip_address
            }
            transactions_data.append(tx_data)
        
        return JsonResponse({
            'success': True,
            'transactions': transactions_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
@csrf_exempt
@require_http_methods(["POST"])
def manual_fraud_review(request):
    """Manually review and override fraud detection results"""
    try:
        data = json.loads(request.body)
        transaction_id = data.get('transaction_id')
        is_fraudulent = data.get('is_fraudulent')
        admin_notes = data.get('admin_notes', '')
        
        # Get transaction
        transaction = BankTransaction.objects.get(id=transaction_id)
        
        # Update fraud status
        transaction.is_fraudulent = is_fraudulent
        transaction.save()
        
        # Create audit log
        AuditLog.objects.create(
            user=request.user,
            action='manual_review',
            description=f'Manual fraud review: Transaction {transaction.reference_id} marked as {"fraudulent" if is_fraudulent else "legitimate"}',
            metadata={
                'transaction_id': transaction_id,
                'admin_notes': admin_notes,
                'previous_status': not is_fraudulent
            }
        )
        
        # Send notification to user if status changed
        if transaction.is_fraudulent:
            notification_service.send_fraud_alert(
                transaction.sender.user, 
                transaction, 
                transaction.risk_percentage
            )
        
        return JsonResponse({
            'success': True,
            'message': f'Transaction {transaction.reference_id} reviewed successfully'
        })
        
    except BankTransaction.DoesNotExist:
        return JsonResponse({
            'success': False,
            'error': 'Transaction not found'
        }, status=404)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def admin_notifications(request):
    """Get all notifications"""
    try:
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        notification_type = request.GET.get('type', '')
        
        notifications = Notification.objects.select_related('user').all()
        
        if notification_type:
            notifications = notifications.filter(notification_type=notification_type)
        
        # Get total count
        total_count = notifications.count()
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        notifications = notifications[start:end]
        
        # Prepare notification data
        notifications_data = []
        for notif in notifications:
            notif_data = {
                'id': notif.id,
                'user': notif.user.username,
                'user_id': notif.user.id,
                'type': notif.notification_type,
                'title': notif.title,
                'message': notif.message,
                'priority': notif.priority,
                'is_read': notif.is_read,
                'created_at': notif.created_at.isoformat(),
                'read_at': notif.read_at.isoformat() if notif.read_at else None
            }
            notifications_data.append(notif_data)
        
        return JsonResponse({
            'success': True,
            'notifications': notifications_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def admin_audit_logs(request):
    """Get audit logs"""
    try:
        page = int(request.GET.get('page', 1))
        per_page = int(request.GET.get('per_page', 20))
        action = request.GET.get('action', '')
        user_id = request.GET.get('user_id', '')
        
        audit_logs = AuditLog.objects.select_related('user').all()
        
        if action:
            audit_logs = audit_logs.filter(action=action)
        
        if user_id:
            audit_logs = audit_logs.filter(user_id=user_id)
        
        # Get total count
        total_count = audit_logs.count()
        
        # Paginate
        start = (page - 1) * per_page
        end = start + per_page
        audit_logs = audit_logs[start:end]
        
        # Prepare audit log data
        audit_logs_data = []
        for log in audit_logs:
            log_data = {
                'id': log.id,
                'user': log.user.username if log.user else 'System',
                'user_id': log.user.id if log.user else None,
                'action': log.action,
                'description': log.description,
                'ip_address': log.ip_address,
                'user_agent': log.user_agent,
                'created_at': log.created_at.isoformat(),
                'metadata': log.metadata
            }
            audit_logs_data.append(log_data)
        
        return JsonResponse({
            'success': True,
            'audit_logs': audit_logs_data,
            'pagination': {
                'page': page,
                'per_page': per_page,
                'total_count': total_count,
                'total_pages': (total_count + per_page - 1) // per_page
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def admin_export_audit_log_report(request):
    """API endpoint to export admin audit log report - shows all users' data"""
    try:
        # Get filter parameters
        format_type = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        action = request.GET.get('action', '')
        severity = request.GET.get('severity', '')
        user = request.GET.get('user', '')  # username substring
        user_id = request.GET.get('user_id', '')
        username = request.GET.get('username', '')
        search = request.GET.get('search', '')
        selected_logs = request.GET.get('selected_logs', '')
        
        # Normalize dates (keep only YYYY-MM-DD) in case frontend sends ISO strings
        if start_date:
            start_date = start_date[:10]
        if end_date:
            end_date = end_date[:10]

        # Parse selected logs
        log_ids = []
        if selected_logs:
            log_ids = [int(id.strip()) for id in selected_logs.split(',') if id.strip()]
        
        # Build query - Admin can see all audit logs
        audit_logs = AuditLog.objects.select_related('user').all().order_by('-created_at')
        
        if log_ids:
            audit_logs = audit_logs.filter(id__in=log_ids)
        else:
            if action:
                # Support comma-separated actions
                actions = [a.strip() for a in action.split(',') if a.strip()]
                audit_logs = audit_logs.filter(action__in=actions)
            
            if severity:
                severities = [s.strip() for s in severity.split(',') if s.strip()]
                audit_logs = audit_logs.filter(severity__in=severities)
            
            # Admin can filter by any user
            if user:
                audit_logs = audit_logs.filter(user__username__icontains=user)
            if username:
                audit_logs = audit_logs.filter(user__username__icontains=username)
            if user_id:
                try:
                    audit_logs = audit_logs.filter(user__id=int(user_id))
                except Exception:
                    pass

            if search:
                audit_logs = audit_logs.filter(
                    Q(description__icontains=search) |
                    Q(action__icontains=search) |
                    Q(user__username__icontains=search)
                )
            
            if start_date:
                # Filter by date component to avoid timezone issues
                audit_logs = audit_logs.filter(created_at__date__gte=start_date)
            
            if end_date:
                audit_logs = audit_logs.filter(created_at__date__lte=end_date)
        
        # Prepare report data
        report_data = []
        for log in audit_logs:
            report_data.append({
                'ID': log.id,
                'Timestamp': log.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                'User': log.user.username if log.user else 'System',
                'Action': log.action,
                'Description': log.description,
                'Severity': log.severity,
                'IP Address': log.ip_address or 'N/A',
                'Session ID': log.session_id or 'N/A',
                'Response Time': f"{log.response_time:.2f}ms" if log.response_time else 'N/A'
            })
        
        # Add a helpful row when no data is found
        if not report_data:
            report_data = [{
                'Message': 'No audit logs found for the selected criteria',
                'Start Date': start_date or 'All Time',
                'End Date': end_date or 'All Time',
                'Generated At': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            }]
        
        # Log export action into audit logs
        try:
            export_count = len(report_data)
            # If we inserted the no-data message, real count is 0
            if export_count == 1 and 'Message' in report_data[0]:
                export_count = 0
            log_audit_event(
                request.user,
                'data_export',
                f'Admin audit log report exported as {format_type.upper()} with {export_count} rows',
                metadata={
                    'report': 'admin_audit_log',
                    'format': format_type,
                    'filters': {
                        'start_date': start_date,
                        'end_date': end_date,
                        'action': action,
                        'severity': severity,
                        'user': user,
                        'user_id': user_id,
                        'username': username,
                        'search': search,
                        'selected_logs': selected_logs,
                    },
                    'row_count': export_count,
                },
                request=request,
            )
        except Exception:
            pass
        
        # Generate report
        if format_type == 'excel':
            return report_service._export_to_excel(report_data, "admin_audit_log_report")
        elif format_type == 'pdf':
            return report_service._export_to_pdf(report_data, "admin_audit_log_report")
        elif format_type == 'csv':
            return report_service._export_to_csv(report_data, "admin_audit_log_report")
        elif format_type == 'json':
            return report_service._export_to_json(report_data, "admin_audit_log_report")
        else:
            raise ValueError(f"Unsupported format: {format_type}")
            
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)

@login_required
@user_passes_test(is_admin)
def export_admin_report(request):
    """Export admin report"""
    try:
        report_type = request.GET.get('type', 'fraud_analysis')
        format = request.GET.get('format', 'excel')
        start_date = request.GET.get('start_date', '')
        end_date = request.GET.get('end_date', '')
        
        if start_date:
            start_date = datetime.strptime(start_date, '%Y-%m-%d')
        if end_date:
            end_date = datetime.strptime(end_date, '%Y-%m-%d')
        
        if report_type == 'fraud_analysis':
            return report_service.generate_fraud_analysis_report(start_date, end_date, format)
        elif report_type == 'user_activity':
            user_id = request.GET.get('user_id')
            if user_id:
                user = CustomUser.objects.get(id=user_id)
                return report_service.generate_user_activity_report(user, start_date, end_date, format)
        
        return JsonResponse({
            'success': False,
            'error': 'Invalid report type'
        }, status=400)
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)
