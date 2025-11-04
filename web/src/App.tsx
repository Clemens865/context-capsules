import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { CapsuleDetail } from './pages/CapsuleDetail'
import { CapsuleCreate } from './pages/CapsuleCreate'
import { CapsuleEdit } from './pages/CapsuleEdit'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="capsules">
            <Route index element={<Navigate to="/" replace />} />
            <Route path="new" element={<CapsuleCreate />} />
            <Route path=":id" element={<CapsuleDetail />} />
            <Route path=":id/edit" element={<CapsuleEdit />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
