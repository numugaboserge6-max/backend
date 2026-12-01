import { Add, SupportAgentOutlined } from '@mui/icons-material'
import { Button } from '@mui/material'
import PageHeading from '../components/PageHeading.jsx'

const helpItems = [
  { title: 'How do I add a submission?', body: 'Select “New submission” on the dashboard or “Add new” on a complaints or suggestions page. Pick a department and category, describe what happened, then submit.' },
  { title: 'What do the statuses mean?', body: 'Pending or Submitted means the item is waiting for review. In Progress, Under Investigation or Action Required mean staff are handling it. Resolved, Implemented and Closed are the finished states.' },
  { title: 'How do I follow up or appeal?', body: 'Open a submission from the list to see its details and progress timeline. If you are a student and the item is finished, you can submit one appeal explaining why you disagree with the outcome.' },
  { title: 'Who can I contact for help?', body: 'Email the campus support team at support@campus.edu if you need help using Campus.' },
]

export default function HelpCenterPage({ onAdd }) {
  return <>
    <PageHeading title="Help center" subtitle="Guidance for managing submissions and getting support." action={<Button variant="contained" startIcon={<Add />} onClick={onAdd}>New submission</Button>} />
    <div className="content-grid">
      {helpItems.map((item) => <section className="card half-card" key={item.title}><div className="card-title">{item.title}</div><p style={{ margin: '9px 0 0', color: 'var(--app-muted)', fontSize: 12, lineHeight: 1.7 }}>{item.body}</p></section>)}
      <section className="card full-card">
        <div className="card-heading"><div><div className="card-title">Still need a hand?</div><div className="card-subtitle">The campus support team can help with questions about the system.</div></div></div>
        <Button component="a" href="mailto:support@campus.edu" variant="outlined" startIcon={<SupportAgentOutlined />}>Email campus support</Button>
      </section>
    </div>
  </>
}
