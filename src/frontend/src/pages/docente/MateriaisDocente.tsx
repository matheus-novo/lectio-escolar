import {
  Archive,
  BookMarked,
  BookOpen,
  Download,
  Edit3,
  FileText,
  Filter,
  FolderOpen,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ConfirmActionModal } from '../../components/modals/ConfirmActionModal';
import { EditMaterialModal } from '../../components/modals/EditMaterialModal';
import { UploadMaterialModal } from '../../components/modals/UploadMaterialModal';
import { FeedbackAlert } from '../../components/ui/FeedbackAlert';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { TableSkeleton } from '../../components/ui/TableSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { extractErrorMessage } from '../../services/api';
import { disciplinaService } from '../../services/disciplinaService';
import { materialService } from '../../services/materialService';
import {
  CATEGORIA_MATERIAL_LABELS,
  CATEGORIA_MATERIAL_OPTIONS,
  type CategoriaMaterial,
  type Disciplina,
  type Material,
  type MaterialFilters,
} from '../../types';
import { formatDateBr, formatFileSize, getFileExtension } from '../../utils/formatters';

type ScopeFilter = 'todos' | 'publico' | 'disciplina';
type StatusFilter = 'ativos' | 'inativos';

interface LocationNavState {
  openUpload?: boolean;
  disciplinaId?: number;
  turmaId?: number;
}

function getExtensionBadgeStyle(filename: string): string {
  const ext = getFileExtension(filename);
  if (ext === '.pdf') return 'bg-rose-100 text-rose-700 border-rose-200';
  if (ext === '.doc' || ext === '.docx') return 'bg-blue-100 text-blue-700 border-blue-200';
  if (ext === '.ppt' || ext === '.pptx') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export function MateriaisDocente() {
  const { user, role } = useAuth();
  const location = useLocation();
  const navState = (location.state as LocationNavState | null) ?? null;

  const isAdmin = role === 'Administrador';
  const isProfessor = role === 'Professor';
  const professorId = isProfessor ? user?.id : undefined;

  // Disciplinas
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [isLoadingDisciplinas, setIsLoadingDisciplinas] = useState<boolean>(true);
  const [disciplinasError, setDisciplinasError] = useState<string | null>(null);

  // Materiais
  const [materiais, setMateriais] = useState<Material[]>([]);
  const [isLoadingMateriais, setIsLoadingMateriais] = useState<boolean>(true);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filtros
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [disciplinaFilter, setDisciplinaFilter] = useState<string>(
    navState?.disciplinaId && !navState.openUpload ? String(navState.disciplinaId) : ''
  );
  const [categoriaFilter, setCategoriaFilter] = useState<string>('');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('todos');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ativos');

  // Modais e ações
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(
    Boolean(navState?.openUpload)
  );
  const [uploadPreset, setUploadPreset] = useState<{
    disciplinaId: number | null;
    turmaId: number | null;
  }>({
    disciplinaId: navState?.openUpload ? (navState.disciplinaId ?? null) : null,
    turmaId: navState?.openUpload ? (navState.turmaId ?? null) : null,
  });

  const [materialToEdit, setMaterialToEdit] = useState<Material | null>(null);
  const [materialToDeactivate, setMaterialToDeactivate] = useState<Material | null>(null);
  const [isDeactivating, setIsDeactivating] = useState<boolean>(false);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  // Debounce para campo de busca
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Carrega disciplinas do professor (ou todas as ativas para o admin)
  useEffect(() => {
    let isMounted = true;

    async function loadDisciplinas() {
      try {
        const data = await disciplinaService.listAll({
          professorId,
          ativo: true,
        });
        if (!isMounted) return;
        setDisciplinas(data);
        setDisciplinasError(null);
      } catch (error: unknown) {
        if (!isMounted) return;
        setDisciplinasError(
          extractErrorMessage(error, 'Não foi possível carregar as disciplinas.')
        );
      } finally {
        if (isMounted) setIsLoadingDisciplinas(false);
      }
    }

    void loadDisciplinas();
    return () => {
      isMounted = false;
    };
  }, [professorId, reloadKey]);

  // Carrega materiais com filtros
  useEffect(() => {
    let isMounted = true;

    const filters: MaterialFilters = {
      professorId,
      search: debouncedSearch || undefined,
      disciplinaId: disciplinaFilter ? Number(disciplinaFilter) : undefined,
      categoria:
        categoriaFilter !== '' ? (Number(categoriaFilter) as CategoriaMaterial) : undefined,
      publico:
        scopeFilter === 'todos' ? undefined : scopeFilter === 'publico',
      ativo: statusFilter === 'ativos',
    };

    async function loadMateriais() {
      try {
        const data = await materialService.listAll(filters);
        if (!isMounted) return;
        setMateriais(data);
        setErrorMessage(null);
      } catch (error: unknown) {
        if (!isMounted) return;
        setErrorMessage(
          extractErrorMessage(error, 'Não foi possível carregar os materiais publicados.')
        );
      } finally {
        if (isMounted) setIsLoadingMateriais(false);
      }
    }

    void loadMateriais();
    return () => {
      isMounted = false;
    };
  }, [
    professorId,
    debouncedSearch,
    disciplinaFilter,
    categoriaFilter,
    scopeFilter,
    statusFilter,
    reloadKey,
  ]);

  const sortedDisciplinas = useMemo(
    () =>
      [...disciplinas].sort(
        (a, b) =>
          a.nomeTurma.localeCompare(b.nomeTurma, 'pt-BR') ||
          a.nome.localeCompare(b.nome, 'pt-BR')
      ),
    [disciplinas]
  );

  const triggerReload = () => {
    setIsLoadingMateriais(true);
    setReloadKey((prev) => prev + 1);
  };

  const applyFilterChange = (updater: () => void) => {
    setIsLoadingMateriais(true);
    updater();
  };

  const handleOpenUpload = (disciplina?: Disciplina) => {
    setUploadPreset({
      disciplinaId: disciplina?.id ?? null,
      turmaId: disciplina?.turmaId ?? null,
    });
    setIsUploadModalOpen(true);
  };

  const handleFilterByDisciplina = (disciplina: Disciplina) => {
    applyFilterChange(() => {
      setDisciplinaFilter(String(disciplina.id));
      setScopeFilter('disciplina');
    });
  };

  const handleDownload = async (material: Material) => {
    if (downloadingId !== null) return;
    setDownloadingId(material.id);
    setErrorMessage(null);
    try {
      await materialService.download(material.id, material.nomeOriginal);
    } catch (error: unknown) {
      setErrorMessage(
        extractErrorMessage(error, 'Não foi possível baixar o arquivo selecionado.')
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!materialToDeactivate || isDeactivating) return;
    setIsDeactivating(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await materialService.deactivate(materialToDeactivate.id);
      setSuccessMessage(response.mensagem || 'Material arquivado com sucesso!');
      triggerReload();
    } catch (error: unknown) {
      setErrorMessage(extractErrorMessage(error, 'Falha ao arquivar o material.'));
    } finally {
      setIsDeactivating(false);
      setMaterialToDeactivate(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!materialToDelete || isDeleting) return;
    setIsDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await materialService.remove(materialToDelete.id);
      setSuccessMessage(
        response.mensagem || 'Material e arquivo físico removidos permanentemente!'
      );
      triggerReload();
    } catch (error: unknown) {
      setErrorMessage(extractErrorMessage(error, 'Falha ao excluir permanentemente o material.'));
    } finally {
      setIsDeleting(false);
      setMaterialToDelete(null);
    }
  };

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    disciplinaFilter !== '' ||
    categoriaFilter !== '' ||
    scopeFilter !== 'todos' ||
    statusFilter !== 'ativos';

  const clearFilters = () => {
    applyFilterChange(() => {
      setSearchInput('');
      setDebouncedSearch('');
      setDisciplinaFilter('');
      setCategoriaFilter('');
      setScopeFilter('todos');
      setStatusFilter('ativos');
    });
  };

  const selectClassName =
    'block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0d2949] focus:ring-2 focus:ring-[#0d2949]/20 focus:outline-hidden';

  return (
    <div className="space-y-8">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Gestão do Acervo e Materiais' : 'Meus Materiais e Disciplinas'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isAdmin
              ? 'Visão geral de todos os livros, apostilas e materiais didáticos publicados na Biblioteca Virtual.'
              : 'Publique livros no acervo público ou compartilhe apostilas, exercícios e slides com suas turmas.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={triggerReload}
            disabled={isLoadingMateriais}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoadingMateriais ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenUpload()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d2949] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#163d6b]"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Material</span>
          </button>
        </div>
      </div>

      {/* Alertas */}
      {successMessage && (
        <FeedbackAlert
          variant="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}
      {errorMessage && (
        <FeedbackAlert
          variant="error"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
        />
      )}
      {disciplinasError && (
        <FeedbackAlert
          variant="error"
          message={disciplinasError}
          onDismiss={() => setDisciplinasError(null)}
        />
      )}

      {/* Seção "Minhas Disciplinas" para Professor */}
      {isProfessor && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookMarked className="h-5 w-5 text-[#175a3a]" />
              <h3 className="text-base font-bold text-slate-900">Minhas Disciplinas</h3>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {sortedDisciplinas.length} disciplina(s) ativa(s)
            </span>
          </div>

          {isLoadingDisciplinas ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="h-4 w-2/3 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-1/3 rounded bg-slate-100" />
                  <div className="mt-6 h-8 w-full rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          ) : sortedDisciplinas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
              <BookOpen className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                Nenhuma disciplina ativa vinculada ao seu perfil
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Você ainda pode contribuir publicando obras diretamente no Acervo Público da
                Biblioteca.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedDisciplinas.map((disciplina) => {
                const isSelectedFilter = disciplinaFilter === String(disciplina.id);
                return (
                  <div
                    key={disciplina.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition ${
                      isSelectedFilter
                        ? 'border-[#0d2949] ring-2 ring-[#0d2949]/15'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{disciplina.nome}</h4>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0d2949]">
                          {disciplina.nomeTurma}
                        </span>
                      </div>
                      {disciplina.descricao && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                          {disciplina.descricao}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleFilterByDisciplina(disciplina)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-[#0d2949]"
                      >
                        <Filter className="h-3.5 w-3.5" />
                        <span>Filtrar materiais</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenUpload(disciplina)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#175a3a] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1e6e48]"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Publicar aqui</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Banner resumido para Admin */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0d2949]">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Visão Geral do Repositório e Disciplinas Ativas
              </p>
              <p className="text-xs text-slate-500">
                {sortedDisciplinas.length} disciplina(s) ativa(s) disponíveis para vinculação de
                materiais. Como Administrador, você pode moderar, editar, arquivar ou excluir
                qualquer item do acervo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Seção "Materiais Publicados" */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Materiais Publicados</h3>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#0d2949] hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {/* Barra de Filtros */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            {/* Busca */}
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setIsLoadingMateriais(true);
                }}
                placeholder="Buscar por título, descrição ou autor..."
                aria-label="Buscar materiais"
                className="block w-full rounded-xl border border-slate-300 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0d2949] focus:ring-2 focus:ring-[#0d2949]/20 focus:outline-hidden"
              />
            </div>

            {/* Disciplina */}
            <div className="md:col-span-3">
              <select
                aria-label="Filtrar por disciplina"
                value={disciplinaFilter}
                onChange={(e) =>
                  applyFilterChange(() => {
                    setDisciplinaFilter(e.target.value);
                    if (e.target.value && scopeFilter === 'publico') {
                      setScopeFilter('todos');
                    }
                  })
                }
                className={selectClassName}
              >
                <option value="">Todas as disciplinas</option>
                {sortedDisciplinas.map((disciplina) => (
                  <option key={disciplina.id} value={disciplina.id}>
                    {disciplina.nome} — {disciplina.nomeTurma}
                  </option>
                ))}
              </select>
            </div>

            {/* Categoria */}
            <div className="md:col-span-2">
              <select
                aria-label="Filtrar por categoria"
                value={categoriaFilter}
                onChange={(e) => applyFilterChange(() => setCategoriaFilter(e.target.value))}
                className={selectClassName}
              >
                <option value="">Todas categorias</option>
                {CATEGORIA_MATERIAL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Escopo */}
            <div className="md:col-span-3">
              <select
                aria-label="Filtrar por escopo"
                value={scopeFilter}
                onChange={(e) =>
                  applyFilterChange(() => {
                    const nextScope = e.target.value as ScopeFilter;
                    setScopeFilter(nextScope);
                    if (nextScope === 'publico') {
                      setDisciplinaFilter('');
                    }
                  })
                }
                className={selectClassName}
              >
                <option value="todos">Todos os escopos</option>
                <option value="publico">Acervo Público</option>
                <option value="disciplina">Restrito à Disciplina</option>
              </select>
            </div>
          </div>

          {/* Toggle de Status */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <span className="text-xs font-medium text-slate-500">Status de exibição:</span>
            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
              role="radiogroup"
              aria-label="Filtrar por status do material"
            >
              <button
                type="button"
                role="radio"
                aria-checked={statusFilter === 'ativos'}
                onClick={() => {
                  if (statusFilter !== 'ativos') {
                    applyFilterChange(() => setStatusFilter('ativos'));
                  }
                }}
                className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition ${
                  statusFilter === 'ativos'
                    ? 'bg-white text-[#0d2949] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ativos
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={statusFilter === 'inativos'}
                onClick={() => {
                  if (statusFilter !== 'inativos') {
                    applyFilterChange(() => setStatusFilter('inativos'));
                  }
                }}
                className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition ${
                  statusFilter === 'inativos'
                    ? 'bg-white text-[#0d2949] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inativos / Arquivados
              </button>
            </div>
          </div>
        </div>

        {/* Tabela de Materiais */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {isLoadingMateriais ? (
            <TableSkeleton columns={7} />
          ) : materiais.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h4 className="mt-3 text-base font-semibold text-slate-900">
                Nenhum material encontrado
              </h4>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                {hasActiveFilters
                  ? 'Nenhum item corresponde aos filtros selecionados. Tente ajustar os critérios de busca.'
                  : 'Você ainda não publicou materiais. Clique em "Novo Material" para começar.'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Limpar filtros
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenUpload()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0d2949] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163d6b]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Novo Material</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">
                      Material
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Arquivo
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Categoria
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Destino
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Enviado em
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {materiais.map((material) => {
                    const ext = getFileExtension(material.nomeOriginal);
                    const isDownloading = downloadingId === material.id;
                    const bibliographicSubtext = [
                      material.autor,
                      material.anoPublicacao ? String(material.anoPublicacao) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <tr key={material.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="max-w-xs px-5 py-4">
                          <p className="font-semibold text-slate-900">{material.titulo}</p>
                          {bibliographicSubtext && (
                            <p className="mt-0.5 text-xs text-slate-500">{bibliographicSubtext}</p>
                          )}
                          {isAdmin && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              Publicado por: {material.nomeProfessor}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${getExtensionBadgeStyle(
                                material.nomeOriginal
                              )}`}
                            >
                              {ext || 'ARQ'}
                            </span>
                            <span className="text-xs font-medium text-slate-600">
                              {formatFileSize(material.tamanhoBytes)}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {CATEGORIA_MATERIAL_LABELS[material.categoria]}
                          </span>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          {material.publico ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-[#175a3a]">
                              <Globe className="h-3 w-3" />
                              Acervo Público
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-[#0d2949]">
                              {material.nomeDisciplina || 'Disciplina'}
                              {material.nomeTurma ? ` — ${material.nomeTurma}` : ''}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-xs whitespace-nowrap text-slate-600">
                          {formatDateBr(material.dataCriacao)}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <StatusBadge
                            active={material.ativo}
                            activeLabel="Ativo"
                            inactiveLabel="Arquivado"
                          />
                        </td>

                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownload(material)}
                              disabled={!material.ativo || isDownloading}
                              title={
                                material.ativo
                                  ? `Baixar ${material.nomeOriginal}`
                                  : 'Reative o material para baixar'
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-[#175a3a]/40 hover:bg-emerald-50 hover:text-[#175a3a] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {isDownloading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                              <span className="hidden xl:inline">Baixar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setMaterialToEdit(material)}
                              title="Editar metadados ou reativar"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-100 hover:text-[#0d2949]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">
                                {material.ativo ? 'Editar' : 'Editar / Reativar'}
                              </span>
                            </button>

                            {material.ativo && (
                              <button
                                type="button"
                                onClick={() => setMaterialToDeactivate(material)}
                                title="Arquivar (desativar logicamente)"
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
                              >
                                <Archive className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline">Arquivar</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setMaterialToDelete(material)}
                              title="Excluir permanentemente do servidor"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Excluir</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!isLoadingMateriais && materiais.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
              Exibindo <strong>{materiais.length}</strong> material(is).
            </div>
          )}
        </div>
      </section>

      {/* Modal de Upload */}
      <UploadMaterialModal
        isOpen={isUploadModalOpen}
        disciplinas={disciplinas}
        initialDisciplinaId={uploadPreset.disciplinaId}
        initialTurmaId={uploadPreset.turmaId}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={(message) => {
          setSuccessMessage(message);
          triggerReload();
        }}
      />

      {/* Modal de Edição */}
      <EditMaterialModal
        material={materialToEdit}
        disciplinas={disciplinas}
        onClose={() => setMaterialToEdit(null)}
        onSuccess={(message) => {
          setSuccessMessage(message);
          triggerReload();
        }}
      />

      {/* Modal de Confirmação — Arquivar (Desativação Lógica) */}
      <ConfirmActionModal
        isOpen={materialToDeactivate !== null}
        title="Arquivar material"
        description={
          <p>
            Deseja arquivar o material{' '}
            <strong className="text-slate-900">{materialToDeactivate?.titulo}</strong>?
          </p>
        }
        warning="O material deixará de aparecer para os alunos, mas o arquivo permanecerá salvo no servidor e poderá ser reativado a qualquer momento pela edição."
        confirmLabel="Confirmar arquivamento"
        submittingLabel="Arquivando..."
        isSubmitting={isDeactivating}
        onCancel={() => setMaterialToDeactivate(null)}
        onConfirm={handleConfirmDeactivate}
      />

      {/* Modal de Confirmação — Exclusão Física Permanente */}
      <ConfirmActionModal
        isOpen={materialToDelete !== null}
        title="Excluir material permanentemente"
        description={
          <p>
            Tem certeza de que deseja apagar permanentemente{' '}
            <strong className="text-slate-900">{materialToDelete?.titulo}</strong> (
            <span className="font-mono text-xs">{materialToDelete?.nomeOriginal}</span>)?
          </p>
        }
        warning="Atenção: esta ação é irreversível. O registro no banco de dados e o arquivo físico armazenado no servidor serão removidos definitivamente."
        confirmLabel="Excluir permanentemente"
        submittingLabel="Excluindo..."
        isSubmitting={isDeleting}
        onCancel={() => setMaterialToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
