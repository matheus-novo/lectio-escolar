export const CategoriaMaterial = {
  Outro: 0,
  Livro: 1,
  Apostila: 2,
  Exercicio: 3,
  Slide: 4,
} as const;

export type CategoriaMaterial =
  (typeof CategoriaMaterial)[keyof typeof CategoriaMaterial];

export const CATEGORIA_MATERIAL_LABELS: Record<CategoriaMaterial, string> = {
  [CategoriaMaterial.Livro]: 'Livro',
  [CategoriaMaterial.Apostila]: 'Apostila',
  [CategoriaMaterial.Exercicio]: 'Exercício',
  [CategoriaMaterial.Slide]: 'Slide',
  [CategoriaMaterial.Outro]: 'Outro',
};

export const CATEGORIA_MATERIAL_OPTIONS: readonly {
  value: CategoriaMaterial;
  label: string;
}[] = [
  { value: CategoriaMaterial.Livro, label: 'Livro' },
  { value: CategoriaMaterial.Apostila, label: 'Apostila' },
  { value: CategoriaMaterial.Exercicio, label: 'Exercício' },
  { value: CategoriaMaterial.Slide, label: 'Slide' },
  { value: CategoriaMaterial.Outro, label: 'Outro' },
] as const;

export const ALLOWED_MATERIAL_EXTENSIONS: readonly string[] = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
] as const;

export const MAX_MATERIAL_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB

export function normalizeCategoriaMaterial(raw: number | string): CategoriaMaterial {
  if (typeof raw === 'number') {
    if (
      raw === CategoriaMaterial.Livro ||
      raw === CategoriaMaterial.Apostila ||
      raw === CategoriaMaterial.Exercicio ||
      raw === CategoriaMaterial.Slide ||
      raw === CategoriaMaterial.Outro
    ) {
      return raw;
    }
    return CategoriaMaterial.Outro;
  }

  const normalized = raw.trim().toLowerCase();
  if (normalized === '1' || normalized === 'livro') return CategoriaMaterial.Livro;
  if (normalized === '2' || normalized === 'apostila') return CategoriaMaterial.Apostila;
  if (normalized === '3' || normalized === 'exercicio' || normalized === 'exercício') {
    return CategoriaMaterial.Exercicio;
  }
  if (normalized === '4' || normalized === 'slide') return CategoriaMaterial.Slide;
  return CategoriaMaterial.Outro;
}

export interface Material {
  id: number;
  titulo: string;
  descricao?: string | null;
  autor?: string | null;
  anoPublicacao?: number | null;
  nomeOriginal: string;
  tamanhoBytes: number;
  contentType: string;
  hashSha256: string;
  categoria: CategoriaMaterial;
  publico: boolean;
  ativo: boolean;
  dataCriacao: string;
  disciplinaId?: number | null;
  nomeDisciplina?: string | null;
  turmaId?: number | null;
  nomeTurma?: string | null;
  professorId: number;
  nomeProfessor: string;
}

export interface MaterialFilters {
  search?: string;
  autor?: string;
  anoPublicacao?: number;
  disciplinaId?: number;
  turmaId?: number;
  professorId?: number;
  categoria?: CategoriaMaterial;
  publico?: boolean;
  dataInicio?: string;
  dataFim?: string;
  ativo?: boolean;
}

export interface UploadMaterialPayload {
  titulo: string;
  descricao?: string;
  autor?: string;
  anoPublicacao?: number;
  categoria: CategoriaMaterial;
  publico: boolean;
  disciplinaId?: number;
  arquivo: File;
}

export interface UpdateMaterialDto {
  titulo: string;
  descricao?: string;
  autor?: string;
  anoPublicacao?: number;
  categoria: CategoriaMaterial;
  publico: boolean;
  disciplinaId?: number | null;
  ativo: boolean;
}

export interface UploadMaterialResponse {
  mensagem: string;
  id: number;
  hash: string;
}

export interface DuplicateMaterialConflict {
  mensagem: string;
  materialIdExistente: number;
  ativo: boolean;
}
