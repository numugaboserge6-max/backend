import { TrendingUp } from '@mui/icons-material'

export default function MetricCard({ label, value, note, icon, color, trend }) {
  return <div className="card metric-card"><div className="metric-head"><span>{label}</span><span className="metric-icon" style={{ color, background: `${color}18` }}>{icon}</span></div><div className="metric-value">{value}</div><div className="metric-foot">{trend && <span className="positive"><TrendingUp sx={{ fontSize: 12, verticalAlign: 'middle' }} /> {trend}</span>}<span>{note}</span></div></div>
}
