import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  CircularProgress,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Snackbar,
  Switch,
  TextField,
  ThemeProvider,
  Typography,
  createTheme,
} from '@mui/material'
import {
  Add,
  ApartmentOutlined,
  AssignmentOutlined,
  BarChartOutlined,
  CheckCircleOutline,
  ChevronRight,
  Close,
  DarkModeOutlined,
  DescriptionOutlined,
  EditOutlined,
  FilePresentOutlined,
  FlagOutlined,
  ForumOutlined,
  LightModeOutlined,
  LogoutOutlined,
  NotificationsOutlined,
  Menu as MenuIcon,
  PeopleOutlined,
  Search,
  ShieldOutlined,
  SupportAgentOutlined,
  VisibilityOutlined,
} from '@mui/icons-material'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import LoginPage from './pages/LoginPage.jsx'
import AnnouncementsPage from './pages/AnnouncementsPage.jsx'
import HelpCenterPage from './pages/HelpCenterPage.jsx'
import ReportsPage from './pages/ReportsPage.jsx'
import CompliancePage from './pages/CompliancePage.jsx'
import MetricCard from './components/MetricCard.jsx'
import PageHeading from './components/PageHeading.jsx'
import TicketGrid from './components/TicketGrid.jsx'
import {
  apiCreateSubmission,
  apiDelete,
  apiGet,
  apiLogin,
  apiLogout,
  apiPatch,
  apiPost,
  apiRegister,
  apiResumeSession,
  apiSaveSubmission,
} from './api.js'

const routeInfo = {
  '/': { title: 'Dashboard', subtitle: 'A snapshot of what is happening across your campus.' },
  '/complaints': { title: 'Complaints', subtitle: 'Review concerns, follow progress, and close the loop.' },
  '/suggestions': { title: 'Suggestions', subtitle: 'Ideas from your community for a better campus.' },
  '/compliance': { title: 'Compliance reports', subtitle: 'Track safety, policy, and compliance reports.' },
  '/reports': { title: 'Analytics', subtitle: 'Explore submission trends and workload across campus.' },
  '/departments': { title: 'Departments', subtitle: 'Manage the teams responsible for campus requests.' },
  '/users': { title: 'Users', subtitle: 'Manage people and staff access to Campus.' },
  '/help': { title: 'Help center', subtitle: 'Guidance for managing submissions and getting support.' },
  '/announcements': { title: 'Announcements', subtitle: 'Updates and important notices for your campus team.' },
}

function readTheme() {
  try {
    return window.localStorage.getItem('campus-voice-theme') === 'dark' ? 'dark' : 'light'
  } catch (error) {
    console.error('Unable to load the theme preference.', error)
    return 'light'
  }
}

function routeType(path) {
  if (path === '/suggestions') return 'suggestion'
  if (path === '/compliance') return 'compliance'
  return 'complaint'
}

// One shared definition of what each group of statuses means.
const statusGroups = {
  resolved: ['Resolved', 'Implemented', 'Closed'],
  awaiting: ['Pending', 'Submitted', 'Under Review'],
  inProgress: ['In Progress', 'Under Investigation', 'In Implementation', 'Action Required'],
}
const statusOptions = {
  complaint: ['Pending', 'In Progress', 'Resolved'],
  suggestion: ['Submitted', 'Under Review', 'Accepted', 'Rejected', 'Forwarded', 'In Implementation', 'Implemented'],
  compliance: ['Submitted', 'Under Review', 'Under Investigation', 'Escalated', 'Action Required', 'Resolved', 'Closed'],
}

function App() {
  const [mode, setMode] = useState(readTheme)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [profile, setProfile] = useState({ name: '', email: '', role: 'Student' })
  const [profileDraft, setProfileDraft] = useState({ name: '', email: '' })
  const [profileOpen, setProfileOpen] = useState(false)
  const [tickets, setTickets] = useState([])
  const [departmentList, setDepartmentList] = useState([])
  const [departmentRecords, setDepartmentRecords] = useState([])
  const [categoryList, setCategoryList] = useState([])
  const [userList, setUserList] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [announcements, setAnnouncements] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [departmentFilter, setDepartmentFilter] = useState('All departments')
  const [createOpen, setCreateOpen] = useState(false)
  const [entityOpen, setEntityOpen] = useState(false)
  const [entityType, setEntityType] = useState('department')
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [notice, setNotice] = useState('')
  const [noticeSeverity, setNoticeSeverity] = useState('success')
  const [authMessage, setAuthMessage] = useState('')
  const [sessionLoading, setSessionLoading] = useState(true)
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const showNotice = (message, severity = 'success') => {
    setNoticeSeverity(severity)
    setNotice(message)
  }
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const theme = useMemo(() => createTheme({
    palette: { mode, primary: { main: '#5268e8' }, background: { default: mode === 'dark' ? '#111827' : '#f5f7fb', paper: mode === 'dark' ? '#1b2537' : '#fff' } },
    typography: { fontFamily: "'Open Sans', ui-sans-serif, system-ui, sans-serif", button: { textTransform: 'none', fontWeight: 600 } },
    shape: { borderRadius: 9 },
  }), [mode])
  const currentPath = routeInfo[location.pathname] ? location.pathname : '/'
  const page = currentPath === '/' && profile.role === 'Student'
    ? { ...routeInfo[currentPath], title: 'My applications' }
    : routeInfo[currentPath]
  const activeType = routeType(currentPath)

  useEffect(() => {
    try {
      window.localStorage.setItem('campus-voice-theme', mode)
    } catch (error) {
      console.error('Unable to save the theme preference.', error)
      showNotice('Your theme preference could not be saved.', 'warning')
    }
  }, [mode])

  const loadWorkspace = async (loggedInUser) => {
    setWorkspaceLoading(true)
    try {
    const requests = [
      apiGet('/submissions?per_page=100'),
      apiGet('/departments'),
      apiGet('/categories'),
      apiGet('/announcements'),
    ]
    const canManageUsers = loggedInUser.role === 'Administrator'
    const canViewAnalytics = ['Administrator', 'Management'].includes(loggedInUser.role)
    if (canManageUsers) requests.push(apiGet('/users'))
    if (canViewAnalytics) requests.push(apiGet('/analytics'))
    const results = await Promise.all(requests)
    const submissionResult = results[0]
    const departments = results[1]
    const categories = results[2]
    const announcementsResult = results[3]
    let resultIndex = 4
    const users = canManageUsers ? results[resultIndex++] : []
    const nextAnalytics = canViewAnalytics ? results[resultIndex] : null
    setTickets(submissionResult.items)
    setDepartmentRecords(departments)
    setDepartmentList(departments.map((department) => department.name))
    setCategoryList(categories)
    setAnnouncements(announcementsResult)
    setUserList(users)
    setAnalytics(nextAnalytics)
    } finally {
      setWorkspaceLoading(false)
    }
  }

  const refreshSubmissions = async () => {
    const result = await apiGet('/submissions?per_page=100')
    setTickets(result.items)
    if (['Administrator', 'Management'].includes(profile.role)) {
      setAnalytics(await apiGet('/analytics'))
    }
  }

  const viewTicket = async (ticket) => {
    try {
      setSelectedTicket(await apiGet(`/submissions/${ticket.id}`))
    } catch (error) {
      showNotice(error.message, 'error')
    }
  }

  useEffect(() => {
    let mounted = true
    apiResumeSession()
      .then(async (user) => {
        if (!mounted) return
        const nextProfile = { ...user }
        setProfile(nextProfile)
        setIsAuthenticated(true)
        try {
          await loadWorkspace(nextProfile)
        } catch (error) {
          if (mounted) showNotice(error.message, 'error')
        }
      })
      .catch((error) => {
        if (error.status !== 401 && mounted) setAuthMessage(error.message)
      })
      .finally(() => {
        if (mounted) setSessionLoading(false)
      })
    return () => { mounted = false }
  }, [])

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tickets.filter((ticket) => {
      const moduleMatch = currentPath === '/' || ticket.type === activeType
      const statusMatch = statusFilter === 'All statuses' || ticket.status === statusFilter
      const departmentMatch = departmentFilter === 'All departments' || ticket.department === departmentFilter
      const searchMatch = !query || [ticket.id, ticket.title, ticket.name, ticket.department, ticket.category].some((value) => value?.toLowerCase().includes(query))
      return moduleMatch && statusMatch && departmentMatch && searchMatch
    })
  }, [tickets, currentPath, activeType, statusFilter, departmentFilter, search])

  const updateTicket = async (updated) => {
    try {
      await apiSaveSubmission(updated.id, updated)
      await refreshSubmissions()
      setSelectedTicket(null)
      showNotice('Submission updated successfully.')
    } catch (error) {
      showNotice(error.message, 'error')
    }
  }
  const submitAppeal = async (id, reason) => {
    try {
      await apiPost(`/submissions/${id}/appeals`, { reason })
      await refreshSubmissions()
      setSelectedTicket(await apiGet(`/submissions/${id}`))
      showNotice('Your appeal has been submitted.')
    } catch (error) {
      showNotice(error.message, 'error')
      throw error
    }
  }
  const decideAppeal = async (id, status) => {
    try {
      await apiPatch(`/submissions/${id}/appeals`, { status })
      await refreshSubmissions()
      setSelectedTicket(await apiGet(`/submissions/${id}`))
      showNotice(`Appeal ${status.toLowerCase()}.`)
    } catch (error) {
      showNotice(error.message, 'error')
    }
  }
  const addTicket = async (ticket) => {
    try {
      const category = categoryList.find((item) => item.name === ticket.category && item.type === ticket.type)
      if (!category) throw new Error('Choose a category configured for this submission type.')
      await apiCreateSubmission({ ...ticket, categoryId: category.id })
      await refreshSubmissions()
      setCreateOpen(false)
      showNotice('Your submission has been added.')
    } catch (error) {
      showNotice(error.message, 'error')
      throw error
    }
  }
  const openEntityForm = (type) => { setEntityType(type); setEntityOpen(true) }
  const addEntity = async (entity) => {
    try {
      if (entityType === 'department') {
        const code = entity.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)
        await apiPost('/departments', { ...entity, code })
      } else {
        await apiPost('/users', entity)
      }
      await loadWorkspace(profile)
      setEntityOpen(false)
      showNotice(`${entityType === 'department' ? 'Department' : 'User'} added.`)
    } catch (error) {
      showNotice(error.message, 'error')
      throw error
    }
  }
  const handleLogin = async (email, password) => {
    try {
      const user = await apiLogin(email, password)
      const nextProfile = { ...user }
      setProfile(nextProfile)
      setIsAuthenticated(true)
      setAuthMessage('')
      try {
        await loadWorkspace(nextProfile)
      } catch (error) {
        showNotice(error.message, 'error')
      }
      return ''
    } catch (error) {
      if (isAuthenticated) showNotice(error.message, 'error')
      return error.message
    }
  }
  const handleRegister = async (account) => {
    try {
      const user = await apiRegister(account)
      const nextProfile = { ...user }
      setProfile(nextProfile)
      setIsAuthenticated(true)
      setAuthMessage('')
      try {
        await loadWorkspace(nextProfile)
      } catch (error) {
        showNotice(error.message, 'error')
      }
      return ''
    } catch (error) {
      return error.message
    }
  }
  const openProfile = () => {
    setProfileDraft({ name: profile.name, email: profile.email })
    setProfileOpen(true)
  }
  const saveProfile = async () => {
    try {
      const [firstName, ...lastParts] = profileDraft.name.trim().split(/\s+/)
      const updated = await apiPatch('/auth/me', { firstName, lastName: lastParts.join(' '), email: profileDraft.email.trim() })
      setProfile({ ...profile, ...updated })
      setProfileOpen(false)
      showNotice('Profile updated.')
    } catch (error) {
      showNotice(error.message, 'error')
    }
  }
  const setThemeMode = () => setMode((value) => value === 'light' ? 'dark' : 'light')
  const handleLogout = async () => {
    try {
      await apiLogout()
    } catch (error) {
      showNotice(error.message, 'error')
      return
    }
    setIsAuthenticated(false)
    setTickets([])
    setDepartmentList([])
    setDepartmentRecords([])
    setCategoryList([])
    setUserList([])
    setAnalytics(null)
    setAnnouncements([])
    setCreateOpen(false)
    setEntityOpen(false)
    setSelectedTicket(null)
    setSidebarOpen(false)
  }
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div className={`app-shell ${mode}`}>
        {isAuthenticated ? <>
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="brand">
            <div className="brand-mark"><ForumOutlined fontSize="small" /></div>
            <div className="brand-caption">Campus</div>
          </div>
          <div className="nav-label">Workspace</div>
          <nav className="nav-list" aria-label="Main navigation">
            <NavigationLink to="/" icon={<BarChartOutlined fontSize="small" />} label={profile.role === 'Student' ? 'My applications' : 'Dashboard'} onClick={() => setSidebarOpen(false)} />
            <NavigationLink to="/complaints" icon={<AssignmentOutlined fontSize="small" />} label="Complaints" count={tickets.filter((item) => item.type === 'complaint' && !statusGroups.resolved.includes(item.status)).length} onClick={() => setSidebarOpen(false)} />
            <NavigationLink to="/suggestions" icon={<ForumOutlined fontSize="small" />} label="Suggestions" onClick={() => setSidebarOpen(false)} />
            {profile.role === 'Administrator' && <NavigationLink to="/compliance" icon={<ShieldOutlined fontSize="small" />} label="Compliance reports" onClick={() => setSidebarOpen(false)} />}
            {profile.role === 'Administrator' && <NavigationLink to="/reports" icon={<BarChartOutlined fontSize="small" />} label="Analytics" onClick={() => setSidebarOpen(false)} />}
          </nav>
          {profile.role === 'Administrator' && <><div className="nav-label" style={{ marginTop: 28 }}>Manage</div>
          <nav className="nav-list" aria-label="Management navigation">
            <NavigationLink to="/departments" icon={<ApartmentOutlined fontSize="small" />} label="Departments" onClick={() => setSidebarOpen(false)} />
            <NavigationLink to="/users" icon={<PeopleOutlined fontSize="small" />} label="Users" onClick={() => setSidebarOpen(false)} />
          </nav></>}
          {profile.role !== 'Administrator' && <>
            <div className="nav-label" style={{ marginTop: 28 }}>Support</div>
            <nav className="nav-list" aria-label="Support navigation"><NavigationLink to="/help" icon={<SupportAgentOutlined fontSize="small" />} label="Help center" onClick={() => setSidebarOpen(false)} /></nav>
            <div className="sidebar-bottom">
              <div className="sidebar-help">
                <strong>Need a hand?</strong>
                <p>Our campus support team is here to help you.</p>
                <Link to="/help" style={{ display: 'block', marginBottom: 8, color: '#5268e8', fontSize: 11, fontWeight: 650, textDecoration: 'none' }}>Visit help center <ChevronRight sx={{ fontSize: 13, verticalAlign: 'middle' }} /></Link>
                <a href="mailto:support@campus.edu">Contact support <ChevronRight sx={{ fontSize: 13, verticalAlign: 'middle' }} /></a>
              </div>
            </div>
          </>}
        </aside>
        {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
        <div className="workspace">
          <header className="topbar">
            <div className="topbar-left">
              <IconButton className="mobile-menu" size="small" onClick={() => setSidebarOpen((open) => !open)} aria-label="Open navigation"><MenuIcon fontSize="small" /></IconButton>
              <div className="breadcrumb">Workspace <ChevronRight sx={{ fontSize: 14, verticalAlign: 'middle', mx: .5 }} /> <strong>{page.title}</strong></div>
            </div>
            <div className="topbar-actions">
              <TextField
                className="search-box"
                size="small"
                placeholder="Search submissions..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                inputProps={{ 'aria-label': 'Search tickets' }}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 17, color: 'text.secondary' }} /></InputAdornment> }}
              />
              <IconButton component={Link} to="/announcements" aria-label="Announcements" title="Announcements" size="small"><Badge color="error" variant="dot" invisible={!announcements.length}><NotificationsOutlined fontSize="small" /></Badge></IconButton>
              <IconButton aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`} size="small" onClick={setThemeMode}>{mode === 'light' ? <DarkModeOutlined fontSize="small" /> : <LightModeOutlined fontSize="small" />}</IconButton>
              <div className="profile">
                <Avatar sx={{ width: 34, height: 34, bgcolor: '#e9eaff', color: '#5268e8', fontSize: 11, fontWeight: 750 }}>{profile.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</Avatar>
                <div><div className="profile-name">{profile.name}</div><div className="profile-role">{profile.role}</div></div>
              </div>
              <IconButton aria-label="Edit profile" title="Edit profile" size="small" onClick={openProfile}><EditOutlined fontSize="small" /></IconButton>
              <IconButton aria-label="Log out" title="Log out" size="small" onClick={handleLogout}><LogoutOutlined fontSize="small" /></IconButton>
            </div>
          </header>
          <main className="main-content">
            {workspaceLoading ? <div className="workspace-loading"><CircularProgress size={28} /></div> : <Routes>
              <Route path="/" element={['Administrator', 'Management'].includes(profile.role)
                ? <Dashboard tickets={tickets} search={search} onView={viewTicket} onAdd={() => setCreateOpen(true)} name={profile.name} />
                : <StaffDashboard tickets={tickets} name={profile.name} userId={profile.id} role={profile.role} onView={viewTicket} onAdd={() => setCreateOpen(true)} />} />
              <Route path="/complaints" element={<TicketPage type="complaint" tickets={filteredTickets} departments={departmentList} statusFilter={statusFilter} departmentFilter={departmentFilter} setStatusFilter={setStatusFilter} setDepartmentFilter={setDepartmentFilter} onAdd={() => setCreateOpen(true)} onView={viewTicket} mode={mode} />} />
              <Route path="/suggestions" element={<TicketPage type="suggestion" tickets={filteredTickets} departments={departmentList} statusFilter={statusFilter} departmentFilter={departmentFilter} setStatusFilter={setStatusFilter} setDepartmentFilter={setDepartmentFilter} onAdd={() => setCreateOpen(true)} onView={viewTicket} mode={mode} />} />
              <Route path="/compliance" element={profile.role === 'Administrator' ? <CompliancePage tickets={filteredTickets} statusFilter={statusFilter} departmentFilter={departmentFilter} departments={departmentList} setStatusFilter={setStatusFilter} setDepartmentFilter={setDepartmentFilter} onAdd={() => setCreateOpen(true)} onView={viewTicket} /> : <AccessDenied page="Compliance reports" />} />
              <Route path="/reports" element={profile.role === 'Administrator' ? <ReportsPage tickets={tickets} departments={departmentList} analytics={analytics} onView={viewTicket} mode={mode} /> : <AccessDenied page="Analytics" />} />
              <Route path="/departments" element={profile.role === 'Administrator' ? <DirectoryPage title="Departments" description={page.subtitle} icon={<ApartmentOutlined />} entries={departmentRecords.map((department) => ({ name: department.name, count: Number(department.unresolved_count), manager: department.first_name ? `${department.first_name} ${department.last_name}` : 'Unassigned' }))} canAdd onAdd={() => openEntityForm('department')} /> : <AccessDenied page="Departments" />} />
              <Route path="/users" element={profile.role === 'Administrator' ? <DirectoryPage title="Users" description={page.subtitle} icon={<PeopleOutlined />} entries={userList} canAdd onAdd={() => openEntityForm('user')} users /> : <AccessDenied page="Users" />} />
              <Route path="/help" element={<HelpCenterPage onAdd={() => setCreateOpen(true)} />} />
              <Route path="/announcements" element={<AnnouncementsPage items={announcements} />} />
              <Route path="*" element={['Administrator', 'Management'].includes(profile.role)
                ? <Dashboard tickets={tickets} search={search} onView={viewTicket} onAdd={() => setCreateOpen(true)} name={profile.name} />
                : <StaffDashboard tickets={tickets} name={profile.name} userId={profile.id} role={profile.role} onView={viewTicket} onAdd={() => setCreateOpen(true)} />} />
            </Routes>}
          </main>
        </div>
        <TicketFormDialog open={createOpen} type={activeType} departments={departmentList} categories={categoryList} currentUser={profile} onClose={() => setCreateOpen(false)} onSave={addTicket} />
        <TicketDetailsDialog ticket={selectedTicket} currentUser={profile} staff={userList.filter((user) => user.role !== 'Student')} onClose={() => setSelectedTicket(null)} onUpdate={updateTicket} onAppeal={submitAppeal} onAppealDecision={decideAppeal} onDelete={async (id) => {
          try {
            await apiDelete(`/submissions/${id}`)
            await refreshSubmissions()
            setSelectedTicket(null)
            showNotice('Submission deleted.')
          } catch (error) {
            showNotice(error.message, 'error')
          }
        }} />
        <EntityDialog open={entityOpen} type={entityType} departments={departmentRecords} onClose={() => setEntityOpen(false)} onSave={addEntity} />
        <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>Edit profile</DialogTitle>
          <DialogContent sx={{ display: 'grid', gap: 2, pt: '10px !important' }}>
            <TextField autoFocus label="Name" value={profileDraft.name} onChange={(event) => setProfileDraft({ ...profileDraft, name: event.target.value })} required />
            <TextField label="Email address" type="email" value={profileDraft.email} onChange={(event) => setProfileDraft({ ...profileDraft, email: event.target.value })} required />
            <Typography variant="caption" color="text.secondary">Role: {profile.role}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setProfileOpen(false)}>Cancel</Button>
            <Button variant="contained" disabled={!profileDraft.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileDraft.email.trim())} onClick={saveProfile}>Save changes</Button>
          </DialogActions>
        </Dialog>
        <Snackbar open={Boolean(notice)} autoHideDuration={3800} onClose={() => setNotice('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
          <Alert onClose={() => setNotice('')} severity={noticeSeverity} variant="filled" sx={{ width: '100%' }}>{notice}</Alert>
        </Snackbar>
        </> : <LoginPage onLogin={handleLogin} onRegister={handleRegister} initialMessage={authMessage} loading={sessionLoading} />}
      </div>
    </ThemeProvider>
  )
}

function NavigationLink({ to, icon, label, count, onClick }) {
  return <NavLink end={to === '/'} to={to} onClick={onClick} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>{icon}<span>{label}</span>{count > 0 && <span className="nav-count">{count}</span>}</NavLink>
}

function AccessDenied({ page }) {
  return <>
    <PageHeading title={page} subtitle="This area is not available for your account role." />
    <div className="card empty-state">Contact an administrator if you need access.</div>
  </>
}

function Dashboard({ tickets, search, onView, onAdd, name }) {
  const query = search.trim().toLowerCase()
  const visibleTickets = query
    ? tickets.filter((ticket) => [ticket.id, ticket.title, ticket.name, ticket.department, ticket.category].some((value) => value?.toLowerCase().includes(query)))
    : tickets
  const unresolved = tickets.filter((ticket) => !statusGroups.resolved.includes(ticket.status)).length
  const resolved = tickets.filter((ticket) => statusGroups.resolved.includes(ticket.status)).length
  const highPriority = tickets.filter((ticket) => ticket.priority === 'High' && !statusGroups.resolved.includes(ticket.status)).length
  const recent = [...visibleTickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
  const statusStats = ['Pending', 'In Progress', 'Resolved'].map((status) => {
    const count = tickets.filter((ticket) => ticket.status === status).length
    return { status, count, percentage: tickets.length ? Math.round((count / tickets.length) * 100) : 0 }
  })
  return <>
    <PageHeading title={`Welcome, ${name}`} subtitle="Campus-wide performance and workload analytics." action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>New submission</Button>} />
    <div className="content-grid">
      <MetricCard label="Total submissions" value={tickets.length.toString().padStart(2, '0')} note="All time across campus" icon={<DescriptionOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="Needs attention" value={unresolved.toString().padStart(2, '0')} note="Open submissions" icon={<ForumOutlined fontSize="small" />} color="#e8a643" />
      <MetricCard label="High priority" value={highPriority.toString().padStart(2, '0')} note="Requires a timely response" icon={<FlagOutlined fontSize="small" />} color="#e86c7b" />
      <MetricCard label="Resolved submissions" value={resolved.toString().padStart(2, '0')} note="Closed with a resolution" icon={<CheckCircleOutline fontSize="small" />} color="#36b89a" />
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Recent activity</div><div className="card-subtitle">Latest from your campus</div></div><Button component={Link} to="/complaints" size="small" sx={{ fontSize: 10 }}>View all</Button></div>
        <div className="activity-list">{recent.map((ticket) => <div className="activity-item" key={ticket.id}><span className="activity-dot" style={{ background: ticket.priority === 'High' ? '#e86c7b' : '#5268e8' }} /><div className="activity-copy"><strong>{ticket.title}</strong><small>{ticket.department} · {timeAgo(ticket.createdAt)}</small></div><IconButton size="small" aria-label={`View ${ticket.title}`} onClick={() => onView(ticket)}><VisibilityOutlined sx={{ fontSize: 15 }} /></IconButton></div>)}</div>
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Status breakdown</div><div className="card-subtitle">Current share of all submissions</div></div></div>
        <div className="analytics-status-list">{statusStats.map((item) => <div className="analytics-status" key={item.status}>
          <div><strong>{item.status}</strong><span>{item.count} · {item.percentage}%</span></div>
          <div className="analytics-status-track"><span className={`status-${item.status.toLowerCase().replace(' ', '-')}`} style={{ width: `${item.percentage}%` }} /></div>
        </div>)}</div>
      </section>
      <section className="card full-card ticket-table-card">
        <div className="table-toolbar"><div><div className="table-title">Needs your attention</div><div className="card-subtitle">The latest open requests from your campus</div></div><Button component={Link} to="/complaints" size="small" endIcon={<ChevronRight sx={{ fontSize: 15 }} />}>All submissions</Button></div>
        <TicketGrid tickets={visibleTickets.filter((ticket) => !statusGroups.resolved.includes(ticket.status)).slice(0, 5)} onView={onView} />
      </section>
    </div>
  </>
}

function StaffDashboard({ tickets, name, userId, role, onView, onAdd }) {
  const personalView = role === 'Student'
  const departmentalView = role === 'Department Head'
  const assignedTickets = personalView || departmentalView
    ? tickets
    : tickets.filter((ticket) => ticket.assignedUserId === userId)
  const activeTickets = assignedTickets.filter((ticket) => !['Resolved', 'Implemented', 'Closed'].includes(ticket.status))
  const pendingTickets = assignedTickets.filter((ticket) => ['Pending', 'Submitted', 'Under Review'].includes(ticket.status))
  const inProgressTickets = assignedTickets.filter((ticket) => ['In Progress', 'Under Investigation', 'In Implementation', 'Action Required'].includes(ticket.status))
  const nextTicket = [...activeTickets].sort((a, b) => (a.priority === 'High' ? -1 : 0) - (b.priority === 'High' ? -1 : 0))[0]
  return <>
    <PageHeading title={personalView ? `Your submissions, ${name}` : departmentalView ? `Department work, ${name}` : `Your work, ${name}`} subtitle={personalView ? 'Track the progress of the submissions you have sent.' : departmentalView ? 'Monitor the submissions routed to your department.' : 'A focused view of the submissions assigned to you.'} action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>New submission</Button>} />
    <div className="content-grid">
      <MetricCard label={personalView ? 'Your submissions' : departmentalView ? 'Department submissions' : 'Assigned to you'} value={assignedTickets.length.toString().padStart(2, '0')} note={personalView ? 'All your submissions' : departmentalView ? 'All department submissions' : 'All assigned submissions'} icon={<AssignmentOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="In progress" value={inProgressTickets.length.toString().padStart(2, '0')} note="Currently being handled" icon={<SupportAgentOutlined fontSize="small" />} color="#36b89a" />
      <MetricCard label="Waiting to start" value={pendingTickets.length.toString().padStart(2, '0')} note="Pending your review" icon={<FlagOutlined fontSize="small" />} color="#e8a643" />
      <section className="card half-card staff-focus">
        <div className="card-heading"><div><div className="card-title">Priority focus</div><div className="card-subtitle">Your next item to review</div></div></div>
        {nextTicket
          ? <button className="staff-focus-item" onClick={() => onView(nextTicket)}><span className={`priority priority-${nextTicket.priority.toLowerCase()}`}>{nextTicket.priority} priority</span><strong>{nextTicket.title}</strong><small>{nextTicket.id} · {nextTicket.status}</small></button>
          : <div className="empty-state">{personalView ? assignedTickets.length ? 'No open submissions to prioritize.' : 'You have no submissions yet.' : 'You have no open assignments.'}</div>}
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Your workflow</div><div className="card-subtitle">A quick reminder for each item</div></div></div>
        <div className="staff-workflow"><strong>1. Review</strong><span>Check the submission details and priority.</span><strong>2. Update</strong><span>Record progress and keep the requester informed.</span><strong>3. Resolve</strong><span>Close the item once the issue is addressed.</span></div>
      </section>
      <section className="card full-card ticket-table-card">
        <div className="table-toolbar"><div><div className="table-title">{personalView ? 'Your submissions' : departmentalView ? 'Department submissions' : 'Your assignments'}</div><div className="card-subtitle">{personalView ? 'Visible only to your account' : departmentalView ? 'Visible to your department head role' : 'Only submissions assigned to your profile'}</div></div></div>
        <TicketGrid tickets={assignedTickets} onView={onView} />
      </section>
    </div>
  </>
}

function timeAgo(value) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000))
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

function TicketPage({ type, tickets, departments, statusFilter, departmentFilter, setStatusFilter, setDepartmentFilter, onAdd, onView, mode }) {
  const chartStroke = mode === 'dark' ? '#2a364b' : '#edf0f5'
  const chartTick = mode === 'dark' ? '#9aa8be' : '#8a96aa'
  const info = {
    complaint: { title: 'Complaints', subtitle: 'Review concerns, follow progress, and close the loop.', icon: <AssignmentOutlined /> },
    suggestion: { title: 'Suggestions', subtitle: 'Ideas from your community for a better campus.', icon: <ForumOutlined /> },
    compliance: { title: 'Compliance reports', subtitle: 'Track safety, policy, and compliance reports.', icon: <ShieldOutlined /> },
  }[type]
  const matchingTickets = tickets.filter((ticket) => ticket.type === type)
  const weeklySubmissions = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))
    const dayTickets = matchingTickets.filter((ticket) => new Date(ticket.createdAt).toDateString() === date.toDateString())
    return {
      day: date.toLocaleDateString('en', { weekday: 'short' }),
      complaints: dayTickets.filter((ticket) => ticket.type === 'complaint').length,
      suggestions: dayTickets.filter((ticket) => ticket.type === 'suggestion').length,
      compliance: dayTickets.filter((ticket) => ticket.type === 'compliance').length,
    }
  })
  return <>
    <PageHeading title={info.title} subtitle={info.subtitle} action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>Add new</Button>} />
    <div className="content-grid">
      <MetricCard label="Total submissions" value={matchingTickets.length.toString().padStart(2, '0')} note="In this section" icon={info.icon} color="#5268e8" />
      <MetricCard label="Awaiting review" value={matchingTickets.filter((item) => statusGroups.awaiting.includes(item.status)).length.toString().padStart(2, '0')} note="New submissions" icon={<ForumOutlined fontSize="small" />} color="#e8a643" />
      <MetricCard label="In progress" value={matchingTickets.filter((item) => statusGroups.inProgress.includes(item.status)).length.toString().padStart(2, '0')} note="Being handled by staff" icon={<SupportAgentOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="Resolved" value={matchingTickets.filter((item) => statusGroups.resolved.includes(item.status)).length.toString().padStart(2, '0')} note="Closed submissions" icon={<CheckCircleOutline fontSize="small" />} color="#36b89a" />
      <section className="card full-card ticket-table-card">
        <div className="table-toolbar"><div><div className="table-title">All {info.title.toLowerCase()}</div><div className="card-subtitle">{matchingTickets.length} submissions in this section</div></div>
          <div className="filter-row">
            <FormControl size="small" sx={{ minWidth: 130 }}><Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">{['All statuses', ...statusOptions[type]].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
            <FormControl size="small" sx={{ minWidth: 145 }}><Select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} aria-label="Filter by department">{['All departments', ...departments].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
          </div>
        </div>
        <TicketGrid tickets={matchingTickets} onView={onView} />
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Weekly submissions</div><div className="card-subtitle">Visible submissions received over the last 7 days</div></div></div>
        <div className="chart-wrap compact"><ResponsiveContainer width="100%" height="100%"><AreaChart data={weeklySubmissions} margin={{ top: 7, right: 2, left: -22, bottom: 0 }}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke={chartStroke} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: chartTick }} /><Tooltip /><Area type="monotone" dataKey="complaints" stroke="#5268e8" fill="#5268e818" /><Area type="monotone" dataKey="suggestions" stroke="#36b89a" fill="transparent" /><Area type="monotone" dataKey="compliance" stroke="#e8a643" fill="transparent" /></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Department distribution</div><div className="card-subtitle">Submissions by responsible team</div></div></div>
        <div className="activity-list">{departments.map((department) => {
          const count = matchingTickets.filter((ticket) => ticket.department === department).length
          if (!count) return null
          return <div className="activity-item" key={department}><span className="activity-dot" /><div className="activity-copy"><strong>{department}</strong><small>{count} submission{count === 1 ? '' : 's'}</small></div><span className="status-chip status-in-progress">{Math.round(count / Math.max(matchingTickets.length, 1) * 100)}%</span></div>
        })}</div>
      </section>
    </div>
  </>
}

function TicketFormDialog({ open, type, departments, categories, currentUser, onClose, onSave }) {
  const [form, setForm] = useState({ title: '', name: '', email: '', phone: '', department: '', category: '', priority: 'Medium', description: '', location: '', occurredAt: '', confidential: false, anonymous: false })
  const [attachment, setAttachment] = useState(null)
  const [errors, setErrors] = useState({})
  const [fileError, setFileError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const labels = { complaint: 'Complaint', suggestion: 'Suggestion', compliance: 'Compliance report' }
  useEffect(() => {
    if (open) {
      setForm({ title: '', name: currentUser.name || '', email: currentUser.email || '', phone: '', department: '', category: '', priority: 'Medium', description: '', location: '', occurredAt: '', confidential: false, anonymous: false })
      setAttachment(null)
      setErrors({})
      setFileError('')
      setSubmitError('')
    }
  }, [open, type, currentUser.email, currentUser.name])
  const change = (field) => (event) => setForm((value) => ({ ...value, [field]: event.target.value }))
  const handleFile = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const accepted = ['image/jpeg', 'image/png', 'application/pdf']
    if (!accepted.includes(file.type)) { setFileError('Please choose a PNG, JPG, or PDF file.'); event.target.value = ''; return }
    if (file.size > 5 * 1024 * 1024) { setFileError('The attachment must be 5 MB or smaller.'); event.target.value = ''; return }
    setFileError('')
    const reader = new FileReader()
    reader.onload = () => setAttachment({ name: file.name, type: file.type, size: file.size, preview: reader.result, file })
    reader.onerror = () => setFileError('The selected file could not be read. Please try another file.')
    reader.readAsDataURL(file)
  }
  const submit = async () => {
    setSubmitError('')
    const nextErrors = {}
    if (!form.title.trim()) nextErrors.title = 'Subject is required.'
    if (!form.name.trim()) nextErrors.name = 'Your name is required.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = 'Enter a valid email address.'
    const digits = form.phone.replace(/\D/g, '')
    if (!/^[+]?[\d\s()-]+$/.test(form.phone) || digits.length < 7 || digits.length > 15) nextErrors.phone = 'Enter a valid phone number (7–15 digits).'
    if (!form.department) nextErrors.department = 'Choose a department.'
    if (!form.category) nextErrors.category = 'Choose a category.'
    if (form.description.trim().length < 10) nextErrors.description = 'Please provide at least 10 characters.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length || fileError) return
    setSubmitting(true)
    try {
      await onSave({ ...form, type, attachment })
    } catch (error) {
      setSubmitError(error.message)
    } finally {
      setSubmitting(false)
    }
  }
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
    <DialogTitle sx={{ pr: 7, fontWeight: 730 }}>{labels[type]}<Typography variant="body2" color="text.secondary" sx={{ fontSize: 12, mt: .5 }}>Share the details and we’ll make sure it reaches the right team.</Typography><IconButton onClick={onClose} sx={{ position: 'absolute', right: 14, top: 14 }} aria-label="Close"><Close fontSize="small" /></IconButton></DialogTitle>
    <DialogContent dividers>
      <div className="form-grid">
        <TextField label="Subject" value={form.title} onChange={change('title')} error={Boolean(errors.title)} helperText={errors.title} required fullWidth />
        <TextField label="Your name" value={form.name} onChange={change('name')} error={Boolean(errors.name)} helperText={errors.name} required fullWidth disabled={currentUser.role === 'Student'} />
        <TextField label="Email address" type="email" value={form.email} onChange={change('email')} error={Boolean(errors.email)} helperText={errors.email} required fullWidth disabled={currentUser.role === 'Student'} />
        <TextField label="Phone number" value={form.phone} onChange={change('phone')} error={Boolean(errors.phone)} helperText={errors.phone} required fullWidth />
        <FormControl fullWidth required error={Boolean(errors.department)}><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Department</Typography><Select displayEmpty value={form.department} onChange={change('department')}><MenuItem value="" disabled>Select a department</MenuItem>{departments.map((department) => <MenuItem key={department} value={department}>{department}</MenuItem>)}</Select>{errors.department && <Typography variant="caption" color="error">{errors.department}</Typography>}</FormControl>
        <FormControl fullWidth required error={Boolean(errors.category)}><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Category</Typography><Select displayEmpty value={form.category} onChange={change('category')}><MenuItem value="" disabled>Select a category</MenuItem>{categories.filter((category) => category.type === type).map((category) => <MenuItem key={category.id} value={category.name}>{category.name}</MenuItem>)}</Select>{errors.category && <Typography variant="caption" color="error">{errors.category}</Typography>}</FormControl>
        <FormControl fullWidth><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Priority</Typography><Select value={form.priority} onChange={change('priority')}>{['Low', 'Medium', 'High'].map((item) => <MenuItem key={item} value={item}>{item}</MenuItem>)}</Select></FormControl>
        <TextField label="Location (optional)" value={form.location} onChange={change('location')} fullWidth />
        <TextField label="Date of occurrence (optional)" type="date" value={form.occurredAt} onChange={change('occurredAt')} InputLabelProps={{ shrink: true }} fullWidth />
        <TextField className="form-wide" label="Description" value={form.description} onChange={change('description')} error={Boolean(errors.description)} helperText={errors.description || 'Include enough detail to help us understand the issue.'} required multiline minRows={3} fullWidth />
        <div className="form-wide">
          {type === 'compliance' && <div><FormControlLabel control={<Switch size="small" checked={form.confidential} onChange={(event) => setForm((value) => ({ ...value, confidential: event.target.checked }))} />} label="Keep this report confidential" /><FormControlLabel control={<Switch size="small" checked={form.anonymous} onChange={(event) => setForm((value) => ({ ...value, anonymous: event.target.checked, confidential: event.target.checked || value.confidential }))} />} label="Submit without identifying me" /></div>}
          <Button component="label" variant="outlined" startIcon={<FilePresentOutlined />} size="small">Attach a file <input hidden type="file" accept=".png,.jpg,.jpeg,.pdf,application/pdf,image/png,image/jpeg" onChange={handleFile} /></Button>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>PNG, JPG, or PDF · up to 5 MB</Typography>
          {attachment && <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>{attachment.name} · {(attachment.size / 1024 / 1024).toFixed(2)} MB <Button size="small" onClick={() => { setAttachment(null); setFileError('') }}>Remove</Button></Typography>}
          {fileError && <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>{fileError}</Typography>}
        </div>
        {submitError && <Typography className="form-wide login-error" role="alert">{submitError}</Typography>}
      </div>
    </DialogContent>
    <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={onClose} color="inherit">Cancel</Button><Button variant="contained" onClick={submit} disabled={submitting}>{submitting ? 'Submitting…' : `Submit ${labels[type].toLowerCase()}`}</Button></DialogActions>
  </Dialog>
}

function TicketDetailsDialog({ ticket, staff, currentUser, onClose, onUpdate, onAppeal, onAppealDecision, onDelete }) {
  const [status, setStatus] = useState('Pending')
  const [priority, setPriority] = useState('Medium')
  const [assignedUserId, setAssignedUserId] = useState('')
  const [escalated, setEscalated] = useState(false)
  const [resolution, setResolution] = useState('')
  const [reopenReason, setReopenReason] = useState('')
  const [priorityReason, setPriorityReason] = useState('')
  const [feedback, setFeedback] = useState('')
  const [escalationLevel, setEscalationLevel] = useState('Department')
  const [escalationReason, setEscalationReason] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [appealReason, setAppealReason] = useState('')
  const [appealError, setAppealError] = useState('')
  const [appealSubmitting, setAppealSubmitting] = useState(false)
  useEffect(() => {
    if (ticket) {
      setStatus(ticket.status)
      setPriority(ticket.priority || 'Medium')
      setAssignedUserId(ticket.assignedUserId || '')
      setEscalated(Boolean(ticket.escalated))
      setResolution('')
      setReopenReason('')
      setPriorityReason('')
      setFeedback('')
      setEscalationReason('')
      setConfirmDelete(false)
      setAppealReason('')
      setAppealError('')
    }
  }, [ticket])
  if (!ticket) return null
  const managementRole = ['Administrator', 'Management'].includes(currentUser.role)
  const canAssign = ['Administrator', 'Management', 'Department Head'].includes(currentUser.role)
  const canUpdate = managementRole || currentUser.role === 'Department Head' || ticket.assignedUserId === currentUser.id
  const canEscalate = ['Administrator', 'Management', 'Department Head'].includes(currentUser.role)
  const canAppeal = currentUser.role === 'Student'
    && ticket.email?.toLowerCase() === currentUser.email?.toLowerCase()
    && ['complaint', 'suggestion'].includes(ticket.type)
    && ['Resolved', 'Rejected', 'Implemented', 'Closed'].includes(ticket.status)
    && !ticket.appeals?.length
  const statuses = {
    complaint: ['Pending', 'In Progress', 'Resolved'],
    suggestion: ['Submitted', 'Under Review', 'Accepted', 'Rejected', 'Forwarded', 'In Implementation', 'Implemented'],
    compliance: ['Submitted', 'Under Review', 'Under Investigation', 'Escalated', 'Action Required', 'Resolved', 'Closed'],
  }[ticket.type]
  const needsResolution = canUpdate && statusGroups.resolved.includes(status)
  const needsReason = (ticket.status === 'Resolved' && status === 'In Progress') || (ticket.type === 'suggestion' && status === 'Rejected')
  const missingRequired = (needsResolution && !resolution.trim())
    || (needsReason && !reopenReason.trim())
    || (priority !== ticket.priority && !priorityReason.trim())
    || (escalated && !ticket.escalated && !escalationReason.trim())
  const save = () => onUpdate({
    ...ticket, status, priority, assignedUserId, escalated, resolution, reopenReason,
    priorityReason, feedback, escalationLevel, escalationReason,
  })
  const appeal = async () => {
    setAppealError('')
    if (appealReason.trim().length < 10) {
      setAppealError('Please explain your appeal in at least 10 characters.')
      return
    }
    setAppealSubmitting(true)
    try {
      await onAppeal(ticket.id, appealReason)
      setAppealReason('')
    } catch (error) {
      setAppealError(error.message)
    } finally {
      setAppealSubmitting(false)
    }
  }
  return <>
    <Dialog open={Boolean(ticket)} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ pr: 7, fontWeight: 730 }}>{ticket.title}<Typography variant="body2" color="text.secondary" sx={{ fontSize: 11, mt: .5 }}>{ticket.id} · Submitted {new Date(ticket.createdAt).toLocaleDateString()}</Typography><IconButton onClick={onClose} sx={{ position: 'absolute', right: 14, top: 14 }} aria-label="Close"><Close fontSize="small" /></IconButton></DialogTitle>
      <DialogContent dividers>
        <div className="detail-grid">
          <div className="detail-item"><label>Submitted by</label><strong>{ticket.anonymous ? 'Anonymous reporter' : ticket.name}</strong></div>
          <div className="detail-item"><label>Email / phone</label><strong>{ticket.anonymous ? 'Withheld' : `${ticket.email || ''} · ${ticket.phone || ''}`}</strong></div>
          <div className="detail-item"><label>Department</label><strong>{ticket.department}</strong></div>
          <div className="detail-item"><label>Category / priority</label><strong>{ticket.category} · <span className={`priority priority-${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></strong></div>
          {ticket.occurredAt && <div className="detail-item"><label>Date of occurrence</label><strong>{new Date(ticket.occurredAt).toLocaleDateString()}</strong></div>}
          {(ticket.confidential || ticket.anonymous) && <div className="detail-item"><label>Privacy</label><strong className="status-chip status-in-progress">{ticket.anonymous ? 'Anonymous' : 'Confidential'}</strong></div>}
        </div>
        <div className="detail-description">{ticket.description}</div>
        {(ticket.attachments || []).map((attachment) => <div key={attachment.id} style={{ marginTop: 16 }}><Typography variant="caption" color="text.secondary">ATTACHMENT · {attachment.name}</Typography>{attachment.type === 'application/pdf' ? <iframe title={`Attached PDF: ${attachment.name}`} src={attachment.url} style={{ width: '100%', height: 300, border: '1px solid var(--app-line)', borderRadius: 8, marginTop: 8 }} /> : <img className="attachment-preview" src={attachment.url} alt={attachment.name} />}</div>)}
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2" sx={{ fontSize: 12, mb: 1 }}>Resolution history</Typography>
        <div className="timeline">{(ticket.history || []).map((item, index) => <div key={`${item}-${index}`} className="timeline-entry">{item}</div>)}</div>
        {(ticket.appeals || []).map((item, index) => <div className="detail-description" key={`${item.submittedAt}-${index}`}>
          <strong>Appeal · {item.status}</strong><br />{item.reason}
          {currentUser.role === 'Administrator' && item.status === 'Pending' && <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <Button size="small" variant="contained" onClick={() => onAppealDecision(ticket.id, 'Accepted')}>Accept appeal</Button>
            <Button size="small" color="inherit" onClick={() => onAppealDecision(ticket.id, 'Rejected')}>Decline appeal</Button>
          </div>}
        </div>)}
        {canAppeal && <div style={{ marginTop: 16 }}>
          <Typography variant="subtitle2" sx={{ fontSize: 12, mb: 1 }}>Appeal this decision</Typography>
          <TextField label="Why are you appealing? (at least 10 characters)" value={appealReason} onChange={(event) => { setAppealReason(event.target.value); setAppealError('') }} error={Boolean(appealError)} helperText={appealError} multiline minRows={2} fullWidth />
        </div>}
        <Divider sx={{ my: 2 }} />
        <div className="detail-grid">
          <FormControl size="small" fullWidth disabled={!canUpdate}><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Status</Typography><Select value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
          {ticket.type === 'complaint' && <FormControl size="small" fullWidth disabled={!managementRole}><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Priority</Typography><Select value={priority} onChange={(event) => setPriority(event.target.value)}>{['Low', 'Medium', 'High', 'Critical'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>}
          {canAssign && <FormControl size="small" fullWidth><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Assign staff member</Typography><Select displayEmpty value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)}><MenuItem value="">Unassigned</MenuItem>{staff.map((user) => <MenuItem key={user.id} value={user.id}>{user.name}</MenuItem>)}</Select></FormControl>}
        </div>
        {status === 'Resolved' || status === 'Implemented' || status === 'Closed'
          ? canUpdate
            ? <TextField label="Resolution details (required)" value={resolution} onChange={(event) => setResolution(event.target.value)} multiline minRows={2} fullWidth sx={{ mt: 2 }} />
            : ticket.resolution && <div className="detail-description" style={{ marginTop: 16 }}><strong>Resolution</strong><br />{ticket.resolution}</div>
          : null}
        {ticket.status === 'Resolved' && status === 'In Progress' && <TextField label="Reason for reopening (required)" value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} multiline minRows={2} fullWidth sx={{ mt: 2 }} />}
        {ticket.type === 'suggestion' && status === 'Rejected' && <TextField label="Reason for rejection (required)" value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} multiline minRows={2} fullWidth sx={{ mt: 2 }} />}
        {priority !== ticket.priority && <TextField label="Reason for priority change (required)" value={priorityReason} onChange={(event) => setPriorityReason(event.target.value)} fullWidth sx={{ mt: 2 }} />}
        {ticket.type === 'suggestion' && <TextField label="Management feedback" value={feedback} onChange={(event) => setFeedback(event.target.value)} multiline minRows={2} fullWidth sx={{ mt: 2 }} />}
        {canEscalate && <FormControlLabel sx={{ mt: 1 }} control={<Switch size="small" checked={escalated} disabled={Boolean(ticket.escalated)} onChange={(event) => setEscalated(event.target.checked)} />} label={<Typography variant="body2" sx={{ fontSize: 12 }}>Escalate for urgent review</Typography>} />}
        {escalated && !ticket.escalated && <div className="detail-grid">
          <FormControl fullWidth><Typography variant="caption" sx={{ mb: .7, color: 'text.secondary' }}>Escalation level</Typography><Select value={escalationLevel} onChange={(event) => setEscalationLevel(event.target.value)}>{['Department', 'College Management', 'Institutional Management'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
          <TextField label="Escalation reason (required)" value={escalationReason} onChange={(event) => setEscalationReason(event.target.value)} multiline minRows={2} fullWidth />
        </div>}
        {missingRequired && <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>Fill in the required details above before saving.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>{currentUser.role === 'Administrator' && <Button color="error" onClick={() => setConfirmDelete(true)}>Delete submission</Button>}<div><Button onClick={onClose} color="inherit" sx={{ mr: 1 }}>{canUpdate ? 'Cancel' : 'Close'}</Button>{canUpdate && <Button variant="contained" onClick={save} disabled={missingRequired}>Save changes</Button>}{canAppeal && <Button variant="contained" onClick={appeal} disabled={appealSubmitting}>{appealSubmitting ? 'Submitting…' : 'Submit appeal'}</Button>}</div></DialogActions>
    </Dialog>
    <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 720 }}>Delete this submission?</DialogTitle><DialogContent><Typography variant="body2" color="text.secondary">This will remove “{ticket.title}” from the workspace. The record stays in the database for auditing.</Typography></DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={() => setConfirmDelete(false)} color="inherit">Keep ticket</Button><Button variant="contained" color="error" onClick={() => onDelete(ticket.id)}>Delete</Button></DialogActions>
    </Dialog>
  </>
}

function DirectoryPage({ title, description, icon, entries, onAdd, canAdd = true, users = false }) {
  return <>
    <PageHeading title={title} subtitle={description} action={canAdd && <Button variant="contained" startIcon={<Add />} onClick={onAdd}>Add new</Button>} />
    {entries.length ? <div className="entity-grid">{entries.map((entry) => <div className="card entity-card" key={users ? entry.email : entry.name}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 13 }}><Avatar sx={{ width: 35, height: 35, bgcolor: '#eef0ff', color: '#5268e8' }}>{users ? entry.name.split(' ').map((part) => part[0]).slice(0, 2).join('') : icon}</Avatar><div><h3>{entry.name}</h3><p style={{ margin: '4px 0 0' }}>{users ? entry.role : `${entry.count} open submissions`}</p></div></div>
      <Divider sx={{ mb: 1.3 }} /><div className="entity-meta">{users ? entry.email : `Team contact · ${entry.manager}`}</div>
    </div>)}</div> : <div className="card empty-state">No {title.toLowerCase()} yet. Add one to get started.</div>}
  </>
}

function EntityDialog({ open, type, departments, onClose, onSave }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('Staff')
  const [departmentId, setDepartmentId] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { if (open) { setName(''); setEmail(''); setPassword(''); setRole('Staff'); setDepartmentId(''); setError('') } }, [open, type])
  const submit = async () => {
    if (!name.trim()) { setError('Name is required.'); return }
    if (type === 'user' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Enter a valid email address.'); return }
    if (type === 'user' && password.length < 10) { setError('Use a temporary password with at least 10 characters.'); return }
    if (type === 'user' && role === 'Department Head' && !departmentId) { setError('Choose a department for this department head.'); return }
    try {
      await onSave(type === 'user'
        ? { name: name.trim(), email: email.trim(), password, role, departmentId: departmentId || null }
        : { name: name.trim() })
    } catch (saveError) {
      setError(saveError.message)
    }
  }
  return <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
    <DialogTitle sx={{ fontWeight: 730 }}>Add {type}</DialogTitle>
    <DialogContent sx={{ display: 'grid', gap: 2, pt: '10px !important' }}>
      <TextField label={type === 'user' ? 'Full name' : 'Department name'} value={name} onChange={(event) => setName(event.target.value)} error={Boolean(error && !name.trim())} fullWidth />
      {type === 'user' && <>
        <TextField label="Email address" value={email} onChange={(event) => setEmail(event.target.value)} error={Boolean(error && email)} fullWidth />
        <TextField label="Temporary password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} helperText="At least 10 characters" fullWidth />
        <FormControl fullWidth><Typography variant="caption" color="text.secondary" sx={{ mb: .7 }}>Role</Typography><Select value={role} onChange={(event) => setRole(event.target.value)}>{['Staff', 'Student', 'Department Head', 'Management', 'Administrator'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
        {role === 'Department Head' && <FormControl fullWidth><Typography variant="caption" color="text.secondary" sx={{ mb: .7 }}>Department</Typography><Select displayEmpty value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><MenuItem value="" disabled>Select department</MenuItem>{departments.map((department) => <MenuItem key={department.id} value={department.id}>{department.name}</MenuItem>)}</Select></FormControl>}
      </>}
      {error && <Typography variant="caption" color="error">{error}</Typography>}
    </DialogContent>
    <DialogActions sx={{ px: 3, py: 2 }}><Button onClick={onClose} color="inherit">Cancel</Button><Button onClick={submit} variant="contained">Add {type}</Button></DialogActions>
  </Dialog>
}

export default App
