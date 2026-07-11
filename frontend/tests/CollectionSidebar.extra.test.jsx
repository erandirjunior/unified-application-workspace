import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CollectionSidebar from '../src/components/CollectionSidebar';
import { pt } from '../src/locales/pt';

const mockCollection = {
  id: 'col-1',
  name: 'Test Collection',
  requests: [
    { id: 'req-1', name: 'Get Users', method: 'GET', url: '/users', type: 'request' },
  ],
  workflows: [],
  mockFolders: [],
  awsRequests: [
    { id: 'aws-1', name: 'Send SQS', type: 'request' },
    { id: 'aws-2', name: 'Receive SQS', type: 'request' },
  ],
};

const defaultProps = {
  collection: mockCollection,
  t: pt,
  activeTab: 'requests',
  onTabChange: vi.fn(),
  search: '',
  setSearch: vi.fn(),
  onBack: vi.fn(),
  onAddRequest: vi.fn(),
  onAddFolder: vi.fn(),
  onImportCurl: vi.fn(),
  onSelectRequest: vi.fn(),
  onDeleteRequest: vi.fn(),
  onDeleteFolder: vi.fn(),
  onDeleteWorkflow: vi.fn(),
  onReorderItem: vi.fn(),
  onMoveRequest: vi.fn(),
  onUpdateFolderName: vi.fn(),
  onUpdateWorkflows: vi.fn(),
  editingWorkflowId: null,
  setEditingWorkflowId: vi.fn(),
  setActiveWorkflowId: vi.fn(),
  mocks: [],
  selectedMock: null,
  monitoringMock: null,
  setSelectedMock: vi.fn(),
  setIsEditingMock: vi.fn(),
  setMonitoringMock: vi.fn(),
  fetchMocksList: vi.fn(),
  handleAddNewAction: vi.fn(),
  handleAddNewWorkflow: vi.fn(),
  handleAddNewMock: vi.fn(),
  handleAddNewAwsAction: vi.fn(),
  awsActions: mockCollection.awsRequests,
  selectedAwsAction: null,
  awsIsRunning: false,
  onSelectAwsAction: vi.fn(),
  onDeleteAwsAction: vi.fn(),
  onReorderAwsAction: vi.fn(),
  editorProps: { activeRequestId: null },
  rightPanelSize: 'normal',
  setRightPanelSize: vi.fn(),
  filteredItems: mockCollection.requests,
  filteredWorkflows: [],
  filteredMocks: [],
  sidebarCollapsed: false,
  setSidebarCollapsed: vi.fn(),
};

describe('CollectionSidebar - AWS tab', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render aws actions in aws tab', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    expect(screen.getByText('Send SQS')).toBeInTheDocument();
    expect(screen.getByText('Receive SQS')).toBeInTheDocument();
  });

  it('should call handleAddNewAwsAction when Action button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    const actionBtn = screen.getByText('Action');
    fireEvent.click(actionBtn);
    expect(defaultProps.handleAddNewAwsAction).toHaveBeenCalled();
  });

  it('should call onAddFolder with aws section when Pasta button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    const pastaBtn = screen.getByText(pt.collection.folderLabel);
    fireEvent.click(pastaBtn);
    expect(defaultProps.onAddFolder).toHaveBeenCalledWith('col-1', pt.collection.newFolderPlaceholder, 'aws');
  });

  it('should call onSelectAwsAction when an aws action is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    fireEvent.click(screen.getByText('Send SQS'));
    expect(defaultProps.onSelectAwsAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'aws-1' }));
  });

  it('should highlight selected aws action', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" selectedAwsAction={{ id: 'aws-1' }} />);
    const item = screen.getByText('Send SQS').closest('[class*="border"]');
    expect(item.className).toContain('border-amber-500');
  });

  it('should show spinner on running aws action', () => {
    const { container } = render(<CollectionSidebar {...defaultProps} activeTab="aws" selectedAwsAction={{ id: 'aws-1' }} awsIsRunning={true} />);
    const spinner = container.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });

  it('should call onDeleteAwsAction when delete button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    const item = screen.getByText('Send SQS').closest('.group');
    fireEvent.mouseOver(item);
    const buttons = item.querySelectorAll('button');
    const deleteBtn = buttons[buttons.length - 1]; // last button is delete
    fireEvent.click(deleteBtn);
    expect(defaultProps.onDeleteAwsAction).toHaveBeenCalledWith('aws-1');
  });

  it('should call onReorderAwsAction up when up button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    const item = screen.getByText('Receive SQS').closest('.group');
    const buttons = item.querySelectorAll('button');
    // First button is up
    fireEvent.click(buttons[0]);
    expect(defaultProps.onReorderAwsAction).toHaveBeenCalledWith('aws-2', 'up');
  });

  it('should call onReorderAwsAction down when down button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" />);
    const item = screen.getByText('Send SQS').closest('.group');
    const buttons = item.querySelectorAll('button');
    // Second button is down
    fireEvent.click(buttons[1]);
    expect(defaultProps.onReorderAwsAction).toHaveBeenCalledWith('aws-1', 'down');
  });

  it('should show empty state when no aws actions', () => {
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={[]} />);
    expect(screen.getByText(pt.common.empty)).toBeInTheDocument();
  });
});

describe('CollectionSidebar - AWS tab with folders', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render aws folder and expand on click', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'SQS Folder', type: 'folder', requests: [
        { id: 'aws-sub-1', name: 'Sub Action', type: 'request' }
      ]},
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} />);
    expect(screen.getByText('SQS Folder')).toBeInTheDocument();

    // Expand folder
    fireEvent.click(screen.getByText('SQS Folder'));
    expect(screen.getByText('Sub Action')).toBeInTheDocument();
  });

  it('should select sub-action inside aws folder', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'SQS Folder', type: 'folder', requests: [
        { id: 'aws-sub-1', name: 'Sub Action', type: 'request' }
      ]},
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} />);
    fireEvent.click(screen.getByText('SQS Folder'));
    fireEvent.click(screen.getByText('Sub Action'));
    expect(defaultProps.onSelectAwsAction).toHaveBeenCalledWith(expect.objectContaining({ id: 'aws-sub-1' }));
  });

  it('should rename aws folder', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'SQS Folder', type: 'folder', requests: [] },
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} />);
    
    // Click rename button
    const renameBtn = screen.getByTitle(pt.collection.tooltips.renameFolder);
    fireEvent.click(renameBtn);
    
    const input = screen.getByDisplayValue('SQS Folder');
    fireEvent.change(input, { target: { value: 'Renamed Folder' } });
    fireEvent.blur(input);
    expect(defaultProps.onUpdateFolderName).toHaveBeenCalledWith('col-1', 'Renamed Folder', 'aws-folder-1', 'aws');
  });

  it('should delete aws folder', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'SQS Folder', type: 'folder', requests: [] },
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} />);
    
    const deleteBtn = screen.getByTitle(pt.collection.tooltips.deleteFolder);
    fireEvent.click(deleteBtn);
    expect(defaultProps.onDeleteFolder).toHaveBeenCalledWith('col-1', 'aws-folder-1', 'aws');
  });

  it('should reorder aws folder up and down', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'First Folder', type: 'folder', requests: [] },
      { id: 'aws-folder-2', name: 'Second Folder', type: 'folder', requests: [] },
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} />);
    
    // Second folder's up button
    const secondFolder = screen.getByText('Second Folder').closest('[class*="space-y"]');
    const upBtn = secondFolder.querySelector(`button[title="${pt.collection.tooltips.moveUp}"]`);
    fireEvent.click(upBtn);
    expect(defaultProps.onReorderAwsAction).toHaveBeenCalledWith('aws-folder-2', 'up');
  });

  it('should auto-expand aws folder when search is active', () => {
    const awsWithFolder = [
      { id: 'aws-folder-1', name: 'SQS Folder', type: 'folder', requests: [
        { id: 'aws-sub-1', name: 'Sub Action', type: 'request' }
      ]},
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="aws" awsActions={awsWithFolder} search="Sub" />);
    // Folder should auto-expand when search is active
    expect(screen.getByText('Sub Action')).toBeInTheDocument();
  });
});

describe('CollectionSidebar - sidebar collapsed state', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should show expand button when sidebar is collapsed', () => {
    render(<CollectionSidebar {...defaultProps} sidebarCollapsed={true} />);
    const expandBtn = screen.getByTitle(pt.config.panels.expand);
    expect(expandBtn).toBeInTheDocument();
  });

  it('should call setSidebarCollapsed(false) when expand button is clicked', () => {
    render(<CollectionSidebar {...defaultProps} sidebarCollapsed={true} />);
    const expandBtn = screen.getByTitle(pt.config.panels.expand);
    fireEvent.click(expandBtn);
    expect(defaultProps.setSidebarCollapsed).toHaveBeenCalledWith(false);
  });

  it('should hide collection name and items when collapsed', () => {
    render(<CollectionSidebar {...defaultProps} sidebarCollapsed={true} />);
    expect(screen.queryByText('Test Collection')).not.toBeInTheDocument();
    expect(screen.queryByText('Get Users')).not.toBeInTheDocument();
  });
});

describe('CollectionSidebar - mock delete with state cleanup', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should delete mock that is currently selected and reset state', async () => {
    const mocks = [{ id: 'mock-1', name: 'Selected Mock', method: 'GET', active: false }];
    window.confirm.mockReturnValueOnce(true);
    global.fetch.mockResolvedValueOnce({ ok: true });

    render(<CollectionSidebar {...defaultProps} activeTab="mocks" filteredMocks={mocks} selectedMock={mocks[0]} />);
    const mockItem = screen.getByText('Selected Mock').closest('.group');
    const buttons = mockItem.querySelectorAll('button');
    const deleteBtn = buttons[buttons.length - 1]; // last button
    await act(async () => { fireEvent.click(deleteBtn); });

    expect(window.confirm).toHaveBeenCalledWith(pt.mocks.confirmDelete);
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('manage-mocks?id=mock-1'), expect.objectContaining({ method: 'DELETE' }));
    expect(defaultProps.fetchMocksList).toHaveBeenCalled();
    expect(defaultProps.setSelectedMock).toHaveBeenCalledWith(null);
    expect(defaultProps.setIsEditingMock).toHaveBeenCalledWith(false);
  });

  it('should delete mock that is currently monitoring and reset monitoring', async () => {
    const mocks = [{ id: 'mock-2', name: 'Monitoring Mock', method: 'POST', active: true }];
    window.confirm.mockReturnValueOnce(true);
    global.fetch.mockResolvedValueOnce({ ok: true });

    render(<CollectionSidebar {...defaultProps} activeTab="mocks" filteredMocks={mocks} monitoringMock={mocks[0]} />);
    const mockItem = screen.getByText('Monitoring Mock').closest('.group');
    const buttons = mockItem.querySelectorAll('button');
    const deleteBtn = buttons[buttons.length - 1];
    await act(async () => { fireEvent.click(deleteBtn); });

    expect(defaultProps.setMonitoringMock).toHaveBeenCalledWith(null);
  });

  it('should not delete mock when confirm is cancelled', () => {
    const mocks = [{ id: 'mock-3', name: 'Kept Mock', method: 'GET', active: false }];
    window.confirm.mockReturnValueOnce(false);

    render(<CollectionSidebar {...defaultProps} activeTab="mocks" filteredMocks={mocks} />);
    const mockItem = screen.getByText('Kept Mock').closest('.group');
    const buttons = mockItem.querySelectorAll('button');
    const deleteBtn = buttons[buttons.length - 1];
    fireEvent.click(deleteBtn);

    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('manage-mocks?id=mock-3'), expect.anything());
  });
});

describe('CollectionSidebar - mock reorder buttons', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call onReorderItem for mock up', () => {
    const mocks = [
      { id: 'mock-1', name: 'First Mock', method: 'GET', active: false },
      { id: 'mock-2', name: 'Second Mock', method: 'POST', active: false },
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="mocks" filteredMocks={mocks} />);
    const secondItem = screen.getByText('Second Mock').closest('.group');
    const buttons = secondItem.querySelectorAll('button');
    // First button is up
    fireEvent.click(buttons[0]);
    expect(defaultProps.onReorderItem).toHaveBeenCalledWith('col-1', 'mock-2', 'up', 'mocks');
  });

  it('should call onReorderItem for mock down', () => {
    const mocks = [
      { id: 'mock-1', name: 'First Mock', method: 'GET', active: false },
      { id: 'mock-2', name: 'Second Mock', method: 'POST', active: false },
    ];
    render(<CollectionSidebar {...defaultProps} activeTab="mocks" filteredMocks={mocks} />);
    const firstItem = screen.getByText('First Mock').closest('.group');
    const buttons = firstItem.querySelectorAll('button');
    // Second button is down
    fireEvent.click(buttons[1]);
    expect(defaultProps.onReorderItem).toHaveBeenCalledWith('col-1', 'mock-1', 'down', 'mocks');
  });
});
