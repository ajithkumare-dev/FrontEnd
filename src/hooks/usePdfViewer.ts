import { useState, useCallback } from "react";

interface PdfViewerState {
  open: boolean;
  title: string;
  pdfUrl: string | null;
  loading: boolean;
  error: string | null;
}

export function usePdfViewer() {
  const [state, setState] = useState<PdfViewerState>({
    open: false,
    title: "",
    pdfUrl: null,
    loading: false,
    error: null,
  });

  // ── For blob/API PDFs ─────────────────────────────────────────────
  const openPdf = useCallback(
    async (title: string, fetcher: () => Promise<string>) => {
      setState({
        open: true,
        title,
        pdfUrl: null,
        loading: true,
        error: null,
      });

      try {
        const url = await fetcher();

        setState((s) => ({
          ...s,
          pdfUrl: url,
          loading: false,
        }));
      } catch (err: any) {
        setState((s) => ({
          ...s,
          loading: false,
          error: err.message || "Failed to load document",
        }));
      }
    },
    [],
  );

  // ── For direct URL PDFs ───────────────────────────────────────────
  const setViewer = useCallback((viewer: PdfViewerState) => {
    setState(viewer);
  }, []);

  const close = useCallback(() => {
    setState((s) => {
      // revoke only blob URLs
      if (s.pdfUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(s.pdfUrl);
      }

      return {
        open: false,
        title: "",
        pdfUrl: null,
        loading: false,
        error: null,
      };
    });
  }, []);

  return {
    ...state,
    openPdf,
    setViewer,
    close,
  };
}
