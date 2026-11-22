import axios from 'axios';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  FileText,
  Globe,
  Loader2,
  RefreshCw,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { extractErrorMessage } from '../../services/api';
import { materialService } from '../../services/materialService';
import {
  ALLOWED_MATERIAL_EXTENSIONS,
  CATEGORIA_MATERIAL_OPTIONS,
  CategoriaMaterial,
  MAX_MATERIAL_SIZE_BYTES,
  type Disciplina,
  type DuplicateMaterialConflict,
} from '../../types';
import { formatFileSize, getFileExtension } from '../../utils/formatters';

interface UploadMaterialModalProps {
  isOpen: boolean;
  disciplinas: Disciplina[];
  initialDisciplinaId?: number | null;
  initialTurmaId?: number | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface UploadFormErrors {
  arquivo?: string;
  titulo?: string;
  anoPublicacao?: string;
  turmaId?: string;
  disciplinaId?: string;
}

type UploadFormContentProps = Omit<UploadMaterialModalProps, 'isOpen'>;

function getFormatBadgeColor(ext: string): string {
  if (ext === '.pdf') return 'bg-rose-100 text-rose-700 border-rose-200';
  if (ext === '.doc' || ext === '.docx') return 'bg-blue-100 text-blue-700 border-blue-200';
  if (ext === '.ppt' || ext === '.pptx') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function UploadFormContent({
  disciplinas,
  initialDisciplinaId,
  initialTurmaId,
  onClose,
  onSuccess,
}: UploadFormContentProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialDisciplina = initialDisciplinaId
    ? disciplinas.find((d) => d.id === initialDisciplinaId)
    : undefined;

  const resolvedInitialTurmaId = initialDisciplina
    ? String(initialDisciplina.turmaId)
    : initialTurmaId
      ? String(initialTurmaId)
      : '';

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [titulo, setTitulo] = useState<string>('');
  const [descricao, setDescricao] = useState<string>('');
  const [categoria, setCategoria] = useState<CategoriaMaterial>(CategoriaMaterial.Apostila);
  const [autor, setAutor] = useState<string>('');
  const [anoPublicacao, setAnoPublicacao] = useState<string>('');
  const [publico, setPublico] = useState<boolean>(false);
  const [turmaId, setTurmaId] = useState<string>(resolvedInitialTurmaId);
  const [disciplinaId, setDisciplinaId] = useState<string>(
    initialDisciplina ? String(initialDisciplina.id) : ''
  );

  const [fieldErrors, setFieldErrors] = useState<UploadFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [conflictError, setConflictError] = useState<DuplicateMaterialConflict | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const activeDisciplinas = useMemo(
    () => disciplinas.filter((d) => d.ativo),
    [disciplinas]
  );

  const turmaOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of activeDisciplinas) {
      if (!map.has(d.turmaId)) {
        map.set(d.turmaId, d.nomeTurma);
      }
    }
    return Array.from(map.entries())
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [activeDisciplinas]);

  const filteredDisciplinas = useMemo(() => {
    const base = turmaId
      ? activeDisciplinas.filter((d) => d.turmaId === Number(turmaId))
      : activeDisciplinas;
    return [...base].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [activeDisciplinas, turmaId]);

  const validateAndSelectFile = (file: File | undefined) => {
    if (!file) return;
    setConflictError(null);
    setApiError(null);

    const ext = getFileExtension(file.name);
    if (!ext || !ALLOWED_MATERIAL_EXTENSIONS.includes(ext)) {
      setFieldErrors((prev) => ({
        ...prev,
        arquivo: `Formato "${ext || 'desconhecido'}" não permitido. Utilize PDF, DOC, DOCX, PPT ou PPTX.`,
      }));
      return;
    }

    if (file.size > MAX_MATERIAL_SIZE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        arquivo: `O arquivo (${formatFileSize(file.size)}) ultrapassa o limite máximo de 30 MB.`,
      }));
      return;
    }

    if (file.size === 0) {
      setFieldErrors((prev) => ({
        ...prev,
        arquivo: 'O arquivo selecionado está vazio.',
      }));
      return;
    }

    setSelectedFile(file);
    setFieldErrors((prev) => ({ ...prev, arquivo: undefined }));

    if (!titulo.trim()) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitulo(nameWithoutExt);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    validateAndSelectFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isSubmitting) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isSubmitting) return;
    validateAndSelectFile(event.dataTransfer.files?.[0]);
  };

  const handleTurmaChange = (nextTurmaId: string) => {
    setTurmaId(nextTurmaId);
    setFieldErrors((prev) => ({ ...prev, turmaId: undefined, disciplinaId: undefined }));

    if (!nextTurmaId) {
      setDisciplinaId('');
      return;
    }

    const matching = activeDisciplinas.filter((d) => d.turmaId === Number(nextTurmaId));
    if (matching.length === 1) {
      setDisciplinaId(String(matching[0].id));
    } else if (!matching.some((d) => String(d.id) === disciplinaId)) {
      setDisciplinaId('');
    }
  };

  const validate = (): boolean => {
    const errors: UploadFormErrors = {};

    if (!selectedFile) {
      errors.arquivo = 'Selecione um arquivo para envio.';
    }

    if (!titulo.trim()) {
      errors.titulo = 'Informe o título do material.';
    } else if (titulo.trim().length > 200) {
      errors.titulo = 'O título deve ter no máximo 200 caracteres.';
    }

    if (categoria === CategoriaMaterial.Livro && anoPublicacao.trim()) {
      const parsedYear = Number(anoPublicacao);
      const maxYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(parsedYear) || parsedYear < 1000 || parsedYear > maxYear) {
        errors.anoPublicacao = `Informe um ano válido entre 1000 e ${maxYear}.`;
      }
    }

    if (!publico) {
      if (!disciplinaId) {
        errors.disciplinaId = 'Selecione a disciplina de destino.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setApiError(null);
    setConflictError(null);

    if (!validate() || !selectedFile) return;

    setIsSubmitting(true);
    setUploadProgress(0);

    try {
      const isLivro = categoria === CategoriaMaterial.Livro;
      const response = await materialService.upload(
        {
          titulo,
          descricao,
          autor: isLivro ? autor : undefined,
          anoPublicacao:
            isLivro && anoPublicacao.trim() ? Number(anoPublicacao) : undefined,
          categoria,
          publico,
          disciplinaId: publico ? undefined : Number(disciplinaId),
          arquivo: selectedFile,
        },
        (percent) => setUploadProgress(percent)
      );

      onSuccess(response.mensagem || 'Material enviado com sucesso!');
      onClose();
    } catch (error: unknown) {
      if (axios.isAxiosError<DuplicateMaterialConflict>(error) && error.response?.status === 409) {
        setConflictError({
          mensagem:
            error.response.data?.mensagem ||
            'Este arquivo já está cadastrado no acervo. Envio duplicado cancelado.',
          materialIdExistente: error.response.data?.materialIdExistente ?? 0,
          ativo: error.response.data?.ativo ?? true,
        });
      } else {
        setApiError(extractErrorMessage(error, 'Erro ao enviar o material.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldClassName = (hasError: boolean) =>
    `mt-1 block w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:ring-2 focus:outline-hidden ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
        : 'border-slate-300 focus:border-[#0d2949] focus:ring-[#0d2949]/20'
    }`;

  const selectedExtension = selectedFile ? getFileExtension(selectedFile.name) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-material-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#175a3a]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h3 id="upload-material-modal-title" className="text-base font-bold text-slate-900">
                Publicar Novo Material
              </h3>
              <p className="text-xs text-slate-500">
                Envie livros, apostilas, exercícios ou slides (PDF, DOC, DOCX, PPT, PPTX até 30 MB)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-5 overflow-y-auto p-6">
          {conflictError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <p className="font-semibold">Arquivo duplicado detectado no acervo</p>
                <p className="text-xs leading-relaxed text-amber-800">{conflictError.mensagem}</p>
                {conflictError.materialIdExistente > 0 && (
                  <p className="text-xs text-amber-700">
                    ID do registro existente: <strong>#{conflictError.materialIdExistente}</strong> (
                    {conflictError.ativo ? 'Ativo' : 'Arquivado/Inativo'}).
                  </p>
                )}
              </div>
            </div>
          )}

          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{apiError}</span>
            </div>
          )}

          {/* File Dropzone */}
          <div>
            <span className="block text-xs font-semibold text-slate-700">Arquivo *</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx"
              onChange={handleFileChange}
              disabled={isSubmitting}
              className="hidden"
            />

            {!selectedFile ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !isSubmitting && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
                  isDragging
                    ? 'border-[#175a3a] bg-emerald-50/70'
                    : fieldErrors.arquivo
                      ? 'border-rose-300 bg-rose-50/30 hover:border-rose-400'
                      : 'border-slate-300 bg-slate-50/60 hover:border-[#0d2949] hover:bg-slate-50'
                }`}
              >
                <UploadCloud className="h-9 w-9 text-[#0d2949]" />
                <p className="mt-2.5 text-sm font-semibold text-slate-800">
                  Arraste o arquivo aqui ou clique para selecionar
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Formatos aceitos: PDF, DOC, DOCX, PPT e PPTX · Máximo de 30 MB
                </p>
              </div>
            ) : (
              <div className="mt-1.5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0d2949] shadow-2xs border border-slate-200">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {selectedFile.name}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${getFormatBadgeColor(
                          selectedExtension
                        )}`}
                      >
                        {selectedExtension}
                      </span>
                      <span>{formatFileSize(selectedFile.size)}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSubmitting}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Trocar</span>
                </button>
              </div>
            )}

            {fieldErrors.arquivo && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{fieldErrors.arquivo}</p>
            )}
          </div>

          {/* Título e Categoria */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label htmlFor="upload-titulo" className="block text-xs font-semibold text-slate-700">
                Título do Material *
              </label>
              <input
                id="upload-titulo"
                type="text"
                value={titulo}
                maxLength={200}
                disabled={isSubmitting}
                onChange={(e) => {
                  setTitulo(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, titulo: undefined }));
                }}
                placeholder="Ex.: Dom Casmurro ou Apostila de Funções"
                className={fieldClassName(Boolean(fieldErrors.titulo))}
              />
              {fieldErrors.titulo && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.titulo}</p>
              )}
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="upload-categoria"
                className="block text-xs font-semibold text-slate-700"
              >
                Categoria *
              </label>
              <select
                id="upload-categoria"
                value={categoria}
                disabled={isSubmitting}
                onChange={(e) => setCategoria(Number(e.target.value) as CategoriaMaterial)}
                className={fieldClassName(false)}
              >
                {CATEGORIA_MATERIAL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Campos Bibliográficos Condicionais (Livro) */}
          {categoria === CategoriaMaterial.Livro && (
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#175a3a]">
                <BookOpen className="h-4 w-4" />
                <span>Dados Bibliográficos da Obra (opcionais)</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label
                    htmlFor="upload-autor"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Autor da Obra
                  </label>
                  <input
                    id="upload-autor"
                    type="text"
                    value={autor}
                    maxLength={150}
                    disabled={isSubmitting}
                    onChange={(e) => setAutor(e.target.value)}
                    placeholder="Ex.: Machado de Assis"
                    className={fieldClassName(false)}
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="upload-ano"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Ano de Publicação
                  </label>
                  <input
                    id="upload-ano"
                    type="number"
                    inputMode="numeric"
                    value={anoPublicacao}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      setAnoPublicacao(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, anoPublicacao: undefined }));
                    }}
                    placeholder="Ex.: 1899"
                    className={fieldClassName(Boolean(fieldErrors.anoPublicacao))}
                  />
                  {fieldErrors.anoPublicacao && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.anoPublicacao}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Descrição */}
          <div>
            <label htmlFor="upload-descricao" className="block text-xs font-semibold text-slate-700">
              Descrição <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              id="upload-descricao"
              rows={3}
              value={descricao}
              disabled={isSubmitting}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Resumo do conteúdo, orientações de leitura ou capítulos abordados..."
              className={`${fieldClassName(false)} resize-y`}
            />
          </div>

          {/* Toggle de Biblioteca Pública */}
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 transition hover:border-[#175a3a]/40">
            <input
              type="checkbox"
              checked={publico}
              disabled={isSubmitting}
              onChange={(e) => {
                setPublico(e.target.checked);
                setFieldErrors((prev) => ({ ...prev, disciplinaId: undefined }));
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#175a3a]"
            />
            <div className="flex-1">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Globe className="h-4 w-4 text-[#175a3a]" />
                Disponibilizar no Acervo Público da Biblioteca
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Quando marcado, o material ficará visível para todos os alunos da rede pública sem
                vínculo com uma disciplina específica.
              </span>
            </div>
          </label>

          {/* Seleção de Turma e Disciplina (apenas quando não público) */}
          {!publico && (
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="upload-turma"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Turma
                </label>
                <select
                  id="upload-turma"
                  value={turmaId}
                  disabled={isSubmitting}
                  onChange={(e) => handleTurmaChange(e.target.value)}
                  className={fieldClassName(Boolean(fieldErrors.turmaId))}
                >
                  <option value="">Todas as turmas disponíveis</option>
                  {turmaOptions.map((turma) => (
                    <option key={turma.id} value={turma.id}>
                      {turma.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="upload-disciplina"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Disciplina de Destino *
                </label>
                <select
                  id="upload-disciplina"
                  value={disciplinaId}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setDisciplinaId(nextId);
                    setFieldErrors((prev) => ({ ...prev, disciplinaId: undefined }));
                    const found = activeDisciplinas.find((d) => String(d.id) === nextId);
                    if (found && !turmaId) {
                      setTurmaId(String(found.turmaId));
                    }
                  }}
                  className={fieldClassName(Boolean(fieldErrors.disciplinaId))}
                >
                  <option value="" disabled>
                    {filteredDisciplinas.length === 0
                      ? 'Nenhuma disciplina ativa disponível'
                      : 'Selecione a disciplina...'}
                  </option>
                  {filteredDisciplinas.map((disciplina) => (
                    <option key={disciplina.id} value={disciplina.id}>
                      {disciplina.nome} — {disciplina.nomeTurma}
                    </option>
                  ))}
                </select>
                {fieldErrors.disciplinaId && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.disciplinaId}</p>
                )}
              </div>
            </div>
          )}

          {/* Barra de Progresso de Upload */}
          {isSubmitting && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0d2949]" />
                  Enviando arquivo para o acervo...
                </span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#175a3a] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0d2949] px-5 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#163d6b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Publicando...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Publicar Material</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UploadMaterialModal({
  isOpen,
  disciplinas,
  initialDisciplinaId,
  initialTurmaId,
  onClose,
  onSuccess,
}: UploadMaterialModalProps) {
  if (!isOpen) return null;

  return (
    <UploadFormContent
      key={`upload-${initialTurmaId ?? 'none'}-${initialDisciplinaId ?? 'none'}`}
      disciplinas={disciplinas}
      initialDisciplinaId={initialDisciplinaId}
      initialTurmaId={initialTurmaId}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
