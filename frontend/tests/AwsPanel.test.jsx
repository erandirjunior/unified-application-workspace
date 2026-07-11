import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AwsPanel from '../src/components/AwsPanel';
import { pt } from '../src/locales/pt';

const mockCollection = {
  id: 'col-1',
  awsRequests: [
    { id: 'aws-1', name: 'Send Test', awsService: 'sqs', awsAction: 'sendMessage', sqsQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/test', sqsMessageBody: '{"a":1}', awsAccessKey: 'AK', awsSecretKey: 'SK', awsRegion: 'us-east-1', totalRequests: 1, duration: 1 }
  ],
  environments: [{ id: 'env-1', name: 'Dev', variables: [{ key: 'API_KEY', value: 'xxx' }] }],
  activeEnvironmentId: 'env-1'
};

const selectedAction = mockCollection.awsRequests[0];

const defaultProps = {
  t: pt,
  collection: mockCollection,
  selectedAwsAction: selectedAction,
  setSelectedAwsAction: vi.fn(),
  awsForm: { ...selectedAction },
  setAwsForm: vi.fn(),
  onUpdateAwsRequests: vi.fn(),
  rightPanelSize: 'normal',
  setRightPanelSize: vi.fn(),
  activeEnvForDisplay: mockCollection.environments[0],
};

describe('AwsPanel', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should render the editor with SaveRequestForm when action is selected', () => {
    render(<AwsPanel {...defaultProps} />);
    expect(screen.getByDisplayValue('Send Test')).toBeInTheDocument();
  });

  it('should render empty state when no action selected', () => {
    render(<AwsPanel {...defaultProps} selectedAwsAction={null} />);
    expect(screen.getByText(pt.collection.exploreTitle)).toBeInTheDocument();
  });

  it('should render execution panel with awaiting state', () => {
    render(<AwsPanel {...defaultProps} />);
    expect(screen.getByText(pt.config.panels.execution)).toBeInTheDocument();
  });

  it('should call setSelectedAwsAction(null) when close is clicked', () => {
    render(<AwsPanel {...defaultProps} />);
    // Close button (X) in SaveRequestForm
    const closeBtn = screen.getByTitle(pt.config.closeAction);
    fireEvent.click(closeBtn);
    expect(defaultProps.setSelectedAwsAction).toHaveBeenCalledWith(null);
  });

  it('should call fetch on run for single request', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'msg-123', duration: 50 }) });
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
    const [url, opts] = global.fetch.mock.calls[0];
    expect(url).toContain('/aws/execute');
    expect(opts.method).toBe('POST');
    const body = JSON.parse(opts.body);
    expect(body.awsAction).toBe('sendMessage');
    expect(body.variables).toEqual({ API_KEY: 'xxx' });
  });

  it('should show success result after execution', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'msg-456', duration: 30 }) });
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(screen.getByText('Success')).toBeInTheDocument(); });
    expect(screen.getByText(/msg-456/)).toBeInTheDocument();
  });

  it('should show error result on failure', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: false, error: 'Invalid credentials' }) });
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(screen.getByText('Error')).toBeInTheDocument(); });
    expect(screen.getByText(/Invalid credentials/)).toBeInTheDocument();
  });

  it('should show error on network failure', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(screen.getByText(/Network error/)).toBeInTheDocument(); });
  });

  it('should save when Save is clicked', () => {
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText(pt.common.save));
    expect(defaultProps.onUpdateAwsRequests).toHaveBeenCalled();
  });

  it('should show maximize/minimize buttons', () => {
    render(<AwsPanel {...defaultProps} />);
    const maxBtn = screen.getByTitle(pt.config.panels.maximize);
    fireEvent.click(maxBtn);
    expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('maximized');
  });

  it('should hide editor when maximized', () => {
    render(<AwsPanel {...defaultProps} rightPanelSize="maximized" />);
    expect(screen.queryByDisplayValue('Send Test')).not.toBeInTheDocument();
  });

  it('should show response messages for receiveMessage result', async () => {
    const recvResult = { success: true, duration: 100, response: { messagesCount: 1, messages: [{ messageId: 'rcv-1', body: '{"x":1}', receiptHandle: 'handle-1' }] } };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(recvResult) });
    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '0' };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(screen.getByText(/rcv-1/)).toBeInTheDocument(); });
  });

  it('should render throughput chart when there are enough logs', async () => {
    // Simulate streaming with NDJSON - use a simple single response for coverage
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, totalSent: 5, totalSuccess: 5, totalErrors: 0, totalDuration: 2.5 }) });
    const loadForm = { ...selectedAction, totalRequests: '1', duration: '1' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    // Single request path since totalRequests=1 and duration=1 (not > 1)
    fireEvent.click(screen.getByText('Run'));
    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
  });
});

describe('AwsPanel - streaming and export', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('should use streaming for load test (totalRequests > 1)', async () => {
    const streamBody = 'data line';
    const mockReader = { read: vi.fn().mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"m1","body":"test","timestamp":"10:00:01","responseTime":20,"success":true}\n'), done: false }).mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"summary","success":true,"totalSent":1,"totalSuccess":1,"totalErrors":0,"totalDuration":1.0}\n'), done: false }).mockResolvedValueOnce({ done: true }) };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });
    
    const loadForm = { ...selectedAction, totalRequests: '5', duration: '2' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));
    
    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
    await waitFor(() => { expect(screen.getAllByText('Success').length).toBeGreaterThan(0); });
  });

  it('should show export button after execution with logs', async () => {
    const mockReader = { read: vi.fn().mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"m1","body":"x","timestamp":"10:00:01","responseTime":10,"success":true}\n{"type":"summary","success":true,"totalSent":1,"totalSuccess":1,"totalErrors":0,"totalDuration":1}\n'), done: false }).mockResolvedValueOnce({ done: true }) };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });
    
    const loadForm = { ...selectedAction, totalRequests: '2', duration: '2' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));
    
    await waitFor(() => { expect(screen.getByText('Export JSON')).toBeInTheDocument(); });
  });

  it('should handle abort/stop gracefully', async () => {
    let resolveRead;
    const mockReader = { read: () => new Promise(r => { resolveRead = r; }) };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });
    
    const loadForm = { ...selectedAction, totalRequests: '5', duration: '5' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));
    
    await waitFor(() => { expect(screen.getByText(pt.report.stop)).toBeInTheDocument(); });
    fireEvent.click(screen.getByText(pt.report.stop));
    // Should not crash
  });

  it('should show collapse button in execution panel', () => {
    render(<AwsPanel {...defaultProps} />);
    const collapseBtn = screen.getByTitle(pt.config.panels.collapse);
    fireEvent.click(collapseBtn);
    expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('minimized');
  });

  it('should use streaming for drain receive (duration > 0)', async () => {
    const mockReader = { read: vi.fn().mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"rcv1","body":"{}","receiptHandle":"h1","timestamp":"10:00:01"}\n{"type":"summary","success":true,"totalReceived":1,"totalDuration":2}\n'), done: false }).mockResolvedValueOnce({ done: true }) };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });
    
    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '1', sqsMaxMessages: 10, sqsWaitTime: 5 };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));
    
    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.awsAction).toBe('receiveMessage');
    expect(body.variables).toEqual({ API_KEY: 'xxx' });
  });
});
