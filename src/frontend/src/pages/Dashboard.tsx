import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Calendar,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Globe,
  Library,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PdfPreviewModal } from '../components/modals/PdfPreviewModal';
import { FeedbackAlert } from '../components/ui/FeedbackAlert';
import { useAuth } from '../contexts/AuthContext';
import { disciplinaService } from '../services/disciplinaService';
import { extractBlobErrorMessage, materialService } from '../services/materialService';
import { CATEGORIA_MATERIAL_LABELS, type Disciplina, type Material } from '../types';
import {
  formatDateBr,
  formatFileSize,
  getFileExtensionLabel,
  isPdfFile,
} from '../utils/formatters';

const RECENT_MATERIALS_LIMIT = 6;

export function Dashboard() {
  const { user, role } = useAuth();
  const navigate = useNavigate();

  const isProfessor = role === 'Professor';
  const isAdmin = role === 'Administrador';
  const isAluno = role === 'Aluno';

  // Resumo Professor
  const [professorDisciplinas, setProfessorDisciplinas] = useState<Disciplina[]>([]);
  const [materiaisCount, setMateriaisCount] = useState<number>(0);
  const [isLoadingProfessor, setIsLoadingProfessor] = useState<boolean>(isProfessor);

  // Resumo Aluno
  const [alunoDisciplinas, setAlunoDisciplinas] = useState<Disciplina[]>([]);
  const [recentMateriais, setRecentMateriais] = useState<Material[]>([]);
  const [isLoadingAluno, setIsLoadingAluno] = useState<boolean>(isAluno);
  const [quickSearch, setQuickSearch] = useState<string>('');
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isProfessor || !user?.id) return;
    let isMounted = true;
    const professorId = user.id;

    async function loadProfessorSummary() {
      try {
        const [disciplinasData, materiaisData] = await Promise.all([
          disciplinaService.listAll({ professorId, ativo: true }),
          materialService.listAll({ professorId, ativo: true }),
        ]);
        if (!isMounted) return;
        setProfessorDisciplinas(disciplinasData);
        setMateriaisCount(materiaisData.length);
      } catch {
        // Falha silenciosa no resumo rápido
      } finally {
        if (isMounted) setIsLoadingProfessor(false);
      }
    }

    void loadProfessorSummary();
    return () => {
      isMounted = false;
    };
  }, [isProfessor, user?.id]);

  useEffect(() => {
    if (!isAluno || !user?.id) return;
    let isMounted = true;

    async function loadAlunoSummary() {
      try {
        const [disciplinasData, materiaisData] = await Promise.all([
          disciplinaService.listAll({ ativo: true }),
          materialService.listAll({ ativo: true }),
        ]);
        if (!isMounted) return;
        setAlunoDisciplinas(disciplinasData);
        setRecentMateriais(materiaisData.slice(0, RECENT_MATERIALS_LIMIT));
      } catch {
        // Falha silenciosa no resumo rápido
      } finally {
        if (isMounted) setIsLoadingAluno(false);
      }
    }

    void loadAlunoSummary();
    return () => {
      isMounted = false;
    };
  }, [isAluno, user?.id]);

  const handleQuickSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = quickSearch.trim();
    if (trimmed) {
      navigate(`/biblioteca?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/biblioteca');
    }
  };

  const handleQuickDownload = async (material: Material) => {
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

  return (
    <div className="space-y-8">
      {/* Banner de Boas-vindas */}
      <div className="rounded-2xl bg-linear-to-r from-[#0d2949] to-[#175a3a] p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-100 backdrop-blur-xs">
              {isAdmin && <ShieldCheck className="h-3.5 w-3.5" />}
              {isProfessor && <BookOpen className="h-3.5 w-3.5" />}
              {isAluno && <Library className="h-3.5 w-3.5" />}
              Perfil {role}
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Olá, {user?.nome}!
            </h2>
            <p className="mt-1 text-sm text-slate-100">
              {isAluno
                ? 'Explore os livros do Acervo Público da Biblioteca e os materiais preparados pelos professores das suas matérias.'
                : 'Bem-vindo(a) à Lectio Escolar, a Biblioteca Pública Virtual dedicada ao compartilhamento de livros, obras literárias e materiais de apoio da rede pública.'}
            </p>
          </div>

          {(isProfessor || isAdmin) && (
            <Link
              to="/docente/materiais"
              state={{ openUpload: true }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0d2949] shadow-sm transition hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
              <span>Publicar Novo Material</span>
            </Link>
          )}

          {isAluno && (
            <Link
              to="/biblioteca?publico=true"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0d2949] shadow-sm transition hover:bg-emerald-50"
            >
              <Globe className="h-4 w-4 text-teal-700" />
              <span>Explorar Acervo Público</span>
            </Link>
          )}
        </div>

        {/* Busca Rápida para Aluno */}
        {isAluno && (
          <form
            onSubmit={handleQuickSearchSubmit}
            className="mt-6 flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Pesquise por livro, autor, apostila ou assunto..."
                aria-label="Pesquisar na biblioteca"
                className="block w-full rounded-xl border-0 bg-white py-3 pr-4 pl-11 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:ring-2 focus:ring-emerald-300 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-400"
            >
              <Search className="h-4 w-4" />
              <span>Buscar na Biblioteca</span>
            </button>
          </form>
        )}
      </div>

      {/* Erro de download rápido */}
      {downloadError && (
        <FeedbackAlert
          variant="error"
          message={downloadError}
          onDismiss={() => setDownloadError(null)}
        />
      )}

      {/* Experiência Discente (Aluno) */}
      {isAluno && (
        <div className="space-y-8">
          {/* Minhas Matérias */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-[#0d2949]" />
                <h3 className="text-base font-bold text-slate-900">Minhas Matérias</h3>
              </div>
              <Link
                to="/biblioteca"
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
              >
                <span>Abrir biblioteca completa</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoadingAluno ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                  to="/biblioteca?publico=true"
                  className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-linear-to-br from-teal-50 to-emerald-50/70 p-4 transition hover:border-teal-400 hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                      <Globe className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-teal-700" />
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-bold text-slate-900">Acervo Público</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Livros e obras abertas para leitura
                    </p>
                  </div>
                </Link>

                {alunoDisciplinas.map((disciplina) => (
                  <Link
                    key={disciplina.id}
                    to={`/biblioteca?disciplinaId=${disciplina.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-[#0d2949]/40 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0d2949]">
                        {disciplina.nomeTurma}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </div>
                    <div className="mt-3">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {disciplina.nome}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        Prof. {disciplina.nomeProfessor}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Últimos Materiais Adicionados */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#175a3a]" />
                <h3 className="text-base font-bold text-slate-900">
                  Últimos Materiais Adicionados
                </h3>
              </div>
              <Link
                to="/biblioteca"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d2949] hover:underline"
              >
                <span>Ver todos</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoadingAluno ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="h-4 w-1/3 rounded bg-slate-200" />
                    <div className="mt-3 h-5 w-4/5 rounded bg-slate-200" />
                    <div className="mt-6 h-9 w-full rounded-xl bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : recentMateriais.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  Nenhum material disponível no momento
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Assim que novos livros ou materiais forem publicados, eles aparecerão aqui.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {recentMateriais.map((material) => {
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
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 uppercase">
                            {extLabel}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {CATEGORIA_MATERIAL_LABELS[material.categoria]}
                          </span>
                          {material.publico ? (
                            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                              Acervo Público
                            </span>
                          ) : (
                            <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#0d2949]">
                              {material.nomeDisciplina}
                            </span>
                          )}
                        </div>

                        <h4 className="mt-3 line-clamp-2 text-sm font-bold text-slate-900">
                          {material.titulo}
                        </h4>
                        {bibliographic && (
                          <p className="mt-0.5 text-xs font-medium text-teal-700">
                            {bibliographic}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>{formatFileSize(material.tamanhoBytes)}</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-slate-400" />
                            {formatDateBr(material.dataCriacao)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {isPdf && (
                            <button
                              type="button"
                              onClick={() => setPreviewMaterial(material)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0d2949] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#163d6b]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Visualizar</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleQuickDownload(material)}
                            disabled={downloadingId !== null}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              isPdf
                                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                : 'flex-1 bg-[#175a3a] text-white hover:bg-[#1e6e48]'
                            }`}
                          >
                            {isDownloading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>{isPdf ? 'Baixar' : `Baixar (${extLabel})`}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Resumo Docente (Professor) */}
      {isProfessor && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div>
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Disciplinas sob sua responsabilidade
                </p>
                <p className="mt-2 text-3xl font-bold text-[#0d2949]">
                  {isLoadingProfessor ? '—' : professorDisciplinas.length}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#0d2949]">
                <BookMarked className="h-6 w-6" />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div>
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Materiais ativos publicados
                </p>
                <p className="mt-2 text-3xl font-bold text-[#175a3a]">
                  {isLoadingProfessor ? '—' : materiaisCount}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#175a3a]">
                <FileText className="h-6 w-6" />
              </div>
            </div>
          </div>

          {!isLoadingProfessor && professorDisciplinas.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Acesso rápido às suas disciplinas
                </h3>
                <Link
                  to="/docente/materiais"
                  className="text-xs font-semibold text-[#175a3a] hover:underline"
                >
                  Ver painel docente completo
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {professorDisciplinas.map((disciplina) => (
                  <Link
                    key={disciplina.id}
                    to="/docente/materiais"
                    state={{
                      openUpload: true,
                      disciplinaId: disciplina.id,
                      turmaId: disciplina.turmaId,
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-[#175a3a]/40 hover:bg-emerald-50 hover:text-[#175a3a]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      {disciplina.nome} — {disciplina.nomeTurma}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Cards de Acesso Rápido */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {(isAdmin || isProfessor) && (
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-teal-500/30 hover:shadow-md">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Library className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">Catálogo da Biblioteca</h3>
              <p className="mt-1 text-sm text-slate-600">
                Consulte o acervo público e visualize os materiais exatamente como os alunos
                enxergam na biblioteca.
              </p>
            </div>
            <div className="mt-6">
              <Link
                to="/biblioteca"
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-[#0d2949]"
              >
                <span>Explorar Biblioteca</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        {(isAdmin || isProfessor) && (
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-[#175a3a]/30 hover:shadow-md">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#175a3a]">
                <FolderOpen className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                {isAdmin ? 'Gestão do Acervo' : 'Meus Materiais'}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {isAdmin
                  ? 'Gerencie livros no acervo público e materiais didáticos vinculados às turmas e disciplinas.'
                  : 'Envie PDFs, apresentações e livros, organize por disciplina ou compartilhe no acervo público.'}
              </p>
            </div>
            <div className="mt-6">
              <Link
                to="/docente/materiais"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#175a3a] hover:text-[#0d2949]"
              >
                <span>{isAdmin ? 'Acessar Gestão do Acervo' : 'Ir para Meus Materiais'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        {(isAdmin || isProfessor) && (
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-[#0d2949]/30 hover:shadow-md">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-[#0d2949]">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Comunidade de Leitores e Professores
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {isAdmin
                  ? 'Cadastre e gerencie o acesso de Administradores, Professores colaboradores do acervo e Alunos leitores da rede pública.'
                  : 'Consulte a listagem de leitores (alunos) e professores cadastrados na Biblioteca Pública Virtual.'}
              </p>
            </div>
            <div className="mt-6">
              <Link
                to="/admin/usuarios"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0d2949] hover:text-[#175a3a]"
              >
                <span>Acessar Gestão de Usuários</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-[#175a3a]/30 hover:shadow-md">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#175a3a]">
              <UserCircle className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">
              Meu Perfil e Credenciais
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Confira seus dados de cadastro na biblioteca virtual, número de matrícula ou
              registro funcional, e realize a alteração segura da sua senha.
            </p>
          </div>
          <div className="mt-6">
            <Link
              to="/perfil"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#175a3a] hover:text-[#0d2949]"
            >
              <span>Visualizar Meu Perfil</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Leitor de PDF direto do Dashboard Discente */}
      <PdfPreviewModal
        material={previewMaterial}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
}
