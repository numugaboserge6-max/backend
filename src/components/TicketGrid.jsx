import { Button } from '@mui/material'
import { VisibilityOutlined } from '@mui/icons-material'
import { DataGrid } from '@mui/x-data-grid'

export default function TicketGrid({ tickets, onView }) {
  const columns = [
    { field: 'id', headerName: 'Ticket ID', width: 105, renderCell: (params) => <span style={{ color: '#5268e8', fontWeight: 700, fontSize: 11 }}>{params.value}</span> },
    { field: 'title', headerName: 'Subject', minWidth: 190, flex: 1.35, renderCell: (params) => <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--app-ink)', fontSize: 12, fontWeight: 650, whiteSpace: 'nowrap' }}>{params.value}</div> },
    { field: 'name', headerName: 'Submitted by', minWidth: 145, flex: 1, renderCell: (params) => <div style={{ color: 'var(--app-ink)', fontSize: 11 }}>{params.value}</div> },
    { field: 'category', headerName: 'Category', minWidth: 125, flex: .8, renderCell: (params) => <div style={{ color: 'var(--app-muted)', fontSize: 11 }}>{params.value}</div> },
    { field: 'department', headerName: 'Department', minWidth: 135, flex: .9, renderCell: (params) => <div style={{ color: 'var(--app-muted)', fontSize: 11 }}>{params.value}</div> },
    { field: 'priority', headerName: 'Priority', width: 95, renderCell: (params) => <span className={`priority priority-${params.value.toLowerCase()}`}>{params.value}</span> },
    { field: 'status', headerName: 'Status', width: 120, renderCell: (params) => <span className={`status-chip status-${params.value.toLowerCase().replace(' ', '-')}`}>{params.value}</span> },
    { field: 'createdAt', headerName: 'Date', width: 105, renderCell: (params) => <span style={{ color: 'var(--app-muted)', fontSize: 11 }}>{new Date(params.value).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span> },
    { field: 'actions', headerName: '', width: 82, sortable: false, filterable: false, renderCell: (params) => <Button size="small" startIcon={<VisibilityOutlined sx={{ fontSize: '14px !important' }} />} onClick={() => onView(params.row)} sx={{ minWidth: 0, fontSize: 11 }}>View</Button> },
  ]

  return tickets.length ? <DataGrid
    autoHeight
    rows={tickets}
    columns={columns}
    getRowId={(row) => row.id}
    initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } }, sorting: { sortModel: [{ field: 'createdAt', sort: 'desc' }] } }}
    pageSizeOptions={[5, 10, 25]}
    disableRowSelectionOnClick
    sx={{
      border: 0,
      color: 'var(--app-ink)',
      '& .MuiDataGrid-columnHeaders': { borderBottom: '1px solid var(--app-line)', background: 'var(--app-surface)' },
      '& .MuiDataGrid-columnHeaderTitle': { fontSize: 10, fontWeight: 700, color: 'var(--app-muted)', textTransform: 'uppercase', letterSpacing: '.45px' },
      '& .MuiDataGrid-cell': { borderColor: 'var(--app-line)' },
      '& .MuiDataGrid-row:hover': { background: 'rgba(82,104,232,.035)' },
      '& .MuiTablePagination-root, & .MuiDataGrid-footerContainer': { color: 'var(--app-muted)', borderColor: 'var(--app-line)', fontSize: 10 },
      '& .MuiDataGrid-virtualScroller': { minHeight: 75 },
    }}
  /> : <div className="empty-state">No submissions match these filters. Try changing the filters or add a new submission.</div>
}
