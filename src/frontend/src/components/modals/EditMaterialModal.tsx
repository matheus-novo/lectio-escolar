import { AlertCircle, BookOpen, Edit3, FileText, Globe, Loader2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { extractErrorMessage } from '../../services/api';
import { materialService } from '../../services/materialService';
import {
  CATEGORIA_MATERIAL_OPTIONS,
  CategoriaMaterial,
  type Disciplina,
  type Material,
} from '../../types';
import { formatFileSize, getFileExtension } from '../../utils/formatters';

interface EditMaterialModalProps {
  material: Material | null;
  disciplinas: Disciplina[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface EditFormErrors {
  titulo?: string;
  anoPublicacao?: string;
  disciplinaId?: string;
}

interface EditMaterialContentProps {
  material: Material;
  disciplinas: Disciplina[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function EditMaterialContent({
  material,
  disciplinas,
  onClose,
  onSuccess,
}: EditMaterialContentProps) {
  const [titulo, setTitulo] = useState<string>(material.titulo);
  const [descricao, setDescricao] = useState<string>(material.descricao ?? '');
  const [categoria, setCategoria] = useState<CategoriaMaterial>(material.categoria);
  const [autor, setAutor] = useState<string>(material.autor ?? '');
  const [anoPublicacao, setAnoPublicacao] = useState<string>(
    material.anoPublicacao != null ? String(material.anoPublicacao) : ''
  );
  const [publico, setPublico] = useState<boolean>(material.publico);
  const [turmaId, setTurmaId] = useState<string>(
    material.turmaId != null ? String(material.turmaId) : ''
  );
  const [disciplinaId, setDisciplinaId] = useState<string>(
    material.disciplinaId != null ? String(material.disciplinaId) : ''
  );
  const [ativo, setAtivo] = useState<boolean>(material.ativo);

  const [fieldErrors, setFieldErrors] = useState<EditFormErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const availableDisciplinas = useMemo(
    () =>
      disciplinas.filter((d) => d.ativo || d.id === material.disciplinaId),
    [disciplinas, material.disciplinaId]
  );

  const turmaOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of availableDisciplinas) {
      if (!map.has(d.turmaId)) {
        map.set(d.turmaId, d.nomeTurma);
      }
    }
    return Array.from(map.entries())
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [availableDisciplinas]);

  const filteredDisciplinas = useMemo(() => {
    const base = turmaId
      ? availableDisciplinas.filter((d) => d.turmaId === Number(turmaId))
      : availableDisciplinas;
    return [...base].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [availableDisciplinas, turmaId]);

  const showBibliographicFields =
    categoria === CategoriaMaterial.Livro ||
    Boolean(material.autor) ||
    material.anoPublicacao != null;

  const handleTurmaChange = (nextTurmaId: string) => {
    setTurmaId(nextTurmaId);
    setFieldErrors((prev) => ({ ...prev, disciplinaId: undefined }));

    if (!nextTurmaId) {
      setDisciplinaId('');
      return;
    }

    const matching = availableDisciplinas.filter((d) => d.turmaId === Number(nextTurmaId));
    if (matching.length === 1) {
      setDisciplinaId(String(matching[0].id));
    } else if (!matching.some((d) => String(d.id) === disciplinaId)) {
      setDisciplinaId('');
    }
  };

  const validate = (): boolean => {
    const errors: EditFormErrors = {};

    if (!titulo.trim()) {
      errors.titulo = 'Informe o título do material.';
    } else if (titulo.trim().length > 200) {
      errors.titulo = 'O título deve ter no máximo 200 caracteres.';
    }

    if (showBibliographicFields && anoPublicacao.trim()) {
      const parsedYear = Number(anoPublicacao);
      const maxYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(parsedYear) || parsedYear < 1000 || parsedYear > maxYear) {
        errors.anoPublicacao = `Informe um ano válido entre 1000 e ${maxYear}.`;
      }
    }

    if (!publico) {
      if (!disciplinaId) {
        errors.disciplinaId = 'Selecione a disciplina vinculada.';
      } else {
        const selected = availableDisciplinas.find((d) => String(d.id) === disciplinaId);
        if (selected && !selected.ativo) {
          errors.disciplinaId = 'A disciplina selecionada está inativa. Escolha uma disciplina ativa.';
        }
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setApiError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const response = await materialService.update(material.id, {
        titulo,
        descricao,
        autor: showBibliographicFields ? autor : undefined,
        anoPublicacao:
          showBibliographicFields && anoPublicacao.trim()
            ? Number(anoPublicacao)
            : undefined,
        categoria,
        publico,
        disciplinaId: publico ? null : Number(disciplinaId),
        ativo,
      });

      onSuccess(response.mensagem || 'Material atualizado com sucesso!');
      onClose();
    } catch (error: unknown) {
      setApiError(extractErrorMessage(error, 'Erro ao atualizar os dados do material.'));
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

  const extension = getFileExtension(material.nomeOriginal);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-material-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0d2949]">
              <Edit3 className="h-5 w-5" />
            </div>
            <div>
              <h3 id="edit-material-modal-title" className="text-base font-bold text-slate-900">
                Editar Material
              </h3>
              <p className="text-xs text-slate-500">
                Atualizando metadados do registro #{material.id}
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
        <form onSubmit={handleSubmit} noValidate className="space-y-4 overflow-y-auto p-6">
          {apiError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{apiError}</span>
            </div>
          )}

          {/* Read-only file info */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0d2949]">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {material.nomeOriginal}
              </p>
              <p className="text-[11px] text-slate-500">
                {extension ? extension.toUpperCase() : 'ARQUIVO'} ·{' '}
                {formatFileSize(material.tamanhoBytes)} · Somente leitura (para trocar o arquivo,
                faça um novo envio)
              </p>
            </div>
          </div>

          {/* Título e Categoria */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label htmlFor="edit-titulo" className="block text-xs font-semibold text-slate-700">
                Título do Material *
              </label>
              <input
                id="edit-titulo"
                type="text"
                value={titulo}
                maxLength={200}
                disabled={isSubmitting}
                onChange={(e) => {
                  setTitulo(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, titulo: undefined }));
                }}
                className={fieldClassName(Boolean(fieldErrors.titulo))}
              />
              {fieldErrors.titulo && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.titulo}</p>
              )}
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="edit-categoria"
                className="block text-xs font-semibold text-slate-700"
              >
                Categoria *
              </label>
              <select
                id="edit-categoria"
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

          {/* Dados Bibliográficos */}
          {showBibliographicFields && (
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#175a3a]">
                <BookOpen className="h-4 w-4" />
                <span>Dados Bibliográficos (opcionais)</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label
                    htmlFor="edit-autor"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Autor da Obra
                  </label>
                  <input
                    id="edit-autor"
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
                  <label htmlFor="edit-ano" className="block text-xs font-semibold text-slate-700">
                    Ano de Publicação
                  </label>
                  <input
                    id="edit-ano"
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
            <label htmlFor="edit-descricao" className="block text-xs font-semibold text-slate-700">
              Descrição <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              id="edit-descricao"
              rows={3}
              value={descricao}
              disabled={isSubmitting}
              onChange={(e) => setDescricao(e.target.value)}
              className={`${fieldClassName(false)} resize-y`}
            />
          </div>

          {/* Toggle Biblioteca Pública */}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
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
            <div>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Globe className="h-4 w-4 text-[#175a3a]" />
                Disponibilizar no Acervo Público da Biblioteca
              </span>
              <span className="block text-xs text-slate-500">
                Visível para todos os alunos da rede pública sem vínculo com turma/disciplina.
              </span>
            </div>
          </label>

          {/* Vínculo Turma/Disciplina */}
          {!publico && (
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-turma" className="block text-xs font-semibold text-slate-700">
                  Turma
                </label>
                <select
                  id="edit-turma"
                  value={turmaId}
                  disabled={isSubmitting}
                  onChange={(e) => handleTurmaChange(e.target.value)}
                  className={fieldClassName(false)}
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
                  htmlFor="edit-disciplina"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Disciplina *
                </label>
                <select
                  id="edit-disciplina"
                  value={disciplinaId}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setDisciplinaId(nextId);
                    setFieldErrors((prev) => ({ ...prev, disciplinaId: undefined }));
                    const found = availableDisciplinas.find((d) => String(d.id) === nextId);
                    if (found && !turmaId) {
                      setTurmaId(String(found.turmaId));
                    }
                  }}
                  className={fieldClassName(Boolean(fieldErrors.disciplinaId))}
                >
                  <option value="" disabled>
                    Selecione a disciplina...
                  </option>
                  {filteredDisciplinas.map((disciplina) => (
                    <option key={disciplina.id} value={disciplina.id}>
                      {disciplina.nome} — {disciplina.nomeTurma}
                      {disciplina.ativo ? '' : ' [inativa]'}
                    </option>
                  ))}
                </select>
                {fieldErrors.disciplinaId && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.disciplinaId}</p>
                )}
              </div>
            </div>
          )}

          {/* Switch Ativo / Reativar */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div>
              <span className="block text-sm font-semibold text-slate-800">Material ativo</span>
              <span className="block text-xs text-slate-500">
                Materiais inativos/arquivados ficam ocultos para os alunos, mas podem ser reativados
                aqui.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ativo}
              aria-label="Alternar status ativo do material"
              disabled={isSubmitting}
              onClick={() => setAtivo((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                ativo ? 'bg-[#175a3a]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  ativo ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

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
              className="inline-flex items-center gap-2 rounded-xl bg-[#0d2949] px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#163d6b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <span>Salvar Alterações</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EditMaterialModal({
  material,
  disciplinas,
  onClose,
  onSuccess,
}: EditMaterialModalProps) {
  if (!material) return null;

  return (
    <EditMaterialContent
      key={material.id}
      material={material}
      disciplinas={disciplinas}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}
