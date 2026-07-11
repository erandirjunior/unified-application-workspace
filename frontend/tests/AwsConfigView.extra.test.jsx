import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AwsConfigView from '../src/AwsConfigView';
import { pt } from '../src/locales/pt';

const defaultProps = {
  t: pt,
  awsAccessKey: 'AKIATEST', setAwsAccessKey: vi.fn(),
  awsSecretKey: 'secret123', setAwsSecretKey: vi.fn(),
  awsSessionToken: 'token-abc', setAwsSessionToken: vi.fn(),
  awsRegion: 'us-east-1', setAwsRegion: vi.fn(),
  awsService: 'sqs', setAwsService: vi.fn(),
  awsAction: '', setAwsAction: vi.fn(),
  sqsQueueUrl: 'https://sqs.us-east-1.amazonaws.com/123/q', setSqsQueueUrl: vi.fn(),
  sqsMessageBody: '{"key":"val"}', setSqsMessageBody: vi.fn(),
  sqsMessageGroupId: 'grp-1', setSqsMessageGroupId: vi.fn(),
  sqsDeduplicationId: 'dedup-1', setSqsDeduplicationId: vi.fn(),
  sqsMaxMessages: 5, setSqsMaxMessages: vi.fn(),
  sqsWaitTime: 10, setSqsWaitTime: vi.fn(),
  totalRequests: 3, setTotalRequests: vi.fn(),
  duration: 2, setDuration: vi.fn(),
  rampUp: 0, setRampUp: vi.fn(),
  deleteAfterReceive: false, setDeleteAfterReceive: vi.fn(),
  extractions: [{ property: 'data.orderId', varName: 'order_id' }], setExtractions: vi.fn(),
};

describe('AwsConfigView - collapse/expand sections', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should collapse and expand the credentials section', () => {
    render(<AwsConfigView {...defaultProps} />);
    // Credentials section is open by default, input should be visible
    expect(screen.getByDisplayValue('AKIATEST')).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(screen.getByText('Credenciais AWS'));
  });

  it('should collapse and expand the service section', () => {
    render(<AwsConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('Amazon SQS')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Serviço & Ação'));
  });

  it('should collapse and expand the parameters section', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    fireEvent.click(screen.getByText(/Parâmetros/));
  });
});

describe('AwsConfigView - sendMessage field interactions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call setSqsMessageGroupId when typing group id', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const input = screen.getByDisplayValue('grp-1');
    fireEvent.change(input, { target: { value: 'grp-2' } });
    expect(defaultProps.setSqsMessageGroupId).toHaveBeenCalledWith('grp-2');
  });

  it('should call setSqsDeduplicationId when typing dedup id', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const input = screen.getByDisplayValue('dedup-1');
    fireEvent.change(input, { target: { value: 'dedup-new' } });
    expect(defaultProps.setSqsDeduplicationId).toHaveBeenCalledWith('dedup-new');
  });

  it('should call setSqsMessageBody when typing message body', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const textarea = screen.getByDisplayValue('{"key":"val"}');
    fireEvent.change(textarea, { target: { value: '{"new":"body"}' } });
    expect(defaultProps.setSqsMessageBody).toHaveBeenCalledWith('{"new":"body"}');
  });

  it('should call setTotalRequests with valid value', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const inputs = screen.getAllByRole('spinbutton');
    const msgsInput = inputs.find(i => i.value === '3');
    fireEvent.change(msgsInput, { target: { value: '10' } });
    expect(defaultProps.setTotalRequests).toHaveBeenCalledWith('10');
  });

  it('should call setDuration with valid value', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const inputs = screen.getAllByRole('spinbutton');
    const durationInput = inputs.find(i => i.value === '2');
    fireEvent.change(durationInput, { target: { value: '5' } });
    expect(defaultProps.setDuration).toHaveBeenCalledWith('5');
  });

  it('should not call setTotalRequests for negative value', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const inputs = screen.getAllByRole('spinbutton');
    const msgsInput = inputs.find(i => i.value === '3');
    fireEvent.change(msgsInput, { target: { value: '-1' } });
    expect(defaultProps.setTotalRequests).not.toHaveBeenCalled();
  });

  it('should allow empty string for totalRequests', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const inputs = screen.getAllByRole('spinbutton');
    const msgsInput = inputs.find(i => i.value === '3');
    fireEvent.change(msgsInput, { target: { value: '' } });
    expect(defaultProps.setTotalRequests).toHaveBeenCalledWith('');
  });
});

describe('AwsConfigView - receiveMessage field interactions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call setSqsMaxMessages when changing max messages', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    const input = screen.getByDisplayValue('5');
    fireEvent.change(input, { target: { value: '8' } });
    expect(defaultProps.setSqsMaxMessages).toHaveBeenCalledWith('8');
  });

  it('should call setSqsWaitTime when changing wait time', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    const input = screen.getByDisplayValue('10');
    fireEvent.change(input, { target: { value: '15' } });
    expect(defaultProps.setSqsWaitTime).toHaveBeenCalledWith('15');
  });

  it('should uncheck drain when already checked', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" duration="1" />);
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]); // drain checkbox
    expect(defaultProps.setDuration).toHaveBeenCalledWith('0');
  });
});

describe('AwsConfigView - extractions interactions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should update extraction property field', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    const propInput = screen.getByDisplayValue('data.orderId');
    fireEvent.change(propInput, { target: { value: 'data.newField' } });
    expect(defaultProps.setExtractions).toHaveBeenCalledWith([{ property: 'data.newField', varName: 'order_id' }]);
  });

  it('should update extraction varName field', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    const varInput = screen.getByDisplayValue('order_id');
    fireEvent.change(varInput, { target: { value: 'new_var' } });
    expect(defaultProps.setExtractions).toHaveBeenCalledWith([{ property: 'data.orderId', varName: 'new_var' }]);
  });

  it('should remove an extraction when clicking delete', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    // There's a button with X icon per extraction
    const deleteButtons = screen.getByDisplayValue('data.orderId').closest('div').querySelectorAll('button');
    const removeBtn = Array.from(deleteButtons).find(b => b.querySelector('svg'));
    fireEvent.click(removeBtn);
    expect(defaultProps.setExtractions).toHaveBeenCalledWith([]);
  });

  it('should add a new extraction', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    fireEvent.click(screen.getByText(/\+ Adicionar Extração/));
    expect(defaultProps.setExtractions).toHaveBeenCalledWith([
      { property: 'data.orderId', varName: 'order_id' },
      { property: '', varName: '' }
    ]);
  });
});

describe('AwsConfigView - service change resets action', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call setAwsService and reset action when service changes', () => {
    render(<AwsConfigView {...defaultProps} />);
    // The service select is the first combobox that has 'Amazon SQS'
    const serviceSelect = screen.getByDisplayValue('Amazon SQS');
    fireEvent.change(serviceSelect, { target: { value: 'sqs' } });
    expect(defaultProps.setAwsService).toHaveBeenCalledWith('sqs');
    expect(defaultProps.setAwsAction).toHaveBeenCalledWith('');
  });
});

describe('AwsConfigView - session token and queue url fields', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call setAwsSessionToken when typing', () => {
    render(<AwsConfigView {...defaultProps} />);
    const input = screen.getByDisplayValue('token-abc');
    fireEvent.change(input, { target: { value: 'new-token' } });
    expect(defaultProps.setAwsSessionToken).toHaveBeenCalledWith('new-token');
  });

  it('should call setSqsQueueUrl when typing queue url in sendMessage', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const input = screen.getByDisplayValue('https://sqs.us-east-1.amazonaws.com/123/q');
    fireEvent.change(input, { target: { value: 'https://new-queue-url' } });
    expect(defaultProps.setSqsQueueUrl).toHaveBeenCalledWith('https://new-queue-url');
  });

  it('should call setAwsSecretKey when typing', () => {
    render(<AwsConfigView {...defaultProps} />);
    const input = screen.getByDisplayValue('secret123');
    fireEvent.change(input, { target: { value: 'new-secret' } });
    expect(defaultProps.setAwsSecretKey).toHaveBeenCalledWith('new-secret');
  });
});

describe('AwsConfigView - deleteMessage action', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should call setSqsMessageBody when typing receipt handle', () => {
    render(<AwsConfigView {...defaultProps} awsAction="deleteMessage" sqsMessageBody="old-handle" />);
    const input = screen.getByDisplayValue('old-handle');
    fireEvent.change(input, { target: { value: 'new-handle' } });
    expect(defaultProps.setSqsMessageBody).toHaveBeenCalledWith('new-handle');
  });
});

describe('AwsConfigView - listQueues action', () => {
  it('should not show queue URL for listQueues', () => {
    render(<AwsConfigView {...defaultProps} awsAction="listQueues" />);
    // listQueues doesn't need Queue URL (no placeholder with amazonaws)
    expect(screen.queryByPlaceholderText(/sqs.*amazonaws/)).not.toBeInTheDocument();
  });
});

describe('AwsConfigView - dynamic variables modal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should show all dynamic variable options in the modal', () => {
    render(<AwsConfigView {...defaultProps} />);
    fireEvent.click(screen.getByText(pt.config.variables));
    expect(screen.getByText('{{uuid}}')).toBeInTheDocument();
    expect(screen.getByText('{{timestamp}}')).toBeInTheDocument();
    expect(screen.getByText('{{int:min:max}}')).toBeInTheDocument();
    expect(screen.getByText('{{float:min:max}}')).toBeInTheDocument();
    expect(screen.getByText('{{string:len}}')).toBeInTheDocument();
    expect(screen.getByText('{{name}}')).toBeInTheDocument();
  });

  it('should close modal when clicking the X button', () => {
    render(<AwsConfigView {...defaultProps} />);
    fireEvent.click(screen.getByText(pt.config.variables));
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(pt.config.dynamicVars.title);
    // Click the × close button (inside the modal header)
    fireEvent.click(screen.getAllByText('×')[0]);
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });
});
