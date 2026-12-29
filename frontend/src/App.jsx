import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import { DashboardLayout } from './layouts/DashboardLayout.jsx'
import { AiAssistantPage } from './pages/AiAssistantPage.jsx'
import { DashboardPage } from './pages/DashboardPage.jsx'
import { DependencyGraphPage } from './pages/DependencyGraphPage.jsx'
import { LoginPage } from './pages/LoginPage.jsx'
import { RegisterPage } from './pages/RegisterPage.jsx'
import { RepositoryExplorerPage } from './pages/RepositoryExplorerPage.jsx'
import { SemanticSearchPage } from './pages/SemanticSearchPage.jsx'
import { ProtectedRoute } from './routes/ProtectedRoute.jsx'
import { PublicOnlyRoute } from './routes/PublicOnlyRoute.jsx'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route
                path="/repositories/:repositoryId"
                element={<RepositoryExplorerPage />}
              />
              <Route
                path="/repositories/:repositoryId/graph"
                element={<DependencyGraphPage />}
              />
              <Route
                path="/repositories/:repositoryId/chat"
                element={<AiAssistantPage />}
              />
              <Route
                path="/repositories/:repositoryId/chat/:conversationId"
                element={<AiAssistantPage />}
              />
              <Route
                path="/repositories/:repositoryId/search"
                element={<SemanticSearchPage />}
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
