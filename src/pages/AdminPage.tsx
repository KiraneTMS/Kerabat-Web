import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout } from '../components/admin/AdminLayout';
import { AdminDashboardSection } from '../components/admin/AdminDashboardSection';
import { AdminSalesSection } from '../components/admin/AdminSalesSection';
import { AdminProductionSection } from '../components/admin/AdminProductionSection';
import { AdminPurchasingSection } from '../components/admin/AdminPurchasingSection';
import { AdminInventorySection } from '../components/admin/AdminInventorySection';
import { AdminCatalogSection } from '../components/admin/AdminCatalogSection';
import { AdminLoyaltySection } from '../components/admin/AdminLoyaltySection';
import { AdminAssetsSection } from '../components/admin/AdminAssetsSection';
import { AdminFinanceSection } from '../components/admin/AdminFinanceSection';
import { AdminPeopleSection } from '../components/admin/AdminPeopleSection';
import { AdminAuditSection } from '../components/admin/AdminAuditSection';
import { AdminSettingsSection } from '../components/admin/AdminSettingsSection';
import type { AdminRoleKey } from '../types/schema';

export const AdminPage: React.FC = () => {
  const [adminRole, setAdminRole] = useState<AdminRoleKey>('OWNER');

  return (
    <AdminLayout adminRole={adminRole} setAdminRole={setAdminRole}>
      <Routes>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardSection adminRole={adminRole} />} />

        {/* Sales */}
        <Route path="sales" element={<Navigate to="/admin/sales/orders" replace />} />
        <Route path="sales/orders" element={<AdminSalesSection sub="orders" />} />
        <Route path="sales/shifts" element={<AdminSalesSection sub="shifts" />} />
        <Route path="sales/reconciliation" element={<AdminSalesSection sub="reconciliation" />} />

        {/* Production */}
        <Route path="production" element={<Navigate to="/admin/production/batches" replace />} />
        <Route path="production/batches" element={<AdminProductionSection sub="batches" />} />
        <Route path="production/waste" element={<AdminProductionSection sub="waste" />} />

        {/* Purchasing Suite */}
        <Route path="purchasing" element={<Navigate to="/admin/purchasing/requests" replace />} />
        <Route path="purchasing/requests" element={<AdminPurchasingSection sub="requests" />} />
        <Route path="purchasing/request-items" element={<AdminPurchasingSection sub="request-items" />} />
        <Route path="purchasing/orders" element={<AdminPurchasingSection sub="orders" />} />
        <Route path="purchasing/central-po" element={<AdminPurchasingSection sub="central-po" />} />
        <Route path="purchasing/advances" element={<AdminPurchasingSection sub="advances" />} />
        <Route path="purchasing/invoices" element={<AdminPurchasingSection sub="invoices" />} />
        <Route path="purchasing/payments" element={<AdminPurchasingSection sub="payments" />} />
        <Route path="purchasing/returns" element={<AdminPurchasingSection sub="returns" />} />
        <Route path="purchasing/simple" element={<AdminPurchasingSection sub="simple" />} />
        <Route path="purchasing/import" element={<AdminPurchasingSection sub="import" />} />

        {/* Inventory */}
        <Route path="inventory" element={<Navigate to="/admin/inventory/stock" replace />} />
        <Route path="inventory/stock" element={<AdminInventorySection sub="stock" />} />
        <Route path="inventory/transfers" element={<AdminInventorySection sub="transfers" />} />
        <Route path="inventory/opname" element={<AdminInventorySection sub="opname" />} />
        <Route path="inventory/recipes" element={<AdminInventorySection sub="recipes" />} />

        {/* Catalog */}
        <Route path="catalog" element={<Navigate to="/admin/catalog/menu" replace />} />
        <Route path="catalog/menu" element={<AdminCatalogSection sub="menu" />} />
        <Route path="catalog/price-books" element={<AdminCatalogSection sub="price-books" />} />
        <Route path="catalog/discounts" element={<AdminCatalogSection sub="discounts" />} />

        {/* Loyalty */}
        <Route path="loyalty" element={<Navigate to="/admin/loyalty/members" replace />} />
        <Route path="loyalty/members" element={<AdminLoyaltySection sub="members" />} />
        <Route path="loyalty/deposits" element={<AdminLoyaltySection sub="deposits" />} />

        {/* Fixed Assets */}
        <Route path="assets" element={<AdminAssetsSection />} />

        {/* Finance */}
        <Route path="finance" element={<Navigate to="/admin/finance/ledger" replace />} />
        <Route path="finance/ledger" element={<AdminFinanceSection sub="ledger" />} />
        <Route path="finance/ap-ar" element={<AdminFinanceSection sub="ap-ar" />} />
        <Route path="finance/pnl" element={<AdminFinanceSection sub="pnl" />} />

        {/* People */}
        <Route path="people" element={<Navigate to="/admin/people/staff" replace />} />
        <Route path="people/staff" element={<AdminPeopleSection sub="staff" />} />
        <Route path="people/attendance" element={<AdminPeopleSection sub="attendance" />} />

        {/* Audit Logs */}
        <Route path="audit-logs" element={<AdminAuditSection />} />

        {/* Settings */}
        <Route path="settings" element={<Navigate to="/admin/settings/outlets" replace />} />
        <Route path="settings/brands" element={<AdminSettingsSection sub="brands" />} />
        <Route path="settings/outlets" element={<AdminSettingsSection sub="outlets" />} />

        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </AdminLayout>
  );
};
