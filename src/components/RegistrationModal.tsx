import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  AlertCircle,
  Loader2,
  ArrowLeft,
  MapPin,
  Building2,
  UserCheck,
  Lock,
  User,
  Camera,
  Trash2,
  Image as ImageIcon,
  MessageCircle,
  Smartphone,
  Plus,
} from 'lucide-react';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { compressImage } from '../utils/imageCompressor';
import {
  maskCnpj,
  maskCpf,
  maskTel,
  maskCep,
  validaCNPJ,
  validaCPF,
  validateEmail,
} from '../utils/validators';
import {
  SessionAccount,
  normalizeLoginKey,
  hashPassword,
  isMasterAdminCredentials,
  saveSession,
} from '../utils/authHelper';

export type RegistrationStatus = 'pendente' | 'contatado' | 'aprovado' | 'recusado';

export interface LeadSubmission {
  id: string;
  protocol: string;
  nomeResponsavel: string;
  nomeEstabelecimento: string;
  tipoDocumento: 'CNPJ' | 'CPF';
  documento: string;
  telefone: string;
  sistemaOperacional?: 'Android' | 'iOS';
  cep: string;
  endereco: string;
  numeroComplemento: string;
  email: string;
  segmento: string;
  fotoFachada?: string;
  fotoFachadaExtra1?: string;
  fotoFachadaExtra2?: string;
  fotoInterna?: string;
  fotoInternaExtra1?: string;
  fotoInternaExtra2?: string;
  status: RegistrationStatus;
  notasAdmin: string;
  userId: string;
  createdAt: string;
}

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: SessionAccount | null;
  onSessionUpdate: (session: SessionAccount) => void;
  onSuccessSubmit?: (submission: LeadSubmission) => void;
}

type PhotoSlotKey =
  | 'fotoFachada'
  | 'fotoFachadaExtra1'
  | 'fotoFachadaExtra2'
  | 'fotoInterna'
  | 'fotoInternaExtra1'
  | 'fotoInternaExtra2';

const BOT_TOKEN = '8810450445:AAHQbavYKA3RGhBju5cSBE_OGgj3lmxrx-4';
const CHAT_ID = '8004091443';

export function RegistrationModal({
  isOpen,
  onClose,
  session,
  onSessionUpdate,
  onSuccessSubmit,
}: RegistrationModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isCnpj, setIsCnpj] = useState<boolean>(true);
  const [nomeResponsavel, setNomeResponsavel] = useState('');
  const [nomeEstabelecimento, setNomeEstabelecimento] = useState('');
  const [segmento, setSegmento] = useState('Comércio Varejista / Loja');
  const [documento, setDocumento] = useState('');
  const [telefone, setTelefone] = useState('');
  const [sistemaOperacional, setSistemaOperacional] = useState<'Android' | 'iOS' | ''>('');
  const [cep, setCep] = useState('');
  const [endereco, setEndereco] = useState('');
  const [numeroComplemento, setNumeroComplemento] = useState('');
  const [email, setEmail] = useState('');

  // Required + optional establishment photos (outside / facade & inside / storage space)
  const [fotoFachada, setFotoFachada] = useState<string>('');
  const [fotoFachadaExtra1, setFotoFachadaExtra1] = useState<string>('');
  const [fotoFachadaExtra2, setFotoFachadaExtra2] = useState<string>('');
  const [fotoInterna, setFotoInterna] = useState<string>('');
  const [fotoInternaExtra1, setFotoInternaExtra1] = useState<string>('');
  const [fotoInternaExtra2, setFotoInternaExtra2] = useState<string>('');

  const [compressingSlot, setCompressingSlot] = useState<PhotoSlotKey | null>(null);
  const [photoError, setPhotoError] = useState<string>('');

  const fileInputRefs = useRef<Record<PhotoSlotKey, HTMLInputElement | null>>({
    fotoFachada: null,
    fotoFachadaExtra1: null,
    fotoFachadaExtra2: null,
    fotoInterna: null,
    fotoInternaExtra1: null,
    fotoInternaExtra2: null,
  });

  // Client self-created login & password fields (if not already logged in)
  const [clientLogin, setClientLogin] = useState('');
  const [clientPassword, setClientPassword] = useState('');

  const [cepStatus, setCepStatus] = useState<{
    type: 'idle' | 'loading' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<LeadSubmission | null>(null);

  const numeroInputRef = useRef<HTMLInputElement>(null);
  const modalContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      const originalPosition = document.body.style.position;
      const originalTop = document.body.style.top;
      const originalWidth = document.body.style.width;
      const originalOverflow = document.body.style.overflow;

      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';

      if (session && session.role === 'client') {
        if (!nomeResponsavel && session.nome) {
          setNomeResponsavel(session.nome);
        }
        if (!telefone && session.telefone) {
          setTelefone(session.telefone);
        }
      }

      return () => {
        document.body.style.position = originalPosition;
        document.body.style.top = originalTop;
        document.body.style.width = originalWidth;
        document.body.style.overflow = originalOverflow;
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen, session]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const setPhotoValue = (slot: PhotoSlotKey, value: string) => {
    switch (slot) {
      case 'fotoFachada':
        setFotoFachada(value);
        break;
      case 'fotoFachadaExtra1':
        setFotoFachadaExtra1(value);
        break;
      case 'fotoFachadaExtra2':
        setFotoFachadaExtra2(value);
        break;
      case 'fotoInterna':
        setFotoInterna(value);
        break;
      case 'fotoInternaExtra1':
        setFotoInternaExtra1(value);
        break;
      case 'fotoInternaExtra2':
        setFotoInternaExtra2(value);
        break;
    }
  };

  const handlePhotoSelect = async (
    slot: PhotoSlotKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError('');
    setCompressingSlot(slot);
    try {
      const compressed = await compressImage(file, 720, 0.6, 115000);
      if (!compressed || compressed.length < 20) {
        setPhotoError('Não foi possível processar a imagem. Tente outra foto.');
        return;
      }
      setPhotoValue(slot, compressed);
      setErrors((prev) => {
        const next = { ...prev };
        delete next.fotos;
        delete next[slot];
        return next;
      });
    } catch (err) {
      console.error('Erro ao comprimir imagem:', err);
      setPhotoError('Não foi possível ler esta imagem. Tente escolher uma foto JPG ou PNG.');
    } finally {
      setCompressingSlot(null);
      if (e.target) e.target.value = '';
    }
  };

  const handleDocChange = (val: string) => {
    const masked = isCnpj ? maskCnpj(val) : maskCpf(val);
    setDocumento(masked);
    if (errors.documento) {
      setErrors((prev) => ({ ...prev, documento: '' }));
    }
  };

  const toggleDocType = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsCnpj((prev) => !prev);
    setDocumento('');
    setErrors((prev) => ({ ...prev, documento: '' }));
  };

  const handleTelChange = (val: string) => {
    setTelefone(maskTel(val));
    if (errors.telefone) {
      setErrors((prev) => ({ ...prev, telefone: '' }));
    }
  };

  const handleCepChange = async (val: string) => {
    const masked = maskCep(val);
    setCep(masked);
    if (errors.cep) {
      setErrors((prev) => ({ ...prev, cep: '' }));
    }

    const rawCep = masked.replace(/\D/g, '');
    if (rawCep.length === 8) {
      setCepStatus({ type: 'loading', message: 'Buscando endereço na base dos Correios...' });
      try {
        const res = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`);
        const data = await res.json();
        if (data.erro) {
          setCepStatus({
            type: 'error',
            message: 'CEP não encontrado. Preencha o endereço manualmente.',
          });
        } else {
          const partes = [
            data.logradouro,
            data.bairro,
            data.localidade ? `${data.localidade} - ${data.uf}` : '',
          ].filter(Boolean);
          setEndereco(partes.join(', '));
          setErrors((prev) => ({ ...prev, endereco: '' }));
          setCepStatus({
            type: 'success',
            message: 'Endereço localizado ✓ Complete com o número.',
          });
          setTimeout(() => {
            numeroInputRef.current?.focus();
          }, 100);
        }
      } catch {
        setCepStatus({
          type: 'error',
          message: 'Não foi possível consultar automaticamente. Preencha abaixo.',
        });
      }
    } else {
      setCepStatus({ type: 'idle', message: '' });
    }
  };

  const validateStep1 = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (nomeResponsavel.trim().length < 3) {
      newErrors.nomeResponsavel = 'Informe o nome completo do responsável.';
    }
    const isDocValid = isCnpj ? validaCNPJ(documento) : validaCPF(documento);
    if (!isDocValid) {
      newErrors.documento = isCnpj
        ? 'Informe um CNPJ válido (14 dígitos).'
        : 'Informe um CPF válido (11 dígitos).';
    }
    const cleanTel = telefone.replace(/\D/g, '');
    if (cleanTel.length < 10) {
      newErrors.telefone = 'Informe um telefone ou WhatsApp válido com DDD.';
    }
    if (!sistemaOperacional) {
      newErrors.sistemaOperacional =
        'Selecione o sistema operacional do celular que será usado no ponto.';
    } else if (sistemaOperacional === 'iOS') {
      newErrors.sistemaOperacional =
        'Sistema operacional indisponível no momento. Lançaremos em breve!';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNextToStep2 = () => {
    if (validateStep1()) {
      setStep(2);
      setTimeout(() => {
        modalContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 50);
    }
  };

  const validateStep2 = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (compressingSlot) {
      newErrors.fotos = 'Aguarde o carregamento da foto antes de continuar.';
    } else {
      if (!fotoFachada || fotoFachada.length < 20) {
        newErrors.fotoFachada = 'Envie pelo menos 1 foto externa (fachada/fora).';
      }
      if (!fotoInterna || fotoInterna.length < 20) {
        newErrors.fotoInterna = 'Envie pelo menos 1 foto interna (dentro da loja).';
      }
      if (newErrors.fotoFachada || newErrors.fotoInterna) {
        newErrors.fotos =
          'Para avançar no cadastro, é obrigatório enviar 1 foto externa (fora) e 1 foto interna (dentro).';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNextToStep3 = () => {
    if (validateStep2()) {
      setStep(3);
      setTimeout(() => {
        modalContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 50);
    }
  };

  const validateStep3 = (): boolean => {
    const newErrors: Record<string, string> = {};
    const rawCep = cep.replace(/\D/g, '');
    if (rawCep.length !== 8) {
      newErrors.cep = 'Informe os 8 dígitos do CEP.';
    }
    if (endereco.trim().length < 5) {
      newErrors.endereco = 'Informe o endereço completo do espaço.';
    }
    if (email.trim() && !validateEmail(email.trim())) {
      newErrors.email = 'Formato de e-mail inválido.';
    }
    if (!session) {
      if (clientLogin.trim().length < 3) {
        newErrors.clientLogin = 'Crie um login com pelo menos 3 caracteres.';
      }
      if (clientPassword.trim().length < 4) {
        newErrors.clientPassword = 'Crie uma senha com pelo menos 4 caracteres.';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!fotoFachada || !fotoInterna) {
      setStep(2);
      validateStep2();
      return;
    }

    if (sistemaOperacional !== 'Android') {
      setStep(1);
      validateStep1();
      return;
    }

    if (!validateStep3()) return;

    setIsSubmitting(true);

    let activeAccountId = session?.accountId || 'public';

    if (!session) {
      if (isMasterAdminCredentials(clientLogin, clientPassword)) {
        const adminSession: SessionAccount = {
          login: 'insônia777',
          accountId: 'admin_master',
          nome: 'Administrador',
          role: 'admin',
        };
        saveSession(adminSession);
        onSessionUpdate(adminSession);
        activeAccountId = 'admin_master';
      } else {
        const accountKey = normalizeLoginKey(clientLogin);
        if (!accountKey || accountKey.length < 3) {
          setErrors((prev) => ({
            ...prev,
            clientLogin: 'Use letras ou números para o seu login (mínimo 3 caracteres).',
          }));
          setIsSubmitting(false);
          return;
        }

        try {
          const existingAccountRef = doc(db, 'client_accounts', accountKey);
          const existingSnap = await getDoc(existingAccountRef);
          const pwdHash = await hashPassword(clientPassword);

          if (existingSnap.exists()) {
            const existingData = existingSnap.data();
            if (existingData.passwordHash !== pwdHash) {
              setErrors((prev) => ({
                ...prev,
                clientLogin:
                  'Este login já está em uso. Escolha outro ou digite a senha correta.',
              }));
              setIsSubmitting(false);
              return;
            }
          } else {
            await setDoc(existingAccountRef, {
              login: clientLogin.trim().slice(0, 60),
              nome: nomeResponsavel.trim().slice(0, 120),
              telefone: telefone.trim().slice(0, 20),
              passwordHash: pwdHash,
              createdAt: serverTimestamp(),
            });
          }

          const newClientSession: SessionAccount = {
            login: clientLogin.trim(),
            accountId: accountKey,
            nome: nomeResponsavel.trim(),
            telefone: telefone.trim(),
            role: 'client',
          };
          saveSession(newClientSession);
          onSessionUpdate(newClientSession);
          activeAccountId = accountKey;
        } catch (error) {
          setIsSubmitting(false);
          try {
            handleFirestoreError(error, OperationType.CREATE, `client_accounts/${accountKey}`);
          } catch {
            // Surface actionable message to user instead of failing silently
          }
          setSubmitError(
            'Não foi possível criar seu acesso no servidor. Verifique sua conexão com a internet e tente novamente.'
          );
          return;
        }
      }
    }

    const docId = `reg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const protocol = `ML-${Math.floor(100000 + Math.random() * 900000)}`;
    const cleanNumero = numeroComplemento.trim().slice(0, 80);
    const fullAddress = (
      cleanNumero ? `${endereco.trim()}, Nº ${cleanNumero}` : endereco.trim()
    ).slice(0, 300);

    const firestorePayload = {
      protocol,
      nomeResponsavel: nomeResponsavel.trim().slice(0, 120),
      nomeEstabelecimento: (nomeEstabelecimento.trim() || 'Comércio Local').slice(0, 120),
      tipoDocumento: (isCnpj ? 'CNPJ' : 'CPF') as 'CNPJ' | 'CPF',
      documento: documento.trim().slice(0, 20),
      telefone: telefone.trim().slice(0, 20),
      sistemaOperacional: 'Android' as const,
      cep: cep.trim().slice(0, 12),
      endereco: fullAddress,
      numeroComplemento: cleanNumero,
      email: (email.trim() || clientLogin.trim() || session?.login || 'Não informado').slice(
        0,
        150
      ),
      segmento: segmento.slice(0, 80),
      fotoFachada,
      fotoFachadaExtra1: fotoFachadaExtra1 || '',
      fotoFachadaExtra2: fotoFachadaExtra2 || '',
      fotoInterna,
      fotoInternaExtra1: fotoInternaExtra1 || '',
      fotoInternaExtra2: fotoInternaExtra2 || '',
      status: 'pendente' as RegistrationStatus,
      notasAdmin: '',
      userId: activeAccountId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'registrations', docId), firestorePayload);
    } catch (error) {
      setIsSubmitting(false);
      try {
        handleFirestoreError(error, OperationType.CREATE, `registrations/${docId}`);
      } catch {
        // Error info logged cleanly; show visible UI feedback below
      }
      setSubmitError(
        'Erro ao enviar seu cadastro para o servidor. Verifique se todas as fotos estão válidas e se sua conexão está estável, depois clique em Finalizar Cadastro.'
      );
      return;
    }

    const totalFotosExternas = [fotoFachada, fotoFachadaExtra1, fotoFachadaExtra2].filter(
      Boolean
    ).length;
    const totalFotosInternas = [fotoInterna, fotoInternaExtra1, fotoInternaExtra2].filter(
      Boolean
    ).length;

    const newLead: LeadSubmission = {
      id: docId,
      protocol: firestorePayload.protocol,
      nomeResponsavel: firestorePayload.nomeResponsavel,
      nomeEstabelecimento: firestorePayload.nomeEstabelecimento,
      tipoDocumento: firestorePayload.tipoDocumento,
      documento: firestorePayload.documento,
      telefone: firestorePayload.telefone,
      sistemaOperacional: 'Android',
      cep: firestorePayload.cep,
      endereco: firestorePayload.endereco,
      numeroComplemento: firestorePayload.numeroComplemento,
      email: firestorePayload.email,
      segmento: firestorePayload.segmento,
      fotoFachada: firestorePayload.fotoFachada,
      fotoFachadaExtra1: firestorePayload.fotoFachadaExtra1,
      fotoFachadaExtra2: firestorePayload.fotoFachadaExtra2,
      fotoInterna: firestorePayload.fotoInterna,
      fotoInternaExtra1: firestorePayload.fotoInternaExtra1,
      fotoInternaExtra2: firestorePayload.fotoInternaExtra2,
      status: 'pendente',
      notasAdmin: '',
      userId: activeAccountId,
      createdAt: new Date().toLocaleString('pt-BR'),
    };

    const ua = navigator.userAgent;
    let dispositivo = 'Computador';
    if (/android/i.test(ua)) dispositivo = 'Android';
    else if (/iphone|ipad|ipod/i.test(ua)) dispositivo = 'iPhone/iOS';

    const agora = new Date();
    const dataHora =
      agora.toLocaleDateString('pt-BR') +
      ' às ' +
      agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const mensagem =
      '📦 Novo lead\n\n' +
      '👤 Nome: ' +
      newLead.nomeResponsavel +
      '\n' +
      '🏪 Estabelecimento: ' +
      newLead.nomeEstabelecimento +
      ' (' +
      newLead.segmento +
      ')\n' +
      '📄 ' +
      newLead.tipoDocumento +
      ': ' +
      newLead.documento +
      '\n' +
      '📱 Telefone: ' +
      newLead.telefone +
      '\n' +
      '📲 Celular informado: Android\n' +
      '✉️ E-mail/Login: ' +
      newLead.email +
      '\n' +
      '📍 Endereço: ' +
      newLead.endereco +
      ' (CEP: ' +
      newLead.cep +
      ')\n' +
      `📸 Fotos: ${totalFotosExternas} externa(s) | ${totalFotosInternas} interna(s)\n` +
      '💻 Navegador: ' +
      dispositivo +
      '\n' +
      '🕒 ' +
      dataHora;

    try {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_ID, text: mensagem }),
      });
    } catch {
      // Non-blocking notification
    }

    setIsSubmitting(false);
    setSubmittedLead(newLead);
    if (onSuccessSubmit) {
      onSuccessSubmit(newLead);
    }
  };

  const handleResetAndClose = () => {
    setSubmittedLead(null);
    setStep(1);
    setSistemaOperacional('');
    setFotoFachada('');
    setFotoFachadaExtra1('');
    setFotoFachadaExtra2('');
    setFotoInterna('');
    setFotoInternaExtra1('');
    setFotoInternaExtra2('');
    setPhotoError('');
    setSubmitError(null);
    setErrors({});
    onClose();
  };

  const renderOptionalPhotoBox = (
    slot: PhotoSlotKey,
    value: string,
    label: string,
    accent: 'blue' | 'green'
  ) => {
    const isBusy = compressingSlot === slot;
    return (
      <div className="bg-white border border-[#cbd5e1] rounded-xl p-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-semibold text-[#475569]">{label}</span>
          {value && (
            <span className="text-[10px] font-semibold text-[#00a650] bg-[#e6f7ee] px-1.5 py-0.5 rounded-full">
              OK ✓
            </span>
          )}
        </div>

        {value ? (
          <div className="relative rounded-lg overflow-hidden border border-[#e2e8f0] bg-gray-50 group">
            <img src={value} alt={label} className="w-full h-24 object-cover rounded-lg" />
            <div className="absolute inset-0 bg-black/45 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRefs.current[slot]?.click()}
                className="px-2 py-1 bg-white text-[11px] font-bold text-gray-800 rounded-md shadow hover:bg-gray-100 cursor-pointer"
              >
                Trocar
              </button>
              <button
                type="button"
                onClick={() => setPhotoValue(slot, '')}
                className="p-1 bg-[#ee3333] text-white rounded-md shadow hover:bg-red-700 cursor-pointer"
                title="Remover foto"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRefs.current[slot]?.click()}
            disabled={isBusy}
            className={`w-full border border-dashed rounded-lg py-3 px-2 text-center transition-colors flex flex-col items-center justify-center gap-1 cursor-pointer disabled:opacity-60 ${
              accent === 'blue'
                ? 'border-[#93c5fd] hover:border-[#3483fa] bg-[#f8fafc] hover:bg-[#eff6ff] text-[#3483fa]'
                : 'border-[#86efac] hover:border-[#00a650] bg-[#f8fafc] hover:bg-[#f0fdf4] text-[#00a650]'
            }`}
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span className="text-[11px] font-bold">Adicionar foto</span>
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  const progressWidth = step === 1 ? '33%' : step === 2 ? '66%' : '100%';
  const stepTitle =
    step === 1
      ? 'Passo 1 de 3: Dados e Celular'
      : step === 2
      ? 'Passo 2 de 3: Fotos do Local'
      : 'Passo 3 de 3: Endereço e Acesso';

  const submittedExternasCount = submittedLead
    ? [
        submittedLead.fotoFachada,
        submittedLead.fotoFachadaExtra1,
        submittedLead.fotoFachadaExtra2,
      ].filter(Boolean).length
    : 0;
  const submittedInternasCount = submittedLead
    ? [
        submittedLead.fotoInterna,
        submittedLead.fotoInternaExtra1,
        submittedLead.fotoInternaExtra2,
      ].filter(Boolean).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modalTitle"
    >
      <div className="relative w-full max-w-[540px] max-h-[92dvh] sm:max-h-[88vh] bg-white rounded-2xl flex flex-col overflow-hidden shadow-2xl my-auto">
        {/* Sticky Top Header */}
        <div className="bg-[#3483fa] pt-5 pb-3.5 px-5 text-center text-white shrink-0 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-white/25 hover:bg-white/40 border border-white/40 text-white grid place-items-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <h2 id="modalTitle" className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
            Cadastre seu ponto
          </h2>
          <p className="text-xs text-white/90 mt-0.5">
            Preencha as 3 etapas e entraremos em contato pelo WhatsApp em até 48h.
          </p>
        </div>

        {/* Scrollable Modal Body */}
        <div
          ref={modalContentRef}
          className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1 touch-pan-y"
        >
          {!submittedLead ? (
            <div>
              {/* Progress Bar */}
              <div className="h-1.5 bg-[#e0e0e0] rounded-full mb-3 overflow-hidden">
                <div
                  className="h-full bg-[#3483fa] transition-all duration-300"
                  style={{ width: progressWidth }}
                />
              </div>

              {/* 3-Step Indicator */}
              <div className="flex items-center justify-center gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => step > 1 && setStep(1)}
                  className={`w-6 h-6 rounded-full text-xs font-bold grid place-items-center transition-colors ${
                    step === 1
                      ? 'bg-[#3483fa] text-white'
                      : 'bg-[#00a650] text-white cursor-pointer'
                  }`}
                >
                  {step > 1 ? <Check className="w-3.5 h-3.5" /> : '1'}
                </button>
                <span className="h-[2px] w-4 bg-[#d0d0d0]" />
                <button
                  type="button"
                  onClick={() => {
                    if (step === 3) setStep(2);
                  }}
                  className={`w-6 h-6 rounded-full text-xs font-bold grid place-items-center transition-colors ${
                    step === 2
                      ? 'bg-[#3483fa] text-white'
                      : step > 2
                      ? 'bg-[#00a650] text-white cursor-pointer'
                      : 'bg-[#e0e0e0] text-[#999999]'
                  }`}
                >
                  {step > 2 ? <Check className="w-3.5 h-3.5" /> : '2'}
                </button>
                <span className="h-[2px] w-4 bg-[#d0d0d0]" />
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold grid place-items-center transition-colors ${
                    step === 3 ? 'bg-[#3483fa] text-white' : 'bg-[#e0e0e0] text-[#999999]'
                  }`}
                >
                  3
                </span>
                <span className="text-xs text-[#555555] font-semibold ml-1.5">{stepTitle}</span>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                {/* STEP 1: DADOS E SISTEMA OPERACIONAL */}
                {step === 1 && (
                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#333333] mb-1">
                        Nome do Responsável <span className="text-[#ee3333]">*</span>
                      </label>
                      <input
                        type="text"
                        name="nome_responsavel"
                        value={nomeResponsavel}
                        onChange={(e) => {
                          setNomeResponsavel(e.target.value);
                          if (errors.nomeResponsavel)
                            setErrors((prev) => ({ ...prev, nomeResponsavel: '' }));
                        }}
                        placeholder="Seu nome completo"
                        className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base text-[#333333] outline-none transition-all ${
                          errors.nomeResponsavel
                            ? 'border-[#ee3333] bg-[#fff5f5]'
                            : 'border-[#e0e0e0] focus:border-[#3483fa]'
                        }`}
                      />
                      {errors.nomeResponsavel && (
                        <p className="mt-1 text-xs text-[#ee3333] flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.nomeResponsavel}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-[#333333]">
                          {isCnpj ? 'CNPJ' : 'CPF'} <span className="text-[#ee3333]">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={toggleDocType}
                          className="text-xs font-semibold text-[#3483fa] hover:underline cursor-pointer"
                        >
                          {isCnpj ? 'Cadastrar com CPF' : 'Cadastrar com CNPJ'}
                        </button>
                      </div>
                      <input
                        type="text"
                        name="cnpj"
                        inputMode="numeric"
                        value={documento}
                        onChange={(e) => handleDocChange(e.target.value)}
                        placeholder={isCnpj ? '00.000.000/0000-00' : '000.000.000-00'}
                        className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base font-mono-num text-[#333333] outline-none transition-all ${
                          errors.documento
                            ? 'border-[#ee3333] bg-[#fff5f5]'
                            : 'border-[#e0e0e0] focus:border-[#3483fa]'
                        }`}
                      />
                      {errors.documento && (
                        <p className="mt-1 text-xs text-[#ee3333] flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.documento}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          Telefone / WhatsApp <span className="text-[#ee3333]">*</span>
                        </label>
                        <input
                          type="tel"
                          name="telefone"
                          inputMode="tel"
                          value={telefone}
                          onChange={(e) => handleTelChange(e.target.value)}
                          placeholder="(11) 99999-9999"
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base font-mono-num text-[#333333] outline-none transition-all ${
                            errors.telefone
                              ? 'border-[#ee3333] bg-[#fff5f5]'
                              : 'border-[#e0e0e0] focus:border-[#3483fa]'
                          }`}
                        />
                        {errors.telefone && (
                          <p className="mt-1 text-xs text-[#ee3333] flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {errors.telefone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          Tipo de Comércio
                        </label>
                        <select
                          value={segmento}
                          onChange={(e) => setSegmento(e.target.value)}
                          className="w-full px-3.5 py-2.5 border-2 border-[#e0e0e0] rounded-xl text-sm sm:text-base text-[#333333] bg-white outline-none focus:border-[#3483fa] transition-all"
                        >
                          <option value="Comércio Varejista / Loja">Varejo / Loja de Rua</option>
                          <option value="Mercadinho / Padaria">Mercadinho / Padaria</option>
                          <option value="Papelaria / Informática">Papelaria / Assistência</option>
                          <option value="Farmácia / Perfumaria">Farmácia / Perfumaria</option>
                          <option value="Pet Shop / Agro">Pet Shop / Rações</option>
                          <option value="Outro Estabelecimento">Outro Comércio</option>
                        </select>
                      </div>
                    </div>

                    {/* Sistema Operacional do Celular */}
                    <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-xl p-3.5">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#1e293b] mb-2">
                        <Smartphone className="w-4 h-4 text-[#3483fa]" />
                        Qual o sistema operacional do seu celular?{' '}
                        <span className="text-[#ee3333]">*</span>
                      </label>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSistemaOperacional('Android');
                            setErrors((prev) => ({ ...prev, sistemaOperacional: '' }));
                          }}
                          className={`py-2.5 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            sistemaOperacional === 'Android'
                              ? 'border-[#00a650] bg-[#e6f7ee] text-[#006e33]'
                              : 'border-[#e0e0e0] bg-white text-[#444444] hover:border-[#3483fa]'
                          }`}
                        >
                          <span>Android</span>
                          {sistemaOperacional === 'Android' && (
                            <Check className="w-4 h-4 text-[#00a650]" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSistemaOperacional('iOS');
                            setErrors((prev) => ({
                              ...prev,
                              sistemaOperacional:
                                'Sistema operacional indisponível no momento. Lançaremos em breve!',
                            }));
                          }}
                          className={`py-2.5 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                            sistemaOperacional === 'iOS'
                              ? 'border-[#ee3333] bg-[#fff5f5] text-[#c52222]'
                              : 'border-[#e0e0e0] bg-white text-[#444444] hover:border-[#3483fa]'
                          }`}
                        >
                          <span>iOS (iPhone)</span>
                        </button>
                      </div>

                      {sistemaOperacional === 'Android' && (
                        <p className="mt-2 text-xs font-semibold text-[#00a650] flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          Sistema Android compatível — você pode prosseguir normalmente.
                        </p>
                      )}

                      {sistemaOperacional === 'iOS' && (
                        <div className="mt-2.5 p-3 rounded-xl bg-[#fff5f5] border border-[#feb2b2] text-xs text-[#b91c1c] font-semibold flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#ee3333]" />
                          <div>
                            <p className="font-bold">Sistema operacional indisponível</p>
                            <p className="font-normal mt-0.5">
                              No momento o aplicativo de coletas funciona apenas em{' '}
                              <strong>Android</strong>. A versão para iOS (iPhone) está
                              indisponível e <strong>lançaremos em breve</strong>!
                            </p>
                          </div>
                        </div>
                      )}

                      {errors.sistemaOperacional && sistemaOperacional !== 'iOS' && (
                        <p className="mt-2 text-xs text-[#ee3333] flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.sistemaOperacional}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextToStep2}
                      className="w-full py-3.5 mt-1 bg-gradient-to-br from-[#00a650] to-[#008f45] hover:from-[#009648] hover:to-[#007a3b] text-white font-extrabold text-[15px] uppercase tracking-wider rounded-xl shadow-[0_4px_14px_rgba(0,166,80,0.3)] transition-all cursor-pointer"
                    >
                      Continuar para Fotos
                    </button>
                  </div>
                )}

                {/* STEP 2: FOTOS OBRIGATÓRIAS (1 EXTERNA + 1 INTERNA) + EXTRAS OPCIONAIS */}
                {step === 2 && (
                  <div className="space-y-4">
                    {/* Rule Notice */}
                    <div className="bg-[#fff9db] border border-[#fde047] rounded-xl p-3 text-xs text-[#713f12]">
                      <p className="font-extrabold flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-[#ca8a04] shrink-0" />
                        Fotos Obrigatórias para Avançar no Cadastro
                      </p>
                      <p className="mt-0.5 leading-relaxed">
                        Envie pelo menos <strong>1 foto externa (fachada/fora)</strong> e{' '}
                        <strong>1 foto interna (espaço dentro)</strong>. Se desejar, você também
                        pode enviar fotos extras opcionais logo abaixo para agilizar a aprovação.
                      </p>
                    </div>

                    {/* Hidden File Inputs for all 6 photo slots (works seamlessly on Desktop & Mobile) */}
                    {(
                      [
                        'fotoFachada',
                        'fotoFachadaExtra1',
                        'fotoFachadaExtra2',
                        'fotoInterna',
                        'fotoInternaExtra1',
                        'fotoInternaExtra2',
                      ] as PhotoSlotKey[]
                    ).map((slotKey) => (
                      <input
                        key={slotKey}
                        ref={(el) => {
                          fileInputRefs.current[slotKey] = el;
                        }}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handlePhotoSelect(slotKey, e)}
                        className="hidden"
                      />
                    ))}

                    {/* EXTERNAL PHOTOS SECTION */}
                    <div className="bg-[#f0f7ff] border border-[#bee3f8] rounded-xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-extrabold text-[#1e3a8a] flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#3483fa]"></span>
                          Fotos Externas (Fachada / Fora)
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#1e40af] border border-[#bfdbfe]">
                          1 obrigatória
                        </span>
                      </div>

                      {/* Required Main External Photo */}
                      <div
                        className={`bg-white border rounded-xl p-3 ${
                          errors.fotoFachada ? 'border-[#ee3333] bg-[#fff5f5]' : 'border-[#cbd5e1]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-[#1e293b]">
                            Foto Externa Principal <span className="text-[#ee3333]">*</span>
                          </span>
                          {fotoFachada && (
                            <span className="text-[10px] font-semibold text-[#00a650] bg-[#e6f7ee] px-2 py-0.5 rounded-full">
                              Obrigatória enviada ✓
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748b] mb-2">
                          Frente do estabelecimento, entrada e calçada/rua.
                        </p>

                        {fotoFachada ? (
                          <div className="relative rounded-lg overflow-hidden border border-[#e2e8f0] bg-gray-50 group">
                            <img
                              src={fotoFachada}
                              alt="Foto Externa Principal"
                              className="w-full h-36 object-cover rounded-lg"
                            />
                            <div className="absolute inset-0 bg-black/45 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRefs.current.fotoFachada?.click()}
                                className="px-3 py-1.5 bg-white text-xs font-bold text-gray-800 rounded-lg shadow hover:bg-gray-100 cursor-pointer"
                              >
                                Trocar foto
                              </button>
                              <button
                                type="button"
                                onClick={() => setFotoFachada('')}
                                className="p-1.5 bg-[#ee3333] text-white rounded-lg shadow hover:bg-red-700 cursor-pointer"
                                title="Remover foto"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current.fotoFachada?.click()}
                            disabled={compressingSlot === 'fotoFachada'}
                            className="w-full border-2 border-dashed border-[#93c5fd] hover:border-[#3483fa] bg-[#f8fafc] hover:bg-[#eff6ff] text-[#3483fa] rounded-lg p-4 text-center transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {compressingSlot === 'fotoFachada' ? (
                              <>
                                <Loader2 className="w-5 h-5 animate-spin text-[#3483fa]" />
                                <span className="text-xs font-medium text-gray-600">
                                  Otimizando foto...
                                </span>
                              </>
                            ) : (
                              <>
                                <Camera className="w-6 h-6 text-[#3483fa]" />
                                <span className="text-xs font-bold text-[#1e40af]">
                                  Tirar Foto ou Escolher Imagem de Fora
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  Obrigatório para prosseguir
                                </span>
                              </>
                            )}
                          </button>
                        )}
                        {errors.fotoFachada && (
                          <p className="mt-1.5 text-xs text-[#ee3333] font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {errors.fotoFachada}
                          </p>
                        )}
                      </div>

                      {/* Optional Extra External Photos */}
                      <div>
                        <p className="text-[11px] font-semibold text-[#475569] mb-2">
                          Mais fotos externas (opcional):
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          {renderOptionalPhotoBox(
                            'fotoFachadaExtra1',
                            fotoFachadaExtra1,
                            'Externa Extra 1',
                            'blue'
                          )}
                          {renderOptionalPhotoBox(
                            'fotoFachadaExtra2',
                            fotoFachadaExtra2,
                            'Externa Extra 2',
                            'blue'
                          )}
                        </div>
                      </div>
                    </div>

                    {/* INTERNAL PHOTOS SECTION */}
                    <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-extrabold text-[#166534] flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#00a650]"></span>
                          Fotos Internas (Espaço Dentro)
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#166534] border border-[#bbf7d0]">
                          1 obrigatória
                        </span>
                      </div>

                      {/* Required Main Internal Photo */}
                      <div
                        className={`bg-white border rounded-xl p-3 ${
                          errors.fotoInterna ? 'border-[#ee3333] bg-[#fff5f5]' : 'border-[#cbd5e1]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-[#1e293b]">
                            Foto Interna Principal <span className="text-[#ee3333]">*</span>
                          </span>
                          {fotoInterna && (
                            <span className="text-[10px] font-semibold text-[#00a650] bg-[#e6f7ee] px-2 py-0.5 rounded-full">
                              Obrigatória enviada ✓
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748b] mb-2">
                          Balcão, prateleiras ou área interna onde os pacotes serão armazenados.
                        </p>

                        {fotoInterna ? (
                          <div className="relative rounded-lg overflow-hidden border border-[#e2e8f0] bg-gray-50 group">
                            <img
                              src={fotoInterna}
                              alt="Foto Interna Principal"
                              className="w-full h-36 object-cover rounded-lg"
                            />
                            <div className="absolute inset-0 bg-black/45 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => fileInputRefs.current.fotoInterna?.click()}
                                className="px-3 py-1.5 bg-white text-xs font-bold text-gray-800 rounded-lg shadow hover:bg-gray-100 cursor-pointer"
                              >
                                Trocar foto
                              </button>
                              <button
                                type="button"
                                onClick={() => setFotoInterna('')}
                                className="p-1.5 bg-[#ee3333] text-white rounded-lg shadow hover:bg-red-700 cursor-pointer"
                                title="Remover foto"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => fileInputRefs.current.fotoInterna?.click()}
                            disabled={compressingSlot === 'fotoInterna'}
                            className="w-full border-2 border-dashed border-[#86efac] hover:border-[#00a650] bg-[#f8fafc] hover:bg-[#f0fdf4] text-[#00a650] rounded-lg p-4 text-center transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {compressingSlot === 'fotoInterna' ? (
                              <>
                                <Loader2 className="w-5 h-5 animate-spin text-[#00a650]" />
                                <span className="text-xs font-medium text-gray-600">
                                  Otimizando foto...
                                </span>
                              </>
                            ) : (
                              <>
                                <ImageIcon className="w-6 h-6 text-[#00a650]" />
                                <span className="text-xs font-bold text-[#166534]">
                                  Tirar Foto ou Escolher Imagem de Dentro
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  Obrigatório para prosseguir
                                </span>
                              </>
                            )}
                          </button>
                        )}
                        {errors.fotoInterna && (
                          <p className="mt-1.5 text-xs text-[#ee3333] font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {errors.fotoInterna}
                          </p>
                        )}
                      </div>

                      {/* Optional Extra Internal Photos */}
                      <div>
                        <p className="text-[11px] font-semibold text-[#166534] mb-2">
                          Mais fotos internas (opcional):
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          {renderOptionalPhotoBox(
                            'fotoInternaExtra1',
                            fotoInternaExtra1,
                            'Interna Extra 1',
                            'green'
                          )}
                          {renderOptionalPhotoBox(
                            'fotoInternaExtra2',
                            fotoInternaExtra2,
                            'Interna Extra 2',
                            'green'
                          )}
                        </div>
                      </div>
                    </div>

                    {(errors.fotos || photoError) && (
                      <div className="p-3 rounded-xl bg-[#fff5f5] border border-[#ffd6d6] text-xs text-[#ee3333] font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{photoError || errors.fotos}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleNextToStep3}
                      disabled={Boolean(compressingSlot)}
                      className="w-full py-3.5 bg-gradient-to-br from-[#00a650] to-[#008f45] hover:from-[#009648] hover:to-[#007a3b] disabled:opacity-60 text-white font-extrabold text-[15px] uppercase tracking-wider rounded-xl shadow-[0_4px_14px_rgba(0,166,80,0.3)] transition-all cursor-pointer"
                    >
                      Avançar para Endereço
                    </button>

                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="w-full py-2.5 bg-transparent text-[#3483fa] border border-[#3483fa] hover:bg-[#3483fa]/5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar
                    </button>
                  </div>
                )}

                {/* STEP 3: ENDEREÇO E CRIAÇÃO DE ACESSO */}
                {step === 3 && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          CEP <span className="text-[#ee3333]">*</span>
                        </label>
                        <input
                          type="text"
                          name="cep"
                          inputMode="numeric"
                          value={cep}
                          onChange={(e) => handleCepChange(e.target.value)}
                          placeholder="00000-000"
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base font-mono-num text-[#333333] outline-none transition-all ${
                            errors.cep
                              ? 'border-[#ee3333] bg-[#fff5f5]'
                              : 'border-[#e0e0e0] focus:border-[#3483fa]'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          Nome da Loja
                        </label>
                        <input
                          type="text"
                          value={nomeEstabelecimento}
                          onChange={(e) => setNomeEstabelecimento(e.target.value)}
                          placeholder="Ex: Papelaria Central"
                          className="w-full px-3.5 py-2.5 border-2 border-[#e0e0e0] rounded-xl text-base text-[#333333] outline-none focus:border-[#3483fa] transition-all"
                        />
                      </div>
                    </div>

                    {cepStatus.type !== 'idle' && (
                      <div
                        className={`text-xs font-medium flex items-center gap-1.5 ${
                          cepStatus.type === 'loading'
                            ? 'text-[#3483fa]'
                            : cepStatus.type === 'success'
                            ? 'text-[#00a650]'
                            : 'text-[#ee3333]'
                        }`}
                      >
                        {cepStatus.type === 'loading' && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        )}
                        <span>{cepStatus.message}</span>
                      </div>
                    )}

                    {errors.cep && (
                      <p className="text-xs text-[#ee3333] flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errors.cep}
                      </p>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-[#333333] mb-1">
                        Endereço do Espaço <span className="text-[#ee3333]">*</span>
                      </label>
                      <textarea
                        name="endereco"
                        rows={2}
                        value={endereco}
                        onChange={(e) => {
                          setEndereco(e.target.value);
                          if (errors.endereco) setErrors((prev) => ({ ...prev, endereco: '' }));
                        }}
                        placeholder="Preenchido automaticamente pelo CEP ou digite aqui"
                        className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base text-[#333333] outline-none transition-all resize-none ${
                          errors.endereco
                            ? 'border-[#ee3333] bg-[#fff5f5]'
                            : 'border-[#e0e0e0] focus:border-[#3483fa]'
                        }`}
                      />
                      {errors.endereco && (
                        <p className="mt-1 text-xs text-[#ee3333] flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.endereco}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          Número / Compl.
                        </label>
                        <input
                          ref={numeroInputRef}
                          type="text"
                          value={numeroComplemento}
                          onChange={(e) => setNumeroComplemento(e.target.value)}
                          placeholder="Ex: 450, Loja B"
                          className="w-full px-3.5 py-2.5 border-2 border-[#e0e0e0] rounded-xl text-base text-[#333333] outline-none focus:border-[#3483fa] transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#333333] mb-1">
                          E-mail (opcional)
                        </label>
                        <input
                          type="email"
                          name="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                          }}
                          placeholder="contato@empresa.com.br"
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-base text-[#333333] outline-none transition-all ${
                            errors.email
                              ? 'border-[#ee3333] bg-[#fff5f5]'
                              : 'border-[#e0e0e0] focus:border-[#3483fa]'
                          }`}
                        />
                        {errors.email && (
                          <p className="mt-1 text-xs text-[#ee3333] flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {errors.email}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Client Login & Password Creation (if not logged in) */}
                    {!session && (
                      <div className="bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-[#333333]">
                          Crie seu Login e Senha para acompanhar a aprovação:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#444444] mb-1">
                              Seu Login / Usuário <span className="text-[#ee3333]">*</span>
                            </label>
                            <div className="relative">
                              <User className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={clientLogin}
                                onChange={(e) => {
                                  setClientLogin(e.target.value);
                                  if (errors.clientLogin)
                                    setErrors((prev) => ({ ...prev, clientLogin: '' }));
                                }}
                                placeholder="Ex: joaoloja10"
                                className={`w-full pl-9 pr-3 py-2.5 border-2 bg-white rounded-xl text-base text-[#333333] outline-none ${
                                  errors.clientLogin
                                    ? 'border-[#ee3333]'
                                    : 'border-[#e0e0e0] focus:border-[#3483fa]'
                                }`}
                              />
                            </div>
                            {errors.clientLogin && (
                              <p className="mt-1 text-[11px] text-[#ee3333]">{errors.clientLogin}</p>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-[#444444] mb-1">
                              Sua Senha <span className="text-[#ee3333]">*</span>
                            </label>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="password"
                                value={clientPassword}
                                onChange={(e) => {
                                  setClientPassword(e.target.value);
                                  if (errors.clientPassword)
                                    setErrors((prev) => ({ ...prev, clientPassword: '' }));
                                }}
                                placeholder="Mínimo 4 dígitos"
                                className={`w-full pl-9 pr-3 py-2.5 border-2 bg-white rounded-xl text-base text-[#333333] outline-none ${
                                  errors.clientPassword
                                    ? 'border-[#ee3333]'
                                    : 'border-[#e0e0e0] focus:border-[#3483fa]'
                                }`}
                              />
                            </div>
                            {errors.clientPassword && (
                              <p className="mt-1 text-[11px] text-[#ee3333]">
                                {errors.clientPassword}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {submitError && (
                      <div className="p-3 rounded-xl bg-[#fff5f5] border border-[#feb2b2] text-xs text-[#b91c1c] font-semibold flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#ee3333]" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3.5 mt-1 bg-gradient-to-br from-[#00a650] to-[#008f45] hover:from-[#009648] hover:to-[#007a3b] disabled:opacity-60 text-white font-extrabold text-[15px] uppercase tracking-wider rounded-xl shadow-[0_4px_14px_rgba(0,166,80,0.3)] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <span>Salvando Cadastro</span>
                          <Loader2 className="w-4 h-4 animate-spin" />
                        </>
                      ) : (
                        'Finalizar Cadastro'
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="w-full py-2.5 bg-transparent text-[#3483fa] border border-[#3483fa] hover:bg-[#3483fa]/5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Voltar para Fotos
                    </button>
                  </div>
                )}
              </form>

              <p className="text-center text-[11px] text-[#888888] mt-3.5 leading-relaxed">
                Ao se cadastrar, você concorda com os termos do programa.
                <br />
                Nenhum valor é cobrado para fazer o cadastro.
              </p>
            </div>
          ) : (
            /* Success Screen */
            <div className="text-center py-4 px-1">
              <div className="w-14 h-14 bg-[#00a650] rounded-full mx-auto mb-4 grid place-items-center shadow-lg shadow-[#00a650]/25">
                <Check className="w-7 h-7 text-white stroke-[3]" />
              </div>

              <h3 className="text-lg font-extrabold text-[#333333] mb-1.5">Cadastro enviado!</h3>
              <p className="text-xs sm:text-sm text-[#666666] max-w-sm mx-auto mb-4">
                Recebemos os dados de <strong>{submittedLead.nomeResponsavel}</strong>. Nossa equipe
                entrará em contato em até <strong>48 horas</strong>.
              </p>

              {/* Protocol Summary Card */}
              <div className="bg-[#f8f9fa] border border-[#e0e0e0] rounded-xl p-3.5 text-left mb-5 space-y-1.5 text-xs text-[#555555]">
                <div className="flex items-center justify-between border-b border-[#e0e0e0] pb-1.5">
                  <span className="font-semibold text-[#333333]">Protocolo</span>
                  <span className="font-mono-num font-bold text-[#3483fa]">
                    {submittedLead.protocol}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <UserCheck className="w-4 h-4 text-[#00a650] shrink-0" />
                  <span className="truncate">
                    {submittedLead.tipoDocumento}:{' '}
                    <strong className="font-mono-num">{submittedLead.documento}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#3483fa] shrink-0" />
                  <span className="truncate">
                    {submittedLead.nomeEstabelecimento} · {submittedLead.telefone}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#00a650] shrink-0" />
                  <span>Sistema informado: {submittedLead.sistemaOperacional || 'Android'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#3483fa] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{submittedLead.endereco}</span>
                </div>
                <div className="flex items-center gap-2 pt-1 border-t border-[#e0e0e0] text-[#00a650]">
                  <Camera className="w-4 h-4 shrink-0" />
                  <span className="font-medium text-[11px]">
                    Fotos anexadas: {submittedExternasCount} externa(s) e {submittedInternasCount}{' '}
                    interna(s)
                  </span>
                </div>
              </div>

              {/* WhatsApp Notification Notice */}
              <div className="mt-3 pt-3 border-t border-[#eeeeee]">
                <div className="bg-[#e6f7ee] border-2 border-[#00a650] rounded-2xl p-4 text-center shadow-sm">
                  <div className="w-12 h-12 bg-[#00a650] text-white rounded-full mx-auto mb-2 flex items-center justify-center shadow-md">
                    <MessageCircle className="w-6 h-6 fill-white" />
                  </div>
                  <h4 className="text-base font-extrabold text-[#006e33] mb-1">
                    Vamos te chamar no WhatsApp!
                  </h4>
                  <p className="text-xs text-[#2d5a3f] leading-relaxed mb-2.5">
                    Nossa equipe de credenciamento entrará em contato diretamente pelo seu WhatsApp
                    no número{' '}
                    <strong className="font-mono-num text-[#006e33] font-bold">
                      {submittedLead.telefone}
                    </strong>{' '}
                    em até <strong>48 horas úteis</strong> para confirmar seus dados, avaliar as
                    fotos e liberar seu Ponto de Coleta.
                  </p>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#00a650] rounded-full text-xs font-bold border border-[#a3e6be]">
                    <span className="w-2 h-2 rounded-full bg-[#00a650] animate-pulse"></span>
                    Fique atento às mensagens no seu WhatsApp
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="mt-4 text-xs font-semibold text-[#3483fa] hover:underline cursor-pointer"
              >
                Voltar para a página inicial
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
