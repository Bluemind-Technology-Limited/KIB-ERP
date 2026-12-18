import { useState, useEffect, useRef } from 'react';
import Sidebar from '../components/Sidebar';
import NetworkMeter from '../components/NetworkMeter';
import NotificationBell from '../components/ui/NotificationBell';
import ProfileDrawer from '../components/ProfileDrawer';
import { useAuthStore } from '../stores/useAuthStore';

import {
  Menu, X, LogOut, Search, Sun, Moon
} from 'lucide-react';
import { HistoryNav } from '../components/ui/HistoryNav';
import { useThemeStore } from '../stores/useThemeStore';

interface DashboardLayoutProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  children: React.ReactNode;
}

// Compact nav used by the mobile dropdown. Filtered by the role's page access
// so the mobile menu never offers a page the role cannot open.
const MOBILE_NAV: Array<{ id: string; name: string }> = [
  { id: 'executive', name: 'Overview' },
  { id: 'admin-users', name: 'Manage Users' },
  { id: 'admin-roles', name: 'Manage Roles' },
  { id: 'md-warehouses', name: 'Warehouses' },
  { id: 'md-materials', name: 'Materials' },
  { id: 'md-products', name: 'Products' },
  { id: 'md-suppliers', name: 'Suppliers' },
  { id: 'proc-requisitions', name: 'Requisitions' },
  { id: 'proc-actions', name: 'Requisition Actions' },
  { id: 'proc-procurements', name: 'Procurements' },
  { id: 'proc-consignments', name: 'Consignments' },
  { id: 'inv-stock', name: 'Stock Ledger' },
  { id: 'inv-grn', name: 'Goods Receipt' },
  { id: 'inv-finished', name: 'Finished Goods' },
  { id: 'prod-supervisor', name: 'Production Supervisor' },
  { id: 'prod-issue', name: 'Ingredients Station' },
  { id: 'prod-grinding', name: 'Grinding Station' },
  { id: 'prod-finishing', name: 'Production Station' },
  { id: 'prod-boms', name: 'Batch Formulation' },
  { id: 'prod-orders', name: 'Production Orders' },
  { id: 'prod-daily-records', name: 'Daily Records' },
  { id: 'prod-wip', name: 'Carryover / WIP' },
  { id: 'inv-daily-prod', name: 'Daily Production' },
  { id: 'prod-trace', name: 'Traceability' },
  { id: 'machines', name: 'Machines & Assets' },
  { id: 'qa-inspections', name: 'Inspections' },
  { id: 'qa-weight-check', name: 'Weight Check' },
  { id: 'qa-lab-tests', name: 'Lab Tests' },
  { id: 'qa-quantity-approvals', name: 'Quantity Approvals' },
  { id: 'alerts-notifications', name: 'Notifications' },
  { id: 'admin-audit', name: 'Audit Trail' },
  { id: 'reports', name: 'Reports' },
  { id: 'reports-inspections', name: 'Inspection Report' },
  { id: 'reports-audit', name: 'Audit & Report' },
];

export default function DashboardLayout({ 
  activeTab, 
  setActiveTab, 
  onLogout, 
  searchQuery, 
  setSearchQuery, 
  children 
}: DashboardLayoutProps) {
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);
  const allowedViews = permissions?.views ?? [];
  const mobileNav = MOBILE_NAV.filter((item) => allowedViews.includes(item.id));
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleNetwork = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleNetwork);
    window.addEventListener('offline', handleNetwork);
    return () => {
      window.removeEventListener('online', handleNetwork);
      window.removeEventListener('offline', handleNetwork);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogoutAction = () => {
    onLogout();
  };

  return (
    <div className="h-screen overflow-hidden bg-app text-ink flex flex-col font-sans">

      {/* Network meter — full-width, hidden until the connection needs attention */}
      <NetworkMeter />

      <div className="flex flex-1 min-h-0 min-w-0">
        {/* Sidebar - Desktop Layout (Isolated Component) */}
        <div className={`hidden md:block h-full shrink-0 z-30 transition-all duration-200 ${isSidebarCollapsed ? 'w-[56px]' : 'w-[260px]'}`}>
          <Sidebar 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            onLogout={handleLogoutAction} 
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
          />
        </div>

        {/* Main Panel */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">

          {/* Sticky Dashboard Header (58px height, does not scroll with page) */}
        <header className="h-[58px] bg-indigo-100 dark:bg-indigo-950 border-b border-line dark:border-b-0 px-4 md:px-6 flex items-center justify-between sticky top-0 z-20 shrink-0">
          
          {/* Back / Forward navigation replacing the breadcrumb */}
          <HistoryNav />

          {/* Centered Header Search Input for List/Detail pages */}
          {activeTab !== 'executive' && (
            <div className="hidden md:flex items-center relative w-96 h-10 bg-surface border border-line rounded-xl focus-within:border-[#EA4335]/70 transition-colors">
              <div className="pl-3 flex items-center justify-center pointer-events-none">
                <Search className="w-4 h-4 text-ink-muted" />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-full bg-transparent pl-2.5 pr-14 text-sm text-ink focus:outline-none placeholder-ink-faint cursor-text"
              />
              <div className="absolute right-2.5 flex items-center gap-1 pointer-events-none">
                <kbd className="min-w-[22px] px-1 h-5 bg-app border border-line rounded flex items-center justify-center text-[11px] font-semibold text-ink-3 font-sans">
                  {typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘' : 'Ctrl'}
                </kbd>
                <kbd className="w-5 h-5 bg-app border border-line rounded flex items-center justify-center text-[12px] font-semibold text-ink-3 font-sans">
                  K
                </kbd>
              </div>
            </div>
          )}

          {/* Right Header Menu Controls */}
          <div className="flex items-center gap-2">
            <ThemeToggle />

            {/* Notification Bell */}
            <NotificationBell />

            {/* Help section removed */}

            {/* Premium User Avatar with online indicator */}
            <div className="relative shrink-0">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="relative focus:outline-none cursor-pointer group flex items-center"
              >
                <div className="w-8 h-8 rounded-full border border-line bg-surface-2 hover:bg-surface-3 overflow-hidden flex items-center justify-center text-xs font-bold text-ink uppercase transition-colors">
                  <img src={user?.avatarUrl || '/avatar.jpg'} alt={user?.fullName || 'User'} className="w-full h-full object-cover" />
                </div>
                <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              </button>

              {/* Profile Slide-Over Drawer */}
              <ProfileDrawer
                open={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
                onLogout={handleLogoutAction}
              />
            </div>

            {/* Mobile Menu trigger */}
            <button 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-1 text-ink-muted hover:text-ink ml-1"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </header>

        {/* Mobile Dropdown navigation menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden max-h-[70vh] overflow-y-auto kib-scroll bg-surface-2 border-b border-line-strong/80 px-4 py-3 z-30">
            <div className="space-y-1">
              {mobileNav.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-semibold ${activeTab === item.id ? 'bg-surface-3 text-ink' : 'text-ink-muted'}`}
                >
                  {item.name}
                </button>
              ))}
            </div>
            
            <div className="pt-2 border-t border-line mt-2">
              <button
                onClick={handleLogoutAction}
                className="w-full flex items-center justify-center gap-2 py-2 text-rose-600 bg-rose-50 rounded-xl text-xs font-semibold dark:text-rose-300 dark:bg-rose-500/10"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Page Container */}
        <main className="flex-1 min-h-0 overflow-y-auto kib-scroll p-6 md:p-8 bg-app">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
        </div>
      </div>

    </div>
  );
}

/**
 * Light/dark switch for the header chrome.
 *
 * Two stacked gradient "faces" cross-fade instead of animating a single
 * background-color (gradients can't interpolate), and the knob carries a
 * sun/moon that rotate + scale through each other, so the swap reads as one
 * continuous motion rather than a hard cut.
 */
function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="kib-switch-track group relative inline-flex h-7 w-[52px] shrink-0 items-center rounded-full p-[3px] outline-none focus-visible:ring-2 focus-visible:ring-[#EA4335]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-app active:scale-[0.97]"
    >
      {/* Layered track faces — opacity cross-fade keeps the blend seamless. */}
      <span
        aria-hidden
        className="kib-switch-face absolute inset-0 rounded-full border border-line bg-gradient-to-br from-surface-3 to-surface-4 shadow-[inset_0_1px_2px_rgba(0,0,0,0.12)] group-hover:brightness-[1.04]"
      />
      <span
        aria-hidden
        className="kib-switch-face absolute inset-0 rounded-full border border-[#c7392c]/60 bg-gradient-to-br from-[#ff5f51] to-[#d62f22] shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)] group-hover:brightness-105"
        style={{ opacity: isDark ? 1 : 0 }}
      />

      {/* Knob — glides right on an ease-out curve; glow only in dark. */}
      <span
        className={`kib-switch-knob relative z-10 flex h-5 w-5 items-center justify-center rounded-full bg-white ${
          isDark
            ? 'shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_8px_rgba(214,47,34,0.55)]'
            : 'shadow-[0_1px_3px_rgba(0,0,0,0.22)]'
        }`}
        style={{ transform: isDark ? 'translateX(24px)' : 'translateX(0)' }}
      >
        <Sun
          aria-hidden
          className="kib-switch-icon absolute h-3 w-3 text-[#f59e0b]"
          style={{
            opacity: isDark ? 0 : 1,
            transform: isDark ? 'rotate(-90deg) scale(0.4)' : 'rotate(0deg) scale(1)',
          }}
        />
        <Moon
          aria-hidden
          className="kib-switch-icon absolute h-3 w-3 text-[#525252]"
          style={{
            opacity: isDark ? 1 : 0,
            transform: isDark ? 'rotate(0deg) scale(1)' : 'rotate(90deg) scale(0.4)',
          }}
        />
      </span>
    </button>
  );
}
