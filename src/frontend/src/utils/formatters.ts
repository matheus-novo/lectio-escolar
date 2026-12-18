export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} MB`;
}

export function formatDateBr(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot < 0 || lastDot === filename.length - 1) {
    return '';
  }
  return filename.slice(lastDot).toLowerCase();
}

export function getFileExtensionLabel(filename: string): string {
  const ext = getFileExtension(filename);
  if (!ext) {
    return 'ARQUIVO';
  }
  return ext.slice(1).toUpperCase();
}

export function isPdfFile(nomeOriginal: string, contentType?: string): boolean {
  if (getFileExtension(nomeOriginal) === '.pdf') {
    return true;
  }
  if (contentType && contentType.toLowerCase().includes('application/pdf')) {
    return true;
  }
  return false;
}
