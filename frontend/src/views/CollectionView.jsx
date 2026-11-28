import React, { useState, useEffect } from 'react';
import EnvironmentsModal from '../components/EnvironmentsModal';
import CollectionSidebar from '../components/CollectionSidebar';
import RequestsPanel from '../components/RequestsPanel';
import WorkflowsPanel from '../components/workflow/WorkflowsPanel';
import MocksPanel from '../components/mocks/MocksPanel';
import AwsPanel from '../components/AwsPanel';
import DatabasePanel from '../components/DatabasePanel';
import { API_BASE } from '../utils/config';

export default function CollectionView({ 
  collection, t, onSelectRequest, onUpdateName, onViewDocumentation, onRunRequest, 
  onRunSingleRequest, onBack, onAddRequest, onAddFolder, onImportCurl,
  onMoveRequest, onDeleteRequest, onDeleteFolder, onDeleteWorkflow, onReorderItem, onUpdateFolderName,
  onUpdateEnvironments, onSetActiveEnvironment, onUpdateScenarios, onUpdateWorkflows, onUpdateMockFolders, onUpdateAwsRequests, onUpdateDbRequests,
  reportData, requestLogs, liveStats, isRunning, stopTest, sendRequests, lastExecutedPayload, onSaveResponseToDoc,
  docProps,
  selectedRequestIds = [], onToggleSelection, onViewUnifiedDoc,
  activeWorkflowId,
  setActiveWorkflowId, setActiveStepIndex, setActiveSubIndex, onCloseRequestEditor,
  isEnvModalOpen, setIsEnvModalOpen,
  activeTab, onTabChange, editorProps, children
}) { 
  const [search, setSearch] = useState('');
  const [isMockSubView, setIsMockSubView] = useState(false);
  const [mockCloseHandler, setMockCloseHandler] = useState(null);
  const [editingWorkflowId, setEditingWorkflowId] = useState(activeWorkflowId || null);
  const [renamingCollection, setRenamingCollection] = useState(false);
  const [editingEnvId, setEditingEnvId] = useState(collection.activeEnvironmentId || (collection.environments?.[0]?.id));
  const [isRenamingEnv, setIsRenamingEnv] = useState(null);
  const [rightPanelTab, setRightPanelTab] = useState('docs');
  const [rightPanelSize, setRightPanelSize] = useState('normal'); // 'normal' | 'maximized' | 'minimized'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);

  // AWS state (minimal - panel manages its own execution state)
  const [selectedAwsAction, setSelectedAwsAction] = useState(null);
  const [awsForm, setAwsForm] = useState({ name: 'AWS Action', awsAccessKey: '', awsSecretKey: '', awsSessionToken: '', awsRegion: 'us-east-1', awsService: 'sqs', awsAction: '', sqsQueueUrl: '', sqsMessageBody: '', sqsMessageGroupId: '', sqsDeduplicationId: '', sqsMaxMessages: 1, sqsWaitTime: 0, totalRequests: 1, duration: 1 });
  const [awsIsRunning, setAwsIsRunning] = useState(false);
  const awsActions = collection.awsRequests || [];

  // Database state
  const [selectedDbAction, setSelectedDbAction] = useState(null);
  const [dbForm, setDbForm] = useState({ name: 'Database Query', dbDriver: 'postgres', dbHost: '', dbPort: '5432', dbUser: '', dbPassword: '', dbName: '', dbSslMode: 'disable', dbQuery: '' });
  const dbActions = collection.dbRequests || [];

  const [selectedMock, setSelectedMock] = useState(null);
  const [isEditingMock, setIsEditingMock] = useState(false);
  const [monitoringMock, setMonitoringMock] = useState(null);
  const [mocks, setMocks] = useState([]);

  const fetchMocksList = async () => {
    try {
      const res = await fetch(`${API_BASE}/manage-mocks`);
      const data = await res.json();
      setMocks(data || []);

      // Sincroniza mocks do backend com mockFolders da coleção
      if (onUpdateMockFolders) {
        const backendMocks = data || [];
        const backendIds = new Set(backendMocks.map(m => m.id));
        const currentMockFolders = collection.mockFolders || [];

        // Remove de mockFolders os mocks que não existem mais no backend
        const removeDeleted = (items) => items
          .filter(i => i.type === 'folder' || backendIds.has(i.id))
          .map(i => i.type === 'folder' ? { ...i, requests: removeDeleted(i.requests || []) } : i);

        // Adiciona mocks do backend que não estão em mockFolders
        const existsInFolders = (items, mockId) => items.some(i => 
          i.id === mockId || (i.type === 'folder' && existsInFolders(i.requests || [], mockId))
        );

        const cleaned = removeDeleted(currentMockFolders);
        const newMocks = backendMocks.filter(m => !existsInFolders(cleaned, m.id));
        const updated = newMocks.length > 0 ? [...cleaned, ...newMocks] : cleaned;

        // Só atualiza se houve diferença
        if (JSON.stringify(updated) !== JSON.stringify(currentMockFolders)) {
          onUpdateMockFolders(collection.id, updated);
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (activeTab === 'mocks') fetchMocksList();
  }, [activeTab]);

  useEffect(() => {
    if (activeWorkflowId) {
      onTabChange('workflows');
      setEditingWorkflowId(activeWorkflowId);
    } else {
      setEditingWorkflowId(null);
    }
  }, [activeWorkflowId, onTabChange]);

  const handleSaveMock = async (mockToSave = selectedMock, shouldClose = true, skipRefresh = false) => {
    if (!mockToSave) return;
    try {
      await fetch(`${API_BASE}/manage-mocks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mockToSave)
      });
      if (shouldClose) setIsEditingMock(false);
      if (skipRefresh) {
        setMocks(prev => prev.map(m => m.id === mockToSave.id ? mockToSave : m));
      } else {
        fetchMocksList();
      }

      // Sincroniza com mockFolders da coleção para persistência e exportação
      if (onUpdateMockFolders) {
        const currentMockFolders = collection.mockFolders || [];
        const existsInFolders = (items) => items.some(i => 
          i.id === mockToSave.id || (i.type === 'folder' && existsInFolders(i.requests || []))
        );
        if (!existsInFolders(currentMockFolders)) {
          onUpdateMockFolders(collection.id, [...currentMockFolders, mockToSave]);
        } else {
          // Atualiza o mock existente
          const updateInItems = (items) => items.map(i => {
            if (i.id === mockToSave.id) return mockToSave;
            if (i.type === 'folder') return { ...i, requests: updateInItems(i.requests || []) };
            return i;
          });
          onUpdateMockFolders(collection.id, updateInItems(currentMockFolders));
        }
      }
    } catch (e) {}
  };

  const handleAddEnvironment = () => {
    const newEnv = { id: Date.now().toString(), name: t.collection.envModal.newEnvName, variables: [] };
    onUpdateEnvironments(collection.id, [...(collection.environments || []), newEnv]);
    setEditingEnvId(newEnv.id);
  };

  const handleDeleteEnvironment = (envId) => {
    const envs = collection.environments || [];
    if (envs.length <= 1) return;

    if (!window.confirm(t.collection.envModal.confirmDelete)) return;

    const newEnvs = envs.filter(e => e.id !== envId);
    onUpdateEnvironments(collection.id, newEnvs);
    if (editingEnvId === envId) setEditingEnvId(newEnvs[0].id);
    if (collection.activeEnvironmentId === envId) onSetActiveEnvironment(collection.id, newEnvs[0].id);
  };

  const handleUpdateEnvName = (envId, newName) => {
    const newEnvs = (collection.environments || []).map(e => e.id === envId ? { ...e, name: newName } : e);
    onUpdateEnvironments(collection.id, newEnvs);
    setIsRenamingEnv(null);
  };

  const handleAddVariable = () => {
    const newEnvs = (collection.environments || []).map(env => {
      if (env.id !== editingEnvId) return env;
      return { ...env, variables: [...(env.variables || []), { key: '', value: '' }] };
    });
    onUpdateEnvironments(collection.id, newEnvs);
  };

  const handleUpdateVariable = (vIndex, field, val) => {
    const newEnvs = (collection.environments || []).map(env => {
      if (env.id !== editingEnvId) return env;
      const newVars = [...env.variables];
      newVars[vIndex][field] = val;
      return { ...env, variables: newVars };
    });
    onUpdateEnvironments(collection.id, newEnvs);
  };

  const handleRemoveVariable = (vIndex) => {
    const newEnvs = (collection.environments || []).map(env => {
      if (env.id !== editingEnvId) return env;
      return { ...env, variables: env.variables.filter((_, i) => i !== vIndex) };
    });
    onUpdateEnvironments(collection.id, newEnvs);
  };

  const currentEnv = collection.environments?.find(e => e.id === editingEnvId) || collection.environments?.[0];
  const activeEnvForDisplay = collection.environments?.find(e => e.id === collection.activeEnvironmentId);

  const resolveVariables = (text) => {
    if (!text || !activeEnvForDisplay) return text;
    let resolved = text;
    activeEnvForDisplay.variables.forEach(v => {
      if (v.key) {
        const regex = new RegExp(`{{\\s*${v.key}\\s*}}`, 'g');
        resolved = resolved.replace(regex, v.value);
      }
    });
    return resolved;
  };

  const handleRunAndSwitch = (req, scenId, isWorkflow) => {
    if (rightPanelSize === 'minimized') setRightPanelSize('normal');
    setRightPanelTab('execution');
    onRunRequest(req, scenId, isWorkflow);
  };

  const handleRunSingleAndSwitch = (req) => {
    if (rightPanelSize === 'minimized') setRightPanelSize('normal');
    setRightPanelTab('execution');
    onRunSingleRequest(req);
  };

  const handleAddNewAction = () => {
    const newId = Date.now().toString();
    const newReq = { 
      id: newId, 
      name: 'HTTP Request', 
      method: 'GET', 
      url: '', 
      responses: [], 
      headers: [], 
      bodyParams: [], 
      assertions: [], 
      extractions: [],
      type: 'request'
    };
    onAddRequest(collection.id, newReq.name, null);
    onSelectRequest(newReq);
  };

  const handleAddNewWorkflow = () => {
    const newId = Date.now().toString();
    const newWorkflow = { id: newId, name: 'Workflow', description: '', steps: [] };
    onUpdateWorkflows(collection.id, [...(collection.workflows || []), newWorkflow]);
    setEditingWorkflowId(newId);
    if (setActiveWorkflowId) setActiveWorkflowId(newId);
  };

  const handleAddNewMock = async () => {
    const newMock = { 
      id: Date.now().toString(), 
      name: 'Mock', 
      path: '/api/v1/resource', 
      method: 'GET', 
      response: { status: 200, body: '{}', headers: { 'Content-Type': 'application/json' } }, 
      assertions: [], 
      active: false 
    };
    setSelectedMock(newMock);
    setIsEditingMock(true);
    setMonitoringMock(null);
    // Salva imediatamente no backend para aparecer na listagem lateral
    try {
      await fetch(`${API_BASE}/manage-mocks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMock)
      });
      fetchMocksList();
    } catch (e) {}
  };

  // Lógica de filtragem recursiva para buscar em pastas e requisições
  const getFilteredItems = (items, query) => {
    if (!query) return items;
    return items.reduce((acc, item) => {
      if (item.type === 'folder') {
        const filteredSub = getFilteredItems(item.requests || [], query);
        if (filteredSub.length > 0) {
          acc.push({ ...item, requests: filteredSub });
        }
      } else {
        const searchFields = [item.name, item.url, item.path].filter(Boolean).map(s => s.toLowerCase());
        if (searchFields.some(f => f.includes(query))) {
          acc.push(item);
        }
      }
      return acc;
    }, []);
  };

  const filteredItems = getFilteredItems(collection.requests, search.toLowerCase());
  const filteredWorkflows = getFilteredItems(collection.workflows || [], search.toLowerCase());
  
  // Combina pastas de mocks (armazenadas na coleção) com mocks do backend
  const getMockIdsInFolders = (folders) => {
    const ids = new Set();
    const collect = (items) => items.forEach(item => {
      if (item.type === 'folder') collect(item.requests || []);
      else ids.add(item.id);
    });
    collect(folders || []);
    return ids;
  };
  const mockIdsInFolders = getMockIdsInFolders(collection.mockFolders);
  const mockItems = [
    ...(collection.mockFolders || []),
    ...mocks.filter(m => !mockIdsInFolders.has(m.id))
  ];
  const filteredMocks = search.trim() 
    ? getFilteredItems(mockItems, search.toLowerCase())
    : mockItems;

  // Wrapper para mover que lida com mocks do backend → mockFolders
  const handleMoveRequest = (colId, itemId, targetFolderId, section) => {
    if (section === 'mocks') {
      const mockFromBackend = mocks.find(m => m.id === itemId);
      onMoveRequest(colId, itemId, targetFolderId, section, mockFromBackend);
      return;
    }
    onMoveRequest(colId, itemId, targetFolderId, section);
  };

  // Verifica se temos uma action selecionada para exibir o editor
  const isEditingAction = editorProps?.activeRequestId || 
                          (editorProps?.activeScenarioId && editorProps?.activeStepIndex !== null) ||
                          (editorProps?.activeWorkflowId && editorProps?.activeStepIndex !== null);

  return (
    <div className="flex flex-col h-full w-full theme-base overflow-hidden">
      {/* Modal de Gerenciamento de Ambientes */}
      {isEnvModalOpen && (
        <EnvironmentsModal
          collection={collection}
          t={t}
          editingEnvId={editingEnvId}
          setEditingEnvId={setEditingEnvId}
          isRenamingEnv={isRenamingEnv}
          setIsRenamingEnv={setIsRenamingEnv}
          currentEnv={currentEnv}
          onClose={() => setIsEnvModalOpen(false)}
          onAddEnvironment={handleAddEnvironment}
          onDeleteEnvironment={handleDeleteEnvironment}
          onUpdateEnvName={handleUpdateEnvName}
          onAddVariable={handleAddVariable}
          onUpdateVariable={handleUpdateVariable}
          onRemoveVariable={handleRemoveVariable}
          onSetActiveEnvironment={onSetActiveEnvironment}
        />
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Coluna 1: Sidebar */}
        <CollectionSidebar
          collection={collection}
          t={t}
          activeTab={activeTab}
          onTabChange={onTabChange}
          search={search}
          setSearch={setSearch}
          onBack={onBack}
          onAddRequest={onAddRequest}
          onAddFolder={onAddFolder}
          onImportCurl={onImportCurl}
          onSelectRequest={onSelectRequest}
          onDeleteRequest={onDeleteRequest}
          onDeleteFolder={onDeleteFolder}
          onDeleteWorkflow={onDeleteWorkflow}
          onReorderItem={onReorderItem}
          onMoveRequest={handleMoveRequest}
          onUpdateFolderName={onUpdateFolderName}
          onUpdateWorkflows={onUpdateWorkflows}
          editingWorkflowId={editingWorkflowId}
          setEditingWorkflowId={setEditingWorkflowId}
          setActiveWorkflowId={setActiveWorkflowId}
          mocks={mocks}
          selectedMock={selectedMock}
          monitoringMock={monitoringMock}
          setSelectedMock={setSelectedMock}
          setIsEditingMock={setIsEditingMock}
          setMonitoringMock={setMonitoringMock}
          fetchMocksList={fetchMocksList}
          handleAddNewAction={handleAddNewAction}
          handleAddNewWorkflow={handleAddNewWorkflow}
          handleAddNewMock={handleAddNewMock}
          handleAddNewAwsAction={() => {
            const newAction = { 
              id: Date.now().toString() + Math.random().toString(36).substr(2, 9), 
              name: 'AWS Action',
              awsAccessKey: '', awsSecretKey: '', awsSessionToken: '',
              awsRegion: 'us-east-1', awsService: 'sqs', awsAction: '',
              sqsQueueUrl: '', sqsMessageBody: '', sqsMessageGroupId: '', sqsDeduplicationId: '',
              sqsMaxMessages: 1, sqsWaitTime: 0, totalRequests: 1, duration: 1
            };
            onUpdateAwsRequests(collection.id, [...(collection.awsRequests || []), newAction]);
            setSelectedAwsAction(newAction);
            setAwsForm({ ...newAction });
          }}
          awsActions={awsActions}
          selectedAwsAction={selectedAwsAction}
          awsIsRunning={awsIsRunning}
          onSelectAwsAction={(action) => { 
            setSelectedAwsAction(action); setAwsForm({ ...action });
          }}
          onDeleteAwsAction={(id) => {
            onUpdateAwsRequests(collection.id, (collection.awsRequests || []).filter(a => a.id !== id));
            if (selectedAwsAction?.id === id) setSelectedAwsAction(null);
          }}
          onReorderAwsAction={(id, direction) => {
            const items = [...(collection.awsRequests || [])];
            const idx = items.findIndex(a => a.id === id);
            if (idx === -1) return;
            const newIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (newIdx < 0 || newIdx >= items.length) return;
            const [removed] = items.splice(idx, 1);
            items.splice(newIdx, 0, removed);
            onUpdateAwsRequests(collection.id, items);
          }}
          // Database sidebar props
          handleAddNewDbAction={() => {
            const newAction = { 
              id: Date.now().toString() + Math.random().toString(36).substr(2, 9), 
              name: 'Database Query',
              dbDriver: 'postgres', dbHost: '', dbPort: '5432', dbUser: '', dbPassword: '',
              dbName: '', dbSslMode: 'disable', dbQuery: ''
            };
            onUpdateDbRequests(collection.id, [...(collection.dbRequests || []), newAction]);
            setSelectedDbAction(newAction);
            setDbForm({ ...newAction });
          }}
          dbActions={dbActions}
          selectedDbAction={selectedDbAction}
          onSelectDbAction={(action) => { setSelectedDbAction(action); setDbForm({ ...action }); }}
          onDeleteDbAction={(id) => {
            onUpdateDbRequests(collection.id, (collection.dbRequests || []).filter(a => a.id !== id));
            if (selectedDbAction?.id === id) setSelectedDbAction(null);
          }}
          onReorderDbAction={(id, direction) => {
            const items = [...(collection.dbRequests || [])];
            const idx = items.findIndex(a => a.id === id);
            if (idx === -1) return;
            const newIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (newIdx < 0 || newIdx >= items.length) return;
            const [removed] = items.splice(idx, 1);
            items.splice(newIdx, 0, removed);
            onUpdateDbRequests(collection.id, items);
          }}
          editorProps={editorProps}
          rightPanelSize={rightPanelSize}
          setRightPanelSize={setRightPanelSize}
          filteredItems={filteredItems}
          filteredWorkflows={filteredWorkflows}
          filteredMocks={filteredMocks}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
          sidebarWidth={sidebarWidth}
          isResizing={isResizing}
        />

        {/* Resize Handle */}
        {!sidebarCollapsed && (
          <div
            className="w-1 cursor-col-resize hover:bg-[#7C5CFF]/40 active:bg-[#7C5CFF]/60 transition-colors shrink-0 relative group"
            onMouseDown={(e) => {
              e.preventDefault();
              const startX = e.clientX;
              const startWidth = sidebarWidth;
              setIsResizing(true);
              const onMouseMove = (ev) => {
                const diff = ev.clientX - startX;
                const newWidth = Math.min(Math.max(startWidth + diff, 180), 500);
                setSidebarWidth(newWidth);
              };
              const onMouseUp = () => {
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
                document.body.style.cursor = '';
                document.body.style.userSelect = '';
                setIsResizing(false);
              };
              document.addEventListener('mousemove', onMouseMove);
              document.addEventListener('mouseup', onMouseUp);
              document.body.style.cursor = 'col-resize';
              document.body.style.userSelect = 'none';
            }}
          >
            <div className="absolute inset-y-0 -left-1 -right-1 group-hover:bg-[#7C5CFF]/10" />
          </div>
        )}

        {/* Área Principal (Colunas 2 e 3) */}
        <div className="flex-1 flex overflow-hidden">
          {activeTab === 'requests' ? (
            <RequestsPanel
              t={t}
              collection={collection}
              editorProps={editorProps}
              isEditingAction={isEditingAction}
              rightPanelTab={rightPanelTab}
              setRightPanelTab={setRightPanelTab}
              rightPanelSize={rightPanelSize}
              setRightPanelSize={setRightPanelSize}
              isRunning={isRunning}
              reportData={reportData}
              requestLogs={requestLogs}
              liveStats={liveStats}
              sendRequests={sendRequests}
              stopTest={stopTest}
              lastExecutedPayload={lastExecutedPayload}
              onSaveResponseToDoc={onSaveResponseToDoc}
              docProps={docProps}
              onCloseRequestEditor={onCloseRequestEditor}
            />
          ) : activeTab === 'workflows' ? (
            <WorkflowsPanel
              t={t}
              collection={collection}
              editorProps={editorProps}
              editingWorkflowId={editingWorkflowId}
              setEditingWorkflowId={setEditingWorkflowId}
              setActiveWorkflowId={setActiveWorkflowId}
              setActiveStepIndex={setActiveStepIndex}
              setActiveSubIndex={setActiveSubIndex}
              onUpdateWorkflows={onUpdateWorkflows}
              onRunRequest={onRunRequest}
              onSelectRequest={onSelectRequest}
              rightPanelSize={rightPanelSize}
              setRightPanelSize={setRightPanelSize}
              isRunning={isRunning}
              reportData={reportData}
              requestLogs={requestLogs}
              liveStats={liveStats}
              sendRequests={sendRequests}
              stopTest={stopTest}
              lastExecutedPayload={lastExecutedPayload}
              onSaveResponseToDoc={onSaveResponseToDoc}
            />
          ) : activeTab === 'aws' ? (
            <AwsPanel
              t={t}
              collection={collection}
              selectedAwsAction={selectedAwsAction}
              setSelectedAwsAction={setSelectedAwsAction}
              awsForm={awsForm}
              setAwsForm={setAwsForm}
              onUpdateAwsRequests={onUpdateAwsRequests}
              rightPanelSize={rightPanelSize}
              setRightPanelSize={setRightPanelSize}
              activeEnvForDisplay={activeEnvForDisplay}
            />
          ) : activeTab === 'database' ? (
            <DatabasePanel
              t={t}
              collection={collection}
              selectedDbAction={selectedDbAction}
              setSelectedDbAction={setSelectedDbAction}
              dbForm={dbForm}
              setDbForm={setDbForm}
              onUpdateDbRequests={onUpdateDbRequests}
              rightPanelSize={rightPanelSize}
              setRightPanelSize={setRightPanelSize}
              activeEnvForDisplay={activeEnvForDisplay}
            />
          ) : (
            <MocksPanel
              t={t}
              collection={collection}
              selectedMock={selectedMock}
              setSelectedMock={setSelectedMock}
              isEditingMock={isEditingMock}
              setIsEditingMock={setIsEditingMock}
              monitoringMock={monitoringMock}
              setMonitoringMock={setMonitoringMock}
              handleSaveMock={handleSaveMock}
              rightPanelSize={rightPanelSize}
              setRightPanelSize={setRightPanelSize}
              mocks={mocks}
              fetchMocksList={fetchMocksList}
            />
          )}
        </div>
      </div>
    </div>
  );
}
