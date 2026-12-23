import {
  Activity,
  Download,
  LayoutGrid,
  LayoutList,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {api, ApiError} from './api/client.ts';
import {EquipmentWebSocketClient} from './api/websocket.ts';
import {DeleteConfirmModal} from './components/DeleteConfirmModal.tsx';
import {EquipmentDetailDrawer} from './components/EquipmentDetailDrawer.tsx';
import {EquipmentModal} from './components/EquipmentModal.tsx';
import {
  EquipmentTable,
  type SortDirection,
  type SortKey,
} from './components/EquipmentTable.tsx';
import {LiveFeedPanel} from './components/LiveFeedPanel.tsx';
import {LoginModal} from './components/LoginModal.tsx';
import {SettingsPanel} from './components/SettingsPanel.tsx';
import {StatsBar, type StatusFilterValue} from './components/StatsBar.tsx';
import {ToastStack} from './components/ToastStack.tsx';
import {
  EQUIPMENT_TYPES,
  type Equipment,
  type EquipmentInput,
  type EquipmentStatus,
  type FeedEntry,
  type ToastItem,
  type User,
  type WsConnectionState,
  type WsEquipmentEvent,
} from './types/equipment.ts';
import {exportEquipmentCsv, formatEquipmentCode} from './utils/format.ts';

type NavView = 'inventory' | 'activity' | 'settings';
type TypeFilterValue = 'All' | (typeof EQUIPMENT_TYPES)[number];

function EyeRovLogo() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="6" fill="#F8FAFC" />
      <rect x="0.5" y="0.5" width="27" height="27" rx="5.5" stroke="#CBD5E1" />
      <path
        d="M5.5 14C7.7 10.2 10.6 8.3 14 8.3C17.4 8.3 20.3 10.2 22.5 14C20.3 17.8 17.4 19.7 14 19.7C10.6 19.7 7.7 17.8 5.5 14Z"
        stroke="#0F172A"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="2.5" fill="#0F172A" />
    </svg>
  );
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('inventory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Inventory data
  const [allEquipment, setAllEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Persistent activity log
  const [feedEntries, setFeedEntries] = useState<FeedEntry[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  // Filters, sorting & layout
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('All');
  const [typeFilter, setTypeFilter] = useState<TypeFilterValue>('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortKey, setSortKey] = useState<SortKey>('updated_at');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Detail drawer
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const selectedItem = useMemo(
    () =>
      selectedItemId === null
        ? null
        : allEquipment.find((row) => row.id === selectedItemId) ?? null,
    [allEquipment, selectedItemId]
  );

  // Auth state (JWT kept strictly in memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pendingActionRef = useRef<((token: string) => void | Promise<void>) | null>(null);

  // CRUD modals & pending mutation states
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Equipment | null>(null);
  const [equipmentSubmitting, setEquipmentSubmitting] = useState(false);
  const [equipmentError, setEquipmentError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Live sync state
  const [wsState, setWsState] = useState<WsConnectionState>('connecting');
  const [activeConnections, setActiveConnections] = useState<number>(1);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const wsClientRef = useRef<EquipmentWebSocketClient | null>(null);
  const recentLocalMutationRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, tone: ToastItem['tone'] = 'info', description?: string) => {
      const id = makeId('toast');
      setToasts((prev) => [{id, title, description, tone}, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const markLocalMutation = useCallback((event: string, id: number) => {
    recentLocalMutationRef.current.set(`${event}:${id}`, Date.now());
  }, []);

  const consumeLocalMutation = useCallback((event: string, id: number): boolean => {
    const key = `${event}:${id}`;
    const ts = recentLocalMutationRef.current.get(key);
    if (!ts) return false;
    recentLocalMutationRef.current.delete(key);
    return Date.now() - ts < 5000;
  }, []);

  const fetchEquipment = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setLoadError(null);
    try {
      const rows = await api.listEquipment();
      setAllEquipment(rows);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load equipment list.'
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  const fetchActivity = useCallback(async (showLoader = false) => {
    if (showLoader) setActivityLoading(true);
    try {
      const rows = await api.listActivity();
      setFeedEntries(
        rows.map((row) => ({
          id: `db-${row.id}`,
          event: row.event,
          summary: row.summary,
          equipmentName: row.equipment_name,
          equipmentId: row.equipment_id,
          actor: row.actor,
          timestamp: row.timestamp,
          status: row.status ?? undefined,
        }))
      );
    } catch {
      // Fail quietly; live WS events still populate
    } finally {
      if (showLoader) setActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEquipment(true);
    void fetchActivity(true);
  }, [fetchEquipment, fetchActivity]);

  // Periodically refresh relative timestamps
  const [, setClockTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((t) => t + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleWsEvent = useCallback(
    (payload: WsEquipmentEvent) => {
      if (payload.event === 'pong') return;

      if (payload.event === 'connected' || payload.event === 'presence') {
        const count = (payload.data as {active_connections?: number} | undefined)
          ?.active_connections;
        if (typeof count === 'number') {
          setActiveConnections(count);
        }
        return;
      }

      if (payload.event === 'equipment_created' && payload.data && 'name' in payload.data) {
        const created = payload.data as Equipment;
        setAllEquipment((prev) => {
          if (prev.some((row) => row.id === created.id)) {
            return prev.map((row) => (row.id === created.id ? created : row));
          }
          return [created, ...prev];
        });

        const isLocal = consumeLocalMutation('equipment_created', created.id);
        const actor = payload.actor || 'operator';
        const summary = `${created.name} added as ${created.status}`;

        setFeedEntries((prev) =>
          [
            {
              id: makeId('live'),
              event: 'equipment_created' as const,
              summary,
              equipmentName: created.name,
              equipmentId: created.id,
              actor,
              timestamp: payload.timestamp,
              status: created.status,
            },
            ...prev,
          ].slice(0, 100)
        );

        if (!isLocal) {
          pushToast(summary, 'success', `Updated by ${actor}`);
        }
        return;
      }

      if (payload.event === 'equipment_updated' && payload.data && 'name' in payload.data) {
        const updated = payload.data as Equipment;
        setAllEquipment((prev) => {
          const exists = prev.some((row) => row.id === updated.id);
          return exists
            ? prev.map((row) => (row.id === updated.id ? updated : row))
            : [updated, ...prev];
        });

        const isLocal = consumeLocalMutation('equipment_updated', updated.id);
        const actor = payload.actor || 'operator';
        const statusChanged =
          payload.previous_status && payload.previous_status !== updated.status;
        const summary = statusChanged
          ? `${updated.name} status changed to ${updated.status}`
          : `${updated.name} updated`;

        setFeedEntries((prev) =>
          [
            {
              id: makeId('live'),
              event: 'equipment_updated' as const,
              summary,
              equipmentName: updated.name,
              equipmentId: updated.id,
              actor,
              timestamp: payload.timestamp,
              status: updated.status,
              previousStatus: payload.previous_status,
            },
            ...prev,
          ].slice(0, 100)
        );

        if (!isLocal) {
          const tone =
            updated.status === 'Offline'
              ? 'error'
              : updated.status === 'Maintenance'
                ? 'warning'
                : 'info';
          pushToast(summary, tone, `Updated by ${actor}`);
        }
        return;
      }

      if (payload.event === 'equipment_deleted' && payload.data && 'id' in payload.data) {
        const deleted = payload.data as {id: number; name?: string};
        setAllEquipment((prev) => prev.filter((row) => row.id !== deleted.id));

        const isLocal = consumeLocalMutation('equipment_deleted', deleted.id);
        const actor = payload.actor || 'operator';
        const itemLabel = deleted.name || formatEquipmentCode(deleted.id);
        const summary = `${itemLabel} removed from inventory`;

        setFeedEntries((prev) =>
          [
            {
              id: makeId('live'),
              event: 'equipment_deleted' as const,
              summary,
              equipmentName: itemLabel,
              equipmentId: deleted.id,
              actor,
              timestamp: payload.timestamp,
            },
            ...prev,
          ].slice(0, 100)
        );

        if (!isLocal) {
          pushToast(summary, 'warning', `Updated by ${actor}`);
        }
      }
    },
    [consumeLocalMutation, pushToast]
  );

  useEffect(() => {
    const client = new EquipmentWebSocketClient({
      onStateChange: setWsState,
      onEvent: handleWsEvent,
      onReconnectSuccess: () => {
        void fetchEquipment(false);
        void fetchActivity(false);
      },
    });
    wsClientRef.current = client;
    client.connect();

    return () => {
      client.dispose();
      wsClientRef.current = null;
    };
  }, [fetchEquipment, fetchActivity, handleWsEvent]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'updated_at' ? 'desc' : 'asc');
    }
  };

  const filteredEquipment = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allEquipment.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (q) {
        const code = formatEquipmentCode(item.id).toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q) ||
          (item.serial_number || '').toLowerCase().includes(q) ||
          (item.location || '').toLowerCase().includes(q) ||
          code.includes(q) ||
          String(item.id).includes(q)
        );
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case 'id':
          return (a.id - b.id) * mult;
        case 'name':
          return a.name.localeCompare(b.name) * mult;
        case 'type':
          return a.type.localeCompare(b.type) * mult;
        case 'location':
          return (a.location || '').localeCompare(b.location || '') * mult;
        case 'status':
          return a.status.localeCompare(b.status) * mult;
        case 'updated_at':
        default:
          return (
            (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime()) * mult ||
            (a.id - b.id) * mult
          );
      }
    });
  }, [allEquipment, searchQuery, statusFilter, typeFilter, sortKey, sortDir]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'All' || typeFilter !== 'All';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setTypeFilter('All');
  };

  const ensureAuth = useCallback(
    (reason: string, action: (token: string) => void | Promise<void>) => {
      if (authToken) {
        void action(authToken);
        return;
      }
      pendingActionRef.current = action;
      setLoginReason(reason);
      setAuthError(null);
      setLoginOpen(true);
    },
    [authToken]
  );

  const openAddModal = useCallback(() => {
    ensureAuth('Sign in to add equipment.', () => {
      setEditingItem(null);
      setEquipmentError(null);
      setEquipmentModalOpen(true);
    });
  }, [ensureAuth]);

  // Practical keyboard shortcuts: "/" focuses search, "n" opens add dialog
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (loginOpen || equipmentModalOpen || deleteTarget) return;

      if (e.key === '/') {
        e.preventDefault();
        setActiveView('inventory');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openAddModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loginOpen, equipmentModalOpen, deleteTarget, openAddModal]);

  const handleAuthSuccess = (token: string, authedUser: User) => {
    setAuthToken(token);
    setUser(authedUser);
    setLoginOpen(false);
    setAuthError(null);
    setLoginReason(null);
    pushToast(`Signed in as ${authedUser.full_name}`, 'success');

    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      void pending(token);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await api.login(email, password);
      handleAuthSuccess(res.access_token, res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (email: string, fullName: string, password: string) => {
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const res = await api.register(email, fullName, password);
      handleAuthSuccess(res.access_token, res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    pushToast('Signed out', 'info');
  };

  const handleAuthExpired = () => {
    setAuthToken(null);
    setUser(null);
    setLoginReason('Session expired. Sign in again to continue.');
    setLoginOpen(true);
  };

  const openEditModal = (item: Equipment) => {
    ensureAuth(`Sign in to edit ${item.name}.`, () => {
      setEditingItem(item);
      setEquipmentError(null);
      setEquipmentModalOpen(true);
    });
  };

  const openDeleteModal = (item: Equipment) => {
    ensureAuth(`Sign in to remove ${item.name}.`, () => {
      setDeleteTarget(item);
    });
  };

  const handleSaveEquipment = async (payload: EquipmentInput) => {
    if (!authToken) {
      setEquipmentModalOpen(false);
      ensureAuth('Sign in to save changes.', () => setEquipmentModalOpen(true));
      return;
    }

    setEquipmentSubmitting(true);
    setEquipmentError(null);
    try {
      if (editingItem) {
        markLocalMutation('equipment_updated', editingItem.id);
        const updated = await api.updateEquipment(editingItem.id, payload, authToken);
        setAllEquipment((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row))
        );
        pushToast(`${updated.name} saved`, 'success');
      } else {
        const created = await api.createEquipment(payload, authToken);
        markLocalMutation('equipment_created', created.id);
        setAllEquipment((prev) =>
          prev.some((r) => r.id === created.id) ? prev : [created, ...prev]
        );
        pushToast(`${created.name} added`, 'success');
      }
      setEquipmentModalOpen(false);
      setEditingItem(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setEquipmentModalOpen(false);
        handleAuthExpired();
        return;
      }
      setEquipmentError(err instanceof Error ? err.message : 'Unable to save equipment.');
    } finally {
      setEquipmentSubmitting(false);
    }
  };

  const performStatusUpdate = async (
    item: Equipment,
    nextStatus: EquipmentStatus,
    token: string
  ) => {
    if (item.status === nextStatus) return;

    const previousItem = item;
    setUpdatingId(item.id);
    markLocalMutation('equipment_updated', item.id);
    setAllEquipment((prev) =>
      prev.map((row) =>
        row.id === item.id
          ? {...row, status: nextStatus, updated_at: new Date().toISOString()}
          : row
      )
    );

    try {
      const updated = await api.updateEquipment(item.id, {status: nextStatus}, token);
      setAllEquipment((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      pushToast(
        `${updated.name} marked ${updated.status}`,
        updated.status === 'Offline'
          ? 'error'
          : updated.status === 'Maintenance'
            ? 'warning'
            : 'info'
      );
    } catch (err) {
      setAllEquipment((prev) =>
        prev.map((row) => (row.id === previousItem.id ? previousItem : row))
      );
      if (err instanceof ApiError && err.status === 401) {
        handleAuthExpired();
        return;
      }
      pushToast(
        'Could not update status',
        'error',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusChange = (item: Equipment, nextStatus: EquipmentStatus) => {
    ensureAuth(`Sign in to change status for ${item.name}.`, (token) =>
      performStatusUpdate(item, nextStatus, token)
    );
  };

  const handleConfirmDelete = async (item: Equipment) => {
    if (!authToken) {
      setDeleteTarget(null);
      ensureAuth('Sign in to remove equipment.', () => setDeleteTarget(item));
      return;
    }

    setDeleteSubmitting(true);
    markLocalMutation('equipment_deleted', item.id);
    try {
      await api.deleteEquipment(item.id, authToken);
      setAllEquipment((prev) => prev.filter((row) => row.id !== item.id));
      if (selectedItemId === item.id) setSelectedItemId(null);
      setDeleteTarget(null);
      pushToast(`${item.name} removed`, 'warning');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setDeleteTarget(null);
        handleAuthExpired();
        return;
      }
      pushToast(
        'Could not remove item',
        'error',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const connectionMeta =
    wsState === 'live'
      ? {
          label: 'Live',
          dot: 'bg-emerald-500',
          text: 'text-neutral-600',
        }
      : wsState === 'reconnecting' || wsState === 'connecting'
        ? {
            label: wsState === 'connecting' ? 'Connecting' : 'Reconnecting',
            dot: 'bg-amber-500 animate-pulse',
            text: 'text-amber-700',
          }
        : {
            label: 'Offline',
            dot: 'bg-red-500',
            text: 'text-red-700',
          };

  const navItems: Array<{id: NavView; label: string; icon: typeof Layers}> = [
    {id: 'inventory', label: 'Inventory', icon: Layers},
    {id: 'activity', label: 'Activity', icon: Activity},
    {id: 'settings', label: 'Settings', icon: Settings},
  ];

  const pageTitle =
    activeView === 'inventory'
      ? 'Inventory'
      : activeView === 'activity'
        ? 'Activity'
        : 'Settings';

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-neutral-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[232px] shrink-0 flex-col border-r border-neutral-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-5">
          <div className="flex items-center gap-2.5">
            <EyeRovLogo />
            <span className="font-display text-[15px] font-semibold tracking-tight text-neutral-900 whitespace-nowrap">
              EyeROV
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-0.5 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileMenuOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-neutral-100 text-neutral-900 font-medium'
                    : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom Operator Auth Panel */}
        <div className="border-t border-neutral-200 p-4">
          <p className="mb-3 text-[11px] text-neutral-400">Kochi R&amp;D Lab</p>
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-600">
                  <UserCheck className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-neutral-900">
                    {user.full_name}
                  </p>
                  <p className="truncate text-[11px] text-neutral-500">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                pendingActionRef.current = null;
                setLoginReason(null);
                setAuthError(null);
                setLoginOpen(true);
                setMobileMenuOpen(false);
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-100 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-neutral-200 p-2 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate font-display text-lg font-semibold tracking-tight text-neutral-900 whitespace-nowrap">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => wsClientRef.current?.forceReconnect()}
              title={`${activeConnections} active tab${activeConnections === 1 ? '' : 's'}. Click to reconnect.`}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0 ${connectionMeta.text}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${connectionMeta.dot}`}
              />
              <span>{connectionMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add equipment</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </header>

        {/* Workspace */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeView === 'inventory' && (
            <div className="space-y-5">
              <StatsBar
                items={allEquipment}
                activeStatus={statusFilter}
                onSelectStatus={setStatusFilter}
              />

              {loadError && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-xs text-red-800"
                >
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchEquipment(true)}
                    className="h-8 rounded-lg border border-red-300 px-3 text-xs font-medium text-red-900 hover:bg-red-100 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Search & Controls */}
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name, serial, or location...  (/)"
                      aria-label="Search equipment"
                      className="h-9 w-full rounded-lg border border-neutral-200 bg-white pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors hover:border-neutral-300 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Filter by category"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value as TypeFilterValue)}
                      className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 focus:border-slate-900 focus:outline-none cursor-pointer"
                    >
                      <option value="All">All categories</option>
                      {EQUIPMENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="text-xs text-neutral-500 tabular-nums whitespace-nowrap">
                    {filteredEquipment.length} of {allEquipment.length}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportEquipmentCsv(filteredEquipment)}
                      disabled={filteredEquipment.length === 0}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>

                    <div
                      role="group"
                      aria-label="Layout view"
                      className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        aria-label="Table view"
                        aria-pressed={viewMode === 'table'}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                          viewMode === 'table'
                            ? 'bg-neutral-100 text-neutral-900'
                            : 'text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <LayoutList className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('cards')}
                        aria-label="Card view"
                        aria-pressed={viewMode === 'cards'}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                          viewMode === 'cards'
                            ? 'bg-neutral-100 text-neutral-900'
                            : 'text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <LayoutGrid className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <EquipmentTable
                items={filteredEquipment}
                totalCount={allEquipment.length}
                loading={loading}
                viewMode={viewMode}
                updatingId={updatingId}
                hasActiveFilters={hasActiveFilters}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={handleSort}
                onSelect={(item) => setSelectedItemId(item.id)}
                onStatusChange={handleStatusChange}
                onEdit={openEditModal}
                onDelete={openDeleteModal}
                onResetFilters={resetFilters}
                onOpenAdd={openAddModal}
              />
            </div>
          )}

          {activeView === 'activity' && (
            <LiveFeedPanel
              entries={feedEntries}
              loading={activityLoading}
              connectionState={wsState}
              activeConnections={activeConnections}
              onRefresh={() => void fetchActivity(true)}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPanel
              user={user}
              equipment={allEquipment}
              onSignIn={() => {
                pendingActionRef.current = null;
                setLoginReason(null);
                setAuthError(null);
                setLoginOpen(true);
              }}
              onSignOut={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Right-hand detail drawer */}
      <EquipmentDetailDrawer
        item={selectedItem}
        updating={selectedItem !== null && updatingId === selectedItem.id}
        onClose={() => setSelectedItemId(null)}
        onStatusChange={handleStatusChange}
        onEdit={(item) => {
          openEditModal(item);
        }}
        onDelete={(item) => {
          openDeleteModal(item);
        }}
      />

      {/* Modals & Toasts */}
      <EquipmentModal
        open={equipmentModalOpen}
        editingItem={editingItem}
        submitting={equipmentSubmitting}
        serverError={equipmentError}
        onClose={() => {
          setEquipmentModalOpen(false);
          setEditingItem(null);
          setEquipmentError(null);
        }}
        onSubmit={handleSaveEquipment}
      />

      <LoginModal
        open={loginOpen}
        reason={loginReason}
        submitting={authSubmitting}
        serverError={authError}
        onClose={() => {
          setLoginOpen(false);
          setAuthError(null);
          setLoginReason(null);
          pendingActionRef.current = null;
        }}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />

      <DeleteConfirmModal
        item={deleteTarget}
        submitting={deleteSubmitting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
