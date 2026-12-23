// App.jsx
import './App.css'
import { Routes, Route } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import AppShell    from './AppShell'
import Dashboard   from './pages/Dashboard'
import ManagerSummary from './pages/ManagerSummary'
import AddProduct  from './pages/AddProduct'
import ProductLibrary from './pages/ProductLibrary'
import Alerts      from './pages/Alerts'
import Settings    from './pages/Settings'
import Login       from './pages/Login'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<AppShell />}>
          <Route index        element={<Dashboard />} />
          <Route path="summary" element={<ManagerSummary />} />
          <Route path="add"   element={<AddProduct />} />
          <Route path="products" element={<ProductLibrary />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
