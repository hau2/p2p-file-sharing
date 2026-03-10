import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TransferProgress } from './TransferProgress';
import type { TransferStatus } from '../../types/transfer';

describe('TransferProgress', () => {
  const onReset = vi.fn();

  beforeEach(() => {
    onReset.mockClear();
  });

  it('shows progress bar at given percentage', () => {
    const { container } = render(
      <TransferProgress
        progress={0.42}
        perFileProgress={0.42}
        speedMBps={1.5}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    const inner = container.querySelector('[style*="width: 42%"]');
    expect(inner).toBeTruthy();
  });

  it('shows speed in MB/s format', () => {
    render(
      <TransferProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={2.3}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    expect(screen.getByText(/2\.3 MB\/s/)).toBeTruthy();
  });

  it('shows per-file progress when totalFiles > 1', () => {
    render(
      <TransferProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={1}
        totalFiles={5}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    expect(screen.getByText(/File 2 of 5/)).toBeTruthy();
  });

  it('does not show per-file progress when totalFiles is 1', () => {
    render(
      <TransferProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    expect(screen.queryByText(/File 1 of 1/)).toBeNull();
  });

  it('shows New Transfer button only when status is complete', () => {
    const { rerender } = render(
      <TransferProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    expect(screen.queryByText(/new transfer/i)).toBeNull();

    rerender(
      <TransferProgress
        progress={1}
        perFileProgress={1}
        speedMBps={0}
        currentFileIndex={0}
        totalFiles={1}
        status={'complete' as TransferStatus}
        onReset={onReset}
      />
    );
    expect(screen.getByText(/new transfer/i)).toBeTruthy();
  });

  it('calls onReset when New Transfer button is clicked', () => {
    render(
      <TransferProgress
        progress={1}
        perFileProgress={1}
        speedMBps={0}
        currentFileIndex={0}
        totalFiles={1}
        status={'complete' as TransferStatus}
        onReset={onReset}
      />
    );
    fireEvent.click(screen.getByText(/new transfer/i));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('shows shimmer overlay when status is transferring', () => {
    const { container } = render(
      <TransferProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
        onReset={onReset}
      />
    );
    const shimmer = container.querySelector('[class*="animate-shimmer"]');
    expect(shimmer).toBeTruthy();
  });

  it('does not show shimmer overlay when status is complete', () => {
    const { container } = render(
      <TransferProgress
        progress={1}
        perFileProgress={1}
        speedMBps={0}
        currentFileIndex={0}
        totalFiles={1}
        status={'complete' as TransferStatus}
        onReset={onReset}
      />
    );
    const shimmer = container.querySelector('[class*="animate-shimmer"]');
    expect(shimmer).toBeNull();
  });
});
