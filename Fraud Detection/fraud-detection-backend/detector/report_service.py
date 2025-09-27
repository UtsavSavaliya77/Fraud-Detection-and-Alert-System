import pandas as pd
import io
import base64
from datetime import datetime, timedelta
from django.http import HttpResponse
from django.template.loader import render_to_string
from django.db.models import Q, Count, Sum, Avg
from .models import BankTransaction, Notification, AuditLog, CustomUser, FailedLoginAttempt
import matplotlib.pyplot as plt
import seaborn as sns
from io import BytesIO
import json
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter, A4, landscape
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.pdfgen import canvas
import xlsxwriter
import logging

logger = logging.getLogger(__name__)

class ReportService:
    def __init__(self):
        self.supported_formats = ['pdf', 'excel', 'csv', 'json']
        self.styles = getSampleStyleSheet()
    
    def generate_transaction_report(self, user, start_date=None, end_date=None, format='excel'):
        """Generate transaction report for a user"""
        try:
            # Get transactions for the user
            transactions = BankTransaction.objects.filter(sender__user=user)
            
            if start_date:
                transactions = transactions.filter(transaction_date__gte=start_date)
            if end_date:
                # Make end date inclusive by advancing to next day and using lt
                transactions = transactions.filter(transaction_date__lt=end_date + timedelta(days=1))
            
            # Prepare data for report
            report_data = []
            for tx in transactions:
                report_data.append({
                    'Transaction ID': tx.reference_id,
                    'Date': tx.transaction_date.strftime('%Y-%m-%d %H:%M:%S'),
                    'Amount': float(tx.amount),
                    'Sender': tx.sender.account_holder_name,
                    'Receiver': tx.receiver_account_number if tx.receiver else tx.receiver_account_number,
                    'Status': tx.status,
                    'Risk Score': f"{tx.risk_percentage:.2f}%",
                    'Is Fraudulent': 'Yes' if tx.is_fraudulent else 'No',
                    'Remarks': tx.remarks or ''
                })
            
            if format == 'excel':
                return self._export_to_excel(report_data, f"transaction_report_{user.username}")
            elif format == 'pdf':
                return self._export_to_pdf(report_data, f"transaction_report_{user.username}", user)
            elif format == 'csv':
                return self._export_to_csv(report_data, f"transaction_report_{user.username}")
            elif format == 'json':
                return self._export_to_json(report_data, f"transaction_report_{user.username}")
            else:
                raise ValueError(f"Unsupported format: {format}")
                
        except Exception as e:
            logger.error(f"Error generating transaction report: {e}")
            return None
    
    def generate_fraud_analysis_report(self, start_date=None, end_date=None, format='excel'):
        """Generate comprehensive fraud analysis report"""
        try:
            # Get fraud data
            transactions = BankTransaction.objects.all()
            
            if start_date:
                transactions = transactions.filter(transaction_date__gte=start_date)
            if end_date:
                # Make end date inclusive by advancing to next day and using lt
                transactions = transactions.filter(transaction_date__lt=end_date + timedelta(days=1))
            
            # Calculate fraud statistics
            total_transactions = transactions.count()
            fraudulent_transactions = transactions.filter(is_fraudulent=True).count()
            fraud_rate = (fraudulent_transactions / total_transactions * 100) if total_transactions > 0 else 0
            
            # High-risk transactions
            high_risk_transactions = transactions.filter(risk_percentage__gte=70).count()
            
            # Average risk scores
            avg_risk_score = transactions.aggregate(Avg('risk_percentage'))['risk_percentage__avg'] or 0
            
            # Fraud by amount ranges
            amount_ranges = [
                (0, 100, 'Low Amount'),
                (100, 1000, 'Medium Amount'),
                (1000, 10000, 'High Amount'),
                (10000, float('inf'), 'Very High Amount')
            ]
            
            fraud_by_amount = []
            for min_amt, max_amt, label in amount_ranges:
                if max_amt == float('inf'):
                    range_transactions = transactions.filter(amount__gte=min_amt)
                else:
                    range_transactions = transactions.filter(amount__gte=min_amt, amount__lt=max_amt)
                
                range_fraud = range_transactions.filter(is_fraudulent=True).count()
                range_total = range_transactions.count()
                fraud_by_amount.append({
                    'Amount Range': label,
                    'Total Transactions': range_total,
                    'Fraudulent Transactions': range_fraud,
                    'Fraud Rate': f"{(range_fraud / range_total * 100) if range_total > 0 else 0:.2f}%"
                })
            
            # Top fraudulent merchants
            top_fraudulent_merchants = transactions.filter(
                is_fraudulent=True
            ).values('receiver_bank_name').annotate(
                fraud_count=Count('id'),
                total_amount=Sum('amount')
            ).order_by('-fraud_count')[:10]
            
            # Daily fraud trends
            daily_fraud = transactions.filter(
                is_fraudulent=True
            ).extra(
                select={'day': 'date(transaction_date)'}
            ).values('day').annotate(
                fraud_count=Count('id'),
                total_amount=Sum('amount')
            ).order_by('day')
            
            report_data = {
                'summary': {
                    'total_transactions': total_transactions,
                    'fraudulent_transactions': fraudulent_transactions,
                    'fraud_rate': round(fraud_rate, 2),
                    'high_risk_transactions': high_risk_transactions,
                    'average_risk_score': round(avg_risk_score, 2)
                },
                'fraud_by_amount': fraud_by_amount,
                'top_fraudulent_merchants': list(top_fraudulent_merchants),
                'daily_fraud_trends': list(daily_fraud),
                'period': {
                    'start_date': start_date.strftime('%Y-%m-%d') if start_date else 'All Time',
                    'end_date': end_date.strftime('%Y-%m-%d') if end_date else 'All Time'
                }
            }
            
            if format == 'excel':
                return self._export_fraud_report_to_excel(report_data)
            elif format == 'pdf':
                return self._export_fraud_report_to_pdf(report_data)
            elif format == 'csv':
                return self._export_fraud_report_to_csv(report_data)
            elif format == 'json':
                return self._export_to_json(report_data, "fraud_analysis_report")
            else:
                raise ValueError(f"Unsupported format: {format}")
                
        except Exception as e:
            logger.error(f"Error generating fraud analysis report: {e}")
            return None
    
    def generate_user_activity_report(self, user, start_date=None, end_date=None, format='excel'):
        """Generate user activity report"""
        try:
            # Get user activity data
            # Use the correct reverse relation defined in UserLoginHistory (related_name='login_history')
            login_history = user.login_history.all()
            transactions = user.bank_accounts.aggregate(
                total_transactions=Count('sent_transactions'),
                total_amount=Sum('sent_transactions__amount'),
                fraud_transactions=Count('sent_transactions', filter=Q(sent_transactions__is_fraudulent=True))
            )
            
            notifications = user.notifications.all()
            # FailedLoginAttempt doesn't have a direct user relationship, filter by username
            failed_logins = FailedLoginAttempt.objects.filter(username=user.username)
            
            if start_date:
                login_history = login_history.filter(login_time__gte=start_date)
                notifications = notifications.filter(created_at__gte=start_date)
                failed_logins = failed_logins.filter(attempt_time__gte=start_date)
            
            if end_date:
                # Make end date inclusive by advancing to next day and using lt
                inclusive_end = end_date + timedelta(days=1)
                login_history = login_history.filter(login_time__lt=inclusive_end)
                notifications = notifications.filter(created_at__lt=inclusive_end)
                failed_logins = failed_logins.filter(attempt_time__lt=inclusive_end)
            
            # Prepare login history data
            login_data = []
            for login in login_history:
                login_data.append({
                    'Login Time': login.login_time.strftime('%Y-%m-%d %H:%M:%S'),
                    'IP Address': login.ip_address,
                    'Device ID': login.device_id
                })
            
            # Prepare notification data
            notification_data = []
            for notif in notifications:
                notification_data.append({
                    'Time': notif.created_at.strftime('%Y-%m-%d %H:%M:%S'),
                    'Type': notif.notification_type,
                    'Title': notif.title,
                    'Priority': notif.priority,
                    'Read': 'Yes' if notif.is_read else 'No'
                })
            
            # Prepare failed login data
            failed_login_data = []
            for failed in failed_logins:
                failed_login_data.append({
                    'Attempt Time': failed.attempt_time.strftime('%Y-%m-%d %H:%M:%S'),
                    'IP Address': failed.ip_address,
                    'Device ID': failed.device_id
                })
            
            report_data = {
                'user_info': {
                    'username': user.username,
                    'email': user.email,
                    'date_joined': user.date_joined.strftime('%Y-%m-%d'),
                    'last_login': user.last_login.strftime('%Y-%m-%d %H:%M:%S') if user.last_login else 'Never',
                    'is_active': user.is_active,
                    'failed_login_attempts': user.failed_login_attempts
                },
                'activity_summary': {
                    'total_logins': login_history.count(),
                    'total_transactions': transactions['total_transactions'] or 0,
                    'total_amount': float(transactions['total_amount'] or 0),
                    'fraud_transactions': transactions['fraud_transactions'] or 0,
                    'total_notifications': notifications.count(),
                    'unread_notifications': notifications.filter(is_read=False).count(),
                    'failed_login_attempts': failed_logins.count()
                },
                'login_history': login_data,
                'notifications': notification_data,
                'failed_logins': failed_login_data,
                'period': {
                    'start_date': start_date.strftime('%Y-%m-%d') if start_date else 'All Time',
                    'end_date': end_date.strftime('%Y-%m-%d') if end_date else 'All Time'
                }
            }
            
            if format == 'excel':
                return self._export_user_report_to_excel(report_data)
            elif format == 'pdf':
                return self._export_user_report_to_pdf(report_data)
            elif format == 'csv':
                return self._export_user_report_to_csv(report_data)
            elif format == 'json':
                return self._export_to_json(report_data, f"user_activity_report_{user.username}")
            else:
                raise ValueError(f"Unsupported format: {format}")
                
        except Exception as e:
            logger.error(f"Error generating user activity report: {e}")
            return None
    
    def _export_to_excel(self, data, filename):
        """Export data to Excel format"""
        try:
            print(f"Exporting to Excel: {len(data)} rows of data")
            
            # Create a simple Excel file using pandas
            df = pd.DataFrame(data)
            
            # Create output buffer
            output = BytesIO()
            
            # Write to Excel
            with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
                df.to_excel(writer, sheet_name='Report', index=False)
                
                # Get the workbook and worksheet objects
                workbook = writer.book
                worksheet = writer.sheets['Report']
                
                # Auto-adjust column widths
                for i, col in enumerate(df.columns):
                    max_length = max(
                        df[col].astype(str).apply(len).max(),
                        len(col)
                    )
                    worksheet.set_column(i, i, min(max_length + 2, 50))  # Cap at 50 characters
            
            output.seek(0)
            
            # Create HTTP response
            response = HttpResponse(
                output.read(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="{filename}_{datetime.now().strftime("%Y%m%d")}.xlsx"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            print(f"Excel export successful: {filename}")
            return response
            
        except Exception as e:
            print(f"Error exporting to Excel: {e}")
            logger.error(f"Error exporting to Excel: {e}")
            
            # Fallback: Create a simple CSV response
            try:
                df = pd.DataFrame(data)
                response = HttpResponse(content_type='text/csv')
                response['Content-Disposition'] = f'attachment; filename="{filename}_{datetime.now().strftime("%Y%m%d")}.csv"'
                response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
                response['Pragma'] = 'no-cache'
                response['Expires'] = '0'
                df.to_csv(response, index=False)
                return response
            except Exception as csv_error:
                print(f"CSV fallback also failed: {csv_error}")
                return None
    
    def _export_to_csv(self, data, filename):
        """Export data to CSV format"""
        try:
            df = pd.DataFrame(data)
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="{filename}_{datetime.now().strftime("%Y%m%d")}.csv"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            df.to_csv(response, index=False)
            return response
            
        except Exception as e:
            logger.error(f"Error exporting to CSV: {e}")
            return None
    
    def _export_to_json(self, data, filename):
        """Export data to JSON format"""
        try:
            response = HttpResponse(
                json.dumps(data, indent=2, default=str),
                content_type='application/json'
            )
            response['Content-Disposition'] = f'attachment; filename="{filename}_{datetime.now().strftime("%Y%m%d")}.json"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            return response
            
        except Exception as e:
            logger.error(f"Error exporting to JSON: {e}")
            return None
    
    def _export_to_pdf(self, data, filename, user=None):
        """Export data to PDF format with improved layout (landscape, wrapping, smaller fonts)"""
        try:
            response = HttpResponse(content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}_{datetime.now().strftime("%Y%m%d")}.pdf"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'

            doc = SimpleDocTemplate(
                response,
                pagesize=landscape(A4),
                leftMargin=12,
                rightMargin=12,
                topMargin=16,
                bottomMargin=16,
            )
            story = []

            # Title
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=self.styles['Heading1'],
                fontSize=14,
                spaceAfter=16,
                alignment=1
            )
            story.append(Paragraph(f"Transaction Report - {filename.replace('_', ' ').title()}", title_style))
            story.append(Spacer(1, 10))

            # User info if provided
            if user:
                user_info = [
                    ['Username:', user.username],
                    ['Email:', user.email],
                    ['Report Date:', datetime.now().strftime('%Y-%m-%d %H:%M:%S')]
                ]
                user_table = Table(user_info, colWidths=[1.5*inch, 6*inch])
                user_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (0, -1), colors.lightgrey),
                    ('TEXTCOLOR', (0, 0), (0, -1), colors.black),
                    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                    ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, -1), 8),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
                    ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
                ]))
                story.append(user_table)
                story.append(Spacer(1, 10))

            # Convert data to table format with wrapped cells
            if data:
                headers = list(data[0].keys())
                table_data = []
                header_style = ParagraphStyle('HeaderCell', parent=self.styles['Heading4'], fontSize=9, leading=11)
                cell_style = ParagraphStyle('TableCell', parent=self.styles['BodyText'], fontSize=8, leading=10)

                table_data.append([Paragraph(str(h), header_style) for h in headers])
                for row in data:
                    table_data.append([Paragraph(str(row.get(h, '')), cell_style) for h in headers])

                available_width = doc.width
                num_cols = len(headers)
                col_width = max(60, available_width / max(1, num_cols))
                col_widths = [col_width for _ in range(num_cols)]

                table = Table(table_data, repeatRows=1, colWidths=col_widths, splitByRow=True)
                table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, 0), 9),
                    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 4),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 4),
                    ('TOPPADDING', (0, 0), (-1, -1), 2),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
                    ('GRID', (0, 0), (-1, -1), 0.25, colors.black),
                ]))
                story.append(table)

            doc.build(story)
            return response

        except Exception as e:
            logger.error(f"Error exporting to PDF: {e}")
            return None
    
    def _export_fraud_report_to_excel(self, data):
        """Export fraud report to Excel with multiple sheets"""
        try:
            output = BytesIO()
            
            with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
                workbook = writer.book
                
                # Summary sheet
                summary_data = [
                    ['Metric', 'Value'],
                    ['Total Transactions', data['summary']['total_transactions']],
                    ['Fraudulent Transactions', data['summary']['fraudulent_transactions']],
                    ['Fraud Rate', f"{data['summary']['fraud_rate']}%"],
                    ['High Risk Transactions', data['summary']['high_risk_transactions']],
                    ['Average Risk Score', f"{data['summary']['average_risk_score']}%"],
                    ['Report Period', f"{data['period']['start_date']} to {data['period']['end_date']}"]
                ]
                
                summary_df = pd.DataFrame(summary_data[1:], columns=summary_data[0])
                summary_df.to_excel(writer, sheet_name='Summary', index=False)
                
                # Fraud by amount sheet
                if data['fraud_by_amount']:
                    amount_df = pd.DataFrame(data['fraud_by_amount'])
                    amount_df.to_excel(writer, sheet_name='Fraud by Amount', index=False)
                
                # Top fraudulent merchants sheet
                if data['top_fraudulent_merchants']:
                    merchants_df = pd.DataFrame(data['top_fraudulent_merchants'])
                    merchants_df.to_excel(writer, sheet_name='Top Fraudulent Merchants', index=False)
                
                # Daily fraud trends sheet
                if data['daily_fraud_trends']:
                    trends_df = pd.DataFrame(data['daily_fraud_trends'])
                    trends_df.to_excel(writer, sheet_name='Daily Fraud Trends', index=False)
                
                # Auto-adjust column widths for all sheets
                for sheet_name in writer.sheets:
                    worksheet = writer.sheets[sheet_name]
                    for i in range(10):  # Adjust first 10 columns
                        worksheet.set_column(i, i, 15)
            
            output.seek(0)
            
            response = HttpResponse(
                output.read(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="fraud_analysis_report_{datetime.now().strftime("%Y%m%d")}.xlsx"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            return response
            
        except Exception as e:
            logger.error(f"Error exporting fraud report to Excel: {e}")
            return None
    
    def _export_fraud_report_to_pdf(self, data):
        """Export fraud report to PDF with charts and tables"""
        try:
            response = HttpResponse(content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="fraud_analysis_report_{datetime.now().strftime("%Y%m%d")}.pdf"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            doc = SimpleDocTemplate(response, pagesize=A4)
            story = []
            
            # Title
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=self.styles['Heading1'],
                fontSize=18,
                spaceAfter=30,
                alignment=1
            )
            story.append(Paragraph("Fraud Analysis Report", title_style))
            story.append(Spacer(1, 20))
            
            # Summary section
            story.append(Paragraph("Executive Summary", self.styles['Heading2']))
            story.append(Spacer(1, 12))
            
            summary_data = [
                ['Metric', 'Value'],
                ['Total Transactions', str(data['summary']['total_transactions'])],
                ['Fraudulent Transactions', str(data['summary']['fraudulent_transactions'])],
                ['Fraud Rate', f"{data['summary']['fraud_rate']}%"],
                ['High Risk Transactions', str(data['summary']['high_risk_transactions'])],
                ['Average Risk Score', f"{data['summary']['average_risk_score']}%"]
            ]
            
            summary_table = Table(summary_data, colWidths=[2*inch, 2*inch])
            summary_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 10),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(summary_table)
            story.append(Spacer(1, 20))
            
            # Fraud by amount section
            if data['fraud_by_amount']:
                story.append(Paragraph("Fraud by Amount Range", self.styles['Heading2']))
                story.append(Spacer(1, 12))
                
                amount_data = [['Amount Range', 'Total', 'Fraudulent', 'Fraud Rate']]
                for item in data['fraud_by_amount']:
                    amount_data.append([
                        item['Amount Range'],
                        str(item['Total Transactions']),
                        str(item['Fraudulent Transactions']),
                        item['Fraud Rate']
                    ])
                
                amount_table = Table(amount_data, colWidths=[1.5*inch, 1*inch, 1*inch, 1*inch])
                amount_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, -1), 9),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black)
                ]))
                story.append(amount_table)
                story.append(Spacer(1, 20))
            
            # Top fraudulent merchants section
            if data['top_fraudulent_merchants']:
                story.append(Paragraph("Top Fraudulent Merchants", self.styles['Heading2']))
                story.append(Spacer(1, 12))
                
                merchants_data = [['Merchant', 'Fraud Count', 'Total Amount']]
                for item in data['top_fraudulent_merchants'][:5]:  # Top 5
                    merchants_data.append([
                        item['receiver_bank_name'],
                        str(item['fraud_count']),
                        f"${float(item['total_amount']):,.2f}"
                    ])
                
                merchants_table = Table(merchants_data, colWidths=[2*inch, 1*inch, 1.5*inch])
                merchants_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, -1), 9),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
                    ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                    ('GRID', (0, 0), (-1, -1), 1, colors.black)
                ]))
                story.append(merchants_table)
            
            doc.build(story)
            return response
            
        except Exception as e:
            logger.error(f"Error exporting fraud report to PDF: {e}")
            return None
    
    def _export_fraud_report_to_csv(self, data):
        """Export fraud report to CSV format"""
        try:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="fraud_analysis_report_{datetime.now().strftime("%Y%m%d")}.csv"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            # Write summary
            response.write("Fraud Analysis Report Summary\n")
            response.write("Metric,Value\n")
            response.write(f"Total Transactions,{data['summary']['total_transactions']}\n")
            response.write(f"Fraudulent Transactions,{data['summary']['fraudulent_transactions']}\n")
            response.write(f"Fraud Rate,{data['summary']['fraud_rate']}%\n")
            response.write(f"High Risk Transactions,{data['summary']['high_risk_transactions']}\n")
            response.write(f"Average Risk Score,{data['summary']['average_risk_score']}%\n\n")
            
            # Write fraud by amount
            if data['fraud_by_amount']:
                response.write("Fraud by Amount Range\n")
                df = pd.DataFrame(data['fraud_by_amount'])
                df.to_csv(response, index=False)
                response.write("\n")
            
            # Top fraudulent merchants
            if data.get('top_fraudulent_merchants'):
                response.write("Top Fraudulent Merchants\n")
                merchants_df = pd.DataFrame(data['top_fraudulent_merchants'])
                merchants_df = merchants_df.rename(columns={
                    'receiver_bank_name': 'Merchant/Bank',
                    'fraud_count': 'Fraud Count',
                    'total_amount': 'Total Amount'
                })
                merchants_df.to_csv(response, index=False)
                response.write("\n")

            # Daily fraud trends
            if data.get('daily_fraud_trends'):
                response.write("Daily Fraud Trends\n")
                trends_df = pd.DataFrame(data['daily_fraud_trends'])
                trends_df = trends_df.rename(columns={
                    'day': 'Date',
                    'fraud_count': 'Fraud Count',
                    'total_amount': 'Total Amount'
                })
                trends_df.to_csv(response, index=False)
                response.write("\n")
            
            return response
            
        except Exception as e:
            logger.error(f"Error exporting fraud report to CSV: {e}")
            return None
    
    def _export_user_report_to_excel(self, data):
        """Export user report to Excel with multiple sheets"""
        try:
            output = BytesIO()
            
            with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
                workbook = writer.book
                
                # User info sheet
                user_info_data = [
                    ['Field', 'Value'],
                    ['Username', data['user_info']['username']],
                    ['Email', data['user_info']['email']],
                    ['Date Joined', data['user_info']['date_joined']],
                    ['Last Login', data['user_info']['last_login']],
                    ['Is Active', 'Yes' if data['user_info']['is_active'] else 'No'],
                    ['Failed Login Attempts', data['user_info']['failed_login_attempts']]
                ]
                
                user_info_df = pd.DataFrame(user_info_data[1:], columns=user_info_data[0])
                user_info_df.to_excel(writer, sheet_name='User Information', index=False)
                
                # Activity summary sheet
                activity_data = [
                    ['Metric', 'Value'],
                    ['Total Logins', data['activity_summary']['total_logins']],
                    ['Total Transactions', data['activity_summary']['total_transactions']],
                    ['Total Amount', f"${data['activity_summary']['total_amount']:,.2f}"],
                    ['Fraud Transactions', data['activity_summary']['fraud_transactions']],
                    ['Total Notifications', data['activity_summary']['total_notifications']],
                    ['Unread Notifications', data['activity_summary']['unread_notifications']],
                    ['Failed Login Attempts', data['activity_summary']['failed_login_attempts']]
                ]
                
                activity_df = pd.DataFrame(activity_data[1:], columns=activity_data[0])
                activity_df.to_excel(writer, sheet_name='Activity Summary', index=False)
                
                # Login history sheet
                if data['login_history']:
                    login_df = pd.DataFrame(data['login_history'])
                    login_df.to_excel(writer, sheet_name='Login History', index=False)
                
                # Notifications sheet
                if data['notifications']:
                    notif_df = pd.DataFrame(data['notifications'])
                    notif_df.to_excel(writer, sheet_name='Notifications', index=False)
                
                # Failed logins sheet
                if data['failed_logins']:
                    failed_df = pd.DataFrame(data['failed_logins'])
                    failed_df.to_excel(writer, sheet_name='Failed Logins', index=False)
                
                # Auto-adjust column widths
                for sheet_name in writer.sheets:
                    worksheet = writer.sheets[sheet_name]
                    for i in range(10):
                        worksheet.set_column(i, i, 15)
            
            output.seek(0)
            
            response = HttpResponse(
                output.read(),
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            response['Content-Disposition'] = f'attachment; filename="user_activity_report_{data["user_info"]["username"]}_{datetime.now().strftime("%Y%m%d")}.xlsx"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            return response
            
        except Exception as e:
            logger.error(f"Error exporting user report to Excel: {e}")
            return None
    
    def _export_user_report_to_pdf(self, data):
        """Export user report to PDF"""
        try:
            response = HttpResponse(content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="user_activity_report_{data["user_info"]["username"]}_{datetime.now().strftime("%Y%m%d")}.pdf"'
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            doc = SimpleDocTemplate(response, pagesize=A4)
            story = []
            
            # Title
            title_style = ParagraphStyle(
                'CustomTitle',
                parent=self.styles['Heading1'],
                fontSize=18,
                spaceAfter=30,
                alignment=1
            )
            story.append(Paragraph(f"User Activity Report - {data['user_info']['username']}", title_style))
            story.append(Spacer(1, 20))
            
            # User information
            story.append(Paragraph("User Information", self.styles['Heading2']))
            story.append(Spacer(1, 12))
            
            user_data = [
                ['Field', 'Value'],
                ['Username', data['user_info']['username']],
                ['Email', data['user_info']['email']],
                ['Date Joined', data['user_info']['date_joined']],
                ['Last Login', data['user_info']['last_login']],
                ['Is Active', 'Yes' if data['user_info']['is_active'] else 'No'],
                ['Failed Login Attempts', str(data['user_info']['failed_login_attempts'])]
            ]
            
            user_table = Table(user_data, colWidths=[2*inch, 3*inch])
            user_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 10),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(user_table)
            story.append(Spacer(1, 20))
            
            # Activity summary
            story.append(Paragraph("Activity Summary", self.styles['Heading2']))
            story.append(Spacer(1, 12))
            
            activity_data = [
                ['Metric', 'Value'],
                ['Total Logins', str(data['activity_summary']['total_logins'])],
                ['Total Transactions', str(data['activity_summary']['total_transactions'])],
                ['Total Amount', f"${data['activity_summary']['total_amount']:,.2f}"],
                ['Fraud Transactions', str(data['activity_summary']['fraud_transactions'])],
                ['Total Notifications', str(data['activity_summary']['total_notifications'])],
                ['Unread Notifications', str(data['activity_summary']['unread_notifications'])],
                ['Failed Login Attempts', str(data['activity_summary']['failed_login_attempts'])]
            ]
            
            activity_table = Table(activity_data, colWidths=[2*inch, 2*inch])
            activity_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 10),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
                ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
                ('GRID', (0, 0), (-1, -1), 1, colors.black)
            ]))
            story.append(activity_table)
            
            doc.build(story)
            return response
            
        except Exception as e:
            logger.error(f"Error exporting user report to PDF: {e}")
            return None
    
    def _export_user_report_to_csv(self, data):
        """Export user report to CSV format"""
        try:
            response = HttpResponse(content_type='text/csv')
            response['Content-Disposition'] = f"attachment; filename=\"user_activity_report_{data['user_info']['username']}_{datetime.now().strftime('%Y%m%d')}.csv\""
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            response['Pragma'] = 'no-cache'
            response['Expires'] = '0'
            
            # Write user info
            response.write("User Information\n")
            response.write("Field,Value\n")
            response.write(f"Username,{data['user_info']['username']}\n")
            response.write(f"Email,{data['user_info']['email']}\n")
            response.write(f"Date Joined,{data['user_info']['date_joined']}\n")
            response.write(f"Last Login,{data['user_info']['last_login']}\n")
            response.write(f"Is Active,{'Yes' if data['user_info']['is_active'] else 'No'}\n")
            response.write(f"Failed Login Attempts,{data['user_info']['failed_login_attempts']}\n\n")
            
            # Write activity summary
            response.write("Activity Summary\n")
            response.write("Metric,Value\n")
            response.write(f"Total Logins,{data['activity_summary']['total_logins']}\n")
            response.write(f"Total Transactions,{data['activity_summary']['total_transactions']}\n")
            response.write(f"Total Amount,${data['activity_summary']['total_amount']:,.2f}\n")
            response.write(f"Fraud Transactions,{data['activity_summary']['fraud_transactions']}\n")
            response.write(f"Total Notifications,{data['activity_summary']['total_notifications']}\n")
            response.write(f"Unread Notifications,{data['activity_summary']['unread_notifications']}\n")
            response.write(f"Failed Login Attempts,{data['activity_summary']['failed_login_attempts']}\n\n")
            
            # Write login history
            if data['login_history']:
                response.write("Login History\n")
                df = pd.DataFrame(data['login_history'])
                df.to_csv(response, index=False)
                response.write("\n")
            
            return response
            
        except Exception as e:
            logger.error(f"Error exporting user report to CSV: {e}")
            return None

# Global report service instance
report_service = ReportService()
