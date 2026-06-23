import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AwsPanel from '../src/components/AwsPanel';
import { pt } from '../src/locales/pt';

const mockCollection = {
  id: 'col-1',
  awsRequests: [
    { id: 'aws-1', name: 'Send Test', awsService: 'sqs', awsAction: 'sendMessage', sqsQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/test', sqsMessageBody: '{"a":1}', sqsMessageGroupId: 'grp1', sqsDeduplicationId: 'ded1', awsAccessKey: 'AK', awsSecretKey: 'SK', awsRegion: 'us-east-1', totalRequests: 1, duration: 1 }
  ],
  environments: [{ id: 'env-1', name: 'Dev', variables: [{ key: 'API_KEY', value: 'xxx' }, { key: 'REGION', value: 'us-east-1' }] }],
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

describe('AwsPanel - AwsLogItem interactions', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should expand and collapse a log item after streaming', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"msg-1","body":"{\\"x\\":1}","timestamp":"10:00:01","responseTime":20,"success":true,"groupId":"g1","dedupId":"d1"}\n'), done: false })
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"summary","success":true,"totalSent":1,"totalSuccess":1,"totalErrors":0,"totalDuration":1.0}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '5', duration: '2' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/msg-1/)).toBeInTheDocument(); });

    // Expand the log item
    fireEvent.click(screen.getByText(/msg-1/));
    await waitFor(() => {
      expect(screen.getByText(/Group ID:/)).toBeInTheDocument();
      expect(screen.getByText(/Dedup ID:/)).toBeInTheDocument();
    });

    // Collapse again - after expand, msg-1 appears in multiple places, use getAllByText
    fireEvent.click(screen.getAllByText(/msg-1/)[0]);
  });

  it('should show error in log item when success is false', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"","body":"","timestamp":"10:00:02","responseTime":50,"success":false,"error":"AccessDenied"}\n'), done: false })
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"summary","success":false,"totalSent":1,"totalSuccess":0,"totalErrors":1,"totalDuration":0.5}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '2', duration: '1' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/AccessDenied/)).toBeInTheDocument(); });
  });
});

describe('AwsPanel - AwsReceivedMessageItem interactions', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should expand received message and show details', async () => {
    const recvResult = {
      success: true,
      duration: 100,
      response: {
        messagesCount: 1,
        messages: [{
          messageId: 'rcv-msg-1',
          body: '{"orderId":"12345","status":"ok"}',
          receiptHandle: 'handle-xyz-123',
          md5OfBody: 'abc123md5',
          attributes: { SentTimestamp: '1700000000', ApproximateReceiveCount: '1' }
        }]
      }
    };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(recvResult) });

    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '0' };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/rcv-msg-1/)).toBeInTheDocument(); });

    // Expand the message
    fireEvent.click(screen.getByText(/rcv-msg-1/));
    await waitFor(() => {
      expect(screen.getByText(/abc123md5/)).toBeInTheDocument();
      expect(screen.getByText(/SentTimestamp/)).toBeInTheDocument();
      expect(screen.getByText(/handle-xyz-123/)).toBeInTheDocument();
    });
  });

  it('should show copy buttons and handle copy action', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const recvResult = {
      success: true,
      duration: 50,
      response: {
        messagesCount: 1,
        messages: [{ messageId: 'rcv-2', body: '{"val":1}', receiptHandle: 'handle-2' }]
      }
    };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(recvResult) });

    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '0' };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/rcv-2/)).toBeInTheDocument(); });

    // Expand to see copy buttons
    fireEvent.click(screen.getByText(/rcv-2/));
    await waitFor(() => { expect(screen.getAllByText('Copy').length).toBeGreaterThan(0); });

    // Click first copy button (body)
    const copyButtons = screen.getAllByText('Copy');
    fireEvent.click(copyButtons[0]);
    expect(writeText).toHaveBeenCalledWith('{"val":1}');

    // Should show '✓ Copied' briefly
    await waitFor(() => { expect(screen.getByText('✓ Copied')).toBeInTheDocument(); });
  });

  it('should render deleted indicator on message', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"del-1","body":"{}","receiptHandle":"h1","timestamp":"10:00:01","deleted":true}\n'), done: false })
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"summary","success":true,"totalReceived":1,"totalDuration":2}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '1' };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/del-1/)).toBeInTheDocument(); });

    // Expand to check deleted status
    fireEvent.click(screen.getByText(/del-1/));
    await waitFor(() => { expect(screen.getByText(/Deleted:/)).toBeInTheDocument(); });
  });
});

describe('AwsPanel - ThroughputChart rendering', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should render throughput chart with sufficient log data', async () => {
    const logs = [];
    for (let i = 0; i < 5; i++) {
      logs.push(`{"type":"log","messageId":"m${i}","body":"test","timestamp":"10:00:0${i}","responseTime":${10 + i},"success":true}\n`);
    }
    logs.push('{"type":"summary","success":true,"totalSent":5,"totalSuccess":5,"totalErrors":0,"totalDuration":5.0}\n');

    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode(logs.join('')), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '5', duration: '5' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/Throughput/)).toBeInTheDocument(); });
    expect(screen.getByText(/Avg:/)).toBeInTheDocument();
    expect(screen.getByText(/Peak:/)).toBeInTheDocument();
  });

  it('should NOT render throughput chart with less than 3 logs', async () => {
    // Single request (not a load test), returns json directly
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'single-1', duration: 20 }) });

    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText('Success')).toBeInTheDocument(); });
    expect(screen.queryByText(/Throughput/)).not.toBeInTheDocument();
  });
});

describe('AwsPanel - AwsLogsList filter', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should filter logs by messageId or body content', async () => {
    const logs = [];
    for (let i = 0; i < 7; i++) {
      logs.push(`{"type":"log","messageId":"msg-${i}","body":"payload-${i}","timestamp":"10:00:0${i}","responseTime":10,"success":true}\n`);
    }
    logs.push('{"type":"summary","success":true,"totalSent":7,"totalSuccess":7,"totalErrors":0,"totalDuration":7.0}\n');

    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode(logs.join('')), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '7', duration: '7' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/msg-0/)).toBeInTheDocument(); });

    // Filter input should appear when there are > 5 logs
    const filterInput = screen.getByPlaceholderText(/Filter by message ID/);
    expect(filterInput).toBeInTheDocument();

    // Type a filter
    fireEvent.change(filterInput, { target: { value: 'msg-3' } });
    await waitFor(() => {
      expect(screen.getByText(/msg-3/)).toBeInTheDocument();
    });
  });
});

describe('AwsPanel - export functionality', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should show export button and trigger download', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"exp-1","body":"data","timestamp":"10:00:01","responseTime":10,"success":true}\n{"type":"summary","success":true,"totalSent":1,"totalSuccess":1,"totalErrors":0,"totalDuration":1}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '2', duration: '2' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText('Export JSON')).toBeInTheDocument(); });

    // Click export - should not throw
    fireEvent.click(screen.getByText('Export JSON'));
    expect(global.URL.createObjectURL).toHaveBeenCalled();
  });
});

describe('AwsPanel - panel size interactions', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should expand from minimized when running', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'id-1', duration: 10 }) });
    // When minimized, the editor is still rendered (rightPanelSize only affects the execution panel width)
    // But the Run button is in the editor area which IS visible when rightPanelSize=minimized
    render(<AwsPanel {...defaultProps} rightPanelSize="minimized" />);
    fireEvent.click(screen.getByText('Run'));
    expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('normal');
  });

  it('should toggle maximize to restore', () => {
    render(<AwsPanel {...defaultProps} rightPanelSize="maximized" />);
    const restoreBtn = screen.getByTitle(pt.config.panels.restore);
    fireEvent.click(restoreBtn);
    expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('normal');
  });

  it('should toggle minimize to expand', () => {
    // When minimized, the collapse/expand button uses the expand title
    render(<AwsPanel {...defaultProps} rightPanelSize="minimized" />);
    const expandBtn = screen.getByTitle(pt.config.panels.expand);
    fireEvent.click(expandBtn);
    expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('normal');
  });
});

describe('AwsPanel - response display variations', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should display string response as-is', async () => {
    const result = { success: true, duration: 30, response: 'Queue purged successfully' };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(result) });

    const purgeForm = { ...selectedAction, awsAction: 'purgeQueue', totalRequests: 1, duration: 1 };
    render(<AwsPanel {...defaultProps} awsForm={purgeForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText('Queue purged successfully')).toBeInTheDocument(); });
  });

  it('should display object response as formatted JSON', async () => {
    const result = { success: true, duration: 30, response: { queueUrl: 'https://sqs.us-east-1.amazonaws.com/123/new-q' } };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(result) });

    const createForm = { ...selectedAction, awsAction: 'createQueue', totalRequests: 1, duration: 1 };
    render(<AwsPanel {...defaultProps} awsForm={createForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/queueUrl/)).toBeInTheDocument(); });
  });

  it('should display duration in ms when no totalDuration', async () => {
    const result = { success: true, duration: 45, response: { attributes: {} } };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(result) });

    const attrForm = { ...selectedAction, awsAction: 'getQueueAttributes', totalRequests: 1, duration: 1 };
    render(<AwsPanel {...defaultProps} awsForm={attrForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/45ms/)).toBeInTheDocument(); });
  });

  it('should display load test summary with total/success/errors', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"l1","body":"x","timestamp":"10:00:01","responseTime":5,"success":true}\n{"type":"log","messageId":"","body":"","timestamp":"10:00:01","responseTime":10,"success":false,"error":"Timeout"}\n{"type":"summary","success":true,"totalSent":2,"totalSuccess":1,"totalErrors":1,"totalDuration":2.5}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '2', duration: '2' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => {
      expect(screen.getByText(/2\.50s/)).toBeInTheDocument();
    });
  });

  it('should show empty messages text when receive returns 0 messages', async () => {
    const result = { success: true, duration: 40, response: { messagesCount: 0, messages: [] } };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(result) });

    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '0', totalRequests: 1 };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText('No messages available')).toBeInTheDocument(); });
  });
});

describe('AwsPanel - cancelled execution', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should show stop button and handle abort', async () => {
    let resolveRead;
    const mockReader = {
      read: () => new Promise(r => { resolveRead = r; })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '10', duration: '10' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(pt.report.stop)).toBeInTheDocument(); });

    // Abort
    fireEvent.click(screen.getByText(pt.report.stop));

    // Resolve the pending read to avoid hanging promise
    if (resolveRead) resolveRead({ done: true });
  });
});

describe('AwsPanel - error type from streaming', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should display error from streaming error type message', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"error","error":"Queue not found"}\n'), done: false })
        .mockResolvedValueOnce({ done: true })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '3', duration: '3' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/Queue not found/)).toBeInTheDocument(); });
  });
});

describe('AwsPanel - running state UI', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should show drain message for receiveMessage action', async () => {
    let resolveRead;
    const mockReader = {
      read: () => new Promise(r => { resolveRead = r; })
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const recvForm = { ...selectedAction, awsAction: 'receiveMessage', duration: '1', totalRequests: 1 };
    render(<AwsPanel {...defaultProps} awsForm={recvForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText('Draining queue...')).toBeInTheDocument(); });

    // Cleanup - stop and resolve
    fireEvent.click(screen.getByText(pt.report.stop));
    if (resolveRead) resolveRead({ done: true });
  });

  it('should show message count while running with received messages', async () => {
    const mockReader = {
      read: vi.fn()
        .mockResolvedValueOnce({ value: new TextEncoder().encode('{"type":"log","messageId":"x1","body":"a","timestamp":"10:00:01","responseTime":5,"success":true}\n'), done: false })
        .mockImplementation(() => new Promise(() => {})) // hang to keep running
    };
    global.fetch = vi.fn().mockResolvedValue({ body: { getReader: () => mockReader } });

    const loadForm = { ...selectedAction, totalRequests: '100', duration: '10' };
    render(<AwsPanel {...defaultProps} awsForm={loadForm} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(screen.getByText(/1 sent/)).toBeInTheDocument(); });
  });
});

describe('AwsPanel - auto-save effect', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should call onUpdateAwsRequests when awsForm differs from collection', () => {
    const updatedForm = { ...selectedAction, name: 'Updated Name' };
    render(<AwsPanel {...defaultProps} awsForm={updatedForm} />);
    expect(defaultProps.onUpdateAwsRequests).toHaveBeenCalledWith('col-1', expect.arrayContaining([
      expect.objectContaining({ name: 'Updated Name' })
    ]));
  });

  it('should NOT call onUpdateAwsRequests when form matches collection', () => {
    // awsForm matches the collection's awsRequests[0] exactly
    render(<AwsPanel {...defaultProps} />);
    expect(defaultProps.onUpdateAwsRequests).not.toHaveBeenCalled();
  });
});

describe('AwsPanel - env variables resolution', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should include all env variables in fetch payload', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'env-1', duration: 10 }) });
    render(<AwsPanel {...defaultProps} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.variables).toEqual({ API_KEY: 'xxx', REGION: 'us-east-1' });
  });

  it('should send empty variables when no env is active', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, messageId: 'no-env', duration: 10 }) });
    render(<AwsPanel {...defaultProps} activeEnvForDisplay={null} />);
    fireEvent.click(screen.getByText('Run'));

    await waitFor(() => { expect(global.fetch).toHaveBeenCalled(); });
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.variables).toEqual({});
  });
});
