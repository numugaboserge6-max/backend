import { CampaignOutlined } from '@mui/icons-material'
import PageHeading from '../components/PageHeading.jsx'

export default function AnnouncementsPage({ items = [] }) {
  return <>
    <PageHeading title="Announcements" subtitle="Updates and important notices for your campus team." />
    <div className="content-grid">
      {items.length ? items.map((announcement) => <article className="card full-card announcement-card" key={announcement.title}>
        <div className="announcement-icon"><CampaignOutlined fontSize="small" /></div>
        <div className="announcement-copy">
          <div className="announcement-meta">{announcement.audience} · {announcement.date}</div>
          <h2>{announcement.title}</h2>
          <p>{announcement.message}</p>
        </div>
      </article>) : <div className="card empty-state">No announcements yet.</div>}
    </div>
  </>
}
