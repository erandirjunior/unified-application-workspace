import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CollectionView from '../src/views/CollectionView';
import { pt } from '../src/locales/pt';

const mockCollection = {
  id: 'col-1',
  name: 'Test Collection',
  requests: [
    { id: 'req-1', name: 'Get Users', method: 'GET', url: 'http://api.local/users', type: 'request' },
  ],
  environments: [
    { id: 'env-1', name: 'Prod', variables: [{ key: 'host', value: 'api.com' }] },
  ],
  activeEnvironmentId: 'env-1',
  scenarios: [],
  workflows: [{ id: 'wf-1', name: 'Flow 1', steps: [] }],
  mockFolders: [],
  awsRequests: [],
};

const defaultProps = {
  collection: mockCollection,
  t: pt,
  activeTab: 'requests',
  onTabChange: vi.fn(),
  onSelectRequest: vi.fn(),
  onUpdateName: vi.fn(),
  onViewDocumentation: vi.fn(),
  onRunRequest: vi.fn(),
  onRunSingleRequest: vi.fn(),
  onBack: vi.fn(),
  onAddRequest: vi.fn(),
  onAddFolder: vi.fn(),
  onImportCurl: vi.fn(),
  onMoveRequest: vi.fn(),
  onDeleteRequest: vi.fn(),
  onDeleteFolder: vi.fn(),
  onDeleteWorkflow: vi.fn(),
  onReorderItem: vi.fn(),
  onUpdateFolderName: vi.fn(),
  onUpdateEnvironments: vi.fn(),
  onSetActiveEnvironment: vi.fn(),
  onUpdateScenarios: vi.fn(),
  onUpdateWorkflows: vi.fn(),
  onUpdateMockFolders: vi.fn(),
  onUpdateAwsRequests: vi.fn(),
  onUpdateDbRequests: vi.fn(),
  onUpdateDatasets: vi.fn(),
  onToggleSelection: vi.fn(),
  onViewUnifiedDoc: vi.fn(),
  selectedRequestIds: [],
  isEnvModalOpen: false,
  setIsEnvModalOpen: vi.fn(),
  editorProps: {},
  onCloseRequestEditor: vi.fn(),
  setActiveWorkflowId: vi.fn(),
  setActiveStepIndex: vi.fn(),
  setActiveSubIndex: vi.fn(),
  reportData: null,
  requestLogs: [],
  isRunning: false,
  stopTest: vi.fn(),
  sendRequests: vi.fn(),
  lastExecutedPayload: null,
  onSaveResponseToDoc: vi.fn(),
  activeWorkflowId: null,
};

describe('CollectionView - sidebar resize handle', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render the resize handle', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');
    expect(handle).toBeInTheDocument();
  });

  it('should resize sidebar on mousedown + mousemove + mouseup', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');
    const sidebar = container.querySelector('[style*="width"]');

    // Initial width should be 280px
    expect(sidebar.style.width).toBe('280px');

    // Start drag
    fireEvent.mouseDown(handle, { clientX: 280 });

    // Move to the right by 70px
    fireEvent.mouseMove(document, { clientX: 350 });

    // End drag
    fireEvent.mouseUp(document);

    // Sidebar width should be updated to 350px
    expect(sidebar.style.width).toBe('350px');
  });

  it('should clamp width to minimum 180px', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');

    fireEvent.mouseDown(handle, { clientX: 280 });
    // Drag far left (280 - 200 = 80, but min is 180)
    fireEvent.mouseMove(document, { clientX: 80 });
    fireEvent.mouseUp(document);

    const sidebar = container.querySelector('[style*="width"]');
    expect(parseInt(sidebar.style.width)).toBe(180);
  });

  it('should clamp width to maximum 500px', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');

    fireEvent.mouseDown(handle, { clientX: 280 });
    // Drag far right (280 + 500 = 780, width would be 780 but max is 500)
    fireEvent.mouseMove(document, { clientX: 780 });
    fireEvent.mouseUp(document);

    const sidebar = container.querySelector('[style*="width"]');
    expect(parseInt(sidebar.style.width)).toBe(500);
  });

  it('should remove transition class during resize', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');
    const sidebar = container.querySelector('[style*="width"]');

    // Before drag: has transition
    expect(sidebar.className).toContain('transition-all');

    // Start drag
    fireEvent.mouseDown(handle, { clientX: 280 });
    fireEvent.mouseMove(document, { clientX: 300 });

    // During drag: no transition
    expect(sidebar.className).not.toContain('transition-all');

    // End drag
    fireEvent.mouseUp(document);

    // After drag: transition is back
    expect(sidebar.className).toContain('transition-all');
  });

  it('should set document cursor and userSelect during drag', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');

    fireEvent.mouseDown(handle, { clientX: 280 });
    expect(document.body.style.cursor).toBe('col-resize');
    expect(document.body.style.userSelect).toBe('none');

    fireEvent.mouseUp(document);
    expect(document.body.style.cursor).toBe('');
    expect(document.body.style.userSelect).toBe('');
  });

  it('should handle multiple sequential drags', () => {
    const { container } = render(<CollectionView {...defaultProps} />);
    const handle = container.querySelector('[class*="cursor-col-resize"]');

    // First drag: 280 + 20 = 300
    fireEvent.mouseDown(handle, { clientX: 280 });
    fireEvent.mouseMove(document, { clientX: 300 });
    fireEvent.mouseUp(document);

    const sidebar = container.querySelector('[style*="width"]');
    expect(sidebar.style.width).toBe('300px');

    // Second drag: 300 + 50 = 350
    fireEvent.mouseDown(handle, { clientX: 300 });
    fireEvent.mouseMove(document, { clientX: 350 });
    fireEvent.mouseUp(document);

    expect(sidebar.style.width).toBe('350px');
  });
});

describe('CollectionView - workflow add', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render workflow tab items', () => {
    render(<CollectionView {...defaultProps} activeTab="workflows" />);
    expect(screen.getByText('Flow 1')).toBeInTheDocument();
  });
});

describe('CollectionView - AWS actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render AWS tab with Action button', () => {
    render(<CollectionView {...defaultProps} activeTab="aws" />);
    expect(screen.getByText('Action')).toBeInTheDocument();
  });

  it('should call onUpdateAwsRequests when adding AWS action', () => {
    render(<CollectionView {...defaultProps} activeTab="aws" />);
    fireEvent.click(screen.getByText('Action'));
    expect(defaultProps.onUpdateAwsRequests).toHaveBeenCalled();
  });
});

describe('CollectionView - mock interaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      json: () => Promise.resolve([]),
      ok: true,
    });
  });

  it('should fetch mocks on mocks tab', async () => {
    render(<CollectionView {...defaultProps} activeTab="mocks" />);
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/manage-mocks'));
    });
  });
});
