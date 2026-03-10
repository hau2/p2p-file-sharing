import { useRef } from 'react';

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  onSend: () => void;
  selectedFiles: File[];
  disabled?: boolean;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function FileDropzone({ onFilesSelected, onSend, selectedFiles, disabled }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (disabled) return;
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  }

  function handleClick() {
    if (!disabled) {
      inputRef.current?.click();
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      <div
        className="border-2 border-dashed border-gray-600 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-500 transition-colors"
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleClick(); }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />
        {selectedFiles.length === 0 ? (
          <p className="text-gray-400">Drag files here or click to browse</p>
        ) : (
          <ul className="text-left space-y-2">
            {selectedFiles.map((file, i) => (
              <li key={i} className="flex justify-between text-sm text-gray-300">
                <span className="truncate max-w-[70%]">{file.name}</span>
                <span className="text-gray-500 ml-2">{formatSize(file.size)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selectedFiles.length > 0 && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onSend(); }}
          disabled={disabled}
          className="min-h-[44px] w-full rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 active:bg-indigo-800 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
        >
          Send Files
        </button>
      )}
    </div>
  );
}
