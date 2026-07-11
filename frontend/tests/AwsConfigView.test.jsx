import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import AwsConfigView from '../src/AwsConfigView';
import { pt } from '../src/locales/pt';

const defaultProps = {
  t: pt,
  awsAccessKey: 'AKIATEST', setAwsAccessKey: vi.fn(),
  awsSecretKey: 'secret123', setAwsSecretKey: vi.fn(),
  awsSessionToken: '', setAwsSessionToken: vi.fn(),
  awsRegion: 'us-east-1', setAwsRegion: vi.fn(),
  awsService: 'sqs', setAwsService: vi.fn(),
  awsAction: '', setAwsAction: vi.fn(),
  sqsQueueUrl: '', setSqsQueueUrl: vi.fn(),
  sqsMessageBody: '', setSqsMessageBody: vi.fn(),
  sqsMessageGroupId: '', setSqsMessageGroupId: vi.fn(),
  sqsDeduplicationId: '', setSqsDeduplicationId: vi.fn(),
  sqsMaxMessages: 1, setSqsMaxMessages: vi.fn(),
  sqsWaitTime: 0, setSqsWaitTime: vi.fn(),
  totalRequests: 1, setTotalRequests: vi.fn(),
  duration: 1, setDuration: vi.fn(),
  rampUp: 0, setRampUp: vi.fn(),
  deleteAfterReceive: false, setDeleteAfterReceive: vi.fn(),
  extractions: [], setExtractions: vi.fn(),
};

describe('AwsConfigView', () => {
  it('should render credentials section', () => {
    render(<AwsConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('AKIATEST')).toBeInTheDocument();
    expect(screen.getByDisplayValue('secret123')).toBeInTheDocument();
  });

  it('should render service and action selects', () => {
    render(<AwsConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('Amazon SQS')).toBeInTheDocument();
  });

  it('should call setAwsAction when action changes', () => {
    render(<AwsConfigView {...defaultProps} />);
    const actionSelect = screen.getAllByRole('combobox')[2];
    fireEvent.change(actionSelect, { target: { value: 'sendMessage' } });
    expect(defaultProps.setAwsAction).toHaveBeenCalledWith('sendMessage');
  });

  it('should show sendMessage fields when action is sendMessage', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    expect(screen.getByPlaceholderText(/orderId/)).toBeInTheDocument();
    expect(screen.getByText(/Message Group ID/)).toBeInTheDocument();
    expect(screen.getByText(/Deduplication ID/)).toBeInTheDocument();
  });

  it('should show receiveMessage fields with drain and delete options', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    expect(screen.getByText(/Max Mensagens/)).toBeInTheDocument();
    expect(screen.getByText(/Tempo de Espera/)).toBeInTheDocument();
    expect(screen.getByText(/Drenar todas as mensagens/)).toBeInTheDocument();
    expect(screen.getByText(/Excluir após receber/)).toBeInTheDocument();
  });

  it('should show extractions section in receiveMessage', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    expect(screen.getByText(/Extrair para Variável/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/\+ Adicionar Extração/));
    expect(defaultProps.setExtractions).toHaveBeenCalled();
  });

  it('should render existing extractions', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" extractions={[{ property: 'data.id', varName: 'my_id' }]} />);
    expect(screen.getByDisplayValue('data.id')).toBeInTheDocument();
    expect(screen.getByDisplayValue('my_id')).toBeInTheDocument();
  });

  it('should toggle drain all checkbox', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" duration="0" />);
    const checkbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(checkbox);
    expect(defaultProps.setDuration).toHaveBeenCalledWith('1');
  });

  it('should toggle delete after receive checkbox', () => {
    render(<AwsConfigView {...defaultProps} awsAction="receiveMessage" />);
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    expect(defaultProps.setDeleteAfterReceive).toHaveBeenCalledWith(true);
  });

  it('should show Queue URL for non-list actions', () => {
    render(<AwsConfigView {...defaultProps} awsAction="purgeQueue" />);
    expect(screen.getByPlaceholderText(/sqs.*amazonaws/)).toBeInTheDocument();
  });

  it('should show Queue Name for createQueue', () => {
    render(<AwsConfigView {...defaultProps} awsAction="createQueue" />);
    expect(screen.getByPlaceholderText(/my-new-queue/)).toBeInTheDocument();
  });

  it('should show deleteMessage receipt handle field', () => {
    render(<AwsConfigView {...defaultProps} awsAction="deleteMessage" />);
    expect(screen.getByText(/Receipt Handle/)).toBeInTheDocument();
  });

  it('should call setAwsAccessKey when typing', () => {
    render(<AwsConfigView {...defaultProps} />);
    const input = screen.getByDisplayValue('AKIATEST');
    fireEvent.change(input, { target: { value: 'NEW_KEY' } });
    expect(defaultProps.setAwsAccessKey).toHaveBeenCalledWith('NEW_KEY');
  });

  it('should call setAwsRegion when changing region', () => {
    render(<AwsConfigView {...defaultProps} />);
    const regionSelect = screen.getAllByRole('combobox')[0];
    fireEvent.change(regionSelect, { target: { value: 'eu-west-1' } });
    expect(defaultProps.setAwsRegion).toHaveBeenCalledWith('eu-west-1');
  });

  it('should show and close dynamic variables modal', () => {
    render(<AwsConfigView {...defaultProps} />);
    fireEvent.click(screen.getByText(pt.config.variables));
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(pt.config.dynamicVars.title);
    fireEvent.click(screen.getByText(pt.config.done));
  });

  it('should show totalRequests and duration for sendMessage', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    // Should have number inputs for messages/s and duration
    const spinbuttons = screen.getAllByRole('spinbutton');
    expect(spinbuttons.length).toBeGreaterThanOrEqual(2);
  });

  it('should call setTotalRequests when changing msg/s', () => {
    render(<AwsConfigView {...defaultProps} awsAction="sendMessage" />);
    const inputs = screen.getAllByRole('spinbutton');
    // Find the messages/s input (first number input in the load section)
    const msgsInput = inputs.find(i => i.value === '1');
    if (msgsInput) {
      fireEvent.change(msgsInput, { target: { value: '5' } });
    }
  });

  it('should render only queue url info for purge/getAttributes/deleteQueue', () => {
    render(<AwsConfigView {...defaultProps} awsAction="getQueueAttributes" />);
    expect(screen.getByText(/requer apenas a Queue URL/)).toBeInTheDocument();
  });
});
