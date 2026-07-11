import React, { useState } from 'react';

export default function AwsConfigView({
  t,
  awsAccessKey, setAwsAccessKey,
  awsSecretKey, setAwsSecretKey,
  awsSessionToken, setAwsSessionToken,
  awsRegion, setAwsRegion,
  awsService, setAwsService,
  awsAction, setAwsAction,
  // SQS fields
  sqsQueueUrl, setSqsQueueUrl,
  sqsMessageBody, setSqsMessageBody,
  sqsMessageGroupId, setSqsMessageGroupId,
  sqsDeduplicationId, setSqsDeduplicationId,
  sqsMaxMessages, setSqsMaxMessages,
  sqsWaitTime, setSqsWaitTime,
  // Load params
  totalRequests, setTotalRequests,
  duration, setDuration,
  rampUp, setRampUp,
  // Delete after receive
  deleteAfterReceive, setDeleteAfterReceive,
  // Extractions (receive)
  extractions = [], setExtractions,
}) {
  const [isCredentialsOpen, setIsCredentialsOpen] = useState(true);
  const [isServiceOpen, setIsServiceOpen] = useState(true);
  const [isParamsOpen, setIsParamsOpen] = useState(true);
  const [isVarsModalOpen, setIsVarsModalOpen] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [showSessionToken, setShowSessionToken] = useState(false);

  const sqsActions = [
    { value: 'sendMessage', label: t?.aws?.actions?.sendMessage || 'Send Message' },
    { value: 'receiveMessage', label: t?.aws?.actions?.receiveMessage || 'Receive Message' },
    { value: 'deleteMessage', label: t?.aws?.actions?.deleteMessage || 'Delete Message' },
    { value: 'purgeQueue', label: t?.aws?.actions?.purgeQueue || 'Purge Queue' },
    { value: 'getQueueAttributes', label: t?.aws?.actions?.getQueueAttributes || 'Get Queue Attributes' },
    { value: 'listQueues', label: t?.aws?.actions?.listQueues || 'List Queues' },
    { value: 'createQueue', label: t?.aws?.actions?.createQueue || 'Create Queue' },
    { value: 'deleteQueue', label: t?.aws?.actions?.deleteQueue || 'Delete Queue' },
  ];

  return (
    <div className="animate-in fade-in duration-500 max-w-[1100px] space-y-4">

      {/* Botão de Variáveis Dinâmicas */}
      <div className="flex justify-end">
        <button
          onClick={() => setIsVarsModalOpen(true)}
          className="px-2 theme-elevated text-sm font-bold text-blue-500 hover:text-blue-400 flex items-center gap-2 transition-colors rounded-xl shadow-md border theme-border"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          {t?.config?.variables || 'Ambiente'}
        </button>
      </div>

      {/* Credenciais AWS */}
      <div className="collapse-card !mb-0 shadow-lg overflow-hidden border theme-border transition-all">
        <button
          className="collapse-trigger w-full text-left !py-4 px-6 theme-elevated flex justify-between items-center"
          onClick={() => setIsCredentialsOpen(!isCredentialsOpen)}
        >
          <span className="text-sm font-black uppercase tracking-widest text-amber-400">
            {t?.aws?.credentials || 'AWS Credentials'}
          </span>
          <svg className={`w-3 h-3 transition-transform duration-300 ${isCredentialsOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <div className={`collapse-content ${isCredentialsOpen ? 'show border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <div className="collapse-inner">
            <div className="p-4 theme-surface space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.accessKeyId || 'Access Key ID'}</label>
                  <input
                    type="text"
                    className="input-base !py-3.5 !px-5 font-mono text-base rounded-xl theme-surface"
                    placeholder="AKIAIOSFODNN7EXAMPLE"
                    value={awsAccessKey || ''}
                    onChange={(e) => setAwsAccessKey(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.secretAccessKey || 'Secret Access Key'}</label>
                  <div className="relative">
                    <input
                      type={showSecret ? 'text' : 'password'}
                      className="input-base !py-3.5 !px-5 !pr-12 font-mono text-base rounded-xl theme-surface w-full"
                      placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                      value={awsSecretKey || ''}
                      onChange={(e) => setAwsSecretKey(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret(!showSecret)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors p-1"
                      tabIndex={-1}
                    >
                      {showSecret ? (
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
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.sessionToken || 'Session Token'} <span className="text-slate-600 normal-case">{t?.aws?.optional || '(optional)'}</span></label>
                  <div className="relative">
                    <input
                      type={showSessionToken ? 'text' : 'password'}
                      className="input-base !py-3.5 !px-5 !pr-12 font-mono text-sm rounded-xl theme-surface w-full"
                      placeholder="FwoGZXIvYXdzEBYaD..."
                      value={awsSessionToken || ''}
                      onChange={(e) => setAwsSessionToken(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSessionToken(!showSessionToken)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors p-1"
                      tabIndex={-1}
                    >
                      {showSessionToken ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.59 6.59m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.region || 'Region'}</label>
                  <select
                    className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-elevated"
                    value={awsRegion || 'us-east-1'}
                    onChange={(e) => setAwsRegion(e.target.value)}
                  >
                    <option value="us-east-1">US East (N. Virginia) - us-east-1</option>
                    <option value="us-east-2">US East (Ohio) - us-east-2</option>
                    <option value="us-west-1">US West (N. California) - us-west-1</option>
                    <option value="us-west-2">US West (Oregon) - us-west-2</option>
                    <option value="eu-west-1">EU (Ireland) - eu-west-1</option>
                    <option value="eu-west-2">EU (London) - eu-west-2</option>
                    <option value="eu-central-1">EU (Frankfurt) - eu-central-1</option>
                    <option value="ap-southeast-1">Asia Pacific (Singapore) - ap-southeast-1</option>
                    <option value="ap-southeast-2">Asia Pacific (Sydney) - ap-southeast-2</option>
                    <option value="ap-northeast-1">Asia Pacific (Tokyo) - ap-northeast-1</option>
                    <option value="sa-east-1">South America (São Paulo) - sa-east-1</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Serviço e Ação */}
      <div className="collapse-card !mb-0 shadow-lg overflow-hidden border theme-border transition-all">
        <button
          className="collapse-trigger w-full text-left !py-4 px-6 theme-elevated flex justify-between items-center"
          onClick={() => setIsServiceOpen(!isServiceOpen)}
        >
          <span className="text-sm font-black uppercase tracking-widest theme-text">
            {t?.aws?.service || 'Service & Action'}
          </span>
          <svg className={`w-3 h-3 transition-transform duration-300 ${isServiceOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        <div className={`collapse-content ${isServiceOpen ? 'show border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <div className="collapse-inner">
            <div className="p-4 theme-surface">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.serviceLabel || 'Service'}</label>
                  <select
                    className="input-base !py-3.5 !px-5 text-base font-bold rounded-xl shadow-md theme-elevated"
                    value={awsService || 'sqs'}
                    onChange={(e) => { setAwsService(e.target.value); setAwsAction(''); }}
                  >
                    <option value="sqs">Amazon SQS</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.actionLabel || 'Action'}</label>
                  <select
                    className="input-base !py-3.5 !px-5 text-base font-bold rounded-xl shadow-md theme-elevated"
                    value={awsAction || ''}
                    onChange={(e) => setAwsAction(e.target.value)}
                  >
                    <option value="">{t?.aws?.selectAction || '-- Select an action --'}</option>
                    {awsService === 'sqs' && sqsActions.map(a => (
                      <option key={a.value} value={a.value}>{a.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Parâmetros da Ação (SQS) */}
      {awsService === 'sqs' && awsAction && (
        <div className="collapse-card !mb-0 shadow-lg overflow-hidden border theme-border transition-all ring-1 ring-amber-500/20 border-amber-500/30">
          <button
            className="collapse-trigger w-full text-left !py-4 px-6 theme-elevated flex justify-between items-center"
            onClick={() => setIsParamsOpen(!isParamsOpen)}
          >
            <span className="text-sm font-black uppercase tracking-widest text-amber-400">
              {t?.aws?.parameters || 'Parameters'} — {sqsActions.find(a => a.value === awsAction)?.label}
            </span>
            <svg className={`w-3 h-3 transition-transform duration-300 ${isParamsOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div className={`collapse-content ${isParamsOpen ? 'show border-t border-slate-100 dark:border-slate-800' : ''}`}>
            <div className="collapse-inner">
              <div className="p-4 theme-surface space-y-4">
                {/* Queue URL - common to most actions */}
                {awsAction !== 'listQueues' && awsAction !== 'createQueue' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.queueUrl || 'Queue URL'}</label>
                    <input
                      type="text"
                      className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                      placeholder="https://sqs.us-east-1.amazonaws.com/123456789012/my-queue"
                      value={sqsQueueUrl || ''}
                      onChange={(e) => setSqsQueueUrl(e.target.value)}
                    />
                  </div>
                )}

                {/* Create Queue - Queue Name */}
                {awsAction === 'createQueue' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.queueName || 'Queue Name'}</label>
                    <input
                      type="text"
                      className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                      placeholder="my-new-queue"
                      value={sqsQueueUrl || ''}
                      onChange={(e) => setSqsQueueUrl(e.target.value)}
                    />
                  </div>
                )}

                {/* Send Message */}
                {awsAction === 'sendMessage' && (
                  <>
                    {/* 1. Queue URL - já renderizado acima para todas as ações */}

                    {/* 2. Message Group ID (FIFO only) */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.messageGroupId || 'Message Group ID'} <span className="text-slate-600 normal-case">{t?.aws?.fifoOnly || '(FIFO only)'}</span></label>
                      <input
                        type="text"
                        className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                        placeholder="group-1"
                        value={sqsMessageGroupId || ''}
                        onChange={(e) => setSqsMessageGroupId(e.target.value)}
                      />
                    </div>

                    {/* 3. Deduplication ID (FIFO only) */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.deduplicationId || 'Deduplication ID'} <span className="text-slate-600 normal-case">{t?.aws?.fifoOnly || '(FIFO only)'}</span></label>
                      <input
                        type="text"
                        className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                        placeholder="unique-dedup-id-123"
                        value={sqsDeduplicationId || ''}
                        onChange={(e) => setSqsDeduplicationId(e.target.value)}
                      />
                    </div>

                    {/* 4. Message Body */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.messageBody || 'Message Body'}</label>
                      <textarea
                        className="input-base font-mono text-sm min-h-[150px] !theme-base !text-emerald-300 border-none shadow-xl p-4 rounded-2xl"
                        placeholder='{"orderId": "12345", "status": "pending"}'
                        value={sqsMessageBody || ''}
                        onChange={(e) => setSqsMessageBody(e.target.value)}
                      />
                    </div>

                    {/* 5. Mensagens por segundo e Duração */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.messagesPerSec || 'Mensagens/s'}</label>
                        <input type="number" min="1" className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface" value={totalRequests || 1} onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) setTotalRequests(v); }} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.config?.duration || 'Duração (s)'}</label>
                        <input type="number" min="1" className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface" value={duration || 1} onChange={(e) => { const v = e.target.value; if (v === '' || Number(v) >= 0) setDuration(v); }} />
                      </div>
                    </div>
                  </>
                )}

                {/* Receive Message */}
                {awsAction === 'receiveMessage' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.maxMessages || 'Max Messages'} <span className="text-slate-600 normal-case">(per request)</span></label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface"
                          value={sqsMaxMessages || 1}
                          onChange={(e) => setSqsMaxMessages(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.waitTime || 'Wait Time (s)'}</label>
                        <input
                          type="number"
                          min="0"
                          max="20"
                          className="input-base !py-3.5 !px-5 text-base font-semibold rounded-xl theme-surface"
                          value={sqsWaitTime || 0}
                          onChange={(e) => setSqsWaitTime(e.target.value)}
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-3 p-3 theme-elevated border theme-border rounded-xl cursor-pointer hover:border-blue-500/30 transition-all">
                      <input
                        type="checkbox"
                        checked={!!duration && parseInt(duration) > 0}
                        onChange={(e) => setDuration(e.target.checked ? '1' : '0')}
                        className="w-4 h-4 rounded border-slate-600 text-amber-500 focus:ring-amber-500"
                      />
                      <div>
                        <span className="text-xs font-bold theme-text">{t?.aws?.drainAll || 'Drain all messages'}</span>
                        <p className="text-[10px] text-slate-500">{t?.aws?.drainAllDesc || 'Loop until queue is empty (can be stopped manually)'}</p>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 p-3 theme-elevated border theme-border rounded-xl cursor-pointer hover:border-rose-500/30 transition-all">
                      <input
                        type="checkbox"
                        checked={!!deleteAfterReceive}
                        onChange={(e) => setDeleteAfterReceive(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-600 text-rose-500 focus:ring-rose-500"
                      />
                      <div>
                        <span className="text-xs font-bold theme-text">{t?.aws?.deleteAfterReceive || 'Delete after receive'}</span>
                        <p className="text-[10px] text-slate-500">{t?.aws?.deleteAfterReceiveDesc || 'Automatically acknowledge (delete) messages after reading'}</p>
                      </div>
                    </label>

                    {/* Extractions - extrair valores do body para variáveis */}
                    <div className="space-y-2 pt-2 border-t theme-border">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-emerald-400 uppercase tracking-tight ml-1">{t?.aws?.extractToVar || 'Extract to Variable'}</label>
                      </div>
                      {(extractions || []).map((ex, i) => (
                        <div key={i} className="flex gap-2 items-center p-2 theme-elevated rounded-xl border theme-border">
                          <input className="input-base !py-2 !px-3 flex-1 text-[10px] font-mono rounded-lg theme-surface" placeholder={t?.aws?.jsonPathPlaceholder || 'JSON path (e.g. orderId)'} value={ex.property || ''} onChange={(e) => { const n = [...extractions]; n[i] = { ...n[i], property: e.target.value }; setExtractions(n); }} />
                          <span className="text-[9px] text-slate-500">→</span>
                          <input className="input-base !py-2 !px-3 flex-1 text-[10px] font-mono text-emerald-500 rounded-lg theme-surface" placeholder={t?.aws?.varNamePlaceholder || 'Variable name'} value={ex.varName || ''} onChange={(e) => { const n = [...extractions]; n[i] = { ...n[i], varName: e.target.value }; setExtractions(n); }} />
                          <button onClick={() => setExtractions(extractions.filter((_, idx) => idx !== i))} className="text-slate-500 hover:text-rose-500 p-1">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"/></svg>
                          </button>
                        </div>
                      ))}
                      <button onClick={() => setExtractions([...(extractions || []), { property: '', varName: '' }])} className="text-[10px] font-bold text-emerald-500 hover:text-emerald-400 transition-colors uppercase tracking-wider">{t?.aws?.addExtraction || '+ Add Extraction'}</button>
                    </div>
                  </div>
                )}

                {/* Delete Message */}
                {awsAction === 'deleteMessage' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-tight ml-1">{t?.aws?.receiptHandle || 'Receipt Handle'}</label>
                    <input
                      type="text"
                      className="input-base !py-3.5 !px-5 font-mono text-sm rounded-xl theme-surface"
                      placeholder="AQEBwJnKyrHigUMZj6rYigCgxlaS3SLy0a..."
                      value={sqsMessageBody || ''}
                      onChange={(e) => setSqsMessageBody(e.target.value)}
                    />
                  </div>
                )}

                {/* Purge / Get Attributes / Delete Queue - only need Queue URL */}
                {['purgeQueue', 'getQueueAttributes', 'deleteQueue'].includes(awsAction) && (
                  <p className="text-xs text-slate-500 italic">
                    {t?.aws?.onlyQueueUrl || 'This action only requires the Queue URL above.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
                <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest mb-2">{t?.aws?.envVarsTitle || 'Variáveis de Ambiente'}</p>
                <p className="text-xs text-slate-500">{t?.aws?.envVarsDescription || 'Use {{nome_da_variavel}} para referenciar variáveis definidas no ambiente ativo da coleção.'}</p>
              </div>
            </div>
            <div className="p-4 theme-elevated border-t theme-border flex justify-end">
              <button onClick={() => setIsVarsModalOpen(false)} className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm">{t?.config?.done || 'Entendi'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
