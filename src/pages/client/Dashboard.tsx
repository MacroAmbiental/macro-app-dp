import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FaBuilding,
  FaClipboardCheck,
  FaSignOutAlt,
  FaTools,
  FaTruck,
  FaUsers,
} from 'react-icons/fa';
import Swal from 'sweetalert2';
import { useUser } from '../../contexts/UserContext';
import {
  getDashboardScreens,
  getRoleLabel,
} from '../../config/accessControl';
import { colorAzul, colorBranco } from '../../values/colors';

const iconMap = {
  building: FaBuilding,
  users: FaUsers,
  truck: FaTruck,
  settings: FaTools,
  checklist: FaClipboardCheck,
  clipboard: FaClipboardCheck,
  home: FaClipboardCheck,
};

const Dashboard = () => {
  const { user, logout } = useUser();
  const navigate = useNavigate();

  const handleLogout = () => {
    Swal.fire({
      title: 'Tem certeza que deseja sair?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sim, sair',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
    }).then((result) => {
      if (result.isConfirmed) {
        logout();
        navigate('/');
      }
    });
  };

  const menuOptions = getDashboardScreens(
    user?.permissions ?? [],
    'private',
    user?.role
  );
  const tituloPainel =
    user?.role === 'departamento_pessoal'
      ? 'Painel do Departamento Pessoal'
      : 'Painel Administrativo';

  return (
    <div
      className="container mt-5"
      style={{
        backgroundColor: '#fff',
        padding: '30px',
        borderRadius: '15px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        maxWidth: '760px',
      }}
    >
      <h1
        style={{
          color: colorAzul,
          fontSize: '26px',
          fontWeight: 'bold',
          marginBottom: '10px',
        }}
      >
        Bem-vindo, {user?.displayName || getRoleLabel(user?.role)}!
      </h1>

      <p style={{ margin: 0, fontSize: '16px', color: '#555' }}>
        <strong>Painel:</strong> {tituloPainel}
      </p>

      <p style={{ marginTop: '5px', fontSize: '16px', color: '#555' }}>
        <strong>Perfil:</strong> {getRoleLabel(user?.role)}
      </p>

      <p style={{ marginTop: '5px', fontSize: '16px', color: '#555' }}>
        <strong>Empresa:</strong> {user?.empresaNome?.replace(/"/g, '') || '—'}
      </p>

      <hr style={{ margin: '20px 0' }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {menuOptions.map((option) => {
          const Icon = iconMap[option.icon];

          return (
            <motion.button
              key={option.permission}
              onClick={() => navigate(option.path)}
              whileTap={{ scale: 0.95 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                backgroundColor: colorAzul,
                color: colorBranco,
                fontSize: '18px',
                padding: '12px 20px',
                border: 'none',
                borderRadius: '10px',
                cursor: 'pointer',
              }}
            >
              <Icon size={22} />
              {option.label}
            </motion.button>
          );
        })}

        <motion.button
          onClick={handleLogout}
          whileTap={{ scale: 0.95 }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            backgroundColor: '#e74c3c',
            color: colorBranco,
            fontSize: '18px',
            padding: '12px 20px',
            border: 'none',
            borderRadius: '10px',
            cursor: 'pointer',
            marginTop: '20px',
          }}
        >
          <FaSignOutAlt size={22} />
          Sair
        </motion.button>
      </div>
    </div>
  );
};

export default Dashboard;
