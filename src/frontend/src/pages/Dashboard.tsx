import {
  ArrowRight,
  BookMarked,
  BookOpen,
  FileText,
  FolderOpen,
  Library,
  Plus,
  ShieldCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { disciplinaService } from '../services/disciplinaService';
import { materialService } from '../services/materialService';
import type { Disciplina } from '../types';

export function Dashboard() {
  const { user, role } = useAuth();
  const isProfessor = role === 'Professor';
  const isAdmin = role === 'Administrador';

  const [professorDisciplinas, setProfessorDisciplinas] = useState<Disciplina[]>([]);
  const [materiaisCount, setMateriaisCount] = useState<number>(0);
  const [isLoadingSummary, setIsLoadingSummary] = useState<boolean>(isProfessor);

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
        // Falha silenciosa no resumo rápido; usuário ainda pode acessar a tela completa
      } finally {
        if (isMounted) setIsLoadingSummary(false);
      }
    }

    void loadProfessorSummary();
    return () => {
      isMounted = false;
    };
  }, [isProfessor, user?.id]);

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-linear-to-r from-[#0d2949] to-[#175a3a] p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-100 backdrop-blur-xs">
              {isAdmin && <ShieldCheck className="h-3.5 w-3.5" />}
              {isProfessor && <BookOpen className="h-3.5 w-3.5" />}
              {role === 'Aluno' && <Library className="h-3.5 w-3.5" />}
              Perfil {role}
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Olá, {user?.nome}!
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-100">
              Bem-vindo(a) à <strong>Lectio Escolar</strong>, a Biblioteca Pública
              Virtual dedicada ao compartilhamento de livros, obras literárias e
              materiais de apoio de professores para alunos do ensino fundamental e médio
              da rede pública de ensino.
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
        </div>
      </div>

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
                  {isLoadingSummary ? '—' : professorDisciplinas.length}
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
                  {isLoadingSummary ? '—' : materiaisCount}
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#175a3a]">
                <FileText className="h-6 w-6" />
              </div>
            </div>
          </div>

          {!isLoadingSummary && professorDisciplinas.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Acesso rápido às suas disciplinas</h3>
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

      {/* Quick Access Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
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
    </div>
  );
}
