"use client";
import React, { useState, useEffect } from 'react';
import { Webhook, Zap, Link as LinkIcon, Server, Copy, Check, Code, Shield, Eye, EyeOff } from 'lucide-react';

export default function WebhooksUI({ apiKey }: { apiKey: string }) {
    const [copied, setCopied] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'gas' | 'go' | 'node' | 'curl'>('gas');
    const [host, setHost] = useState('');
    const [showKey, setShowKey] = useState(false);
    const [resolvedKey, setResolvedKey] = useState<string>(apiKey);
    const [loadingKey, setLoadingKey] = useState(true);
    
    // Configuración base
    const API_KEY = resolvedKey || apiKey || 'LLAVE_NO_CONFIGURADA';
    const hasConfiguredKey = API_KEY !== 'LLAVE_NO_CONFIGURADA' && API_KEY.trim() !== '';
    const endpointUrl = `${host}/api/webhooks/incoming`;

    useEffect(() => {
        setHost(window.location.origin);

        fetch('/api/settings/webhook-key')
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data?.success && data.webhookApiKey) {
                    setResolvedKey(data.webhookApiKey);
                }
            })
            .catch((err) => console.error('Error cargando WEBHOOK_API_KEY:', err))
            .finally(() => setLoadingKey(false));
    }, []);

    const handleCopy = async (text: string, id: string) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = text;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
            }
            setCopied(id);
            setTimeout(() => setCopied(null), 2000);
        } catch (err) {
            console.error('Error copiando al portapapeles:', err);
        }
    };

    const snippets = {
        gas: `// Google Apps Script (GAS) - Google Sheets/Forms
function enviarWhatsApp() {
  var url = "${endpointUrl}";
  
  var payload = {
    "phone": "5215555555555",
    "message": "Hola desde Google Sheets! 📊"
  };
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "headers": {
      "x-api-key": "${API_KEY}"
    },
    "payload": JSON.stringify(payload)
  };
  
  var response = UrlFetchApp.fetch(url, options);
  Logger.log(response.getContentText());
}`,
        go: `// Go (Golang)
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
)

func main() {
	url := "${endpointUrl}"
	payload := map[string]string{
		"phone":   "5215555555555",
		"message": "Hola desde Go! 🐹",
	}
	jsonValue, _ := json.Marshal(payload)

	req, _ := http.NewRequest("POST", url, bytes.NewBuffer(jsonValue))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", "${API_KEY}")

	client := &http.Client{}
	resp, _ := client.Do(req)
	defer resp.Body.Close()

	fmt.Println("Enviado. Status:", resp.Status)
}`,
        node: `// Node.js (Axios / Fetch)
const axios = require('axios');

async function enviarMensaje() {
  try {
    const response = await axios.post('${endpointUrl}', {
      phone: '5215555555555',
      message: 'Hola desde Node.js! 🚀'
    }, {
      headers: {
        'x-api-key': '${API_KEY}',
        'Content-Type': 'application/json'
      }
    });
    console.log(response.data);
  } catch (error) {
    console.error(error);
  }
}

enviarMensaje();`,
        curl: `# Bash / cURL (Zapier Custom Request)
curl -X POST "${endpointUrl}" \\
     -H "x-api-key: ${API_KEY}" \\
     -H "Content-Type: application/json" \\
     -d '{
           "phone": "5215555555555",
           "message": "Hola desde cURL! 💻"
         }'`
    };

    return (
        <div className="h-full flex flex-col p-6 space-y-6 overflow-y-auto">
            <header>
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                    <Webhook className="w-8 h-8 text-emerald-500" />
                    Webhooks & API
                </h1>
                <p className="text-slate-400 mt-2">
                    Conecta BotMaRe con cientos de aplicaciones externas usando Zapier, Make, Google Sheets o tu propio código.
                </p>
            </header>

            {/* Credenciales */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="premium-glass p-6 rounded-2xl border border-app-border/30">
                    <div className="flex items-center gap-2 mb-4">
                        <LinkIcon className="w-5 h-5 text-blue-400" />
                        <h2 className="text-lg font-bold text-white">Endpoint URL</h2>
                    </div>
                    <div className="flex items-center gap-3 bg-black/40 p-3 rounded-xl border border-white/5">
                        <code className="text-sm text-blue-300 flex-1 truncate">{endpointUrl}</code>
                        <button 
                            onClick={() => handleCopy(endpointUrl, 'url')}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg transition-colors text-xs font-bold text-slate-200 shrink-0"
                            title="Copiar Endpoint"
                        >
                            {copied === 'url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                            <span>{copied === 'url' ? '¡Copiada!' : 'Copiar URL'}</span>
                        </button>
                    </div>
                </div>

                <div className="premium-glass p-6 rounded-2xl border border-app-border/30">
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <div className="flex items-center gap-2">
                            <Shield className="w-5 h-5 text-orange-400" />
                            <h2 className="text-lg font-bold text-white">API Key de Seguridad</h2>
                        </div>
                        {!loadingKey && (
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                hasConfiguredKey
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                    : 'bg-red-500/10 text-red-400 border-red-500/30'
                            }`}>
                                {hasConfiguredKey ? '✔ Lista para copiar' : '⚠ No configurada en .env'}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2 bg-black/40 p-3 rounded-xl border border-white/5">
                        <code className="text-sm text-orange-300 flex-1 font-mono truncate">
                            {loadingKey
                                ? 'Cargando llave...'
                                : showKey
                                    ? API_KEY
                                    : hasConfiguredKey
                                        ? `••••••••••••••••••••${API_KEY.slice(-4)}`
                                        : API_KEY}
                        </code>
                        <button 
                            onClick={() => setShowKey(!showKey)}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors shrink-0"
                            title={showKey ? "Ocultar" : "Mostrar"}
                        >
                            {showKey ? <EyeOff className="w-4 h-4 text-slate-400" /> : <Eye className="w-4 h-4 text-slate-400" />}
                        </button>
                        <button 
                            onClick={() => handleCopy(API_KEY, 'key')}
                            disabled={!hasConfiguredKey}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 rounded-lg transition-colors text-xs font-bold text-orange-200 disabled:opacity-40 shrink-0"
                            title="Copiar Key"
                        >
                            {copied === 'key' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-orange-300" />}
                            <span>{copied === 'key' ? '¡Copiada!' : 'Copiar Key'}</span>
                        </button>
                    </div>
                    <div className="text-xs text-slate-500 mt-3 space-y-1 bg-black/20 p-3 rounded-lg border border-white/5">
                        <strong className="text-emerald-400 mb-1 block">💡 Instrucciones de Uso:</strong>
                        <p>Esta llave coincide con <code className="text-slate-300 bg-white/10 px-1 rounded">WEBHOOK_API_KEY</code> en tu archivo <code className="text-slate-300 bg-white/10 px-1 rounded">.env</code>. Los ejemplos de código abajo ya la incluyen lista para pegar.</p>
                        <p>Envíala en las cabeceras HTTP de tus peticiones:</p>
                        <ul className="list-disc pl-4 space-y-1 mt-1 text-slate-400">
                            <li>Como Header: <code className="text-slate-300">x-api-key: tu_llave</code></li>
                            <li>Como Header: <code className="text-slate-300">Authorization: Bearer tu_llave</code></li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Snippets de Código */}
            <div className="premium-glass rounded-2xl border border-app-border/30 overflow-hidden flex flex-col flex-1 min-h-[400px]">
                <div className="flex border-b border-app-border/30 bg-black/20">
                    {[
                        { id: 'gas', label: 'Google Apps Script' },
                        { id: 'go', label: 'Go (Golang)' },
                        { id: 'node', label: 'Node.js' },
                        { id: 'curl', label: 'cURL / Zapier' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-6 py-4 text-sm font-medium transition-colors border-b-2 ${
                                activeTab === tab.id 
                                    ? 'border-emerald-500 text-emerald-400 bg-white/5' 
                                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/5'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 bg-[#0d1117] p-6">
                    <button 
                        onClick={() => handleCopy(snippets[activeTab], 'snippet')}
                        className="absolute top-4 right-4 flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors text-xs text-white"
                    >
                        {copied === 'snippet' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        {copied === 'snippet' ? 'Copiado!' : 'Copiar código'}
                    </button>
                    <pre className="text-sm text-slate-300 font-mono overflow-x-auto h-full">
                        <code>{snippets[activeTab]}</code>
                    </pre>
                </div>
            </div>
        </div>
    );
}
