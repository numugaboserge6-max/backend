import {
  AssignmentLateOutlined,
  CheckCircleOutline,
  GavelOutlined,
  ShieldOutlined,
  SupportAgentOutlined,
} from '@mui/icons-material'
import { Button, FormControl, MenuItem, Select } from '@mui/material'
import MetricCard from '../components/MetricCard.jsx'
import PageHeading from '../components/PageHeading.jsx'
import TicketGrid from '../components/TicketGrid.jsx'

const statusOptions = [
  'Submitted',
  'Under Review',
  'Under Investigation',
  'Escalated',
  'Action Required',
  'Resolved',
  'Closed',
]

export default function CompliancePage({
  tickets,
  statusFilter,
  departmentFilter,
  departments,
  setStatusFilter,
  setDepartmentFilter,
  onAdd,
  onView,
}) {
  const reports = tickets.filter((ticket) => ticket.type === 'compliance')
  const awaiting = reports.filter((ticket) => ['Submitted', 'Under Review'].includes(ticket.status)).length
  const investigating = reports.filter((ticket) => ['Under Investigation', 'Escalated', 'Action Required'].includes(ticket.status)).length
  const resolved = reports.filter((ticket) => ['Resolved', 'Closed'].includes(ticket.status)).length
  const highRisk = reports
    .filter((ticket) => ['High', 'Critical'].includes(ticket.priority) && !['Resolved', 'Closed'].includes(ticket.status))
    .slice(0, 5)

  return <>
    <PageHeading
      title="Compliance reports"
      subtitle="Track safety, policy, and compliance concerns with clear ownership."
      action={<Button variant="contained" startIcon={<GavelOutlined />} onClick={onAdd}>New report</Button>}
    />
    <div className="content-grid">
      <MetricCard label="Total reports" value={reports.length.toString().padStart(2, '0')} note="All compliance reports" icon={<ShieldOutlined fontSize="small" />} color="#5268e8" />
      <MetricCard label="Awaiting review" value={awaiting.toString().padStart(2, '0')} note="Ready for triage" icon={<AssignmentLateOutlined fontSize="small" />} color="#e8a643" />
      <MetricCard label="Under action" value={investigating.toString().padStart(2, '0')} note="Investigation or follow-up" icon={<SupportAgentOutlined fontSize="small" />} color="#5368df" />
      <MetricCard label="Resolved" value={resolved.toString().padStart(2, '0')} note="Closed with follow-through" icon={<CheckCircleOutline fontSize="small" />} color="#36b89a" />

      {highRisk.length > 0 && <section className="card full-card ticket-table-card">
        <div className="table-toolbar">
          <div>
            <div className="table-title">High-risk reports</div>
            <div className="card-subtitle">Open reports requiring immediate attention</div>
          </div>
        </div>
        <TicketGrid tickets={highRisk} onView={onView} />
      </section>}

      <section className="card full-card ticket-table-card">
        <div className="table-toolbar">
          <div>
            <div className="table-title">All compliance reports</div>
            <div className="card-subtitle">{reports.length} reports in this section</div>
          </div>
          <div className="filter-row">
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status">
                {['All statuses', ...statusOptions].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 170 }}>
              <Select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} aria-label="Filter by department">
                {['All departments', ...departments].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
              </Select>
            </FormControl>
          </div>
        </div>
        <TicketGrid tickets={reports} onView={onView} />
      </section>
    </div>
  </>
}
