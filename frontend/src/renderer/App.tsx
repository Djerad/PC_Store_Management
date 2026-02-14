import React, { useState, useEffect } from 'react';
import {
    LayoutDashboard, Package, ShoppingCart,
    Wrench, CreditCard, Search, Plus,
    AlertTriangle, DollarSign, Users,
    TrendingUp, ArrowRight, Save, X, Trash2, Phone
} from 'lucide-react';
import api from './api';
import datexLogo from '/assets/datex-logo.jpg';
import { generateReceipt } from './ReceiptService';

// Helper to convert image URL to Base64
const imageUrlToBase64 = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL('image/jpeg'));
            } else {
                reject(new Error('Failed to get canvas context'));
            }
        };
        img.onerror = reject;
        img.src = url;
    });
};

// --- Views ---
const DashboardView = ({ stats: initialStats }: { stats: any }) => {
    const [stats, setStats] = useState(initialStats);
    const [dateRange, setDateRange] = useState({
        start: new Date().toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
    });
    const isFirstRender = React.useRef(true);

    const fetchDashboardStats = async () => {
        try {
            const res = await api.get(`dashboard/?start_date=${dateRange.start}&end_date=${dateRange.end}`);
            setStats(res.data);
        } catch (err) {
            console.error("Error fetching stats:", err);
        }
    };

    useEffect(() => {
        // Always fetch on mount or when date range changes
        if (isFirstRender.current) {
            isFirstRender.current = false;
            fetchDashboardStats();
        } else {
            // Debounce subsequent date changes
            const timeoutId = setTimeout(() => {
                fetchDashboardStats();
            }, 300);
            return () => clearTimeout(timeoutId);
        }
    }, [dateRange]);

    return (
        <div>
            <div className="header">
                <div className="title">Dashboard</div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    <input type="date" className="input" value={dateRange.start} onChange={e => setDateRange({ ...dateRange, start: e.target.value })} />
                    <span style={{ color: 'var(--text-muted)' }}>to</span>
                    <input type="date" className="input" value={dateRange.end} onChange={e => setDateRange({ ...dateRange, end: e.target.value })} />
                </div>
            </div>

            <div className="stats-grid">
                <div className="card">
                    <div className="card-title">Total Sales</div>
                    <div className="card-value">${stats?.total_sales?.toFixed(2) || '0.00'}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{stats?.total_sales_count || 0} transactions</div>
                </div>
                <div className="card">
                    <div className="card-title">Total Profit</div>
                    <div className="card-value" style={{ color: 'var(--success)' }}>${stats?.total_profit?.toFixed(2) || '0.00'}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cost: ${stats?.total_cost?.toFixed(2) || '0.00'}</div>
                </div>
                <div className="card">
                    <div className="card-title">Repair Income</div>
                    <div className="card-value" style={{ color: 'var(--accent)' }}>${stats?.total_repair_income?.toFixed(2) || '0.00'}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{stats?.repairs_count || 0} repairs</div>
                </div>
                <div className="card">
                    <div className="card-title">Active Repairs</div>
                    <div className="card-value" style={{ color: 'var(--warning)' }}>{stats?.pending_repairs || 0}</div>
                </div>
                <div className="card">
                    <div className="card-title">Total Debts</div>
                    <div className="card-value" style={{ color: 'var(--danger)' }}>${stats?.total_debt?.toFixed(2) || '0.00'}</div>
                </div>
                <div className="card">
                    <div className="card-title">Low Stock Alerts</div>
                    <div className="card-value" style={{ color: 'var(--warning)' }}>{stats?.low_stock_count || 0}</div>
                </div>
            </div>

            <div className="title" style={{ fontSize: '1.25rem', marginBottom: '1rem', marginTop: '2rem' }}>Product Sales ({dateRange.start} to {dateRange.end})</div>
            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Product Name</th>
                            <th>Quantity Sold</th>
                            <th>Total Revenue</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stats?.product_stats?.length > 0 ? (
                            stats.product_stats.map((p: any, idx: number) => (
                                <tr key={idx}>
                                    <td>{p.product__name}</td>
                                    <td>{p.total_qty}</td>
                                    <td>${p.total_revenue?.toFixed(2)}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No sales in this period.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const InventoryView = () => {
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [formData, setFormData] = useState({
        name: '', buy_price: 0, sell_price: 0, quantity: 0, min_stock_alert: 5
    });

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            fetchProducts();
        }, 500);
        return () => clearTimeout(timeoutId);
    }, [searchTerm]);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await api.get(`products/?search=${searchTerm}`);
            setProducts(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setFormData({ name: '', buy_price: 0, sell_price: 0, quantity: 0, min_stock_alert: 5 });
        setEditingId(null);
    };

    const handleOpenAdd = () => {
        resetForm();
        setShowModal(true);
    };

    const handleEdit = (p: any) => {
        setFormData({
            name: p.name,
            buy_price: p.buy_price,
            sell_price: p.sell_price,
            quantity: p.quantity,
            min_stock_alert: p.min_stock_alert
        });
        setEditingId(p.id);
        setShowModal(true);
    };

    const handleDelete = async (id: number) => {
        if (!confirm("Are you sure you want to delete this product?")) return;
        try {
            await api.delete(`products/${id}/`);
            fetchProducts();
        } catch (err: any) {
            console.error(err);
            if (err.response && err.response.status === 500) {
                alert("Cannot delete product because it is part of existing sales or repairs. Please delete those records first.");
            } else {
                alert("Failed to delete product.");
            }
        }
    };

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        try {
            if (editingId) {
                await api.put(`products/${editingId}/`, formData);
            } else {
                await api.post('products/', formData);
            }
            setShowModal(false);
            fetchProducts();
            resetForm();
        } catch (err) {
            console.error(err);
        }
    };

    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div className="header">
                <div className="title">Inventory</div>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <div style={{ position: 'relative' }}>
                        <Search size={18} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                        <input
                            className="input"
                            placeholder="Search products..."
                            style={{ paddingLeft: '2.5rem', width: '250px' }}
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button className="btn btn-primary" onClick={handleOpenAdd}>
                        <Plus size={18} /> Add Product
                    </button>
                </div>
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Quantity</th>
                            <th>Buy Price</th>
                            <th>Sell Price</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredProducts.map(p => (
                            <tr key={p.id}>
                                <td>{p.name}</td>
                                <td>{p.quantity}</td>
                                <td>${p.buy_price}</td>
                                <td>${p.sell_price}</td>
                                <td>
                                    {p.quantity <= p.min_stock_alert ?
                                        <span className="badge badge-warning">Low Stock</span> :
                                        <span className="badge badge-success">In Stock</span>
                                    }
                                </td>
                                <td>
                                    <button className="btn" style={{ padding: '4px', marginRight: '0.5rem' }} onClick={() => handleEdit(p)}>
                                        <Wrench size={16} color="var(--accent)" />
                                    </button>
                                    <button className="btn" style={{ padding: '4px' }} onClick={() => handleDelete(p.id)}>
                                        <Trash2 size={16} color="var(--danger)" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <div className="header">
                            <div className="title" style={{ fontSize: '1.25rem' }}>{editingId ? 'Edit Product' : 'Add New Product'}</div>
                            <button onClick={() => setShowModal(false)}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label className="label">Product Name</label>
                                <input className="input" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div className="form-group">
                                    <label className="label">Buy Price</label>
                                    <input className="input" type="number" step="0.01" required value={formData.buy_price} onChange={e => setFormData({ ...formData, buy_price: parseFloat(e.target.value) })} />
                                </div>
                                <div className="form-group">
                                    <label className="label">Sell Price</label>
                                    <input className="input" type="number" step="0.01" required value={formData.sell_price} onChange={e => setFormData({ ...formData, sell_price: parseFloat(e.target.value) })} />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div className="form-group">
                                    <label className="label">Quantity</label>
                                    <input className="input" type="number" required value={formData.quantity} onChange={e => setFormData({ ...formData, quantity: parseInt(e.target.value) })} />
                                </div>
                                <div className="form-group">
                                    <label className="label">Min Stock Alert</label>
                                    <input className="input" type="number" required value={formData.min_stock_alert} onChange={e => setFormData({ ...formData, min_stock_alert: parseInt(e.target.value) })} />
                                </div>
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                                {editingId ? 'Update Product' : 'Save Product'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- POS View ---
const POSView = () => {
    const [products, setProducts] = useState<any[]>([]);
    const [cart, setCart] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [clientName, setClientName] = useState('');
    const [paidAmount, setPaidAmount] = useState<number>(0);
    const [paymentMode, setPaymentMode] = useState<'full' | 'partial' | 'debt'>('full');

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            fetchProducts();
        }, 500);
        return () => clearTimeout(timeoutId);
    }, [searchTerm]);

    const fetchProducts = async () => {
        const res = await api.get(`products/?search=${searchTerm}`);
        setProducts(res.data);
    };

    const addToCart = (p: any) => {
        const productData = products.find(prod => prod.id === p.id);
        if (!productData) return;

        const maxStock = productData.quantity;
        const existing = cart.find(item => item.id === p.id);
        const currentQty = existing ? existing.quantity : 0;

        if (currentQty + 1 > maxStock) {
            alert(`Cannot add more. Only ${maxStock} in stock.`);
            return;
        }

        if (existing) {
            setCart(cart.map(item => item.id === p.id ? { ...item, quantity: item.quantity + 1 } : item));
        } else {
            setCart([...cart, { ...p, quantity: 1 }]);
        }
    };

    const removeFromCart = (p: any) => {
        const existing = cart.find(item => item.id === p.id);
        if (existing && existing.quantity > 1) {
            setCart(cart.map(item => item.id === p.id ? { ...item, quantity: item.quantity - 1 } : item));
        } else {
            setCart(cart.filter(item => item.id !== p.id));
        }
    };

    const total = cart.reduce((acc, item) => acc + (item.sell_price * item.quantity), 0);

    useEffect(() => {
        if (paymentMode === 'full') setPaidAmount(total);
        else if (paymentMode === 'debt') setPaidAmount(0);
    }, [total, paymentMode]);

    const handleCheckout = async () => {
        if (cart.length === 0) return;

        if (paymentMode === 'partial') {
            if (paidAmount > total) {
                alert("Paid amount cannot exceed total amount.");
                return;
            }
            if (paidAmount <= 0) {
                alert("Paid amount must be greater than 0.");
                return;
            }
        }

        try {
            const finalPaid = paymentMode === 'full' ? total : (paymentMode === 'debt' ? 0 : paidAmount);
            const data = {
                client_name: clientName,
                total_amount: total,
                paid_amount: finalPaid,
                is_debt: finalPaid < total,
                items: cart.map(item => ({
                    product: item.id,
                    quantity: item.quantity,
                    unit_price: item.sell_price
                }))
            };
            const response = await api.post('sales/', data);

            /* 
            // PDF generation disabled temporarily due to stability issues
            const saleForPdf = {
                ...data,
                id: response.data.id,
                items: cart.map(item => ({
                    ...item,
                    product_name: item.name
                }))
            };

            try {
                const logoB64 = await imageUrlToBase64(datexLogo);
                await generateReceipt(saleForPdf, logoB64);
            } catch (err) {
                console.error("Failed to generate PDF:", err);
                await generateReceipt(saleForPdf);
            }
            */

            setCart([]);
            setClientName('');
            setPaidAmount(0);
            setPaymentMode('full');
            alert('Sale confirmed! Receipt generating...');
            fetchProducts(); // Refresh stock
        } catch (err) {
            console.error(err);
            alert('Error during checkout');
        }
    };

    const filteredProducts = products;

    return (
        <div className="pos-layout">
            <div className="pos-products">
                <div className="header">
                    <div className="title">POS System</div>
                    <div style={{ position: 'relative' }}>
                        <Search size={18} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                        <input
                            className="input"
                            placeholder="Search products..."
                            style={{ paddingLeft: '2.5rem', width: '300px' }}
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
                <div className="products-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
                    {filteredProducts.map(p => (
                        <div key={p.id} className="card product-card" style={{ padding: '1.5rem' }} onClick={() => addToCart(p)}>
                            <div style={{ fontWeight: 700, fontSize: '1.25rem', marginBottom: '0.5rem' }}>{p.name}</div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ color: 'var(--accent)', fontWeight: 700, fontSize: '1.1rem' }}>${p.sell_price}</div>
                                <div style={{ fontSize: '0.9rem', color: p.quantity <= p.min_stock_alert ? 'var(--warning)' : 'var(--text-muted)' }}>
                                    Stock: {p.quantity}
                                </div>
                            </div>
                            <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                Buy: ${p.buy_price}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            <div className="pos-cart">
                <div className="title" style={{ fontSize: '1.25rem', marginBottom: '1.5rem' }}>Cart</div>
                <div className="cart-items">
                    {cart.map(item => (
                        <div key={item.id} className="cart-item">
                            <div style={{ flex: 1 }}>
                                <div style={{ fontWeight: 500 }}>{item.name}</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>${item.sell_price} x {item.quantity}</div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <button className="btn" style={{ padding: '2px 6px' }} onClick={() => removeFromCart(item)}>-</button>
                                <span style={{ fontWeight: 600 }}>{item.quantity}</span>
                                <button className="btn" style={{ padding: '2px 6px' }} onClick={() => addToCart(item)}>+</button>
                            </div>
                            <div style={{ marginLeft: '1rem', fontWeight: 600 }}>${(item.sell_price * item.quantity).toFixed(2)}</div>
                        </div>
                    ))}
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.5rem', marginBottom: '1.5rem' }}>
                        <span>Total</span>
                        <span style={{ color: 'var(--accent)' }}>${total.toFixed(2)}</span>
                    </div>

                    <div className="form-group">
                        <label className="label">Client Name</label>
                        <input className="input" value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Walk-in Client" />
                    </div>

                    <label className="label">Payment Method</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', marginBottom: '1rem' }}>
                        <button
                            className={`btn ${paymentMode === 'full' ? 'btn-primary' : ''}`}
                            onClick={() => setPaymentMode('full')}
                            style={{ border: '1px solid var(--border)' }}
                        >Full</button>
                        <button
                            className={`btn ${paymentMode === 'partial' ? 'btn-primary' : ''}`}
                            onClick={() => setPaymentMode('partial')}
                            style={{ border: '1px solid var(--border)' }}
                        >Partial</button>
                        <button
                            className={`btn ${paymentMode === 'debt' ? 'btn-primary' : ''}`}
                            onClick={() => setPaymentMode('debt')}
                            style={{ border: '1px solid var(--border)' }}
                        >Debt</button>
                    </div>

                    {paymentMode === 'partial' && (
                        <div className="form-group">
                            <label className="label">Paid Amount</label>
                            <input className="input" type="number" value={paidAmount} onChange={e => setPaidAmount(parseFloat(e.target.value))} />
                        </div>
                    )}

                    <button className="btn btn-primary" style={{ width: '100%', padding: '1rem', fontSize: '1.1rem' }} onClick={handleCheckout}>
                        Confirm Sale
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Repairs View ---
const RepairsView = () => {
    const [repairs, setRepairs] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
    const [dateRange, setDateRange] = useState({
        start: new Date().toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
    });
    const [showModal, setShowModal] = useState(false);
    const [newRepair, setNewRepair] = useState({
        client_name: '', client_phone: '', device_type: '', problem_description: '', repair_price: 0
    });

    const fetchRepairs = async () => {
        let url = 'repairs/';
        if (activeTab === 'history') {
            url += `?start_date=${dateRange.start}&end_date=${dateRange.end}&status=DELIVERED`;
        } else {
            url += `?status=RECEIVED`;
        }
        const res = await api.get(url);
        setRepairs(res.data);
    };

    useEffect(() => { fetchRepairs(); }, [activeTab, dateRange]);

    const handleCreate = async (e: any) => {
        e.preventDefault();
        await api.post('repairs/', newRepair);
        setShowModal(false);
        fetchRepairs();
    };

    const [showFinishModal, setShowFinishModal] = useState(false);
    const [finishingRepair, setFinishingRepair] = useState<any>(null);
    const [finalPrice, setFinalPrice] = useState<number>(0);

    const handleConfirmFinish = async (e: any) => {
        e.preventDefault();
        if (!finishingRepair) return;

        try {
            await api.patch(`repairs/${finishingRepair.id}/`, {
                status: 'DELIVERED',
                repair_price: finalPrice,
                date_delivered: new Date().toISOString()
            });
            alert("Repair marked as delivered!");
            setShowFinishModal(false);
            setFinishingRepair(null);
            fetchRepairs();
        } catch (err) {
            console.error("Error finishing repair:", err);
            alert("Failed to update status.");
        }
    };

    const handleStatusChange = async (r: any, newStatus: string) => {
        try {
            if (newStatus === 'DELIVERED' && r.status !== 'DELIVERED') {
                setFinishingRepair(r);
                setFinalPrice(r.repair_price);
                setShowFinishModal(true);
            } else {
                await api.patch(`repairs/${r.id}/`, { status: newStatus });
                fetchRepairs();
            }
        } catch (err) {
            console.error("Error updating status:", err);
            alert("Failed to update status. Please try again.");
            fetchRepairs();
        }
    };

    const handleDeleteRepair = async (id: number) => {
        if (!confirm("Are you sure you want to permanently delete this repair record?")) return;
        try {
            await api.delete(`repairs/${id}/`);
            fetchRepairs();
        } catch (err) {
            console.error("Error deleting repair:", err);
            alert("Failed to delete repair.");
        }
    };

    const activeRepairs = repairs.filter(r => r.status === 'RECEIVED');
    const historyRepairs = repairs.filter(r => r.status === 'DELIVERED');

    return (
        <div>
            <div className="header" style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <div
                        className={`title ${activeTab === 'active' ? 'active-tab' : 'inactive-tab'}`}
                        onClick={() => setActiveTab('active')}
                        style={{ cursor: 'pointer', borderBottom: activeTab === 'active' ? '2px solid var(--accent)' : 'none', paddingBottom: '4px' }}
                    >
                        Active Repairs
                    </div>
                    <div
                        className={`title ${activeTab === 'history' ? 'active-tab' : 'inactive-tab'}`}
                        onClick={() => setActiveTab('history')}
                        style={{ cursor: 'pointer', borderBottom: activeTab === 'history' ? '2px solid var(--accent)' : 'none', paddingBottom: '4px' }}
                    >
                        Repair History
                    </div>
                </div>
                {activeTab === 'active' ? (
                    <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                        <Plus size={18} /> Add Repair Order
                    </button>
                ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <input type="date" className="input" style={{ width: '130px', padding: '4px' }} value={dateRange.start} onChange={e => setDateRange({ ...dateRange, start: e.target.value })} />
                        <span style={{ color: 'var(--text-muted)' }}>to</span>
                        <input type="date" className="input" style={{ width: '130px', padding: '4px' }} value={dateRange.end} onChange={e => setDateRange({ ...dateRange, end: e.target.value })} />
                    </div>
                )}
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Client Info</th>
                            <th>Device</th>
                            <th>Problem</th>
                            <th>Status</th>
                            <th>Price</th>
                            {activeTab === 'history' && <th>Dates</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {(activeTab === 'active' ? activeRepairs : historyRepairs).map(r => (
                            <tr key={r.id}>
                                <td>
                                    <div style={{ fontWeight: 600 }}>{r.client_name}</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <Phone size={12} /> {r.client_phone}
                                    </div>
                                </td>
                                <td>{r.device_type}</td>
                                <td style={{ maxWidth: '250px', fontSize: '0.9rem' }}>{r.problem_description}</td>
                                <td>
                                    <select
                                        value={r.status}
                                        onChange={(e) => handleStatusChange(r, e.target.value)}
                                        className="input"
                                        style={{ padding: '4px', fontSize: '0.85rem', width: '120px' }}
                                    >
                                        <option value="RECEIVED">Received</option>
                                        <option value="DELIVERED">Delivered</option>
                                    </select>
                                </td>
                                <td style={{ fontWeight: 700, color: 'var(--accent)' }}>${r.repair_price}</td>
                                {activeTab === 'history' && (
                                    <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                        <div>Created: {new Date(r.date_received).toLocaleDateString()}</div>
                                        {r.date_delivered && <div>Fixed: {new Date(r.date_delivered).toLocaleDateString()}</div>}
                                        <button
                                            className="btn"
                                            style={{ marginTop: '0.25rem', padding: '2px', color: 'var(--danger)' }}
                                            onClick={(e) => { e.stopPropagation(); handleDeleteRepair(r.id); }}
                                            title="Delete Record"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </td>
                                )}
                            </tr>
                        ))}
                        {(activeTab === 'active' ? activeRepairs : historyRepairs).length === 0 && (
                            <tr>
                                <td colSpan={activeTab === 'history' ? 6 : 5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                                    No repairs found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            {showModal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <div className="header">
                            <div className="title" style={{ fontSize: '1.25rem' }}>New Repair Order</div>
                            <button onClick={() => setShowModal(false)}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleCreate}>
                            <div className="form-group">
                                <label className="label">Client Name</label>
                                <input className="input" required onChange={e => setNewRepair({ ...newRepair, client_name: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="label">Client Phone</label>
                                <input className="input" required onChange={e => setNewRepair({ ...newRepair, client_phone: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="label">Device Type</label>
                                <input className="input" required onChange={e => setNewRepair({ ...newRepair, device_type: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="label">Problem Description</label>
                                <textarea className="input" required onChange={e => setNewRepair({ ...newRepair, problem_description: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="label">Estimated Price</label>
                                <input className="input" type="number" required onChange={e => setNewRepair({ ...newRepair, repair_price: parseFloat(e.target.value) })} />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>Save Order</button>
                        </form>
                    </div>
                </div>
            )}

            {showFinishModal && (
                <div className="modal-overlay">
                    <div className="modal">
                        <div className="header">
                            <div className="title" style={{ fontSize: '1.25rem' }}>Confirm Delivery</div>
                            <button onClick={() => setShowFinishModal(false)}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleConfirmFinish}>
                            <div className="form-group">
                                <label className="label">Confirm Final Price</label>
                                <input
                                    className="input"
                                    type="number"
                                    step="0.01"
                                    required
                                    value={finalPrice}
                                    onChange={e => setFinalPrice(parseFloat(e.target.value))}
                                    autoFocus
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }}>
                                Confirm & Mark Delivered
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const DebtsView = () => {
    const [debts, setDebts] = useState<any[]>([]);
    const [showPayModal, setShowPayModal] = useState<number | null>(null);
    const [payAmount, setPayAmount] = useState<number>(0);

    const fetchDebts = async () => {
        const res = await api.get('debts/');
        setDebts(res.data);
    };

    useEffect(() => { fetchDebts(); }, []);

    const totalDebt = debts.reduce((acc, d) => acc + parseFloat(d.remaining_amount), 0);

    const openPayModal = (d: any) => {
        setPayAmount(parseFloat(d.remaining_amount));
        setShowPayModal(d.id);
    };

    const handlePay = async () => {
        if (!showPayModal) return;

        const debt = debts.find(d => d.id === showPayModal);
        if (payAmount > parseFloat(debt.remaining_amount)) {
            alert("Payment amount cannot exceed remaining debt.");
            return;
        }

        try {
            await api.post(`debts/${showPayModal}/pay/`, { amount: payAmount });
            setShowPayModal(null);
            fetchDebts();
            alert("Payment recorded successfully!");
        } catch (err: any) {
            console.error(err);
            if (err.response && err.response.data && err.response.data.error) {
                alert(err.response.data.error);
            } else {
                alert('Error processing payment');
            }
        }
    };

    return (
        <div>
            <div className="header">
                <div className="title">Customer Debts</div>
                <div className="card" style={{ padding: '1rem', border: '1px solid var(--danger)', minWidth: '200px' }}>
                    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Total Outstanding</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--danger)' }}>${totalDebt.toFixed(2)}</div>
                </div>
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Client</th>
                            <th>Remaining</th>
                            <th>Total Sale</th>
                            <th>Last Payment</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {debts.map(d => (
                            <tr key={d.id}>
                                <td>{d.client_name}</td>
                                <td style={{ color: 'var(--danger)', fontWeight: 600 }}>${d.remaining_amount}</td>
                                <td>${d.total_amount}</td>
                                <td>{new Date(d.last_payment_date).toLocaleDateString()}</td>
                                <td>
                                    <button className="btn btn-primary" style={{ padding: '4px 8px', fontSize: '0.75rem' }} onClick={() => openPayModal(d)}>Pay</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {showPayModal && (
                <div className="modal-overlay">
                    <div className="modal" style={{ width: '300px' }}>
                        <div className="header">
                            <div className="title" style={{ fontSize: '1.1rem' }}>Record Payment</div>
                            <button onClick={() => setShowPayModal(null)}><X size={20} /></button>
                        </div>
                        <div className="form-group">
                            <label className="label">Amount</label>
                            <input className="input" type="number" value={payAmount} onChange={e => setPayAmount(parseFloat(e.target.value))} />
                        </div>
                        <button className="btn btn-primary" style={{ width: '100%' }} onClick={handlePay}>Confirm Payment</button>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Main App ---
export default function App() {
    const [view, setView] = useState('dashboard');
    const [stats, setStats] = useState(null);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const res = await api.get('dashboard/');
                setStats(res.data);
            } catch (err) {
                console.error("Error fetching stats:", err);
            }
        };
        fetchStats();
    }, [view]);

    return (
        <div className="app-container">
            <div className="sidebar">
                <div className="logo">
                    <img src={datexLogo} alt="Datex Solutions" style={{ height: '40px', width: 'auto', objectFit: 'contain' }} />
                </div>
                <div className="nav-links">
                    <div className={`nav-item ${view === 'dashboard' ? 'active' : ''}`} onClick={() => setView('dashboard')}>
                        <LayoutDashboard size={20} /> <span>Dashboard</span>
                    </div>
                    <div className={`nav-item ${view === 'inventory' ? 'active' : ''}`} onClick={() => setView('inventory')}>
                        <Package size={20} /> <span>Inventory</span>
                    </div>
                    <div className={`nav-item ${view === 'pos' ? 'active' : ''}`} onClick={() => setView('pos')}>
                        <ShoppingCart size={20} /> <span>POS System</span>
                    </div>
                    <div className={`nav-item ${view === 'repairs' ? 'active' : ''}`} onClick={() => setView('repairs')}>
                        <Wrench size={20} /> <span>Repairs</span>
                    </div>
                    <div className={`nav-item ${view === 'debts' ? 'active' : ''}`} onClick={() => setView('debts')}>
                        <CreditCard size={20} /> <span>Debts</span>
                    </div>
                </div>
            </div>

            <div className="main-content">
                {view === 'dashboard' && <DashboardView key={view} stats={stats} />}
                {view === 'inventory' && <InventoryView />}
                {view === 'pos' && <POSView />}
                {view === 'repairs' && <RepairsView />}
                {view === 'debts' && <DebtsView />}
            </div>
        </div>
    );
}
