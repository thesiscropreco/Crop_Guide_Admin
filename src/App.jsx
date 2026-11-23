import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Adminlog from './pages/Adminlog'
import Usermanage from './pages/Usermanage'
import Usercontent from './pages/Usercontent'
import AdminProfile from './pages/AdminProfile'
import Logs from './pages/Logs'
import Dashboard from './pages/Dashboard'
import Reports from './pages/Reports'
import ManageCropContents from './pages/ManageCropContents'

function App() {
  return (
    <>
      <Router>
        <Routes>
          <Route path="/" element={<Adminlog />} />
          <Route path="/usermanage" element={<Usermanage />} />
          <Route path="/usercontent" element={<Usercontent />} />
          <Route path="/adminprofile" element={<AdminProfile />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/managecropcontents" element={<ManageCropContents />} />
        </Routes>
      </Router>
    </>
  )
}

export default App