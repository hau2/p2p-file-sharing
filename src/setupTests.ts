import '@testing-library/jest-dom';

// Mock navigator.clipboard for CONN-06 tests
Object.defineProperty(navigator, 'clipboard', {
  value: {
    writeText: vi.fn().mockResolvedValue(undefined),
    readText: vi.fn().mockResolvedValue(''),
  },
  writable: true,
});

// Mock URL.createObjectURL and URL.revokeObjectURL for assembler tests
(globalThis as unknown as Record<string, unknown>).URL = {
  ...URL,
  createObjectURL: vi.fn().mockReturnValue('blob:mock-url'),
  revokeObjectURL: vi.fn(),
};
