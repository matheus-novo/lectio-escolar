import {
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { extractBlobErrorMessage, materialService } from '../../services/materialService';
import type { Material } from '../../types';
import { formatFileSize } from '../../utils/formatters';
import { FeedbackAlert } from '../ui/FeedbackAlert';

interface PdfPreviewModalProps {
  material: Material | null;
  onClose: () => void;
}

interface PdfPreviewContentProps {
  material: Material;
  onClose: () => void;
}

function PdfPreviewContent({ material, onClose }: PdfPreviewContentProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);

  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Fechar com tecla Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Busca autenticada do PDF via Blob + revogação segura no cleanup
  useEffect(() => {
    let isMounted = true;
    let createdUrl: string | null = null;

    async function loadPdfPreview() {
      try {
        const url = await materialService.getPreviewBlobUrl(material.id);
        if (!isMounted) {
          window.URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
        setErrorMessage(null);
      } catch (error: unknown) {
        if (!isMounted) return;
        const message = await extractBlobErrorMessage(
          error,
          'Não foi possível carregar a pré-visualização do documento PDF.'
        );
        setErrorMessage(message);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadPdfPreview();

    return () => {
      isMounted = false;
      if (createdUrl) {
        window.URL.revokeObjectURL(createdUrl);
      }
    };
  }, [material.id, retryCount]);

  const handleRetry = () => {
    setIsLoading(true);
    setErrorMessage(null);
    setBlobUrl(null);
    setRetryCount((prev) => prev + 1);
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await materialService.download(material.id, material.nomeOriginal);
    } catch (error: unknown) {
      const message = await extractBlobErrorMessage(
        error,
        'Não foi possível concluir o download do PDF.'
      );
      setDownloadError(message);
    } finally {
      setIsDownloading(false);
    }
  };

  const bibliographicInfo = [
    material.autor,
    material.anoPublicacao ? String(material.anoPublicacao) : null,
  ]
    .filter(Boolean)
    .join(' • ');

  const scopeInfo = material.publico
    ? 'Acervo Público da Biblioteca'
    : [material.nomeDisciplina, material.nomeTurma].filter(Boolean).join(' — ');

  const subtitleParts = [bibliographicInfo, scopeInfo, formatFileSize(material.tamanhoBytes)].filter(
    Boolean
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Cabeçalho do Leitor */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="pdf-preview-title"
                className="truncate text-sm font-bold text-slate-900 sm:text-base"
              >
                {material.titulo}
              </h3>
              <p className="truncate text-xs text-slate-500">{subtitleParts.join(' · ')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-100 hover:text-[#0d2949]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Abrir em nova aba</span>
              </a>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d2949] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#163d6b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Baixando...</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              aria-label="Fechar pré-visualização"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Alerta de erro no download dentro do leitor */}
        {downloadError && (
          <div className="border-b border-slate-200 bg-white px-5 py-3">
            <FeedbackAlert
              variant="error"
              message={downloadError}
              onDismiss={() => setDownloadError(null)}
            />
          </div>
        )}

        {/* Corpo do Leitor */}
        <div className="relative flex flex-1 flex-col bg-slate-100">
          {isLoading ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-[#0d2949]" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Carregando documento PDF...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Preparando leitura segura de {material.nomeOriginal}
              </p>
            </div>
          ) : errorMessage ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6">
              <div className="w-full max-w-lg space-y-4">
                <FeedbackAlert
                  variant="error"
                  message={errorMessage}
                  onDismiss={() => setErrorMessage(null)}
                />
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0d2949] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#163d6b]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Tentar novamente</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          ) : blobUrl ? (
            <iframe
              src={blobUrl}
              title={material.titulo}
              className="w-full flex-1 border-0 bg-slate-100"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PdfPreviewModal({ material, onClose }: PdfPreviewModalProps) {
  if (!material) return null;

  return <PdfPreviewContent key={material.id} material={material} onClose={onClose} />;
}
