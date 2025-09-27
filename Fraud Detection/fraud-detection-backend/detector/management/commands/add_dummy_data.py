from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from decimal import Decimal
import random
from datetime import datetime, timedelta

from detector.models import CustomUser, BankAccount, BankTransaction

User = get_user_model()

class Command(BaseCommand):
    help = 'Add dummy accounts and transactions for testing purposes'

    def add_arguments(self, parser):
        parser.add_argument(
            '--accounts',
            type=int,
            default=10,
            help='Number of dummy accounts to create (default: 10)'
        )
        parser.add_argument(
            '--transactions-per-account',
            type=int,
            default=4,
            help='Number of transactions per account (default: 4)'
        )

    def handle(self, *args, **options):
        num_accounts = options['accounts']
        transactions_per_account = options['transactions_per_account']
        
        self.stdout.write(f'Creating {num_accounts} dummy accounts with {transactions_per_account} transactions each...')
        
        # Sample data for generating realistic dummy data
        bank_names = [
            'State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 
            'Punjab National Bank', 'Bank of Baroda', 'Canara Bank', 'Union Bank of India',
            'Bank of India', 'Central Bank of India'
        ]
        
        branch_names = [
            'Main Branch', 'City Center', 'Industrial Area', 'Residential Colony',
            'Airport Road', 'Station Road', 'Market Place', 'University Area'
        ]
        
        cities = [
            'Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Kolkata',
            'Pune', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Kanpur', 'Nagpur',
            'Indore', 'Thane', 'Bhopal', 'Visakhapatnam', 'Patna', 'Vadodara'
        ]
        
        states = [
            'MH', 'DL', 'KA', 'TG', 'TN', 'WB', 'GJ', 'RJ', 'UP', 'MP',
            'AP', 'BR', 'HR', 'PB', 'OR', 'KL', 'JH', 'AS'
        ]
        
        transaction_types = ['transfer', 'payment', 'withdrawal']
        transaction_categories = ['shopping', 'food', 'transport', 'entertainment', 'utilities', 'healthcare']
        
        # Create dummy users and accounts
        created_accounts = []
        
        for i in range(num_accounts):
            # Create user
            username = f'dummy_user_{i+1}'
            email = f'dummy{i+1}@example.com'
            
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    'email': email,
                    'first_name': f'Dummy{i+1}',
                    'last_name': f'User{i+1}',
                    'is_active': True,
                    'is_staff': False,
                    'is_superuser': False
                }
            )
            
            if created:
                user.set_password('dummy123')
                user.save()
                self.stdout.write(f'Created user: {username}')
            
            # Create bank account
            account_number = f'{random.randint(100000000, 999999999)}'
            ifsc_code = f'{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}0{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.randint(100000, 999999)}'
            
            bank_account = BankAccount.objects.create(
                user=user,
                account_holder_name=f'{user.first_name} {user.last_name}',
                account_number=account_number,
                bank_name=random.choice(bank_names),
                ifsc_code=ifsc_code,
                branch_name=random.choice(branch_names),
                mobile_number=f'{random.randint(7000000000, 9999999999)}',
                current_balance=Decimal(random.randint(10000, 1000000)),
                is_primary=True,
                is_active=True
            )
            
            created_accounts.append(bank_account)
            self.stdout.write(f'Created bank account: {bank_account.account_number} for {user.username}')
        
        # Create transactions for each account
        total_transactions = 0
        
        for account in created_accounts:
            # Create 3-5 transactions per account
            num_transactions = random.randint(3, 5)
            
            for j in range(num_transactions):
                # Generate random transaction data
                amount = Decimal(random.randint(100, 50000))
                transaction_type = random.choice(transaction_types)
                category = random.choice(transaction_categories)
                
                # Random date within last 30 days
                days_ago = random.randint(0, 30)
                transaction_date = timezone.now() - timedelta(days=days_ago)
                
                # Generate unique reference ID with microsecond precision
                import time
                reference_id = f"TXN{int(time.time() * 1000000)}{random.randint(1000, 9999)}"
                
                # Create transaction
                transaction = BankTransaction.objects.create(
                    sender=account,
                    receiver_account_number=f'{random.randint(100000000, 999999999)}',
                    receiver_bank_name=random.choice(bank_names),
                    receiver_ifsc_code=f'{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}0{random.choice("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}{random.randint(100000, 999999)}',
                    amount=amount,
                    remarks=f'{transaction_type.title()} for {category}',
                    status='completed',
                    reference_id=reference_id,
                    transaction_date=transaction_date,
                    transaction_type=transaction_type,
                    category=category,
                    risk_percentage=random.uniform(0, 100),
                    is_fraudulent=random.choice([True, False]),
                    device_id=f'device_{random.randint(1000, 9999)}',
                    ip_address=f'{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}'
                )
                
                total_transactions += 1
                
                # Update account balance
                if transaction.status == 'completed':
                    account.current_balance -= amount
                    account.last_transaction_date = transaction_date
                    account.save()
            
            self.stdout.write(f'Created {num_transactions} transactions for account {account.account_number}')
        
        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully created {len(created_accounts)} dummy accounts with {total_transactions} total transactions!'
            )
        )
        
        # Display summary
        self.stdout.write('\nSummary:')
        self.stdout.write(f'- Users created: {len(created_accounts)}')
        self.stdout.write(f'- Bank accounts created: {len(created_accounts)}')
        self.stdout.write(f'- Total transactions created: {total_transactions}')
        self.stdout.write(f'- Average transactions per account: {total_transactions / len(created_accounts):.1f}')
        
        # Show sample data
        self.stdout.write('\nSample data created:')
        for account in created_accounts[:3]:  # Show first 3 accounts
            transactions = account.sent_transactions.all()[:3]
            self.stdout.write(f'\nAccount: {account.account_holder_name} ({account.account_number})')
            self.stdout.write(f'Bank: {account.bank_name} - Balance: ₹{account.current_balance}')
            for trans in transactions:
                self.stdout.write(f'  - {trans.transaction_type.title()}: ₹{trans.amount} ({trans.category}) - {trans.transaction_date.strftime("%Y-%m-%d")}')
