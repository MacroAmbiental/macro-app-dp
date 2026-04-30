import { PermissaoUsuarioVinculada } from './PermissaoUsuarioVinculada';

export type StatusRequisicaoFuncionario =
  | 'pendente'
  | 'aprovada'
  | 'rejeitada';

export type StatusCadastroFuncionario =
  | 'pendente_aprovacao'
  | 'aprovado'
  | 'rejeitado';

export type TipoCadastroFuncionario = 'funcionario' | 'funcionario_contrato';

export interface FuncionarioCamposComplementares {
  tipoCadastro?: TipoCadastroFuncionario | null;
  matriculaEsocial?: string | null;
  registroNumero?: string | null;
  residencia?: string | null;
  beneficiarios?: string | null;
  dataNascimento?: string | null;
  localNascimento?: string | null;
  nacionalidade?: string | null;
  estadoCivil?: string | null;
  nomePai?: string | null;
  nomeMae?: string | null;
  rg?: string | null;
  rgDataEmissao?: string | null;
  rgOrgaoEmissor?: string | null;
  tituloEleitoral?: string | null;
  zonaEleitoral?: string | null;
  secaoEleitoral?: string | null;
  ctps?: string | null;
  ctpsSerie?: string | null;
  ctpsDataExpedicao?: string | null;
  ctpsUf?: string | null;
  cpf?: string | null;
  cnh?: string | null;
  cnhCategoria?: string | null;
  documentoMilitar?: string | null;
  cor?: string | null;
  sexo?: string | null;
  grauInstrucao?: string | null;
  deficiencia?: string | null;
  telefoneResidencial?: string | null;
  telefoneCelular?: string | null;
  cbo?: string | null;
  dataAdmissao?: string | null;
  salario?: string | null;
  salarioTipo?: string | null;
  horarioTrabalho?: string | null;
  horarioIntervalo?: string | null;
  fgts?: string | null;
  opcaoFgts?: string | null;
  contaVinculadaFgts?: string | null;
  dataRetificacao?: string | null;
  pisNumero?: string | null;
  pisCadastradoEm?: string | null;
  pisDomicilioBancario?: string | null;
  pisBancoNumero?: string | null;
  pisAgenciaCodigo?: string | null;
  pisEnderecoAgencia?: string | null;
}

export interface RequisicaoFuncionarioPayload extends FuncionarioCamposComplementares {
  nome: string;
  email: string;
  telefone: string;
  empresaId: string;
  empresaNome: string;
  funcao: string;
  cargo?: string | null;
  setor?: string | null;
  criarUsuario: boolean;
  usuarioEmail?: string | null;
  permissoesUsuario: PermissaoUsuarioVinculada[];
  permissoesCustomizadas?: PermissaoUsuarioVinculada[];
}

export interface RequisicaoFuncionario {
  id?: string;
  funcionarioId: string;
  status: StatusRequisicaoFuncionario;
  solicitanteUid?: string | null;
  solicitanteNome?: string | null;
  solicitanteEmail?: string | null;
  setorSolicitante?: string | null;
  observacao?: string | null;
  dadosFuncionario: RequisicaoFuncionarioPayload;
  criadoEm?: Date | string;
  aprovadoEm?: Date | string | null;
  aprovadoPorUid?: string | null;
  aprovadoPorNome?: string | null;
}
