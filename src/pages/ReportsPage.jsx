import { CheckCircleOutline, DescriptionOutlined, ForumOutlined, SupportAgentOutlined } from '@mui/icons-material'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import MetricCard from '../components/MetricCard.jsx'
import PageHeading from '../components/PageHeading.jsx'
import TicketGrid from '../components/TicketGrid.jsx'

export default function ReportsPage({ tickets, analytics, onView, mode }) {
  const chartGridColor = mode === 'dark' ? '#2a364b' : '#edf0f5'
  const chartTick = mode === 'dark' ? '#9aa8be' : '#8a96aa'

  // Every number comes from the PHP analytics endpoint - no duplicate calculation here.
  const data = analytics || {}
  const summary = data.summary || {}
  const byStatus = data.byStatus || []
  const byType = data.byType || []
  const byDepartment = data.byDepartment || []
  const trends = data.trends || []

  const totalSubmissions = Number(summary.total ?? tickets.length)
  const resolved = Number(summary.resolved ?? 0)
  const resolutionRate = totalSubmissions ? `${Math.round(resolved / totalSubmissions * 100)}%` : '0%'
  const statusData = byStatus.map((item) => ({ name: item.name, value: Number(item.value) }))
  const typeData = byType.map((item) => ({
    name: item.name === 'complaint' ? 'Complaints' : item.name === 'suggestion' ? 'Suggestions' : 'Compliance',
    value: Number(item.value),
    color: item.name === 'complaint' ? '#5268e8' : item.name === 'suggestion' ? '#36b89a' : '#e8a643',
  }))
  const departmentData = byDepartment.map((item) => ({ name: item.name, submissions: Number(item.submissions) }))
  const submissionTrends = trends.slice(-7).map((item) => ({
    day: new Date(`${item.date}T00:00:00`).toLocaleDateString('en', { weekday: 'short' }),
    complaints: Number(item.complaints),
    suggestions: Number(item.suggestions),
    compliance: Number(item.compliance),
  }))

  return <>
    <PageHeading title="Analytics" subtitle="Explore submission trends and workload across campus." />
    <div className="content-grid">
      <MetricCard label="Total submissions" value={totalSubmissions.toString()} note="Across all categories" icon={<DescriptionOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="Awaiting review" value={Number(summary?.awaiting_review ?? statusData[0].value).toString()} note="Pending submissions" icon={<ForumOutlined fontSize="small" />} color="#e8a643" />
      <MetricCard label="In progress" value={Number(summary?.in_progress ?? statusData[1].value).toString()} note="Being handled by staff" icon={<SupportAgentOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="Resolution rate" value={resolutionRate} note="Of all submissions" icon={<CheckCircleOutline fontSize="small" />} color="#36b89a" />
      <section className="card full-card">
        <div className="card-heading"><div><div className="card-title">Submission trends</div><div className="card-subtitle">Actual submissions over the last 7 days</div></div><div className="legend"><span><i style={{ background: '#5268e8' }} />Complaints</span><span><i style={{ background: '#36b89a' }} />Suggestions</span><span><i style={{ background: '#e8a643' }} />Compliance</span></div></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={submissionTrends} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}><defs><linearGradient id="complaintFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5268e8" stopOpacity={.2} /><stop offset="100%" stopColor="#5268e8" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke={chartGridColor} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><Tooltip /><Area type="monotone" dataKey="complaints" stroke="#5268e8" strokeWidth={2.5} fill="url(#complaintFill)" /><Area type="monotone" dataKey="suggestions" stroke="#36b89a" strokeWidth={2} fill="transparent" /><Area type="monotone" dataKey="compliance" stroke="#e8a643" strokeWidth={2} fill="transparent" /></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Submissions by type</div><div className="card-subtitle">Distribution across all categories</div></div></div>
        {typeData.length ? <div className="chart-wrap compact"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={typeData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={4} stroke="none">{typeData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div> : <div className="empty-state">No submissions to report yet.</div>}
        {typeData.length > 0 && <div className="activity-list">{typeData.map((item) => <div className="activity-item" key={item.name}><span className="activity-dot" style={{ background: item.color }} /><div className="activity-copy"><strong>{item.name}</strong></div><span className="entity-meta">{item.value}</span></div>)}</div>}
      </section>
      <section className="card half-card">
        <div className="card-heading"><div><div className="card-title">Status overview</div><div className="card-subtitle">Current progress of submissions</div></div></div>
        {totalSubmissions ? <div className="chart-wrap compact"><ResponsiveContainer width="100%" height="100%"><BarChart data={statusData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke={chartGridColor} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: chartTick }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><Tooltip /><Bar dataKey="value" name="Submissions" fill="#5268e8" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <div className="empty-state">No submissions to report yet.</div>}
      </section>
      <section className="card full-card">
        <div className="card-heading"><div><div className="card-title">Department workload</div><div className="card-subtitle">Submissions assigned to each department</div></div></div>
        {departmentData.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={departmentData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}><CartesianGrid strokeDasharray="3 5" horizontal={false} stroke={chartGridColor} /><XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><YAxis type="category" dataKey="name" width={110} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartTick }} /><Tooltip /><Bar dataKey="submissions" name="Submissions" fill="#5268e8" radius={[0, 5, 5, 0]} barSize={20} /></BarChart></ResponsiveContainer></div> : <div className="empty-state">No department activity to report yet.</div>}
      </section>
      <section className="card full-card ticket-table-card">
        <div className="table-toolbar"><div><div className="table-title">Submission details</div><div className="card-subtitle">{totalSubmissions} total submissions</div></div></div>
        <TicketGrid tickets={tickets} onView={onView} />
      </section>
    </div>
  </>
}
