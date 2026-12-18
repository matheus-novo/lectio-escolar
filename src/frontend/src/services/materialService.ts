import axios from 'axios';
import api, { extractErrorMessage } from './api';
import {
  normalizeCategoriaMaterial,
  type ApiMessageResponse,
  type Material,
  type MaterialFilters,
  type UpdateMaterialDto,
  type UploadMaterialPayload,
  type UploadMaterialResponse,
} from '../types';

interface RawMaterialResponse extends Omit<Material, 'categoria'> {
  categoria: number | string;
}

function mapRawMaterial(raw: RawMaterialResponse): Material {
  return {
    ...raw,
    categoria: normalizeCategoriaMaterial(raw.categoria),
  };
}

function buildFilterParams(filters: MaterialFilters): Record<string, string | number | boolean> {
  const params: Record<string, string | number | boolean> = {};

  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.autor?.trim()) params.autor = filters.autor.trim();
  if (filters.anoPublicacao !== undefined) params.anoPublicacao = filters.anoPublicacao;
  if (filters.disciplinaId !== undefined) params.disciplinaId = filters.disciplinaId;
  if (filters.turmaId !== undefined) params.turmaId = filters.turmaId;
  if (filters.professorId !== undefined) params.professorId = filters.professorId;
  if (filters.categoria !== undefined) params.categoria = filters.categoria;
  if (filters.publico !== undefined) params.publico = filters.publico;
  if (filters.dataInicio?.trim()) params.dataInicio = filters.dataInicio.trim();
  if (filters.dataFim?.trim()) params.dataFim = filters.dataFim.trim();
  if (filters.ativo !== undefined) params.ativo = filters.ativo;

  return params;
}

/**
 * Extrai mensagem de erro legível mesmo quando a requisição usou `responseType: 'blob'`,
 * em que o corpo JSON de erro (403, 404, 400) chega encapsulado em um `Blob`.
 */
export async function extractBlobErrorMessage(
  error: unknown,
  fallbackMessage: string
): Promise<string> {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const responseData: unknown = error.response?.data;

    if (responseData instanceof Blob) {
      try {
        const text = await responseData.text();
        if (text) {
          const parsed = JSON.parse(text) as { mensagem?: string; message?: string };
          if (parsed.mensagem) return parsed.mensagem;
          if (parsed.message) return parsed.message;
        }
      } catch {
        // Ignora erro de parse caso o Blob não seja JSON
      }
    }

    if (status === 403) {
      return 'Você não tem permissão para acessar este material (verifique sua turma).';
    }
    if (status === 404) {
      return 'Material não encontrado ou indisponível no servidor.';
    }
  }

  return extractErrorMessage(error, fallbackMessage);
}

export const materialService = {
  async listAll(filters: MaterialFilters = {}): Promise<Material[]> {
    const { data } = await api.get<RawMaterialResponse[]>('/materiais', {
      params: buildFilterParams(filters),
    });
    return data.map(mapRawMaterial);
  },

  async getById(id: number): Promise<Material> {
    const { data } = await api.get<RawMaterialResponse>(`/materiais/${id}`);
    return mapRawMaterial(data);
  },

  async upload(
    payload: UploadMaterialPayload,
    onUploadProgress?: (percent: number) => void
  ): Promise<UploadMaterialResponse> {
    const formData = new FormData();
    formData.append('Titulo', payload.titulo.trim());

    if (payload.descricao?.trim()) {
      formData.append('Descricao', payload.descricao.trim());
    }
    if (payload.autor?.trim()) {
      formData.append('Autor', payload.autor.trim());
    }
    if (payload.anoPublicacao !== undefined) {
      formData.append('AnoPublicacao', String(payload.anoPublicacao));
    }

    formData.append('Categoria', String(payload.categoria));
    formData.append('Publico', String(payload.publico));

    if (!payload.publico && payload.disciplinaId !== undefined) {
      formData.append('DisciplinaId', String(payload.disciplinaId));
    }

    formData.append('Arquivo', payload.arquivo);

    const { data } = await api.post<UploadMaterialResponse>('/materiais', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (!onUploadProgress || !progressEvent.total) return;
        const percent = Math.min(
          100,
          Math.round((progressEvent.loaded * 100) / progressEvent.total)
        );
        onUploadProgress(percent);
      },
    });

    return data;
  },

  async update(id: number, dto: UpdateMaterialDto): Promise<ApiMessageResponse> {
    const payload: UpdateMaterialDto = {
      titulo: dto.titulo.trim(),
      descricao: dto.descricao?.trim() || undefined,
      autor: dto.autor?.trim() || undefined,
      anoPublicacao: dto.anoPublicacao,
      categoria: dto.categoria,
      publico: dto.publico,
      disciplinaId: dto.publico ? null : (dto.disciplinaId ?? null),
      ativo: dto.ativo,
    };

    const { data } = await api.put<ApiMessageResponse>(`/materiais/${id}`, payload);
    return data;
  },

  async deactivate(id: number): Promise<ApiMessageResponse> {
    const { data } = await api.patch<ApiMessageResponse>(`/materiais/${id}/deactivate`);
    return data;
  },

  async remove(id: number): Promise<ApiMessageResponse> {
    const { data } = await api.delete<ApiMessageResponse>(`/materiais/${id}`);
    return data;
  },

  async getPreviewBlobUrl(id: number): Promise<string> {
    const response = await api.get<Blob>(`/materiais/${id}/preview`, {
      responseType: 'blob',
    });

    const pdfBlob = new Blob([response.data], { type: 'application/pdf' });
    return window.URL.createObjectURL(pdfBlob);
  },

  async download(id: number, nomeOriginal: string): Promise<void> {
    const response = await api.get<Blob>(`/materiais/${id}/download`, {
      responseType: 'blob',
    });

    const blobUrl = window.URL.createObjectURL(response.data);
    try {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = nomeOriginal || `material-${id}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      window.URL.revokeObjectURL(blobUrl);
    }
  },
};
