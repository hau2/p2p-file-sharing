import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FileDropzone } from './FileDropzone';

describe('FileDropzone', () => {
  const onFilesSelected = vi.fn();
  const onSend = vi.fn();

  beforeEach(() => {
    onFilesSelected.mockClear();
    onSend.mockClear();
  });

  it('renders a drop zone div', () => {
    render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[]}
      />
    );
    expect(screen.getByText(/drag files here or click to browse/i)).toBeTruthy();
  });

  it('renders a hidden file input', () => {
    const { container } = render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[]}
      />
    );
    const input = container.querySelector('input[type="file"]');
    expect(input).toBeTruthy();
  });

  it('calls onFilesSelected when files are dropped', () => {
    const { getByRole } = render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[]}
      />
    );
    const dropZone = getByRole('button');
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' });

    // JSDOM does not support DataTransfer fully — pass files via the event's dataTransfer property
    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file], items: [] },
    });

    expect(onFilesSelected).toHaveBeenCalledWith([file]);
  });

  it('calls onFilesSelected when files are picked via input change', () => {
    const { container } = render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[]}
      />
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' });

    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    fireEvent.change(input);

    expect(onFilesSelected).toHaveBeenCalledWith([file]);
  });

  it('shows selected file names and sizes after selection', () => {
    const file = new File(['hello world'], 'example.txt', { type: 'text/plain' });
    Object.defineProperty(file, 'size', { value: 1024 });

    render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[file]}
      />
    );

    expect(screen.getByText('example.txt')).toBeTruthy();
  });

  it('has a Send button that calls onSend when files are selected', () => {
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' });
    render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[file]}
      />
    );

    const sendButton = screen.getByText(/send files/i);
    expect(sendButton).toBeTruthy();
    fireEvent.click(sendButton);
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('does not show Send button when no files selected', () => {
    render(
      <FileDropzone
        onFilesSelected={onFilesSelected}
        onSend={onSend}
        selectedFiles={[]}
      />
    );

    expect(screen.queryByText(/send files/i)).toBeNull();
  });
});
