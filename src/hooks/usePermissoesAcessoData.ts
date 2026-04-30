import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { AppPermission, PermissionPresetRole } from '../config/accessControl';
import { firestoreCollections } from '../config/firestoreCollections';
import { useAccessCatalog } from '../contexts/AccessCatalogContext';
import { db } from '../firebaseConfig';
import { useCargo } from './useCargo';
import { useFuncoes } from './useFuncao';
import { useSetores } from './useSetores';
import { PermissaoAcesso } from '../types/PermissaoAcesso';
import {
  normalizeAccessValue,
  normalizePermissionRules,
} from '../utils/accessProfiles';

export interface FuncionarioAcesso {
  id: string;
  nome: string;
  email: string;
  empresaId?: string;
  empresaNome?: string;
  funcao?: string | null;
  cargo?: string | null;
  setor?: string | null;
  usuarioEmail?: string | null;
  ativo?: boolean;
}

export interface EmpresaAcesso {
  id: string;
  nome: string;
}

export const PERMISSOES_AUTOMATICAS: AppPermission[] = [
  'dashboard_privado',
  'dashboard_publico',
];

export const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

export const normalizarListaTexto = (valores: string[]) =>
  Array.from(
    new Map(
      valores
        .map((valor) => (valor || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .map((valor) => [normalizeAccessValue(valor), valor] as const)
    ).values()
  ).sort(compararTexto);

export const inferirRolePadrao = (
  permissoes: AppPermission[],
  areasDisponiveis: Array<{ permission: AppPermission; area: 'private' | 'public' }>
): PermissionPresetRole => {
  const possuiTelaPrivada = permissoes.some(
    (permission) =>
      areasDisponiveis.find((screen) => screen.permission === permission)?.area === 'private'
  );

  if (possuiTelaPrivada) return 'admin';

  return 'operator';
};

export const usePermissoesAcessoData = () => {
  const { presetConfigs, screens } = useAccessCatalog();
  const { setores, loading: loadingSetores } = useSetores();
  const { funcoes, loading: loadingFuncoes } = useFuncoes();
  const { cargos, loading: loadingCargos } = useCargo();
  const [funcionarios, setFuncionarios] = useState<FuncionarioAcesso[]>([]);
  const [empresas, setEmpresas] = useState<EmpresaAcesso[]>([]);
  const [permissoesAcesso, setPermissoesAcesso] = useState<PermissaoAcesso[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregarDados = async () => {
    setCarregando(true);

    try {
      const [funcionariosSnapshot, permissoesSnapshot, empresasSnapshot] = await Promise.all([
        getDocs(collection(db, firestoreCollections.funcionarios)),
        getDocs(collection(db, firestoreCollections.permissoesAcesso)),
        getDocs(collection(db, firestoreCollections.empresas)),
      ]);

      const funcionariosCarregados = funcionariosSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<FuncionarioAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      const permissoesCarregadas = permissoesSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<PermissaoAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      const empresasCarregadas = empresasSnapshot.docs
        .map((registro) => ({
          id: registro.id,
          ...(registro.data() as Omit<EmpresaAcesso, 'id'>),
        }))
        .sort((a, b) => compararTexto(a.nome, b.nome));

      setFuncionarios(funcionariosCarregados);
      setPermissoesAcesso(permissoesCarregadas);
      setEmpresas(empresasCarregadas);
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    void carregarDados();
  }, []);

  const mapaEmpresas = useMemo(
    () => new Map(empresas.map((empresa) => [empresa.id, empresa])),
    [empresas]
  );

  const setoresDisponiveis = useMemo(
    () =>
      normalizarListaTexto([
        ...setores.map((setor) => setor.nome),
        ...funcionarios.map((funcionario) => funcionario.setor || ''),
      ]),
    [funcionarios, setores]
  );

  const funcoesDisponiveis = useMemo(
    () =>
      normalizarListaTexto([
        ...funcoes.map((funcao) => funcao.nome),
        ...funcionarios.map((funcionario) => funcionario.funcao || ''),
      ]),
    [funcoes, funcionarios]
  );

  const cargosDisponiveis = useMemo(
    () =>
      normalizarListaTexto([
        ...cargos.map((cargo) => cargo.nome),
        ...funcionarios.map((funcionario) => funcionario.cargo || ''),
      ]),
    [cargos, funcionarios]
  );

  const empresasDisponiveis = useMemo(() => {
    const empresasMap = new Map<string, EmpresaAcesso>();

    empresas.forEach((empresa) => {
      empresasMap.set(empresa.id, empresa);
    });

    funcionarios.forEach((funcionario) => {
      if (
        funcionario.empresaId &&
        funcionario.empresaNome &&
        !empresasMap.has(funcionario.empresaId)
      ) {
        empresasMap.set(funcionario.empresaId, {
          id: funcionario.empresaId,
          nome: funcionario.empresaNome,
        });
      }
    });

    return Array.from(empresasMap.values()).sort((a, b) => compararTexto(a.nome, b.nome));
  }, [empresas, funcionarios]);

  const telasAdministrativas = useMemo(
    () =>
      screens.filter(
        (screen) =>
          screen.area === 'private' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
      ),
    [screens]
  );

  const telasOperacionais = useMemo(
    () =>
      screens.filter(
        (screen) =>
          screen.area === 'public' && !PERMISSOES_AUTOMATICAS.includes(screen.permission)
      ),
    [screens]
  );

  const normalizarPermissoesEditaveis = (permissoes?: string[] | null) =>
    (permissoes ?? []).filter(
      (permission): permission is AppPermission =>
        screens.some((screen) => screen.permission === permission) &&
        !PERMISSOES_AUTOMATICAS.includes(permission as AppPermission)
    );

  const permissoesDetalhadas = useMemo(
    () =>
      permissoesAcesso.map((permissao) => {
        const telasLiberadas = normalizePermissionRules(
          permissao.regrasTelas,
          permissao.permissoes,
          permissao.rolePadrao,
          screens
        )
          .filter(
            (regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission)
          )
          .map((regra) => regra.permission)
          .map(
            (permission) =>
              screens.find((screen) => screen.permission === permission)?.label || permission
          )
          .sort(compararTexto);
        const empresasNomes = (
          permissao.empresasNomes ??
          (permissao.empresasIds ?? [])
            .map((empresaId) => mapaEmpresas.get(empresaId)?.nome || empresaId)
            .filter(Boolean)
        ).sort(compararTexto);

        return {
          ...permissao,
          empresasNomes,
          telasLiberadas,
        };
      }),
    [mapaEmpresas, permissoesAcesso, screens]
  );

  return {
    carregando,
    presetConfigs,
    screens,
    funcionarios,
    empresas,
    permissoesAcesso,
    permissoesDetalhadas,
    setoresDisponiveis,
    funcoesDisponiveis,
    cargosDisponiveis,
    empresasDisponiveis,
    telasAdministrativas,
    telasOperacionais,
    loadingCatalogos: loadingSetores || loadingFuncoes || loadingCargos,
    normalizarPermissoesEditaveis,
    carregarDados,
  };
};
