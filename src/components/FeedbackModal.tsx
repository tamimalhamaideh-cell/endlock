import { useEffect, useState } from 'react';
import {
  Bug,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageContext';
import type { LanguageCode } from '@/i18n/translations';
import { getStoredUserEmail, maskUserEmail } from '@/services/aiService';

export interface FeedbackEntry {
  id: string;
  type: 'bug' | 'feature' | 'other';
  message: string;
  email?: string;
  language?: string;
  page?: string;
  createdAt: string;
  resolved: boolean;
}

interface FeedbackCopy {
  buttonLabel: string;
  ownerLockLabel: string;
  modalTitle: string;
  modalSubtitle: string;
  bugLabel: string;
  featureLabel: string;
  otherLabel: string;
  messagePlaceholder: string;
  emailPlaceholder: string;
  sendBtn: string;
  sendingBtn: string;
  sentTitle: string;
  sentDesc: string;
  sendAnother: string;
  ownerTitle: string;
  ownerSubtitle: string;
  pinPlaceholder: string;
  unlockBtn: string;
  clearResolved: string;
  resolveBtn: string;
  reopenBtn: string;
  deleteBtn: string;
  emptyInbox: string;
  closeLabel: string;
}

const FEEDBACK_COPY: Record<LanguageCode, FeedbackCopy> = {
  en: {
    buttonLabel: 'Report Problem / Request',
    ownerLockLabel: 'Owner Inbox',
    modalTitle: 'Report Problem or Request Feature',
    modalSubtitle: 'Help improve Endlock AI. Tell us what broke or what you want next.',
    bugLabel: 'Report Bug',
    featureLabel: 'Feature Request',
    otherLabel: 'Other',
    messagePlaceholder: 'Describe what happened or the feature you would love to see...',
    emailPlaceholder: 'Optional reply email (if you want a follow-up)',
    sendBtn: 'Send Feedback',
    sendingBtn: 'Sending…',
    sentTitle: 'Feedback received — thank you!',
    sentDesc: 'Your note has been saved privately for the Endlock team.',
    sendAnother: 'Send Another',
    ownerTitle: 'Private Owner Inbox',
    ownerSubtitle: 'Enter your Owner PIN to review submitted user reports and requests.',
    pinPlaceholder: 'Enter Owner PIN',
    unlockBtn: 'Unlock Inbox',
    clearResolved: 'Clear Resolved',
    resolveBtn: 'Resolve',
    reopenBtn: 'Reopen',
    deleteBtn: 'Clear',
    emptyInbox: 'No feedback messages yet.',
    closeLabel: 'Close',
  },
  ar: {
    buttonLabel: 'الإبلاغ عن مشكلة / اقتراح',
    ownerLockLabel: 'صندوق المالك',
    modalTitle: 'الإبلاغ عن مشكلة أو طلب ميزة',
    modalSubtitle: 'ساعدنا في تحسين Endlock AI. أخبرنا بما واجهته أو ما تود إضافته.',
    bugLabel: 'مشكلة تقنية',
    featureLabel: 'طلب ميزة',
    otherLabel: 'أخرى',
    messagePlaceholder: 'اشرح المشكلة أو الميزة التي ترغب بإضافتها...',
    emailPlaceholder: 'البريد الإلكتروني (اختياري للرد)',
    sendBtn: 'إرسال الملاحظة',
    sendingBtn: 'جارٍ الإرسال…',
    sentTitle: 'تم استلام رسالتك — شكراً لك!',
    sentDesc: 'تم حفظ ملاحظتك بشكل خاص لفريق Endlock.',
    sendAnother: 'إرسال رسالة أخرى',
    ownerTitle: 'صندوق المالك الخاص',
    ownerSubtitle: 'أدخل رمز المالك لعرض البلاغات والاقتراحات الواردة.',
    pinPlaceholder: 'رمز المالك (PIN)',
    unlockBtn: 'فتح الصندوق',
    clearResolved: 'مسح المكتملة',
    resolveBtn: 'تم الحل',
    reopenBtn: 'إعادة فتح',
    deleteBtn: 'حذف',
    emptyInbox: 'لا توجد رسائل حتى الآن.',
    closeLabel: 'إغلاق',
  },
  es: {
    buttonLabel: 'Reportar Problema / Idea',
    ownerLockLabel: 'Bandeja del Propietario',
    modalTitle: 'Reportar Problema o Pedir Función',
    modalSubtitle: 'Ayúdanos a mejorar Endlock AI. Cuéntanos qué falló o qué quieres ver.',
    bugLabel: 'Error',
    featureLabel: 'Nueva Función',
    otherLabel: 'Otro',
    messagePlaceholder: 'Describe qué ocurrió o qué función te gustaría tener...',
    emailPlaceholder: 'Correo opcional (si deseas respuesta)',
    sendBtn: 'Enviar Comentario',
    sendingBtn: 'Enviando…',
    sentTitle: '¡Comentario recibido, gracias!',
    sentDesc: 'Tu mensaje se guardó de forma privada para el equipo de Endlock.',
    sendAnother: 'Enviar Otro',
    ownerTitle: 'Bandeja Privada del Propietario',
    ownerSubtitle: 'Ingresa tu PIN de propietario para revisar reportes y solicitudes.',
    pinPlaceholder: 'PIN del propietario',
    unlockBtn: 'Desbloquear',
    clearResolved: 'Limpiar Resueltos',
    resolveBtn: 'Resolver',
    reopenBtn: 'Reabrir',
    deleteBtn: 'Eliminar',
    emptyInbox: 'Aún no hay mensajes.',
    closeLabel: 'Cerrar',
  },
  fr: {
    buttonLabel: 'Signaler / Suggérer',
    ownerLockLabel: 'Boîte Propriétaire',
    modalTitle: 'Signaler un Problème ou Suggérer',
    modalSubtitle: 'Aidez-nous à améliorer Endlock AI.',
    bugLabel: 'Bug',
    featureLabel: 'Idée',
    otherLabel: 'Autre',
    messagePlaceholder: 'Décrivez le problème ou la fonctionnalité souhaitée...',
    emailPlaceholder: 'E-mail optionnel pour un suivi',
    sendBtn: 'Envoyer',
    sendingBtn: 'Envoi…',
    sentTitle: 'Merci pour votre retour !',
    sentDesc: 'Votre message a été enregistré pour l’équipe Endlock.',
    sendAnother: 'Envoyer un autre',
    ownerTitle: 'Boîte Privée Propriétaire',
    ownerSubtitle: 'Entrez votre code PIN propriétaire pour consulter les messages.',
    pinPlaceholder: 'Code PIN',
    unlockBtn: 'Déverrouiller',
    clearResolved: 'Effacer résolus',
    resolveBtn: 'Résoudre',
    reopenBtn: 'Rouvrir',
    deleteBtn: 'Effacer',
    emptyInbox: 'Aucun message pour le moment.',
    closeLabel: 'Fermer',
  },
  it: {
    buttonLabel: 'Segnala / Richiedi',
    ownerLockLabel: 'Posta Proprietario',
    modalTitle: 'Segnala Problema o Richiedi Funzione',
    modalSubtitle: 'Aiutaci a migliorare Endlock AI.',
    bugLabel: 'Bug',
    featureLabel: 'Funzione',
    otherLabel: 'Altro',
    messagePlaceholder: 'Descrivi cosa è successo o cosa vorresti vedere...',
    emailPlaceholder: 'Email opzionale per risposta',
    sendBtn: 'Invia Feedback',
    sendingBtn: 'Invio…',
    sentTitle: 'Feedback ricevuto — grazie!',
    sentDesc: 'Il messaggio è stato salvato privatamente per il team Endlock.',
    sendAnother: 'Invia un altro',
    ownerTitle: 'Posta Privata Proprietario',
    ownerSubtitle: 'Inserisci il PIN proprietario per vedere i messaggi.',
    pinPlaceholder: 'PIN proprietario',
    unlockBtn: 'Sblocca',
    clearResolved: 'Pulisci risolti',
    resolveBtn: 'Risolvi',
    reopenBtn: 'Riapri',
    deleteBtn: 'Elimina',
    emptyInbox: 'Nessun messaggio ancora.',
    closeLabel: 'Chiudi',
  },
  ru: {
    buttonLabel: 'Сообщить о проблеме / Идея',
    ownerLockLabel: 'Входящие владельца',
    modalTitle: 'Сообщить о проблеме или предложить идею',
    modalSubtitle: 'Помогите улучшить Endlock AI.',
    bugLabel: 'Ошибка',
    featureLabel: 'Идея',
    otherLabel: 'Другое',
    messagePlaceholder: 'Опишите проблему или желаемую функцию...',
    emailPlaceholder: 'Email для ответа (необязательно)',
    sendBtn: 'Отправить',
    sendingBtn: 'Отправка…',
    sentTitle: 'Отзыв отправлен — спасибо!',
    sentDesc: 'Сообщение сохранено для команды Endlock.',
    sendAnother: 'Отправить ещё',
    ownerTitle: 'Личная почта владельца',
    ownerSubtitle: 'Введите PIN владельца для просмотра обращений.',
    pinPlaceholder: 'PIN владельца',
    unlockBtn: 'Открыть',
    clearResolved: 'Удалить решённые',
    resolveBtn: 'Решено',
    reopenBtn: 'Открыть',
    deleteBtn: 'Удалить',
    emptyInbox: 'Пока нет сообщений.',
    closeLabel: 'Закрыть',
  },
  'pt-BR': {
    buttonLabel: 'Reportar Problema / Ideia',
    ownerLockLabel: 'Caixa do Dono',
    modalTitle: 'Reportar Problema ou Pedir Recurso',
    modalSubtitle: 'Ajude a melhorar o Endlock AI.',
    bugLabel: 'Erro',
    featureLabel: 'Recurso',
    otherLabel: 'Outro',
    messagePlaceholder: 'Descreva o que aconteceu ou o que gostaria de ver...',
    emailPlaceholder: 'E-mail opcional para resposta',
    sendBtn: 'Enviar Feedback',
    sendingBtn: 'Enviando…',
    sentTitle: 'Feedback recebido — obrigado!',
    sentDesc: 'Sua mensagem foi salva com privacidade para a equipe Endlock.',
    sendAnother: 'Enviar Outro',
    ownerTitle: 'Caixa Privada do Proprietário',
    ownerSubtitle: 'Digite seu PIN de proprietário para ver as mensagens.',
    pinPlaceholder: 'PIN do proprietário',
    unlockBtn: 'Desbloquear',
    clearResolved: 'Limpar Resolvidos',
    resolveBtn: 'Resolver',
    reopenBtn: 'Reabrir',
    deleteBtn: 'Limpar',
    emptyInbox: 'Nenhuma mensagem ainda.',
    closeLabel: 'Fechar',
  },
  ja: {
    buttonLabel: '不具合報告・ご要望',
    ownerLockLabel: 'オーナー受信箱',
    modalTitle: '不具合の報告・機能リクエスト',
    modalSubtitle: 'Endlock AIの改善にご協力ください。',
    bugLabel: '不具合',
    featureLabel: '機能要望',
    otherLabel: 'その他',
    messagePlaceholder: '発生した問題や追加してほしい機能をご記入ください...',
    emailPlaceholder: '返信先メール（任意）',
    sendBtn: '送信する',
    sendingBtn: '送信中…',
    sentTitle: '送信完了しました！ありがとうございます。',
    sentDesc: 'メッセージはEndlockチーム向けに保存されました。',
    sendAnother: '続けて送信',
    ownerTitle: 'オーナー専用受信箱',
    ownerSubtitle: '受信メッセージを確認するにはオーナーPINを入力してください。',
    pinPlaceholder: 'オーナーPIN',
    unlockBtn: 'ロック解除',
    clearResolved: '解決済みを削除',
    resolveBtn: '解決済み',
    reopenBtn: '再開',
    deleteBtn: '削除',
    emptyInbox: 'メッセージはまだありません。',
    closeLabel: '閉じる',
  },
  zh: {
    buttonLabel: '反馈问题 / 功能建议',
    ownerLockLabel: '管理员收件箱',
    modalTitle: '反馈问题或提交功能建议',
    modalSubtitle: '帮助我们不断改进 Endlock AI。',
    bugLabel: '问题反馈',
    featureLabel: '功能建议',
    otherLabel: '其他',
    messagePlaceholder: '请描述您遇到的问题或希望新增的功能...',
    emailPlaceholder: '回复邮箱（可选）',
    sendBtn: '提交反馈',
    sendingBtn: '提交中…',
    sentTitle: '已收到您的反馈，非常感谢！',
    sentDesc: '您的反馈已安全保存给 Endlock 团队。',
    sendAnother: '继续提交',
    ownerTitle: '私有管理员收件箱',
    ownerSubtitle: '输入管理员 PIN 查看用户提交的反馈与建议。',
    pinPlaceholder: '输入管理员 PIN',
    unlockBtn: '解锁查看',
    clearResolved: '清理已处理',
    resolveBtn: '标记已处理',
    reopenBtn: '重新打开',
    deleteBtn: '删除',
    emptyInbox: '暂无用户反馈。',
    closeLabel: '关闭',
  },
  de: {
    buttonLabel: 'Problem / Wunsch melden',
    ownerLockLabel: 'Inhaber-Postfach',
    modalTitle: 'Problem melden oder Funktion wünschen',
    modalSubtitle: 'Hilf uns, Endlock AI noch besser zu machen.',
    bugLabel: 'Fehler',
    featureLabel: 'Wunsch',
    otherLabel: 'Sonstiges',
    messagePlaceholder: 'Beschreibe kurz das Problem oder deine Idee...',
    emailPlaceholder: 'Optionale E-Mail für Rückfragen',
    sendBtn: 'Feedback senden',
    sendingBtn: 'Wird gesendet…',
    sentTitle: 'Feedback erhalten — vielen Dank!',
    sentDesc: 'Deine Nachricht wurde privat für das Endlock-Team gespeichert.',
    sendAnother: 'Weiteres senden',
    ownerTitle: 'Privates Inhaber-Postfach',
    ownerSubtitle: 'Gib deine Inhaber-PIN ein, um Meldungen einzusehen.',
    pinPlaceholder: 'Inhaber-PIN',
    unlockBtn: 'Entsperren',
    clearResolved: 'Erledigte löschen',
    resolveBtn: 'Erledigt',
    reopenBtn: 'Öffnen',
    deleteBtn: 'Löschen',
    emptyInbox: 'Noch keine Meldungen.',
    closeLabel: 'Schließen',
  },
  nl: {
    buttonLabel: 'Probleem / Verzoek melden',
    ownerLockLabel: 'Eigenaar Postvak',
    modalTitle: 'Meld een probleem of vraag een functie aan',
    modalSubtitle: 'Help ons Endlock AI te verbeteren.',
    bugLabel: 'Bug',
    featureLabel: 'Functie',
    otherLabel: 'Anders',
    messagePlaceholder: 'Beschrijf wat er misging of wat je graag wilt zien...',
    emailPlaceholder: 'Optioneel e-mailadres voor reactie',
    sendBtn: 'Versturen',
    sendingBtn: 'Bezig…',
    sentTitle: 'Bedankt voor je feedback!',
    sentDesc: 'Je bericht is veilig opgeslagen voor het Endlock-team.',
    sendAnother: 'Nog een sturen',
    ownerTitle: 'Privé Postvak Eigenaar',
    ownerSubtitle: 'Voer je eigenaars-PIN in om meldingen te bekijken.',
    pinPlaceholder: 'Eigenaars-PIN',
    unlockBtn: 'Ontgrendelen',
    clearResolved: 'Opgeruimde wissen',
    resolveBtn: 'Opgelost',
    reopenBtn: 'Heropenen',
    deleteBtn: 'Wissen',
    emptyInbox: 'Nog geen berichten.',
    closeLabel: 'Sluiten',
  },
};

export function getFeedbackUiLabels(language: LanguageCode): FeedbackCopy {
  return FEEDBACK_COPY[language] ?? FEEDBACK_COPY.en;
}

interface FeedbackModalProps {
  open: boolean;
  initialTab?: 'submit' | 'inbox';
  onClose: () => void;
  currentPage?: string;
}

export function FeedbackModal({
  open,
  initialTab = 'submit',
  onClose,
  currentPage = 'workspace',
}: FeedbackModalProps) {
  const { language } = useLanguage();
  const copy = getFeedbackUiLabels(language);

  const [tab, setTab] = useState<'submit' | 'inbox'>(initialTab);
  const [type, setType] = useState<'bug' | 'feature' | 'other'>('bug');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedOk, setSubmittedOk] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [verifiedPin, setVerifiedPin] = useState('');
  const [inboxItems, setInboxItems] = useState<FeedbackEntry[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [setupRequired, setSetupRequired] = useState(false);
  const [lockedNoSecret, setLockedNoSecret] = useState(false);
  const [setupPinInput, setSetupPinInput] = useState('');
  const [showSetupPin, setShowSetupPin] = useState(false);
  const [showUnlockPin, setShowUnlockPin] = useState(false);

  const maskedStoredEmail = maskUserEmail(getStoredUserEmail());

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setSubmitError('');
    setSubmittedOk(false);
    setInboxError('');
    setSetupRequired(false);
    setLockedNoSecret(false);
    setSetupPinInput('');
    setEmail('');
  }, [open, initialTab]);

  if (!open) return null;

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setSubmitError('Please write at least a few words.');
      return;
    }

    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          message: trimmed,
          email: email.trim() || undefined,
          language,
          page: currentPage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not submit feedback right now.');
      }
      setMessage('');
      setSubmittedOk(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to send feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadInboxWithPin = async (pinToUse: string) => {
    const cleanPin = pinToUse.trim();
    if (!cleanPin) {
      setInboxError('Please enter the Owner PIN.');
      return;
    }
    setInboxError('');
    setInboxLoading(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'x-admin-pin': cleanPin,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: FeedbackEntry[];
        setupRequired?: boolean;
        lockedNoSecret?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setVerifiedPin('');
        setInboxItems([]);
        if (data.lockedNoSecret) {
          setLockedNoSecret(true);
          setSetupRequired(false);
        } else if (data.setupRequired) {
          setSetupRequired(true);
        }
        throw new Error(data.error || 'Invalid owner PIN.');
      }
      setSetupRequired(false);
      setLockedNoSecret(false);
      setVerifiedPin(cleanPin);
      setInboxItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Could not unlock Owner Inbox.');
    } finally {
      setInboxLoading(false);
    }
  };

  const handleSetupOwnerPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = setupPinInput.trim();
    if (cleanPin.length < 4) {
      setInboxError('Choose an Owner PIN with at least 4 characters.');
      return;
    }
    setInboxError('');
    setInboxLoading(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup-pin', pin: cleanPin }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: FeedbackEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not configure Owner PIN.');
      }
      setSetupRequired(false);
      setSetupPinInput('');
      setVerifiedPin(cleanPin);
      setInboxItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Could not set Owner PIN.');
    } finally {
      setInboxLoading(false);
    }
  };

  const handleUnlockInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadInboxWithPin(pinInput);
  };

  const handleInboxAction = async (
    action: 'resolve' | 'delete' | 'clear-resolved',
    id?: string
  ) => {
    if (!verifiedPin) return;
    setInboxLoading(true);
    setInboxError('');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          id,
          pin: verifiedPin,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: FeedbackEntry[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not update inbox.');
      }
      setInboxItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setInboxLoading(false);
    }
  };

  const handleLockInbox = () => {
    setVerifiedPin('');
    setPinInput('');
    setInboxItems([]);
    setInboxError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl shadow-indigo-500/15 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label={copy.closeLabel}
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="mb-4 flex items-center justify-between gap-3 pr-8">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                tab === 'inbox'
                  ? 'bg-slate-900'
                  : 'bg-gradient-to-br from-indigo-600 to-violet-600'
              }`}
            >
              {tab === 'inbox' ? <Lock size={16} /> : <MessageSquarePlus size={16} />}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {tab === 'inbox' ? copy.ownerTitle : copy.modalTitle}
              </h2>
              <p className="text-[11px] text-slate-500">
                {tab === 'inbox' ? copy.ownerSubtitle : copy.modalSubtitle}
              </p>
            </div>
          </div>

          {tab === 'inbox' && (
            <button
              type="button"
              onClick={() => setTab('submit')}
              title={copy.buttonLabel}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800"
            >
              <MessageSquarePlus size={14} />
            </button>
          )}
        </div>

        {tab === 'submit' ? (
          submittedOk ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
              <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-600" />
              <p className="text-sm font-bold text-emerald-900">{copy.sentTitle}</p>
              <p className="mt-1 text-xs text-emerald-700">{copy.sentDesc}</p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubmittedOk(false)}
                  className="rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                >
                  {copy.sendAnother}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  {copy.closeLabel}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitFeedback} className="space-y-3.5">
              {/* Type tabs */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setType('bug')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    type === 'bug'
                      ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-2xs'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Bug size={13} />
                  <span>{copy.bugLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setType('feature')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    type === 'feature'
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700 shadow-2xs'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-white'
                  }`}
                >
                  <Lightbulb size={13} />
                  <span>{copy.featureLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setType('other')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                    type === 'other'
                      ? 'border-slate-400 bg-slate-100 text-slate-800 shadow-2xs'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-white'
                  }`}
                >
                  <span>{copy.otherLabel}</span>
                </button>
              </div>

              <textarea
                value={message}
                onChange={e => {
                  setMessage(e.target.value);
                  if (submitError) setSubmitError('');
                }}
                rows={4}
                placeholder={copy.messagePlaceholder}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />

              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder={
                  maskedStoredEmail
                    ? `${copy.emailPlaceholder} (${maskedStoredEmail})`
                    : copy.emailPlaceholder
                }
                autoComplete="off"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />

              {submitError && (
                <p className="text-xs font-medium text-red-600">{submitError}</p>
              )}

              <button
                type="submit"
                disabled={submitting || message.trim().length < 3}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 transition-all hover:brightness-110 disabled:opacity-45"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                <span>{submitting ? copy.sendingBtn : copy.sendBtn}</span>
              </button>
            </form>
          )
        ) : !verifiedPin ? (
          lockedNoSecret ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
              <div className="flex items-start gap-2.5">
                <Lock size={16} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <p className="text-xs font-bold text-amber-950">Owner Inbox Locked</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-amber-900">
                    {inboxError ||
                      'Configure ADMIN_PIN in Cloudflare Worker Secrets (or bind ENDLOCK_KV) to unlock user reports privately.'}
                  </p>
                </div>
              </div>
            </div>
          ) : setupRequired ? (
            <form onSubmit={handleSetupOwnerPin} className="space-y-3">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                <p className="text-xs font-bold text-slate-900">Set First-Run Owner PIN</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                  No <code className="font-mono text-indigo-800">ADMIN_PIN</code> secret is set on the server yet. Create an Owner PIN once (stored salted &amp; hashed in durable storage) or configure <code className="font-mono text-indigo-800">ADMIN_PIN</code> in Worker Secrets.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showSetupPin ? 'text' : 'password'}
                      inputMode="numeric"
                      value={setupPinInput}
                      onChange={e => {
                        setSetupPinInput(e.target.value);
                        if (inboxError) setInboxError('');
                      }}
                      placeholder="Choose PIN (4+ chars)"
                      autoFocus
                      autoComplete="off"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPin(v => !v)}
                      title={showSetupPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showSetupPin ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={inboxLoading || setupPinInput.trim().length < 4}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-45"
                  >
                    {inboxLoading ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
                    <span>Save PIN</span>
                  </button>
                </div>
                {inboxError && (
                  <p className="mt-2 text-xs font-medium text-red-600">{inboxError}</p>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleUnlockInbox} className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showUnlockPin ? 'text' : 'password'}
                      inputMode="numeric"
                      value={pinInput}
                      onChange={e => {
                        setPinInput(e.target.value);
                        if (inboxError) setInboxError('');
                      }}
                      placeholder={copy.pinPlaceholder}
                      autoFocus
                      autoComplete="off"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowUnlockPin(v => !v)}
                      title={showUnlockPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showUnlockPin ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={inboxLoading || !pinInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-45"
                  >
                    {inboxLoading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Unlock size={13} />
                    )}
                    <span>{copy.unlockBtn}</span>
                  </button>
                </div>
                {inboxError && (
                  <p className="mt-2 text-xs font-medium text-red-600">{inboxError}</p>
                )}
              </div>
            </form>
          )
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                <ShieldCheck size={14} />
                <span>{inboxItems.length} item(s)</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => loadInboxWithPin(verifiedPin)}
                  disabled={inboxLoading}
                  title="Refresh"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw size={11} className={inboxLoading ? 'animate-spin' : ''} />
                </button>
                {inboxItems.some(i => i.resolved) && (
                  <button
                    type="button"
                    onClick={() => handleInboxAction('clear-resolved')}
                    disabled={inboxLoading}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copy.clearResolved}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLockInbox}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Lock size={11} />
                </button>
              </div>
            </div>

            {inboxError && <p className="text-xs font-medium text-red-600">{inboxError}</p>}

            {inboxItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                {copy.emptyInbox}
              </div>
            ) : (
              <div className="max-h-[48vh] space-y-2 overflow-y-auto pr-1">
                {inboxItems.map(item => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      item.resolved
                        ? 'border-slate-200 bg-slate-50/70 opacity-70'
                        : 'border-slate-200 bg-white shadow-2xs'
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.type === 'bug'
                              ? 'bg-rose-100 text-rose-700'
                              : item.type === 'feature'
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {item.type}
                        </span>
                        {item.language && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {item.language}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleInboxAction('resolve', item.id)}
                          disabled={inboxLoading}
                          className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                            item.resolved
                              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {item.resolved ? copy.reopenBtn : copy.resolveBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInboxAction('delete', item.id)}
                          disabled={inboxLoading}
                          title={copy.deleteBtn}
                          className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    <p
                      className={`whitespace-pre-wrap text-xs leading-relaxed text-slate-800 ${
                        item.resolved ? 'line-through' : ''
                      }`}
                    >
                      {item.message}
                    </p>
                    {(item.email || item.page) && (
                      <p className="mt-1.5 text-[10.5px] text-slate-500">
                        {item.email ? `From: ${maskUserEmail(item.email) || '[email]'}` : ''}
                        {item.email && item.page ? ' • ' : ''}
                        {item.page ? `Area: ${item.page}` : ''}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
