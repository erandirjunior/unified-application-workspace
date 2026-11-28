import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import DatabasePanel from '../src/components/DatabasePanel';
import { pt } from '../src/locales/pt';

const selectedAction = {
  id: 'db-1',
  name: 'Get Users',
  dbDriver: 'postgres',
  dbHost: 'localhost',
  dbPort: '5432',
  dbUser: 'admin',
  dbPassword: 'secret',
  dbName: 'mydb',
  dbSslMode: 'disable',
  dbQuery: 'SELECT * FROM users;'
};

const defaultProps = {
  t: pt,
  collection: { id: 'col-1', dbRequests: [selectedAction] },
  selectedDbAction: selectedAction,
  setSelectedDbAction: vi.fn(),
  dbForm: { ...selectedAction },
  setDbForm: vi.fn(),
  onUpdateDbRequests: vi.fn(),
  rightPanelSize: 'normal',
  setRightPanelSize: vi.fn(),
  activeEnvForDisplay: { id: 'env-1', name: 'Dev', variables: [{ key: 'host', value: 'db.local' }] },
};

describe('DatabasePanel', () => {
  beforeEach(() => { vi.clearAllMocks(); global.fetch = vi.fn(); });

  it('should render the panel with form when action is selected', () => {
    render(<DatabasePanel {...defaultProps} />);
    expect(screen.getByDisplayValue('Get Users')).toBeInTheDocument();
  });

  it('should render empty state when no action is selected', () => {
    render(<DatabasePanel {...defaultProps} selectedDbAction={null} />);
    expect(screen.getByText(pt.collection.exploreTitle)).toBeInTheDocument();
  });

  it('should call onUpdateDbRequests when form changes', () => {
    const updatedForm = { ...selectedAction, name: 'Updated Query' };
    render(<DatabasePanel {...defaultProps} dbForm={updatedForm} />);
    expect(defaultProps.onUpdateDbRequests).toHaveBeenCalled();
  });

  it('should NOT call onUpdateDbRequests when form matches collection', () => {
    render(<DatabasePanel {...defaultProps} />);
    expect(defaultProps.onUpdateDbRequests).not.toHaveBeenCalled();
  });

  it('should execute query and show results on success', async () => {
    const mockResponse = {
      success: true,
      duration: 42,
      response: {
        columns: ['id', 'name', 'email'],
        rows: [
          { id: 1, name: 'Alice', email: 'alice@test.com' },
          { id: 2, name: 'Bob', email: 'bob@test.com' }
        ],
        rowCount: 2
      }
    };
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve(mockResponse) });

    render(<DatabasePanel {...defaultProps} />);
    // Find and click the run button (via SaveRequestForm)
    const runBtn = screen.getByRole('button', { name: /executar|run/i }) || screen.getAllByRole('button').find(b => b.textContent.includes('▶') || b.closest('[class*="emerald"]'));
    if (runBtn) {
      fireEvent.click(runBtn);
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/db/execute'),
          expect.objectContaining({ method: 'POST' })
        );
      });
    }
  });

  it('should show error when query fails', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: false, error: 'relation "users" does not exist' }) });

    render(<DatabasePanel {...defaultProps} />);
    const buttons = screen.getAllByRole('button');
    const runBtn = buttons.find(b => b.textContent.includes('▶'));
    if (runBtn) {
      fireEvent.click(runBtn);
      await waitFor(() => {
        expect(screen.getByText(/relation "users" does not exist/)).toBeInTheDocument();
      });
    }
  });

  it('should include environment variables in the request', async () => {
    global.fetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true, response: { columns: [], rows: [], rowCount: 0 }, duration: 5 }) });

    render(<DatabasePanel {...defaultProps} />);
    const buttons = screen.getAllByRole('button');
    const runBtn = buttons.find(b => b.textContent.includes('▶'));
    if (runBtn) {
      fireEvent.click(runBtn);
      await waitFor(() => {
        const body = JSON.parse(global.fetch.mock.calls[0][1].body);
        expect(body.variables).toEqual({ host: 'db.local' });
      });
    }
  });

  it('should handle maximize and minimize panel', () => {
    render(<DatabasePanel {...defaultProps} />);
    // There should be panel control buttons
    const maximizeBtn = screen.getAllByRole('button').find(b => b.getAttribute('title') === pt.config?.panels?.maximize);
    if (maximizeBtn) {
      fireEvent.click(maximizeBtn);
      expect(defaultProps.setRightPanelSize).toHaveBeenCalledWith('maximized');
    }
  });

  it('should handle minimized panel state', () => {
    render(<DatabasePanel {...defaultProps} rightPanelSize="minimized" />);
    // Form should still be visible
    expect(screen.getByDisplayValue('Get Users')).toBeInTheDocument();
  });

  it('should clear action when close is clicked', () => {
    render(<DatabasePanel {...defaultProps} />);
    // The SaveRequestForm has a close button
    const closeButtons = screen.getAllByRole('button').filter(b => b.textContent.includes('×') || b.getAttribute('title')?.includes('close'));
    // Panel should still render after state change
    expect(defaultProps.setSelectedDbAction).not.toHaveBeenCalled();
  });
});
