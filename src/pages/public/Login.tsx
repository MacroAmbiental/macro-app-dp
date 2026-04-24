import React, { useState } from 'react';
import Swal from 'sweetalert2';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  setPersistence,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { appConfig, appTheme } from '../../config/appConfig';
import { firestoreCollections } from '../../config/firestoreCollections';
import { auth, db } from '../../firebaseConfig';
import { colorAzul, colorBranco } from '../../values/colors';

const normalizarLogin = (valor: string) => {
  const texto = valor.trim();

  if (texto.includes('@')) {
    return texto.toLowerCase();
  }

  const dominios = appConfig.auth.loginAliasDomains;
  const dominioEncontrado = dominios.find((dominio) => texto.toLowerCase().endsWith(dominio));

  if (!dominioEncontrado) {
    return texto.toLowerCase();
  }

  const usuario = texto.slice(0, texto.length - dominioEncontrado.length);
  return `${usuario}@${dominioEncontrado}`.toLowerCase();
};

const Login = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [nome, setNome] = useState('');
  const [lembrar, setLembrar] = useState(true);
  const navigate = useNavigate();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!email || !senha) {
      Swal.fire({
        icon: 'error',
        title: 'Atenção',
        text: 'Preencha todos os campos para continuar.',
        confirmButtonText: 'OK',
      });
      return;
    }

    const emailNormalizado = normalizarLogin(email);

    try {
      await setPersistence(
        auth,
        lembrar ? browserLocalPersistence : browserSessionPersistence
      );

      if (isLogin) {
        const userCredential = await signInWithEmailAndPassword(
          auth,
          emailNormalizado,
          senha
        );

        navigate('/dashboard');
        return;
      }

      if (senha !== confirmarSenha) {
        Swal.fire({
          icon: 'error',
          title: 'Erro',
          text: 'As senhas não coincidem.',
          confirmButtonText: 'OK',
        });
        return;
      }

      if (!nome) {
        Swal.fire({
          icon: 'error',
          title: 'Nome obrigatório',
          text: 'O nome não pode estar vazio.',
          confirmButtonText: 'OK',
        });
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        emailNormalizado,
        senha
      );

      await setDoc(doc(db, firestoreCollections.clientes, userCredential.user.uid), {
        nome,
        email: emailNormalizado,
        endereco: '',
      });

      Swal.fire({
        title: 'Cadastro realizado!',
        text: `Seja bem-vindo(a), ${nome}!`,
        icon: 'success',
        confirmButtonText: 'Vamos lá!',
        timer: 3500,
        timerProgressBar: true,
      });

      navigate('/dashboard-cliente-publico');
    } catch (error: any) {
      let mensagem = 'Erro ao autenticar.';

      if (error.code === 'auth/email-already-in-use') mensagem = 'Este e-mail já está em uso.';
      if (error.code === 'auth/invalid-email') mensagem = 'Login ou e-mail inválido.';
      if (error.code === 'auth/weak-password') mensagem = 'Senha muito fraca.';
      if (error.code === 'auth/user-not-found') mensagem = 'Usuário não encontrado.';
      if (error.code === 'auth/wrong-password') mensagem = 'Senha incorreta.';

      Swal.fire({
        icon: 'error',
        title: 'Ocorreu um erro',
        text: mensagem,
        confirmButtonText: 'Tentar novamente',
      });
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: appTheme.colors.loginBackground,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '20px',
      }}
    >
      <div
        style={{
          backgroundColor: appTheme.colors.white,
          padding: '40px',
          borderRadius: appTheme.radius.xl,
          boxShadow: appTheme.shadows.md,
          width: '100%',
          maxWidth: '600px',
        }}
      >
        <h2 style={{ color: colorAzul, marginBottom: '10px', textAlign: 'center' }}>
          {isLogin ? 'Entrar' : 'Criar conta'}
        </h2>

        {isLogin ? (
          <p className="text-muted text-center mb-4">
         
          </p>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Login ou e-mail</label>
            <input
              type="text"
              className="form-control"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label">Senha</label>
            <input
              type="password"
              className="form-control"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              required
            />
          </div>

          {!isLogin ? (
            <>
              <div className="mb-3">
                <label className="form-label">Confirme sua senha</label>
                <input
                  type="password"
                  className="form-control"
                  value={confirmarSenha}
                  onChange={(event) => setConfirmarSenha(event.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label">Seu nome</label>
                <input
                  type="text"
                  className="form-control"
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  required
                />
              </div>
            </>
          ) : null}

          <div className="form-check mb-3">
            <input
              className="form-check-input"
              type="checkbox"
              checked={lembrar}
              onChange={() => setLembrar(!lembrar)}
              id="lembrarCheck"
            />
            <label className="form-check-label" htmlFor="lembrarCheck">
              Manter-me conectado
            </label>
          </div>

          <button
            type="submit"
            className="btn w-100"
            style={{
              backgroundColor: colorAzul,
              color: colorBranco,
              padding: '12px',
              borderRadius: '10px',
              fontWeight: 'bold',
            }}
          >
            {isLogin ? 'Entrar' : 'Cadastrar'}
          </button>
        </form>

        <button
          type="button"
          className="btn btn-link w-100 mt-3"
          onClick={() => setIsLogin(!isLogin)}
        >
          {isLogin ? 'Criar conta de cliente' : 'Já tenho uma conta'}
        </button>
      </div>
    </div>
  );
};

export default Login;
