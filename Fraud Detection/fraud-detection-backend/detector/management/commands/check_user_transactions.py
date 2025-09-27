from django.core.management.base import BaseCommand
from detector.models import CustomUser, BankAccount, BankTransaction

class Command(BaseCommand):
    help = 'Check transactions for specific users'

    def add_arguments(self, parser):
        parser.add_argument('--username', type=str, help='Username to check')

    def handle(self, *args, **options):
        username = options.get('username', 'testuser1')
        
        try:
            user = CustomUser.objects.get(username=username)
            self.stdout.write(f"Checking transactions for user: {username}")
            self.stdout.write("=" * 50)
            
            # Check bank accounts
            bank_accounts = BankAccount.objects.filter(user=user)
            self.stdout.write(f"Bank accounts: {bank_accounts.count()}")
            
            for account in bank_accounts:
                self.stdout.write(f"  - Account: {account.account_number} ({account.bank_name})")
                
                # Check transactions from this account
                sent_transactions = BankTransaction.objects.filter(sender=account)
                self.stdout.write(f"    Sent transactions: {sent_transactions.count()}")
                
                for tx in sent_transactions:
                    self.stdout.write(f"      - ID: {tx.id}, Amount: {tx.amount}, Status: {tx.status}")
                
                # Check transactions to this account
                received_transactions = BankTransaction.objects.filter(receiver=account)
                self.stdout.write(f"    Received transactions: {received_transactions.count()}")
                
                for tx in received_transactions:
                    self.stdout.write(f"      - ID: {tx.id}, Amount: {tx.amount}, Status: {tx.status}")
            
            # Check all transactions for this user (any account)
            all_transactions = BankTransaction.objects.filter(sender__user=user)
            self.stdout.write(f"\nTotal transactions for {username}: {all_transactions.count()}")
            
            if all_transactions.exists():
                for tx in all_transactions[:10]:  # Show first 10
                    self.stdout.write(f"  - ID: {tx.id}, Amount: {tx.amount}, Status: {tx.status}, Date: {tx.transaction_date}")
            else:
                self.stdout.write(f"No transactions found for {username}")
                
        except CustomUser.DoesNotExist:
            self.stdout.write(self.style.ERROR(f"User {username} not found"))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Error: {e}"))
