import React, { useState, useEffect, useRef } from 'react';
import AwsConfigView from '../AwsConfigView';
import SaveRequestForm from '../views/SaveRequestForm';
import { API_BASE } from '../utils/config';

function AwsLogItem({ log }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`rounded-lg border transition-all ${log.success ? 'border-emerald-500/10 hover:border-emerald-500/30' : 'border-rose-500/10 hover:border-rose-500/30'}`}>
      <div onClick={() => setExpanded(!expanded)} className="flex items-center gap-2 px-3 py-2 cursor-pointer">
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${log.success ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
        <span className="text-[9px] font-mono text-slate-600">{log.timestamp}</span>
        <span className="text-[10px] font-mono text-slate-400 truncate flex-1">{log.messageId || log.error || '—'}</span>
        <span className="text-[9px] font-mono text-slate-600">{log.responseTime}ms</span>
        <svg className={`w-3 h-3 text-slate-500 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"/></svg>
      </div>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 border-t theme-border pt-2">
          {log.messageId && <p className="text-[10px] text-slate-400">Message ID: <span className="font-mono text-emerald-400">{log.messageId}</span></p>}
          {log.groupId && <p className="text-[10px] text-slate-400">Group ID: <span className="font-mono text-blue-400">{log.groupId}</span></p>}
          {log.dedupId && <p className="text-[10px] text-slate-400">Dedup ID: <span className="font-mono text-blue-400">{log.dedupId}</span></p>}
          {log.error && <p className="text-[10px] text-rose-400 font-mono">{log.error}</p>}
          <div>
            <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Body</p>
            <pre className="text-[10px] bg-slate-100 dark:bg-slate-950 p-2 rounded-lg text-blue-700 dark:text-blue-300 overflow-x-auto border border-slate-200 dark:border-slate-800 font-mono max-h-32 overflow-y-auto">{log.body}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

function AwsReceivedMessageItem({ message }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState('');
  const copyToClip = (text, label) => { navigator.clipboard.writeText(text); setCopied(label); setTimeout(() => setCopied(''), 1500); };
  let parsedBody = null, bodyDisplay = message.body || '';
  try { parsedBody = JSON.parse(message.body); bodyDisplay = JSON.stringify(parsedBody, null, 2); } catch (e) {}
  return (
    <div className="rounded-lg border border-blue-500/10 hover:border-blue-500/30 transition-all">
      <div onClick={() => setExpanded(!expanded)} className="flex items-center gap-2 px-3 py-2 cursor-pointer">
        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-blue-500"></span>
        {message.deleted && <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-rose-500" title="Deleted"></span>}
        <span className="text-[10px] font-mono text-slate-400 truncate flex-1">{message.messageId}</span>
        {message.timestamp && <span className="text-[9px] font-mono text-slate-600">{message.timestamp}</span>}
        <svg className={`w-3 h-3 text-slate-500 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"/></svg>
      </div>
      {expanded && (
        <div className="px-3 pb-3 space-y-2 border-t theme-border pt-2">
          <p className="text-[10px] text-slate-400">Message ID: <span className="font-mono text-blue-400 text-[9px]">{message.messageId}</span></p>
          {message.md5OfBody && <p className="text-[10px] text-slate-400">MD5: <span className="font-mono text-slate-600 text-[9px]">{message.md5OfBody}</span></p>}
          {message.deleted !== undefined && <p className="text-[10px] text-slate-400">Deleted: <span className={`font-bold ${message.deleted ? 'text-emerald-400' : 'text-rose-400'}`}>{message.deleted ? 'Yes' : 'No'}</span></p>}
          {message.attributes && Object.keys(message.attributes).length > 0 && (
            <div><p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Attributes</p>
              <div className="text-[10px] space-y-0.5">{Object.entries(message.attributes).map(([k, v]) => (<p key={k} className="text-slate-500"><span className="font-bold text-slate-400">{k}:</span> <span className="font-mono">{v}</span></p>))}</div>
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-[9px] font-bold text-slate-500 uppercase">Body {parsedBody ? <span className="text-emerald-500 normal-case">(JSON)</span> : ''}</p>
              <button onClick={(e) => { e.stopPropagation(); copyToClip(message.body, 'body'); }} className={`text-[8px] font-bold px-2 py-0.5 rounded transition-all ${copied === 'body' ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-500 hover:text-blue-400 bg-white/5'}`}>{copied === 'body' ? '✓ Copied' : 'Copy'}</button>
            </div>
            <pre className="text-[10px] bg-slate-100 dark:bg-slate-950 p-2 rounded-lg text-emerald-700 dark:text-emerald-300 overflow-x-auto border border-slate-200 dark:border-slate-800 font-mono max-h-48 overflow-y-auto">{bodyDisplay}</pre>
          </div>
          {message.receiptHandle && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[9px] font-bold text-slate-500 uppercase">Receipt Handle</p>
                <button onClick={(e) => { e.stopPropagation(); copyToClip(message.receiptHandle, 'receipt'); }} className={`text-[8px] font-bold px-2 py-0.5 rounded transition-all ${copied === 'receipt' ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-500 hover:text-blue-400 bg-white/5'}`}>{copied === 'receipt' ? '✓ Copied' : 'Copy'}</button>
              </div>
              <pre className="text-[9px] bg-slate-100 dark:bg-slate-950 p-2 rounded-lg text-slate-500 overflow-x-auto border border-slate-200 dark:border-slate-800 font-mono max-h-12 overflow-y-auto">{message.receiptHandle}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Gráfico de throughput com line chart e eixos claros
function ThroughputChart({ logs }) {
  if (!logs || logs.length < 3) return null;
  const perSecond = {};
  logs.forEach(log => { const ts = log.timestamp || ''; perSecond[ts] = (perSecond[ts] || 0) + 1; });
  const entries = Object.entries(perSecond).reverse().slice(-20);
  if (entries.length < 2) return null;
  const maxVal = Math.max(...entries.map(([,v]) => v), 1);
  const avgVal = (entries.reduce((s, [,v]) => s + v, 0) / entries.length).toFixed(1);
  const totalMsgs = entries.reduce((s, [,v]) => s + v, 0);
  const chartH = 80;

  // Gera pontos SVG para o line chart
  const points = entries.map(([, count], i) => {
    const x = (i / (entries.length - 1)) * 100;
    const y = chartH - (count / maxVal) * (chartH - 10);
    return `${x},${y}`;
  }).join(' ');

  // Área preenchida
  const areaPoints = `0,${chartH} ${points} 100,${chartH}`;

  return (
    <div className="space-y-2 p-3 theme-elevated border theme-border rounded-xl">
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Throughput</h4>
        <div className="flex gap-3">
          <span className="text-[9px] text-slate-500">Avg: <span className="font-bold text-amber-400">{avgVal}</span> msg/s</span>
          <span className="text-[9px] text-slate-500">Peak: <span className="font-bold text-emerald-400">{maxVal}</span> msg/s</span>
          <span className="text-[9px] text-slate-500">Total: <span className="font-bold theme-text">{totalMsgs}</span></span>
        </div>
      </div>
      <div className="relative">
        {/* Eixo Y labels */}
        <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-[8px] text-slate-500 font-mono pr-1" style={{ width: '24px' }}>
          <span>{maxVal}</span>
          <span>{Math.round(maxVal / 2)}</span>
          <span>0</span>
        </div>
        {/* Chart */}
        <div className="ml-7">
          <svg viewBox={`0 0 100 ${chartH}`} className="w-full h-20 overflow-visible" preserveAspectRatio="none">
            {/* Grid lines */}
            <line x1="0" y1={chartH / 2} x2="100" y2={chartH / 2} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="0.3" strokeDasharray="2,2" />
            <line x1="0" y1="10" x2="100" y2="10" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="0.3" strokeDasharray="2,2" />
            {/* Area fill */}
            <polygon points={areaPoints} className="fill-amber-500/10" />
            {/* Line */}
            <polyline points={points} fill="none" className="stroke-amber-500" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Dots */}
            {entries.map(([, count], i) => {
              const x = (i / (entries.length - 1)) * 100;
              const y = chartH - (count / maxVal) * (chartH - 10);
              return <circle key={i} cx={x} cy={y} r="1.5" className="fill-amber-500" />;
            })}
          </svg>
          {/* Eixo X labels */}
          <div className="flex justify-between text-[8px] text-slate-500 font-mono mt-1">
            <span>{entries[0]?.[0]}</span>
            {entries.length > 4 && <span>{entries[Math.floor(entries.length / 2)]?.[0]}</span>}
            <span>{entries[entries.length - 1]?.[0]}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AwsLogsList({ awsLogs, awsLogFilter, setAwsLogFilter, maxItems }) {
  const filtered = awsLogFilter
    ? awsLogs.filter(log => (log.messageId || '').toLowerCase().includes(awsLogFilter.toLowerCase()) || (log.body || '').toLowerCase().includes(awsLogFilter.toLowerCase()) || (log.error || '').toLowerCase().includes(awsLogFilter.toLowerCase()))
    : awsLogs;
  const items = maxItems ? filtered.slice(0, maxItems) : filtered;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Messages ({filtered.length}{awsLogFilter ? ` / ${awsLogs.length}` : ''})</h4>
      </div>
      {awsLogs.length > 5 && setAwsLogFilter && (
        <input type="text" className="input-base !py-1.5 text-[10px] w-full" placeholder="Filter by message ID or body content..." value={awsLogFilter} onChange={(e) => setAwsLogFilter(e.target.value)} />
      )}
      <div className="space-y-1 max-h-[600px] overflow-y-auto custom-scrollbar">
        {items.map((log, i) => (
          log.messageId && !('success' in log) && log.body
            ? <AwsReceivedMessageItem key={log.messageId || i} message={log} />
            : <AwsLogItem key={i} log={log} />
        ))}
        {maxItems && filtered.length > maxItems && <p className="text-[9px] text-slate-600 text-center py-2">+ {filtered.length - maxItems} more...</p>}
      </div>
    </div>
  );
}

export default function AwsPanel({ t, collection, selectedAwsAction, setSelectedAwsAction, awsForm, setAwsForm, onUpdateAwsRequests, rightPanelSize, setRightPanelSize, activeEnvForDisplay }) {
  const [awsExecutionResult, setAwsExecutionResult] = useState(null);
  const [awsLogs, setAwsLogs] = useState([]);
  const [awsLogFilter, setAwsLogFilter] = useState('');
  const [awsIsRunning, setAwsIsRunning] = useState(false);
  const awsAbortRef = useRef(null);

  const updateAwsField = (field, value) => setAwsForm(prev => ({ ...prev, [field]: value }));

  useEffect(() => {
    if (selectedAwsAction && onUpdateAwsRequests) {
      const newList = (collection.awsRequests || []).map(a => a.id === selectedAwsAction.id ? awsForm : a);
      if (JSON.stringify(newList) !== JSON.stringify(collection.awsRequests || [])) onUpdateAwsRequests(collection.id, newList);
    }
  }, [awsForm]);

  useEffect(() => {
    if (awsAbortRef.current) { awsAbortRef.current.abort(); awsAbortRef.current = null; }
    setAwsIsRunning(false); setAwsExecutionResult(null); setAwsLogs([]); setAwsLogFilter('');
  }, [selectedAwsAction?.id]);

  const getEnvVars = () => Object.fromEntries((activeEnvForDisplay?.variables || []).filter(v => v.key).map(v => [v.key, v.value]));

  const handleRun = () => {
    setAwsIsRunning(true); setAwsExecutionResult(null);
    if (rightPanelSize === 'minimized') setRightPanelSize('normal');
    const isLoadTest = parseInt(awsForm.totalRequests || 1) > 1 || parseInt(awsForm.duration || 0) > 1;
    const isDrainReceive = awsForm.awsAction === 'receiveMessage' && parseInt(awsForm.duration || 0) > 0;
    if (isLoadTest || isDrainReceive) {
      const controller = new AbortController();
      awsAbortRef.current = controller;
      setAwsLogs([]);
      fetch(`${API_BASE}/aws/execute`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...awsForm, variables: getEnvVars() }), signal: controller.signal })
        .then(async (response) => {
          const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
          while (true) { const { value, done } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true }); const lines = buffer.split('\n'); buffer = lines.pop();
            lines.forEach(line => { if (!line.trim()) return; try { const data = JSON.parse(line); if (data.type === 'summary') setAwsExecutionResult(data); else if (data.type === 'error') setAwsExecutionResult({ success: false, error: data.error }); else setAwsLogs(prev => [data, ...prev]); } catch (e) {} });
          }
          setAwsIsRunning(false); awsAbortRef.current = null;
        }).catch(err => { if (err.name !== 'AbortError') setAwsExecutionResult({ success: false, error: err.message }); else setAwsExecutionResult(prev => prev || { success: true, cancelled: true }); setAwsIsRunning(false); awsAbortRef.current = null; });
    } else {
      setAwsLogs([]);
      fetch(`${API_BASE}/aws/execute`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...awsForm, variables: getEnvVars() }) })
        .then(res => res.json()).then(data => { setAwsExecutionResult(data); setAwsIsRunning(false); })
        .catch(err => { setAwsExecutionResult({ success: false, error: err.message }); setAwsIsRunning(false); });
    }
  };

  const handleStop = () => { if (awsAbortRef.current) { awsAbortRef.current.abort(); setAwsIsRunning(false); setAwsExecutionResult(prev => ({ ...prev, success: true, cancelled: true, totalReceived: awsLogs.length })); } };
  const handleExport = () => { const blob = new Blob([JSON.stringify(awsLogs.map(({ type, ...r }) => r), null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `aws-${awsForm.awsAction}-${Date.now()}.json`; a.click(); URL.revokeObjectURL(url); };

  return (
    <div className="flex-1 flex overflow-hidden">
      {rightPanelSize !== 'maximized' && (
        <div className="flex-1 flex flex-col border-r theme-border theme-base overflow-hidden p-6 custom-scrollbar">
          {selectedAwsAction ? (
            <>
              <div className="max-w-[1100px] w-full mx-auto">
                <SaveRequestForm onSaveRequest={() => { const newList = (collection.awsRequests || []).map(a => a.id === selectedAwsAction.id ? awsForm : a); onUpdateAwsRequests(collection.id, newList); }} requestName={awsForm.name} setRequestName={(v) => updateAwsField('name', v)} method="AWS" setMethod={() => {}} onRun={handleRun} onClose={() => setSelectedAwsAction(null)} t={t} />
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar max-w-[1100px] w-full mx-auto px-4">
                <AwsConfigView t={t}
                  awsAccessKey={awsForm.awsAccessKey} setAwsAccessKey={(v) => updateAwsField('awsAccessKey', v)}
                  awsSecretKey={awsForm.awsSecretKey} setAwsSecretKey={(v) => updateAwsField('awsSecretKey', v)}
                  awsSessionToken={awsForm.awsSessionToken} setAwsSessionToken={(v) => updateAwsField('awsSessionToken', v)}
                  awsRegion={awsForm.awsRegion} setAwsRegion={(v) => updateAwsField('awsRegion', v)}
                  awsService={awsForm.awsService} setAwsService={(v) => updateAwsField('awsService', v)}
                  awsAction={awsForm.awsAction} setAwsAction={(v) => updateAwsField('awsAction', v)}
                  sqsQueueUrl={awsForm.sqsQueueUrl} setSqsQueueUrl={(v) => updateAwsField('sqsQueueUrl', v)}
                  sqsMessageBody={awsForm.sqsMessageBody} setSqsMessageBody={(v) => updateAwsField('sqsMessageBody', v)}
                  sqsMessageGroupId={awsForm.sqsMessageGroupId} setSqsMessageGroupId={(v) => updateAwsField('sqsMessageGroupId', v)}
                  sqsDeduplicationId={awsForm.sqsDeduplicationId} setSqsDeduplicationId={(v) => updateAwsField('sqsDeduplicationId', v)}
                  sqsMaxMessages={awsForm.sqsMaxMessages} setSqsMaxMessages={(v) => updateAwsField('sqsMaxMessages', v)}
                  sqsWaitTime={awsForm.sqsWaitTime} setSqsWaitTime={(v) => updateAwsField('sqsWaitTime', v)}
                  totalRequests={awsForm.totalRequests} setTotalRequests={(v) => updateAwsField('totalRequests', v)}
                  duration={awsForm.duration} setDuration={(v) => updateAwsField('duration', v)}
                  deleteAfterReceive={awsForm.deleteAfterReceive} setDeleteAfterReceive={(v) => updateAwsField('deleteAfterReceive', v)}
                  extractions={awsForm.extractions} setExtractions={(v) => updateAwsField('extractions', v)}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-4">
              <svg className="w-16 h-16 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"/></svg>
              <p className="text-sm font-medium">{t.collection?.exploreTitle || 'Select an Action to get started'}</p>
            </div>
          )}
        </div>
      )}
      {/* Coluna 3: Execução */}
      <div className={`flex flex-col theme-surface transition-all duration-500 border-l theme-border ${rightPanelSize === 'maximized' ? 'flex-1' : rightPanelSize === 'minimized' ? 'w-12' : 'w-[clamp(350px,35%,500px)]'}`}>
        <div className={`p-4 border-b theme-border shrink-0 flex items-center gap-3 ${rightPanelSize === 'minimized' ? 'flex-col !p-2' : ''}`}>
          {rightPanelSize !== 'minimized' && <h3 className="text-[10px] font-black uppercase tracking-widest theme-text flex-1">{t.config.panels.execution}</h3>}
          {rightPanelSize !== 'minimized' && awsIsRunning && <button onClick={handleStop} className="px-3 py-1.5 text-[9px] font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg hover:bg-rose-500 hover:text-white transition-all uppercase tracking-wider">{t?.report?.stop || 'STOP'}</button>}
          {rightPanelSize !== 'minimized' && !awsIsRunning && awsLogs.length > 0 && <button onClick={handleExport} className="px-3 py-1.5 text-[9px] font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-lg hover:bg-blue-500 hover:text-white transition-all uppercase tracking-wider">Export JSON</button>}
          <div className={`flex gap-1 ${rightPanelSize === 'minimized' ? 'flex-col mt-auto' : ''}`}>
            <button onClick={() => setRightPanelSize(rightPanelSize === 'maximized' ? 'normal' : 'maximized')} className="p-2 text-slate-500 hover:theme-text-secondary hover:bg-white/5 rounded-lg transition-colors" title={rightPanelSize === 'maximized' ? t.config.panels.restore : t.config.panels.maximize}>
              {rightPanelSize === 'maximized' ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 9h6m-6 6h6M4 4h16v16H4V4z"/></svg> : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 8V4h4M4 16v4h4M16 4h4v4M16 20h4v-4"/></svg>}
            </button>
            <button onClick={() => setRightPanelSize(rightPanelSize === 'minimized' ? 'normal' : 'minimized')} className="p-2 text-slate-500 hover:theme-text-secondary hover:bg-white/5 rounded-lg transition-colors" title={rightPanelSize === 'minimized' ? t.config.panels.expand : t.config.panels.collapse}>
              {rightPanelSize === 'minimized' ? <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 19l-7-7 7-7m8 14l-7-7 7-7"/></svg> : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 5l7 7-7 7M5 5l7 7-7 7"/></svg>}
            </button>
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto custom-scrollbar p-4 ${rightPanelSize === 'minimized' ? 'hidden' : 'block'}`}>
          {awsIsRunning ? (
            <div className="space-y-4">
              <div className="flex flex-col items-center text-slate-500 gap-3 py-4">
                <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs font-medium">{awsForm.awsAction === 'receiveMessage' ? 'Draining queue...' : (t?.report?.firing || 'Executando...')}</p>
                {awsLogs.length > 0 && <p className="text-[10px] text-slate-600">{awsLogs.length} {awsForm.awsAction === 'receiveMessage' ? 'received' : 'sent'}</p>}
              </div>
              {awsLogs.length > 0 && <ThroughputChart logs={awsLogs} />}
              {awsLogs.length > 0 && <AwsLogsList awsLogs={awsLogs} awsLogFilter="" setAwsLogFilter={null} maxItems={50} />}
            </div>
          ) : awsExecutionResult ? (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className={`p-4 rounded-xl border ${awsExecutionResult.success ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20'}`}>
                <div className="flex items-center gap-2 mb-2">
                  {awsExecutionResult.success ? <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"/></svg> : <svg className="w-5 h-5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"/></svg>}
                  <span className={`text-sm font-black uppercase ${awsExecutionResult.success ? 'text-emerald-500' : 'text-rose-500'}`}>{awsExecutionResult.success ? 'Success' : 'Error'}</span>
                </div>
                {awsExecutionResult.error && <p className="text-xs text-rose-400 font-mono">{awsExecutionResult.error}</p>}
                {awsExecutionResult.messageId && <p className="text-xs text-slate-400 mt-1">Message ID: <span className="font-mono text-emerald-400">{awsExecutionResult.messageId}</span></p>}
                {awsExecutionResult.totalSent > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 theme-elevated rounded-lg"><p className="text-lg font-black theme-text">{awsExecutionResult.totalSent}</p><p className="text-[9px] text-slate-500 uppercase">Total</p></div>
                    <div className="p-2 theme-elevated rounded-lg"><p className="text-lg font-black text-emerald-400">{awsExecutionResult.totalSuccess}</p><p className="text-[9px] text-slate-500 uppercase">Success</p></div>
                    <div className="p-2 theme-elevated rounded-lg"><p className="text-lg font-black text-rose-400">{awsExecutionResult.totalErrors}</p><p className="text-[9px] text-slate-500 uppercase">Errors</p></div>
                  </div>
                )}
                {awsExecutionResult.totalDuration && <p className="text-[10px] text-slate-600 text-right font-mono mt-2">{awsExecutionResult.totalDuration.toFixed(2)}s</p>}
              </div>
              {awsLogs.length > 0 && <ThroughputChart logs={awsLogs} />}
              {awsLogs.length > 0 && <AwsLogsList awsLogs={awsLogs} awsLogFilter={awsLogFilter} setAwsLogFilter={setAwsLogFilter} />}
              {awsExecutionResult.response && awsLogs.length === 0 && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest border-b border-emerald-500/20 pb-1">Response</h4>
                  {awsExecutionResult.response.messages && Array.isArray(awsExecutionResult.response.messages) ? (
                    <div className="space-y-1">
                      <p className="text-[10px] text-slate-500 mb-2">{awsExecutionResult.response.messagesCount} message{awsExecutionResult.response.messagesCount !== 1 ? 's' : ''} received</p>
                      {awsExecutionResult.response.messages.map((msg, i) => <AwsReceivedMessageItem key={msg.messageId || i} message={msg} />)}
                      {awsExecutionResult.response.messages.length === 0 && <p className="text-xs text-slate-600 italic py-4 text-center">No messages available</p>}
                    </div>
                  ) : (
                    <pre className="text-[10px] bg-slate-100 dark:bg-slate-950 p-3 rounded-xl text-emerald-700 dark:text-emerald-300 overflow-x-auto border border-slate-200 dark:border-slate-800 font-mono max-h-60 overflow-y-auto">{typeof awsExecutionResult.response === 'string' ? awsExecutionResult.response : JSON.stringify(awsExecutionResult.response, null, 2)}</pre>
                  )}
                </div>
              )}
              {awsExecutionResult.duration && !awsExecutionResult.totalDuration && <p className="text-[10px] text-slate-600 text-right font-mono">{awsExecutionResult.duration}ms</p>}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
              <svg className="w-10 h-10 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
              <p className="text-xs font-medium">{t?.report?.firing || 'Awaiting execution...'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
