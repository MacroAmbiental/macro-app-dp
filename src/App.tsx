import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { AccessCatalogProvider, useAccessCatalog } from './contexts/AccessCatalogContext';
import { UserProvider, useUser } from './contexts/UserContext';
import PublicLayout from './layouts/PublicLayout';
import PrivateLayout from './layouts/PrivateLayout';
import Header from './components/Header';
import ProtectedRoute from './pages/protected/ProtectedRoute';
import Home from './pages/public/Home';
import Login from './pages/public/Login';
import DashboardClientePublico from './pages/public/DashboardClientePublico';
import MinhasSolicitacoes from './pages/public/MinhasSolicitacoes';
import LancarCheckList from './pages/public/LancarCheckList';
import HistoricoChecklist from './pages/public/HistoricoChecklist';
import VisualizarChecklist from './pages/public/VisualizarChecklist';
import Dashboard from './pages/client/Dashboard';
import EmpresasAdmin from './pages/admin/EmpresasAdmin';
import NovoEquipamento from './pages/admin/NovoEquipamento';
import NovoCheckList from './pages/admin/NovoCheckList';
import RelacionarEquipamentoChecklist from './pages/admin/RelacionarEquipamentoChecklist';
import LegendasAdmin from './pages/admin/LegendasAdmin';
import RespostasChecklist from './pages/admin/RespostasChecklist';
import FuncionariosAdmin from './pages/admin/FuncionariosAdmin';
import FuncoesAdmin from './pages/admin/FuncaoAdmin';
import RequisicoesFuncionariosAdmin from './pages/admin/RequisicoesFuncionariosAdmin';
import SetoresAdmin from './pages/admin/SetoresAdmin';
import VisualizarSolicitacoes from './pages/admin/VisualizarSolicitacoes';
import PermissoesCadastradasAdmin from './pages/admin/permissoes/PermissoesCadastradasAdmin';
import PermissoesVinculosAdmin from './pages/admin/permissoes/PermissoesVinculosAdmin';

function AppRoutes() {
  const { loading: loadingCatalogo } = useAccessCatalog();
  const { loading } = useUser();

  if (loadingCatalogo || loading) {
    return (
      <div style={{ padding: 30, textAlign: 'center' }}>
        <h3>Carregando sessão...</h3>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<><Header /><Home /></>} />
      <Route path="/login" element={<><Header /><Login /></>} />

      <Route
        element={
          <ProtectedRoute area="public">
            <PublicLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/dashboard-cliente-publico"
          element={
            <ProtectedRoute requiredPermission="dashboard_publico">
              <DashboardClientePublico />
            </ProtectedRoute>
          }
        />
        <Route path="/minhas-solicitacoes" element={<MinhasSolicitacoes />} />
        <Route
          path="/lancar-checklist"
          element={
            <ProtectedRoute requiredPermission="lancar_checklist">
              <LancarCheckList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/historico-checklist"
          element={
            <ProtectedRoute requiredPermission="historico_checklist">
              <HistoricoChecklist />
            </ProtectedRoute>
          }
        />
        <Route path="/visualizar-checklist/:id" element={<VisualizarChecklist />} />
      </Route>

      <Route
        element={
          <ProtectedRoute area="private">
            <PrivateLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requiredPermission="dashboard_privado">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/empresas"
          element={
            <ProtectedRoute requiredPermission="empresas">
              <EmpresasAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/funcoes"
          element={
            <ProtectedRoute requiredPermission="funcoes">
              <FuncoesAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/setores"
          element={
            <ProtectedRoute requiredPermission="setores">
              <SetoresAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/permissoes"
          element={
            <ProtectedRoute requiredPermission="permissoes">
              <Navigate to="/admin/permissoes/cadastradas" replace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/permissoes/cadastradas"
          element={
            <ProtectedRoute requiredPermission="permissoes">
              <PermissoesCadastradasAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/permissoes/vinculos"
          element={
            <ProtectedRoute requiredPermission="permissoes">
              <PermissoesVinculosAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/novo-equipamento"
          element={
            <ProtectedRoute requiredPermission="equipamentos">
              <NovoEquipamento />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/novo-checklist"
          element={
            <ProtectedRoute requiredPermission="novo_checklist">
              <NovoCheckList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/relacionar-checklist"
          element={
            <ProtectedRoute requiredPermission="relacionar_checklist">
              <RelacionarEquipamentoChecklist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/funcionarios"
          element={
            <ProtectedRoute requiredPermission="funcionarios">
              <FuncionariosAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/requisicoes"
          element={<Navigate to="/admin/requisicoes/campo" replace />}
        />
        <Route
          path="/admin/requisicoes/campo"
          element={
            <ProtectedRoute requiredPermission="respostas_checklist">
              <VisualizarSolicitacoes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/requisicoes/administrativo"
          element={
            <ProtectedRoute requiredPermission="requisicoes_funcionarios">
              <RequisicoesFuncionariosAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/legendas"
          element={
            <ProtectedRoute requiredPermission="legendas">
              <LegendasAdmin />
            </ProtectedRoute>
          }
        />
        <Route
          path="/respostas-checklist"
          element={
            <ProtectedRoute requiredPermission="respostas_checklist">
              <RespostasChecklist />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AccessCatalogProvider>
      <UserProvider>
        <Router>
          <AppRoutes />
        </Router>
      </UserProvider>
    </AccessCatalogProvider>
  );
}
