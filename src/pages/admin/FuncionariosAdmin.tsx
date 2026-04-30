import React, { useEffect, useMemo, useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import Swal from 'sweetalert2';
import { authAdmin, db } from '../../firebaseConfig';
import {
  AppPermission,
  PermissionPresetRole,
} from '../../config/accessControl';
import { appConfig } from '../../config/appConfig';
import { firestoreCollections } from '../../config/firestoreCollections';
import { useAccessCatalog } from '../../contexts/AccessCatalogContext';
import { useUser } from '../../contexts/UserContext';
import { useCargo } from '../../hooks/useCargo';
import { useFuncoes } from '../../hooks/useFuncao';
import { usePermissionMode } from '../../hooks/usePermissionMode';
import { useSetores } from '../../hooks/useSetores';
import {
  PermissaoAcesso,
  PermissionAction,
} from '../../types/PermissaoAcesso';
import { PermissaoUsuarioVinculada } from '../../types/PermissaoUsuarioVinculada';
import {
  FuncionarioCamposComplementares,
  RequisicaoFuncionario,
  StatusCadastroFuncionario,
  TipoCadastroFuncionario,
} from '../../types/RequisicaoFuncionario';
import {
  getMatchingScopeRuleLabels,
  getRuleActions,
  normalizeAccessValue,
  normalizePermissionRules,
  rulesToPermissions,
} from '../../utils/accessProfiles';

type CampoComplementarKey = keyof FuncionarioCamposComplementares;

const OPCOES_TIPO_CADASTRO: Array<{
  value: TipoCadastroFuncionario;
  label: string;
}> = [
  { value: 'funcionario', label: 'Funcionario' },
  { value: 'funcionario_contrato', label: 'Funcionario por contrato' },
];

const getTipoCadastroLabel = (tipo?: TipoCadastroFuncionario | null) =>
  OPCOES_TIPO_CADASTRO.find((item) => item.value === tipo)?.label || 'Funcionario';

interface CampoComplementarConfig {
  campo: CampoComplementarKey;
  label: string;
  col: string;
  type?: 'text' | 'date' | 'textarea';
  options?: string[];
  placeholder?: string;
}

const OPCOES_ESTADO_CIVIL = [
  'Solteiro(a)',
  'Casado(a)',
  'Divorciado(a)',
  'Separado(a)',
  'Viuvo(a)',
  'Uniao estavel',
];

const OPCOES_SEXO = ['Masculino', 'Feminino', 'Outro', 'Prefiro nao informar'];

const OPCOES_GRAU_INSTRUCAO = [
  'Fundamental incompleto',
  'Fundamental completo',
  'Medio incompleto',
  'Medio completo',
  'Superior incompleto',
  'Superior completo',
  'Pos-graduacao',
  'Mestrado',
  'Doutorado',
];

const CAMPOS_COMPLEMENTARES_FORM_FUNCIONARIO: Array<{
  titulo: string;
  campos: CampoComplementarConfig[];
}> = [
  {
    titulo: 'Dados pessoais',
    campos: [
      { campo: 'matriculaEsocial', label: 'Matricula eSocial', col: 'col-md-4' },
      { campo: 'registroNumero', label: 'Numero de registro', col: 'col-md-2' },
      { campo: 'dataNascimento', label: 'Data de nascimento', col: 'col-md-3', type: 'date' },
      { campo: 'localNascimento', label: 'Local de nascimento', col: 'col-md-3' },
      { campo: 'nacionalidade', label: 'Nacionalidade', col: 'col-md-3' },
      {
        campo: 'estadoCivil',
        label: 'Estado civil',
        col: 'col-md-3',
        options: OPCOES_ESTADO_CIVIL,
      },
      { campo: 'residencia', label: 'Residencia', col: 'col-md-6', type: 'textarea' },
      { campo: 'beneficiarios', label: 'Beneficiarios', col: 'col-md-6', type: 'textarea' },
      { campo: 'nomePai', label: 'Nome do pai', col: 'col-md-6' },
      { campo: 'nomeMae', label: 'Nome da mae', col: 'col-md-6' },
      { campo: 'cor', label: 'Cor', col: 'col-md-3' },
      { campo: 'sexo', label: 'Sexo', col: 'col-md-3', options: OPCOES_SEXO },
      {
        campo: 'grauInstrucao',
        label: 'Grau de instrucao',
        col: 'col-md-6',
        options: OPCOES_GRAU_INSTRUCAO,
      },
      { campo: 'deficiencia', label: 'Deficiencia', col: 'col-md-6' },
    ],
  },
  {
    titulo: 'Documentos',
    campos: [
      { campo: 'cpf', label: 'CPF', col: 'col-md-3' },
      { campo: 'rg', label: 'RG', col: 'col-md-3' },
      { campo: 'rgDataEmissao', label: 'Data de emissao do RG', col: 'col-md-3', type: 'date' },
      { campo: 'rgOrgaoEmissor', label: 'Orgao/UF emissor', col: 'col-md-3' },
      { campo: 'tituloEleitoral', label: 'Titulo eleitoral', col: 'col-md-3' },
      { campo: 'zonaEleitoral', label: 'Zona', col: 'col-md-2' },
      { campo: 'secaoEleitoral', label: 'Secao', col: 'col-md-2' },
      { campo: 'documentoMilitar', label: 'Doc. militar', col: 'col-md-3' },
      { campo: 'ctps', label: 'CTPS', col: 'col-md-3' },
      { campo: 'ctpsSerie', label: 'Serie CTPS', col: 'col-md-2' },
      {
        campo: 'ctpsDataExpedicao',
        label: 'Data expedicao CTPS',
        col: 'col-md-3',
        type: 'date',
      },
      { campo: 'ctpsUf', label: 'UF CTPS', col: 'col-md-2' },
      { campo: 'cnh', label: 'Cart. Nac. Habilitacao', col: 'col-md-4' },
      { campo: 'cnhCategoria', label: 'Categoria CNH', col: 'col-md-2' },
    ],
  },
  {
    titulo: 'Contato e trabalho',
    campos: [
      { campo: 'telefoneResidencial', label: 'Telefone residencial', col: 'col-md-3' },
      { campo: 'telefoneCelular', label: 'Telefone celular', col: 'col-md-3' },
      { campo: 'cbo', label: 'C.B.O.', col: 'col-md-2' },
      { campo: 'dataAdmissao', label: 'Data de admissao', col: 'col-md-3', type: 'date' },
      { campo: 'salario', label: 'Salario', col: 'col-md-2' },
      {
        campo: 'salarioTipo',
        label: 'Salario por',
        col: 'col-md-2',
        placeholder: 'Mes, hora, diaria...',
      },
      { campo: 'horarioTrabalho', label: 'Horario de trabalho', col: 'col-md-4' },
      { campo: 'horarioIntervalo', label: 'Horario de intervalo', col: 'col-md-4' },
      { campo: 'fgts', label: 'FGTS', col: 'col-md-2' },
      { campo: 'opcaoFgts', label: 'Opcao FGTS', col: 'col-md-2' },
      { campo: 'contaVinculadaFgts', label: 'Conta vinculada no banco', col: 'col-md-4' },
      { campo: 'dataRetificacao', label: 'Data da retificacao', col: 'col-md-4', type: 'date' },
    ],
  },
  {
    titulo: 'PIS e dados bancarios',
    campos: [
      { campo: 'pisNumero', label: 'Numero PIS', col: 'col-md-3' },
      { campo: 'pisCadastradoEm', label: 'PIS cadastrado em', col: 'col-md-3', type: 'date' },
      { campo: 'pisDomicilioBancario', label: 'Domicilio bancario', col: 'col-md-6' },
      { campo: 'pisBancoNumero', label: 'Numero do banco', col: 'col-md-3' },
      { campo: 'pisAgenciaCodigo', label: 'Agencia/codigo', col: 'col-md-3' },
      { campo: 'pisEnderecoAgencia', label: 'Endereco da agencia', col: 'col-md-6' },
    ],
  },
];

const CAMPOS_COMPLEMENTARES_FORM_FUNCIONARIO_CONTRATO: Array<{
  titulo: string;
  campos: CampoComplementarConfig[];
}> = [
  {
    titulo: 'Documentos',
    campos: [
      { campo: 'cpf', label: 'CPF', col: 'col-md-3' },
      { campo: 'rg', label: 'RG', col: 'col-md-3' },
      { campo: 'rgDataEmissao', label: 'Data de emissao do RG', col: 'col-md-3', type: 'date' },
      { campo: 'cnh', label: 'Cart. Nac. Habilitacao', col: 'col-md-4' },
      { campo: 'cnhCategoria', label: 'Categoria CNH', col: 'col-md-2' },
    ],
  },
  {
    titulo: 'Contato e trabalho',
    campos: [
    
      { campo: 'telefoneCelular', label: 'Telefone celular', col: 'col-md-3' },
      { campo: 'dataAdmissao', label: 'Data de admissao', col: 'col-md-3', type: 'date' },
      { campo: 'salario', label: 'Salario', col: 'col-md-2' },
      {
        campo: 'salarioTipo',
        label: 'Salario por',
        col: 'col-md-2',
        placeholder: 'Mes, hora, diaria...',
      },
      { campo: 'horarioTrabalho', label: 'Horario de trabalho', col: 'col-md-4' },
      { campo: 'horarioIntervalo', label: 'Horario de intervalo', col: 'col-md-4' },
      { campo: 'contaVinculadaFgts', label: 'Conta vinculada no banco', col: 'col-md-4' },
      { campo: 'dataRetificacao', label: 'Data da retificacao', col: 'col-md-4', type: 'date' },
    ],
  },
  {
    titulo: 'Dados bancarios',
    campos: [
      { campo: 'pisNumero', label: 'Numero PIS', col: 'col-md-3' },
      { campo: 'pisCadastradoEm', label: 'PIS cadastrado em', col: 'col-md-3', type: 'date' },
      { campo: 'pisDomicilioBancario', label: 'Domicilio bancario', col: 'col-md-6' },
      { campo: 'pisBancoNumero', label: 'Numero do banco', col: 'col-md-3' },
      { campo: 'pisAgenciaCodigo', label: 'Agencia/codigo', col: 'col-md-3' },
      { campo: 'pisEnderecoAgencia', label: 'Endereco da agencia', col: 'col-md-6' },
    ],
  },
];

const renderCamposComplementaresComConfig = (
  secoes: Array<{ titulo: string; campos: CampoComplementarConfig[] }>,
  dados: FuncionarioCamposComplementares,
  onChange: (campo: CampoComplementarKey, valor: string) => void
) => (
  <div className="mt-4">
    {secoes.map((secao) => (
      <div key={secao.titulo} className="mt-4">
        <h5 className="text-primary mb-3">{secao.titulo}</h5>
        <div className="row g-3">
          {secao.campos.map((config) => {
            const valor = dados[config.campo] || '';

            return (
              <div key={config.campo} className={config.col}>
                <label className="form-label">{config.label}</label>
                {config.options ? (
                  <select
                    className="form-select"
                    value={valor}
                    onChange={(event) => onChange(config.campo, event.target.value)}
                  >
                    <option value="">Selecione...</option>
                    {config.options.map((opcao) => (
                      <option key={opcao} value={opcao}>
                        {opcao}
                      </option>
                    ))}
                  </select>
                ) : config.type === 'textarea' ? (
                  <textarea
                    className="form-control"
                    rows={3}
                    value={valor}
                    placeholder={config.placeholder}
                    onChange={(event) => onChange(config.campo, event.target.value)}
                  />
                ) : (
                  <input
                    className="form-control"
                    type={config.type === 'date' ? 'date' : 'text'}
                    value={valor}
                    placeholder={config.placeholder}
                    onChange={(event) => onChange(config.campo, event.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    ))}
  </div>
);

const renderCamposComplementaresFuncionario = (
  dados: FuncionarioCamposComplementares,
  onChange: (campo: CampoComplementarKey, valor: string) => void
) =>
  renderCamposComplementaresComConfig(
    CAMPOS_COMPLEMENTARES_FORM_FUNCIONARIO,
    dados,
    onChange
  );

const renderCamposComplementaresFuncionarioContrato = (
  dados: FuncionarioCamposComplementares,
  onChange: (campo: CampoComplementarKey, valor: string) => void
) =>
  renderCamposComplementaresComConfig(
    CAMPOS_COMPLEMENTARES_FORM_FUNCIONARIO_CONTRATO,
    dados,
    onChange
  );

interface Funcionario extends FuncionarioCamposComplementares {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  funcao: string;
  cargo?: string | null;
  empresaId: string;
  empresaNome: string;
  setor?: string | null;
  equipamentoTitularId?: string | null;
  ativo: boolean;
  criarUsuario?: boolean;
  usuarioEmail?: string | null;
  authUid?: string | null;
  permissoesUsuario?: PermissaoUsuarioVinculada[];
  permissoesCustomizadas?: PermissaoUsuarioVinculada[];
  cadastroStatus?: StatusCadastroFuncionario;
  requisicaoFuncionarioId?: string | null;
  cadastradoPorUid?: string | null;
  cadastradoPorNome?: string | null;
  aprovadoPorUid?: string | null;
  aprovadoPorNome?: string | null;
}

interface EditandoFuncionario extends Funcionario {
  usuarioSenha?: string;
  modoPermissao?: 'existente' | 'customizada';
}

interface Empresa {
  id: string;
  nome: string;
}

interface FuncionarioComPermissoes extends Funcionario {
  permissoesVinculadas: PermissaoAcesso[];
  origensPermissao: string[];
  temPermissao: boolean;
}

interface FuncionarioForm extends FuncionarioCamposComplementares {
  nome: string;
  email: string;
  telefone: string;
  empresaId: string;
  funcao: string;
  cargo: string;
  setor: string;
  criarUsuario: boolean;
  usuarioEmail: string;
  usuarioSenha: string;
  modoPermissao: 'existente' | 'customizada';
  permissoesUsuario: PermissaoUsuarioVinculada[];
  permissoesCustomizadas: PermissaoUsuarioVinculada[];
}

const formInicial: FuncionarioForm = {
  nome: '',
  email: '',
  telefone: '',
  empresaId: '',
  funcao: '',
  cargo: '',
  setor: '',
  tipoCadastro: 'funcionario',
  matriculaEsocial: '',
  registroNumero: '',
  residencia: '',
  beneficiarios: '',
  dataNascimento: '',
  localNascimento: '',
  nacionalidade: '',
  estadoCivil: '',
  nomePai: '',
  nomeMae: '',
  rg: '',
  rgDataEmissao: '',
  rgOrgaoEmissor: '',
  tituloEleitoral: '',
  zonaEleitoral: '',
  secaoEleitoral: '',
  ctps: '',
  ctpsSerie: '',
  ctpsDataExpedicao: '',
  ctpsUf: '',
  cpf: '',
  cnh: '',
  cnhCategoria: '',
  documentoMilitar: '',
  cor: '',
  sexo: '',
  grauInstrucao: '',
  deficiencia: '',
  telefoneResidencial: '',
  telefoneCelular: '',
  cbo: '',
  dataAdmissao: '',
  salario: '',
  salarioTipo: '',
  horarioTrabalho: '',
  horarioIntervalo: '',
  fgts: '',
  opcaoFgts: '',
  contaVinculadaFgts: '',
  dataRetificacao: '',
  pisNumero: '',
  pisCadastradoEm: '',
  pisDomicilioBancario: '',
  pisBancoNumero: '',
  pisAgenciaCodigo: '',
  pisEnderecoAgencia: '',
  criarUsuario: false,
  usuarioEmail: '',
  usuarioSenha: '',
  modoPermissao: 'existente',
  permissoesUsuario: [],
  permissoesCustomizadas: [],
};

const aplicarMascaraTelefone = (valor: string) => {
  const apenasNumeros = valor.replace(/\D/g, '');

  if (apenasNumeros.length <= 10) {
    return apenasNumeros
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  return apenasNumeros
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2');
};

const emailEhValido = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const normalizarNomeSetor = (valor?: string | null) =>
  (valor || '').replace(/\s+/g, ' ').trim();

const normalizarTextoOpcional = (valor?: string | null) => (valor || '').trim();

const CAMPOS_TELEFONE_COMPLEMENTARES = new Set<CampoComplementarKey>([
  'telefoneResidencial',
  'telefoneCelular',
]);

const extrairCamposComplementares = (
  dados: FuncionarioCamposComplementares
): FuncionarioCamposComplementares => ({
  tipoCadastro: dados.tipoCadastro ?? 'funcionario',
  matriculaEsocial: normalizarTextoOpcional(dados.matriculaEsocial),
  registroNumero: normalizarTextoOpcional(dados.registroNumero),
  residencia: normalizarTextoOpcional(dados.residencia),
  beneficiarios: normalizarTextoOpcional(dados.beneficiarios),
  dataNascimento: normalizarTextoOpcional(dados.dataNascimento),
  localNascimento: normalizarTextoOpcional(dados.localNascimento),
  nacionalidade: normalizarTextoOpcional(dados.nacionalidade),
  estadoCivil: normalizarTextoOpcional(dados.estadoCivil),
  nomePai: normalizarTextoOpcional(dados.nomePai),
  nomeMae: normalizarTextoOpcional(dados.nomeMae),
  rg: normalizarTextoOpcional(dados.rg),
  rgDataEmissao: normalizarTextoOpcional(dados.rgDataEmissao),
  rgOrgaoEmissor: normalizarTextoOpcional(dados.rgOrgaoEmissor),
  tituloEleitoral: normalizarTextoOpcional(dados.tituloEleitoral),
  zonaEleitoral: normalizarTextoOpcional(dados.zonaEleitoral),
  secaoEleitoral: normalizarTextoOpcional(dados.secaoEleitoral),
  ctps: normalizarTextoOpcional(dados.ctps),
  ctpsSerie: normalizarTextoOpcional(dados.ctpsSerie),
  ctpsDataExpedicao: normalizarTextoOpcional(dados.ctpsDataExpedicao),
  ctpsUf: normalizarTextoOpcional(dados.ctpsUf),
  cpf: normalizarTextoOpcional(dados.cpf),
  cnh: normalizarTextoOpcional(dados.cnh),
  cnhCategoria: normalizarTextoOpcional(dados.cnhCategoria),
  documentoMilitar: normalizarTextoOpcional(dados.documentoMilitar),
  cor: normalizarTextoOpcional(dados.cor),
  sexo: normalizarTextoOpcional(dados.sexo),
  grauInstrucao: normalizarTextoOpcional(dados.grauInstrucao),
  deficiencia: normalizarTextoOpcional(dados.deficiencia),
  telefoneResidencial: normalizarTextoOpcional(dados.telefoneResidencial),
  telefoneCelular: normalizarTextoOpcional(dados.telefoneCelular),
  cbo: normalizarTextoOpcional(dados.cbo),
  dataAdmissao: normalizarTextoOpcional(dados.dataAdmissao),
  salario: normalizarTextoOpcional(dados.salario),
  salarioTipo: normalizarTextoOpcional(dados.salarioTipo),
  horarioTrabalho: normalizarTextoOpcional(dados.horarioTrabalho),
  horarioIntervalo: normalizarTextoOpcional(dados.horarioIntervalo),
  fgts: normalizarTextoOpcional(dados.fgts),
  opcaoFgts: normalizarTextoOpcional(dados.opcaoFgts),
  contaVinculadaFgts: normalizarTextoOpcional(dados.contaVinculadaFgts),
  dataRetificacao: normalizarTextoOpcional(dados.dataRetificacao),
  pisNumero: normalizarTextoOpcional(dados.pisNumero),
  pisCadastradoEm: normalizarTextoOpcional(dados.pisCadastradoEm),
  pisDomicilioBancario: normalizarTextoOpcional(dados.pisDomicilioBancario),
  pisBancoNumero: normalizarTextoOpcional(dados.pisBancoNumero),
  pisAgenciaCodigo: normalizarTextoOpcional(dados.pisAgenciaCodigo),
  pisEnderecoAgencia: normalizarTextoOpcional(dados.pisEnderecoAgencia),
});

const compararTexto = (valorA: string, valorB: string) =>
  valorA.localeCompare(valorB, 'pt-BR', { sensitivity: 'base' });

const PERMISSOES_AUTOMATICAS: AppPermission[] = [
  'dashboard_privado',
  'dashboard_publico',
];

const obterOrigensPermissao = (
  permissao: PermissaoAcesso,
  funcionario: Funcionario
) => {
  const regrasCombinadas = getMatchingScopeRuleLabels(permissao, funcionario);

  if (regrasCombinadas.length > 0) {
    return regrasCombinadas;
  }

  const origens: string[] = [];

  if (
    funcionario.setor &&
    (permissao.setores ?? []).some(
      (setor) => normalizeAccessValue(setor) === normalizeAccessValue(funcionario.setor)
    )
  ) {
    origens.push('setor');
  }

  if (
    funcionario.funcao &&
    (permissao.funcoes ?? []).some(
      (funcao) => normalizeAccessValue(funcao) === normalizeAccessValue(funcionario.funcao)
    )
  ) {
    origens.push('funcao');
  }

  if (
    funcionario.cargo &&
    (permissao.cargos ?? []).some(
      (cargo) => normalizeAccessValue(cargo) === normalizeAccessValue(funcionario.cargo)
    )
  ) {
    origens.push('cargo');
  }

  if (
    (funcionario.empresaId &&
      (permissao.empresasIds ?? []).includes(funcionario.empresaId)) ||
    (funcionario.empresaNome &&
      (permissao.empresasNomes ?? []).some(
        (empresa) => normalizeAccessValue(empresa) === normalizeAccessValue(funcionario.empresaNome)
      ))
  ) {
    origens.push('empresa');
  }

  return origens;
};

const filtrarPermissoesEditaveis = (permissoes?: AppPermission[] | string[] | null) =>
  (permissoes ?? []).filter(
    (permission): permission is AppPermission =>
      !PERMISSOES_AUTOMATICAS.includes(permission as AppPermission)
  );

const ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'Visualizar',
  create: 'Criar',
  edit: 'Editar',
  delete: 'Excluir',
};

const ACTIONS_ORDER: PermissionAction[] = ['view', 'create', 'edit', 'delete'];
const CUSTOM_PERMISSION_ID = 'custom-permission';

const montarNomePermissaoPersonalizada = (nomeFuncionario: string) =>
  `Permissao personalizada - ${(nomeFuncionario || '').replace(/\s+/g, ' ').trim() || 'Funcionario'}`;

const criarPermissaoUsuarioVinculada = (
  permissao: PermissaoAcesso,
  override?: Partial<PermissaoUsuarioVinculada>
): PermissaoUsuarioVinculada => {
  const rolePadrao = override?.rolePadrao ?? permissao.rolePadrao;
  const regrasTelas = normalizePermissionRules(
    override?.regrasTelas ?? permissao.regrasTelas,
    override?.permissoes ?? permissao.permissoes,
    rolePadrao
  ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));

  return {
    permissaoId: override?.permissaoId ?? permissao.id ?? '',
    nome: override?.nome ?? permissao.nome,
    rolePadrao,
    regrasTelas,
    permissoes: override?.permissoes ?? rulesToPermissions(regrasTelas),
  };
};

const criarPermissaoCustomizada = (
  nomeFuncionario: string,
  permissaoAtual?: PermissaoUsuarioVinculada | null
): PermissaoUsuarioVinculada => ({
  permissaoId:
    permissaoAtual?.permissaoId && permissaoAtual.permissaoId !== CUSTOM_PERMISSION_ID
      ? permissaoAtual.permissaoId
      : CUSTOM_PERMISSION_ID,
  nome: montarNomePermissaoPersonalizada(nomeFuncionario),
  rolePadrao: permissaoAtual?.rolePadrao ?? 'viewer',
  regrasTelas: permissaoAtual?.regrasTelas ?? [],
  permissoes: permissaoAtual?.permissoes ?? [],
});

const normalizarPermissoesUsuarioPersistidas = (
  permissoes: PermissaoUsuarioVinculada[] = []
) =>
  permissoes.map((permissaoUsuario) => {
    const regrasTelas = normalizePermissionRules(
      permissaoUsuario.regrasTelas,
      permissaoUsuario.permissoes,
      permissaoUsuario.rolePadrao
    ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));

    return {
      ...permissaoUsuario,
      regrasTelas,
      permissoes: rulesToPermissions(regrasTelas),
    };
  });

const FuncionariosAdmin: React.FC = () => {
  const {
    canCreate,
    canDelete,
    canUpdate,
    isViewOnly,
  } = usePermissionMode('funcionarios');
  const { presetConfigs, screens } = useAccessCatalog();
  const { user } = useUser();
  const [lista, setLista] = useState<Funcionario[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [form, setForm] = useState<FuncionarioForm>(formInicial);
  const [editando, setEditando] = useState<EditandoFuncionario | null>(null);
  const [loading, setLoading] = useState(false);
  const [permissoesAcesso, setPermissoesAcesso] = useState<PermissaoAcesso[]>([]);
  const [filtroUsuario, setFiltroUsuario] = useState('todos');
  const [filtroAtivo, setFiltroAtivo] = useState('todos');
  const [filtroBusca, setFiltroBusca] = useState('');
  const [paginaAtual, setPaginaAtual] = useState(1);
  const { cargos, loading: loadingCargos } = useCargo();
  const { funcoes, loading: loadingFuncoes } = useFuncoes();
  const { setores, loading: loadingSetores } = useSetores();
  const itensPorPagina = 10;
  const setorUsuario = normalizarNomeSetor(user?.setor);
  const podeAprovarDireto =
    user?.role === 'departamento_pessoal' ||
    user?.screenRoles?.requisicoes_funcionarios === 'admin' ||
    user?.permissions.includes('requisicoes_funcionarios') ||
    false;
  const adminDoSetor =
    !podeAprovarDireto &&
    (user?.permissionActions?.funcionarios?.includes('create') ?? false) &&
    !!setorUsuario;

  const presetLabels = useMemo(
    () =>
      Object.fromEntries(
        presetConfigs.map((preset) => [preset.role, preset.label])
      ) as Record<PermissionPresetRole, string>,
    [presetConfigs]
  );

  useEffect(() => {
    void carregarFuncionarios();
    void carregarEmpresas();
    void carregarPermissoesAcesso();
  }, []);

  useEffect(() => {
    if (!adminDoSetor) return;

    setForm((estadoAtual) =>
      estadoAtual.setor === setorUsuario
        ? estadoAtual
        : { ...estadoAtual, setor: setorUsuario }
    );
  }, [adminDoSetor, setorUsuario]);

  const carregarFuncionarios = async () => {
    setLoading(true);
    const snapshot = await getDocs(collection(db, firestoreCollections.funcionarios));
    const funcionarios = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<Funcionario, 'id'>),
      }))
      .sort((a, b) => compararTexto(a.nome, b.nome));

    setLista(funcionarios);
    setLoading(false);
  };

  const carregarEmpresas = async () => {
    const snapshot = await getDocs(collection(db, firestoreCollections.empresas));
    const empresasCarregadas = snapshot.docs.map((registro) => ({
      id: registro.id,
      ...(registro.data() as Omit<Empresa, 'id'>),
    }));

    setEmpresas(empresasCarregadas);

    if (empresasCarregadas.length === 1) {
      setForm((estadoAtual) => ({
        ...estadoAtual,
        empresaId: empresasCarregadas[0].id,
      }));
    }
  };

  const carregarPermissoesAcesso = async () => {
    const snapshot = await getDocs(collection(db, firestoreCollections.permissoesAcesso));
    const permissoes = snapshot.docs
      .map((registro) => ({
        id: registro.id,
        ...(registro.data() as Omit<PermissaoAcesso, 'id'>),
      }))
      .sort((a, b) => compararTexto(a.nome, b.nome));

    setPermissoesAcesso(permissoes);
  };

  const validarEmailDuplicado = async (email: string, funcionarioId?: string) => {
    const usuariosQuery = query(
      collection(db, firestoreCollections.funcionarios),
      where('usuarioEmail', '==', email)
    );
    const snapshot = await getDocs(usuariosQuery);

    if (snapshot.empty) return false;

    return snapshot.docs.some((registro) => registro.id !== funcionarioId);
  };

  const funcionarioPertenceAoSetorUsuario = (funcionario?: { setor?: string | null }) => {
    if (!adminDoSetor) return true;

    return normalizarNomeSetor(funcionario?.setor) === setorUsuario;
  };

  const montarPayload = (
    dados: FuncionarioCamposComplementares & {
      nome: string;
      email: string;
      telefone: string;
      empresaId: string;
      empresaNome: string;
      funcao?: string | null;
      cargo?: string | null;
      setor?: string | null;
      ativo?: boolean;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      modoPermissao?: 'existente' | 'customizada';
      permissoesUsuario?: PermissaoUsuarioVinculada[];
      permissoesCustomizadas?: PermissaoUsuarioVinculada[];
      cadastroStatus?: StatusCadastroFuncionario;
      requisicaoFuncionarioId?: string | null;
      cadastradoPorUid?: string | null;
      cadastradoPorNome?: string | null;
      aprovadoPorUid?: string | null;
      aprovadoPorNome?: string | null;
    },
    authUid: string | null
  ) => {
    const modoPermissao = dados.modoPermissao ?? 'existente';
    const camposComplementares = extrairCamposComplementares(dados);

    return {
      nome: dados.nome,
      email: dados.email,
      telefone: dados.telefone,
      funcao: (dados.funcao || '').trim(),
      cargo: (dados.cargo || '').trim(),
      empresaId: dados.empresaId,
      empresaNome: dados.empresaNome,
      setor: normalizarNomeSetor(dados.setor),
      equipamentoTitularId: null,
      ativo: dados.ativo ?? true,
      criarUsuario: !!dados.criarUsuario,
      usuarioEmail: dados.criarUsuario ? dados.usuarioEmail || null : null,
      permissoesUsuario:
        dados.criarUsuario && modoPermissao === 'existente'
          ? normalizarPermissoesUsuarioPersistidas(dados.permissoesUsuario ?? [])
          : [],
      permissoesCustomizadas:
        dados.criarUsuario && modoPermissao === 'customizada'
          ? normalizarPermissoesUsuarioPersistidas(dados.permissoesCustomizadas ?? [])
          : [],
      authUid,
      cadastroStatus: dados.cadastroStatus ?? 'aprovado',
      requisicaoFuncionarioId: dados.requisicaoFuncionarioId ?? null,
      cadastradoPorUid: dados.cadastradoPorUid ?? null,
      cadastradoPorNome: dados.cadastradoPorNome ?? null,
      aprovadoPorUid: dados.aprovadoPorUid ?? null,
      aprovadoPorNome: dados.aprovadoPorNome ?? null,
      ...camposComplementares,
    };
  };

  const validarFormulario = async (
    dados: {
      id?: string;
      nome: string;
      email: string;
      empresaId: string;
      funcao?: string | null;
      cargo?: string | null;
      setor?: string | null;
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      usuarioSenha?: string;
      authUid?: string | null;
      modoPermissao?: 'existente' | 'customizada';
      permissoesUsuario?: PermissaoUsuarioVinculada[];
      permissoesCustomizadas?: PermissaoUsuarioVinculada[];
    }
  ) => {
    if (!dados.nome || !dados.email) {
      Swal.fire('Atencao', 'Nome e e-mail sao obrigatorios.', 'warning');
      return false;
    }

    if (!emailEhValido(dados.email)) {
      Swal.fire('Erro', 'Digite um e-mail valido.', 'error');
      return false;
    }

    if (!dados.empresaId) {
      Swal.fire('Atencao', 'Selecione uma empresa.', 'warning');
      return false;
    }

    if (!dados.funcao || !dados.funcao.trim()) {
      Swal.fire('Atencao', 'Selecione uma funcao.', 'warning');
      return false;
    }

    if (!normalizarNomeSetor(dados.setor)) {
      Swal.fire('Atencao', 'Selecione um setor.', 'warning');
      return false;
    }

    if (
      adminDoSetor &&
      normalizarNomeSetor(dados.setor) !== setorUsuario
    ) {
      Swal.fire(
        'Atencao',
        'Voce pode cadastrar funcionarios apenas para o seu proprio setor.',
        'warning'
      );
      return false;
    }

    if (dados.criarUsuario) {
      if (!emailEhValido(dados.usuarioEmail || '')) {
        Swal.fire('Erro', 'O usuario deve ser um e-mail valido.', 'error');
        return false;
      }

      if (
        !dados.authUid &&
        (!dados.usuarioSenha ||
          dados.usuarioSenha.length < appConfig.auth.minPasswordLength)
      ) {
        Swal.fire(
          'Erro',
          `A senha deve ter pelo menos ${appConfig.auth.minPasswordLength} caracteres.`,
          'error'
        );
        return false;
      }

      const emailDuplicado = await validarEmailDuplicado(
        dados.usuarioEmail || '',
        dados.id
      );

      if (emailDuplicado && !dados.authUid) {
        Swal.fire('Erro', 'Este e-mail ja esta cadastrado como usuario.', 'error');
        return false;
      }

      const permissoesDiretas = normalizarPermissoesUsuarioPersistidas(
        dados.permissoesUsuario ?? []
      );
      const permissoesCustomizadas = normalizarPermissoesUsuarioPersistidas(
        dados.permissoesCustomizadas ?? []
      );
      const possuiPermissaoExistente =
        (dados.modoPermissao ?? 'existente') === 'existente' &&
        permissoesDiretas.some((permissao) => (permissao.regrasTelas ?? []).length > 0);
      const possuiPermissaoCustomizada =
        dados.modoPermissao === 'customizada' &&
        permissoesCustomizadas.some((permissao) => (permissao.regrasTelas ?? []).length > 0);

      if (!possuiPermissaoExistente && !possuiPermissaoCustomizada) {
        Swal.fire(
          'Atencao',
          'Selecione uma permissao existente ou monte uma permissao personalizada para o funcionario.',
          'warning'
        );
        return false;
      }
    }

    return true;
  };

  const persistirPermissaoPersonalizada = async (
    dados: {
      id?: string;
      nome: string;
      criarUsuario?: boolean;
      modoPermissao?: 'existente' | 'customizada';
      permissoesCustomizadas?: PermissaoUsuarioVinculada[];
    },
    funcionarioId: string
  ) => {
    const permissoesNormalizadas = normalizarPermissoesUsuarioPersistidas(
      dados.permissoesCustomizadas ?? []
    );
    const permissaoCustomizada = permissoesNormalizadas[0] ?? null;
    const permissaoCustomizadaIdExistente =
      (dados.permissoesCustomizadas ?? []).find(
        (permissao) => permissao.permissaoId && permissao.permissaoId !== CUSTOM_PERMISSION_ID
      )?.permissaoId ?? null;

    if (
      !dados.criarUsuario ||
      dados.modoPermissao !== 'customizada' ||
      !permissaoCustomizada ||
      (permissaoCustomizada.regrasTelas ?? []).length === 0
    ) {
      if (permissaoCustomizadaIdExistente) {
        await deleteDoc(doc(db, firestoreCollections.permissoesAcesso, permissaoCustomizadaIdExistente));
      }

      return [] as PermissaoUsuarioVinculada[];
    }

    const nomePermissao = montarNomePermissaoPersonalizada(dados.nome);
    const payloadPermissao: Omit<PermissaoAcesso, 'id'> & { atualizadoEm: Date; criadoEm?: Date } = {
      nome: nomePermissao,
      rolePadrao: permissaoCustomizada.rolePadrao,
      permissoes: rulesToPermissions(permissaoCustomizada.regrasTelas ?? []),
      regrasTelas: permissaoCustomizada.regrasTelas ?? [],
      regrasEscopo: [
        {
          funcionarioId,
          funcionarioNome: (dados.nome || '').replace(/\s+/g, ' ').trim(),
        },
      ],
      setores: [],
      funcoes: [],
      cargos: [],
      empresasIds: [],
      funcionariosIds: [funcionarioId],
      empresasNomes: [],
      funcionariosNomes: [(dados.nome || '').replace(/\s+/g, ' ').trim()],
      atualizadoEm: new Date(),
    };

    let permissaoId = permissaoCustomizadaIdExistente;

    if (permissaoId) {
      await updateDoc(doc(db, firestoreCollections.permissoesAcesso, permissaoId), payloadPermissao);
    } else {
      const permissaoRef = await addDoc(collection(db, firestoreCollections.permissoesAcesso), {
        ...payloadPermissao,
        criadoEm: new Date(),
      });
      permissaoId = permissaoRef.id;
    }

    return [
      {
        ...permissaoCustomizada,
        permissaoId,
        nome: nomePermissao,
      },
    ];
  };

  const salvar = async () => {
    if (!canCreate) return;
    const formularioValido = await validarFormulario(form);
    if (!formularioValido) return;

    const empresa = empresas.find((item) => item.id === form.empresaId);
    let authUid: string | null = null;

    try {
      setLoading(true);

      if (form.criarUsuario) {
        const credenciais = await createUserWithEmailAndPassword(
          authAdmin,
          form.usuarioEmail,
          form.usuarioSenha
        );
        authUid = credenciais.user.uid;
      }

      const payloadBase = montarPayload(
        {
          ...form,
          empresaNome: empresa?.nome || '',
          ativo: podeAprovarDireto,
          cadastroStatus: podeAprovarDireto ? 'aprovado' : 'pendente_aprovacao',
          cadastradoPorUid: user?.uid || null,
          cadastradoPorNome: user?.displayName || user?.email || null,
          aprovadoPorUid: podeAprovarDireto ? user?.uid || null : null,
          aprovadoPorNome: podeAprovarDireto
            ? user?.displayName || user?.email || null
            : null,
        },
        authUid
      );

      const funcionarioRef = await addDoc(collection(db, firestoreCollections.funcionarios), {
        ...payloadBase,
        criadoEm: new Date(),
      });

      const permissoesCustomizadas = await persistirPermissaoPersonalizada(form, funcionarioRef.id);

      if (form.criarUsuario && form.modoPermissao === 'customizada') {
        await updateDoc(doc(db, firestoreCollections.funcionarios, funcionarioRef.id), {
          permissoesUsuario: [],
          permissoesCustomizadas,
        });
      }

      if (!podeAprovarDireto) {
        const requisicao: Omit<RequisicaoFuncionario, 'id'> = {
          funcionarioId: funcionarioRef.id,
          status: 'pendente',
          solicitanteUid: user?.uid || null,
          solicitanteNome: user?.displayName || null,
          solicitanteEmail: user?.email || null,
          setorSolicitante: user?.setor || null,
          dadosFuncionario: {
            nome: payloadBase.nome,
            email: payloadBase.email,
            telefone: payloadBase.telefone,
            empresaId: payloadBase.empresaId,
            empresaNome: payloadBase.empresaNome,
            funcao: payloadBase.funcao,
            cargo: payloadBase.cargo,
            setor: payloadBase.setor,
            criarUsuario: payloadBase.criarUsuario,
            usuarioEmail: payloadBase.usuarioEmail,
            permissoesUsuario:
              form.modoPermissao === 'existente' ? payloadBase.permissoesUsuario : [],
            permissoesCustomizadas:
              form.modoPermissao === 'customizada' ? permissoesCustomizadas : [],
            ...extrairCamposComplementares(payloadBase),
          },
          criadoEm: new Date(),
          aprovadoEm: null,
          aprovadoPorUid: null,
          aprovadoPorNome: null,
        };

        const requisicaoRef = await addDoc(
          collection(db, firestoreCollections.requisicoesFuncionarios),
          requisicao
        );

        await updateDoc(doc(db, firestoreCollections.funcionarios, funcionarioRef.id), {
          requisicaoFuncionarioId: requisicaoRef.id,
        });
      }

      Swal.fire(
        'Sucesso!',
        podeAprovarDireto
          ? 'Funcionario cadastrado.'
          : 'Cadastro enviado para aprovacao do DP.',
        'success'
      );
      setForm({
        ...formInicial,
        empresaId: empresas.length === 1 ? empresas[0].id : '',
        setor: adminDoSetor ? setorUsuario : '',
      });
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao salvar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const salvarEdicao = async () => {
    if (!canUpdate) return;
    if (!editando) return;
    if (!funcionarioPertenceAoSetorUsuario(editando)) {
      Swal.fire('Atencao', 'Voce pode editar apenas funcionarios do seu setor.', 'warning');
      return;
    }

    const formularioValido = await validarFormulario(editando);
    if (!formularioValido) return;

    const empresa = empresas.find((item) => item.id === editando.empresaId);
    let authUid = editando.authUid || null;

    try {
      setLoading(true);

      if (editando.criarUsuario && !editando.authUid) {
        const credenciais = await createUserWithEmailAndPassword(
          authAdmin,
          editando.usuarioEmail || '',
          editando.usuarioSenha || ''
        );
        authUid = credenciais.user.uid;
      }

      const permissoesCustomizadas = await persistirPermissaoPersonalizada(editando, editando.id);

      await updateDoc(
        doc(db, firestoreCollections.funcionarios, editando.id),
        montarPayload(
          {
            ...editando,
            empresaNome: empresa?.nome || editando.empresaNome,
            permissoesCustomizadas,
          },
          authUid
        )
      );

      Swal.fire('Sucesso!', 'Funcionario atualizado.', 'success');
      setEditando(null);
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar funcionario.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const ativarDesativar = async (funcionario: Funcionario) => {
    if (!canDelete) return;
    if (!funcionarioPertenceAoSetorUsuario(funcionario)) {
      Swal.fire('Atencao', 'Voce pode alterar apenas funcionarios do seu setor.', 'warning');
      return;
    }
    const confirmacao = await Swal.fire({
      title: funcionario.ativo ? 'Desativar funcionario?' : 'Ativar funcionario?',
      text: funcionario.ativo
        ? 'Ele nao podera mais acessar o sistema.'
        : 'Ele voltara a ter acesso ao sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: funcionario.ativo ? 'Desativar' : 'Ativar',
      cancelButtonText: 'Cancelar',
    });

    if (!confirmacao.isConfirmed) return;

    try {
      setLoading(true);
      await updateDoc(doc(db, firestoreCollections.funcionarios, funcionario.id), {
        ativo: !funcionario.ativo,
      });

      Swal.fire(
        'Sucesso!',
        `Funcionario ${funcionario.ativo ? 'desativado' : 'ativado'}.`,
        'success'
      );
      await carregarFuncionarios();
      await carregarPermissoesAcesso();
    } catch (error: any) {
      Swal.fire('Erro', error.message || 'Erro ao atualizar status.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const exportarCSV = () => {
    const linhas = [
      [
        'Tipo de cadastro',
        'Nome',
        'Email',
        'Telefone',
        'Telefone celular',
        'CPF',
        'RG',
        'Funcao',
        'Cargo',
        'Empresa',
        'Setor',
        'Data admissao',
        'Usuario',
        'Status',
      ],
      ...lista.map((funcionario) => [
        getTipoCadastroLabel(funcionario.tipoCadastro),
        funcionario.nome,
        funcionario.email,
        funcionario.telefone,
        funcionario.telefoneCelular || '',
        funcionario.cpf || '',
        funcionario.rg || '',
        funcionario.funcao || '',
        funcionario.cargo || '',
        funcionario.empresaNome,
        funcionario.setor || '',
        funcionario.dataAdmissao || '',
        funcionario.usuarioEmail || '',
        funcionario.ativo ? 'Ativo' : 'Inativo',
      ]),
    ];

    const csv = linhas
      .map((linha) =>
        linha.map((coluna) => `"${(coluna || '').toString().replace(/"/g, '""')}"`).join(';')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'funcionarios.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const setoresDisponiveis = useMemo(() => {
    const setoresMap = new Map<string, string>();

    [...setores.map((setor) => setor.nome), ...lista.map((funcionario) => funcionario.setor || '')]
      .forEach((nome) => {
        const nomeNormalizado = normalizarNomeSetor(nome);

        if (!nomeNormalizado) return;

        const chave = nomeNormalizado.toLocaleLowerCase('pt-BR');

        if (!setoresMap.has(chave)) {
          setoresMap.set(chave, nomeNormalizado);
        }
      });

    return Array.from(setoresMap.values()).sort(compararTexto);
  }, [lista, setores]);

  const funcoesDisponiveis = useMemo(
    () =>
      [...funcoes]
        .map((funcao) => funcao.nome.trim())
        .filter(Boolean)
        .sort(compararTexto),
    [funcoes]
  );

  const cargosDisponiveis = useMemo(
    () =>
      [...cargos]
        .map((cargo) => cargo.nome.trim())
        .filter(Boolean)
        .sort(compararTexto),
    [cargos]
  );

  const listaFiltrada = useMemo(() => {
    return lista.filter((funcionario) => {
      if (!funcionarioPertenceAoSetorUsuario(funcionario)) return false;
      if (filtroUsuario === 'com' && !funcionario.criarUsuario) return false;
      if (filtroUsuario === 'sem' && funcionario.criarUsuario) return false;
      if (filtroAtivo === 'ativos' && !funcionario.ativo) return false;
      if (filtroAtivo === 'inativos' && funcionario.ativo) return false;
      if (
        filtroBusca &&
        !funcionario.nome.toLowerCase().includes(filtroBusca.toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [filtroAtivo, filtroBusca, filtroUsuario, lista, adminDoSetor, setorUsuario]);

  const funcionariosComPermissoes = useMemo<FuncionarioComPermissoes[]>(
    () =>
      lista
        .filter((funcionario) => funcionarioPertenceAoSetorUsuario(funcionario))
        .map((funcionario) => {
        const overridesMap = new Map(
          (funcionario.permissoesUsuario ?? []).map((permissao) => [
            permissao.permissaoId,
            permissao,
          ])
        );
        const permissoesComOrigem = permissoesAcesso
          .map((permissao) => ({
            permissao,
            origens: obterOrigensPermissao(permissao, funcionario),
          }))
          .filter((item) => item.origens.length > 0);
        const permissaoDiretaSelecionada = (funcionario.permissoesUsuario ?? [])[0] ?? null;
        const usarPermissoesExplicitas =
          !!permissaoDiretaSelecionada || (funcionario.permissoesCustomizadas ?? []).length > 0;

        const permissoesVinculadas = (usarPermissoesExplicitas ? [] : permissoesComOrigem)
          .map((item) => {
            const override = item.permissao.id
              ? overridesMap.get(item.permissao.id)
              : undefined;

            if (!override) return item.permissao;

            return {
              ...item.permissao,
              rolePadrao: override.rolePadrao,
              permissoes: override.permissoes,
            };
          })
          .filter((permissao) => filtrarPermissoesEditaveis(permissao.permissoes).length > 0);
        const permissaoDiretaBase = permissoesAcesso.find(
          (permissao) => permissao.id === permissaoDiretaSelecionada?.permissaoId
        );
        const permissaoDireta = permissaoDiretaSelecionada
          ? {
              ...(permissaoDiretaBase ?? {
                id: permissaoDiretaSelecionada.permissaoId,
                nome: permissaoDiretaSelecionada.nome,
                rolePadrao: permissaoDiretaSelecionada.rolePadrao,
                permissoes: permissaoDiretaSelecionada.permissoes,
                regrasTelas: permissaoDiretaSelecionada.regrasTelas,
                regrasEscopo: [],
                setores: [],
                funcoes: [],
                cargos: [],
                empresasIds: [],
                funcionariosIds: [],
                empresasNomes: [],
                funcionariosNomes: [],
              }),
              rolePadrao: permissaoDiretaSelecionada.rolePadrao,
              permissoes: permissaoDiretaSelecionada.permissoes,
              regrasTelas: permissaoDiretaSelecionada.regrasTelas,
            }
          : null;
        const permissoesCustomizadas = normalizarPermissoesUsuarioPersistidas(
          funcionario.permissoesCustomizadas ?? []
        )
          .filter((permissao) => (permissao.regrasTelas ?? []).length > 0)
          .map((permissao) => ({
            id: permissao.permissaoId,
            nome: permissao.nome,
            rolePadrao: permissao.rolePadrao,
            permissoes: permissao.permissoes,
            regrasTelas: permissao.regrasTelas,
            regrasEscopo: [],
            setores: [],
            funcoes: [],
            cargos: [],
            empresasIds: [],
            funcionariosIds: [],
            empresasNomes: [],
            funcionariosNomes: [],
          } satisfies PermissaoAcesso));
        const origensPermissao = Array.from(
          new Set(
            [
              ...(usarPermissoesExplicitas ? [] : permissoesComOrigem.flatMap((item) => item.origens)),
              ...(permissaoDireta ? ['permissao selecionada'] : []),
              ...(permissoesCustomizadas.length > 0 ? ['permissao personalizada'] : []),
            ]
          )
        ).sort(compararTexto);

        return {
          ...funcionario,
          permissoesVinculadas: [
            ...permissoesVinculadas,
            ...(permissaoDireta ? [permissaoDireta] : []),
            ...permissoesCustomizadas,
          ],
          origensPermissao,
          temPermissao:
            permissoesVinculadas.length > 0 || !!permissaoDireta || permissoesCustomizadas.length > 0,
        };
      }),
    [lista, permissoesAcesso, adminDoSetor, setorUsuario]
  );

  const totalPaginas = Math.max(1, Math.ceil(listaFiltrada.length / itensPorPagina));
  const paginaCorrigida = Math.min(paginaAtual, totalPaginas);
  const listaPaginada = funcionariosComPermissoes.filter((funcionario) =>
    listaFiltrada.some((item) => item.id === funcionario.id)
  ).slice(
    (paginaCorrigida - 1) * itensPorPagina,
    paginaCorrigida * itensPorPagina
  );

  const abrirEdicao = (funcionario: Funcionario) => {
    if (!canUpdate) return;
    if (!funcionarioPertenceAoSetorUsuario(funcionario)) return;
    setEditando({
      ...funcionario,
      modoPermissao:
        (funcionario.permissoesCustomizadas ?? []).length > 0 ? 'customizada' : 'existente',
      usuarioSenha: '',
    });
  };

  const atualizarCampoComplementarForm = (campo: CampoComplementarKey, valor: string) => {
    setForm((estadoAtual) => ({
      ...estadoAtual,
      [campo]: CAMPOS_TELEFONE_COMPLEMENTARES.has(campo)
        ? aplicarMascaraTelefone(valor)
        : valor,
    }));
  };

  const atualizarCampoComplementarEdicao = (campo: CampoComplementarKey, valor: string) => {
    setEditando((estadoAtual) =>
      estadoAtual
        ? {
            ...estadoAtual,
            [campo]: CAMPOS_TELEFONE_COMPLEMENTARES.has(campo)
              ? aplicarMascaraTelefone(valor)
              : valor,
          }
        : estadoAtual
    );
  };

  const selecionarModoPermissaoForm = (modo: 'existente' | 'customizada') => {
    setForm((estadoAtual) => ({
      ...estadoAtual,
      modoPermissao: modo,
      permissoesCustomizadas:
        modo === 'customizada' && (estadoAtual.permissoesCustomizadas ?? []).length === 0
          ? [criarPermissaoCustomizada(estadoAtual.nome)]
          : estadoAtual.permissoesCustomizadas,
    }));
  };

  const selecionarModoPermissaoEdicao = (modo: 'existente' | 'customizada') => {
    setEditando((estadoAtual) =>
      estadoAtual
        ? {
            ...estadoAtual,
            modoPermissao: modo,
            permissoesCustomizadas:
              modo === 'customizada' && (estadoAtual.permissoesCustomizadas ?? []).length === 0
                ? [criarPermissaoCustomizada(estadoAtual.nome)]
                : estadoAtual.permissoesCustomizadas,
          }
        : estadoAtual
    );
  };

  const selecionarPermissaoExistenteForm = (permissaoId: string) => {
    setForm((estadoAtual) => {
      const permissaoSelecionada = permissoesAcesso.find((permissao) => permissao.id === permissaoId);

      return {
        ...estadoAtual,
        modoPermissao: 'existente',
        permissoesUsuario: permissaoSelecionada
          ? [criarPermissaoUsuarioVinculada(permissaoSelecionada)]
          : [],
      };
    });
  };

  const selecionarPermissaoExistenteEdicao = (permissaoId: string) => {
    setEditando((estadoAtual) => {
      if (!estadoAtual) return estadoAtual;

      const permissaoSelecionada = permissoesAcesso.find((permissao) => permissao.id === permissaoId);

      return {
        ...estadoAtual,
        modoPermissao: 'existente',
        permissoesUsuario: permissaoSelecionada
          ? [criarPermissaoUsuarioVinculada(permissaoSelecionada)]
          : [],
      };
    });
  };

  const atualizarPermissaoUsuarioForm = (
    permissaoId: string,
    atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
  ) => {
    setForm((estadoAtual) => ({
      ...estadoAtual,
      permissoesUsuario: (estadoAtual.permissoesUsuario ?? []).map((permissao) =>
        permissao.permissaoId === permissaoId ? atualizar(permissao) : permissao
      ),
    }));
  };

  const atualizarPermissaoUsuarioEdicao = (
    permissaoId: string,
    atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
  ) => {
    setEditando((estadoAtual) =>
      estadoAtual
        ? {
            ...estadoAtual,
            permissoesUsuario: (estadoAtual.permissoesUsuario ?? []).map((permissao) =>
              permissao.permissaoId === permissaoId ? atualizar(permissao) : permissao
            ),
          }
        : estadoAtual
    );
  };

  const atualizarPermissaoCustomizadaForm = (
    atualizar: (permissao: PermissaoUsuarioVinculada | null) => PermissaoUsuarioVinculada | null
  ) => {
    setForm((estadoAtual) => {
      const permissaoAtual = (estadoAtual.permissoesCustomizadas ?? [])[0] ?? null;
      const permissaoAtualizada = atualizar(permissaoAtual);

      return {
        ...estadoAtual,
        permissoesCustomizadas: permissaoAtualizada ? [permissaoAtualizada] : [],
      };
    });
  };

  const atualizarPermissaoCustomizadaEdicao = (
    atualizar: (permissao: PermissaoUsuarioVinculada | null) => PermissaoUsuarioVinculada | null
  ) => {
    setEditando((estadoAtual) => {
      if (!estadoAtual) return estadoAtual;

      const permissaoAtual = (estadoAtual.permissoesCustomizadas ?? [])[0] ?? null;
      const permissaoAtualizada = atualizar(permissaoAtual);

      return {
        ...estadoAtual,
        permissoesCustomizadas: permissaoAtualizada ? [permissaoAtualizada] : [],
      };
    });
  };

  const renderPermissoesAutomaticas = (
    funcionario: {
      nome: string;
      criarUsuario?: boolean;
      modoPermissao?: 'existente' | 'customizada';
      permissoesUsuario?: PermissaoUsuarioVinculada[];
    },
    atualizarPermissao: (
      permissaoId: string,
      atualizar: (permissao: PermissaoUsuarioVinculada) => PermissaoUsuarioVinculada
    ) => void,
    selecionarModoPermissao: (modo: 'existente' | 'customizada') => void,
    selecionarPermissaoExistente: (permissaoId: string) => void
  ) => {
    if (!funcionario.criarUsuario) return null;

    const permissaoSelecionada = (funcionario.permissoesUsuario ?? [])[0] ?? null;
    const permissaoBase = permissoesAcesso.find(
      (permissao) => permissao.id === permissaoSelecionada?.permissaoId
    );
    const regrasBase = normalizePermissionRules(
      permissaoBase?.regrasTelas,
      permissaoBase?.permissoes,
      permissaoBase?.rolePadrao ?? permissaoSelecionada?.rolePadrao ?? 'viewer'
    ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));
    const regrasUsuario = normalizePermissionRules(
      permissaoSelecionada?.regrasTelas,
      permissaoSelecionada?.permissoes,
      permissaoSelecionada?.rolePadrao ?? permissaoBase?.rolePadrao ?? 'viewer'
    ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));

    return (
      <div className="border rounded p-3 mt-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <strong>Permissao do login</strong>
            <div className="text-muted small">
              Selecione uma permissao cadastrada pelo DP e ajuste o role e as acoes liberadas para este funcionario.
            </div>
          </div>
          <span className="badge bg-light text-dark">
            {permissaoSelecionada ? '1 permissao selecionada' : 'Nenhuma permissao selecionada'}
          </span>
        </div>

        <div className="row g-3 mb-3">
          <div className="col-md-6">
            <label className="form-label">Modo</label>
            <select
              className="form-select"
              value={funcionario.modoPermissao ?? 'existente'}
              onChange={(event) =>
                selecionarModoPermissao(event.target.value as 'existente' | 'customizada')
              }
            >
              <option value="existente">Usar permissao cadastrada</option>
              <option value="customizada">Criar permissao personalizada</option>
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label">Permissao cadastrada</label>
            <select
              className="form-select"
              value={permissaoSelecionada?.permissaoId ?? ''}
              onChange={(event) => selecionarPermissaoExistente(event.target.value)}
            >
              <option value="">Selecione uma permissao</option>
              {permissoesAcesso
                .slice()
                .sort((a, b) => compararTexto(a.nome, b.nome))
                .map((permissao) => (
                  <option key={permissao.id} value={permissao.id}>
                    {permissao.nome}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {!permissaoSelecionada ? (
          <div className="alert alert-secondary mb-0">
            Escolha uma permissao cadastrada para liberar o login deste funcionario.
          </div>
        ) : (
          <div className="col-12">
            <div className="border rounded p-3 h-100 bg-white">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <h3 className="h6 mb-1">{permissaoSelecionada.nome}</h3>
                </div>

                <div style={{ minWidth: 220 }}>
                  <label className="form-label mb-1">Role da permissao</label>
                  <select
                    className="form-select form-select-sm"
                    value={permissaoSelecionada.rolePadrao}
                    onChange={(event) =>
                      atualizarPermissao(
                        permissaoSelecionada.permissaoId,
                        (permissaoAtual) => ({
                          ...permissaoAtual,
                          rolePadrao: event.target.value as PermissionPresetRole,
                        })
                      )
                    }
                  >
                    {presetConfigs.map((preset) => (
                      <option key={preset.role} value={preset.role}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-2">
                <strong>Role atual:</strong> {presetLabels[permissaoSelecionada.rolePadrao]}
              </div>

              <div className="d-flex align-items-center fw-semibold small text-muted border-bottom pb-2 mb-2">
                <div className="flex-grow-1">Tela liberada pelo DP</div>
                {ACTIONS_ORDER.map((action) => (
                  <div key={action} style={{ width: 82, textAlign: 'center' }}>
                    {ACTION_LABELS[action]}
                  </div>
                ))}
              </div>

              {regrasBase.length === 0 ? (
                <div className="alert alert-warning mb-0">
                  Essa permissao ainda nao possui telas liberadas pelo DP.
                </div>
              ) : (
                regrasBase.map((regraBase) => {
                  const screen = screens.find((item) => item.permission === regraBase.permission);
                  const acoesUsuario = getRuleActions(regrasUsuario, regraBase.permission);

                  return (
                    <div
                      className="d-flex align-items-center border rounded px-2 py-2 mb-2"
                      key={regraBase.permission}
                    >
                      <div className="flex-grow-1 pe-2">{screen?.label || regraBase.permission}</div>

                      {ACTIONS_ORDER.map((action) => {
                        const permitidoPeloDp = regraBase.actions.includes(action);
                        const checked = acoesUsuario.includes(action);

                        return (
                          <div key={action} style={{ width: 82, textAlign: 'center' }}>
                            <input
                              className="form-check-input"
                              type="checkbox"
                              checked={checked}
                              disabled={!permitidoPeloDp}
                              onChange={() =>
                                atualizarPermissao(
                                  permissaoSelecionada.permissaoId,
                                  (permissaoAtual) => {
                                    const regrasAtuais = normalizePermissionRules(
                                      permissaoAtual.regrasTelas,
                                      permissaoAtual.permissoes,
                                      permissaoAtual.rolePadrao
                                    ).filter(
                                      (regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission)
                                    );
                                    const regraAtual = regrasAtuais.find(
                                      (regra) => regra.permission === regraBase.permission
                                    );
                                    const outrasRegras = regrasAtuais.filter(
                                      (regra) => regra.permission !== regraBase.permission
                                    );
                                    const acoesAtuais = regraAtual?.actions ?? [];
                                    const possuiAcao = acoesAtuais.includes(action);
                                    const proximasAcoes = possuiAcao
                                      ? acoesAtuais.filter((item) => item !== action)
                                      : Array.from(
                                          new Set([
                                            'view' as PermissionAction,
                                            ...acoesAtuais,
                                            action,
                                          ])
                                        ).filter((item): item is PermissionAction =>
                                          ACTIONS_ORDER.includes(item as PermissionAction)
                                        );
                                    const acoesNormalizadas =
                                      proximasAcoes.length > 0 &&
                                      proximasAcoes.some((item) => item !== 'view') &&
                                      !proximasAcoes.includes('view')
                                        ? ACTIONS_ORDER.filter((item) =>
                                            ['view', ...proximasAcoes].includes(item)
                                          )
                                        : proximasAcoes;
                                    const regrasAtualizadas = [
                                      ...outrasRegras,
                                      ...(acoesNormalizadas.length > 0
                                        ? [
                                            {
                                              permission: regraBase.permission,
                                              actions: ACTIONS_ORDER.filter((item) =>
                                                acoesNormalizadas.includes(item)
                                              ),
                                            },
                                          ]
                                        : []),
                                    ];

                                    return {
                                      ...permissaoAtual,
                                      regrasTelas: regrasAtualizadas,
                                      permissoes: rulesToPermissions(regrasAtualizadas),
                                    };
                                  }
                                )
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderPermissoesCustomizadas = (
    funcionario: {
      nome: string;
      criarUsuario?: boolean;
      modoPermissao?: 'existente' | 'customizada';
      permissoesUsuario?: PermissaoUsuarioVinculada[];
      permissoesCustomizadas?: PermissaoUsuarioVinculada[];
    },
    atualizarPermissaoCustomizada: (
      atualizar: (permissao: PermissaoUsuarioVinculada | null) => PermissaoUsuarioVinculada | null
    ) => void,
    selecionarModoPermissao: (modo: 'existente' | 'customizada') => void
  ) => {
    if (!funcionario.criarUsuario) return null;

    const permissaoCustomizada = (funcionario.permissoesCustomizadas ?? [])[0] ?? null;
    const regrasCustomizadas = normalizePermissionRules(
      permissaoCustomizada?.regrasTelas,
      permissaoCustomizada?.permissoes,
      permissaoCustomizada?.rolePadrao ?? 'viewer'
    ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));
    const telasDisponiveisPorPermissao = screens
      .filter((screen) => !PERMISSOES_AUTOMATICAS.includes(screen.permission))
      .map((screen) => ({
        permission: screen.permission,
        label: screen.label,
        actions: [...ACTIONS_ORDER],
      }))
      .filter(
        (
          telaPermitida
        ): telaPermitida is {
          permission: AppPermission;
          label: string;
          actions: PermissionAction[];
        } => !!telaPermitida
      );

    return (
      <div className="border rounded p-3 mt-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <strong>Permissao personalizada do funcionario</strong>
            <div className="text-muted small">
              Monte as telas e acoes exclusivas deste funcionario. Ao salvar, isso tambem sera criado na aba de permissoes.
            </div>
          </div>
          <span className="badge bg-light text-dark">
            {regrasCustomizadas.length} tela(s) configurada(s)
          </span>
        </div>

        {telasDisponiveisPorPermissao.length === 0 ? (
          <div className="alert alert-secondary mb-0">
            Nenhuma tela administrativa ou operacional esta disponivel para montagem.
          </div>
        ) : (
          <>
            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label">Modo</label>
                <select
                  className="form-select"
                  value={funcionario.modoPermissao ?? 'customizada'}
                  onChange={(event) =>
                    selecionarModoPermissao(event.target.value as 'existente' | 'customizada')
                  }
                >
                  <option value="existente">Usar permissao cadastrada</option>
                  <option value="customizada">Criar permissao personalizada</option>
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label">Role da permissao personalizada</label>
                <select
                  className="form-select"
                  value={permissaoCustomizada?.rolePadrao ?? 'viewer'}
                  onChange={(event) =>
                    atualizarPermissaoCustomizada((permissaoAtual) => ({
                      ...criarPermissaoCustomizada(funcionario.nome, permissaoAtual),
                      rolePadrao: event.target.value as PermissionPresetRole,
                    }))
                  }
                >
                  {presetConfigs.map((preset) => (
                    <option key={preset.role} value={preset.role}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="d-flex align-items-center fw-semibold small text-muted border-bottom pb-2 mb-2">
              <div className="flex-grow-1">Tela da permissao personalizada</div>
              {ACTIONS_ORDER.map((action) => (
                <div key={action} style={{ width: 82, textAlign: 'center' }}>
                  {ACTION_LABELS[action]}
                </div>
              ))}
            </div>

            {telasDisponiveisPorPermissao.map((telaPermitida) => {
              const acoesCustomizadas = getRuleActions(
                regrasCustomizadas,
                telaPermitida.permission
              );

              return (
                <div
                  className="d-flex align-items-center border rounded px-2 py-2 mb-2"
                  key={`custom-${telaPermitida.permission}`}
                >
                  <div className="flex-grow-1 pe-2">{telaPermitida.label}</div>

                  {ACTIONS_ORDER.map((action) => {
                    const permitidoAoGerente = telaPermitida.actions.includes(action);
                    const checked = acoesCustomizadas.includes(action);

                    return (
                      <div key={action} style={{ width: 82, textAlign: 'center' }}>
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={checked}
                          disabled={!permitidoAoGerente}
                          onChange={() =>
                            atualizarPermissaoCustomizada((permissaoAtual) => {
                              const baseCustomizada = criarPermissaoCustomizada(
                                funcionario.nome,
                                permissaoAtual
                              );
                              const regrasAtuais = normalizePermissionRules(
                                baseCustomizada.regrasTelas,
                                baseCustomizada.permissoes,
                                baseCustomizada.rolePadrao
                              ).filter((regra) => !PERMISSOES_AUTOMATICAS.includes(regra.permission));
                              const regraAtual = regrasAtuais.find(
                                (regra) => regra.permission === telaPermitida.permission
                              );
                              const outrasRegras = regrasAtuais.filter(
                                (regra) => regra.permission !== telaPermitida.permission
                              );
                              const acoesAtuais = regraAtual?.actions ?? [];
                              const possuiAcao = acoesAtuais.includes(action);
                              const proximasAcoes =
                                action === 'view'
                                  ? possuiAcao
                                    ? []
                                    : ['view']
                                  : possuiAcao
                                    ? acoesAtuais.filter((item) => item !== action)
                                    : Array.from(
                                        new Set([
                                          'view' as PermissionAction,
                                          ...acoesAtuais,
                                          action,
                                        ])
                                      ).filter((item): item is PermissionAction =>
                                        ACTIONS_ORDER.includes(item as PermissionAction)
                                      );
                              const acoesNormalizadas =
                                proximasAcoes.length > 0 &&
                                proximasAcoes.some((item) => item !== 'view') &&
                                !proximasAcoes.includes('view')
                                  ? ACTIONS_ORDER.filter((item) =>
                                      ['view', ...proximasAcoes].includes(item)
                                    )
                                  : proximasAcoes;
                              const regrasAtualizadas = [
                                ...outrasRegras,
                                ...(acoesNormalizadas.length > 0
                                  ? [
                                      {
                                        permission: telaPermitida.permission,
                                        actions: ACTIONS_ORDER.filter((item) =>
                                          acoesNormalizadas.includes(item)
                                        ),
                                      },
                                    ]
                                  : []),
                              ];

                              if (regrasAtualizadas.length === 0) {
                                return null;
                              }

                              return {
                                ...baseCustomizada,
                                regrasTelas: regrasAtualizadas,
                                permissoes: rulesToPermissions(regrasAtualizadas),
                              };
                            })
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            <div className="alert alert-info mt-3 mb-0">
              Se uma tela nao for marcada aqui, esse funcionario nao vera essa tela pelo acesso personalizado.
            </div>
          </>
        )}
      </div>
    );
  };

  const renderFormUsuario = (
    dados: {
      criarUsuario?: boolean;
      usuarioEmail?: string | null;
      usuarioSenha?: string;
      authUid?: string | null;
    },
    atualizar: (campo: 'usuarioEmail' | 'usuarioSenha', valor: string) => void
  ) => {
    if (!dados.criarUsuario) return null;

    return (
      <div className="row mt-3">
        <div className="col-md-6">
          <label className="form-label">Usuario (e-mail)</label>
          <input
            className="form-control"
            value={dados.usuarioEmail || ''}
            onChange={(event) => atualizar('usuarioEmail', event.target.value)}
          />
        </div>

        {!dados.authUid ? (
          <div className="col-md-6">
            <label className="form-label">Senha</label>
            <input
              type="password"
              className="form-control"
              value={dados.usuarioSenha || ''}
              onChange={(event) => atualizar('usuarioSenha', event.target.value)}
            />
          </div>
        ) : null}
      </div>
    );
  };

  if (loading && lista.length === 0) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '80vh' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Carregando...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100">
      <div className="container mt-4 pb-5">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h1 className="text-primary mb-0">Funcionarios</h1>
            <p className="text-muted mb-0">
              Cadastre os colaboradores e os usuarios. O acesso do login respeita as
              telas e acoes definidas pelo DP.
            </p>
            {isViewOnly ? (
              <div className="alert alert-info mt-3 mb-0">
                Acesso em modo visualizador. Voce pode ver a listagem, mas nao pode criar ou alterar registros.
              </div>
            ) : null}
            {adminDoSetor ? (
              <div className="alert alert-warning mt-3 mb-0">
                Seu acesso a funcionarios esta restrito ao setor {setorUsuario}. Novos cadastros
                ficam pendentes ate aprovacao do DP.
              </div>
            ) : null}
          </div>

          <button className="btn btn-outline-success btn-sm" onClick={exportarCSV}>
            Exportar CSV
          </button>
        </div>

        {canCreate ? (
        <div className="card p-4 mb-4">
          <h2 className="text-primary mb-3">
            {podeAprovarDireto ? 'Novo cadastro' : 'Nova requisicao de funcionario'}
          </h2>

          <div className="mb-4">
            <label className="form-label d-block">Tipo de cadastro</label>
            <div className="btn-group" role="group" aria-label="Tipo de cadastro">
              {OPCOES_TIPO_CADASTRO.map((opcao) => (
                <button
                  key={opcao.value}
                  type="button"
                  className={`btn ${
                    form.tipoCadastro === opcao.value ? 'btn-primary' : 'btn-outline-primary'
                  }`}
                  onClick={() =>
                    setForm((estadoAtual) => ({ ...estadoAtual, tipoCadastro: opcao.value }))
                  }
                >
                  {opcao.label}
                </button>
              ))}
            </div>
          </div>

          {form.tipoCadastro === 'funcionario' ? (
            <>
              <div className="row mt-2">
                <div className="col-md-4">
                  <label className="form-label">Nome</label>
                  <input
                    className="form-control"
                    value={form.nome}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
                    }
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">E-mail</label>
                  <input
                    className="form-control"
                    value={form.email}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        email: event.target.value,
                        usuarioEmail: estadoAtual.criarUsuario
                          ? event.target.value
                          : estadoAtual.usuarioEmail,
                      }))
                    }
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Telefone</label>
                  <input
                    className="form-control"
                    value={form.telefone}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        telefone: aplicarMascaraTelefone(event.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="row mt-3">
                <div className="col-md-3">
                  <label className="form-label">Empresa</label>
                  <select
                    className="form-select"
                    value={form.empresaId}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({ ...estadoAtual, empresaId: event.target.value }))
                    }
                  >
                    <option value="">Selecione...</option>
                    {empresas.map((empresa) => (
                      <option key={empresa.id} value={empresa.id}>
                        {empresa.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Funcao</label>
                  <select
                    className="form-select"
                    value={form.funcao}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        funcao: event.target.value,
                      }))
                    }
                    disabled={loadingFuncoes}
                  >
                    <option value="">
                      {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                    </option>
                    {funcoesDisponiveis.map((funcao) => (
                      <option key={funcao} value={funcao}>
                        {funcao}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Cargo</label>
                  <select
                    className="form-select"
                    value={form.cargo}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        cargo: event.target.value,
                      }))
                    }
                    disabled={loadingCargos}
                  >
                    <option value="">
                      {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                    </option>
                    {cargosDisponiveis.map((cargo) => (
                      <option key={cargo} value={cargo}>
                        {cargo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Setor</label>
                  <select
                    className="form-select"
                    value={form.setor}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        setor: event.target.value,
                      }))
                    }
                    disabled={loadingSetores || adminDoSetor}
                  >
                    <option value="">
                      {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                    </option>
                    {(adminDoSetor ? [setorUsuario] : setoresDisponiveis)
                      .filter(Boolean)
                      .map((setor) => (
                        <option key={setor} value={setor}>
                          {setor}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {renderCamposComplementaresFuncionario(form, atualizarCampoComplementarForm)}
            </>
          ) : (
            <>
              <div className="row mt-2">
                <div className="col-md-4">
                  <label className="form-label">Nome</label>
                  <input
                    className="form-control"
                    value={form.nome}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({ ...estadoAtual, nome: event.target.value }))
                    }
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">E-mail</label>
                  <input
                    className="form-control"
                    value={form.email}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        email: event.target.value,
                        usuarioEmail: estadoAtual.criarUsuario
                          ? event.target.value
                          : estadoAtual.usuarioEmail,
                      }))
                    }
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Telefone</label>
                  <input
                    className="form-control"
                    value={form.telefone}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        telefone: aplicarMascaraTelefone(event.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div className="row mt-3">
                <div className="col-md-3">
                  <label className="form-label">Empresa</label>
                  <select
                    className="form-select"
                    value={form.empresaId}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({ ...estadoAtual, empresaId: event.target.value }))
                    }
                  >
                    <option value="">Selecione...</option>
                    {empresas.map((empresa) => (
                      <option key={empresa.id} value={empresa.id}>
                        {empresa.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Funcao</label>
                  <select
                    className="form-select"
                    value={form.funcao}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        funcao: event.target.value,
                      }))
                    }
                    disabled={loadingFuncoes}
                  >
                    <option value="">
                      {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                    </option>
                    {funcoesDisponiveis.map((funcao) => (
                      <option key={funcao} value={funcao}>
                        {funcao}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Cargo</label>
                  <select
                    className="form-select"
                    value={form.cargo}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        cargo: event.target.value,
                      }))
                    }
                    disabled={loadingCargos}
                  >
                    <option value="">
                      {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                    </option>
                    {cargosDisponiveis.map((cargo) => (
                      <option key={cargo} value={cargo}>
                        {cargo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label">Setor</label>
                  <select
                    className="form-select"
                    value={form.setor}
                    onChange={(event) =>
                      setForm((estadoAtual) => ({
                        ...estadoAtual,
                        setor: event.target.value,
                      }))
                    }
                    disabled={loadingSetores || adminDoSetor}
                  >
                    <option value="">
                      {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                    </option>
                    {(adminDoSetor ? [setorUsuario] : setoresDisponiveis)
                      .filter(Boolean)
                      .map((setor) => (
                        <option key={setor} value={setor}>
                          {setor}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {renderCamposComplementaresFuncionarioContrato(
                form,
                atualizarCampoComplementarForm
              )}
            </>
          )}

          <div className="alert alert-info mt-3 mb-0">
            {podeAprovarDireto
              ? 'O DP aprova na hora e o colaborador ja entra como ativo. Se ainda nao houver permissao vinculada, ela pode ser ajustada depois.'
              : 'Ao salvar, o cadastro vai para a fila de requisicoes do DP e o acesso fica bloqueado ate aprovacao. A permissao do login pode ser ajustada depois.'}
          </div>

          <div className="form-check mt-4">
            <input
              className="form-check-input"
              type="checkbox"
              checked={form.criarUsuario}
              onChange={(event) =>
                setForm((estadoAtual) => ({
                  ...estadoAtual,
                  criarUsuario: event.target.checked,
                  usuarioEmail: event.target.checked ? estadoAtual.email : '',
                  usuarioSenha: event.target.checked ? estadoAtual.usuarioSenha : '',
                }))
              }
            />
            <label className="form-check-label">Criar usuario para este funcionario</label>
          </div>

          {renderFormUsuario(form, (campo, valor) =>
            setForm((estadoAtual) => ({ ...estadoAtual, [campo]: valor }))
          )}

          {form.modoPermissao === 'existente'
            ? renderPermissoesAutomaticas(
                form,
                atualizarPermissaoUsuarioForm,
                selecionarModoPermissaoForm,
                selecionarPermissaoExistenteForm
              )
            : renderPermissoesCustomizadas(
                form,
                atualizarPermissaoCustomizadaForm,
                selecionarModoPermissaoForm
              )}

          <button
            type="button"
            className="btn btn-success mt-3"
            onClick={salvar}
            disabled={loading}
          >
            {loading
              ? 'Salvando...'
              : podeAprovarDireto
                ? 'Salvar funcionario'
                : 'Enviar para aprovacao'}
          </button>
        </div>
        ) : null}

        <div className="card p-4 mb-4">
          <h2 className="text-primary mb-3">Listagem</h2>

          <div className="row mb-3">
            <div className="col-md-3">
              <label className="form-label">Filtro por usuario</label>
              <select
                className="form-select"
                value={filtroUsuario}
                onChange={(event) => setFiltroUsuario(event.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="com">Com usuario</option>
                <option value="sem">Sem usuario</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Filtro por status</label>
              <select
                className="form-select"
                value={filtroAtivo}
                onChange={(event) => setFiltroAtivo(event.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="ativos">Ativos</option>
                <option value="inativos">Inativos</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label">Buscar por nome</label>
              <input
                className="form-control"
                placeholder="Digite o nome..."
                value={filtroBusca}
                onChange={(event) => {
                  setFiltroBusca(event.target.value);
                  setPaginaAtual(1);
                }}
              />
            </div>
          </div>

          {listaPaginada.map((funcionario) => (
            <div key={funcionario.id} className="card p-3 mb-2">
              <strong>{funcionario.nome}</strong> — {funcionario.funcao || 'Sem funcao'}
              <br />
              <small>Tipo: {getTipoCadastroLabel(funcionario.tipoCadastro)}</small>
              <br />
              <small>{funcionario.email}</small>
              <br />
              {funcionario.cargo ? (
                <>
                  <small>Cargo: {funcionario.cargo}</small>
                  <br />
                </>
              ) : null}
              <small>Empresa: {funcionario.empresaNome}</small>
              <br />
              {funcionario.setor ? (
                <>
                  <small>Setor: {funcionario.setor}</small>
                  <br />
                </>
              ) : null}
              {funcionario.criarUsuario ? (
                <small style={{ color: 'green' }}>Usuario criado: {funcionario.usuarioEmail}</small>
              ) : (
                <small style={{ color: 'red' }}>Sem usuario</small>
              )}
              <br />
              <small>Status: {funcionario.ativo ? 'Ativo' : 'Inativo'}</small>
              <br />
              <small>
                Cadastro:{' '}
                {funcionario.cadastroStatus === 'pendente_aprovacao'
                  ? 'Pendente de aprovacao do DP'
                  : funcionario.cadastroStatus === 'rejeitado'
                    ? 'Rejeitado'
                    : 'Aprovado'}
              </small>
              <br />
              <small
                style={{ color: funcionario.temPermissao ? 'green' : '#6c757d', fontWeight: 600 }}
              >
                {funcionario.temPermissao
                  ? 'Com permissao vinculada'
                  : 'Sem permissao vinculada'}
              </small>
              <br />
              <small>
                Permissoes:{' '}
                {funcionario.permissoesVinculadas.length > 0
                  ? funcionario.permissoesVinculadas.map((permissao) => permissao.nome).join(', ')
                  : 'Nenhuma'}
              </small>
              <br />
              <small>
                Origem do vinculo:{' '}
                {funcionario.origensPermissao.length > 0
                  ? funcionario.origensPermissao.join(', ')
                  : 'Nao vinculado por cargo, funcao, setor ou empresa'}
              </small>

              {canUpdate || canDelete ? (
              <div className="mt-2">
                {canUpdate ? (
                  <button
                    className="btn btn-primary btn-sm me-2"
                    onClick={() => abrirEdicao(funcionario)}
                  >
                    Editar
                  </button>
                ) : null}

                {canDelete ? (
                  <button
                    className="btn btn-warning btn-sm"
                    onClick={() => void ativarDesativar(funcionario)}
                    disabled={loading}
                  >
                    {funcionario.ativo ? 'Desativar' : 'Ativar'}
                  </button>
                ) : null}
              </div>
              ) : null}
            </div>
          ))}

          <div className="d-flex justify-content-between align-items-center mt-3">
            <span>
              Pagina {paginaCorrigida} de {totalPaginas}
            </span>

            <div className="btn-group">
              <button
                className="btn btn-outline-secondary btn-sm"
                disabled={paginaCorrigida <= 1}
                onClick={() => setPaginaAtual((valorAtual) => Math.max(1, valorAtual - 1))}
              >
                Anterior
              </button>

              <button
                className="btn btn-outline-secondary btn-sm"
                disabled={paginaCorrigida >= totalPaginas}
                onClick={() =>
                  setPaginaAtual((valorAtual) => Math.min(totalPaginas, valorAtual + 1))
                }
              >
                Proxima
              </button>
            </div>
          </div>
        </div>

        {editando ? (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              backgroundColor: 'rgba(0,0,0,0.5)',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 9999,
              padding: '20px',
            }}
          >
            <div
              style={{
                backgroundColor: '#fff',
                borderRadius: '10px',
                padding: '25px',
                width: '100%',
                maxWidth: '760px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
                maxHeight: '90vh',
                overflowY: 'auto',
              }}
            >
              <h4 className="mb-3">Editar funcionario</h4>

              <div className="mb-3">
                <label className="form-label d-block">Tipo de cadastro</label>
                <div className="btn-group" role="group" aria-label="Tipo de cadastro em edicao">
                  {OPCOES_TIPO_CADASTRO.map((opcao) => (
                    <button
                      key={opcao.value}
                      type="button"
                      className={`btn ${
                        (editando.tipoCadastro ?? 'funcionario') === opcao.value
                          ? 'btn-primary'
                          : 'btn-outline-primary'
                      }`}
                      onClick={() =>
                        setEditando((estadoAtual) =>
                          estadoAtual
                            ? { ...estadoAtual, tipoCadastro: opcao.value }
                            : estadoAtual
                        )
                      }
                    >
                      {opcao.label}
                    </button>
                  ))}
                </div>
              </div>

              {(editando.tipoCadastro ?? 'funcionario') === 'funcionario' ? (
                <>
                  <label className="form-label">Nome</label>
                  <input
                    className="form-control"
                    value={editando.nome}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual ? { ...estadoAtual, nome: event.target.value } : estadoAtual
                      )
                    }
                  />

                  <label className="form-label mt-2">E-mail</label>
                  <input
                    className="form-control"
                    value={editando.email}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              email: event.target.value,
                              usuarioEmail: estadoAtual.criarUsuario
                                ? event.target.value
                                : estadoAtual.usuarioEmail,
                            }
                          : estadoAtual
                      )
                    }
                  />

                  <label className="form-label mt-2">Telefone</label>
                  <input
                    className="form-control"
                    value={editando.telefone}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              telefone: aplicarMascaraTelefone(event.target.value),
                            }
                          : estadoAtual
                      )
                    }
                  />

                  <div className="row mt-2">
                    <div className="col-md-4">
                      <label className="form-label">Empresa</label>
                      <select
                        className="form-select"
                        value={editando.empresaId}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  empresaId: event.target.value,
                                  empresaNome:
                                    empresas.find((empresa) => empresa.id === event.target.value)
                                      ?.nome || estadoAtual.empresaNome,
                                }
                              : estadoAtual
                          )
                        }
                      >
                        <option value="">Selecione...</option>
                        {empresas.map((empresa) => (
                          <option key={empresa.id} value={empresa.id}>
                            {empresa.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Funcao</label>
                      <select
                        className="form-select"
                        value={editando.funcao || ''}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  funcao: event.target.value,
                                }
                              : estadoAtual
                          )
                        }
                        disabled={loadingFuncoes}
                      >
                        <option value="">
                          {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                        </option>
                        {funcoesDisponiveis.map((funcao) => (
                          <option key={funcao} value={funcao}>
                            {funcao}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Cargo</label>
                      <select
                        className="form-select"
                        value={editando.cargo || ''}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  cargo: event.target.value,
                                }
                              : estadoAtual
                          )
                        }
                        disabled={loadingCargos}
                      >
                        <option value="">
                          {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                        </option>
                        {cargosDisponiveis.map((cargo) => (
                          <option key={cargo} value={cargo}>
                            {cargo}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="form-label mt-2">Setor</label>
                  <select
                    className="form-select"
                    value={editando.setor || ''}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              setor: event.target.value,
                            }
                          : estadoAtual
                      )
                    }
                    disabled={loadingSetores || adminDoSetor}
                  >
                    <option value="">
                      {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                    </option>
                    {(adminDoSetor ? [setorUsuario] : setoresDisponiveis)
                      .filter(Boolean)
                      .map((setor) => (
                        <option key={setor} value={setor}>
                          {setor}
                        </option>
                      ))}
                  </select>

                  {renderCamposComplementaresFuncionario(
                    editando,
                    atualizarCampoComplementarEdicao
                  )}
                </>
              ) : (
                <>
                  <label className="form-label">Nome</label>
                  <input
                    className="form-control"
                    value={editando.nome}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual ? { ...estadoAtual, nome: event.target.value } : estadoAtual
                      )
                    }
                  />

                  <label className="form-label mt-2">E-mail</label>
                  <input
                    className="form-control"
                    value={editando.email}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              email: event.target.value,
                              usuarioEmail: estadoAtual.criarUsuario
                                ? event.target.value
                                : estadoAtual.usuarioEmail,
                            }
                          : estadoAtual
                      )
                    }
                  />

                  <label className="form-label mt-2">Telefone</label>
                  <input
                    className="form-control"
                    value={editando.telefone}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              telefone: aplicarMascaraTelefone(event.target.value),
                            }
                          : estadoAtual
                      )
                    }
                  />

                  <div className="row mt-2">
                    <div className="col-md-4">
                      <label className="form-label">Empresa</label>
                      <select
                        className="form-select"
                        value={editando.empresaId}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  empresaId: event.target.value,
                                  empresaNome:
                                    empresas.find((empresa) => empresa.id === event.target.value)
                                      ?.nome || estadoAtual.empresaNome,
                                }
                              : estadoAtual
                          )
                        }
                      >
                        <option value="">Selecione...</option>
                        {empresas.map((empresa) => (
                          <option key={empresa.id} value={empresa.id}>
                            {empresa.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Funcao</label>
                      <select
                        className="form-select"
                        value={editando.funcao || ''}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  funcao: event.target.value,
                                }
                              : estadoAtual
                          )
                        }
                        disabled={loadingFuncoes}
                      >
                        <option value="">
                          {loadingFuncoes ? 'Carregando funcoes...' : 'Selecione uma funcao'}
                        </option>
                        {funcoesDisponiveis.map((funcao) => (
                          <option key={funcao} value={funcao}>
                            {funcao}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Cargo</label>
                      <select
                        className="form-select"
                        value={editando.cargo || ''}
                        onChange={(event) =>
                          setEditando((estadoAtual) =>
                            estadoAtual
                              ? {
                                  ...estadoAtual,
                                  cargo: event.target.value,
                                }
                              : estadoAtual
                          )
                        }
                        disabled={loadingCargos}
                      >
                        <option value="">
                          {loadingCargos ? 'Carregando cargos...' : 'Selecione um cargo'}
                        </option>
                        {cargosDisponiveis.map((cargo) => (
                          <option key={cargo} value={cargo}>
                            {cargo}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="form-label mt-2">Setor</label>
                  <select
                    className="form-select"
                    value={editando.setor || ''}
                    onChange={(event) =>
                      setEditando((estadoAtual) =>
                        estadoAtual
                          ? {
                              ...estadoAtual,
                              setor: event.target.value,
                            }
                          : estadoAtual
                      )
                    }
                    disabled={loadingSetores || adminDoSetor}
                  >
                    <option value="">
                      {loadingSetores ? 'Carregando setores...' : 'Selecione um setor'}
                    </option>
                    {(adminDoSetor ? [setorUsuario] : setoresDisponiveis)
                      .filter(Boolean)
                      .map((setor) => (
                        <option key={setor} value={setor}>
                          {setor}
                        </option>
                      ))}
                  </select>

                  {renderCamposComplementaresFuncionarioContrato(
                    editando,
                    atualizarCampoComplementarEdicao
                  )}
                </>
              )}

              <div className="alert alert-info mt-3 mb-0">
                {podeAprovarDireto
                  ? 'As permissoes do login podem ser refinadas aqui sem mudar a permissao global.'
                  : 'As alteracoes neste colaborador continuam restritas ao seu setor.'}
              </div>

              <div className="form-check mt-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={!!editando.criarUsuario}
                  onChange={(event) =>
                    setEditando((estadoAtual) =>
                      estadoAtual
                        ? {
                            ...estadoAtual,
                            criarUsuario: event.target.checked,
                            usuarioEmail: event.target.checked ? estadoAtual.email : '',
                          }
                        : estadoAtual
                    )
                  }
                />
                <label className="form-check-label">Criar usuario para este funcionario</label>
              </div>

              {renderFormUsuario(editando, (campo, valor) =>
                setEditando((estadoAtual) =>
                  estadoAtual ? { ...estadoAtual, [campo]: valor } : estadoAtual
                )
              )}

              {editando.modoPermissao === 'existente'
                ? renderPermissoesAutomaticas(
                    editando,
                    atualizarPermissaoUsuarioEdicao,
                    selecionarModoPermissaoEdicao,
                    selecionarPermissaoExistenteEdicao
                  )
                : renderPermissoesCustomizadas(
                    editando,
                    atualizarPermissaoCustomizadaEdicao,
                    selecionarModoPermissaoEdicao
                  )}

              <div className="d-flex justify-content-between mt-4">
                <button className="btn btn-success" onClick={salvarEdicao} disabled={loading}>
                  {loading ? 'Salvando...' : 'Salvar'}
                </button>

                <button className="btn btn-secondary" onClick={() => setEditando(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default FuncionariosAdmin;
