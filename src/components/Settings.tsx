'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Save, Upload, Key, Cpu, Shield, Globe, Terminal, Info, Brain, Download, RefreshCw, ExternalLink, FileCode2, Eye, EyeOff, CheckCircle2, FolderKey, Copy, Check } from 'lucide-react';

interface SettingsProps {
    settings: any;
    networkStatus?: any;
    onUpdate: (settings: any) => Promise<void>;
    onParseEnv: (content: string) => Promise<boolean>;
    onResetWhatsApp: () => Promise<void>;
}

interface SettingKey {
    id: string;
    label: string;
    desc: string;
    provider?: string;
    url?: string;
}

const BLOCKED_ENV_KEYS = new Set([
    'WHATSAPP_OWNER_NUMBER',
    'DASHBOARD_USER',
    'DASHBOARD_PASS',
    'SUPERADMIN_KEY',
    'BACKUP_ENCRYPTION_KEY',
    'WEBHOOK_API_KEY',
    'GITHUB_WEBHOOK_SECRET',
    'GITHUB_TOKEN'
]);

const MANDATORY_ENV_VARS = [
    'DASHBOARD_USER',
    'DASHBOARD_PASS',
    'SUPERADMIN_KEY',
    'WEBHOOK_API_KEY',
    'BACKUP_ENCRYPTION_KEY'
];

const AI_PROVIDER_KEYS = [
    'GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY', 'NVIDIA_API_KEY',
    'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY', 'CEREBRAS_API_KEY',
    'SAMBANOVA_API_KEY', 'MISTRAL_API_KEY', 'SILICONFLOW_API_KEY',
    'TOGETHER_API_KEY', 'CHEAPERINFERENCE_API_KEY', 'OLLAMA_API_URL'
];

export const Settings: React.FC<SettingsProps> = ({ settings, networkStatus, onUpdate, onParseEnv, onResetWhatsApp }) => {
    const [localSettings, setLocalSettings] = useState<any>({});
    const [isSaving, setIsSaving] = useState(false);
    const [uploadStatus, setUploadStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [isTestingLLM, setIsTestingLLM] = useState(false);
    const [llmTestMap, setLlmTestMap] = useState<Record<string, { success: boolean; latencyMs: number; error?: string }>>({});
    
    // Estados del Gestor de Secretos y 1Password
    const [secretsStatus, setSecretsStatus] = useState<{
        provider: string;
        isOpCliAvailable: boolean;
        hasEnv: boolean;
        hasOpTemplate: boolean;
        serviceAccountPresent: boolean;
        envKeyCount: number;
        health?: any;
    } | null>(null);
    const [showMigrateModal, setShowMigrateModal] = useState(false);
    const [show1PasswordPanel, setShow1PasswordPanel] = useState(false);
    const [vaultName, setVaultName] = useState('BotMaRe-Prod');
    const [createInVault, setCreateInVault] = useState(false);
    const [activateProvider, setActivateProvider] = useState(true);
    const [migrationResult, setMigrationResult] = useState<any>(null);
    const [isMigrating, setIsMigrating] = useState(false);

    // Editor rápido .env en texto y visibilidad de campos secretos
    const [showEnvTextEditor, setShowEnvTextEditor] = useState(false);
    const [envTextDraft, setEnvTextDraft] = useState('');
    const [isApplyingEnvText, setIsApplyingEnvText] = useState(false);
    const [envTextFeedback, setEnvTextFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
    const [webhookApiKey, setWebhookApiKey] = useState('');
    const [showWebhookKey, setShowWebhookKey] = useState(false);
    const [copiedWebhookKey, setCopiedWebhookKey] = useState(false);

    const fetchSecretsStatus = async () => {
        try {
            const res = await fetch('/api/settings/secrets-status');
            const data = await res.json();
            if (data && data.success) {
                setSecretsStatus(data);
            }
        } catch (e) {
            console.error('Error cargando estado de secretos:', e);
        }
    };

    const fetchWebhookKey = async () => {
        try {
            const res = await fetch('/api/settings/webhook-key');
            if (res.ok) {
                const data = await res.json();
                if (data?.success && typeof data.webhookApiKey === 'string') {
                    setWebhookApiKey(data.webhookApiKey);
                }
            }
        } catch (e) {
            console.error('Error cargando WEBHOOK_API_KEY:', e);
        }
    };

    useEffect(() => {
        fetchSecretsStatus();
        fetchWebhookKey();
    }, []);

    const handleMigrate = async () => {
        setIsMigrating(true);
        setMigrationResult(null);
        try {
            const res = await fetch('/api/settings/secrets-migrate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ vaultName, createInVault, activateProvider })
            });
            const data = await res.json();
            setMigrationResult(data);
            await fetchSecretsStatus();
        } catch (e: any) {
            setMigrationResult({ success: false, error: e.message });
        } finally {
            setIsMigrating(false);
        }
    };

    const handleSwitchProvider = async (target: 'dotenv' | '1password' | 'environment') => {
        try {
            const res = await fetch('/api/settings/secrets-switch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ provider: target })
            });
            const data = await res.json();
            if (data && data.success) {
                if (target === 'dotenv') {
                    setShow1PasswordPanel(false);
                } else if (target === '1password') {
                    setShow1PasswordPanel(true);
                }
                await fetchSecretsStatus();
                alert(`Método de secretos cambiado a: ${target === 'dotenv' ? 'Archivo .env Local' : target}`);
            }
        } catch (e: any) {
            alert('Error al cambiar proveedor: ' + e.message);
        }
    };

    const handleDownloadOpTemplate = () => {
        const template = `# 🦊 BotMaRe AI - 1Password References Template\n# Bóveda: ${vaultName}\n\nDASHBOARD_USER=admin\nDASHBOARD_PASS=op://${vaultName}/botmare-dashboard/password\nSUPERADMIN_KEY=op://${vaultName}/botmare-security/superadmin_key\nWEBHOOK_API_KEY=op://${vaultName}/botmare-security/webhook_key\nBACKUP_ENCRYPTION_KEY=op://${vaultName}/botmare-security/backup_key\nGROQ_API_KEY=op://${vaultName}/botmare-ai/groq_api_key\nTELEGRAM_BOT_TOKEN=op://${vaultName}/botmare-telegram/token\n`;
        const blob = new Blob([template], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '.env.op';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    useEffect(() => {
        if (settings) {
            setLocalSettings(settings);
        }
    }, [settings]);

    const handleTestLLM = async () => {
        setIsTestingLLM(true);
        try {
            const res = await fetch('/api/settings/test-llm');
            const data = await res.json();
            if (data && data.results) {
                const map: Record<string, any> = {};
                data.results.forEach((r: any) => {
                    map[r.provider] = r;
                });
                setLlmTestMap(map);
            }
        } catch (e) {
            console.error('Error al probar LLMs:', e);
        } finally {
            setIsTestingLLM(false);
        }
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const payload: Record<string, any> = { _syncEnv: true };
            for (const [key, value] of Object.entries(localSettings)) {
                if (BLOCKED_ENV_KEYS.has(key)) continue;
                if (typeof value === 'string' && value.startsWith('••••')) continue;
                payload[key] = value;
            }
            await onUpdate(payload);
            await fetchSecretsStatus();
        } finally {
            setIsSaving(false);
        }
    };

    const handleApplyEnvText = async () => {
        if (!envTextDraft.trim()) {
            setEnvTextFeedback({ type: 'error', message: 'Pega al menos una línea CLAVE=VALOR antes de aplicar.' });
            return;
        }

        const lines = envTextDraft.split(/\r?\n/);
        const parsed: Record<string, string> = {};

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line || line.startsWith('#')) continue;

            const eqIndex = line.indexOf('=');
            if (eqIndex === -1) {
                setEnvTextFeedback({ type: 'error', message: `Formato inválido en línea ${i + 1}: "${line}". Usa el formato CLAVE=VALOR.` });
                return;
            }

            const key = line.substring(0, eqIndex).trim();
            const val = line.substring(eqIndex + 1).trim().replace(/^["']|["']$/g, '');

            if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) {
                setEnvTextFeedback({ type: 'error', message: `Nombre de variable inválido en línea ${i + 1}: "${key}".` });
                return;
            }

            parsed[key] = val;
        }

        const parsedKeys = Object.keys(parsed);
        if (parsedKeys.length === 0) {
            setEnvTextFeedback({ type: 'error', message: 'No se detectaron variables válidas en el texto ingresado.' });
            return;
        }

        setIsApplyingEnvText(true);
        setEnvTextFeedback(null);

        try {
            const hasAllMandatory = MANDATORY_ENV_VARS.every((k) => parsed[k] && parsed[k].trim() !== '' && !parsed[k].startsWith('••••'));
            const hasAnyAi = AI_PROVIDER_KEYS.some((k) => parsed[k] && parsed[k].trim() !== '');

            if (hasAllMandatory && hasAnyAi) {
                const ok = await onParseEnv(envTextDraft);
                if (ok) {
                    const sRes = await fetch('/api/settings');
                    if (sRes.ok) setLocalSettings(await sRes.json());
                    await fetchSecretsStatus();
                    setEnvTextFeedback({
                        type: 'success',
                        message: `Archivo .env completo validado y guardado (${parsedKeys.length} variables aplicadas).`
                    });
                } else {
                    setEnvTextFeedback({
                        type: 'error',
                        message: 'El servidor rechazó el archivo .env. Verifica las variables obligatorias y al menos una API Key de IA.'
                    });
                }
                return;
            }

            const editableUpdates: Record<string, string> = {};
            const skippedBlocked: string[] = [];

            for (const [k, v] of Object.entries(parsed)) {
                if (BLOCKED_ENV_KEYS.has(k)) {
                    skippedBlocked.push(k);
                    continue;
                }
                if (v.startsWith('••••')) continue;
                editableUpdates[k] = v;
            }

            const appliedKeys = Object.keys(editableUpdates);
            if (appliedKeys.length === 0) {
                setEnvTextFeedback({
                    type: 'error',
                    message: skippedBlocked.length > 0
                        ? `Por seguridad, [${skippedBlocked.join(', ')}] solo pueden editarse directamente en el .env del servidor o usando "pnpm run setup:secrets" (salvo al importar un .env completo).`
                        : 'No se encontraron variables editables para aplicar.'
                });
                return;
            }

            await onUpdate({ ...editableUpdates, _syncEnv: true });
            const sRes = await fetch('/api/settings');
            if (sRes.ok) {
                const refreshed = await sRes.json();
                setLocalSettings((prev: any) => ({ ...prev, ...refreshed, ...editableUpdates }));
            } else {
                setLocalSettings((prev: any) => ({ ...prev, ...editableUpdates }));
            }
            await fetchSecretsStatus();

            setEnvTextFeedback({
                type: 'success',
                message: `Se aplicaron ${appliedKeys.length} variable(s) al bot y al .env (${appliedKeys.join(', ')}).` +
                    (skippedBlocked.length > 0 ? ` Omitidas por seguridad: ${skippedBlocked.join(', ')}.` : '')
            });
        } catch (err: any) {
            setEnvTextFeedback({ type: 'error', message: `Error al aplicar variables: ${err?.message || 'desconocido'}` });
        } finally {
            setIsApplyingEnvText(false);
        }
    };

    const handleLoadEditableSnippet = () => {
        const snippetKeys = sections.flatMap((s) => s.keys.map((k) => k.id));
        const lines = [
            '# Pega o edita aquí las variables que quieras actualizar y pulsa "Aplicar Variables al .env"',
            ...snippetKeys.map((id) => {
                const current = localSettings[id];
                if (current && typeof current === 'string' && !current.startsWith('••••')) {
                    return `${id}=${current}`;
                }
                return current ? `# ${id} ya configurada (descomenta y pega una nueva para reemplazar)\n# ${id}=` : `${id}=`;
            })
        ];
        setEnvTextDraft(lines.join('\n'));
        setEnvTextFeedback(null);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadStatus('loading');
        const reader = new FileReader();
        reader.onload = async (event) => {
            const content = event.target?.result as string;
            const success = await onParseEnv(content);
            setUploadStatus(success ? 'success' : 'error');
            setTimeout(() => setUploadStatus('idle'), 3000);
        };
        reader.readAsText(file);
    };

    const handleDownloadTemplate = () => {
        const template = `# Plantilla de Configuración para BotMaRe
# Llena los valores que necesites e importa este archivo en el Dashboard.

GROQ_API_KEY=
GEMINI_API_KEY=
OPENROUTER_API_KEY=
NVIDIA_API_KEY=
OPENAI_API_KEY=

AI_ENABLED=true
AUTORESPONDERS_ENABLED=true
ENABLE_GROUPS=false

GEMINI_MODEL=gemini-1.5-flash
OPENAI_MODEL=gpt-4o-mini
NVIDIA_MODEL=deepseek-ai/deepseek-v4-pro

TELEGRAM_BOT_TOKEN=
TELEGRAM_ALLOWED_USER_IDS=

HTTPSMS_API_KEY=
HTTPSMS_FROM_NUMBER=
HTTPSMS_API_URL=https://api-sms.apptienda.online/v1/messages/send

PORT=8001
DASHBOARD_USER=admin
DASHBOARD_PASS=admin123
`;
        const blob = new Blob([template], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '.env.example';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const sections: Array<{ title: string; icon: any; keys: SettingKey[] }> = [
        {
            title: 'Modelos de Inteligencia Artificial',
            icon: Cpu,
            keys: [
                { id: 'GROQ_API_KEY', label: 'Groq API Key', desc: 'gsk_... (Rápido, Llama 3.3)', provider: 'Groq', url: 'https://console.groq.com/keys' },
                { id: 'CEREBRAS_API_KEY', label: 'Cerebras API Key', desc: 'csk_... (Ultrarrápido, Llama 3.1 70B gratis)', provider: 'Cerebras', url: 'https://cloud.cerebras.ai' },
                { id: 'SAMBANOVA_API_KEY', label: 'SambaNova API Key', desc: 'Llave de SambaNova Cloud (Llama 3.3 gratis)', provider: 'SambaNova', url: 'https://cloud.sambanova.ai' },
                { id: 'SILICONFLOW_API_KEY', label: 'SiliconFlow API Key', desc: 'sk-... (DeepSeek V3/R1 gratis)', provider: 'SiliconFlow', url: 'https://cloud.siliconflow.cn/account/ak' },
                { id: 'MISTRAL_API_KEY', label: 'Mistral API Key', desc: 'Llave de Mistral Console', provider: 'Mistral', url: 'https://console.mistral.ai/api-keys/' },
                { id: 'TOGETHER_API_KEY', label: 'Together AI Key', desc: 'Llave de Together AI', provider: 'Together', url: 'https://api.together.xyz/settings/api-keys' },
                { id: 'GEMINI_API_KEY', label: 'Gemini API Key', desc: 'AIza... (Google AI Studio gratis)', provider: 'Google', url: 'https://aistudio.google.com/app/apikey' },
                { id: 'DEEPSEEK_API_KEY', label: 'DeepSeek API Key', desc: 'sk-... (DeepSeek Directo)', provider: 'DeepSeek', url: 'https://platform.deepseek.com/api_keys' },
                { id: 'OPENROUTER_API_KEY', label: 'OpenRouter API Key', desc: 'sk-or-... (Múltiples modelos gratis)', provider: 'OpenRouter', url: 'https://openrouter.ai/keys' },
                { id: 'NVIDIA_API_KEY', label: 'Nvidia NIM Key', desc: 'nvapi-... (Créditos gratis)', provider: 'Nvidia', url: 'https://build.nvidia.com' },
                { id: 'CHEAPERINFERENCE_API_KEY', label: 'CheaperInference Key', desc: 'ci_live_... (Gateway Económico Multi-IA)', provider: 'CheaperInference', url: 'https://cheaperinference.com/dashboard/keys' },
                { id: 'OPENAI_API_KEY', label: 'OpenAI API Key', desc: 'sk-... (GPT-4o, GPT-4o-mini)', provider: 'OpenAI', url: 'https://platform.openai.com/api-keys' },
            ]
        },
        {
            title: 'Control Maestro de IA (Modo Humano)',
            icon: Brain,
            keys: [
                { id: 'AI_ENABLED', label: 'IA Activada', desc: 'true / false - Apaga la IA para responder manualmente.', provider: 'Sistema' },
                { id: 'AUTORESPONDERS_ENABLED', label: 'Auto-Respuestas', desc: 'true / false - Habilita los menús y respuestas pre-configuradas.', provider: 'Sistema' },
                { id: 'ENABLE_GROUPS', label: 'Soporte para Grupos', desc: 'true / false - Habilita la respuesta en grupos (requiere mención).', provider: 'Sistema' },
            ]
        },
        {
            title: 'Preferencias de Modelos',
            icon: Brain,
            keys: [
                { id: 'GROQ_MODEL', label: 'Modelo Groq', desc: 'Default: llama-3.3-70b-versatile' },
                { id: 'CEREBRAS_MODEL', label: 'Modelo Cerebras', desc: 'Default: llama3.1-70b' },
                { id: 'SAMBANOVA_MODEL', label: 'Modelo SambaNova', desc: 'Default: Meta-Llama-3.3-70B-Instruct' },
                { id: 'SILICONFLOW_MODEL', label: 'Modelo SiliconFlow', desc: 'Default: deepseek-ai/DeepSeek-V3' },
                { id: 'MISTRAL_MODEL', label: 'Modelo Mistral', desc: 'Default: mistral-small-latest' },
                { id: 'GEMINI_MODEL', label: 'Modelo Gemini', desc: 'Default: gemini-2.5-flash' },
                { id: 'OPENAI_MODEL', label: 'Modelo OpenAI', desc: 'Default: gpt-4o-mini' },
                { id: 'OPENROUTER_MODEL', label: 'Modelo OpenRouter', desc: 'Default: meta-llama/llama-3.2-3b-instruct:free' },
                { id: 'NVIDIA_MODEL', label: 'Modelo Nvidia', desc: 'Default: deepseek-ai/deepseek-v4-pro' },
                { id: 'CHEAPERINFERENCE_MODEL', label: 'Modelo CheaperInference', desc: 'Default: gemini-3.7-flash' },
            ]
        },
        {
            title: 'Integraciones & Sistema',
            icon: Globe,
            keys: [
                { id: 'TELEGRAM_BOT_TOKEN', label: 'Telegram Bot Token', desc: 'De @BotFather', url: 'https://t.me/BotFather' },
                { id: 'TELEGRAM_ALLOWED_USER_IDS', label: 'ID Usuarios Telegram', desc: 'Separados por comas' },
                { id: 'HTTPSMS_API_KEY', label: 'httpSMS API Key', desc: 'Clave para la pasarela de SMS' },
                { id: 'HTTPSMS_FROM_NUMBER', label: 'Teléfonos Emisores SMS', desc: 'Separados por comas con código de país (Ej. +52123..., +1234...)' },
                { id: 'HTTPSMS_API_URL', label: 'httpSMS API URL', desc: 'Default: https://api-sms.apptienda.site/v1/messages/send' },
                { id: 'PORT', label: 'Puerto Backend', desc: 'Default: 8001' },
            ]
        }
    ];

    const is1PasswordActive = secretsStatus?.provider === '1password';
    const is1PasswordExpanded = show1PasswordPanel || is1PasswordActive;

    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8 pb-12"
        >
            
            {/* Header / Import Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-gradient-to-br from-app-card/80 to-app-bg border border-app-border rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-5">
                        <Terminal size={150} />
                    </div>
                    
                    <div className="flex items-center gap-4 mb-8 relative z-10">
                        <div className="p-4 bg-cyan-500/10 rounded-2xl border border-cyan-500/20 shadow-inner">
                            <Key className="text-cyan-400" size={28} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-white tracking-tight">Configuración Maestra</h2>
                            <p className="text-app-text-muted mt-1">Edita tus API Keys y variables del archivo <code className="text-cyan-300">.env</code> directamente aquí.</p>
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3 relative z-10 bg-black/20 p-4 rounded-2xl border border-app-border/50 backdrop-blur-md">
                        <button 
                            onClick={handleSave}
                            disabled={isSaving}
                            className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-white px-7 py-3.5 rounded-xl font-black text-sm shadow-[0_0_20px_rgba(6,182,212,0.3)] transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100"
                        >
                            <Save size={18} />
                            {isSaving ? 'Guardando...' : 'Guardar Cambios'}
                        </button>

                        <button 
                            onClick={() => {
                                setShowEnvTextEditor(!showEnvTextEditor);
                                setEnvTextFeedback(null);
                            }}
                            className={`flex-1 sm:flex-none flex justify-center items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm border-2 transition-all active:scale-95 ${
                                showEnvTextEditor
                                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                                    : 'bg-app-bg border-app-border text-white hover:border-cyan-500/50 hover:text-cyan-300'
                            }`}
                        >
                            <FileCode2 size={18} />
                            📝 Pegar / Editar .env en Texto
                        </button>

                        <button 
                            onClick={handleTestLLM}
                            disabled={isTestingLLM}
                            className="flex-1 sm:flex-none flex justify-center items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm border-2 bg-cyan-500/10 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20 transition-all active:scale-95 disabled:opacity-50"
                        >
                            <RefreshCw size={18} className={isTestingLLM ? 'animate-spin' : ''} />
                            {isTestingLLM ? 'Probando IAs...' : '⚡ Probar Conexiones IA'}
                        </button>

                        <button 
                            onClick={handleDownloadTemplate}
                            className="flex-1 sm:flex-none flex justify-center items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm border-2 bg-app-bg border-app-border text-app-text-muted hover:border-slate-500/50 hover:text-white transition-all active:scale-95"
                        >
                            <Download size={18} />
                            Plantilla .env
                        </button>

                        <label className={`flex-1 sm:flex-none flex justify-center items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-sm border-2 cursor-pointer transition-all active:scale-95 ${
                            uploadStatus === 'success' ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' : 
                            uploadStatus === 'error' ? 'bg-red-500/10 border-red-500/50 text-red-400' :
                            'bg-app-bg border-app-border text-app-text-muted hover:border-slate-500/50 hover:text-white'
                        }`}>
                            <Upload size={18} />
                            {uploadStatus === 'loading' ? 'Procesando...' : 
                             uploadStatus === 'success' ? '¡Importado!' :
                             uploadStatus === 'error' ? 'Error al leer' : 'Subir archivo .env'}
                            <input type="file" className="hidden" onChange={handleFileUpload} accept=".env,text/plain" />
                        </label>
                    </div>

                    {showEnvTextEditor && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-5 bg-black/40 border border-emerald-500/30 rounded-2xl p-5 space-y-4 relative z-10"
                        >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-black text-emerald-300 flex items-center gap-2">
                                        <FileCode2 size={16} />
                                        Editor Directo de Variables (.env en Texto)
                                    </h3>
                                    <p className="text-xs text-app-text-muted mt-1">
                                        Pega solo las variables que quieras actualizar (ej. <code className="text-cyan-300">GROQ_API_KEY=...</code>) o tu archivo <code className="text-cyan-300">.env</code> completo. Se sincronizará con la base de datos y el <code className="text-cyan-300">.env</code> del servidor.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleLoadEditableSnippet}
                                    className="self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 text-cyan-300 border border-cyan-500/30 transition-all shrink-0"
                                >
                                    Cargar variables editables
                                </button>
                            </div>

                            <textarea
                                value={envTextDraft}
                                onChange={(e) => setEnvTextDraft(e.target.value)}
                                rows={7}
                                placeholder={`# Pega aquí las variables en formato CLAVE=VALOR\nGROQ_API_KEY=gsk_...\nGEMINI_API_KEY=AIza...\nTELEGRAM_BOT_TOKEN=123456:ABC...`}
                                className="w-full bg-black/60 border border-app-border rounded-xl p-4 font-mono text-xs text-cyan-100 placeholder:text-app-text-muted/50 focus:outline-none focus:border-emerald-500/60"
                            />

                            {envTextFeedback && (
                                <div className={`p-3 rounded-xl border text-xs ${
                                    envTextFeedback.type === 'success'
                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                        : 'bg-red-500/10 border-red-500/30 text-red-300'
                                }`}>
                                    {envTextFeedback.message}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={handleApplyEnvText}
                                    disabled={isApplyingEnvText}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white shadow-lg transition-all active:scale-95 disabled:opacity-50"
                                >
                                    <CheckCircle2 size={15} />
                                    {isApplyingEnvText ? 'Aplicando...' : 'Aplicar Variables al .env'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowEnvTextEditor(false)}
                                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-app-text-muted hover:text-white border border-app-border/60 transition-all"
                                >
                                    Cerrar
                                </button>
                            </div>
                        </motion.div>
                    )}
                </div>

                <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/20 backdrop-blur-xl border border-indigo-500/20 rounded-3xl p-8 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Info size={80} />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-3">¿Cómo se guardan tus API Keys?</h3>
                    <p className="text-sm text-indigo-100/70 leading-relaxed mb-3">
                        Edita cualquier API Key o preferencia en las tarjetas de abajo (o pega bloques <code className="text-cyan-300">CLAVE=VALOR</code> en el editor de texto) y pulsa <strong className="text-white">Guardar Cambios</strong> para actualizar la base de datos y tu archivo <code className="text-cyan-300">.env</code> local al instante.
                    </p>
                    <p className="text-xs text-indigo-100/60 leading-relaxed">
                        🔒 Las credenciales de acceso al panel (<code className="text-cyan-300">DASHBOARD_USER</code>, <code className="text-cyan-300">DASHBOARD_PASS</code>, <code className="text-cyan-300">SUPERADMIN_KEY</code>) se gestionan directamente en el <code className="text-cyan-300">.env</code> del servidor o ejecutando <code className="text-cyan-300">pnpm run setup:secrets</code>.
                    </p>
                </div>
            </div>

            {/* Método de Gestión de API Keys y Secretos (.env por defecto + 1Password opcional) */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                className="bg-app-card/40 backdrop-blur-xl border border-app-border rounded-3xl p-8 shadow-xl mt-8 relative overflow-hidden"
            >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-6 pb-6 border-b border-app-border/40">
                    <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-2xl border ${
                            is1PasswordActive
                                ? 'bg-purple-500/10 border-purple-500/20'
                                : 'bg-emerald-500/10 border-emerald-500/20'
                        }`}>
                            {is1PasswordActive
                                ? <Shield className="text-purple-400" size={28} />
                                : <FolderKey className="text-emerald-400" size={28} />}
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-3">
                                <h2 className="text-xl font-bold text-white tracking-tight">Método de Gestión de API Keys y Secretos</h2>
                                <span className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                                    is1PasswordActive
                                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                }`}>
                                    {is1PasswordActive ? '🛡️ 1Password CLI' : '📁 Archivo .env Local'}
                                </span>
                            </div>
                            <p className="text-app-text-muted text-sm mt-1">
                                ¿Cómo deseas gestionar tus API Keys y secretos? Elige modo <strong className="text-white">.env Local</strong> para editar todo desde aquí o activa <strong className="text-purple-300">1Password</strong> si usas bóvedas externas.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Selector de Método */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <button
                        type="button"
                        onClick={() => {
                            if (is1PasswordActive) {
                                handleSwitchProvider('dotenv');
                            } else {
                                setShow1PasswordPanel(false);
                            }
                        }}
                        className={`text-left p-5 rounded-2xl border transition-all flex items-start gap-4 ${
                            !is1PasswordExpanded
                                ? 'bg-emerald-500/10 border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.12)]'
                                : 'bg-black/20 border-app-border/60 hover:border-emerald-500/40'
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                            <FolderKey size={20} />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-sm text-white">📁 Archivo .env Local y Panel Web (Recomendado)</span>
                                {!is1PasswordActive && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                        ACTIVO
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-app-text-muted mt-1 leading-relaxed">
                                Ideal para VPS y Termux. Edita tus API Keys en las tarjetas de abajo o en texto plano sin depender de servicios externos.
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => setShow1PasswordPanel(true)}
                        className={`text-left p-5 rounded-2xl border transition-all flex items-start gap-4 ${
                            is1PasswordExpanded
                                ? 'bg-purple-500/10 border-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.15)]'
                                : 'bg-black/20 border-app-border/60 hover:border-purple-500/40'
                        }`}
                    >
                        <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-400 shrink-0">
                            <Shield size={20} />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-sm text-white">🛡️ Usar 1Password Secrets Manager (Avanzado)</span>
                                {is1PasswordActive && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                        ACTIVO
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-app-text-muted mt-1 leading-relaxed">
                                Opcional para producción con CLI <code className="text-purple-300">op</code> e inyección en memoria (<code className="text-purple-300">op inject</code>).
                            </p>
                        </div>
                    </button>
                </div>

                {!is1PasswordExpanded ? (
                    <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="text-xs text-emerald-100/90 leading-relaxed">
                            <strong className="text-emerald-300">✔ Estás en modo .env Local.</strong> Edita cualquiera de tus API Keys en las tarjetas de abajo y pulsa <strong className="text-white">Guardar Cambios</strong> para actualizarlas directamente ({secretsStatus?.envKeyCount || 0} variables detectadas en <code className="text-cyan-300">.env</code>).
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setShowEnvTextEditor(true);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all shrink-0"
                        >
                            📝 Abrir Editor .env
                        </button>
                    </div>
                ) : (
                    <div className="space-y-6 pt-2">
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-black/25 border border-purple-500/20 rounded-2xl p-4">
                            <div className="text-xs text-app-text-muted">
                                Configuración avanzada de <strong className="text-purple-300">1Password CLI</strong> y asistente de migración desde <code className="text-cyan-300">.env</code>.
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    onClick={() => setShowMigrateModal(!showMigrateModal)}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-[0_0_15px_rgba(147,51,234,0.3)] transition-all active:scale-95"
                                >
                                    <RefreshCw size={14} className={isMigrating ? 'animate-spin' : ''} />
                                    {showMigrateModal ? 'Cerrar Asistente' : '🔄 Migrar .env a 1Password'}
                                </button>

                                <button
                                    onClick={() => handleSwitchProvider(is1PasswordActive ? 'dotenv' : '1password')}
                                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-app-border bg-black/30 hover:bg-black/50 text-app-text-muted hover:text-white transition-all active:scale-95"
                                >
                                    {is1PasswordActive ? '📁 Volver a .env' : '🛡️ Activar 1Password'}
                                </button>
                            </div>
                        </div>

                        {/* Status indicators */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="bg-black/20 border border-app-border/40 rounded-2xl p-4">
                                <div className="text-[10px] uppercase font-bold text-app-text-muted tracking-wider mb-1">CLI 1Password</div>
                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${secretsStatus?.isOpCliAvailable ? 'bg-emerald-400' : 'bg-red-400'}`}></div>
                                    <span className="text-xs font-bold text-white">
                                        {secretsStatus?.isOpCliAvailable ? 'Instalada y lista' : 'No detectada'}
                                    </span>
                                </div>
                            </div>

                            <div className="bg-black/20 border border-app-border/40 rounded-2xl p-4">
                                <div className="text-[10px] uppercase font-bold text-app-text-muted tracking-wider mb-1">Plantilla .env.op</div>
                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${secretsStatus?.hasOpTemplate ? 'bg-emerald-400' : 'bg-yellow-400'}`}></div>
                                    <span className="text-xs font-bold text-white">
                                        {secretsStatus?.hasOpTemplate ? 'Configurada' : 'Sin plantilla'}
                                    </span>
                                </div>
                            </div>

                            <div className="bg-black/20 border border-app-border/40 rounded-2xl p-4">
                                <div className="text-[10px] uppercase font-bold text-app-text-muted tracking-wider mb-1">Service Account Token</div>
                                <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 rounded-full ${secretsStatus?.serviceAccountPresent ? 'bg-emerald-400' : 'bg-zinc-500'}`}></div>
                                    <span className="text-xs font-bold text-white">
                                        {secretsStatus?.serviceAccountPresent ? 'Activo (Debian)' : 'No configurado'}
                                    </span>
                                </div>
                            </div>

                            <div className="bg-black/20 border border-app-border/40 rounded-2xl p-4">
                                <div className="text-[10px] uppercase font-bold text-app-text-muted tracking-wider mb-1">Variables en .env</div>
                                <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-cyan-400"></div>
                                    <span className="text-xs font-bold text-white">
                                        {secretsStatus?.envKeyCount || 0} detectadas
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Migration Interactive Panel */}
                        {showMigrateModal && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="bg-black/40 border border-purple-500/30 rounded-2xl p-6 space-y-4"
                            >
                                <div className="flex items-center gap-3 text-purple-300 font-bold text-sm">
                                    <Key size={18} />
                                    Asistente Web de Migración: .env ➔ 1Password
                                </div>
                                <p className="text-xs text-app-text-muted leading-relaxed">
                                    Este proceso leerá tu archivo <code className="text-cyan-300">.env</code> local, creará una copia de respaldo automática (<code className="text-yellow-300">.env.backup</code>), mapeará cada credencial sensible a referencias seguras <code className="text-purple-300">op://</code> y generará tu plantilla <code className="text-cyan-300">.env.op</code> sin exponer secretos en pantalla.
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                                    <div>
                                        <label className="block text-xs font-bold text-app-text-muted mb-1">
                                            Nombre de la Bóveda de 1Password
                                        </label>
                                        <input
                                            type="text"
                                            value={vaultName}
                                            onChange={(e) => setVaultName(e.target.value)}
                                            placeholder="BotMaRe-Prod"
                                            className="w-full bg-black/40 border border-app-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500/50"
                                        />
                                    </div>

                                    <div className="flex flex-col justify-center space-y-2 pt-2 md:pt-4">
                                        <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={createInVault}
                                                onChange={(e) => setCreateInVault(e.target.checked)}
                                                className="rounded border-app-border bg-black/40 text-purple-500 focus:ring-0"
                                            />
                                            <span>Crear notas/ítems automáticamente en 1Password (requiere CLI iniciada)</span>
                                        </label>

                                        <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={activateProvider}
                                                onChange={(e) => setActivateProvider(e.target.checked)}
                                                className="rounded border-app-border bg-black/40 text-purple-500 focus:ring-0"
                                            />
                                            <span>Activar 1Password como proveedor principal tras la migración</span>
                                        </label>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-2">
                                    <button
                                        onClick={handleMigrate}
                                        disabled={isMigrating}
                                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white shadow-lg transition-all active:scale-95 disabled:opacity-50"
                                    >
                                        {isMigrating ? 'Migrando Secretos...' : '🚀 Ejecutar Migración Ahora'}
                                    </button>

                                    <button
                                        onClick={handleDownloadOpTemplate}
                                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-app-text-muted hover:text-white border border-app-border/60 transition-all"
                                    >
                                        <Download size={14} />
                                        Descargar Ejemplo .env.op
                                    </button>
                                </div>

                                {migrationResult && (
                                    <div className={`p-4 rounded-xl border text-xs leading-relaxed ${
                                        migrationResult.success
                                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                            : 'bg-red-500/10 border-red-500/30 text-red-300'
                                    }`}>
                                        {migrationResult.success ? (
                                            <div>
                                                <div className="font-bold mb-1">✔ ¡Migración completada exitosamente!</div>
                                                <div>• Se mapearon {migrationResult.migratedKeys?.length || 0} variables en <code className="text-white">.env.op</code> hacia la bóveda <code className="text-white">{migrationResult.vaultName}</code>.</div>
                                                <div>• Respaldo de seguridad creado en: <code className="text-white">{migrationResult.backupPath}</code>.</div>
                                                {migrationResult.itemsCreatedInVault?.length > 0 && (
                                                    <div>• Ítems creados en 1Password: {migrationResult.itemsCreatedInVault.join(', ')}.</div>
                                                )}
                                                {migrationResult.warning && (
                                                    <div className="mt-1 text-amber-300">⚠ {migrationResult.warning}</div>
                                                )}
                                            </div>
                                        ) : (
                                            <div>✖ Error en la migración: {migrationResult.error}</div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        )}
                    </div>
                )}
            </motion.div>

            {/* Network & Connectivity Card */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-app-card/40 backdrop-blur-xl border border-app-border rounded-3xl p-8 shadow-xl mt-8"
            >
                <div className="flex items-center gap-4 mb-6">
                    <div className="p-3 bg-emerald-500/10 rounded-2xl">
                        <Globe className="text-emerald-400" size={24} />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white tracking-tight">Redes y Conectividad</h2>
                        <p className="text-app-text-muted text-sm">Estado de túneles y accesos remotos.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-black/20 border border-app-border rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-2">
                            <div className={`w-2 h-2 rounded-full ${networkStatus?.cloudflareUrl ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`}></div>
                            <h3 className="font-bold text-white">Cloudflare Tunnel (Público)</h3>
                        </div>
                        {networkStatus?.cloudflareUrl ? (
                            <div className="flex items-center gap-2 bg-black/40 p-3 rounded-xl border border-app-border/50">
                                <code className="text-cyan-400 text-sm flex-1 truncate">{networkStatus.cloudflareUrl}</code>
                                <button 
                                    onClick={() => {
                                        navigator.clipboard.writeText(networkStatus.cloudflareUrl);
                                        alert('URL de Cloudflare copiada al portapapeles');
                                    }}
                                    className="text-app-text-muted hover:text-white px-3 py-1 bg-white/5 rounded-lg text-xs"
                                >
                                    Copiar
                                </button>
                            </div>
                        ) : (
                            <p className="text-app-text-muted text-sm mt-2">Inactivo o no generado.</p>
                        )}
                    </div>

                    <div className="bg-black/20 border border-app-border rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-2">
                            <div className={`w-2 h-2 rounded-full ${networkStatus?.tailscaleIp ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`}></div>
                            <h3 className="font-bold text-white">Tailscale VPN (Privado)</h3>
                        </div>
                        {networkStatus?.tailscaleIp ? (
                            <div className="flex items-center gap-2 bg-black/40 p-3 rounded-xl border border-app-border/50">
                                <code className="text-emerald-400 text-sm flex-1 truncate">http://{networkStatus.tailscaleIp}:{networkStatus.localPort || 8000}</code>
                                <button 
                                    onClick={() => {
                                        navigator.clipboard.writeText(`http://${networkStatus.tailscaleIp}:${networkStatus.localPort || 8000}`);
                                        alert('URL de Tailscale copiada al portapapeles');
                                    }}
                                    className="text-app-text-muted hover:text-white px-3 py-1 bg-white/5 rounded-lg text-xs"
                                >
                                    Copiar
                                </button>
                            </div>
                        ) : (
                            <p className="text-app-text-muted text-sm mt-2">Inactivo. Instala e inicia la app de Tailscale.</p>
                        )}
                    </div>

                    <div className="bg-black/20 border border-app-border rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-2">
                            <div className={`w-2 h-2 rounded-full ${webhookApiKey ? 'bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.5)]' : 'bg-red-500'}`}></div>
                            <h3 className="font-bold text-white">Webhook API Key (<code className="text-orange-300 text-xs">x-api-key</code>)</h3>
                        </div>
                        {webhookApiKey ? (
                            <div className="flex items-center gap-2 bg-black/40 p-3 rounded-xl border border-app-border/50">
                                <code className="text-orange-300 text-xs font-mono flex-1 truncate">
                                    {showWebhookKey ? webhookApiKey : `••••••••••••${webhookApiKey.slice(-4)}`}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => setShowWebhookKey(!showWebhookKey)}
                                    title={showWebhookKey ? 'Ocultar' : 'Mostrar'}
                                    className="text-app-text-muted hover:text-white p-1.5 bg-white/5 rounded-lg shrink-0"
                                >
                                    {showWebhookKey ? <EyeOff size={13} /> : <Eye size={13} />}
                                </button>
                                <button 
                                    type="button"
                                    onClick={async () => {
                                        try {
                                            if (navigator.clipboard?.writeText) {
                                                await navigator.clipboard.writeText(webhookApiKey);
                                            } else {
                                                const ta = document.createElement('textarea');
                                                ta.value = webhookApiKey;
                                                ta.style.position = 'fixed';
                                                ta.style.opacity = '0';
                                                document.body.appendChild(ta);
                                                ta.select();
                                                document.execCommand('copy');
                                                document.body.removeChild(ta);
                                            }
                                            setCopiedWebhookKey(true);
                                            setTimeout(() => setCopiedWebhookKey(false), 2000);
                                        } catch {}
                                    }}
                                    className="flex items-center gap-1 text-orange-200 hover:text-white px-2.5 py-1 bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 rounded-lg text-xs font-bold shrink-0 transition-all"
                                >
                                    {copiedWebhookKey ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    <span>{copiedWebhookKey ? '¡Copiada!' : 'Copiar Key'}</span>
                                </button>
                            </div>
                        ) : (
                            <p className="text-app-text-muted text-sm mt-2">No configurada en <code className="text-cyan-300">.env</code>.</p>
                        )}
                    </div>
                </div>
            </motion.div>

            {/* Config Groups */}
            <motion.div 
                className="grid grid-cols-1 md:grid-cols-2 gap-8"
                initial="hidden"
                animate="show"
                variants={{
                    hidden: { opacity: 0 },
                    show: {
                        opacity: 1,
                        transition: { staggerChildren: 0.1 }
                    }
                }}
            >
                {sections.map((section, sIdx) => (
                    <motion.div 
                        key={sIdx} 
                        variants={{
                            hidden: { opacity: 0, scale: 0.95, y: 20 },
                            show: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
                        }}
                        className="bg-app-card/20 backdrop-blur-md border border-app-border rounded-3xl p-8 hover:border-app-border-hover transition-colors shadow-lg"
                    >
                        <div className="flex items-center gap-3 mb-8">
                            <section.icon className="text-app-text-muted" size={20} />
                            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-app-text-muted">{section.title}</h3>
                        </div>

                        <div className="space-y-6">
                            {section.keys.map((k) => {
                                const isSecretField = k.id.includes('PASS') || k.id.includes('KEY') || k.id.includes('TOKEN');
                                const isRevealed = !!revealedKeys[k.id];
                                const currentVal = localSettings[k.id] || '';
                                const isConfigured = typeof currentVal === 'string' && currentVal.trim().length > 0;

                                return (
                                    <div key={k.id} className="group">
                                        <div className="flex items-center justify-between mb-2 ml-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <label className="block text-xs font-bold text-app-text-muted group-focus-within:text-cyan-400 transition-colors">
                                                    {k.label}
                                                </label>
                                                {isSecretField && isConfigured && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                        ✓ Configurada
                                                    </span>
                                                )}
                                                {k.provider && llmTestMap[k.provider] && (
                                                    <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                        llmTestMap[k.provider].success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                                    }`}>
                                                        {llmTestMap[k.provider].success ? `🟢 ${llmTestMap[k.provider].latencyMs}ms` : `🔴 ${llmTestMap[k.provider].error?.substring(0, 18)}`}
                                                    </span>
                                                )}
                                            </div>
                                            {k.url && (
                                                <a 
                                                    href={k.url} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400 hover:text-cyan-300 hover:underline bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-0.5 rounded-full transition-all"
                                                >
                                                    Obtener Key <ExternalLink size={10} />
                                                </a>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-app-text/20">
                                                <Key size={16} />
                                            </div>
                                            <input 
                                                type={isSecretField && !isRevealed ? 'password' : 'text'}
                                                value={currentVal}
                                                onChange={(e) => setLocalSettings({...localSettings, [k.id]: e.target.value})}
                                                placeholder={k.desc}
                                                className={`w-full bg-black/20 border border-app-border rounded-2xl py-3.5 pl-12 ${isSecretField ? 'pr-12' : 'pr-4'} text-sm text-white focus:outline-none focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/30 focus:bg-black/40 transition-all`}
                                            />
                                            {isSecretField && (
                                                <button
                                                    type="button"
                                                    onClick={() => setRevealedKeys(prev => ({ ...prev, [k.id]: !prev[k.id] }))}
                                                    title={isRevealed ? 'Ocultar' : 'Mostrar'}
                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-app-text-muted hover:text-white transition-colors"
                                                >
                                                    {isRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>
                ))}
            </motion.div>

            <div className="p-8 bg-app-card/10 border border-app-border border-dashed rounded-3xl text-center space-y-2">
                <p className="text-app-text-muted text-xs italic">
                    Toda la información sensible se almacena de forma local en tu servidor y nunca sale de tu instancia.
                </p>
                <p className="text-app-text-muted/80 text-[11px]">
                    Por seguridad, el usuario/contraseña de acceso (<code className="text-cyan-300">DASHBOARD_USER</code> / <code className="text-cyan-300">DASHBOARD_PASS</code>) y las llaves maestras se administran directamente en tu archivo <code className="text-cyan-300">.env</code> o mediante <code className="text-cyan-300">pnpm run setup:secrets</code>.
                </p>
            </div>
        </motion.div>
    );
};
