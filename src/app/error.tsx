'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

export default function ErrorBoundary({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('[BotMaRe ErrorBoundary] Caught error:', error);
    }, [error]);

    return (
        <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-4 shadow-lg shadow-red-500/10 animate-bounce">
                <AlertTriangle size={32} />
            </div>
            <h2 className="text-xl font-black text-white mb-2">No se pudo cargar la vista</h2>
            <p className="text-xs text-app-text-muted max-w-md mb-4 leading-relaxed">
                Ocurrió un problema temporal al cargar los recursos de esta página o se perdió la conexión con el servidor.
            </p>
            {error?.message && (
                <div className="text-[11px] font-mono text-red-300 bg-black/50 border border-red-500/20 rounded-xl px-4 py-2.5 mb-6 max-w-lg break-all">
                    {error.message}
                </div>
            )}
            <div className="flex items-center gap-3">
                <button
                    onClick={() => reset()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-lg shadow-purple-500/20 active:scale-95"
                >
                    <RefreshCw size={14} /> Reintentar Carga
                </button>
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all"
                >
                    <Home size={14} /> Volver al Inicio
                </Link>
            </div>
        </div>
    );
}
