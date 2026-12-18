import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from './stores/useAuthStore';
import Login from './modules/auth/views/Login';
import DashboardLayout from './layouts/DashboardLayout';
import ExecutiveOverview from './modules/admin/views/ExecutiveOverview';
import ManageUsers from './modules/admin/views/ManageUsers';
import ManageRoles from './modules/admin/views/ManageRoles';
import AccountSettings from './modules/admin/views/AccountSettings';
import { RoleGuard } from './components/routing/RoleGuard';
import Warehouses from './modules/masterdata/views/Warehouses';
import Materials from './modules/masterdata/views/Materials';
import Suppliers from './modules/masterdata/views/Suppliers';
import Products from './modules/masterdata/views/Products';
import Requisitions from './modules/procurement/views/Requisitions';
import RequisitionActions from './modules/procurement/views/RequisitionActions';
import Procurements from './modules/procurement/views/Procurements';
import Consignments from './modules/procurement/views/Consignments';
import Inventory from './modules/inventory/views/Inventory';
import DailyProduction from './modules/inventory/views/DailyProduction';
import GRN from './modules/inventory/views/GRN';
import FinishedGoods from './modules/inventory/views/FinishedGoods';
import BOM from './modules/production/views/BOM';
import ProductionOrders from './modules/production/views/ProductionOrders';
import DailyRecords from './modules/production/views/DailyRecords';
import WorkInProgress from './modules/production/views/WorkInProgress';
import Traceability from './modules/production/views/Traceability';
import SupervisorDashboard from './modules/production/supervisor/SupervisorDashboard';
import StockIssue from './modules/production/line/StockIssue';
import GrindingStation from './modules/production/line/GrindingStation';
import FinishingStation from './modules/production/line/FinishingStation';
import Machines from './modules/machines/views/Machines';
import Inspections from './modules/qa/views/Inspections';
import QuantityApprovals from './modules/qa/QuantityApprovals';
import WeightCheck from './modules/qa/views/WeightCheck';
import LabTests from './modules/qa/views/LabTests';
import Notifications from './modules/alerts/views/Notifications';
import AuditTrail from './modules/admin/views/AuditTrail';
import Reports from './modules/reports/views/Reports';
import InspectionReport from './modules/reports/views/InspectionReport';
import AuditReport from './modules/reports/views/AuditReport';

/**
 * URL routes for every dashboard page. Keys are the view ids used by the
 * sidebar / RoleGuard; each maps to a clean path.
 */
const VIEW_ROUTES: Record<string, { path: string; parent: string; label: string }> = {
  executive: { path: '/overview', parent: 'Dashboards', label: 'Overview' },
  'admin-users': { path: '/users', parent: 'Dashboards', label: 'Manage Users' },
  'admin-roles': { path: '/admin/roles', parent: 'Dashboards', label: 'Manage Roles' },
  'account-settings': { path: '/settings/account', parent: 'Account', label: 'Account Settings' },
  'md-warehouses': { path: '/master-data/warehouses', parent: 'Master Data', label: 'Warehouses' },
  'md-materials': { path: '/master-data/materials', parent: 'Master Data', label: 'Materials' },
  'md-suppliers': { path: '/master-data/suppliers', parent: 'Master Data', label: 'Suppliers' },
  'md-products': { path: '/master-data/products', parent: 'Master Data', label: 'Products' },
  'proc-requisitions': { path: '/procurement/requisitions', parent: 'Requisitions & PO', label: 'Requisitions' },
  'proc-actions': { path: '/procurement/actions', parent: 'Requisitions & PO', label: 'Requisition Actions' },
  'proc-procurements': { path: '/procurement/procurements', parent: 'Requisitions & PO', label: 'Procurements' },
  'proc-consignments': { path: '/inventory/consignments', parent: 'Inventory', label: 'Consignments' },
  'inv-stock': { path: '/inventory/stock', parent: 'Inventory', label: 'Stock Ledger' },
  'inv-daily-prod': { path: '/inventory/daily-production', parent: 'Inventory', label: 'Daily Production' },
  'inv-grn': { path: '/inventory/grn', parent: 'Inventory', label: 'Goods Receipt' },
  'inv-finished': { path: '/inventory/finished-goods', parent: 'Inventory', label: 'Finished Goods' },
  'prod-boms': { path: '/production/boms', parent: 'Production', label: 'Batch Formulation' },
  'prod-orders': { path: '/production/orders', parent: 'Production', label: 'Production Orders' },
  'prod-daily-records': { path: '/production/daily-records', parent: 'Production', label: 'Daily Records' },
  'prod-wip': { path: '/production/wip', parent: 'Production', label: 'Carryover / WIP' },
  'prod-trace': { path: '/production/traceability', parent: 'Production', label: 'Traceability' },
  'prod-supervisor': { path: '/production/supervisor', parent: 'Production', label: 'Production Supervisor' },
  'prod-issue': { path: '/production/stock-issue', parent: 'Production', label: 'Ingredients Station' },
  'prod-grinding': { path: '/production/grinding', parent: 'Production', label: 'Grinding Station' },
  'prod-finishing': { path: '/production/finishing', parent: 'Production', label: 'Production Station' },
  'machines': { path: '/machines', parent: 'Assets', label: 'Machines & Assets' },
  'qa-inspections': { path: '/quality/inspections', parent: 'Quality Assurance', label: 'Inspections' },
  'qa-weight-check': { path: '/quality/weight-check', parent: 'Quality Assurance', label: 'Weight Check' },
  'qa-lab-tests': { path: '/quality/lab-tests', parent: 'Quality Assurance', label: 'Lab Tests' },
  'qa-quantity-approvals': { path: '/quality/quantity-approvals', parent: 'Quality Assurance', label: 'Quantity Approvals' },
  'alerts-notifications': { path: '/alerts/notifications', parent: 'Alerts & Reports', label: 'Notifications' },
  'admin-audit': { path: '/admin/audit', parent: 'Alerts & Reports', label: 'Audit Trail' },
  reports: { path: '/reports', parent: 'Alerts & Reports', label: 'Reports' },
  'reports-inspections': { path: '/reports/inspections', parent: 'Alerts & Reports', label: 'Inspection Report' },
  'reports-audit': { path: '/reports/audit', parent: 'Alerts & Reports', label: 'Audit & Report' },
};

const PATH_TO_VIEW: Record<string, string> = Object.fromEntries(
  Object.entries(VIEW_ROUTES).map(([id, { path }]) => [path, id])
);

export default function App() {
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const isLoading = useAuthStore((state) => state.isLoading);
  const initialize = useAuthStore((state) => state.initialize);
  const logout = useAuthStore((state) => state.logout);

  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');

  // Derive the active tab from the URL (e.g. /overview -> executive).
  const activeTab = PATH_TO_VIEW[location.pathname] ?? '';

  const setActiveTab = (tab: string) => {
    const route = VIEW_ROUTES[tab];
    if (route) navigate(route.path);
  };

  // Restore the Supabase session on boot so a reload keeps you signed in.
  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    setSearchQuery('');
  }, [activeTab]);

  // Browser tab follows the page in focus: "{current page} | KIB ERP".
  useEffect(() => {
    const label = VIEW_ROUTES[activeTab]?.label;
    document.title = label ? `${label} | KIB ERP` : user ? 'KIB ERP' : 'Sign In | KIB ERP';
  }, [activeTab, user]);

  useEffect(() => {
    // Global tactile audio feedback synthesis listener
    const playClickSound = () => {
      // Try playing custom click.mp3 uploaded to public folder first
      const audio = new Audio('/click.mp3');
      audio.volume = 0.45;
      audio.play().catch(() => {
        // Fall back to synthesized mechanical bubble pop if click.mp3 doesn't exist yet
        try {
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();

          osc.type = 'sine';
          // Mechanical tick synthesis: rapid exponential pitch drop
          osc.frequency.setValueAtTime(900, audioCtx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.06);

          // Keep volume low and tactile
          gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);

          osc.connect(gain);
          gain.connect(audioCtx.destination);

          osc.start();
          osc.stop(audioCtx.currentTime + 0.06);
        } catch {
          // Fail silently if AudioContext is blocked by browser policies
        }
      });
    };

    const handleGlobalClick = (e: MouseEvent) => {
      if (localStorage.getItem('kib_click_sound') === 'false') return;
      const target = e.target as HTMLElement;
      if (target.closest('button') || target.closest('a') || target.closest('[role="button"]')) {
        playClickSound();
      }
    };

    window.addEventListener('click', handleGlobalClick, { capture: true });
    return () => {
      window.removeEventListener('click', handleGlobalClick, { capture: true });
    };
  }, []);

  // Redirect to the first permitted tab if the current route isn't allowed for the role
  useEffect(() => {
    if (!user) return;
    // Account settings is available to every signed-in user.
    if (activeTab === 'account-settings') return;
    const allowed = permissions?.views ?? [];
    if (!allowed.includes(activeTab)) {
      const fallback = allowed[0] && VIEW_ROUTES[allowed[0]] ? allowed[0] : 'executive';
      navigate(VIEW_ROUTES[fallback].path, { replace: true });
    }
  }, [user, permissions, activeTab, navigate]);

  const renderActiveView = () => {
    if (!user) return null;

    switch (activeTab) {
      case 'executive':
        return (
          <RoleGuard userRole={user.role} viewId="executive">
            <ExecutiveOverview />
          </RoleGuard>
        );
      case 'admin-users':
        return (
          <RoleGuard userRole={user.role} viewId="admin-users">
            <ManageUsers searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'admin-roles':
        return (
          <RoleGuard userRole={user.role} viewId="admin-roles">
            <ManageRoles searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'account-settings':
        return <AccountSettings />;
      case 'md-warehouses':
        return (
          <RoleGuard userRole={user.role} viewId="md-warehouses">
            <Warehouses searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'md-materials':
        return (
          <RoleGuard userRole={user.role} viewId="md-materials">
            <Materials searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'md-suppliers':
        return (
          <RoleGuard userRole={user.role} viewId="md-suppliers">
            <Suppliers searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'md-products':
        return (
          <RoleGuard userRole={user.role} viewId="md-products">
            <Products searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'proc-requisitions':
        return (
          <RoleGuard userRole={user.role} viewId="proc-requisitions">
            <Requisitions searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'proc-actions':
        return (
          <RoleGuard userRole={user.role} viewId="proc-actions">
            <RequisitionActions searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'proc-procurements':
        return (
          <RoleGuard userRole={user.role} viewId="proc-procurements">
            <Procurements searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'proc-consignments':
        return (
          <RoleGuard userRole={user.role} viewId="proc-consignments">
            <Consignments searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'inv-stock':
        return (
          <RoleGuard userRole={user.role} viewId="inv-stock">
            <Inventory searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'inv-daily-prod':
        return (
          <RoleGuard userRole={user.role} viewId="inv-daily-prod">
            <DailyProduction searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'inv-grn':
        return (
          <RoleGuard userRole={user.role} viewId="inv-grn">
            <GRN searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'inv-finished':
        return (
          <RoleGuard userRole={user.role} viewId="inv-finished">
            <FinishedGoods searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-boms':
        return (
          <RoleGuard userRole={user.role} viewId="prod-boms">
            <BOM searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-orders':
        return (
          <RoleGuard userRole={user.role} viewId="prod-orders">
            <ProductionOrders searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-daily-records':
        return (
          <RoleGuard userRole={user.role} viewId="prod-daily-records">
            <DailyRecords searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-wip':
        return (
          <RoleGuard userRole={user.role} viewId="prod-wip">
            <WorkInProgress searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-trace':
        return (
          <RoleGuard userRole={user.role} viewId="prod-trace">
            <Traceability searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'prod-supervisor':
        return (
          <RoleGuard userRole={user.role} viewId="prod-supervisor">
            <SupervisorDashboard />
          </RoleGuard>
        );
      case 'prod-issue':
        return (
          <RoleGuard userRole={user.role} viewId="prod-issue">
            <StockIssue />
          </RoleGuard>
        );
      case 'prod-grinding':
        return (
          <RoleGuard userRole={user.role} viewId="prod-grinding">
            <GrindingStation />
          </RoleGuard>
        );
      case 'prod-finishing':
        return (
          <RoleGuard userRole={user.role} viewId="prod-finishing">
            <FinishingStation />
          </RoleGuard>
        );
      case 'machines':
        return (
          <RoleGuard userRole={user.role} viewId="machines">
            <Machines searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'qa-inspections':
        return (
          <RoleGuard userRole={user.role} viewId="qa-inspections">
            <Inspections searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'qa-weight-check':
        return (
          <RoleGuard userRole={user.role} viewId="qa-weight-check">
            <WeightCheck searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'qa-lab-tests':
        return (
          <RoleGuard userRole={user.role} viewId="qa-lab-tests">
            <LabTests searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'qa-quantity-approvals':
        return (
          <RoleGuard userRole={user.role} viewId="qa-quantity-approvals">
            <QuantityApprovals />
          </RoleGuard>
        );
      case 'alerts-notifications':
        return (
          <RoleGuard userRole={user.role} viewId="alerts-notifications">
            <Notifications searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'admin-audit':
        return (
          <RoleGuard userRole={user.role} viewId="admin-audit">
            <AuditTrail />
          </RoleGuard>
        );
      case 'reports':
        return (
          <RoleGuard userRole={user.role} viewId="reports">
            <Reports searchQuery={searchQuery} />
          </RoleGuard>
        );
      case 'reports-inspections':
        return (
          <RoleGuard userRole={user.role} viewId="reports-inspections">
            <InspectionReport />
          </RoleGuard>
        );
      case 'reports-audit':
        return (
          <RoleGuard userRole={user.role} viewId="reports-audit">
            <AuditReport />
          </RoleGuard>
        );
      default:
        return (
          <RoleGuard userRole={user.role} viewId="executive">
            <ExecutiveOverview />
          </RoleGuard>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-app">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-line border-t-[#EA4335] animate-spin" />
          <p className="text-xs text-ink-faint">Loading workspace…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={() => {}} />;
  }

  // Unknown path (e.g. a stale link) while signed in -> first permitted route.
  if (!activeTab) {
    const first = permissions?.views?.[0] ?? 'executive';
    const target = VIEW_ROUTES[first] ? first : 'executive';
    return <Navigate to={VIEW_ROUTES[target].path} replace />;
  }

  return (
    <DashboardLayout 
      activeTab={activeTab} 
      setActiveTab={setActiveTab} 
      onLogout={() => logout()}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
    >
      {renderActiveView()}
    </DashboardLayout>
  );
}
