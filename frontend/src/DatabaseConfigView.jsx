import React, { useState } from 'react';

export default function DatabaseConfigView({ t, dbForm, updateDbField }) {
  const [isConnectionOpen, setIsConnectionOpen] = useState(true);
  const [isQueryOpen, setIsQueryOpen] = useState(true);
  const [isVarsModalOpen, setIsVarsModalOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="animate-in fade-in duration-500 max-w-[1100px] space-y-4">

      {/* Botão de Variáveis Dinâmicas */}
      <div className="flex justify-end">
        <button
          onClick={() => setIsVarsModalOpen(true)}
          className="px-2 theme-elevated text-sm font-bold text-blue-500 hover:text-blue-400 flex items-center gap-2 transition-colors rounded-xl shadow-md border theme-border"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {t?.config?.variables || 'Variáveis Dinâmicas'}
        </button>
      </div>

      {/* Conexão */}
      <div className="collapse-card !mb-0 shadow-lg overflow-hidden border theme-border transition-all">
        <button
          className="collapse-trigger w-full text-left !py-4 px-6 theme-elevated flex justify-between items-center"
          onClick={() => setIsConnectionOpen(!isConnectionOpen)}
        >
          <span className="text-sm font-black uppercase tracking-widest text-violet-400">
            {t?.database?.connection || 'Connection'}
          </span>
          <svg className={`w-3 h-3 transition-transform duration-300 ${isConnectionOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <div className={`collapse-content ${isConnectionOpen ? 'show border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <div className="collapse-inner">
            <div className="p-4 theme-surface space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.driver || 'Database'}</label>
                  <select
                    className="input-base !py-3.5 !px-5 text-base font-bold rounded-xl shadow-md theme-elevated"
                    value={dbForm.dbDriver || 'postgres'}
                    onChange={(e) => updateDbField('dbDriver', e.target.value)}
                  >
                    <option value="postgres">PostgreSQL</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.host || 'Host'}</label>
                  <input
                    type="text"
                    className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                    placeholder="localhost"
                    value={dbForm.dbHost || ''}
                    onChange={(e) => updateDbField('dbHost', e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.port || 'Port'}</label>
                  <input
                    type="text"
                    className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                    placeholder="5432"
                    value={dbForm.dbPort || ''}
                    onChange={(e) => updateDbField('dbPort', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.username || 'Username'}</label>
                  <input
                    type="text"
                    className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                    placeholder="postgres"
                    value={dbForm.dbUser || ''}
                    onChange={(e) => updateDbField('dbUser', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.password || 'Password'}</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="input-base !py-3.5 !px-5 !pr-12 font-mono text-sm rounded-xl theme-surface w-full"
                      placeholder="••••••••"
                      value={dbForm.dbPassword || ''}
                      onChange={(e) => updateDbField('dbPassword', e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors p-1"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.59 6.59m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.database || 'Database'}</label>
                  <input
                    type="text"
                    className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                    placeholder="mydb"
                    value={dbForm.dbName || ''}
                    onChange={(e) => updateDbField('dbName', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">SSL Mode</label>
                  <select
                    className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-elevated"
                    value={dbForm.dbSslMode || 'disable'}
                    onChange={(e) => updateDbField('dbSslMode', e.target.value)}
                  >
                    <option value="disable">Disable</option>
                    <option value="require">Require</option>
                    <option value="verify-ca">Verify CA</option>
                    <option value="verify-full">Verify Full</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Query */}
      <div className="collapse-card !mb-0 shadow-lg overflow-hidden border theme-border transition-all ring-1 ring-violet-500/20 border-violet-500/30">
        <button
          className="collapse-trigger w-full text-left !py-4 px-6 theme-elevated flex justify-between items-center"
          onClick={() => setIsQueryOpen(!isQueryOpen)}
        >
          <span className="text-sm font-black uppercase tracking-widest text-violet-400">
            {t?.database?.query || 'Query'}
          </span>
          <svg className={`w-3 h-3 transition-transform duration-300 ${isQueryOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <div className={`collapse-content ${isQueryOpen ? 'show border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <div className="collapse-inner">
            <div className="p-4 theme-surface space-y-4">
              <textarea
                className="input-base font-mono text-sm min-h-[200px] !theme-base !text-violet-300 border-none shadow-xl p-4 rounded-2xl w-full"
                placeholder="SELECT * FROM users WHERE id = {{userId}};"
                value={dbForm.dbQuery || ''}
                onChange={(e) => updateDbField('dbQuery', e.target.value)}
              />
              <p className="text-[10px] text-slate-500">
                {t?.database?.queryHint || 'Use {{variable}} syntax to inject environment variables or dynamic variables into your query.'}
              </p>

              {/* Load test parameters */}
              <div className="grid grid-cols-2 gap-4 pt-3 border-t theme-border">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.queriesPerSec || 'Queries/s'}</label>
                  <input type="number" min="1" className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface" value={dbForm.totalRequests || 1} onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) updateDbField('totalRequests', v); }} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.database?.duration || t?.config?.duration || 'Duration (s)'}</label>
                  <input type="number" min="1" className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface" value={dbForm.duration || 1} onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) updateDbField('duration', v); }} />
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                {t?.database?.loadHint || 'Set queries/s > 1 or duration > 1 to enable load testing mode with streaming results.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Variáveis Dinâmicas */}
      {isVarsModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-2xl shadow-2xl border border-[#161E31] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-4 border-b theme-border flex justify-between items-center theme-elevated">
              <h3 className="text-lg font-bold theme-text">{t?.config?.dynamicVars?.title || 'Variáveis Dinâmicas'}</h3>
              <button onClick={() => setIsVarsModalOpen(false)} className="text-slate-400 hover:text-rose-500 transition-colors p-2 text-2xl">&times;</button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
              <p className="text-xs text-slate-500">{t?.config?.dynamicVars?.usage || 'Utilize a sintaxe {{variavel}} em qualquer campo.'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { v: 'uuid', d: t?.config?.dynamicVars?.uuid || 'UUID v4 único por requisição' },
                  { v: 'timestamp', d: t?.config?.dynamicVars?.timestamp || 'Unix Epoch (segundos)' },
                  { v: 'int:min:max', d: t?.config?.dynamicVars?.int || 'Inteiro' },
                  { v: 'float:min:max', d: t?.config?.dynamicVars?.float || 'Float' },
                  { v: 'string:len', d: t?.config?.dynamicVars?.string || 'String aleatória' },
                  { v: 'name', d: t?.config?.dynamicVars?.name || 'Nome aleatório real' }
                ].map((item, i) => (
                  <div key={i} className="p-3 theme-elevated border theme-border rounded-xl">
                    <code className="text-blue-600 dark:text-blue-400 font-bold block text-xs">{`{{${item.v}}}`}</code>
                    <span className="text-[10px] text-slate-500">{item.d}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 p-3 theme-elevated border theme-border rounded-xl">
                <p className="text-[10px] font-bold text-violet-400 uppercase tracking-widest mb-2">{t?.database?.envVarsTitle || t?.aws?.envVarsTitle || 'Environment Variables'}</p>
                <p className="text-xs text-slate-500">{t?.database?.envVarsDescription || t?.aws?.envVarsDescription || 'Use {{variable_name}} to reference variables defined in the active environment.'}</p>
              </div>
            </div>
            <div className="p-4 theme-elevated border-t theme-border flex justify-end">
              <button onClick={() => setIsVarsModalOpen(false)} className="px-6 py-2.5 bg-violet-600 text-white rounded-xl font-bold text-sm">{t?.config?.done || 'Entendi'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
