import React, { useState, useEffect } from 'react';
import WorkflowFlowchart from '../components/workflow/WorkflowFlowchart';
import AwsConfigView from '../AwsConfigView';
import DatabaseConfigView from '../DatabaseConfigView';
import ConfigView from './ConfigView';

export default function WorkflowEditorView({ workflow, onUpdateWorkflow, onBack, onRun, onEditStep, collection, t }) {
  const [name, setName] = useState(workflow?.name || '');
  const [description, setDescription] = useState(workflow?.description || '');
  const [steps, setSteps] = useState(workflow?.steps || []);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [isAwsCopyModalOpen, setIsAwsCopyModalOpen] = useState(false);
  const [isDbCopyModalOpen, setIsDbCopyModalOpen] = useState(false);
  const [editingAwsStep, setEditingAwsStep] = useState(null);
  const [editingDbStep, setEditingDbStep] = useState(null);
  const [editingHttpStep, setEditingHttpStep] = useState(null);
  const [httpVarsModalOpen, setHttpVarsModalOpen] = useState(false);
  const [copySearch, setCopySearch] = useState('');
  const [targetGroupId, setTargetGroupId] = useState(null);
  // Navegação drill-down: path é um array de {id, label, branch}
  const [navPath, setNavPath] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'flowchart'

  useEffect(() => {
    onUpdateWorkflow({ ...workflow, name, description, steps });
  }, [steps]);

  useEffect(() => {
    setSteps(workflow?.steps || []);
  }, [workflow?.id]);

  // Navegação: resolve o array de steps para o nível atual do navPath
  const getCurrentSteps = () => {
    let current = steps;
    for (const nav of navPath) {
      const parent = current.find(s => s.id === nav.id);
      if (!parent) return [];
      if (nav.branch === 'requests') current = parent.requests || [];
      else if (nav.branch === 'elseSteps') current = parent.elseSteps || [];
      else current = parent.steps || [];
    }
    return current;
  };

  const setCurrentSteps = (newItems) => {
    if (navPath.length === 0) {
      setSteps(newItems);
      return;
    }
    setSteps(prev => {
      const updateAtPath = (items, pathIdx) => {
        if (pathIdx >= navPath.length) return newItems;
        const nav = navPath[pathIdx];
        return items.map(s => {
          if (s.id !== nav.id) return s;
          const branch = nav.branch || 'steps';
          const childItems = branch === 'requests' ? (s.requests || []) : branch === 'elseSteps' ? (s.elseSteps || []) : (s.steps || []);
          const updated = updateAtPath(childItems, pathIdx + 1);
          return { ...s, [branch]: updated };
        });
      };
      return updateAtPath(prev, 0);
    });
  };

  const navigateInto = (step, branch = 'steps', label = '') => {
    setNavPath(prev => [...prev, { id: step.id, branch, label: label || step.name || step.type }]);
  };

  const navigateBack = (toIndex = -1) => {
    if (toIndex < 0) setNavPath([]);
    else setNavPath(prev => prev.slice(0, toIndex + 1));
  };

  // CRUD genérico no nível atual
  const addStep = (newStep) => {
    const current = getCurrentSteps();
    setCurrentSteps([...current, newStep]);
  };

  const removeStep = (id) => {
    setCurrentSteps(getCurrentSteps().filter(s => s.id !== id));
  };

  const moveStep = (index, direction) => {
    const current = [...getCurrentSteps()];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= current.length) return;
    const [removed] = current.splice(index, 1);
    current.splice(newIndex, 0, removed);
    setCurrentSteps(current);
  };

  const updateStepField = (id, field, value) => {
    setCurrentSteps(getCurrentSteps().map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const updateNestedCondField = (id, condField, field, value) => {
    setCurrentSteps(getCurrentSteps().map(s => s.id === id ? { ...s, [condField]: { ...s[condField], [field]: value } } : s));
  };

  const addExtraCond = (id, condField) => {
    setCurrentSteps(getCurrentSteps().map(s => {
      if (s.id !== id) return s;
      const obj = s[condField] || {};
      return { ...s, [condField]: { ...obj, conditions: [...(obj.conditions || []), { source: 'status', property: '', operator: '==', target: '200' }] } };
    }));
  };

  const updateExtraCond = (id, condField, ci, field, value) => {
    setCurrentSteps(getCurrentSteps().map(s => {
      if (s.id !== id) return s;
      const obj = { ...s[condField] };
      const conds = [...(obj.conditions || [])];
      conds[ci] = { ...conds[ci], [field]: value };
      return { ...s, [condField]: { ...obj, conditions: conds } };
    }));
  };

  const removeExtraCond = (id, condField, ci) => {
    setCurrentSteps(getCurrentSteps().map(s => {
      if (s.id !== id) return s;
      const obj = { ...s[condField] };
      return { ...s, [condField]: { ...obj, conditions: (obj.conditions || []).filter((_, i) => i !== ci) } };
    }));
  };

  // Fábricas de steps
  const makeRequest = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'request', name: 'HTTP Request', method: 'GET', url: 'https://api.example.com', totalRequests: 1, duration: 0, headers: [], bodyType: 'none' });
  const makeParallel = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'parallel', requests: [] });
  const makeLoop = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'loop', loop: { source: 'status', property: '', operator: '==', target: '200', maxIter: 10, logic: 'and', conditions: [] }, steps: [] });
  const makeCondition = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'condition', condition: { source: 'status', property: '', operator: '==', target: '200', logic: 'and', conditions: [] }, steps: [], elseSteps: [] });
  const makeWait = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'wait', name: 'Pausa (5s)', url: '5' });
  const makeAwsStep = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'aws', name: 'SQS Action', awsAccessKey: '', awsSecretKey: '', awsSessionToken: '', awsRegion: 'us-east-1', awsService: 'sqs', awsAction: '', sqsQueueUrl: '', sqsMessageBody: '', sqsMessageGroupId: '', sqsDeduplicationId: '', sqsMaxMessages: 1, sqsWaitTime: 0, totalRequests: 1, duration: 0 });
  const makeDbStep = () => ({ id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'database', name: 'Database Query', dbDriver: 'postgres', dbHost: '', dbPort: '5432', dbUser: '', dbPassword: '', dbName: '', dbSslMode: 'disable', dbQuery: '' });

  const getAllRequests = (items) => {
    let reqs = [];
    if (!items) return reqs;
    items.forEach(item => {
      if (item.type === 'folder') reqs = [...reqs, ...getAllRequests(item.requests || [])];
      else reqs.push(item);
    });
    return reqs;
  };

  const copyRequestToWorkflow = (originalReq) => {
    const newStep = { ...originalReq, id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'request', totalRequests: 1, duration: 0 };
    addStep(newStep);
    setIsCopyModalOpen(false);
    setCopySearch('');
  };

  const copyAwsActionToWorkflow = (originalAction) => {
    const newStep = { ...originalAction, id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'aws', totalRequests: 1, duration: 0 };
    addStep(newStep);
    setIsAwsCopyModalOpen(false);
    setCopySearch('');
  };

  const copyDbActionToWorkflow = (originalAction) => {
    const newStep = { ...originalAction, id: Date.now().toString() + Math.random().toString(36).substr(2, 9), type: 'database' };
    addStep(newStep);
    setIsDbCopyModalOpen(false);
    setCopySearch('');
  };

  // Helpers de renderização
  const getStepIcon = (type) => {
    switch (type) {
      case 'parallel': return { icon: '⚡', color: 'indigo', label: 'Parallel' };
      case 'loop': return { icon: '🔁', color: 'rose', label: 'Loop' };
      case 'condition': return { icon: '🔀', color: 'cyan', label: 'If/Else' };
      case 'wait': return { icon: '⏳', color: 'amber', label: 'Wait' };
      case 'aws': return { icon: '☁️', color: 'amber', label: 'SQS' };
      case 'database': return { icon: '🗄️', color: 'violet', label: 'Database' };
      default: return { icon: '→', color: 'blue', label: 'Request' };
    }
  };

  const countChildren = (step) => {
    if (step.type === 'parallel') return (step.requests || []).length;
    if (step.type === 'loop') return (step.steps || []).length;
    if (step.type === 'condition') return (step.steps || []).length + (step.elseSteps || []).length;
    return 0;
  };

  const currentSteps = getCurrentSteps();

  // Renderiza a UI de condição inline (para loop e condition)
  const renderConditionEditor = (step, condField) => {
    const cond = step[condField] || {};
    return (
      <div className="p-3 theme-base border theme-border rounded-xl space-y-3">
        <div className="flex justify-between items-center">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{condField === 'loop' ? (t.workflows?.editor?.loopCondition || 'Repetir enquanto') : (t.workflows?.editor?.conditionIf || 'Se')}</p>
          <div className="flex items-center gap-2">
            {(cond.conditions || []).length > 0 && (
              <select className="text-[9px] theme-elevated border theme-border rounded-lg px-2 py-1 font-black uppercase theme-text-secondary cursor-pointer" value={cond.logic || 'and'} onChange={(e) => updateNestedCondField(step.id, condField, 'logic', e.target.value)}>
                <option value="and">AND</option>
                <option value="or">OR</option>
              </select>
            )}
            <button onClick={() => addExtraCond(step.id, condField)} className="text-[9px] font-bold text-[#7C5CFF] hover:text-[#9B7FFF] transition-colors">+ Condição</button>
          </div>
        </div>
        {renderConditionRow(step.id, condField, cond)}
        {(cond.conditions || []).map((sub, ci) => (
          <div key={ci} className="flex gap-2 flex-wrap items-center pt-2 border-t theme-border">
            <span className="text-[9px] font-black text-[#7C5CFF]/60 uppercase px-1.5 py-0.5 bg-[#7C5CFF]/5 rounded">{cond.logic || 'AND'}</span>
            {renderConditionRow(step.id, condField, sub, ci)}
            <button onClick={() => removeExtraCond(step.id, condField, ci)} className="p-1 text-rose-500/60 hover:text-rose-400 transition-colors"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2.5"/></svg></button>
          </div>
        ))}
        {condField === 'loop' && (
          <div className="flex items-center gap-2 pt-2 border-t theme-border">
            <span className="text-[9px] font-bold text-slate-500">Max iterações:</span>
            <input type="number" min="1" className="w-16 text-xs theme-elevated border theme-border rounded-lg px-2 py-1 font-bold theme-text text-center focus:outline-none focus:border-[#7C5CFF]/50" value={cond.maxIter || 10} onChange={(e) => updateNestedCondField(step.id, condField, 'maxIter', parseInt(e.target.value) || 10)} />
          </div>
        )}
      </div>
    );
  };

  const renderConditionRow = (stepId, condField, cond, ci = null) => {
    const onChange = (field, value) => {
      if (ci !== null) updateExtraCond(stepId, condField, ci, field, value);
      else updateNestedCondField(stepId, condField, field, value);
    };
    return (
      <div className="flex gap-2 flex-wrap items-center">
        <select className="text-xs theme-elevated border theme-border rounded-lg px-2.5 py-1.5 font-bold theme-text cursor-pointer focus:outline-none focus:border-[#7C5CFF]/50" value={cond.source || 'status'} onChange={(e) => onChange('source', e.target.value)}>
          <option value="status">Status</option>
          <option value="body">Body</option>
          <option value="header">Header</option>
          <option value="variable">Variável</option>
        </select>
        {cond.source !== 'status' && (
          <input className="text-xs theme-elevated border theme-border rounded-lg px-2.5 py-1.5 font-mono theme-text-secondary flex-1 min-w-[80px] focus:outline-none focus:border-[#7C5CFF]/50" placeholder="property" value={cond.property || ''} onChange={(e) => onChange('property', e.target.value)} />
        )}
        <select className="text-xs theme-elevated border theme-border rounded-lg px-2.5 py-1.5 font-bold theme-text cursor-pointer focus:outline-none focus:border-[#7C5CFF]/50" value={cond.operator || '=='} onChange={(e) => onChange('operator', e.target.value)}>
          <option value="==">==</option><option value="!=">!=</option><option value="contains">contém</option><option value="exists">existe</option><option value="not_exists">não existe</option><option value=">">&gt;</option><option value=">=">&gt;=</option><option value="<">&lt;</option><option value="<=">&lt;=</option>
        </select>
        {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
          <input className="text-xs theme-elevated border theme-border rounded-lg px-2.5 py-1.5 font-mono theme-text-secondary w-20 focus:outline-none focus:border-[#7C5CFF]/50" placeholder="200" value={cond.target || ''} onChange={(e) => onChange('target', e.target.value)} />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 px-4">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Toolbox */}
        <div className="lg:col-span-1 space-y-4">
          <div>
            <label className="label-base">{t.config.descriptionPlaceholder}</label>
            <textarea className="input-base min-h-[80px] text-sm" value={description} onChange={e => setDescription(e.target.value)} placeholder={t.config.descriptionPlaceholder} />
          </div>
          <div className="p-4 theme-surface rounded-2xl border theme-border">
            <h3 className="text-[9px] font-black text-slate-500 uppercase mb-3 tracking-widest">{t.scenarios?.editor?.addComponents || 'Adicionar'}</h3>
            <div className="flex flex-col gap-1.5">
              {[
                { fn: () => setIsCopyModalOpen(true), icon: '⚡', label: 'HTTP Request', color: 'blue' },
                { fn: () => setIsAwsCopyModalOpen(true), icon: '☁️', label: 'AWS', color: 'amber' },
                { fn: () => setIsDbCopyModalOpen(true), icon: '🗄️', label: 'Database', color: 'violet' },
                { fn: () => addStep(makeParallel()), icon: '⫘', label: 'Parallel', color: 'indigo' },
                { fn: () => addStep(makeLoop()), icon: '🔁', label: 'Loop', color: 'rose' },
                { fn: () => addStep(makeCondition()), icon: '🔀', label: 'If/Else', color: 'cyan' },
                { fn: () => addStep(makeWait()), icon: '⏳', label: 'Wait', color: 'amber' },
              ].map((item, i) => (
                <button key={i} onClick={item.fn} className={`flex items-center gap-3 p-2.5 w-full theme-elevated border theme-border rounded-xl hover:border-${item.color}-500/30 transition-all text-left`}>
                  <span className="text-sm w-6 text-center">{item.icon}</span>
                  <span className="text-[10px] font-bold theme-text-secondary">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Canvas */}
        <div className="lg:col-span-3 space-y-4">
          {/* Header com breadcrumb e toggle */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 text-xs flex-wrap flex-1">
              {navPath.length > 0 ? (
                <>
                  <button onClick={() => navigateBack(-1)} className="text-slate-500 hover:text-white font-bold transition-colors">{t.workflows?.title ? 'Workflow' : 'Workflow'}</button>
                  {navPath.map((nav, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <span className="text-slate-600">/</span>
                      <button onClick={() => navigateBack(i)} className={`font-bold transition-colors ${i === navPath.length - 1 ? 'text-[#7C5CFF]' : 'text-slate-500 hover:text-white'}`}>{nav.label}</button>
                    </span>
                  ))}
                </>
              ) : (
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{t.workflows?.editor?.stepsTitle || 'Steps do Workflow'}</span>
              )}
            </div>
            <div className="flex theme-elevated border theme-border rounded-lg p-0.5 shrink-0">
              <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 text-[9px] font-black uppercase tracking-wider rounded-md transition-all ${viewMode === 'list' ? 'bg-[#7C5CFF] text-white shadow' : 'text-slate-400 hover:text-white'}`}>{t.workflows?.editor?.listView || 'Lista'}</button>
              <button onClick={() => setViewMode('flowchart')} className={`px-3 py-1.5 text-[9px] font-black uppercase tracking-wider rounded-md transition-all ${viewMode === 'flowchart' ? 'bg-[#7C5CFF] text-white shadow' : 'text-slate-400 hover:text-white'}`}>{t.workflows?.editor?.flowchartView || 'Fluxograma'}</button>
            </div>
          </div>

          {/* Vista Fluxograma */}
          {viewMode === 'flowchart' && (
            <WorkflowFlowchart steps={steps} />
          )}

          {/* Vista Lista */}
          {viewMode === 'list' && (
          <>
          {/* Lista de steps do nível atual */}
          <div className="space-y-2">
            {currentSteps.map((step, index) => {
              const meta = getStepIcon(step.type);
              const children = countChildren(step);
              const isContainer = ['loop', 'condition', 'parallel'].includes(step.type);

              return (
                <div key={step.id} className={`group rounded-xl transition-all ${isContainer ? 'theme-surface border theme-border hover:border-[#7C5CFF]/20 overflow-hidden' : 'flex items-center gap-3 p-3 theme-surface border theme-border hover:border-[#7C5CFF]/20'}`}>
                  {/* ===== CONTAINER STEPS (loop, condition, parallel) ===== */}
                  {isContainer && (
                    <div>
                      {/* Header do container */}
                      <div className="flex items-center gap-3 p-3">
                        <span className="text-sm w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 shrink-0">{meta.icon}</span>
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <span className="text-xs font-bold theme-text">{meta.label}</span>
                          <span className="text-[9px] text-slate-500 theme-base px-1.5 py-0.5 rounded">{children} item{children !== 1 ? 's' : ''}</span>
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <button disabled={index === 0} onClick={() => moveStep(index, 'up')} className={`p-1 text-slate-500 hover:text-blue-400 ${index === 0 ? 'opacity-20' : ''}`}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 15l7-7 7 7" strokeWidth="2.5"/></svg>
                          </button>
                          <button disabled={index === currentSteps.length - 1} onClick={() => moveStep(index, 'down')} className={`p-1 text-slate-500 hover:text-blue-400 ${index === currentSteps.length - 1 ? 'opacity-20' : ''}`}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" strokeWidth="2.5"/></svg>
                          </button>
                          {step.type === 'parallel' && (
                            <button onClick={() => navigateInto(step, 'requests', 'Parallel')} className="px-2 py-1 text-[9px] font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 rounded-lg">{t.workflows?.editor?.editBtn || 'Editar →'}</button>
                          )}
                          {step.type === 'loop' && (
                            <button onClick={() => navigateInto(step, 'steps', 'Loop')} className="px-2 py-1 text-[9px] font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 rounded-lg">{t.workflows?.editor?.editBtn || 'Editar →'}</button>
                          )}
                          {step.type === 'condition' && (
                            <>
                              <button onClick={() => navigateInto(step, 'steps', 'Then ✅')} className="px-2 py-1 text-[9px] font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 rounded-lg">{t.workflows?.editor?.thenBtn || 'Then →'}</button>
                              <button onClick={() => navigateInto(step, 'elseSteps', 'Else ❌')} className="px-2 py-1 text-[9px] font-bold text-rose-400 hover:text-rose-300 bg-rose-500/10 rounded-lg">{t.workflows?.editor?.elseBtn || 'Else →'}</button>
                            </>
                          )}
                          <button onClick={() => removeStep(step.id)} className="p-1 text-rose-500 hover:text-rose-400">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2.5"/></svg>
                          </button>
                        </div>
                      </div>

                      {/* Condição inline (loop e condition) */}
                      {(step.type === 'loop' || step.type === 'condition') && (
                        <div className="px-3 pb-3">
                          {renderConditionEditor(step, step.type === 'loop' ? 'loop' : 'condition')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ===== SIMPLE STEPS (request, wait) ===== */}
                  {!isContainer && (
                    <>
                      <span className="text-sm w-8 h-8 flex items-center justify-center rounded-lg bg-white/5 shrink-0">{meta.icon}</span>
                      <div className="flex-1 min-w-0">
                        {step.type === 'wait' ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold theme-text-secondary">{t.workflows?.editor?.waitLabel || 'Aguardar'}</span>
                            <input type="number" min="1" className="w-14 text-xs theme-elevated border theme-border rounded-lg px-2 py-1 text-center font-bold text-amber-400 focus:outline-none focus:border-amber-500/50" value={step.url || '5'} onChange={(e) => { const val = e.target.value; setCurrentSteps(getCurrentSteps().map(s => s.id === step.id ? { ...s, url: val, name: `Pausa (${val}s)` } : s)); }} onClick={(e) => e.stopPropagation()} />
                            <span className="text-xs text-slate-500">{t.workflows?.editor?.waitSeconds || 'segundos'}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 overflow-hidden">
                            {step.type === 'aws' ? (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-amber-500/20 text-amber-400 bg-amber-900/20 uppercase shrink-0">SQS</span>
                            ) : step.type === 'database' ? (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-violet-500/20 text-violet-400 bg-violet-900/20 uppercase shrink-0">PG</span>
                            ) : (
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-blue-500/20 text-blue-400 uppercase shrink-0">{step.method}</span>
                            )}
                            <span className="text-xs font-bold theme-text truncate">{step.name}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button disabled={index === 0} onClick={() => moveStep(index, 'up')} className={`p-1 text-slate-500 hover:text-blue-400 ${index === 0 ? 'opacity-20' : ''}`}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M5 15l7-7 7 7" strokeWidth="2.5"/></svg>
                        </button>
                        <button disabled={index === currentSteps.length - 1} onClick={() => moveStep(index, 'down')} className={`p-1 text-slate-500 hover:text-blue-400 ${index === currentSteps.length - 1 ? 'opacity-20' : ''}`}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" strokeWidth="2.5"/></svg>
                        </button>
                        {step.type === 'request' && (
                          <button onClick={() => setEditingHttpStep(step)} className="p-1 text-blue-400 hover:text-blue-300">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                        )}
                        {step.type === 'aws' && (
                          <button onClick={() => setEditingAwsStep(step)} className="p-1 text-amber-400 hover:text-amber-300">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                        )}
                        {step.type === 'database' && (
                          <button onClick={() => setEditingDbStep(step)} className="p-1 text-violet-400 hover:text-violet-300">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                        )}
                        <button onClick={() => removeStep(step.id)} className="p-1 text-rose-500 hover:text-rose-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" strokeWidth="2.5"/></svg>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {currentSteps.length === 0 && (
              <div className="py-16 flex flex-col items-center justify-center text-slate-500">
                <svg className="w-12 h-12 mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7" strokeWidth="1.5"/></svg>
                <p className="text-sm font-medium">{navPath.length > 0 ? (t.workflows?.editor?.emptyNav || 'Vazio — adicione steps acima') : (t.workflows?.editor?.empty || 'Comece a montar seu workflow')}</p>
              </div>
            )}
          </div>
          </>
          )}
        </div>
      </div>

      {/* Modal HTTP */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-2xl shadow-2xl border theme-border flex flex-col max-h-[80vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div>
                <h3 className="text-lg font-bold text-white">{t?.aws?.http?.title || 'HTTP Request'}</h3>
                <p className="text-xs text-slate-500 mt-1">{t?.aws?.http?.subtitle || 'Crie um novo ou copie da coleção'}</p>
              </div>
              <button onClick={() => setIsCopyModalOpen(false)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="p-4 border-b theme-border space-y-3">
              <button onClick={() => { addStep(makeRequest()); setIsCopyModalOpen(false); }} className="w-full flex items-center justify-between p-3 bg-blue-600/10 border border-blue-500/30 rounded-xl hover:bg-blue-600/20 transition-all cursor-pointer group">
                <div className="flex items-center gap-3">
                  <span className="text-sm">⚡</span>
                  <span className="text-xs font-bold text-blue-400">{t?.aws?.http?.createNew || 'Criar novo HTTP Request'}</span>
                </div>
                <span className="text-blue-400 font-bold text-[10px]">{t?.aws?.http?.create || '+ Criar'}</span>
              </button>
              <input type="text" placeholder={t?.aws?.http?.searchPlaceholder || t.scenarios?.editor?.copyModal?.search || 'Pesquisar na coleção...'} className="w-full theme-elevated border theme-border theme-text rounded-xl px-4 py-2.5 text-xs placeholder:text-slate-600 outline-none" value={copySearch} onChange={(e) => setCopySearch(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {getAllRequests(collection?.requests).filter(r => r.name?.toLowerCase().includes(copySearch.toLowerCase()) || r.url?.toLowerCase().includes(copySearch.toLowerCase())).map(req => (
                <div key={req.id} onClick={() => copyRequestToWorkflow(req)} className="flex items-center justify-between p-3 theme-elevated border theme-border rounded-xl hover:border-blue-500/30 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-blue-500/20 text-blue-400">{req.method}</span>
                    <span className="text-xs font-bold theme-text truncate">{req.name}</span>
                  </div>
                  <span className="text-blue-400 opacity-0 group-hover:opacity-100 font-bold text-[10px]">{t?.aws?.http?.copy || 'Copiar →'}</span>
                </div>
              ))}
              {getAllRequests(collection?.requests).filter(r => r.name?.toLowerCase().includes(copySearch.toLowerCase()) || r.url?.toLowerCase().includes(copySearch.toLowerCase())).length === 0 && (
                <div className="py-8 text-center text-slate-500 text-xs italic">{t?.aws?.http?.empty || 'Nenhum request encontrado'}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal AWS */}
      {isAwsCopyModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-2xl shadow-2xl border theme-border flex flex-col max-h-[80vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div>
                <h3 className="text-lg font-bold text-white">{t?.aws?.workflow?.title || 'AWS Action'}</h3>
                <p className="text-xs text-slate-500 mt-1">{t?.aws?.workflow?.subtitle || 'Crie uma nova ou copie da coleção'}</p>
              </div>
              <button onClick={() => setIsAwsCopyModalOpen(false)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="p-4 border-b theme-border space-y-3">
              <button onClick={() => { addStep(makeAwsStep()); setIsAwsCopyModalOpen(false); }} className="w-full flex items-center justify-between p-3 bg-amber-600/10 border border-amber-500/30 rounded-xl hover:bg-amber-600/20 transition-all cursor-pointer group">
                <div className="flex items-center gap-3">
                  <span className="text-sm">☁️</span>
                  <span className="text-xs font-bold text-amber-400">{t?.aws?.workflow?.createNew || 'Criar nova AWS Action'}</span>
                </div>
                <span className="text-amber-400 font-bold text-[10px]">{t?.aws?.workflow?.create || '+ Criar'}</span>
              </button>
              <input type="text" placeholder={t.scenarios?.editor?.copyModal?.search || 'Pesquisar na coleção...'} className="w-full theme-elevated border theme-border theme-text rounded-xl px-4 py-2.5 text-xs placeholder:text-slate-600 outline-none" value={copySearch} onChange={(e) => setCopySearch(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(collection?.awsRequests || []).filter(a => a.type !== 'folder').filter(a => a.name?.toLowerCase().includes(copySearch.toLowerCase())).map(action => (
                <div key={action.id} onClick={() => copyAwsActionToWorkflow(action)} className="flex items-center justify-between p-3 theme-elevated border theme-border rounded-xl hover:border-amber-500/30 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-amber-500/20 text-amber-400 bg-amber-900/20">SQS</span>
                    <span className="text-xs font-bold theme-text truncate">{action.name}</span>
                    {action.awsAction && <span className="text-[9px] text-slate-500">{action.awsAction}</span>}
                  </div>
                  <span className="text-amber-400 opacity-0 group-hover:opacity-100 font-bold text-[10px]">{t?.aws?.workflow?.copy || 'Copiar →'}</span>
                </div>
              ))}
              {(collection?.awsRequests || []).filter(a => a.type !== 'folder').filter(a => a.name?.toLowerCase().includes(copySearch.toLowerCase())).length === 0 && (
                <div className="py-8 text-center text-slate-500 text-xs italic">{t?.aws?.workflow?.empty || 'Nenhuma action AWS na coleção'}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edição HTTP Step */}
      {editingHttpStep && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-3xl shadow-2xl border theme-border flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div className="flex items-center gap-3">
                <span className="text-[9px] font-black px-2 py-1 rounded border border-blue-500/20 text-blue-400">{editingHttpStep.method || 'GET'}</span>
                <input 
                  className="text-lg font-bold theme-text bg-transparent border-none outline-none focus:ring-2 focus:ring-blue-500/30 rounded px-2"
                  value={editingHttpStep.name || ''}
                  onChange={(e) => setEditingHttpStep(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Nome da Action..."
                />
              </div>
              <button onClick={() => setEditingHttpStep(null)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <ConfigView
                t={t}
                url={editingHttpStep.url || ''} setUrl={(v) => setEditingHttpStep(prev => ({ ...prev, url: v }))}
                method={editingHttpStep.method || 'GET'} setMethod={(v) => setEditingHttpStep(prev => ({ ...prev, method: v }))}
                totalRequests={editingHttpStep.totalRequests || 1} setTotalRequests={(v) => setEditingHttpStep(prev => ({ ...prev, totalRequests: v }))}
                duration={editingHttpStep.duration || 0} setDuration={(v) => setEditingHttpStep(prev => ({ ...prev, duration: v }))}
                rampUp={editingHttpStep.rampUp || 0} setRampUp={(v) => setEditingHttpStep(prev => ({ ...prev, rampUp: v }))}
                mode={editingHttpStep.mode || 'rps'} setMode={(v) => setEditingHttpStep(prev => ({ ...prev, mode: v }))}
                workers={editingHttpStep.workers || 1} setWorkers={(v) => setEditingHttpStep(prev => ({ ...prev, workers: v }))}
                captureBody={editingHttpStep.captureBody ?? false} setCaptureBody={(v) => setEditingHttpStep(prev => ({ ...prev, captureBody: v }))}
                methodStyles={{ GET: 'text-emerald-400', POST: 'text-amber-400', PUT: 'text-blue-400', DELETE: 'text-rose-400', PATCH: 'text-purple-400' }}
                headers={editingHttpStep.headers || []}
                addHeader={() => setEditingHttpStep(prev => ({ ...prev, headers: [...(prev.headers || []), { key: '', value: '' }] }))}
                removeHeader={(i) => setEditingHttpStep(prev => ({ ...prev, headers: (prev.headers || []).filter((_, idx) => idx !== i) }))}
                updateHeader={(i, field, val) => setEditingHttpStep(prev => { const hs = [...(prev.headers || [])]; hs[i] = { ...hs[i], [field]: val }; return { ...prev, headers: hs }; })}
                bodyType={editingHttpStep.bodyType || 'none'} setBodyType={(v) => setEditingHttpStep(prev => ({ ...prev, bodyType: v }))}
                bodyRaw={editingHttpStep.bodyRaw || ''} setBodyRaw={(v) => setEditingHttpStep(prev => ({ ...prev, bodyRaw: v }))}
                bodyParams={editingHttpStep.bodyParams || []}
                addBodyParam={() => setEditingHttpStep(prev => ({ ...prev, bodyParams: [...(prev.bodyParams || []), { key: '', value: '', type: 'text' }] }))}
                removeBodyParam={(i) => setEditingHttpStep(prev => ({ ...prev, bodyParams: (prev.bodyParams || []).filter((_, idx) => idx !== i) }))}
                updateBodyParam={(i, field, val) => setEditingHttpStep(prev => { const ps = [...(prev.bodyParams || [])]; ps[i] = { ...ps[i], [field]: val }; return { ...prev, bodyParams: ps }; })}
                authType={editingHttpStep.authType || 'none'} setAuthType={(v) => setEditingHttpStep(prev => ({ ...prev, authType: v }))}
                authToken={editingHttpStep.authToken || ''} setAuthToken={(v) => setEditingHttpStep(prev => ({ ...prev, authToken: v }))}
                authUsername={editingHttpStep.authUsername || ''} setAuthUsername={(v) => setEditingHttpStep(prev => ({ ...prev, authUsername: v }))}
                authPassword={editingHttpStep.authPassword || ''} setAuthPassword={(v) => setEditingHttpStep(prev => ({ ...prev, authPassword: v }))}
                apiKeyName={editingHttpStep.apiKeyName || ''} setApiKeyName={(v) => setEditingHttpStep(prev => ({ ...prev, apiKeyName: v }))}
                apiKeyValue={editingHttpStep.apiKeyValue || ''} setApiKeyValue={(v) => setEditingHttpStep(prev => ({ ...prev, apiKeyValue: v }))}
                assertions={editingHttpStep.assertions || []} setAssertions={(v) => setEditingHttpStep(prev => ({ ...prev, assertions: v }))}
                extractions={editingHttpStep.extractions || []} setExtractions={(v) => setEditingHttpStep(prev => ({ ...prev, extractions: v }))}
                bodyRawDoc={editingHttpStep.bodyRawDoc || ''} setBodyRawDoc={(v) => setEditingHttpStep(prev => ({ ...prev, bodyRawDoc: v }))}
                authDoc={editingHttpStep.authDoc || ''} setAuthDoc={(v) => setEditingHttpStep(prev => ({ ...prev, authDoc: v }))}
                description={editingHttpStep.documentation || ''} setDescription={(v) => setEditingHttpStep(prev => ({ ...prev, documentation: v }))}
                activeWorkflowId="modal"
                activeRequestId={editingHttpStep.id}
                sendRequests={() => {}}
                isVarsModalOpen={httpVarsModalOpen} setIsVarsModalOpen={setHttpVarsModalOpen}
              />
            </div>
            <div className="p-4 theme-elevated border-t theme-border flex justify-between">
              <button onClick={() => setEditingHttpStep(null)} className="px-6 py-2.5 theme-base text-slate-400 rounded-xl font-bold border theme-border hover:text-white transition-all">
                {t.common?.cancel || 'Cancelar'}
              </button>
              <button onClick={() => {
                setCurrentSteps(getCurrentSteps().map(s => s.id === editingHttpStep.id ? editingHttpStep : s));
                setEditingHttpStep(null);
              }} className="px-8 py-2.5 bg-[#7C5CFF] text-white rounded-xl font-bold hover:brightness-110 shadow-lg shadow-[#7C5CFF]/20 transition-all">
                {t.common?.save || 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edição AWS Step */}
      {editingAwsStep && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-3xl shadow-2xl border theme-border flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div className="flex items-center gap-3">
                <span className="text-[9px] font-black px-2 py-1 rounded border border-amber-500/20 text-amber-400 bg-amber-900/20">SQS</span>
                <input 
                  className="text-lg font-bold theme-text bg-transparent border-none outline-none focus:ring-2 focus:ring-amber-500/30 rounded px-2"
                  value={editingAwsStep.name || ''}
                  onChange={(e) => setEditingAwsStep(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Nome da Action..."
                />
              </div>
              <button onClick={() => setEditingAwsStep(null)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <AwsConfigView
                t={t}
                awsAccessKey={editingAwsStep.awsAccessKey} setAwsAccessKey={(v) => setEditingAwsStep(prev => ({ ...prev, awsAccessKey: v }))}
                awsSecretKey={editingAwsStep.awsSecretKey} setAwsSecretKey={(v) => setEditingAwsStep(prev => ({ ...prev, awsSecretKey: v }))}
                awsSessionToken={editingAwsStep.awsSessionToken} setAwsSessionToken={(v) => setEditingAwsStep(prev => ({ ...prev, awsSessionToken: v }))}
                awsRegion={editingAwsStep.awsRegion} setAwsRegion={(v) => setEditingAwsStep(prev => ({ ...prev, awsRegion: v }))}
                awsService={editingAwsStep.awsService} setAwsService={(v) => setEditingAwsStep(prev => ({ ...prev, awsService: v }))}
                awsAction={editingAwsStep.awsAction} setAwsAction={(v) => setEditingAwsStep(prev => ({ ...prev, awsAction: v }))}
                sqsQueueUrl={editingAwsStep.sqsQueueUrl} setSqsQueueUrl={(v) => setEditingAwsStep(prev => ({ ...prev, sqsQueueUrl: v }))}
                sqsMessageBody={editingAwsStep.sqsMessageBody} setSqsMessageBody={(v) => setEditingAwsStep(prev => ({ ...prev, sqsMessageBody: v }))}
                sqsMessageGroupId={editingAwsStep.sqsMessageGroupId} setSqsMessageGroupId={(v) => setEditingAwsStep(prev => ({ ...prev, sqsMessageGroupId: v }))}
                sqsDeduplicationId={editingAwsStep.sqsDeduplicationId} setSqsDeduplicationId={(v) => setEditingAwsStep(prev => ({ ...prev, sqsDeduplicationId: v }))}
                sqsMaxMessages={editingAwsStep.sqsMaxMessages} setSqsMaxMessages={(v) => setEditingAwsStep(prev => ({ ...prev, sqsMaxMessages: v }))}
                sqsWaitTime={editingAwsStep.sqsWaitTime} setSqsWaitTime={(v) => setEditingAwsStep(prev => ({ ...prev, sqsWaitTime: v }))}
                totalRequests={editingAwsStep.totalRequests} setTotalRequests={(v) => setEditingAwsStep(prev => ({ ...prev, totalRequests: v }))}
                duration={editingAwsStep.duration} setDuration={(v) => setEditingAwsStep(prev => ({ ...prev, duration: v }))}
                deleteAfterReceive={editingAwsStep.deleteAfterReceive} setDeleteAfterReceive={(v) => setEditingAwsStep(prev => ({ ...prev, deleteAfterReceive: v }))}
                extractions={editingAwsStep.extractions || []} setExtractions={(v) => setEditingAwsStep(prev => ({ ...prev, extractions: v }))}
              />
            </div>
            <div className="p-4 theme-elevated border-t theme-border flex justify-between">
              <button onClick={() => setEditingAwsStep(null)} className="px-6 py-2 theme-base text-slate-400 rounded-xl font-bold border theme-border hover:text-white transition-all">
                {t.common?.cancel || 'Cancelar'}
              </button>
              <button onClick={() => {
                setCurrentSteps(getCurrentSteps().map(s => s.id === editingAwsStep.id ? editingAwsStep : s));
                setEditingAwsStep(null);
              }} className="px-8 py-2 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 transition-all">
                {t.common?.save || 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Database Copy */}
      {isDbCopyModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-2xl shadow-2xl border theme-border flex flex-col max-h-[80vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div>
                <h3 className="text-lg font-bold text-white">{t?.database?.query || 'Database Query'}</h3>
                <p className="text-xs text-slate-500 mt-1">{t?.aws?.workflow?.subtitle || 'Create a new one or copy from collection'}</p>
              </div>
              <button onClick={() => setIsDbCopyModalOpen(false)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="p-4 border-b theme-border space-y-3">
              <button onClick={() => { addStep(makeDbStep()); setIsDbCopyModalOpen(false); }} className="w-full flex items-center justify-between p-3 bg-violet-600/10 border border-violet-500/30 rounded-xl hover:bg-violet-600/20 transition-all cursor-pointer group">
                <div className="flex items-center gap-3">
                  <span className="text-sm">🗄️</span>
                  <span className="text-xs font-bold text-violet-400">{t?.aws?.workflow?.createNew?.replace('SQS Action', 'Database Query') || 'Create new Database Query'}</span>
                </div>
                <span className="text-violet-400 font-bold text-[10px]">{t?.aws?.workflow?.create || '+ Create'}</span>
              </button>
              <input type="text" placeholder={t.scenarios?.editor?.copyModal?.search || 'Search...'} className="w-full theme-elevated border theme-border theme-text rounded-xl px-4 py-2.5 text-xs placeholder:text-slate-600 outline-none" value={copySearch} onChange={(e) => setCopySearch(e.target.value)} />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(collection?.dbRequests || []).filter(a => a.type !== 'folder').filter(a => a.name?.toLowerCase().includes(copySearch.toLowerCase())).map(action => (
                <div key={action.id} onClick={() => copyDbActionToWorkflow(action)} className="flex items-center justify-between p-3 theme-elevated border theme-border rounded-xl hover:border-violet-500/30 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded border border-violet-500/20 text-violet-400 bg-violet-900/20">PG</span>
                    <span className="text-xs font-bold theme-text truncate">{action.name}</span>
                  </div>
                  <span className="text-violet-400 opacity-0 group-hover:opacity-100 font-bold text-[10px]">{t?.aws?.workflow?.copy || 'Copy →'}</span>
                </div>
              ))}
              {(collection?.dbRequests || []).filter(a => a.type !== 'folder').length === 0 && (
                <div className="py-8 text-center text-slate-500 text-xs italic">{t?.aws?.workflow?.empty?.replace('SQS', 'Database') || 'No database queries in collection'}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Edição Database Step */}
      {editingDbStep && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-in fade-in duration-300">
          <div className="theme-surface rounded-3xl w-full max-w-3xl shadow-2xl border theme-border flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-6 border-b theme-border flex justify-between items-center theme-elevated">
              <div className="flex items-center gap-3">
                <span className="text-[9px] font-black px-2 py-1 rounded border border-violet-500/20 text-violet-400 bg-violet-900/20">PG</span>
                <input 
                  className="text-lg font-bold theme-text bg-transparent border-none outline-none focus:ring-2 focus:ring-violet-500/30 rounded px-2"
                  value={editingDbStep.name || ''}
                  onChange={(e) => setEditingDbStep(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Nome da Query..."
                />
              </div>
              <button onClick={() => setEditingDbStep(null)} className="text-slate-400 hover:text-rose-500 text-2xl">&times;</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <DatabaseConfigView
                t={t}
                dbForm={editingDbStep}
                updateDbField={(field, value) => setEditingDbStep(prev => ({ ...prev, [field]: value }))}
              />
            </div>
            <div className="p-4 theme-elevated border-t theme-border flex justify-between">
              <button onClick={() => setEditingDbStep(null)} className="px-6 py-2 theme-base text-slate-400 rounded-xl font-bold border theme-border hover:text-white transition-all">
                {t.common?.cancel || 'Cancelar'}
              </button>
              <button onClick={() => {
                setCurrentSteps(getCurrentSteps().map(s => s.id === editingDbStep.id ? editingDbStep : s));
                setEditingDbStep(null);
              }} className="px-8 py-2 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700 transition-all">
                {t.common?.save || 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pt-4 border-t theme-border text-center">
        <p className="text-[9px] text-slate-600 italic">{t.workflows?.editor?.note || 'Workflows suportam carga, loops, condicionais e paralelismo.'}</p>
      </div>
    </div>
  );
}

// Componente de Fluxograma SVG com renderização recursiva e drag
