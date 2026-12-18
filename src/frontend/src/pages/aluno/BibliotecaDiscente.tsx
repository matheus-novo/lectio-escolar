import {
  BookMarked,
  BookOpen,
  Calendar,
  Download,
  Eye,
  FilterX,
  Globe,
  HardDrive,
  Info,
  Library,
  Loader2,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PdfPreviewModal } from '../../components/modals/PdfPreviewModal';
import { FeedbackAlert } from '../../components/ui/FeedbackAlert';
import { useAuth } from '../../contexts/AuthContext';
import { extractErrorMessage } from '../../services/api';
import { disciplinaService } from '../../services/disciplinaService';
import { extractBlobErrorMessage, materialService } from '../../services/materialService';
import {
  CATEGORIA_MATERIAL_LABELS,
  CATEGORIA_MATERIAL_OPTIONS,
  type CategoriaMaterial,
  type Disciplina,
  type Material,
  type MaterialFilters,
} from '../../types';
import {
  formatDateBr,
  formatFileSize,
  getFileExtensionLabel,
  isPdfFile,
} from '../../utils/formatters';

type ScopeTab = 'todos' | 'materias' | 'publico';

function getFormatBadgeStyle(extLabel: string): string {
  if (extLabel === 'PDF') return 'bg-rose-100 text-rose-700 border-rose-200';
  if (extLabel === 'DOC' || extLabel === 'DOCX') {
    return 'bg-blue-100 text-blue-700 border-blue-200';
  }
  if (extLabel === 'PPT' || extLabel === 'PPTX') {
    return 'bg-orange-100 text-orange-800 border-orange-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function resolveInitialScope(searchParams: URLSearchParams): ScopeTab {
  const publicoParam = searchParams.get('publico');
  if (publicoParam === 'true') return 'publico';
  if (publicoParam === 'false' || searchParams.get('disciplinaId')) return 'materias';
  return 'todos';
}

export function BibliotecaDiscente() {
  const { role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAluno = role === 'Aluno';

  // Disciplinas
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [isLoadingDisciplinas, setIsLoadingDisciplinas] = useState<boolean>(true);
  const [disciplinasError, setDisciplinasError] = useState<string | null>(null);

  // Filtros inicializados a partir da URL
  const [searchInput, setSearchInput] = useState<string>(
    () => searchParams.get('search') ?? ''
  );
  const [debouncedSearch, setDebouncedSearch] = useState<string>(
    () => (searchParams.get('search') ?? '').trim()
  );
  const [scopeTab, setScopeTab] = useState<ScopeTab>(() =>
    resolveInitialScope(searchParams)
  );
  const [disciplinaFilter, setDisciplinaFilter] = useState<string>(
    () => searchParams.get('disciplinaId') ?? ''
  );
  const [categoriaFilter, setCategoriaFilter] = useState<string>(
    () => searchParams.get('categoria') ?? ''
  );

  // Materiais
  const [materiais, setMateriais] = useState<Material[]>([]);
  const [isLoadingMateriais, setIsLoadingMateriais] = useState<boolean>(true);
  const [materiaisError, setMateriaisError] = useState<string | null>(null);

  // Preview e Download
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Debounce de 350ms na busca textual
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Sincroniza os filtros ativos na query string da URL
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (debouncedSearch) nextParams.set('search', debouncedSearch);
    if (disciplinaFilter) nextParams.set('disciplinaId', disciplinaFilter);
    if (scopeTab === 'publico') nextParams.set('publico', 'true');
    if (scopeTab === 'materias' && !disciplinaFilter) nextParams.set('publico', 'false');
    if (categoriaFilter !== '') nextParams.set('categoria', categoriaFilter);

    setSearchParams(nextParams, { replace: true });
  }, [debouncedSearch, disciplinaFilter, scopeTab, categoriaFilter, setSearchParams]);

  // Carrega as matérias da turma do aluno (ou matérias ativas para consulta de Prof/Admin)
  useEffect(() => {
    let isMounted = true;

    async function loadDisciplinas() {
      try {
        const data = await disciplinaService.listAll({ ativo: true });
        if (!isMounted) return;
        setDisciplinas(data);
        setDisciplinasError(null);
      } catch (error: unknown) {
        if (!isMounted) return;
        setDisciplinasError(
          extractErrorMessage(error, 'Não foi possível carregar as disciplinas disponíveis.')
        );
      } finally {
        if (isMounted) setIsLoadingDisciplinas(false);
      }
    }

    void loadDisciplinas();
    return () => {
      isMounted = false;
    };
  }, []);

  // Carrega materiais filtrados do backend
  useEffect(() => {
    let isMounted = true;

    const filters: MaterialFilters = {
      search: debouncedSearch || undefined,
      disciplinaId: disciplinaFilter ? Number(disciplinaFilter) : undefined,
      categoria:
        categoriaFilter !== '' ? (Number(categoriaFilter) as CategoriaMaterial) : undefined,
      publico:
        scopeTab === 'publico' ? true : scopeTab === 'materias' ? false : undefined,
      ativo: true,
    };

    async function loadMateriais() {
      try {
        const data = await materialService.listAll(filters);
        if (!isMounted) return;
        setMateriais(data);
        setMateriaisError(null);
      } catch (error: unknown) {
        if (!isMounted) return;
        setMateriaisError(
          extractErrorMessage(error, 'Não foi possível carregar os materiais da biblioteca.')
        );
      } finally {
        if (isMounted) setIsLoadingMateriais(false);
      }
    }

    void loadMateriais();
    return () => {
      isMounted = false;
    };
  }, [debouncedSearch, disciplinaFilter, categoriaFilter, scopeTab]);

  const sortedDisciplinas = useMemo(
    () =>
      [...disciplinas].sort(
        (a, b) =>
          a.nome.localeCompare(b.nome, 'pt-BR') || a.nomeTurma.localeCompare(b.nomeTurma, 'pt-BR')
      ),
    [disciplinas]
  );

  const hasActiveFilters =
    searchInput.trim() !== '' ||
    scopeTab !== 'todos' ||
    disciplinaFilter !== '' ||
    categoriaFilter !== '';

  const applyFilterChange = (updater: () => void) => {
    setIsLoadingMateriais(true);
    updater();
  };

  const handleToggleAcervoPublico = () => {
    applyFilterChange(() => {
      if (scopeTab === 'publico') {
        setScopeTab('todos');
      } else {
        setScopeTab('publico');
        setDisciplinaFilter('');
      }
    });
  };

  const handleToggleDisciplinaCard = (disciplina: Disciplina) => {
    const idStr = String(disciplina.id);
    applyFilterChange(() => {
      if (disciplinaFilter === idStr) {
        setDisciplinaFilter('');
        setScopeTab('todos');
      } else {
        setDisciplinaFilter(idStr);
        setScopeTab('materias');
      }
    });
  };

  const handleClearFilters = () => {
    applyFilterChange(() => {
      setSearchInput('');
      setDebouncedSearch('');
      setScopeTab('todos');
      setDisciplinaFilter('');
      setCategoriaFilter('');
    });
  };

  const handleDownload = async (material: Material) => {
    if (downloadingId !== null) return;
    setDownloadingId(material.id);
    setDownloadError(null);

    try {
      await materialService.download(material.id, material.nomeOriginal);
    } catch (error: unknown) {
      const message = await extractBlobErrorMessage(
        error,
        'Não foi possível baixar o arquivo selecionado.'
      );
      setDownloadError(message);
    } finally {
      setDownloadingId(null);
    }
  };

  const selectClassName =
    'block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0d2949] focus:ring-2 focus:ring-[#0d2949]/20 focus:outline-hidden';

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 text-xs font-semibold text-teal-800">
            <Library className="h-3.5 w-3.5" />
            Catálogo de Leitura e Estudos
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Biblioteca Virtual
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isAluno
              ? 'Acesse livros do acervo público e materiais compartilhados pelos professores das suas matérias.'
              : 'Explore o catálogo público de livros e os materiais ativos disponíveis na biblioteca.'}
          </p>
        </div>
      </div>

      {/* Alertas */}
      {downloadError && (
        <FeedbackAlert
          variant="error"
          message={downloadError}
          onDismiss={() => setDownloadError(null)}
        />
      )}
      {materiaisError && (
        <FeedbackAlert
          variant="error"
          message={materiaisError}
          onDismiss={() => setMateriaisError(null)}
        />
      )}
      {disciplinasError && (
        <FeedbackAlert
          variant="error"
          message={disciplinasError}
          onDismiss={() => setDisciplinasError(null)}
        />
      )}

      {/* Seção Superior: Acervo Público + Minhas Matérias */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold tracking-wide text-slate-700 uppercase">
            {isAluno ? 'Minhas Matérias e Acervo da Biblioteca' : 'Atalhos por Escopo e Matérias'}
          </h3>
          {!isLoadingDisciplinas && (
            <span className="text-xs text-slate-500">
              {sortedDisciplinas.length} matéria(s) disponível(is)
            </span>
          )}
        </div>

        {isLoadingDisciplinas ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                <div className="mt-3 h-3 w-1/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card Especial Fixo: Acervo Público */}
            <button
              type="button"
              onClick={handleToggleAcervoPublico}
              aria-pressed={scopeTab === 'publico'}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                scopeTab === 'publico'
                  ? 'border-teal-600 bg-teal-600 text-white shadow-md ring-2 ring-teal-500/30'
                  : 'border-teal-200 bg-linear-to-br from-teal-50 to-emerald-50/70 text-slate-900 hover:border-teal-400 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    scopeTab === 'publico'
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-100 text-teal-700'
                  }`}
                >
                  <Globe className="h-5 w-5" />
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    scopeTab === 'publico'
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  Acesso Livre
                </span>
              </div>
              <div className="mt-3">
                <p className="text-sm font-bold">Acervo Público da Biblioteca</p>
                <p
                  className={`mt-0.5 text-xs ${
                    scopeTab === 'publico' ? 'text-teal-50' : 'text-slate-600'
                  }`}
                >
                  Livros e obras abertas a todos os estudantes
                </p>
              </div>
            </button>

            {/* Cards das Disciplinas */}
            {sortedDisciplinas.map((disciplina) => {
              const isSelected = disciplinaFilter === String(disciplina.id);
              return (
                <button
                  key={disciplina.id}
                  type="button"
                  onClick={() => handleToggleDisciplinaCard(disciplina)}
                  aria-pressed={isSelected}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-[#0d2949] bg-[#0d2949] text-white shadow-md ring-2 ring-[#0d2949]/25'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-[#0d2949]/40 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-slate-100 text-[#0d2949]'
                      }`}
                    >
                      <BookMarked className="h-4 w-4" />
                    </div>
                    <span
                      className={`truncate rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-[#0d2949]'
                      }`}
                    >
                      {disciplina.nomeTurma}
                    </span>
                  </div>
                  <div className="mt-3 min-w-0">
                    <p className="truncate text-sm font-bold">{disciplina.nome}</p>
                    <p
                      className={`mt-0.5 truncate text-xs ${
                        isSelected ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      Prof. {disciplina.nomeProfessor}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Barra de Busca e Filtros Combinados */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Busca Textual */}
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setIsLoadingMateriais(true);
              }}
              placeholder="Buscar por título, assunto ou autor da obra..."
              aria-label="Buscar na biblioteca"
              className="block w-full rounded-xl border border-slate-300 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0d2949] focus:ring-2 focus:ring-[#0d2949]/20 focus:outline-hidden"
            />
          </div>

          {/* Dropdown de Matéria */}
          <div className="md:col-span-4">
            <select
              aria-label="Filtrar por matéria"
              value={disciplinaFilter}
              onChange={(e) => {
                const value = e.target.value;
                applyFilterChange(() => {
                  setDisciplinaFilter(value);
                  if (value) {
                    setScopeTab('materias');
                  } else if (scopeTab === 'materias') {
                    setScopeTab('todos');
                  }
                });
              }}
              className={selectClassName}
            >
              <option value="">Todas as matérias</option>
              {sortedDisciplinas.map((disciplina) => (
                <option key={disciplina.id} value={disciplina.id}>
                  {disciplina.nome} — {disciplina.nomeTurma}
                </option>
              ))}
            </select>
          </div>

          {/* Dropdown de Categoria */}
          <div className="md:col-span-3">
            <select
              aria-label="Filtrar por categoria"
              value={categoriaFilter}
              onChange={(e) => applyFilterChange(() => setCategoriaFilter(e.target.value))}
              className={selectClassName}
            >
              <option value="">Todas as categorias</option>
              {CATEGORIA_MATERIAL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pills de Escopo + Limpar Filtros + Contador */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div
            className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1"
            role="tablist"
            aria-label="Escopo dos materiais"
          >
            {(
              [
                { value: 'todos', label: 'Todos' },
                { value: 'materias', label: 'Minhas Matérias' },
                { value: 'publico', label: 'Acervo Público' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={scopeTab === tab.value}
                onClick={() => {
                  if (scopeTab === tab.value) return;
                  applyFilterChange(() => {
                    setScopeTab(tab.value);
                    if (tab.value === 'publico' || tab.value === 'todos') {
                      setDisciplinaFilter('');
                    }
                  });
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  scopeTab === tab.value
                    ? 'bg-white text-[#0d2949] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {!isLoadingMateriais && (
              <span className="text-xs font-medium text-slate-500">
                <strong className="text-slate-800">{materiais.length}</strong> resultado(s)
                encontrado(s)
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#0d2949]"
              >
                <FilterX className="h-3.5 w-3.5" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Catálogo de Materiais (Grid de Cards) */}
      <section>
        {isLoadingMateriais ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="flex h-64 animate-pulse flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex gap-2">
                    <div className="h-5 w-12 rounded-md bg-slate-200" />
                    <div className="h-5 w-20 rounded-md bg-slate-200" />
                    <div className="h-5 w-24 rounded-full bg-slate-100" />
                  </div>
                  <div className="mt-4 h-5 w-4/5 rounded bg-slate-200" />
                  <div className="mt-2 h-3.5 w-1/2 rounded bg-slate-100" />
                  <div className="mt-4 space-y-2">
                    <div className="h-3 w-full rounded bg-slate-100" />
                    <div className="h-3 w-5/6 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                  <div className="h-9 flex-1 rounded-xl bg-slate-200" />
                  <div className="h-9 w-24 rounded-xl bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : materiais.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <BookOpen className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">
              Nenhum material encontrado para os filtros selecionados
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              {hasActiveFilters
                ? 'Experimente remover alguns filtros ou buscar por outro termo, título ou autor.'
                : 'Ainda não há materiais publicados para sua turma ou no acervo público.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0d2949] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#163d6b]"
              >
                <FilterX className="h-3.5 w-3.5" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {materiais.map((material) => {
              const extLabel = getFileExtensionLabel(material.nomeOriginal);
              const isPdf = isPdfFile(material.nomeOriginal, material.contentType);
              const isDownloading = downloadingId === material.id;
              const bibliographic = [
                material.autor,
                material.anoPublicacao ? String(material.anoPublicacao) : null,
              ]
                .filter(Boolean)
                .join(' • ');

              return (
                <article
                  key={material.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    {/* Badges do topo */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase ${getFormatBadgeStyle(
                          extLabel
                        )}`}
                      >
                        {extLabel}
                      </span>

                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {CATEGORIA_MATERIAL_LABELS[material.categoria]}
                      </span>

                      {material.publico ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                          <Globe className="h-3 w-3" />
                          Acervo Público
                        </span>
                      ) : (
                        <span className="inline-flex max-w-full truncate rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0d2949]">
                          {material.nomeDisciplina || 'Disciplina'}
                          {material.nomeTurma ? ` — ${material.nomeTurma}` : ''}
                        </span>
                      )}
                    </div>

                    {/* Título e Autor/Ano */}
                    <h4 className="mt-3.5 text-base font-bold leading-snug text-slate-900">
                      {material.titulo}
                    </h4>

                    {bibliographic && (
                      <p className="mt-1 text-xs font-medium text-teal-700">{bibliographic}</p>
                    )}

                    {/* Descrição resumida */}
                    {material.descricao ? (
                      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {material.descricao}
                      </p>
                    ) : (
                      <p className="mt-2.5 text-xs text-slate-400 italic">
                        Sem descrição adicional.
                      </p>
                    )}
                  </div>

                  {/* Metadados + Ações */}
                  <div className="mt-5 space-y-3.5 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="h-3 w-3 text-slate-400" />
                        {formatFileSize(material.tamanhoBytes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-slate-400" />
                        {formatDateBr(material.dataCriacao)}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1 truncate">
                        <UserIcon className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{material.nomeProfessor}</span>
                      </span>
                    </div>

                    {isPdf ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewMaterial(material)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0d2949] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#163d6b]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Visualizar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(material)}
                          disabled={downloadingId !== null}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isDownloading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>{isDownloading ? 'Baixando...' : 'Baixar'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(material)}
                          disabled={downloadingId !== null}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#175a3a] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#1e6e48] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isDownloading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Baixando arquivo...</span>
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" />
                              <span>Baixar Arquivo ({extLabel})</span>
                            </>
                          )}
                        </button>
                        <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                          <Info className="h-3.5 w-3.5 shrink-0" />
                          <span>Pré-visualização em tela exclusiva para PDF.</span>
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal de Pré-visualização de PDF */}
      <PdfPreviewModal
        material={previewMaterial}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
}
