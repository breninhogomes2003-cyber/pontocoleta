import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocsFromServer,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import {
  MessageCircle,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  PhoneCall,
  MapPin,
  Building2,
  FileText,
  Trash2,
  Plus,
  LogOut,
  Copy,
  Check,
  ArrowLeft,
  Download,
  User,
  Lock,
  AlertCircle,
  Loader2,
  Camera,
  Eye,
  X,
  Tag,
  KeyRound,
  Smartphone,
  RefreshCw,
  Globe,
  MousePointerClick,
  Activity,
  Monitor,
} from 'lucide-react';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { LeadSubmission, RegistrationStatus } from './RegistrationModal';
import { maskTel } from '../utils/validators';
import {
  SessionAccount,
  isMasterAdminCredentials,
  normalizeLoginKey,
  hashPassword,
  saveSession,
} from '../utils/authHelper';
import { VisitorSessionItem } from '../utils/visitorTracker';

interface PortalPanelProps {
  session: SessionAccount | null;
  onSessionChange: (session: SessionAccount | null) => void;
  onBackToSite: () => void;
  onOpenNewRegistration: () => void;
}

interface ClientAccountDoc {
  id: string;
  login: string;
  nome: string;
  telefone: string;
}

function mapRegistrationDoc(docSnap: QueryDocumentSnapshot<DocumentData>): LeadSubmission {
  const d = docSnap.data();
  let formattedDate = 'Recente';
  if (d.createdAt && typeof d.createdAt.toDate === 'function') {
    formattedDate = d.createdAt.toDate().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return {
    id: docSnap.id,
    protocol: d.protocol || 'ML-000000',
    nomeResponsavel: d.nomeResponsavel || '',
    nomeEstabelecimento: d.nomeEstabelecimento || 'Comércio Local',
    tipoDocumento: d.tipoDocumento || 'CNPJ',
    documento: d.documento || '',
    telefone: d.telefone || '',
    sistemaOperacional: d.sistemaOperacional || undefined,
    cep: d.cep || '',
    endereco: d.endereco || '',
    numeroComplemento: d.numeroComplemento || '',
    email: d.email || '',
    segmento: d.segmento || '',
    status: (d.status as RegistrationStatus) || 'pendente',
    notasAdmin: d.notasAdmin || '',
    userId: d.userId || 'public',
    fotoFachada: d.fotoFachada || '',
    fotoFachadaExtra1: d.fotoFachadaExtra1 || '',
    fotoFachadaExtra2: d.fotoFachadaExtra2 || '',
    fotoInterna: d.fotoInterna || '',
    fotoInternaExtra1: d.fotoInternaExtra1 || '',
    fotoInternaExtra2: d.fotoInternaExtra2 || '',
    createdAt: formattedDate,
  };
}

function getAllExternalPhotos(item: LeadSubmission) {
  return [
    item.fotoFachada ? { label: 'Externa Principal (Fachada)', src: item.fotoFachada } : null,
    item.fotoFachadaExtra1 ? { label: 'Externa Extra 1', src: item.fotoFachadaExtra1 } : null,
    item.fotoFachadaExtra2 ? { label: 'Externa Extra 2', src: item.fotoFachadaExtra2 } : null,
  ].filter(Boolean) as { label: string; src: string }[];
}

function getAllInternalPhotos(item: LeadSubmission) {
  return [
    item.fotoInterna ? { label: 'Interna Principal (Espaço)', src: item.fotoInterna } : null,
    item.fotoInternaExtra1 ? { label: 'Interna Extra 1', src: item.fotoInternaExtra1 } : null,
    item.fotoInternaExtra2 ? { label: 'Interna Extra 2', src: item.fotoInternaExtra2 } : null,
  ].filter(Boolean) as { label: string; src: string }[];
}

function mapVisitorDoc(docSnap: QueryDocumentSnapshot<DocumentData>): VisitorSessionItem {
  const d = docSnap.data();
  const formatTs = (ts: unknown): { text: string; ms: number } => {
    if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      const dt = (ts as { toDate: () => Date }).toDate();
      return {
        text: dt.toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        ms: dt.getTime(),
      };
    }
    return { text: 'Agora', ms: Date.now() };
  };
  const created = formatTs(d.createdAt);
  const updated = formatTs(d.updatedAt);

  return {
    id: docSnap.id,
    visitorId: d.visitorId || docSnap.id,
    ip: d.ip || 'Não identificado',
    localizacao: d.localizacao || '',
    dispositivo: d.dispositivo || 'Computador',
    navegador: d.navegador || 'Navegador',
    paginaAtual: d.paginaAtual || 'Página Principal',
    cliques: typeof d.cliques === 'number' ? d.cliques : 0,
    ultimoClique: d.ultimoClique || 'Acessou o site',
    ultimasAcoes: d.ultimasAcoes || '',
    createdAt: created.text,
    updatedAt: updated.text,
    updatedAtMs: updated.ms,
  };
}

export function PortalPanel({
  session,
  onSessionChange,
  onBackToSite,
  onOpenNewRegistration,
}: PortalPanelProps) {
  // Unified Client Login / Create Account Mode (No public mention of Admin anywhere!)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nomeInput, setNomeInput] = useState('');
  const [telefoneInput, setTelefoneInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [adminTab, setAdminTab] = useState<'cadastros' | 'trafego'>('cadastros');
  const [registrations, setRegistrations] = useState<LeadSubmission[]>([]);
  const [clientAccounts, setClientAccounts] = useState<ClientAccountDoc[]>([]);
  const [visitors, setVisitors] = useState<VisitorSessionItem[]>([]);
  const [visitorSearch, setVisitorSearch] = useState('');
  const [clearingVisitors, setClearingVisitors] = useState(false);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [syncingData, setSyncingData] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [confirmWipeOpen, setConfirmWipeOpen] = useState(false);
  const [wipingAll, setWipingAll] = useState(false);
  const [wipeFeedback, setWipeFeedback] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | RegistrationStatus>('todos');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [viewingPhoto, setViewingPhoto] = useState<{
    title: string;
    src: string;
    establishment: string;
    protocol: string;
  } | null>(null);
  const [selectedDossier, setSelectedDossier] = useState<LeadSubmission | null>(null);

  const isAdmin = session?.role === 'admin';

  const logErrorSafely = (error: unknown, op: OperationType, path: string | null) => {
    try {
      handleFirestoreError(error, op, path);
    } catch {
      // Logged in handleFirestoreError
    }
  };

  useEffect(() => {
    if (!session) {
      setRegistrations([]);
      setClientAccounts([]);
      setVisitors([]);
      setDataError(null);
      return;
    }

    setLoadingData(true);
    setDataError(null);

    const colRef = collection(db, 'registrations');
    const q = isAdmin
      ? query(colRef)
      : query(colRef, where('userId', '==', session.accountId));

    const unsubscribeRegs = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(mapRegistrationDoc);
        list.sort((a, b) => b.id.localeCompare(a.id));
        setRegistrations(list);
        setDataError(null);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        logErrorSafely(error, OperationType.LIST, 'registrations');
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('quota')) {
          setDataError('Limite diário gratuito do banco de dados atingido. Tente novamente mais tarde.');
        } else {
          setDataError(
            'Não foi possível sincronizar os cadastros automaticamente. Clique em "Sincronizar Agora".'
          );
        }
      }
    );

    let unsubscribeAccounts: (() => void) | undefined;
    let unsubscribeVisitors: (() => void) | undefined;
    if (isAdmin) {
      unsubscribeAccounts = onSnapshot(
        query(collection(db, 'client_accounts')),
        (snapshot) => {
          const accounts: ClientAccountDoc[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              login: data.login || d.id,
              nome: data.nome || '',
              telefone: data.telefone || '',
            };
          });
          setClientAccounts(accounts);
        },
        (error) => {
          logErrorSafely(error, OperationType.LIST, 'client_accounts');
        }
      );

      unsubscribeVisitors = onSnapshot(
        query(collection(db, 'visitor_sessions')),
        (snapshot) => {
          const list = snapshot.docs.map(mapVisitorDoc);
          list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
          setVisitors(list);
        },
        (error) => {
          logErrorSafely(error, OperationType.LIST, 'visitor_sessions');
        }
      );
    }

    return () => {
      unsubscribeRegs();
      if (unsubscribeAccounts) unsubscribeAccounts();
      if (unsubscribeVisitors) unsubscribeVisitors();
    };
  }, [session, isAdmin]);

  const handleManualSync = useCallback(async () => {
    if (!session) return;
    setSyncingData(true);
    setDataError(null);
    try {
      const colRef = collection(db, 'registrations');
      const q = isAdmin
        ? query(colRef)
        : query(colRef, where('userId', '==', session.accountId));
      const snap = await getDocsFromServer(q);
      const list = snap.docs.map(mapRegistrationDoc);
      list.sort((a, b) => b.id.localeCompare(a.id));
      setRegistrations(list);

      if (isAdmin) {
        const [accountsSnap, visitorsSnap] = await Promise.all([
          getDocsFromServer(query(collection(db, 'client_accounts'))),
          getDocsFromServer(query(collection(db, 'visitor_sessions'))),
        ]);
        setClientAccounts(
          accountsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              login: data.login || d.id,
              nome: data.nome || '',
              telefone: data.telefone || '',
            };
          })
        );
        const visList = visitorsSnap.docs.map(mapVisitorDoc);
        visList.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setVisitors(visList);
      }
    } catch (error) {
      logErrorSafely(error, OperationType.LIST, 'registrations');
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('quota')) {
        setDataError('Limite diário gratuito do banco de dados atingido. Tente novamente mais tarde.');
      } else if (msg.toLowerCase().includes('permission')) {
        setDataError('Permissão negada ao consultar o banco de dados.');
      } else {
        setDataError('Falha ao buscar dados do servidor. Verifique sua conexão e tente novamente.');
      }
    } finally {
      setSyncingData(false);
    }
  }, [session, isAdmin]);

  const handleClearVisitors = async () => {
    if (!isAdmin) return;
    setClearingVisitors(true);
    try {
      const snap = await getDocsFromServer(query(collection(db, 'visitor_sessions')));
      await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, 'visitor_sessions', d.id))));
      setVisitors([]);
    } catch (error) {
      logErrorSafely(error, OperationType.DELETE, 'visitor_sessions');
      setDataError('Não foi possível limpar o histórico de IPs e cliques.');
    } finally {
      setClearingVisitors(false);
    }
  };

  const handleWipeAllClientData = async () => {
    if (!isAdmin) return;
    setWipingAll(true);
    setDataError(null);
    setWipeFeedback(null);
    try {
      const [regSnap, accSnap] = await Promise.all([
        getDocsFromServer(query(collection(db, 'registrations'))),
        getDocsFromServer(query(collection(db, 'client_accounts'))),
      ]);

      await Promise.all([
        ...regSnap.docs.map((d) => deleteDoc(doc(db, 'registrations', d.id))),
        ...accSnap.docs.map((d) => deleteDoc(doc(db, 'client_accounts', d.id))),
      ]);

      setRegistrations([]);
      setClientAccounts([]);
      setSelectedDossier(null);
      setConfirmWipeOpen(false);
      setWipeFeedback('Todas as contas de clientes e cadastros foram removidos. Apenas o Admin permanece.');
      setTimeout(() => setWipeFeedback(null), 5000);
    } catch (error) {
      logErrorSafely(error, OperationType.DELETE, 'registrations');
      setDataError('Não foi possível limpar todos os dados. Tente novamente.');
    } finally {
      setWipingAll(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!loginInput.trim() || !passwordInput.trim()) {
      setAuthError('Preencha seu login e sua senha.');
      return;
    }

    setAuthLoading(true);

    // 1. Stealth check for Master Admin ("insônia777" / "insônia777")
    if (isMasterAdminCredentials(loginInput, passwordInput)) {
      const adminSession: SessionAccount = {
        login: 'insônia777',
        accountId: 'admin_master',
        nome: 'Administrador',
        role: 'admin',
      };
      saveSession(adminSession);
      onSessionChange(adminSession);
      setAuthLoading(false);
      return;
    }

    const accountKey = normalizeLoginKey(loginInput);
    if (!accountKey || accountKey.length < 3) {
      setAuthError('O login deve ter pelo menos 3 caracteres válidos.');
      setAuthLoading(false);
      return;
    }

    try {
      const accountRef = doc(db, 'client_accounts', accountKey);
      const accountSnap = await getDoc(accountRef);
      const pwdHash = await hashPassword(passwordInput);

      if (authMode === 'login') {
        if (!accountSnap.exists()) {
          setAuthError('Conta não encontrada. Verifique o login ou clique em "Criar minha conta".');
          setAuthLoading(false);
          return;
        }
        const data = accountSnap.data();
        if (data.passwordHash !== pwdHash) {
          setAuthError('Senha incorreta. Tente novamente.');
          setAuthLoading(false);
          return;
        }

        const clientSession: SessionAccount = {
          login: data.login,
          accountId: accountKey,
          nome: data.nome,
          telefone: data.telefone,
          role: 'client',
        };
        saveSession(clientSession);
        onSessionChange(clientSession);
        setAuthLoading(false);
      } else {
        if (nomeInput.trim().length < 3) {
          setAuthError('Informe seu nome completo.');
          setAuthLoading(false);
          return;
        }
        const cleanPhone = telefoneInput.replace(/\D/g, '');
        if (cleanPhone.length < 10) {
          setAuthError('Informe um WhatsApp válido com DDD.');
          setAuthLoading(false);
          return;
        }
        if (passwordInput.trim().length < 4) {
          setAuthError('Sua senha deve ter pelo menos 4 caracteres.');
          setAuthLoading(false);
          return;
        }

        if (accountSnap.exists()) {
          setAuthError('Este login já está cadastrado. Escolha outro login ou faça o acesso.');
          setAuthLoading(false);
          return;
        }

        await setDoc(accountRef, {
          login: loginInput.trim().slice(0, 60),
          nome: nomeInput.trim().slice(0, 120),
          telefone: telefoneInput.trim().slice(0, 20),
          passwordHash: pwdHash,
          createdAt: serverTimestamp(),
        });

        const newClientSession: SessionAccount = {
          login: loginInput.trim(),
          accountId: accountKey,
          nome: nomeInput.trim(),
          telefone: telefoneInput.trim(),
          role: 'client',
        };
        saveSession(newClientSession);
        onSessionChange(newClientSession);
        setAuthLoading(false);
      }
    } catch (error) {
      setAuthLoading(false);
      logErrorSafely(error, OperationType.GET, `client_accounts/${accountKey}`);
      setAuthError('Erro ao conectar ao servidor. Verifique sua internet e tente novamente.');
    }
  };

  const handleLogout = () => {
    saveSession(null);
    onSessionChange(null);
    setLoginInput('');
    setPasswordInput('');
  };

  const handleUpdateStatus = async (item: LeadSubmission, newStatus: RegistrationStatus) => {
    try {
      await updateDoc(doc(db, 'registrations', item.id), {
        status: newStatus,
        notasAdmin: item.notasAdmin || '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      logErrorSafely(error, OperationType.UPDATE, `registrations/${item.id}`);
      setDataError('Erro ao atualizar o status. Tente novamente.');
    }
  };

  const handleSaveAdminNote = async (item: LeadSubmission) => {
    try {
      await updateDoc(doc(db, 'registrations', item.id), {
        status: item.status,
        notasAdmin: noteDraft.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setEditingNoteId(null);
    } catch (error) {
      logErrorSafely(error, OperationType.UPDATE, `registrations/${item.id}`);
      setDataError('Erro ao salvar a observação.');
    }
  };

  const handleDeleteRegistration = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'registrations', id));
    } catch (error) {
      logErrorSafely(error, OperationType.DELETE, `registrations/${id}`);
      setDataError('Erro ao excluir este cadastro.');
    }
  };

  const buildWhatsAppLink = (item: LeadSubmission) => {
    const cleanDigits = item.telefone.replace(/\D/g, '');
    const phoneWithCountry = cleanDigits.startsWith('55') ? cleanDigits : `55${cleanDigits}`;
    const text = `Olá *${item.nomeResponsavel}*! Tudo bem?\n\nSomos da equipe de credenciamento do *Ponto de Coleta Mercado Livre*.\nRecebemos o cadastro do seu estabelecimento *${item.nomeEstabelecimento}* (Protocolo: *${item.protocol}* - ${item.tipoDocumento}: ${item.documento}).\n\nEstamos entrando em contato diretamente pelo WhatsApp para validar as fotos do seu espaço físico e dar andamento à liberação do seu Ponto de Coleta!\n\nPodemos confirmar algumas informações rápidas agora?`;
    return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyInfo = (item: LeadSubmission) => {
    const extCount = getAllExternalPhotos(item).length;
    const intCount = getAllInternalPhotos(item).length;
    const summary =
      `📋 FICHA COMPLETA DO CADASTRO (PONTO DE COLETA ML)\n` +
      `----------------------------------------\n` +
      `Protocolo: ${item.protocol}\n` +
      `Data de Envio: ${item.createdAt}\n` +
      `Status Atual: ${item.status.toUpperCase()}\n\n` +
      `👤 Responsável: ${item.nomeResponsavel}\n` +
      `🏢 Estabelecimento: ${item.nomeEstabelecimento}\n` +
      `🏷️ Ramo/Segmento: ${item.segmento}\n` +
      `📄 ${item.tipoDocumento}: ${item.documento}\n` +
      `📱 WhatsApp: ${item.telefone}\n` +
      `📲 Sistema do Celular: ${item.sistemaOperacional || 'Não informado'}\n` +
      `✉️ E-mail: ${item.email || 'Não informado'}\n` +
      `📍 Endereço: ${item.endereco}\n` +
      `🔢 Número / Compl.: ${item.numeroComplemento || 'Não informado'}\n` +
      `📮 CEP: ${item.cep}\n` +
      `🔑 Usuário/Login do Cliente: ${item.userId}\n` +
      `📸 Fotos: ${extCount} externa(s) | ${intCount} interna(s)\n` +
      `📝 Anotações: ${item.notasAdmin || 'Nenhuma'}`;
    navigator.clipboard.writeText(summary);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportCSV = () => {
    if (registrations.length === 0) return;
    const headers = [
      'Protocolo',
      'Data',
      'Status',
      'Responsavel',
      'Estabelecimento',
      'Segmento',
      'Tipo_Doc',
      'Documento',
      'WhatsApp',
      'Sistema_Celular',
      'Email_Login',
      'CEP',
      'Endereco',
      'Notas_Admin',
    ];
    const rows = registrations.map((r) => [
      r.protocol,
      r.createdAt,
      r.status,
      `"${r.nomeResponsavel.replace(/"/g, '""')}"`,
      `"${r.nomeEstabelecimento.replace(/"/g, '""')}"`,
      `"${r.segmento.replace(/"/g, '""')}"`,
      r.tipoDocumento,
      r.documento,
      r.telefone,
      r.sistemaOperacional || 'Não informado',
      r.email,
      r.cep,
      `"${r.endereco.replace(/"/g, '""')}"`,
      `"${(r.notasAdmin || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `cadastros_ponto_coleta_${new Date().toLocaleDateString('pt-BR')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRegistrations = useMemo(() => {
    return registrations.filter((item) => {
      const matchesStatus = statusFilter === 'todos' || item.status === statusFilter;
      const q = searchTerm.toLowerCase().trim();
      if (!q) return matchesStatus;
      const matchesSearch =
        item.nomeResponsavel.toLowerCase().includes(q) ||
        item.nomeEstabelecimento.toLowerCase().includes(q) ||
        item.documento.toLowerCase().includes(q) ||
        item.telefone.toLowerCase().includes(q) ||
        item.endereco.toLowerCase().includes(q) ||
        item.protocol.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [registrations, statusFilter, searchTerm]);

  const counts = useMemo(() => {
    return {
      total: registrations.length,
      pendente: registrations.filter((r) => r.status === 'pendente').length,
      contatado: registrations.filter((r) => r.status === 'contatado').length,
      aprovado: registrations.filter((r) => r.status === 'aprovado').length,
    };
  }, [registrations]);

  const visitorStats = useMemo(() => {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    const uniqueIps = new Set(visitors.map((v) => v.ip)).size;
    const totalClicks = visitors.reduce((acc, v) => acc + v.cliques, 0);
    const activeRecently = visitors.filter((v) => v.updatedAtMs >= fiveMinutesAgo).length;
    return {
      sessionsCount: visitors.length,
      uniqueIps,
      totalClicks,
      activeRecently,
    };
  }, [visitors]);

  const filteredVisitors = useMemo(() => {
    const q = visitorSearch.toLowerCase().trim();
    if (!q) return visitors;
    return visitors.filter(
      (v) =>
        v.ip.toLowerCase().includes(q) ||
        v.localizacao.toLowerCase().includes(q) ||
        v.dispositivo.toLowerCase().includes(q) ||
        v.ultimoClique.toLowerCase().includes(q) ||
        v.ultimasAcoes.toLowerCase().includes(q)
    );
  }, [visitors, visitorSearch]);

  return (
    <div className="min-h-screen bg-[#f5f6f8] py-8 md:py-12">
      <div className="max-w-[1180px] mx-auto px-5 md:px-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#333333] hover:text-[#3483fa] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para Página Principal
          </button>

          {session && (
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-[#333333]">{session.nome}</p>
                <p className="text-[11px] text-[#666666]">
                  {isAdmin ? 'Painel Administrativo Geral' : `Conta Parceiro · @${session.login}`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#dcdcdc] bg-white hover:bg-[#fafafa] text-xs font-bold text-[#444444] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair da Conta
              </button>
            </div>
          )}
        </div>

        {/* UNAUTHENTICATED VIEW: Unified Client Login & Self-Registration Form (Admin is hidden) */}
        {!session ? (
          <div className="max-w-[460px] mx-auto">
            <div className="bg-white border border-[#e0e0e0] rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-[#fff159] p-6 text-center border-b border-black/10">
                <p className="text-xs font-bold text-[#333333]/75 mb-1">
                  Área do Parceiro · Mercado Livre Coleta
                </p>
                <h1 className="text-xl md:text-2xl font-extrabold text-[#333333]">
                  {authMode === 'login' ? 'Acesse sua Conta' : 'Crie sua Conta de Parceiro'}
                </h1>
              </div>

              <div className="p-6 sm:p-7">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f5f5f5] rounded-xl mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError(null);
                    }}
                    className={`py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-white text-[#333333] shadow-sm'
                        : 'text-[#666666] hover:text-[#333333]'
                    }`}
                  >
                    Já tenho conta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError(null);
                    }}
                    className={`py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-white text-[#333333] shadow-sm'
                        : 'text-[#666666] hover:text-[#333333]'
                    }`}
                  >
                    Criar minha conta
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  {authMode === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-[#333333] mb-1.5">
                          Seu Nome Completo <span className="text-[#ee3333]">*</span>
                        </label>
                        <input
                          type="text"
                          value={nomeInput}
                          onChange={(e) => setNomeInput(e.target.value)}
                          placeholder="Ex: Carlos Mendes"
                          className="w-full px-4 py-3 border-2 border-[#e0e0e0] rounded-xl text-sm text-[#333333] outline-none focus:border-[#3483fa]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#333333] mb-1.5">
                          WhatsApp com DDD <span className="text-[#ee3333]">*</span>
                        </label>
                        <input
                          type="tel"
                          inputMode="tel"
                          value={telefoneInput}
                          onChange={(e) => setTelefoneInput(maskTel(e.target.value))}
                          placeholder="(11) 99999-9999"
                          className="w-full px-4 py-3 border-2 border-[#e0e0e0] rounded-xl text-sm font-mono-num text-[#333333] outline-none focus:border-[#3483fa]"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-[#333333] mb-1.5">
                      Login / Usuário <span className="text-[#ee3333]">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={loginInput}
                        onChange={(e) => setLoginInput(e.target.value)}
                        placeholder={
                          authMode === 'login' ? 'Digite seu login' : 'Escolha um login (ex: carlosloja)'
                        }
                        autoComplete="username"
                        className="w-full pl-10 pr-4 py-3 border-2 border-[#e0e0e0] rounded-xl text-sm text-[#333333] outline-none focus:border-[#3483fa]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#333333] mb-1.5">
                      Senha <span className="text-[#ee3333]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder={authMode === 'login' ? 'Digite sua senha' : 'Crie uma senha'}
                        autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                        className="w-full pl-10 pr-4 py-3 border-2 border-[#e0e0e0] rounded-xl text-sm text-[#333333] outline-none focus:border-[#3483fa]"
                      />
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 rounded-xl bg-[#fff5f5] border border-[#ffd6d6] text-xs text-[#ee3333] font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3.5 bg-[#3483fa] hover:bg-[#2968c8] disabled:opacity-60 text-white font-extrabold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <>
                        <span>Validando...</span>
                        <Loader2 className="w-4 h-4 animate-spin" />
                      </>
                    ) : authMode === 'login' ? (
                      'Entrar na Minha Conta'
                    ) : (
                      'Criar Conta e Continuar'
                    )}
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-[#eeeeee] text-center space-y-3">
                  <p className="text-xs text-[#666666]">
                    Deseja cadastrar seu estabelecimento agora mesmo?
                  </p>
                  <button
                    type="button"
                    onClick={onOpenNewRegistration}
                    className="w-full py-3 bg-[#00a650] hover:bg-[#008f45] text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                  >
                    Cadastrar Ponto de Coleta
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : isAdmin ? (
          /* STEALTH MASTER ADMIN DASHBOARD */
          <div className="space-y-6">
            {/* Admin Header Banner */}
            <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold text-[#3483fa] mb-1">
                  Painel Administrativo · Acesso Exclusivo (@{session.login}) · {clientAccounts.length}{' '}
                  {clientAccounts.length === 1 ? 'conta de cliente' : 'contas de clientes'}
                </p>
                <h1 className="text-2xl md:text-[28px] font-extrabold text-[#333333]">
                  Todos os Cadastros de Clientes
                </h1>
                <p className="text-xs md:text-sm text-[#666666] mt-1">
                  Visualize todos os estabelecimentos cadastrados, fotos internas/externas e clique em{' '}
                  <strong>Chamar no WhatsApp</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncingData}
                  className="px-3.5 py-2.5 bg-white hover:bg-[#f8f9fa] disabled:opacity-50 text-[#333333] border border-[#d0d0d0] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-4 h-4 text-[#3483fa] ${syncingData ? 'animate-spin' : ''}`} />
                  {syncingData ? 'Sincronizando...' : 'Sincronizar Agora'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={registrations.length === 0}
                  className="px-3.5 py-2.5 bg-white hover:bg-[#f8f9fa] disabled:opacity-50 text-[#333333] border border-[#d0d0d0] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4 text-[#3483fa]" />
                  Exportar CSV
                </button>
                <button
                  type="button"
                  onClick={onOpenNewRegistration}
                  className="px-3.5 py-2.5 bg-[#3483fa] hover:bg-[#2968c8] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar Cadastro
                </button>
                {(registrations.length > 0 || clientAccounts.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setConfirmWipeOpen(true)}
                    className="px-3.5 py-2.5 bg-[#fff5f5] hover:bg-[#fee2e2] text-[#b91c1c] border border-[#fecaca] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4" />
                    Zerar Tudo (Só Admin)
                  </button>
                )}
              </div>
            </div>

            {/* Inline Wipe Confirmation Banner */}
            {confirmWipeOpen && (
              <div className="bg-[#fff5f5] border-2 border-[#ee3333] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-[#ee3333] shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-[#7f1d1d]">
                    <p className="font-extrabold">
                      Tem certeza que deseja zerar todas as contas e cadastros?
                    </p>
                    <p className="mt-0.5">
                      Isso apagará permanentemente <strong>{registrations.length} cadastro(s)</strong>{' '}
                      e <strong>{clientAccounts.length} conta(s) de cliente</strong>, mantendo apenas a
                      conta do Admin (<strong>@insônia777</strong>).
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmWipeOpen(false)}
                    disabled={wipingAll}
                    className="px-4 py-2 bg-white border border-[#d0d0d0] text-[#333333] rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleWipeAllClientData}
                    disabled={wipingAll}
                    className="px-4 py-2 bg-[#ee3333] hover:bg-[#c52222] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {wipingAll ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Limpando...
                      </>
                    ) : (
                      'Confirmar e Deixar Só Admin'
                    )}
                  </button>
                </div>
              </div>
            )}

            {wipeFeedback && (
              <div className="p-3.5 rounded-xl bg-[#e6f7ee] border border-[#00a650] text-xs sm:text-sm text-[#006e33] font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{wipeFeedback}</span>
              </div>
            )}

            {dataError && (
              <div className="p-3.5 rounded-xl bg-[#fff5f5] border border-[#feb2b2] text-xs sm:text-sm text-[#b91c1c] font-semibold flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {dataError}
                </span>
                <button
                  type="button"
                  onClick={handleManualSync}
                  className="px-3 py-1 bg-white border border-[#feb2b2] rounded-lg text-xs font-bold cursor-pointer"
                >
                  Tentar Novamente
                </button>
              </div>
            )}

            {/* Admin View Switcher (Cadastros vs IPs & Cliques) */}
            <div className="bg-white border border-[#e0e0e0] rounded-2xl p-1.5 inline-flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAdminTab('cadastros')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  adminTab === 'cadastros'
                    ? 'bg-[#3483fa] text-white shadow-sm'
                    : 'text-[#555555] hover:bg-[#f5f5f5]'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Cadastros de Clientes ({counts.total})</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('trafego')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  adminTab === 'trafego'
                    ? 'bg-[#3483fa] text-white shadow-sm'
                    : 'text-[#555555] hover:bg-[#f5f5f5]'
                }`}
              >
                <Activity className="w-4 h-4" />
                <span>Navegação: IPs e Cliques ({visitorStats.sessionsCount})</span>
                {visitorStats.activeRecently > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      adminTab === 'trafego'
                        ? 'bg-white text-[#00a650]'
                        : 'bg-[#e6f7ee] text-[#00a650]'
                    }`}
                  >
                    {visitorStats.activeRecently} online
                  </span>
                )}
              </button>
            </div>

            {adminTab === 'trafego' ? (
              <div className="space-y-6">
                {/* Traffic KPI Summary */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                    <span className="text-xs text-[#666666] font-medium">IPs Únicos</span>
                    <div className="text-2xl md:text-3xl font-extrabold text-[#3483fa] font-mono-num mt-1">
                      {visitorStats.uniqueIps}
                    </div>
                  </div>
                  <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                    <span className="text-xs text-[#666666] font-medium">Total de Acessos</span>
                    <div className="text-2xl md:text-3xl font-extrabold text-[#333333] font-mono-num mt-1">
                      {visitorStats.sessionsCount}
                    </div>
                  </div>
                  <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                    <span className="text-xs text-[#666666] font-medium">Total de Cliques</span>
                    <div className="text-2xl md:text-3xl font-extrabold text-[#d97706] font-mono-num mt-1">
                      {visitorStats.totalClicks}
                    </div>
                  </div>
                  <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                    <span className="text-xs text-[#666666] font-medium">Ativos (Últimos 5 min)</span>
                    <div className="text-2xl md:text-3xl font-extrabold text-[#00a650] font-mono-num mt-1">
                      {visitorStats.activeRecently}
                    </div>
                  </div>
                </div>

                {/* Visitor Search & Clear Toolbar */}
                <div className="bg-white border border-[#e0e0e0] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={visitorSearch}
                      onChange={(e) => setVisitorSearch(e.target.value)}
                      placeholder="Filtrar por IP, cidade, dispositivo ou botão clicado..."
                      className="w-full pl-10 pr-4 py-2.5 border border-[#e0e0e0] rounded-xl text-sm text-[#333333] outline-none focus:border-[#3483fa]"
                    />
                  </div>
                  {visitors.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearVisitors}
                      disabled={clearingVisitors}
                      className="px-4 py-2.5 bg-[#fff5f5] hover:bg-[#fee2e2] disabled:opacity-60 text-[#b91c1c] border border-[#fecaca] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {clearingVisitors ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                      <span>Limpar IPs e Cliques</span>
                    </button>
                  )}
                </div>

                {/* Visitors List */}
                {filteredVisitors.length === 0 ? (
                  <div className="bg-white border border-[#e0e0e0] rounded-2xl p-12 text-center space-y-2">
                    <Globe className="w-8 h-8 text-[#94a3b8] mx-auto" />
                    <p className="text-base font-bold text-[#333333]">
                      Nenhum acesso registrado ainda
                    </p>
                    <p className="text-xs text-[#666666] max-w-md mx-auto">
                      Sempre que alguém abrir o site e clicar em qualquer botão, seção ou formulário,
                      o IP, dispositivo e contagem de cliques aparecerão aqui em tempo real.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredVisitors.map((vis) => {
                      const isOnline = Date.now() - vis.updatedAtMs < 3 * 60 * 1000;
                      const actionsList = vis.ultimasAcoes
                        ? vis.ultimasAcoes
                            .split(' • ')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : [];

                      return (
                        <div
                          key={vis.id}
                          className="bg-white border border-[#e0e0e0] rounded-2xl p-4 sm:p-5 hover:border-[#3483fa]/50 transition-colors"
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="space-y-2 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-extrabold text-[#1e293b] bg-[#f1f5f9] px-2.5 py-1 rounded-lg border border-[#cbd5e1]">
                                  <Globe className="w-3.5 h-3.5 text-[#3483fa]" />
                                  {vis.ip}
                                </span>
                                {isOnline && (
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#006e33] bg-[#e6f7ee] px-2.5 py-0.5 rounded-full border border-[#a3e6be]">
                                    <span className="w-2 h-2 rounded-full bg-[#00a650] animate-pulse" />
                                    Navegando agora
                                  </span>
                                )}
                                <span className="text-xs text-[#555555] font-medium flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-[#64748b]" />
                                  {vis.localizacao || 'Localização não identificada'}
                                </span>
                                <span className="text-xs text-[#555555] font-medium flex items-center gap-1">
                                  <Monitor className="w-3.5 h-3.5 text-[#64748b]" />
                                  {vis.dispositivo} · {vis.navegador}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#444444]">
                                <span>
                                  <strong>Tela atual:</strong>{' '}
                                  <span className="text-[#3483fa] font-semibold">
                                    {vis.paginaAtual}
                                  </span>
                                </span>
                                <span>
                                  <strong>Último clique:</strong> {vis.ultimoClique}
                                </span>
                              </div>

                              {actionsList.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <span className="text-[11px] text-[#666666] font-semibold mr-1">
                                    Cliques recentes:
                                  </span>
                                  {actionsList.map((act, idx) => (
                                    <span
                                      key={idx}
                                      className="text-[11px] bg-[#f8fafc] border border-[#e2e8f0] text-[#334155] px-2 py-0.5 rounded-md"
                                    >
                                      {act}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[#eeeeee]">
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-[#b45309] font-extrabold text-xs">
                                <MousePointerClick className="w-4 h-4" />
                                <span className="font-mono-num">{vis.cliques}</span>
                                <span>{vis.cliques === 1 ? 'clique' : 'cliques'}</span>
                              </div>
                              <div className="text-right text-[11px] text-[#666666]">
                                <div>Última ação: {vis.updatedAt}</div>
                                <div className="text-[10px] text-[#999999]">
                                  1º acesso: {vis.createdAt}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>

            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                <span className="text-xs text-[#666666] font-medium">Total de Cadastros</span>
                <div className="text-2xl md:text-3xl font-extrabold text-[#333333] font-mono-num mt-1">
                  {counts.total}
                </div>
              </div>
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                <span className="text-xs text-[#666666] font-medium">Aguardando Contato</span>
                <div className="text-2xl md:text-3xl font-extrabold text-[#d97706] font-mono-num mt-1">
                  {counts.pendente}
                </div>
              </div>
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                <span className="text-xs text-[#666666] font-medium">Chamados no WhatsApp</span>
                <div className="text-2xl md:text-3xl font-extrabold text-[#3483fa] font-mono-num mt-1">
                  {counts.contatado}
                </div>
              </div>
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-5">
                <span className="text-xs text-[#666666] font-medium">Pontos Aprovados</span>
                <div className="text-2xl md:text-3xl font-extrabold text-[#00a650] font-mono-num mt-1">
                  {counts.aprovado}
                </div>
              </div>
            </div>

            {/* Search & Status Filter Toolbar */}
            <div className="bg-white border border-[#e0e0e0] rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nome, telefone, CNPJ/CPF, protocolo ou endereço..."
                  className="w-full pl-10 pr-4 py-2.5 border border-[#e0e0e0] rounded-xl text-sm text-[#333333] outline-none focus:border-[#3483fa]"
                />
              </div>

              <div className="flex items-center gap-1.5 p-1 bg-[#f5f5f5] rounded-xl overflow-x-auto">
                {(
                  [
                    { id: 'todos', label: 'Todos' },
                    { id: 'pendente', label: 'Pendentes' },
                    { id: 'contatado', label: 'Contatados' },
                    { id: 'aprovado', label: 'Aprovados' },
                    { id: 'recusado', label: 'Recusados' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === tab.id
                        ? 'bg-white text-[#333333] shadow-sm'
                        : 'text-[#666666] hover:text-[#333333]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Registrations List */}
            {loadingData ? (
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-12 text-center text-sm text-[#666666]">
                Carregando cadastros em tempo real...
              </div>
            ) : filteredRegistrations.length === 0 ? (
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-12 text-center space-y-3">
                <p className="text-base font-bold text-[#333333]">
                  Nenhum cadastro encontrado
                </p>
                <p className="text-xs text-[#666666] max-w-md mx-auto">
                  Assim que clientes preencherem o formulário de qualquer computador ou celular, os
                  cadastros completos com fotos aparecerão automaticamente aqui.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRegistrations.map((item) => {
                  const whatsappUrl = buildWhatsAppLink(item);
                  const isEditingNote = editingNoteId === item.id;
                  const externalPhotos = getAllExternalPhotos(item);
                  const internalPhotos = getAllInternalPhotos(item);

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#e0e0e0] rounded-2xl p-5 md:p-6 hover:border-[#3483fa]/50 transition-colors"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        {/* Left Info Block */}
                        <div className="space-y-2.5 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#666666]">
                            <span className="font-mono-num font-bold text-[#3483fa]">
                              {item.protocol}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.createdAt}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.segmento}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#166534] bg-[#e6f7ee] px-2 py-0.5 rounded-md">
                              <Smartphone className="w-3 h-3" />
                              {item.sistemaOperacional || 'Android'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-bold ${
                                item.status === 'aprovado'
                                  ? 'text-[#00a650]'
                                  : item.status === 'contatado'
                                  ? 'text-[#3483fa]'
                                  : item.status === 'recusado'
                                  ? 'text-[#ee3333]'
                                  : 'text-[#d97706]'
                              }`}
                            >
                              Status:{' '}
                              {item.status === 'pendente'
                                ? 'Aguardando Contato'
                                : item.status === 'contatado'
                                ? 'Contatado via WhatsApp'
                                : item.status === 'aprovado'
                                ? 'Ponto Aprovado'
                                : 'Recusado'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 className="text-lg font-extrabold text-[#333333]">
                              {item.nomeResponsavel}
                            </h3>
                            <span className="text-sm font-semibold text-[#555555] flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5 text-[#3483fa]" />
                              {item.nomeEstabelecimento}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 text-xs text-[#444444]">
                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <FileText className="w-4 h-4 text-[#666666] shrink-0" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  {item.tipoDocumento}
                                </span>
                                <strong className="font-mono-num text-[#222222] truncate block">
                                  {item.documento}
                                </strong>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <PhoneCall className="w-4 h-4 text-[#00a650] shrink-0" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  WhatsApp / Tel
                                </span>
                                <strong className="font-mono-num text-[#222222] truncate block">
                                  {item.telefone}
                                </strong>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <Tag className="w-4 h-4 text-[#3483fa] shrink-0" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  Ramo / Segmento
                                </span>
                                <span className="font-medium text-[#222222] truncate block">
                                  {item.segmento}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <KeyRound className="w-4 h-4 text-[#d97706] shrink-0" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  Login / Usuário
                                </span>
                                <span className="font-mono-num font-bold text-[#d97706] truncate block">
                                  {item.userId}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-start gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed] sm:col-span-2">
                              <MapPin className="w-4 h-4 text-[#3483fa] shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  Endereço do Espaço
                                </span>
                                <span className="text-[#333333] block text-[11px] leading-tight">
                                  {item.endereco}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <Building2 className="w-4 h-4 text-[#666666] shrink-0" />
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  Número / Compl.
                                </span>
                                <span className="text-[#333333] font-medium truncate block">
                                  {item.numeroComplemento || 'Não informado'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 bg-[#f8f9fa] p-2 rounded-lg border border-[#ededed]">
                              <div className="min-w-0">
                                <span className="text-[10px] text-[#888888] block">
                                  CEP / E-mail
                                </span>
                                <span className="text-[#333333] text-[11px] truncate block">
                                  CEP <strong className="font-mono-num">{item.cep}</strong>{' '}
                                  {item.email ? `· ${item.email}` : ''}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Fotos do Estabelecimento (Todas as Externas e Internas) */}
                          <div className="pt-2 bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                              <span className="text-xs font-bold text-[#1e293b] flex items-center gap-1.5">
                                <Camera className="w-3.5 h-3.5 text-[#3483fa]" />
                                Fotos do Estabelecimento ({externalPhotos.length} externa(s) ·{' '}
                                {internalPhotos.length} interna(s)):
                              </span>
                              {(externalPhotos.length > 0 || internalPhotos.length > 0) && (
                                <span className="text-[10px] font-semibold text-[#00a650] bg-[#e6f7ee] px-2 py-0.5 rounded-full">
                                  Clique em qualquer foto para ampliar
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                              {externalPhotos.map((photo, idx) => (
                                <div
                                  key={`ext-${idx}`}
                                  className="flex items-center gap-2 bg-white border border-[#bfdbfe] rounded-lg p-1.5 shadow-2xs"
                                >
                                  <img
                                    src={photo.src}
                                    alt={photo.label}
                                    className="w-14 h-14 object-cover rounded-md border border-[#e2e8f0] cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() =>
                                      setViewingPhoto({
                                        title: photo.label,
                                        src: photo.src,
                                        establishment: item.nomeEstabelecimento,
                                        protocol: item.protocol,
                                      })
                                    }
                                  />
                                  <div className="text-left pr-2">
                                    <p className="text-[11px] font-bold text-[#1e3a8a]">
                                      {idx === 0 ? 'Fachada (Fora)' : `Fora Extra ${idx}`}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setViewingPhoto({
                                          title: photo.label,
                                          src: photo.src,
                                          establishment: item.nomeEstabelecimento,
                                          protocol: item.protocol,
                                        })
                                      }
                                      className="text-[10px] text-[#3483fa] hover:underline font-bold flex items-center gap-1 cursor-pointer mt-0.5"
                                    >
                                      <Eye className="w-3 h-3" />
                                      Ampliar
                                    </button>
                                  </div>
                                </div>
                              ))}

                              {internalPhotos.map((photo, idx) => (
                                <div
                                  key={`int-${idx}`}
                                  className="flex items-center gap-2 bg-white border border-[#bbf7d0] rounded-lg p-1.5 shadow-2xs"
                                >
                                  <img
                                    src={photo.src}
                                    alt={photo.label}
                                    className="w-14 h-14 object-cover rounded-md border border-[#e2e8f0] cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() =>
                                      setViewingPhoto({
                                        title: photo.label,
                                        src: photo.src,
                                        establishment: item.nomeEstabelecimento,
                                        protocol: item.protocol,
                                      })
                                    }
                                  />
                                  <div className="text-left pr-2">
                                    <p className="text-[11px] font-bold text-[#166534]">
                                      {idx === 0 ? 'Interno (Dentro)' : `Dentro Extra ${idx}`}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setViewingPhoto({
                                          title: photo.label,
                                          src: photo.src,
                                          establishment: item.nomeEstabelecimento,
                                          protocol: item.protocol,
                                        })
                                      }
                                      className="text-[10px] text-[#00a650] hover:underline font-bold flex items-center gap-1 cursor-pointer mt-0.5"
                                    >
                                      <Eye className="w-3 h-3" />
                                      Ampliar
                                    </button>
                                  </div>
                                </div>
                              ))}

                              {externalPhotos.length === 0 && internalPhotos.length === 0 && (
                                <span className="text-[11px] text-[#64748b] italic">
                                  Nenhuma foto anexada neste cadastro antigo.
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Admin Note area */}
                          <div className="pt-2">
                            {isEditingNote ? (
                              <div className="flex items-center gap-2 max-w-lg">
                                <input
                                  type="text"
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="Anotação sobre este cliente (ex: Ligar às 14h)..."
                                  className="flex-1 px-3 py-1.5 border border-[#3483fa] rounded-lg text-xs outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveAdminNote(item)}
                                  className="px-3 py-1.5 bg-[#3483fa] text-white rounded-lg text-xs font-bold cursor-pointer"
                                >
                                  Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteId(null)}
                                  className="px-2.5 py-1.5 text-xs text-[#666666] hover:text-[#333333] cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-3 text-xs">
                                {item.notasAdmin ? (
                                  <span className="text-[#555555] bg-[#f8f9fa] px-2.5 py-1 rounded-lg border border-[#e5e5e5]">
                                    Nota: {item.notasAdmin}
                                  </span>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(item.id);
                                    setNoteDraft(item.notasAdmin || '');
                                  }}
                                  className="text-[#3483fa] hover:underline font-medium cursor-pointer"
                                >
                                  {item.notasAdmin ? 'Editar anotação' : '+ Adicionar observação'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Actions Block */}
                        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-2.5 shrink-0 border-t lg:border-t-0 pt-4 lg:pt-0 border-[#eeeeee]">
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (item.status === 'pendente') {
                                handleUpdateStatus(item, 'contatado');
                              }
                            }}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#00a650] hover:bg-[#008f45] text-white font-extrabold text-xs md:text-sm rounded-xl shadow-sm transition-all cursor-pointer whitespace-nowrap"
                          >
                            <MessageCircle className="w-4 h-4 fill-white" />
                            <span>Chamar no WhatsApp</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => setSelectedDossier(item)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#f0f7ff] hover:bg-[#e0effe] text-[#3483fa] border border-[#bee3f8] font-bold text-xs rounded-xl transition-all cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Ver Ficha Completa</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <select
                              value={item.status}
                              onChange={(e) =>
                                handleUpdateStatus(item, e.target.value as RegistrationStatus)
                              }
                              aria-label="Alterar status do cadastro"
                              className="px-3 py-1.5 border border-[#dcdcdc] rounded-lg text-xs font-semibold text-[#333333] bg-white outline-none focus:border-[#3483fa] cursor-pointer"
                            >
                              <option value="pendente">Aguardando Contato</option>
                              <option value="contatado">Contatado</option>
                              <option value="aprovado">Aprovado</option>
                              <option value="recusado">Recusado</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => handleCopyInfo(item)}
                              title="Copiar ficha completa"
                              className="p-2 border border-[#dcdcdc] hover:bg-[#f5f5f5] rounded-lg text-[#555555] transition-colors cursor-pointer"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-4 h-4 text-[#00a650]" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteRegistration(item.id)}
                              title="Excluir cadastro"
                              className="p-2 border border-[#dcdcdc] hover:bg-[#fff5f5] hover:border-[#ee3333] rounded-lg text-[#ee3333] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
              </>
            )}
          </div>
        ) : (
          /* AUTHENTICATED CLIENT PORTAL */
          <div className="space-y-6">
            <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <p className="text-xs font-bold text-[#00a650] mb-1">
                  Área do Comerciante Parceiro · Mercado Livre Coleta
                </p>
                <h1 className="text-2xl font-extrabold text-[#333333]">
                  Olá, {session.nome}!
                </h1>
                <p className="text-xs md:text-sm text-[#666666] mt-1">
                  Acompanhe abaixo suas solicitações de credenciamento. Nossa equipe entrará em contato
                  diretamente pelo seu WhatsApp para validar seu ponto.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncingData}
                  className="px-4 py-3 bg-white hover:bg-[#f8f9fa] border border-[#d0d0d0] text-[#333333] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#3483fa] ${syncingData ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
                <button
                  type="button"
                  onClick={onOpenNewRegistration}
                  className="px-5 py-3 bg-[#00a650] hover:bg-[#008f45] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Novo Ponto
                </button>
              </div>
            </div>

            {dataError && (
              <div className="p-3.5 rounded-xl bg-[#fff5f5] border border-[#feb2b2] text-xs text-[#b91c1c] font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{dataError}</span>
              </div>
            )}

            {loadingData ? (
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-10 text-center text-sm text-[#666666]">
                Carregando seus cadastros...
              </div>
            ) : registrations.length === 0 ? (
              <div className="bg-white border border-[#e0e0e0] rounded-2xl p-10 text-center space-y-4">
                <h2 className="text-lg font-extrabold text-[#333333]">
                  Complete o credenciamento do seu estabelecimento
                </h2>
                <p className="text-xs md:text-sm text-[#666666] max-w-md mx-auto">
                  Clique no botão abaixo para informar o endereço, fotos e CNPJ/CPF do seu ponto.
                  Nossa equipe entrará em contato pelo WhatsApp em até 48 horas.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewRegistration}
                  className="py-3.5 px-7 bg-[#00a650] hover:bg-[#008f45] text-white font-extrabold text-sm rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Cadastrar Meu Ponto de Coleta
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {registrations.map((item) => {
                  const externalPhotos = getAllExternalPhotos(item);
                  const internalPhotos = getAllInternalPhotos(item);
                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-[#e0e0e0] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#666666]">
                          <span className="font-mono-num font-bold text-[#3483fa]">
                            Protocolo {item.protocol}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Enviado em {item.createdAt}</span>
                          {item.sistemaOperacional && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#166534]">
                                Celular: {item.sistemaOperacional}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-lg font-extrabold text-[#333333]">
                          {item.nomeEstabelecimento} — {item.nomeResponsavel}
                        </h3>
                        <p className="text-xs text-[#555555]">
                          {item.tipoDocumento}:{' '}
                          <strong className="font-mono-num">{item.documento}</strong> · WhatsApp:{' '}
                          <strong className="font-mono-num">{item.telefone}</strong>
                        </p>
                        <p className="text-xs text-[#666666]">{item.endereco}</p>
                        {(externalPhotos.length > 0 || internalPhotos.length > 0) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <span className="text-[11px] text-[#444444] font-medium flex items-center gap-1">
                              <Camera className="w-3.5 h-3.5 text-[#3483fa]" />
                              Fotos enviadas:
                            </span>
                            {externalPhotos.map((photo, idx) => (
                              <button
                                key={`c-ext-${idx}`}
                                type="button"
                                onClick={() =>
                                  setViewingPhoto({
                                    title: photo.label,
                                    src: photo.src,
                                    establishment: item.nomeEstabelecimento,
                                    protocol: item.protocol,
                                  })
                                }
                                className="text-[10px] font-semibold text-[#3483fa] bg-[#f0f7ff] border border-[#bee3f8] px-2 py-0.5 rounded-md hover:bg-[#e1effe] flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                {idx === 0 ? 'Fachada (Fora)' : `Fora Extra ${idx}`}
                              </button>
                            ))}
                            {internalPhotos.map((photo, idx) => (
                              <button
                                key={`c-int-${idx}`}
                                type="button"
                                onClick={() =>
                                  setViewingPhoto({
                                    title: photo.label,
                                    src: photo.src,
                                    establishment: item.nomeEstabelecimento,
                                    protocol: item.protocol,
                                  })
                                }
                                className="text-[10px] font-semibold text-[#00a650] bg-[#f0fdf4] border border-[#bbf7d0] px-2 py-0.5 rounded-md hover:bg-[#dcfce7] flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                {idx === 0 ? 'Interno (Dentro)' : `Dentro Extra ${idx}`}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-3 shrink-0">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          {item.status === 'aprovado' ? (
                            <span className="text-[#00a650] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4" />
                              Ponto Aprovado
                            </span>
                          ) : item.status === 'contatado' ? (
                            <span className="text-[#3483fa] flex items-center gap-1.5">
                              <Clock className="w-4 h-4" />
                              Em Atendimento via WhatsApp
                            </span>
                          ) : item.status === 'recusado' ? (
                            <span className="text-[#ee3333] flex items-center gap-1.5">
                              <XCircle className="w-4 h-4" />
                              Não Aprovado
                            </span>
                          ) : (
                            <span className="text-[#d97706] flex items-center gap-1.5">
                              <Clock className="w-4 h-4" />
                              Em Análise (Prazo até 48h)
                            </span>
                          )}
                        </div>

                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e6f7ee] text-[#00a650] border border-[#a3e6be] text-xs font-semibold">
                          <MessageCircle className="w-3.5 h-3.5 fill-[#00a650]" />
                          <span>Contato em até 48h pelo WhatsApp</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Photo Inspection */}
      {viewingPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setViewingPhoto(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#e5e5e5] flex items-center justify-between bg-[#f8f9fa]">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#333333]">
                  {viewingPhoto.title}
                </h3>
                <p className="text-xs text-[#666666]">
                  {viewingPhoto.establishment} · Protocolo {viewingPhoto.protocol}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-200 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 sm:p-4 overflow-auto flex-1 flex items-center justify-center bg-[#111111]">
              <img
                src={viewingPhoto.src}
                alt={viewingPhoto.title}
                className="max-h-[65dvh] w-auto max-w-full object-contain rounded-lg shadow-lg"
              />
            </div>

            <div className="p-3 sm:p-4 bg-white border-t border-[#e5e5e5] flex flex-wrap items-center justify-between gap-3 text-xs text-[#555555]">
              <span className="flex items-center gap-1.5 text-[#00a650] font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Avaliação de adequação do espaço físico
              </span>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                className="px-4 py-2 bg-[#3483fa] hover:bg-[#2968c8] text-white rounded-xl font-bold cursor-pointer transition-colors"
              >
                Fechar Visualização
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dossier Modal: Ficha Completa do Cadastro */}
      {selectedDossier && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setSelectedDossier(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-[#e5e5e5] flex items-center justify-between bg-[#f8f9fa] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#3483fa] text-white grid place-items-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#333333]">
                    Ficha Completa do Cadastro
                  </h3>
                  <p className="text-xs text-[#666666]">
                    Protocolo:{' '}
                    <strong className="font-mono-num text-[#3483fa]">
                      {selectedDossier.protocol}
                    </strong>{' '}
                    · Enviado em {selectedDossier.createdAt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDossier(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-200 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs text-[#333333]">
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#3483fa] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  1. Dados do Responsável & Estabelecimento
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Nome do Responsável:
                    </span>
                    <strong className="text-sm text-[#1e293b]">
                      {selectedDossier.nomeResponsavel}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Nome do Estabelecimento:
                    </span>
                    <strong className="text-sm text-[#1e293b]">
                      {selectedDossier.nomeEstabelecimento}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Documento ({selectedDossier.tipoDocumento}):
                    </span>
                    <strong className="font-mono-num text-sm text-[#1e293b]">
                      {selectedDossier.documento}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Ramo de Atividade / Segmento:
                    </span>
                    <span className="text-sm font-semibold text-[#1e293b]">
                      {selectedDossier.segmento}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#00a650] flex items-center gap-1.5">
                  <PhoneCall className="w-3.5 h-3.5" />
                  2. Contato, Sistema & Login
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      WhatsApp / Telefone:
                    </span>
                    <strong className="font-mono-num text-sm text-[#00a650]">
                      {selectedDossier.telefone}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Sistema do Celular:
                    </span>
                    <strong className="text-sm text-[#166534]">
                      {selectedDossier.sistemaOperacional || 'Android'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      E-mail Cadastrado:
                    </span>
                    <span className="text-sm font-medium text-[#1e293b]">
                      {selectedDossier.email || 'Não informado'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Login de Acesso do Cliente:
                    </span>
                    <strong className="font-mono-num text-sm text-[#d97706]">
                      {selectedDossier.userId}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#3483fa] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  3. Localização & Endereço Completo
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Endereço (Logradouro, Bairro, Cidade):
                    </span>
                    <p className="text-sm font-medium text-[#1e293b]">{selectedDossier.endereco}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">
                      Número / Complemento:
                    </span>
                    <strong className="text-sm text-[#1e293b]">
                      {selectedDossier.numeroComplemento || 'Não informado'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#64748b] block font-medium">CEP:</span>
                    <strong className="font-mono-num text-sm text-[#1e293b]">
                      {selectedDossier.cep}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#1e40af] flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" />
                  4. Todas as Fotos Enviadas (Externas e Internas)
                </h4>

                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#1e3a8a] mb-1.5">
                      Fotos Externas (Fachada / Fora):
                    </p>
                    {getAllExternalPhotos(selectedDossier).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {getAllExternalPhotos(selectedDossier).map((photo, idx) => (
                          <div
                            key={`d-ext-${idx}`}
                            className="border border-[#bfdbfe] rounded-xl p-2 bg-white"
                          >
                            <img
                              src={photo.src}
                              alt={photo.label}
                              className="w-full h-28 object-cover rounded-lg border border-[#e2e8f0] mb-1.5"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setViewingPhoto({
                                  title: photo.label,
                                  src: photo.src,
                                  establishment: selectedDossier.nomeEstabelecimento,
                                  protocol: selectedDossier.protocol,
                                })
                              }
                              className="w-full py-1 bg-[#f0f7ff] text-[#3483fa] hover:bg-[#e0effe] rounded-md text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              {idx === 0 ? 'Principal' : `Extra ${idx}`}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#94a3b8] italic">Nenhuma foto externa.</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold text-[#166534] mb-1.5">
                      Fotos Internas (Espaço Dentro):
                    </p>
                    {getAllInternalPhotos(selectedDossier).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {getAllInternalPhotos(selectedDossier).map((photo, idx) => (
                          <div
                            key={`d-int-${idx}`}
                            className="border border-[#bbf7d0] rounded-xl p-2 bg-white"
                          >
                            <img
                              src={photo.src}
                              alt={photo.label}
                              className="w-full h-28 object-cover rounded-lg border border-[#e2e8f0] mb-1.5"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setViewingPhoto({
                                  title: photo.label,
                                  src: photo.src,
                                  establishment: selectedDossier.nomeEstabelecimento,
                                  protocol: selectedDossier.protocol,
                                })
                              }
                              className="w-full py-1 bg-[#f0fdf4] text-[#00a650] hover:bg-[#dcfce7] rounded-md text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              {idx === 0 ? 'Principal' : `Extra ${idx}`}
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#94a3b8] italic">Nenhuma foto interna.</p>
                    )}
                  </div>
                </div>
              </div>

              {selectedDossier.notasAdmin && (
                <div className="bg-[#fffbeb] border border-[#fef3c7] rounded-xl p-3.5">
                  <span className="text-xs font-bold text-[#b45309] block mb-1">
                    Anotações da Equipe:
                  </span>
                  <p className="text-xs text-[#78350f]">{selectedDossier.notasAdmin}</p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#e5e5e5] bg-[#f8f9fa] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyInfo(selectedDossier)}
                className="px-4 py-2.5 bg-white hover:bg-gray-100 text-[#333333] border border-[#d0d0d0] rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                {copiedId === selectedDossier.id ? (
                  <>
                    <Check className="w-4 h-4 text-[#00a650]" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#3483fa]" />
                    <span>Copiar Ficha Completa</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={buildWhatsAppLink(selectedDossier)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (selectedDossier.status === 'pendente') {
                      handleUpdateStatus(selectedDossier, 'contatado');
                    }
                  }}
                  className="px-5 py-2.5 bg-[#00a650] hover:bg-[#008f45] text-white rounded-xl font-extrabold text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>Chamar no WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedDossier(null)}
                  className="px-4 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-bold text-xs cursor-pointer transition-colors"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
