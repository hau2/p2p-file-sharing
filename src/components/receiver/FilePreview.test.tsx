import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilePreview } from './FilePreview';
import type { FileTransferMeta } from '../../types/transfer';

describe('FilePreview', () => {
  const onAccept = vi.fn();
  const onDecline = vi.fn();

  const meta: FileTransferMeta = {
    fileIndex: 0,
    totalFiles: 1,
    name: 'example.pdf',
    size: 4404019, // ~4.2 MB
    fileType: 'application/pdf',
    chunkCount: 10,
  };

  beforeEach(() => {
    onAccept.mockClear();
    onDecline.mockClear();
  });

  it('shows file name from pendingMeta', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    expect(screen.getByText('example.pdf')).toBeTruthy();
  });

  it('shows formatted size', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    expect(screen.getByText(/4\.2 MB/)).toBeTruthy();
  });

  it('shows MIME type', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    expect(screen.getByText(/application\/pdf/)).toBeTruthy();
  });

  it('calls onAccept when Accept button is clicked', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    fireEvent.click(screen.getByText(/accept/i));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('calls onDecline when Decline button is clicked', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    fireEvent.click(screen.getByText(/decline/i));
    expect(onDecline).toHaveBeenCalledTimes(1);
  });

  it('shows "1 file" label for single file', () => {
    render(<FilePreview meta={meta} onAccept={onAccept} onDecline={onDecline} />);
    expect(screen.getByText(/1 file/)).toBeTruthy();
  });

  it('shows total files count for multi-file transfer', () => {
    const multiMeta: FileTransferMeta = { ...meta, totalFiles: 3 };
    render(<FilePreview meta={multiMeta} onAccept={onAccept} onDecline={onDecline} />);
    expect(screen.getByText(/3 files/)).toBeTruthy();
  });
});
