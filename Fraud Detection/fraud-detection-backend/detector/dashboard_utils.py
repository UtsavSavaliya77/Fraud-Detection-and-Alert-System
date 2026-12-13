import os
import pandas as pd
import matplotlib
matplotlib.use('Agg')  # Set the backend to non-interactive
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np
from io import BytesIO
import base64

def get_transaction_stats(data):
    """Get basic statistics for transactions"""
    total_transactions = len(data)
    total_fraud = data['is_fraud'].sum()
    fraud_percentage = (total_fraud / total_transactions) * 100
    avg_transaction = data['amount'].mean()
    max_transaction = data['amount'].max()
    
    return {
        'total_transactions': total_transactions,
        'total_fraud': int(total_fraud),
        'fraud_percentage': round(fraud_percentage, 2),
        'avg_transaction': round(avg_transaction, 2),
        'max_transaction': round(max_transaction, 2)
    }

def generate_fraud_by_category(data):
    """Generate fraud by category visualization"""
    fraud_by_category = data.groupby('category')['is_fraud'].mean() * 100
    fraud_by_category = fraud_by_category.sort_values(ascending=False)
    
    plt.figure(figsize=(10, 6))
    sns.barplot(x=fraud_by_category.index, y=fraud_by_category.values)
    plt.title('Fraud Percentage by Category')
    plt.xlabel('Category')
    plt.ylabel('Fraud Percentage')
    plt.xticks(rotation=45, ha='right')
    plt.tight_layout()
    
    img = BytesIO()
    plt.savefig(img, format='png')
    plt.close()
    img.seek(0)
    
    return base64.b64encode(img.getvalue()).decode()

def generate_fraud_by_amount(data):
    """Generate fraud by amount range visualization"""
    # Create amount bins
    bins = [0, 10, 50, 100, 500, 1000, data['amount'].max()]
    labels = ['0-10', '10-50', '50-100', '100-500', '500-1000', '1000+']
    data['amount_bin'] = pd.cut(data['amount'], bins=bins, labels=labels)
    
    # Calculate fraud percentage by amount bin
    fraud_by_amount = data.groupby('amount_bin')['is_fraud'].mean() * 100
    
    plt.figure(figsize=(10, 6))
    sns.barplot(x=fraud_by_amount.index, y=fraud_by_amount.values)
    plt.title('Fraud Percentage by Transaction Amount')
    plt.xlabel('Amount Range ($)')
    plt.ylabel('Fraud Percentage')
    plt.tight_layout()
    
    img = BytesIO()
    plt.savefig(img, format='png')
    plt.close()
    img.seek(0)
    
    return base64.b64encode(img.getvalue()).decode()

def generate_fraud_by_time(data):
    """Generate fraud by time of day visualization"""
    # Extract hour from transaction time
    data['hour'] = data['trans_date_trans_time'].dt.hour
    
    # Calculate fraud percentage by hour
    fraud_by_hour = data.groupby('hour')['is_fraud'].mean() * 100
    
    plt.figure(figsize=(12, 6))
    sns.lineplot(x=fraud_by_hour.index, y=fraud_by_hour.values, marker='o')
    plt.title('Fraud Percentage by Hour of Day')
    plt.xlabel('Hour (24-hour format)')
    plt.ylabel('Fraud Percentage')
    plt.xticks(range(0, 24))
    plt.grid(True, linestyle='--', alpha=0.7)
    plt.tight_layout()
    
    img = BytesIO()
    plt.savefig(img, format='png')
    plt.close()
    img.seek(0)
    
    return base64.b64encode(img.getvalue()).decode()

def generate_transaction_heatmap(data):
    """Generate transaction heatmap by day and hour"""
    # Extract day of week and hour
    data['day_of_week'] = data['trans_date_trans_time'].dt.day_name()
    data['hour'] = data['trans_date_trans_time'].dt.hour
    
    # Order days of week
    day_order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    data['day_of_week'] = pd.Categorical(data['day_of_week'], categories=day_order, ordered=True)
    
    # Create pivot table
    heatmap_data = pd.pivot_table(
        data=data,
        values='is_fraud',
        index='day_of_week',
        columns='hour',
        aggfunc=lambda x: np.mean(x) * 100
    ).fillna(0)
    
    plt.figure(figsize=(14, 8))
    sns.heatmap(heatmap_data, cmap='YlOrRd', annot=False, linewidths=0.5)
    plt.title('Fraud Percentage Heatmap by Day and Hour')
    plt.xlabel('Hour of Day')
    plt.ylabel('Day of Week')
    plt.tight_layout()
    
    img = BytesIO()
    plt.savefig(img, format='png')
    plt.close()
    img.seek(0)
    
    return base64.b64encode(img.getvalue()).decode()

def generate_geographic_fraud(data):
    """Generate fraud percentage by state"""
    # Group by state and calculate fraud percentage
    state_fraud = data.groupby('state')['is_fraud'].agg(['count', 'sum'])
    state_fraud['percentage'] = (state_fraud['sum'] / state_fraud['count']) * 100
    state_fraud = state_fraud.sort_values('percentage', ascending=False).head(10)
    
    plt.figure(figsize=(10, 6))
    sns.barplot(x=state_fraud.index, y=state_fraud['percentage'])
    plt.title('Top 10 States by Fraud Percentage')
    plt.xlabel('State')
    plt.ylabel('Fraud Percentage')
    plt.xticks(rotation=45)
    plt.tight_layout()
    
    img = BytesIO()
    plt.savefig(img, format='png')
    plt.close()
    img.seek(0)
    
    return base64.b64encode(img.getvalue()).decode()
    
def generate_dashboard_visualizations(data_path=None):
    """Generate all visualizations for the dashboard"""
    try:
        if data_path is None:
            local_csv = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fraudTrain_small.csv')
            root_csv = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'fraudTrain_small.csv')
            data_path = local_csv if os.path.exists(local_csv) else root_csv
        
        # Load data
        data = pd.read_csv(data_path)
        data['trans_date_trans_time'] = pd.to_datetime(data['trans_date_trans_time'])
        
        # Handle column name differences
        if 'amt' in data.columns:
            data.rename(columns={'amt': 'amount'}, inplace=True)
        
        # Generate visualizations
        stats = get_transaction_stats(data)
        category_viz = generate_fraud_by_category(data)
        amount_viz = generate_fraud_by_amount(data)
        time_viz = generate_fraud_by_time(data)
        geo_viz = generate_geographic_fraud(data)
        heatmap_viz = generate_transaction_heatmap(data)
        
        return {
            'stats': stats,
            'category_viz': category_viz,
            'amount_viz': amount_viz,
            'time_viz': time_viz,
            'geo_viz': geo_viz,
            'heatmap_viz': heatmap_viz
        }
    except Exception as e:
        # Return empty visualizations in case of error
        return {
            'stats': {
                'total_transactions': 0,
                'total_fraud': 0,
                'fraud_percentage': 0,
                'avg_transaction': 0,
                'max_transaction': 0
            },
            'category_viz': '',
            'amount_viz': '',
            'time_viz': '',
            'geo_viz': '',
            'heatmap_viz': '',
            'error': str(e)
        }

def generate_dashboard_from_database():
    """Generate dashboard data from real database transactions"""
    try:
        from .models import BankTransaction
        from django.db.models import Count, Avg, Max, Sum
        from django.utils import timezone
        from datetime import timedelta
        
        # Get all transactions
        transactions = BankTransaction.objects.all()
        
        if not transactions.exists():
            # Return empty stats if no transactions
            return {
                'stats': {
                    'total_transactions': 0,
                    'total_fraud': 0,
                    'fraud_percentage': 0,
                    'avg_transaction': 0,
                    'max_transaction': 0
                },
                'charts': {
                    'category_data': {'labels': [], 'datasets': [{'data': []}]},
                    'amount_data': {'labels': [], 'datasets': [{'data': []}]},
                    'time_data': {'labels': [], 'datasets': [{'data': []}]},
                    'heatmap_data': {'labels': [], 'datasets': [{'data': []}]},
                    'geo_data': {'labels': [], 'datasets': [{'data': []}]}
                }
            }
        
        # Calculate basic stats
        total_transactions = transactions.count()
        total_fraud = transactions.filter(is_fraudulent=True).count()
        fraud_percentage = (total_fraud / total_transactions * 100) if total_transactions > 0 else 0
        avg_transaction = transactions.aggregate(Avg('amount'))['amount__avg'] or 0
        max_transaction = transactions.aggregate(Max('amount'))['amount__max'] or 0
        
        stats = {
            'total_transactions': total_transactions,
            'total_fraud': total_fraud,
            'fraud_percentage': round(fraud_percentage, 2),
            'avg_transaction': round(float(avg_transaction), 2),
            'max_transaction': round(float(max_transaction), 2)
        }
        
        # Generate chart data from database
        charts = generate_chart_data_from_db(transactions)
        
        return {
            'stats': stats,
            'charts': charts
        }
        
    except Exception as e:
        print(f"Error generating dashboard from database: {e}")
        return {
            'stats': {
                'total_transactions': 0,
                'total_fraud': 0,
                'fraud_percentage': 0,
                'avg_transaction': 0,
                'max_transaction': 0
            },
            'charts': {
                'category_data': {'labels': [], 'datasets': [{'data': []}]},
                'amount_data': {'labels': [], 'datasets': [{'data': []}]},
                'time_data': {'labels': [], 'datasets': [{'data': []}]},
                'heatmap_data': {'labels': [], 'datasets': [{'data': []}]},
                'geo_data': {'labels': [], 'datasets': [{'data': []}]}
            },
            'error': str(e)
        }

def generate_chart_data_from_db(transactions):
    """Generate chart data from database transactions"""
    from django.db.models import Count, Avg
    from django.utils import timezone
    from datetime import timedelta
    
    # Category data (using receiver_bank_name as category)
    category_stats = transactions.values('receiver_bank_name').annotate(
        count=Count('id'),
        fraud_count=Count('id', filter={'is_fraudulent': True})
    ).order_by('-count')[:10]
    
    category_data = {
        'labels': [item['receiver_bank_name'] or 'Unknown' for item in category_stats],
        'datasets': [{
            'label': 'Fraud Rate (%)',
            'data': [round((item['fraud_count'] / item['count']) * 100, 2) for item in category_stats],
            'backgroundColor': [
                'rgba(255, 99, 132, 0.8)', 'rgba(54, 162, 235, 0.8)', 'rgba(255, 206, 86, 0.8)',
                'rgba(75, 192, 192, 0.8)', 'rgba(153, 102, 255, 0.8)', 'rgba(255, 159, 64, 0.8)',
                'rgba(199, 199, 199, 0.8)', 'rgba(83, 102, 255, 0.8)', 'rgba(78, 252, 3, 0.8)',
                'rgba(252, 3, 244, 0.8)'
            ]
        }]
    }
    
    # Amount data (create amount ranges)
    amount_ranges = [
        (0, 50, '$0-50'),
        (50, 100, '$51-100'),
        (100, 200, '$101-200'),
        (200, 500, '$201-500'),
        (500, 1000, '$501-1000'),
        (1000, float('inf'), '$1000+')
    ]
    
    amount_data = {
        'labels': [label for _, _, label in amount_ranges],
        'datasets': [{
            'label': 'Fraud Rate (%)',
            'data': []
        }]
    }
    
    for min_amt, max_amt, _ in amount_ranges:
        if max_amt == float('inf'):
            range_transactions = transactions.filter(amount__gte=min_amt)
        else:
            range_transactions = transactions.filter(amount__gte=min_amt, amount__lt=max_amt)
        
        total_in_range = range_transactions.count()
        fraud_in_range = range_transactions.filter(is_fraudulent=True).count()
        fraud_rate = (fraud_in_range / total_in_range * 100) if total_in_range > 0 else 0
        amount_data['datasets'][0]['data'].append(round(fraud_rate, 2))
    
    # Time data (by hour)
    time_data = {
        'labels': [f'{i}AM' if i < 12 else f'{i-12}PM' for i in range(24)],
        'datasets': [{
            'label': 'Fraud Rate (%)',
            'data': []
        }]
    }
    
    for hour in range(24):
        hour_transactions = transactions.filter(transaction_date__hour=hour)
        total_in_hour = hour_transactions.count()
        fraud_in_hour = hour_transactions.filter(is_fraudulent=True).count()
        fraud_rate = (fraud_in_hour / total_in_hour * 100) if total_in_hour > 0 else 0
        time_data['datasets'][0]['data'].append(round(fraud_rate, 2))
    
    # Heatmap data (by day of week)
    days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    heatmap_data = {
        'labels': days,
        'datasets': [{
            'label': 'Fraud Rate (%)',
            'data': []
        }]
    }
    
    for day in days:
        day_transactions = transactions.filter(transaction_date__week_day=days.index(day) + 1)
        total_in_day = day_transactions.count()
        fraud_in_day = day_transactions.filter(is_fraudulent=True).count()
        fraud_rate = (fraud_in_day / total_in_day * 100) if total_in_day > 0 else 0
        heatmap_data['datasets'][0]['data'].append(round(fraud_rate, 2))
    
    # Geographic data (using a placeholder since we don't have location data)
    geo_data = {
        'labels': ['Transactions'],
        'datasets': [{
            'label': 'Total Transactions',
            'data': [transactions.count()]
        }]
    }
    
    return {
        'category_data': category_data,
        'amount_data': amount_data,
        'time_data': time_data,
        'heatmap_data': heatmap_data,
        'geo_data': geo_data
    } 