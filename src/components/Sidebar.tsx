import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  SquaresFour as LayoutDashboard,
  CaretDown as ChevronDown,
  CaretRight as ChevronRight,
  Database,
  Handshake as HeartHandshake,
  ArrowSquareOut as ExternalLink,
  Users,
  ShoppingCart,
  Cube as Boxes,
  Flask as FlaskConical,
  ClipboardText as ClipboardList,
  ShieldCheck,
  GitBranch as Network,
  Truck,
  Bell,
  ChartBar as BarChart3,
  Package,
} from '@phosphor-icons/react';
import { useAuthStore } from '../stores/useAuthStore';
import { rolePermissions } from './routing/RoleGuard';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

export default function Sidebar({ activeTab, setActiveTab, isCollapsed, setIsCollapsed }: SidebarProps) {
  const user = useAuthStore((state) => state.user);

  // Keep track of expanded module accordion sections for the expanded sidebar
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    admin: false,
    masterdata: true,
    procurement: true,
    inventory: true,
    production: true,
    assets: false,
    qa: true,
    alerts: true,
  });

  const toggleGroup = (groupId: string) => {
    setExpanded(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Nav Groups hierarchy
  const navGroups = [
    {
      id: 'admin',
      title: 'Administration',
      icon: ShieldCheck,
      items: [
        { id: 'admin-audit', name: 'Audit Trail', icon: BarChart3 },
      ],
    },
    {
      id: 'masterdata',
      title: 'Master Data',
      icon: Database,
      items: [
        { id: 'md-warehouses', name: 'Warehouses', icon: Database },
        { id: 'md-materials', name: 'Materials', icon: Database },
        { id: 'md-products', name: 'Products', icon: Package },
        { id: 'md-suppliers', name: 'Suppliers', icon: HeartHandshake },
      ],
    },
    {
      id: 'procurement',
      title: 'Requisitions & PO',
      icon: ShoppingCart,
      items: [
        { id: 'proc-requisitions', name: 'Requisitions', icon: ShoppingCart },
        { id: 'proc-actions', name: 'Requisition Actions', icon: ShoppingCart },
        { id: 'proc-procurements', name: 'Procurements', icon: Truck },
      ],
    },
    {
      id: 'inventory',
      title: 'Inventory',
      icon: Boxes,
      items: [
        { id: 'inv-stock', name: 'Stock Ledger', icon: Boxes },
        { id: 'inv-grn', name: 'Goods Receipt', icon: Boxes },
        { id: 'proc-consignments', name: 'Consignments', icon: Truck },
        { id: 'inv-finished', name: 'Finished Goods', icon: Truck },
      ],
    },
    {
      id: 'production',
      title: 'Production',
      icon: FlaskConical,
      items: [
        { id: 'prod-supervisor', name: 'Production Supervisor', icon: ClipboardList },
        { id: 'prod-issue', name: 'Ingredients Station', icon: Boxes },
        { id: 'prod-grinding', name: 'Grinding Station', icon: FlaskConical },
        { id: 'prod-finishing', name: 'Production Station', icon: ClipboardList },
        { id: 'prod-boms', name: 'Batch Formulation', icon: FlaskConical },
        { id: 'prod-orders', name: 'Production Orders', icon: ClipboardList },
        { id: 'prod-daily-records', name: 'Daily Records', icon: ClipboardList },
        { id: 'prod-wip', name: 'Carryover / WIP', icon: Boxes },
        { id: 'inv-daily-prod', name: 'Daily Production', icon: ClipboardList },
        { id: 'prod-trace', name: 'Traceability', icon: Network },
      ],
    },
    {
      id: 'assets',
      title: 'Assets',
      icon: Boxes,
      items: [
        { id: 'machines', name: 'Machines & Assets', icon: Boxes },
      ],
    },
    {
      id: 'qa',
      title: 'Quality Assurance',
      icon: ShieldCheck,
      items: [
        { id: 'qa-inspections', name: 'Inspections', icon: ShieldCheck },
        { id: 'qa-quantity-approvals', name: 'Quantity Approvals', icon: ClipboardList },
      ],
    },
    {
      id: 'alerts',
      title: 'Alerts & Reports',
      icon: Bell,
      items: [
        { id: 'alerts-notifications', name: 'Notifications', icon: Bell },
        { id: 'reports', name: 'Reports', icon: BarChart3 },
        { id: 'reports-inspections', name: 'Inspection Report', icon: BarChart3 },
        { id: 'reports-audit', name: 'Audit & Report', icon: BarChart3 },
      ],
    },
  ];

  const allowedViews = user ? rolePermissions[user.role] : [];
  const showAccountHome = allowedViews.includes('executive');

  const filteredNavGroups = navGroups.map(group => {
    const filteredItems = group.items.filter(item => allowedViews.includes(item.id));
    return { ...group, items: filteredItems };
  }).filter(group => group.items.length > 0);

  const collapsedRailItems = [
    ...(allowedViews.includes('executive')
      ? [{ id: 'executive', name: 'Overview', icon: LayoutDashboard, isActive: activeTab === 'executive', targetId: 'executive' }]
      : []),
    ...(allowedViews.includes('admin-users')
      ? [{ id: 'admin-users', name: 'Manage Users', icon: Users, isActive: activeTab === 'admin-users', targetId: 'admin-users' }]
      : []),
    ...filteredNavGroups.map((group) => ({
      id: group.id,
      name: group.title,
      icon: group.icon,
      isActive: group.items.some((child) => child.id === activeTab),
      targetId: group.items[0].id,
    })),
  ];

  /**
   * Collapsed-rail tooltips are portalled to the body.
   *
   * They used to be absolutely-positioned children of the icon button, but the
   * scrolling nav has `overflow-y-auto`, which forces `overflow-x: auto` too and
   * clipped every tooltip at the rail's edge. Portalling escapes that clip and
   * lets them sit above the rest of the app.
   */
  const [hoveredNav, setHoveredNav] = useState<{ label: string; top: number } | null>(null);

  const showNavTooltip = (label: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setHoveredNav({ label, top: rect.top + rect.height / 2 });
  };

  // --- COLLAPSED VIEW SIDEBAR ---
  if (isCollapsed) {
    return (
      <>
      <aside className="w-[56px] h-full bg-white dark:bg-surface-2 border-r border-line dark:border-r-0 flex flex-col justify-between items-center font-sans shrink-0 py-3 z-30 relative">
        {/* Absolute Peg Extension Button */}
        <button
          onClick={() => setIsCollapsed(false)}
          className="absolute top-1/2 -translate-y-1/2 right-[-20px] w-[20px] h-[50px] bg-white dark:bg-surface-2 rounded-r-lg shadow-[2px_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center cursor-pointer hover:bg-white dark:hover:bg-surface-2 transition-colors z-50 focus:outline-none"
        >
          <ChevronRight className="w-3.5 h-3.5 text-ink-muted" />
        </button>

        <div className="flex flex-col items-center gap-3 w-full flex-1 min-h-0">
          {/* Unframed Logo (h-7 size) */}
          <img src="/KIB.png" alt="KIB FOODS GROUP logo" className="h-7 object-contain cursor-pointer shrink-0 dark:brightness-0 dark:invert" onClick={() => setIsCollapsed(false)} />

          {/* Flat scrollable menu icons (top-level parents only) */}
          <nav className="flex flex-col items-center gap-2 w-full px-1.5 overflow-y-auto kib-scroll-thin flex-1">
            {collapsedRailItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.isActive;

              return (
                <div key={item.id} className="relative group">
                  <button
                    onClick={() => setActiveTab(item.targetId)}
                    onMouseEnter={(e) => showNavTooltip(item.name, e.currentTarget)}
                    onMouseLeave={() => setHoveredNav(null)}
                    onFocus={(e) => showNavTooltip(item.name, e.currentTarget)}
                    onBlur={() => setHoveredNav(null)}
                    aria-label={item.name}
                    className={`w-10 h-10 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      isActive 
                        ? 'bg-surface-3 text-ink' 
                        : 'text-ink-muted hover:text-ink hover:bg-surface-2'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" weight={isActive ? 'fill' : 'regular'} />
                  </button>
                </div>
              );
            })}
          </nav>

          {/* External links represented as quick links on collapsed mode */}
          {user?.role === 'SUPER_ADMIN' && (
            <>
              <div className="w-8 border-b border-line" />
              <div className="flex flex-col items-center gap-1.5 w-full">
                <div className="relative group">
                  <a
                    href="https://amawonda.kibgroup.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 flex items-center justify-center bg-[#EF4444] hover:bg-[#dc2626] rounded-lg transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-white" />
                  </a>
                  <div className="absolute left-[48px] top-1/2 -translate-y-1/2 bg-inverted text-inverted-ink text-[10px] font-semibold px-2 py-1 rounded shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap z-50 pointer-events-none">
                    Amawonda Admin
                  </div>
                </div>

                <div className="relative group">
                  <a
                    href="http://farms.kibgroup.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 flex items-center justify-center bg-[#EF4444] hover:bg-[#dc2626] rounded-lg transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-white" />
                  </a>
                  <div className="absolute left-[48px] top-1/2 -translate-y-1/2 bg-inverted text-inverted-ink text-[10px] font-semibold px-2 py-1 rounded shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 whitespace-nowrap z-50 pointer-events-none">
                    KIB Stock Admin
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

      </aside>

        {/* Rail tooltip — portalled to the body so the scrolling nav cannot clip it. */}
        {hoveredNav &&
          createPortal(
            <div
              className="pointer-events-none fixed z-9998 whitespace-nowrap rounded-md bg-inverted px-2.5 py-1 text-[11px] font-semibold text-inverted-ink shadow-lg"
              style={{ left: 64, top: hoveredNav.top, transform: 'translateY(-50%)' }}
            >
              {hoveredNav.label}
            </div>,
            document.body
          )}
      </>
    );
  }

  // --- EXPANDED VIEW SIDEBAR ---
  return (
    <aside className="w-[260px] h-full bg-white dark:bg-surface-2 border-r border-line dark:border-r-0 flex flex-col justify-between font-sans shrink-0 z-30 relative">
      {/* Absolute Peg Extension Button */}
      <button
        onClick={() => setIsCollapsed(true)}
        className="absolute top-1/2 -translate-y-1/2 right-[-20px] w-[20px] h-[50px] bg-white dark:bg-surface-2 rounded-r-lg shadow-[2px_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center cursor-pointer hover:bg-white dark:hover:bg-surface-2 transition-colors z-50 focus:outline-none"
      >
        <ChevronRight className="w-3.5 h-3.5 text-ink-muted rotate-180" />
      </button>

      {/* Upper Container */}
      <div className="flex-1 flex flex-col min-h-0">
        
        {/* Header Profile Section (58px height) */}
        <div className="h-[58px] bg-indigo-100 dark:bg-indigo-950 border-b border-line dark:border-b-0 flex items-center px-4 gap-3">
          {/* Brand Logo Container */}
          <img src="/KIB.png" alt="KIB FOODS GROUP logo" className="h-8 object-contain shrink-0 dark:brightness-0 dark:invert" />

          {/* User Account Text (13px, weight 500) */}
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink leading-tight truncate">
              {user?.email || 'isaacwayneagabi@gmail.com'}
            </p>
          </div>
        </div>

        {/* Scrollable Nav Items list */}
        <div className="flex-1 overflow-y-auto kib-scroll-thin px-3 py-3 space-y-4">

          {/* Nav list */}
          <div className="space-y-2">
            
            {/* Account Home (Overview) */}
            {showAccountHome && (
              <button
                onClick={() => setActiveTab('executive')}
                className={`w-full flex items-center px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                  activeTab === 'executive' 
                    ? 'bg-surface-3 text-ink font-semibold border border-line/50' 
                    : 'text-ink hover:bg-surface-3/60'
                }`}
              >
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <LayoutDashboard className="w-4 h-4 text-ink opacity-60" />
                  <span className="text-[13px]">Overview</span>
                </div>
              </button>
            )}

            {/* Manage Users Link (Super Admin only) */}
            {user?.role === 'SUPER_ADMIN' && allowedViews.includes('admin-users') && (
              <button
                onClick={() => setActiveTab('admin-users')}
                className={`w-full flex items-center px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                  activeTab === 'admin-users' 
                    ? 'bg-surface-3 text-ink font-semibold border border-line/50' 
                    : 'text-ink hover:bg-surface-3/60'
                }`}
              >
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <Users className="w-4 h-4 text-ink opacity-60" />
                  <span className="text-[13px]">Manage Users</span>
                </div>
              </button>
            )}

            {/* Collapsible Module Submenus */}
            {filteredNavGroups.map((group) => {
              const GroupIcon = group.icon;
              const isExpanded = expanded[group.id];

              return (
                <div key={group.id} className="space-y-0.5">
                  {/* Accordion header button */}
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-left text-[12px] font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <GroupIcon className="w-3.5 h-3.5 opacity-60" />
                      <span>{group.title}</span>
                    </div>
                    {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                  </button>

                  {/* Sub-items list */}
                  {isExpanded && (
                    <div className="pl-4 border-l border-line ml-5 space-y-0.5 animate-in slide-in-from-top-1 duration-100">
                      {group.items.map((subItem) => {
                        const isSubActive = activeTab === subItem.id;
                        return (
                          <button
                            key={subItem.id}
                            onClick={() => setActiveTab(subItem.id)}
                            className={`w-full flex items-center px-3 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                              isSubActive 
                                ? 'bg-surface-3 text-ink font-semibold border border-line/50' 
                                : 'text-ink/85 hover:bg-surface-3/60'
                            }`}
                          >
                            <span className="truncate">{subItem.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

          </div>

        </div>

      </div>

      {/* Bottom-pinned Super Admin External Menu Connections */}
      {user?.role === 'SUPER_ADMIN' && (
        <div className="p-3 shrink-0">
          <div className="rounded-xl border border-line bg-slate-50 dark:bg-surface-3 p-3 space-y-2.5 shadow-md">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-ink">Admin Portals</span>
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              Quick access to connected KIB FOODS GROUP external admin dashboards.
            </p>
            <div className="space-y-1.5 pt-0.5">
              <a
                href="https://amawonda.kibgroup.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-8 rounded-lg bg-[#EF4444] hover:bg-[#dc2626] flex items-center justify-between px-3 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <span>Amawonda Admin</span>
                <ExternalLink className="w-3.5 h-3.5 text-white/80" />
              </a>
              <a
                href="http://farms.kibgroup.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-8 rounded-lg bg-[#EF4444] hover:bg-[#dc2626] flex items-center justify-between px-3 text-white text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <span>KIB Stock Admin</span>
                <ExternalLink className="w-3.5 h-3.5 text-white/80" />
              </a>
            </div>
          </div>
        </div>
      )}

    </aside>
  );
}
