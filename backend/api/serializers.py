from rest_framework import serializers
from .models import Category, Product, Sale, SaleItem, Repair, Debt

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = '__all__'

class SaleItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)

    class Meta:
        model = SaleItem
        fields = ['id', 'product', 'product_name', 'quantity', 'unit_price']

class SaleSerializer(serializers.ModelSerializer):
    items = SaleItemSerializer(many=True)

    class Meta:
        model = Sale
        fields = ['id', 'date', 'client_name', 'total_amount', 'paid_amount', 'is_debt', 'items']

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        sale = Sale.objects.create(**validated_data)
        for item_data in items_data:
            SaleItem.objects.create(sale=sale, **item_data)
            # Update stock
            product = item_data['product']
            product.quantity -= item_data['quantity']
            product.save()
        
        # If it's a debt, create Debt record
        if sale.is_debt:
            remaining = sale.total_amount - sale.paid_amount
            Debt.objects.create(sale=sale, remaining_amount=remaining)
            
        return sale

class RepairSerializer(serializers.ModelSerializer):
    class Meta:
        model = Repair
        fields = '__all__'

class DebtSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source='sale.client_name', read_only=True)
    sale_date = serializers.DateTimeField(source='sale.date', read_only=True)
    total_amount = serializers.DecimalField(source='sale.total_amount', max_digits=10, decimal_places=2, read_only=True)

    class Meta:
        model = Debt
        fields = '__all__'
