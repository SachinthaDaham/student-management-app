import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CreditCard, DollarSign, Calendar, CheckCircle2, AlertCircle } from 'lucide-react';

interface BillingProps {
  user: any;
}

export default function Billing({ user }: BillingProps) {
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchBills = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/billing');
      setBills(res.data);
    } catch (err: any) {
      console.error('Error fetching billing info:', err);
      setError('Failed to load billing invoices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, []);

  const handlePay = async (id: number) => {
    setError('');
    setSuccess('');
    try {
      await axios.post(`/api/billing/${id}/pay`);
      setSuccess('Invoice paid successfully! Confirmation notification sent.');
      fetchBills();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Payment failed.');
    }
  };

  // Calculate totals
  const totalInvoiced = bills.reduce((acc, b) => acc + parseFloat(b.amount), 0);
  const totalPaid = bills.filter(b => b.status === 'paid').reduce((acc, b) => acc + parseFloat(b.amount), 0);
  const totalPending = bills.filter(b => b.status === 'unpaid').reduce((acc, b) => acc + parseFloat(b.amount), 0);

  const getStatusColor = (status: string) => {
    return status === 'paid' ? '#10b981' : '#f59e0b';
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="page-container">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1>Financial & Billing Hub</h1>
        <p style={{ marginTop: '-1rem' }}>
          {isAdmin 
            ? 'Track university invoice statements and payments' 
            : 'View and settle your course tuition fee statements'}
        </p>
      </div>

      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          padding: '1rem',
          borderRadius: '8px',
          color: '#fca5a5',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div style={{
          background: 'rgba(16, 185, 129, 0.15)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          padding: '1rem',
          borderRadius: '8px',
          color: '#a7f3d0',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {/* Totals Summary Panels */}
      <div className="dashboard-grid" style={{ marginBottom: '1.5rem' }}>
        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <span className="stat-label">Total Invoiced</span>
          <span className="stat-value" style={{ display: 'flex', alignItems: 'center' }}>
            <DollarSign size={24} style={{ marginRight: '-0.25rem' }} />
            {totalInvoiced.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <span className="stat-label">Total Paid Revenue</span>
          <span className="stat-value" style={{ color: '#10b981', display: 'flex', alignItems: 'center' }}>
            <DollarSign size={24} style={{ marginRight: '-0.25rem' }} />
            {totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <span className="stat-label">Outstanding Receivables</span>
          <span className="stat-value" style={{ color: '#f59e0b', display: 'flex', alignItems: 'center' }}>
            <DollarSign size={24} style={{ marginRight: '-0.25rem' }} />
            {totalPending.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {/* Invoices List */}
      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        {loading && bills.length === 0 ? (
          <p>Loading invoice records...</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice ID</th>
                {isAdmin && <th>Student Details</th>}
                <th>Description</th>
                <th>Amount</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Payment Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <td>#{bill.id}</td>
                  {isAdmin && (
                    <td>
                      <div style={{ fontWeight: 500, color: 'white' }}>{bill.student_name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{bill.student_email}</div>
                    </td>
                  )}
                  <td style={{ maxWidth: '300px' }}>
                    <div style={{ fontWeight: 500, color: 'white' }}>{bill.description}</div>
                  </td>
                  <td style={{ fontWeight: 600, color: 'white' }}>
                    ${parseFloat(bill.amount).toFixed(2)}
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.9rem' }}>
                      <Calendar size={14} color="var(--text-secondary)" />
                      <span>{new Date(bill.due_date).toLocaleDateString()}</span>
                    </div>
                  </td>
                  <td>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      background: `${getStatusColor(bill.status)}1a`, 
                      border: `1px solid ${getStatusColor(bill.status)}4d`, 
                      color: getStatusColor(bill.status),
                      padding: '0.25rem 0.5rem', 
                      borderRadius: '4px',
                      fontWeight: 600,
                      textTransform: 'uppercase'
                    }}>
                      {bill.status}
                    </span>
                  </td>
                  <td>
                    {bill.paid_date ? new Date(bill.paid_date).toLocaleString() : '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {user.role === 'student' && bill.status === 'unpaid' && (
                      <button 
                        onClick={() => handlePay(bill.id)}
                        style={{ 
                          background: '#10b981', 
                          border: 'none', 
                          color: 'white', 
                          padding: '0.4rem 0.8rem', 
                          borderRadius: '6px', 
                          cursor: 'pointer', 
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}
                      >
                        <CreditCard size={14} />
                        Pay Now
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {bills.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No invoice statements found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
