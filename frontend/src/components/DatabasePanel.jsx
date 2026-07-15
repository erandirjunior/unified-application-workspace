import React, { useState, useEffect, useRef } from 'react';
import DatabaseConfigView from '../DatabaseConfigView';
import SaveRequestForm from '../views/SaveRequestForm';
import { API_BASE } from '../utils/config';

export default function DatabasePanel({ t, collection, selectedDbAction, setSelectedDbAction, dbForm, setDbForm, onUpdateDbRequests, rightPanelSize, setRightPanelSize, activeEnvForDisplay }) {
  const [dbExecutionResult, setDbExecutionResult] = useState(null);
  const [dbLogs, setDbLogs] = useState([]);
  const [dbIsRunning, setDbIsRunning] = useState(false);
  const dbAbortRef = useRef(null);

  const updateDbField = (field, value) => setDbForm(prev => ({ ...prev, [field]: value }));

  // Persistir alterações do formulário automaticamente
  useEffect(() => {
    if (selectedDbAction && onUpdateDbRequests) {
      const newList = (collection.dbRequests || []).map(a => a.id === selectedDbAction.id ? dbForm : a);
      if (JSON.stringify(newList) !== JSON.stringify(collection.dbRequests || [])) onUpdateDbRequests(collection.id, newList);
    }
  }, [dbForm]);

  // Resetar estado ao trocar de ação selecionada
  useEffect(() => {
    if (dbAbortRef.current) { dbAbortRef.current.abort(); dbAbortRef.current = null; }
    setDbIsRunning(false); setDbExecutionResult(null); setDbLogs([]);
  }, [selectedDbAction?.id]);

  const getEnvVars = () => Object.fromEntries((activeEnvForDisplay?.variables || []).filter(v => v.key).map(v => [v.key, v.value]));

  const handleRun = () => {
    setDbIsRunning(true); setDbExecutionResult(null); setDbLogs([]);
    if (rightPanelSize === 'minimized') setRightPanelSize('normal');

    const isLoadTest = parseInt(dbForm.totalRequests || 1) > 1 || parseInt(dbForm.duration || 0) > 1;

    if (isLoadTest) {
      const controller = new AbortController();
      dbAbortRef.current = controller;
      fetch(`${API_BASE}/db/execute`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...dbForm, variables: getEnvVars() }), signal: controller.signal })
        .then(async (response) => {
          const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
          while (true) { const { value, done } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true }); const lines = buffer.split('\n'); buffer = lines.pop();
            lines.forEach(line => { if (!line.trim()) return; try { const data = JSON.parse(line); if (data.type === 'summary') setDbExecutionResult(data); else if (data.type === 'error') setDbExecutionResult({ success: false, error: data.error }); else setDbLogs(prev => [data, ...prev]); } catch (e) {} });
          }
          setDbIsRunning(false); dbAbortRef.current = null;
        }).catch(err => { if (err.name !== 'AbortError') setDbExecutionResult({ success: false, error: err.message }); else setDbExecutionResult(prev => prev || { success: true, cancelled: true }); setDbIsRunning(false); dbAbortRef.current = null; });
    } else {
      fetch(`${API_BASE}/db/execute`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...dbForm, variables: getEnvVars() }) })
        .then(res => res.json())
        .then(data => { setDbExecutionResult(data); setDbIsRunning(false); })
        .catch(err => { setDbExecutionResult({ success: false, error: err.message }); setDbIsRunning(false); });
    }
  };

  const handleStop = () => { if (dbAbortRef.current) { dbAbortRef.current.abort(); setDbIsRunning(false); } };

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Coluna principal: formulário */}
      {rightPanelSize !== 'maximized' && (
        <div className="flex-1 flex flex-col border-r theme-border theme-base overflow-hidden p-6 custom-scrollbar">
          {selectedDbAction ? (
            <>
              <div className="max-w-[1100px] w-full mx-auto">
                <SaveRequestForm onSaveRequest={() => { const newList = (collection.dbRequests || []).map(a => a.id === selectedDbAction.id ? dbForm : a); onUpdateDbRequests(collection.id, newList); }} requestName={dbForm.name} setRequestName={(v) => updateDbField('name', v)} method="DB" setMethod={() => {}} onRun={handleRun} onClose={() => setSelectedDbAction(null)} t={t} />
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar max-w-[1100px] w-full mx-auto px-4">
                <DatabaseConfigView t={t} dbForm={dbForm} updateDbField={updateDbField} />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-4">
              <svg className="w-16 h-16 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" /></svg>
              <p className="text-sm font-medium">{t.collection?.exploreTitle || 'Select a Query to get started'}</p>
            </div>
          )}
        </div>
      )}

      {/* Coluna direita: Resultado da execução */}
      <div className={`flex flex-col theme-surface transition-all duration-500 border-l theme-border ${rightPanelSize === 'maximized' ? 'flex-1' : rightPanelSize === 'minimized' ? 'w-12' : 'w-[clamp(350px,35%,500px)]'}`}>
        <div className={`p-4 border-b theme-border shrink-0 flex items-center gap-3 ${rightPanelSize === 'minimized' ? 'flex-col !p-2' : ''}`}>
          {rightPanelSize !== 'minimized' && <h3 className="text-[10px] font-black uppercase tracking-widest text-violet-400 flex-1">{t.config?.panels?.execution || 'Execution'}</h3>}
          <div className={`flex gap-1 ${rightPanelSize === 'minimized' ? 'flex-col mt-auto' : ''}`}>
            <button onClick={() => setRightPanelSize(rightPanelSize === 'maximized' ? 'normal' : 'maximized')} className="p-2 text-slate-500 hover:text-violet-400 hover:bg-white/5 rounded-lg transition-colors" title={rightPanelSize === 'maximized' ? t.config?.panels?.restore : t.config?.panels?.maximize}>
              {rightPanelSize === 'maximized' ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 9h6m-6 6h6M4 4h16v16H4V4z"/></svg> : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 8V4h4M4 16v4h4M16 4h4v4M16 20h4v-4"/></svg>}
            </button>
            <button onClick={() => setRightPanelSize(rightPanelSize === 'minimized' ? 'normal' : 'minimized')} className="p-2 text-slate-500 hover:text-violet-400 hover:bg-white/5 rounded-lg transition-colors" title={rightPanelSize === 'minimized' ? t.config?.panels?.expand : t.config?.panels?.collapse}>
              {rightPanelSize === 'minimized' ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/></svg> : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg>}
            </button>
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto custom-scrollbar p-4 ${rightPanelSize === 'minimized' ? 'hidden' : 'block'}`}>
          {dbIsRunning ? (
            <div className="flex flex-col items-center text-slate-500 gap-3 py-8">
              <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs font-medium">Executing query...{dbLogs.length > 0 && ` (${dbLogs.length} executed)`}</p>
              <button onClick={handleStop} className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-700 transition-all">Stop</button>
            </div>
          ) : dbExecutionResult ? (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Load test summary */}
              {dbExecutionResult.type === 'summary' && (
                <div className="p-4 rounded-xl border bg-violet-600/10 border-violet-500/20 space-y-2">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"/></svg>
                    <span className="text-sm font-black uppercase text-violet-400">Load Test Complete</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="text-center p-2 theme-elevated rounded-lg">
                      <p className="text-lg font-black text-emerald-400">{dbExecutionResult.totalSuccess}</p>
                      <p className="text-[9px] text-slate-500 uppercase">Success</p>
                    </div>
                    <div className="text-center p-2 theme-elevated rounded-lg">
                      <p className="text-lg font-black text-rose-400">{dbExecutionResult.totalErrors}</p>
                      <p className="text-[9px] text-slate-500 uppercase">Errors</p>
                    </div>
                    <div className="text-center p-2 theme-elevated rounded-lg">
                      <p className="text-lg font-black theme-text">{dbExecutionResult.totalDuration?.toFixed(1)}s</p>
                      <p className="text-[9px] text-slate-500 uppercase">Duration</p>
                    </div>
                  </div>
                  {dbLogs.length > 0 && (
                    <div className="pt-2 border-t theme-border max-h-[300px] overflow-y-auto custom-scrollbar space-y-1">
                      {dbLogs.slice(0, 100).map((log, i) => (
                        <div key={i} className={`flex items-center gap-2 px-2 py-1 text-[10px] font-mono rounded ${log.success ? 'text-slate-400' : 'text-rose-400'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${log.success ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                          <span>#{log.seq}</span>
                          <span className="text-slate-600">{log.duration}ms</span>
                          {log.rowsAffected !== undefined && <span className="text-slate-500">{log.rowsAffected} row{log.rowsAffected !== 1 ? 's' : ''}</span>}
                          {log.error && <span className="text-rose-400 truncate">{log.error}</span>}
                        </div>
                      ))}
                      {dbLogs.length > 100 && <p className="text-[9px] text-slate-600 text-center py-1">+ {dbLogs.length - 100} more...</p>}
                    </div>
                  )}
                </div>
              )}

              {/* Resultado com erro */}
              {!dbExecutionResult.success && dbExecutionResult.type !== 'summary' && (
                <div className="p-4 rounded-xl border bg-rose-500/5 border-rose-500/20">
                  <div className="flex items-center gap-2 mb-2">
                    <svg className="w-5 h-5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
                    <span className="text-sm font-black uppercase text-rose-500">Error</span>
                  </div>
                  <p className="text-xs text-rose-400 font-mono">{dbExecutionResult.error}</p>
                </div>
              )}

              {/* Resultado com sucesso */}
              {dbExecutionResult.success && dbExecutionResult.response && (
                <div className="space-y-3">
                  {/* Metadados do resultado */}
                  <div className="flex items-center justify-between p-3 rounded-xl border bg-violet-600/10 border-violet-500/20">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"/></svg>
                      <span className="text-xs font-bold text-violet-400">{dbExecutionResult.response.rowCount} row{dbExecutionResult.response.rowCount !== 1 ? 's' : ''}</span>
                    </div>
                    {dbExecutionResult.duration && <span className="text-[10px] font-mono text-slate-500">{dbExecutionResult.duration}ms</span>}
                  </div>

                  {/* Tabela de resultados */}
                  {dbExecutionResult.response.columns && dbExecutionResult.response.columns.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-violet-500/20 custom-scrollbar">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="bg-violet-600/10 border-b border-violet-500/20">
                            {dbExecutionResult.response.columns.map((col, i) => (
                              <th key={i} className="px-3 py-2 text-left text-[9px] font-black uppercase tracking-wider text-violet-400 whitespace-nowrap">{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(dbExecutionResult.response.rows || []).map((row, rowIdx) => (
                            <tr key={rowIdx} className={`border-b border-violet-500/10 ${rowIdx % 2 === 0 ? 'bg-slate-900/30' : 'bg-slate-900/10'} hover:bg-violet-600/5 transition-colors`}>
                              {dbExecutionResult.response.columns.map((col, colIdx) => (
                                <td key={colIdx} className="px-3 py-1.5 font-mono text-slate-300 whitespace-nowrap max-w-[300px] truncate" title={String(row[col] ?? '')}>
                                  {row[col] === null ? <span className="text-slate-600 italic">NULL</span> : String(row[col])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Caso sem colunas (ex: INSERT, UPDATE) */}
                  {(!dbExecutionResult.response.columns || dbExecutionResult.response.columns.length === 0) && (
                    <div className="p-4 rounded-xl border bg-violet-600/10 border-violet-500/20 text-center">
                      <p className="text-xs text-violet-400 font-medium">Query executed successfully</p>
                      <p className="text-[10px] text-slate-500 mt-1">{dbExecutionResult.response.rowCount} row{dbExecutionResult.response.rowCount !== 1 ? 's' : ''} affected</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
              <svg className="w-10 h-10 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" /></svg>
              <p className="text-xs font-medium">{t?.report?.firing || 'Awaiting execution...'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
