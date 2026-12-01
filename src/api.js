// This file talks to the PHP files in C:\xammp\htdocs\campus-api
// Every call is a simple POST with form fields. PHP reads them with $_POST.

const API = 'http://localhost/campus-api'

export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Turn an object like { email: 'a@b.com' } into "email=a%40b.com"
function toQuery(data) {
  const query = new URLSearchParams()
  Object.keys(data || {}).forEach((key) => {
    const value = data[key]
    if (value !== undefined && value !== null) query.append(key, value)
  })
  return query.toString()
}

// Send the request and read JSON back.
async function request(path, data) {
  let response
  try {
    response = await fetch(API + path, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: toQuery(data),
    })
  } catch {
    throw new ApiError('Cannot reach the server. Make sure XAMPP is running.', 0)
  }
  const result = await response.json()
  if (!response.ok) throw new ApiError(result.message || 'Request failed.', response.status)
  return result
}

// ---------- Read requests ----------

export async function apiGet(path) {
  if (path.startsWith('/submissions?')) return request('/submissions.php', {})
  const one = path.match(/^\/submissions\/([^/]+)$/)
  if (one) return request('/submission.php', { id: one[1] })
  if (path === '/departments') return request('/departments.php', {})
  if (path === '/categories') return request('/categories.php', {})
  if (path === '/users') return request('/users.php', {})
  if (path === '/analytics') return request('/analytics.php', {})
  if (path === '/announcements') return request('/announcements.php', {})
  throw new ApiError('Unknown resource.', 404)
}

// ---------- Create requests ----------

export async function apiPost(path, payload) {
  if (path === '/submissions') return request('/submissions.php', payload)
  if (path === '/departments') return request('/departments.php', payload)
  if (path === '/users') return request('/users.php', payload)
  const appeal = path.match(/^\/submissions\/([^/]+)\/appeals$/)
  if (appeal) return request('/action.php', { id: appeal[1], action: 'appeal', reason: payload.reason })
  const assign = path.match(/^\/submissions\/([^/]+)\/assign$/)
  if (assign) return request('/action.php', { id: assign[1], action: 'assign', userId: payload.userId })
  const escalation = path.match(/^\/submissions\/([^/]+)\/escalations$/)
  if (escalation) return request('/action.php', { id: escalation[1], action: 'escalate', level: payload.level, reason: payload.reason })
  throw new ApiError('Unknown action.', 404)
}

// ---------- Update requests ----------

export async function apiPatch(path, payload) {
  if (path === '/auth/me') return request('/profile.php', payload)
  const appeal = path.match(/^\/submissions\/([^/]+)\/appeals$/)
  if (appeal) return request('/action.php', { id: appeal[1], action: 'appeal_decision', status: payload.status })
  const field = path.match(/^\/submissions\/([^/]+)\/(status|priority)$/)
  if (field) return request('/action.php', {
    id: field[1],
    action: field[2],
    status: payload.status,
    priority: payload.priority,
    resolution: payload.resolution,
    reason: payload.reason,
    feedback: payload.feedback,
  })
  throw new ApiError('Unknown update.', 404)
}

// Save every detail-dialog change in one request (PHP runs it as one transaction).
export async function apiSaveSubmission(id, payload) {
  return request('/save.php', { id, ...payload })
}

// ---------- Delete request ----------

export async function apiDelete(path) {
  const one = path.match(/^\/submissions\/([^/]+)$/)
  if (!one) throw new ApiError('Unknown resource.', 404)
  return request('/submission.php', { id: one[1], action: 'delete' })
}

// ---------- Login and account requests ----------

export async function apiCreateSubmission(submission) {
  // With a file, send multipart/form-data so PHP can receive the real upload.
  if (submission.attachment && submission.attachment.file) {
    const data = new FormData()
    Object.keys(submission).forEach((key) => {
      if (key !== 'attachment') data.append(key, submission[key])
    })
    data.append('attachment', submission.attachment.file)
    let response
    try {
      response = await fetch(API + '/upload.php', { method: 'POST', credentials: 'include', body: data })
    } catch {
      throw new ApiError('Cannot reach the server. Make sure XAMPP is running.', 0)
    }
    const result = await response.json()
    if (!response.ok) throw new ApiError(result.message || 'Upload failed.', response.status)
    return result
  }
  return apiPost('/submissions', submission)
}

export async function apiLogin(email, password) {
  return request('/login.php', { email, password })
}

export async function apiRegister(account) {
  return request('/register.php', account)
}

export async function apiResumeSession() {
  return request('/me.php', {})
}

export async function apiLogout() {
  return request('/logout.php', {})
}
