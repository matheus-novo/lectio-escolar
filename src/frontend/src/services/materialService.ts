import api from './api';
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
