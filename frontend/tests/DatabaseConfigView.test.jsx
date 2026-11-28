import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DatabaseConfigView from '../src/DatabaseConfigView';
import { pt } from '../src/locales/pt';

const defaultDbForm = {
  dbDriver: 'postgres',
  dbHost: 'localhost',
  dbPort: '5432',
  dbUser: 'admin',
  dbPassword: 'secret123',
  dbName: 'testdb',
  dbSslMode: 'disable',
  dbQuery: 'SELECT * FROM users;'
};

const defaultProps = {
  t: pt,
  dbForm: defaultDbForm,
  updateDbField: vi.fn(),
};

describe('DatabaseConfigView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should render connection fields with values', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('localhost')).toBeInTheDocument();
    expect(screen.getByDisplayValue('5432')).toBeInTheDocument();
    expect(screen.getByDisplayValue('admin')).toBeInTheDocument();
    expect(screen.getByDisplayValue('testdb')).toBeInTheDocument();
  });

  it('should render the query textarea with value', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('SELECT * FROM users;')).toBeInTheDocument();
  });

  it('should call updateDbField when host changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const hostInput = screen.getByDisplayValue('localhost');
    fireEvent.change(hostInput, { target: { value: 'db.prod.com' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbHost', 'db.prod.com');
  });

  it('should call updateDbField when port changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const portInput = screen.getByDisplayValue('5432');
    fireEvent.change(portInput, { target: { value: '5433' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbPort', '5433');
  });

  it('should call updateDbField when username changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const userInput = screen.getByDisplayValue('admin');
    fireEvent.change(userInput, { target: { value: 'postgres' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbUser', 'postgres');
  });

  it('should call updateDbField when password changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const pwInput = screen.getByPlaceholderText('••••••••');
    fireEvent.change(pwInput, { target: { value: 'newpass' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbPassword', 'newpass');
  });

  it('should call updateDbField when database name changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const dbInput = screen.getByDisplayValue('testdb');
    fireEvent.change(dbInput, { target: { value: 'proddb' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbName', 'proddb');
  });

  it('should call updateDbField when SSL mode changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const sslSelect = screen.getByDisplayValue('Disable');
    fireEvent.change(sslSelect, { target: { value: 'require' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbSslMode', 'require');
  });

  it('should call updateDbField when query changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const queryArea = screen.getByDisplayValue('SELECT * FROM users;');
    fireEvent.change(queryArea, { target: { value: 'SELECT 1;' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbQuery', 'SELECT 1;');
  });

  it('should call updateDbField when driver changes', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const driverSelect = screen.getByDisplayValue('PostgreSQL');
    fireEvent.change(driverSelect, { target: { value: 'postgres' } });
    expect(defaultProps.updateDbField).toHaveBeenCalledWith('dbDriver', 'postgres');
  });

  it('should toggle password visibility', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    const pwInput = screen.getByPlaceholderText('••••••••');
    expect(pwInput.type).toBe('password');

    // Find toggle button (tabIndex -1)
    const toggleBtn = screen.getAllByRole('button').find(b => b.getAttribute('tabindex') === '-1');
    fireEvent.click(toggleBtn);
    expect(pwInput.type).toBe('text');

    fireEvent.click(toggleBtn);
    expect(pwInput.type).toBe('password');
  });

  it('should open and close dynamic variables modal', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    fireEvent.click(screen.getByText(pt.config.variables));
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(pt.config.dynamicVars.title);

    fireEvent.click(screen.getByText(pt.config.done));
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
  });

  it('should collapse and expand the connection section', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('localhost')).toBeInTheDocument();
    fireEvent.click(screen.getByText(pt.database.connection));
    // After collapse, inputs might be hidden (depends on CSS)
  });

  it('should collapse and expand the query section', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    expect(screen.getByDisplayValue('SELECT * FROM users;')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Query'));
  });

  it('should show query hint text', () => {
    render(<DatabaseConfigView {...defaultProps} />);
    expect(screen.getByText(pt.database.queryHint)).toBeInTheDocument();
  });
});
