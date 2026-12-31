import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import { Icons } from './icons.jsx';
import {
  HatchPatternDefs,
  OdometerNumber,
  RadarBeacon,
  ReticleSpinner,
  ScanBeam,
  ScanWaveSpark,
} from './components/MotionPrimitives.jsx';
import { SlideInspector } from './components/SlideInspector.jsx';
import { AuthView } from './components/AuthView.jsx';
import { pressProps, SPRING_SNAPPY } from './motion/variants.js';
import './style.css';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const AGENT_WHEEL_URL =
  import.meta.env.VITE_AGENT_WHEEL_URL ||
  'https://calm-meadow-01eab6b00.8.azurestaticapps.net/downloads/skyguard_agent-0.1.0-py3-none-any.whl';

function Brand({ dark = false, collapsed = false }) {
  return (
    <div className={`brand ${dark ? 'brand-dark' : ''}`}>
      <span className="brand-mark">S</span>
      {!collapsed && <span className="brand-text">SKYGUARD</span>}
    </div>
  );
}

function App() {
  const [authToken, setAuthToken] = useState(
    localStorage.getItem('skyguard_token') || ''
  );
  const [apiConnected, setApiConnected] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const overflowMenuRef = useRef(null);
  const searchInputRef = useRef(null);

  const [projects, setProjects] = useState([]);
  const [pid, setPid] = useState('');
  const [findings, setFindings] = useState([]);
  const [latestScan, setLatestScan] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiProviders, setAiProviders] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  // Modals & UI drawers
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [root, setRoot] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [overflowOpen, setOverflowOpen] = useState(false);

  // Navigation & layout
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('overview');
  const [detailTab, setDetailTab] = useState('code');

  // Filters & grouping
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [activeKpi, setActiveKpi] = useState(null);
  const [groupByFile, setGroupByFile] = useState(false);
  const [collapsedFiles, setCollapsedFiles] = useState({});

  // Agent setup & context
  const [showScan, setShowScan] = useState(false);
  const [showRuntime, setShowRuntime] = useState(false);
  const [watchMode, setWatchMode] = useState(false);
  const [refreshServiceMode, setRefreshServiceMode] = useState(false);
  const [context, setContext] = useState({
    files: [],
    count: 0,
    complete: false,
    updated_at: null,
  });
  const [contextOpen, setContextOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [connectionToken, setConnectionToken] = useState('');
  const [tokenProjectId, setTokenProjectId] = useState('');

  // Toasts
  const [toasts, setToasts] = useState([]);

  function pushToast(message) {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }

  async function request(path, options = {}) {
    const headers = {
      ...(options.headers || {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    };
    let response;
    try {
      response = await fetch(API + path, { cache: 'no-store', ...options, headers });
    } catch (error) {
      setApiConnected(false);
      throw error;
    }
    setApiConnected(true);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && !path.startsWith('/api/auth/')) {
        localStorage.removeItem('skyguard_token');
        setAuthToken('');
      }
      throw new Error(data.detail || `Request failed (${response.status})`);
    }
    return data;
  }

  async function authenticate(mode, email, password) {
    const data = await request(`/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('skyguard_token', data.access_token);
    setAuthToken(data.access_token);
  }

  async function authenticateWithGoogle(credential) {
    const data = await request('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    localStorage.setItem('skyguard_token', data.access_token);
    setAuthToken(data.access_token);
  }

  async function loadProjects(preferred) {
    try {
      const data = await request('/api/projects');
      setProjects(data);
      const next =
        preferred && data.some((project) => project.id === preferred)
          ? preferred
          : data.some((project) => project.id === pid)
          ? pid
          : data[0]?.id || '';
      setPid(next);
      setErr('');
    } catch (error) {
      setErr(
        `Could not load projects. Check that the SkyGuard API is running at ${API}. ${error.message}`
      );
    }
  }

  async function loadFindings(id = pid) {
    if (!id) {
      setFindings([]);
      return;
    }
    try {
      const data = await request(`/api/projects/${id}/findings`);
      setFindings(data);
      setSelected((current) =>
        current ? data.find((item) => item.id === current.id) || null : null
      );
      setErr('');
    } catch (error) {
      setErr(error.message);
    }
  }

  async function loadLatestScan(id = pid) {
    if (!id) {
      setLatestScan(null);
      return;
    }
    try {
      const scans = await request(`/api/projects/${id}/scans`);
      setLatestScan(scans[0] || null);
    } catch {
      setLatestScan(null);
    }
  }

  async function loadProjectContext(id = pid, includeFiles = false) {
    if (!id) {
      setContext({ files: [], count: 0, complete: false, updated_at: null });
      return;
    }
    try {
      setContext(
        await request(
          `/api/projects/${id}/context${includeFiles ? '' : '?summary=true'}`
        )
      );
    } catch {
      setContext({ files: [], count: 0, complete: false, updated_at: null });
    }
  }

  async function refreshDashboard() {
    if (!pid) return;
    setRefreshing(true);
    setErr('');
    try {
      const localResponse = await fetch('http://127.0.0.1:8765/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-SkyGuard-Request': '1' },
        body: JSON.stringify({ project_id: pid }),
        cache: 'no-store',
      });
      const localResult = await localResponse.json().catch(() => ({}));
      if (!localResponse.ok) {
        throw new Error(
          localResult.detail || `Local scan failed (${localResponse.status})`
        );
      }
      const data = await request(`/api/projects/${pid}/findings`);
      setFindings(data);
      setSelected((current) =>
        current ? data.find((item) => item.id === current.id) || null : null
      );
      await loadLatestScan(pid);
      await request('/api/health');
      await loadProjectContext(pid, contextOpen);
      pushToast(`Scan complete · ${data.length} findings synced`);
    } catch (error) {
      setErr(
        `Could not scan this project: ${error.message}. Start the local refresh agent using the “Refresh rescans” commands in Connect, then try again.`
      );
      setShowScan(true);
      setRefreshServiceMode(true);
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (authToken) loadProjects();
  }, [authToken]);

  useEffect(() => {
    function closeMenus(event) {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
      if (!overflowMenuRef.current?.contains(event.target)) {
        setOverflowOpen(false);
      }
    }
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  useEffect(() => {
    setSelected(null);
    loadFindings(pid);
    loadLatestScan(pid);
    if (!authToken || !pid) return undefined;
    const timer = setInterval(() => {
      loadFindings(pid);
      loadLatestScan(pid);
      loadProjectContext(pid, contextOpen);
    }, 3000);
    return () => clearInterval(timer);
  }, [pid, authToken, contextOpen]);

  useEffect(() => {
    if (authToken) loadProjectContext(pid);
  }, [pid, authToken]);

  useEffect(() => {
    setAiError('');
    setAiProviders({});
    setDetailTab('code');
  }, [selected?.id]);

  async function createProject(event) {
    event.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const project = await request('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          root_label: root.trim() || null,
        }),
      });
      setConnectionToken(project.connection_token);
      setTokenProjectId(project.id);
      setName('');
      setRoot('');
      setShowCreate(false);
      await loadProjects(project.id);
      setShowScan(true);
      pushToast(`Project "${project.name}" created`);
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeRotateToken() {
    if (!pid) return;
    setBusy(true);
    setErr('');
    try {
      const result = await request(`/api/projects/${pid}/token`, { method: 'POST' });
      setConnectionToken(result.connection_token);
      setTokenProjectId(pid);
      setConfirmModal(null);
      setShowScan(true);
      pushToast('Connection token rotated');
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function executeDeleteProject() {
    if (!pid) return;
    setBusy(true);
    setErr('');
    try {
      await request(`/api/projects/${pid}`, { method: 'DELETE' });
      setSelected(null);
      setFindings([]);
      setPid('');
      setConfirmModal(null);
      await loadProjects('');
      pushToast('Project deleted');
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function findingAction(action, field) {
    if (!selected) return;
    setAiBusy(action);
    setAiError('');
    try {
      const result = await request(`/api/findings/${selected.id}/${action}`, {
        method: 'POST',
      });
      const update = { [field]: result[field] };
      setAiProviders((current) => ({
        ...current,
        [field]: result.provider || 'AI assistant',
      }));
      setSelected((current) =>
        current?.id === selected.id ? { ...current, ...update } : current
      );
      setFindings((current) =>
        current.map((item) =>
          item.id === selected.id ? { ...item, ...update } : item
        )
      );
    } catch (error) {
      setAiError(error.message || 'AI assistance is unavailable.');
    } finally {
      setAiBusy('');
    }
  }

  async function updateStatus(status, targetFinding = selected) {
    if (!targetFinding) return;
    try {
      await request(`/api/findings/${targetFinding.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setSelected((current) =>
        current?.id === targetFinding.id ? { ...current, status } : current
      );
      setFindings((current) =>
        current.map((item) =>
          item.id === targetFinding.id ? { ...item, status } : item
        )
      );
      pushToast(`Marked as ${status}`);
      await loadFindings();
    } catch (error) {
      setErr(error.message);
    }
  }

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return findings.filter((item) => {
      const statusMatch = statusFilter === 'all' || item.status === statusFilter;
      const severityMatch =
        severityFilter === 'all'
          ? true
          : severityFilter === 'HIGH_CRITICAL'
          ? ['HIGH', 'CRITICAL'].includes(item.severity)
          : item.severity === severityFilter;
      const categoryMatch =
        categoryFilter === 'all' || item.category === categoryFilter;
      const textMatch =
        !q ||
        `${item.title} ${item.message} ${item.file_path} ${item.category} ${
          item.analyzer || ''
        }`
          .toLowerCase()
          .includes(q);
      return statusMatch && severityMatch && categoryMatch && textMatch;
    });
  }, [findings, statusFilter, severityFilter, categoryFilter, query]);

  const groupedByFile = useMemo(() => {
    const groups = new Map();
    for (const item of filtered) {
      const key = item.file_path || 'Unknown file';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const topHotspots = useMemo(() => {
    const map = new Map();
    for (const item of findings) {
      if (item.status !== 'open') continue;
      const key = item.file_path || 'Unknown file';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [findings]);

  const counts = useMemo(
    () => ({
      total: findings.length,
      urgent: findings.filter(
        (item) =>
          ['HIGH', 'CRITICAL'].includes(item.severity) && item.status === 'open'
      ).length,
      open: findings.filter((item) => item.status === 'open').length,
      fixed: findings.filter((item) => item.status === 'fixed').length,
      runtime: findings.filter((item) => item.category === 'RUNTIME_ERROR').length,
    }),
    [findings]
  );

  function toggleKpiFilter(kpi) {
    if (activeKpi === kpi) {
      setActiveKpi(null);
      setStatusFilter('all');
      setSeverityFilter('all');
      setCategoryFilter('all');
      return;
    }
    setActiveKpi(kpi);
    if (kpi === 'open') {
      setStatusFilter('open');
      setSeverityFilter('all');
      setCategoryFilter('all');
    } else if (kpi === 'urgent') {
      setStatusFilter('open');
      setSeverityFilter('HIGH_CRITICAL');
      setCategoryFilter('all');
    } else if (kpi === 'runtime') {
      setStatusFilter('all');
      setSeverityFilter('all');
      setCategoryFilter('RUNTIME_ERROR');
    } else if (kpi === 'fixed') {
      setStatusFilter('fixed');
      setSeverityFilter('all');
      setCategoryFilter('all');
    }
  }

  function clearAllFilters() {
    setActiveKpi(null);
    setStatusFilter('all');
    setSeverityFilter('all');
    setCategoryFilter('all');
    setQuery('');
  }

  useEffect(() => {
    function handleKeyDown(event) {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' || tag === 'textarea' || tag === 'select';

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
        return;
      }

      if (event.key === 'Escape') {
        if (cmdOpen) {
          setCmdOpen(false);
          return;
        }
        if (confirmModal) {
          setConfirmModal(null);
          return;
        }
        if (showCreate) {
          setShowCreate(false);
          return;
        }
        if (overflowOpen) {
          setOverflowOpen(false);
          return;
        }
        if (profileMenuOpen) {
          setProfileMenuOpen(false);
          return;
        }
        if (isTyping) {
          document.activeElement.blur();
          return;
        }
        if (selected) {
          setSelected(null);
        }
        return;
      }

      if (isTyping || cmdOpen || showCreate || confirmModal) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (
        (event.key === 'ArrowDown' || event.key.toLowerCase() === 'j') &&
        filtered.length > 0
      ) {
        event.preventDefault();
        const idx = selected
          ? filtered.findIndex((item) => item.id === selected.id)
          : -1;
        const nextIdx = idx < filtered.length - 1 ? idx + 1 : 0;
        setSelected(filtered[nextIdx]);
        return;
      }

      if (
        (event.key === 'ArrowUp' || event.key.toLowerCase() === 'k') &&
        filtered.length > 0
      ) {
        event.preventDefault();
        const idx = selected
          ? filtered.findIndex((item) => item.id === selected.id)
          : 0;
        const prevIdx = idx > 0 ? idx - 1 : filtered.length - 1;
        setSelected(filtered[prevIdx]);
        return;
      }

      if (event.key.toLowerCase() === 'f' && selected) {
        event.preventDefault();
        updateStatus('fixed', selected);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    filtered,
    selected,
    cmdOpen,
    showCreate,
    confirmModal,
    overflowOpen,
    profileMenuOpen,
  ]);

  const active = projects.find((project) => project.id === pid);
  const projectToken =
    tokenProjectId === pid ? connectionToken : 'YOUR_PROJECT_TOKEN';
  const projectPath = 'C:\\path\\to\\your-project';
  const command = refreshServiceMode
    ? `py -m skyguard_agent connect "${projectPath}" --api ${API} --project-id ${pid} --token ${projectToken}\npy -m skyguard_agent serve "${projectPath}"`
    : `py -m skyguard_agent ${watchMode ? 'watch' : 'scan'} "${projectPath}" --api ${API} --project-id ${pid} --token ${projectToken}`;
  const agentInstallCommand = `py -m pip install "${AGENT_WHEEL_URL}"`;

  async function copyText(text, label = 'Copied to clipboard') {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      pushToast(label);
    } catch {
      setErr('Clipboard is unavailable. Select and copy the text manually.');
    }
  }

  function signOut() {
    localStorage.removeItem('skyguard_token');
    setAuthToken('');
    setProjects([]);
    setFindings([]);
    setPid('');
  }

  function jumpToHighPriority() {
    const urgentItem = findings.find(
      (item) =>
        ['HIGH', 'CRITICAL'].includes(item.severity) && item.status === 'open'
    );
    if (urgentItem) {
      setActiveKpi('urgent');
      setStatusFilter('open');
      setSeverityFilter('HIGH_CRITICAL');
      setCategoryFilter('all');
      setSelected(urgentItem);
    } else if (filtered[0]) {
      setSelected(filtered[0]);
    }
  }

  if (!authToken) {
    return (
      <AuthView
        onAuth={authenticate}
        onGoogleAuth={authenticateWithGoogle}
        apiBase={API}
      />
    );
  }

  const hasActiveFilters =
    statusFilter !== 'all' ||
    severityFilter !== 'all' ||
    categoryFilter !== 'all' ||
    query.trim() !== '';

  function renderFindingRow(item) {
    const isSelected = selected?.id === item.id;
    const isHigh = ['HIGH', 'CRITICAL'].includes(item.severity);
    const isOpen = item.status === 'open';
    return (
      <motion.div
        layout
        key={item.id}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className={`finding-row ${isSelected ? 'selected' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => setSelected(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelected(item);
          }
        }}
      >
        <div className="finding-row-main">
          <span className={`severity-dot ${(item.severity || 'low').toLowerCase()}`} />
          <span className="finding-title">{item.title}</span>
          <span
            className={`stat-badge stat-${(item.status || 'open').toLowerCase()}`}
          >
            {item.status}
          </span>
        </div>
        <div className="finding-row-meta">
          <span className="mono">
            {item.file_path || 'Unknown file'}
            {item.line ? `:${item.line}` : ''}
          </span>
          <span className="cat-badge">
            {(item.category || 'STATIC_ANALYSIS').replaceAll('_', ' ')}
          </span>
        </div>

        <div className="row-slide-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="row-action-btn"
            onClick={() =>
              copyText(
                `${item.file_path || ''}${item.line ? `:${item.line}` : ''}`,
                'Path copied'
              )
            }
          >
            <Icons.Copy size={11} />
          </button>
          <button
            type="button"
            className="row-action-btn"
            onClick={() => setSelected(item)}
          >
            <span>Inspect</span>
            <Icons.ArrowRight size={11} />
          </button>
        </div>
      </motion.div>
    );
  }

  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const actions = [
      {
        id: 'new-project',
        label: 'Create new project',
        hint: 'Project',
        run: () => {
          setShowCreate(true);
          setCmdOpen(false);
        },
      },
      ...(pid
        ? [
            {
              id: 'scan-refresh',
              label: 'Scan & refresh current project',
              hint: 'Action',
              run: () => {
                setCmdOpen(false);
                refreshDashboard();
              },
            },
            {
              id: 'connect-agent',
              label: 'Show local agent setup commands',
              hint: 'Setup',
              run: () => {
                setShowScan((v) => !v);
                setCmdOpen(false);
              },
            },
            {
              id: 'filter-urgent',
              label: 'Filter: High priority open findings',
              hint: 'Filter',
              run: () => {
                toggleKpiFilter('urgent');
                setCmdOpen(false);
              },
            },
            {
              id: 'clear-filters',
              label: 'Clear all finding filters',
              hint: 'Filter',
              run: () => {
                clearAllFilters();
                setCmdOpen(false);
              },
            },
          ]
        : []),
    ];

    const projectItems = projects.map((p) => ({
      id: `proj-${p.id}`,
      label: `Switch to ${p.name}`,
      hint: 'Workspace',
      run: () => {
        setPid(p.id);
        setCmdOpen(false);
      },
    }));

    const findingItems = findings.slice(0, 40).map((f) => ({
      id: `find-${f.id}`,
      label: `${f.title} (${f.file_path || 'file'}${f.line ? `:${f.line}` : ''})`,
      hint: f.severity,
      run: () => {
        setSelected(f);
        setCmdOpen(false);
      },
    }));

    const all = [...actions, ...projectItems, ...findingItems];
    return q ? all.filter((i) => i.label.toLowerCase().includes(q)) : all.slice(0, 12);
  }, [cmdQuery, projects, findings, pid]);

  return (
    <MotionConfig reducedMotion="user">
      <HatchPatternDefs />
      <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <div
          className={`sidebar-backdrop ${mobileSidebarOpen ? 'open' : ''}`}
          onClick={() => setMobileSidebarOpen(false)}
        />

        {/* Matte-Black Rail with Sliding Active Pill */}
        <aside className={`sidebar ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-top">
            <Brand collapsed={sidebarCollapsed && !mobileSidebarOpen} />
            {mobileSidebarOpen && (
              <button
                type="button"
                className="icon-button"
                aria-label="Close navigation"
                onClick={() => setMobileSidebarOpen(false)}
              >
                <Icons.Close size={14} />
              </button>
            )}
          </div>

          <div className="sidebar-section-label">WORKSPACE</div>
          <nav className="side-nav" aria-label="Main navigation">
            {[
              {
                id: 'overview',
                label: 'Overview',
                icon: Icons.Overview,
                onClick: () => {
                  setActiveNav('overview');
                  setSelected(null);
                  setMobileSidebarOpen(false);
                },
              },
              {
                id: 'findings',
                label: 'Findings',
                icon: Icons.Findings,
                badge: counts.open,
                onClick: () => {
                  setActiveNav('findings');
                  setMobileSidebarOpen(false);
                  document
                    .getElementById('findings')
                    ?.scrollIntoView({ behavior: 'smooth' });
                },
              },
              {
                id: 'projects',
                label: 'Projects',
                icon: Icons.Projects,
                onClick: () => {
                  setActiveNav('projects');
                  setMobileSidebarOpen(false);
                  setShowCreate(true);
                },
              },
            ].map((item) => {
              const IconComp = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`side-link ${isActive ? 'active' : ''}`}
                  title={item.label}
                  onClick={item.onClick}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="sidebar-active-pill"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <IconComp size={15} />
                  <span className="side-link-text">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="side-badge tabular">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-projects">
            <div className="sidebar-section-label">
              <span>YOUR PROJECTS</span>
              <button
                type="button"
                className="sidebar-add-btn"
                aria-label="Add project"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setShowCreate(true);
                }}
              >
                <Icons.Plus size={12} />
              </button>
            </div>
            {projects.length ? (
              <div className="project-list-nav">
                {projects.slice(0, 8).map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    title={project.name}
                    className={`project-link ${pid === project.id ? 'current' : ''}`}
                    onClick={() => {
                      setPid(project.id);
                      setMobileSidebarOpen(false);
                    }}
                  >
                    <span className="project-avatar">
                      {project.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="project-link-name">{project.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="sidebar-empty">Your projects will appear here.</p>
            )}
          </div>

          <div className="sidebar-bottom">
            <div
              className={`connection-indicator ${
                apiConnected ? 'connected' : 'disconnected'
              }`}
              title={apiConnected ? 'API Connected' : 'API Disconnected'}
            >
              <i />
              <span className="connection-text">
                API {apiConnected ? 'CONNECTED' : 'DISCONNECTED'}
              </span>
            </div>

            <div className="profile-wrap" ref={profileMenuRef}>
              <div className="profile-button">
                <span className="profile-avatar">SG</span>
                <span className="profile-label">
                  <b>SkyGuard account</b>
                  <small>Signed in</small>
                </span>
                <button
                  type="button"
                  className="profile-menu-trigger"
                  aria-label="Account options"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  onClick={() => setProfileMenuOpen((v) => !v)}
                >
                  <Icons.More size={15} />
                </button>
              </div>
              {profileMenuOpen && (
                <div className="account-menu" role="menu">
                  <div className="account-menu-title">ACCOUNT</div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      signOut();
                    }}
                  >
                    <Icons.LogOut size={14} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Kinetic Main Workspace */}
        <main className="main-content">
          {/* Top Kinetic Ticker Bar */}
          <header className="topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="icon-button mobile-menu-btn"
                aria-label="Open navigation"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <Icons.Menu size={15} />
              </button>
              <button
                type="button"
                className="sidebar-toggle-btn"
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setSidebarCollapsed((v) => !v)}
              >
                <Icons.Sidebar size={14} />
              </button>
              <div className="breadcrumbs">
                <span>Workspace</span>
                <span>/</span>
                <b>{active?.name || 'Overview'}</b>
              </div>
            </div>

            <div className="topbar-actions">
              {pid && (
                <span className="live-pill" title="Polling live updates every 3s">
                  <RadarBeacon active={apiConnected} />
                  <span>Live</span>
                </span>
              )}
              <motion.button
                {...pressProps}
                type="button"
                className="cmd-trigger"
                onClick={() => {
                  setCmdOpen(true);
                  setCmdQuery('');
                }}
              >
                <Icons.Search size={13} />
                <span>Quick jump</span>
                <span className="kbd">⌘K</span>
              </motion.button>
              <motion.button
                {...pressProps}
                type="button"
                className="button button-primary button-sm"
                onClick={() => setShowCreate(true)}
              >
                <Icons.Plus size={13} />
                <span>New project</span>
              </motion.button>
            </div>
          </header>

          {err && (
            <div className="page-alert" role="alert">
              <Icons.Findings size={15} />
              <div>{err}</div>
              <button type="button" onClick={() => setErr('')} aria-label="Dismiss">
                <Icons.Close size={14} />
              </button>
            </div>
          )}

          {/* Editorial Hero Strip with ScanWaveSpark & ScanBeam Overlay */}
          <section className="command-bar">
            <ScanBeam active={refreshing} fileCount={context.count} />

            <div className="command-bar-left">
              <h1>{active?.name || 'Project overview'}</h1>
              {pid && (
                <motion.button
                  {...pressProps}
                  type="button"
                  className={`context-badge ${contextOpen ? 'open' : ''}`}
                  onClick={() => {
                    const open = !contextOpen;
                    setContextOpen(open);
                    if (open) loadProjectContext(pid, true);
                  }}
                >
                  <Icons.FileCode size={13} />
                  <span className="mono tabular">{context.count} files indexed</span>
                  <span>· {contextOpen ? 'Hide map' : 'File map'}</span>
                </motion.button>
              )}
              {active && (
                <span className="scan-inline-meta" aria-live="polite">
                  {latestScan
                    ? `Last scan: ${latestScan.files_scanned} files, ${latestScan.findings_count} findings (${new Date(
                        latestScan.ended_at
                      ).toLocaleTimeString()})`
                    : 'No completed scan yet'}
                </span>
              )}
            </div>

            <div className="command-bar-actions">
              {pid ? (
                <>
                  <motion.button
                    {...pressProps}
                    type="button"
                    className="button button-primary"
                    onClick={refreshDashboard}
                    disabled={refreshing}
                  >
                    <ReticleSpinner spinning={refreshing} size={13} />
                    <span>{refreshing ? 'Scanning…' : 'Scan & refresh'}</span>
                  </motion.button>

                  <div className="overflow-wrap" ref={overflowMenuRef}>
                    <motion.button
                      {...pressProps}
                      type="button"
                      className="button button-secondary"
                      aria-label="Project actions"
                      aria-haspopup="menu"
                      aria-expanded={overflowOpen}
                      onClick={() => setOverflowOpen((v) => !v)}
                    >
                      <Icons.More size={14} />
                    </motion.button>
                    {overflowOpen && (
                      <div className="overflow-menu" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOverflowOpen(false);
                            setShowScan((v) => !v);
                          }}
                        >
                          <Icons.Terminal size={14} />
                          <span>
                            {showScan ? 'Hide agent setup' : 'Connect local agent'}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOverflowOpen(false);
                            setConfirmModal({ type: 'rotate' });
                          }}
                        >
                          <Icons.Refresh size={14} />
                          <span>Rotate connection token</span>
                        </button>
                        <div className="overflow-divider" />
                        <button
                          type="button"
                          role="menuitem"
                          className="danger-item"
                          onClick={() => {
                            setOverflowOpen(false);
                            setConfirmModal({ type: 'delete' });
                          }}
                        >
                          <Icons.Trash size={14} />
                          <span>Delete project</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <motion.button
                  {...pressProps}
                  type="button"
                  className="button button-primary"
                  onClick={() => setShowCreate(true)}
                >
                  <Icons.Plus size={13} />
                  <span>Add project</span>
                </motion.button>
              )}
            </div>
          </section>

          {/* Collapsible Context Drawer */}
          <AnimatePresence>
            {pid && contextOpen && (
              <motion.section
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="context-drawer"
                aria-label="Whole-project context"
              >
                <div className="context-drawer-head">
                  <div>
                    <div className="eyebrow">WHOLE-PROJECT CONTEXT</div>
                    <p>
                      The local agent indexes supported source and documentation files for
                      this project. Environment files are checked locally but never
                      uploaded; common credentials in other files are redacted
                      heuristically. Explanations and patch suggestions use configured
                      Gemini or the local Ollama model.
                      {context.count > 0 && !context.complete && (
                        <strong className="context-incomplete">
                          {' '}
                          Index may be partial because a local file or size limit was
                          reached.
                        </strong>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Close file map"
                    onClick={() => setContextOpen(false)}
                  >
                    <Icons.Close size={14} />
                  </button>
                </div>
                <div className="context-file-list">
                  {context.files.length ? (
                    context.files.map((file) => (
                      <div key={file.file_path} className="context-file-row">
                        <code>{file.file_path}</code>
                        <small>{file.size_bytes.toLocaleString()} chars</small>
                      </div>
                    ))
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      Run the local agent scan to create the project index.
                    </span>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Local Agent Connect Drawer */}
          <AnimatePresence>
            {showScan && pid && (
              <motion.section
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="connect-card"
              >
                <div className="connect-card-header">
                  <div>
                    <div className="eyebrow">LOCAL AGENT</div>
                    <h2>Connect {active?.name || 'your project'}</h2>
                    <p>
                      Install the agent once with the command below. Then run the scan
                      command from any folder, replacing the sample path with your local
                      project path.
                    </p>
                  </div>
                  <div className="connect-actions">
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={busy}
                      onClick={() => setConfirmModal({ type: 'rotate' })}
                    >
                      {tokenProjectId === pid ? 'Rotate token' : 'Generate token'}
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Close setup"
                      onClick={() => setShowScan(false)}
                    >
                      <Icons.Close size={14} />
                    </button>
                  </div>
                </div>
                <div className="setup-steps">
                  <span>
                    <b>01</b> Install the agent once
                  </span>
                  <span>
                    <b>02</b> Scan your project folder
                  </span>
                  <span>
                    <b>03</b> Review findings here
                  </span>
                </div>
                <div className="agent-mode" role="group" aria-label="Agent scan mode">
                  <button
                    type="button"
                    className={!watchMode && !refreshServiceMode ? 'selected' : ''}
                    onClick={() => {
                      setWatchMode(false);
                      setRefreshServiceMode(false);
                    }}
                  >
                    One-time scan
                  </button>
                  <button
                    type="button"
                    className={watchMode ? 'selected' : ''}
                    onClick={() => {
                      setWatchMode(true);
                      setRefreshServiceMode(false);
                    }}
                  >
                    Watch for changes
                  </button>
                  <button
                    type="button"
                    className={refreshServiceMode ? 'selected' : ''}
                    onClick={() => {
                      setWatchMode(false);
                      setRefreshServiceMode(true);
                    }}
                  >
                    Refresh rescans
                  </button>
                </div>
                <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {refreshServiceMode
                    ? 'Run both commands below. The first connects and scans; the second keeps a local agent ready.'
                    : watchMode
                    ? 'The agent scans now, then rescans and uploads after supported files change.'
                    : 'This runs one scan now. Use Refresh rescans to let the dashboard trigger a fresh local scan.'}
                </p>
                <pre className="code-block">
                  <code>
                    # Install the agent once{'\n'}
                    {agentInstallCommand}{'\n\n'}
                    # Then scan this project{'\n'}
                    {command}
                  </code>
                </pre>
                <div className="code-actions">
                  <a
                    className="button button-secondary button-sm"
                    href={AGENT_WHEEL_URL}
                    download="skyguard_agent-0.1.0-py3-none-any.whl"
                  >
                    <Icons.Download size={13} />
                    <span>Download agent</span>
                  </a>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    onClick={() => copyText(agentInstallCommand, 'Agent install command copied')}
                  >
                    <Icons.Copy size={13} />
                    <span>Copy install command</span>
                  </button>
                  <button
                    type="button"
                    className="button button-primary button-sm"
                    onClick={() => copyText(command, 'Agent command copied')}
                  >
                    {copied ? <Icons.Check size={13} /> : <Icons.Copy size={13} />}
                    <span>
                      {copied
                        ? 'Copied'
                        : `Copy ${
                            refreshServiceMode
                              ? 'commands'
                              : watchMode
                              ? 'watch'
                              : 'scan'
                          } command`}
                    </span>
                  </button>
                  <small>Findings update in this view after the scan completes.</small>
                </div>

                <div className="runtime-setup">
                  <button
                    type="button"
                    className="runtime-toggle"
                    onClick={() => setShowRuntime((v) => !v)}
                  >
                    <span>{showRuntime ? '−' : '+'}</span> Python runtime error
                    monitoring <span>OPTIONAL</span>
                  </button>
                  {showRuntime && (
                    <div className="runtime-content">
                      <p>
                        Static scans never execute your app. Runtime events appear only
                        after this integration is installed in the app environment and
                        the app is restarted.
                      </p>
                      <pre className="code-block">
                        <code>
                          py -m pip install -e "C:\path\to\SkyGuard-project\agent"{'\n'}
                          $env:SKYGUARD_PROJECT_ID = "{pid}"{'\n'}
                          $env:SKYGUARD_PROJECT_TOKEN = "{projectToken}"{'\n'}
                          # In your FastAPI module, after app = FastAPI(...){'\n'}
                          import os{'\n'}
                          from skyguard_agent.runtime import configure_fastapi_monitoring,
                          configure_runtime_monitoring{'\n'}
                          configure_fastapi_monitoring(app, api_url="{API}",
                          project_id=os.environ["SKYGUARD_PROJECT_ID"],
                          token=os.environ["SKYGUARD_PROJECT_TOKEN"]){'\n'}
                          configure_runtime_monitoring(api_url="{API}",
                          project_id=os.environ["SKYGUARD_PROJECT_ID"],
                          token=os.environ["SKYGUARD_PROJECT_TOKEN"],
                          project_root=r"C:\path\to\your-project")
                        </code>
                      </pre>
                    </div>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Main Workspace Content */}
          {!projects.length ? (
            <section className="empty-project">
              <div className="empty-symbol">S</div>
              <div className="eyebrow">A CLEARER VIEW OF YOUR CODE</div>
              <h2>Start with a project</h2>
              <p>
                Connect a local repository to scan supported files and review findings in
                one focused workspace.
              </p>
              <motion.button
                {...pressProps}
                type="button"
                className="button button-primary"
                onClick={() => setShowCreate(true)}
              >
                <Icons.Plus size={14} />
                <span>Create your first project</span>
              </motion.button>
              <div className="empty-steps">
                <span>
                  <b>01</b> Create a project
                </span>
                <span>
                  <b>02</b> Run the local agent
                </span>
                <span>
                  <b>03</b> Review results
                </span>
              </div>
            </section>
          ) : (
            <>
              {/* Interactive Telemetry Ribbon with Odometer Digits */}
              <section className="kpi-strip" aria-label="Finding summary">
                {[
                  { id: 'open', label: 'Open findings', val: counts.open, dot: 'low' },
                  {
                    id: 'urgent',
                    label: 'High priority',
                    val: counts.urgent,
                    dot: 'critical',
                  },
                  {
                    id: 'runtime',
                    label: 'Runtime errors',
                    val: counts.runtime,
                    dot: 'medium',
                  },
                  { id: 'fixed', label: 'Resolved', val: counts.fixed, icon: true },
                ].map((kpi) => {
                  const isActive = activeKpi === kpi.id;
                  return (
                    <button
                      key={kpi.id}
                      type="button"
                      className={`kpi-segment ${isActive ? 'active-filter' : ''}`}
                      onClick={() => toggleKpiFilter(kpi.id)}
                    >
                      <span className="kpi-seg-label">
                        {kpi.icon ? (
                          <Icons.Check size={13} />
                        ) : (
                          <span className={`severity-dot ${kpi.dot}`} />
                        )}
                        <span>{kpi.label}</span>
                      </span>
                      <OdometerNumber value={kpi.val} />
                      {isActive && (
                        <motion.span
                          layoutId="kpi-active-bracket"
                          className="kpi-active-bracket"
                          transition={SPRING_SNAPPY}
                        />
                      )}
                    </button>
                  );
                })}
              </section>

              {/* Sliding Split Stage */}
              <section className="workbench" id="findings">
                {/* Left Stream */}
                <div className="workbench-list-pane">
                  <div className="list-toolbar">
                    <label className="search-field">
                      <Icons.Search size={13} />
                      <input
                        ref={searchInputRef}
                        aria-label="Search findings"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Filter findings…"
                      />
                      {!query && <span className="kbd">/</span>}
                    </label>
                    <select
                      className="filter-select"
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(e) => {
                        setActiveKpi(null);
                        setStatusFilter(e.target.value);
                      }}
                    >
                      <option value="all">All statuses</option>
                      <option value="open">Open</option>
                      <option value="investigating">Investigating</option>
                      <option value="fixed">Fixed</option>
                      <option value="ignored">Ignored</option>
                    </select>
                    <select
                      className="filter-select"
                      aria-label="Filter by severity"
                      value={severityFilter}
                      onChange={(e) => {
                        setActiveKpi(null);
                        setSeverityFilter(e.target.value);
                      }}
                    >
                      <option value="all">All severity</option>
                      <option value="HIGH_CRITICAL">High & Critical</option>
                      <option value="CRITICAL">Critical</option>
                      <option value="HIGH">High</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="LOW">Low</option>
                    </select>
                    <motion.button
                      {...pressProps}
                      type="button"
                      className={`group-toggle ${groupByFile ? 'active' : ''}`}
                      onClick={() => setGroupByFile((v) => !v)}
                      title="Group findings by file"
                    >
                      <Icons.Layers size={13} />
                      <span>By file</span>
                    </motion.button>
                  </div>

                  {hasActiveFilters && (
                    <div className="active-filter-bar">
                      <span className="mono tabular">
                        {filtered.length} / {findings.length} shown
                      </span>
                      <button type="button" onClick={clearAllFilters}>
                        Reset filters
                      </button>
                    </div>
                  )}

                  {filtered.length ? (
                    <LayoutGroup>
                      <div className="finding-list">
                        {groupByFile
                          ? groupedByFile.map(([filePath, items]) => {
                              const isCollapsed = Boolean(collapsedFiles[filePath]);
                              return (
                                <motion.div layout key={filePath}>
                                  <button
                                    type="button"
                                    className="file-group-header"
                                    onClick={() =>
                                      setCollapsedFiles((prev) => ({
                                        ...prev,
                                        [filePath]: !prev[filePath],
                                      }))
                                    }
                                  >
                                    <span className="file-group-left">
                                      {isCollapsed ? (
                                        <Icons.ChevronRight size={13} />
                                      ) : (
                                        <Icons.ChevronDown size={13} />
                                      )}
                                      <span className="mono">{filePath}</span>
                                    </span>
                                    <span className="cat-badge tabular">
                                      {items.length}
                                    </span>
                                  </button>
                                  {!isCollapsed && items.map(renderFindingRow)}
                                </motion.div>
                              );
                            })
                          : filtered.map(renderFindingRow)}
                      </div>
                    </LayoutGroup>
                  ) : (
                    <div className="empty-findings">
                      <div className="empty-icon-box">
                        <Icons.Search size={17} />
                      </div>
                      <b>
                        {findings.length
                          ? 'No results match these filters'
                          : 'No findings yet'}
                      </b>
                      <p>
                        {findings.length
                          ? 'Try another search term or clear your active filters.'
                          : 'Run a scan from your local agent. New results appear here automatically.'}
                      </p>
                      {findings.length ? (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          onClick={clearAllFilters}
                        >
                          Clear filters
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          onClick={() => setShowScan(true)}
                        >
                          View connection steps
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Stage: Curtain / Slide-Over Investigation Pane */}
                <SlideInspector
                  selected={selected}
                  detailTab={detailTab}
                  setDetailTab={setDetailTab}
                  aiBusy={aiBusy}
                  aiError={aiError}
                  aiProviders={aiProviders}
                  findingAction={findingAction}
                  updateStatus={updateStatus}
                  copyText={copyText}
                  onClose={() => setSelected(null)}
                  findings={findings}
                  counts={counts}
                  topHotspots={topHotspots}
                  onFilterFile={(file) => setQuery(file)}
                  onJumpHighPriority={jumpToHighPriority}
                />
              </section>
            </>
          )}
        </main>

        {/* Create Project Modal */}
        <AnimatePresence>
          {showCreate && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="modal-backdrop"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setShowCreate(false);
              }}
            >
              <motion.form
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={SPRING_SNAPPY}
                className="dialog"
                onSubmit={createProject}
              >
                <div className="dialog-top">
                  <div>
                    <div className="eyebrow">PROJECT SETUP</div>
                    <h2>Create a project</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Close"
                    onClick={() => setShowCreate(false)}
                  >
                    <Icons.Close size={14} />
                  </button>
                </div>
                <label htmlFor="project-name">Project name</label>
                <input
                  id="project-name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Customer portal"
                  required
                  maxLength="120"
                />
                <label htmlFor="project-folder">
                  Local folder label <span className="optional">OPTIONAL</span>
                </label>
                <input
                  id="project-folder"
                  value={root}
                  onChange={(e) => setRoot(e.target.value)}
                  placeholder="e.g. customer-portal"
                />
                <div className="dialog-note">
                  The local agent scans the project and sends redacted source context to
                  the configured API by default. Environment files are excluded.
                </div>
                <div className="dialog-actions">
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="button button-primary"
                    disabled={busy || !name.trim()}
                  >
                    {busy ? 'Creating…' : 'Create project'}
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Slide-Up Confirmation Sheet */}
        <AnimatePresence>
          {confirmModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="modal-backdrop"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setConfirmModal(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={SPRING_SNAPPY}
                className="dialog"
                role="alertdialog"
                aria-modal="true"
              >
                <div className="dialog-top">
                  <div>
                    <div className="eyebrow">CONFIRM ACTION</div>
                    <h2>
                      {confirmModal.type === 'delete'
                        ? 'Delete project?'
                        : 'Rotate connection token?'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Close"
                    onClick={() => setConfirmModal(null)}
                  >
                    <Icons.Close size={14} />
                  </button>
                </div>
                <p className="dialog-desc">
                  {confirmModal.type === 'delete'
                    ? `This will permanently delete "${
                        active?.name || 'this project'
                      }" and all associated findings. This action cannot be undone.`
                    : 'Any local agent currently using the previous token will need to be updated with the newly generated token.'}
                </p>
                <div className="dialog-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setConfirmModal(null)}
                  >
                    Cancel
                  </button>
                  {confirmModal.type === 'delete' ? (
                    <button
                      type="button"
                      className="button button-danger-solid"
                      disabled={busy}
                      onClick={executeDeleteProject}
                    >
                      {busy ? 'Deleting…' : 'Delete project'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={busy}
                      onClick={executeRotateToken}
                    >
                      {busy ? 'Rotating…' : 'Rotate token'}
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Command Palette */}
        <AnimatePresence>
          {cmdOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="modal-backdrop"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setCmdOpen(false);
              }}
            >
              <motion.div
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={SPRING_SNAPPY}
                className="cmd-dialog"
                role="dialog"
                aria-label="Command palette"
              >
                <div className="cmd-input-row">
                  <Icons.Search size={15} />
                  <input
                    autoFocus
                    value={cmdQuery}
                    onChange={(e) => setCmdQuery(e.target.value)}
                    placeholder="Jump to project, finding, or action…"
                  />
                  <span className="kbd">Esc</span>
                </div>
                <div className="cmd-list">
                  {cmdResults.length ? (
                    cmdResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="cmd-item"
                        onClick={item.run}
                      >
                        <span className="cmd-item-left">
                          <Icons.ArrowRight size={12} />
                          <span>{item.label}</span>
                        </span>
                        <span className="kbd">{item.hint}</span>
                      </button>
                    ))
                  ) : (
                    <div
                      style={{
                        padding: '18px',
                        textAlign: 'center',
                        fontSize: 12,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      No matching commands or findings.
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toasts */}
        <div className="toast-stack" aria-live="polite">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="toast"
              >
                <Icons.Check size={13} />
                <span>{t.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

createRoot(document.getElementById('root')).render(<App />);
