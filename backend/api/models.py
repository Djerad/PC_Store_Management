from django.db import models
from django.utils import timezone

class Category(models.Model):
    name = models.CharField(max_length=100)
    
    def __str__(self):
        return self.name

class Product(models.Model):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True)
    buy_price = models.DecimalField(max_digits=10, decimal_places=2)
    sell_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.IntegerField(default=0)
    supplier = models.CharField(max_length=255, blank=True)
    min_stock_alert = models.IntegerField(default=5)
    
    def __str__(self):
        return self.name
    
    @property
    def is_low_stock(self):
        return self.quantity <= self.min_stock_alert

class Sale(models.Model):
    date = models.DateTimeField(default=timezone.now)
    client_name = models.CharField(max_length=255, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2)
    is_debt = models.BooleanField(default=False)
    
    def __str__(self):
        return f"Sale {self.id} - {self.client_name} - {self.date}"

class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, related_name='items', on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    
    def __str__(self):
        return f"{self.product.name} x {self.quantity}"

class Repair(models.Model):
    STATUS_CHOICES = [
        ('RECEIVED', 'Received'),
        ('DELIVERED', 'Delivered'),
    ]
    
    client_name = models.CharField(max_length=255)
    client_phone = models.CharField(max_length=20)
    device_type = models.CharField(max_length=255)
    problem_description = models.TextField()
    repair_price = models.DecimalField(max_digits=10, decimal_places=2)
    date_received = models.DateTimeField(default=timezone.now)
    date_delivered = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='RECEIVED')
    
    def __str__(self):
        return f"Repair {self.id} - {self.client_name}"

class Debt(models.Model):
    sale = models.OneToOneField(Sale, on_delete=models.CASCADE, related_name='debt_record')
    remaining_amount = models.DecimalField(max_digits=10, decimal_places=2)
    last_payment_date = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Debt for Sale {self.sale.id} - {self.remaining_amount} left"
