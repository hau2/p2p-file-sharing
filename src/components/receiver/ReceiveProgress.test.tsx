import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReceiveProgress } from './ReceiveProgress';
import type { TransferStatus } from '../../types/transfer';

describe('ReceiveProgress', () => {
  it('shows progress bar width matching progress prop percentage', () => {
    const { container } = render(
      <ReceiveProgress
        progress={0.65}
        perFileProgress={0.65}
        speedMBps={1.2}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
      />
    );
    const inner = container.querySelector('[style*="width: 65%"]');
    expect(inner).toBeTruthy();
  });

  it('shows "Download complete!" text when status is complete', () => {
    render(
      <ReceiveProgress
        progress={1}
        perFileProgress={1}
        speedMBps={0}
        currentFileIndex={0}
        totalFiles={1}
        status={'complete' as TransferStatus}
      />
    );
    expect(screen.getByText(/download complete!/i)).toBeTruthy();
  });

  it('shows speed in MB/s format during transfer', () => {
    render(
      <ReceiveProgress
        progress={0.3}
        perFileProgress={0.3}
        speedMBps={3.7}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
      />
    );
    expect(screen.getByText(/3\.7 MB\/s/)).toBeTruthy();
  });

  it('shows per-file indicator when totalFiles > 1', () => {
    render(
      <ReceiveProgress
        progress={0.4}
        perFileProgress={0.4}
        speedMBps={1.0}
        currentFileIndex={1}
        totalFiles={5}
        status={'transferring' as TransferStatus}
      />
    );
    expect(screen.getByText(/File 2 of 5/)).toBeTruthy();
  });

  it('does not show per-file indicator when totalFiles is 1', () => {
    render(
      <ReceiveProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
      />
    );
    expect(screen.queryByText(/File 1 of 1/)).toBeNull();
  });

  it('shows shimmer overlay when status is transferring', () => {
    const { container } = render(
      <ReceiveProgress
        progress={0.5}
        perFileProgress={0.5}
        speedMBps={1.0}
        currentFileIndex={0}
        totalFiles={1}
        status={'transferring' as TransferStatus}
      />
    );
    const shimmer = container.querySelector('[class*="animate-shimmer"]');
    expect(shimmer).toBeTruthy();
  });

  it('does not show shimmer overlay when status is complete', () => {
    const { container } = render(
      <ReceiveProgress
        progress={1}
        perFileProgress={1}
        speedMBps={0}
        currentFileIndex={0}
        totalFiles={1}
        status={'complete' as TransferStatus}
      />
    );
    const shimmer = container.querySelector('[class*="animate-shimmer"]');
    expect(shimmer).toBeNull();
  });
});
