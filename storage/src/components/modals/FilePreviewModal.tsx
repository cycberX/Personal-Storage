import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Copy,
  Check,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  ExternalLink,
  Code,
  File,
  HardDrive,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { ApiFile } from '../../services/api';
import { GhostButton } from '../ui/GhostButton';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/utils';

interface FilePreviewModalProps {
  file: ApiFile | null;
  isOpen: boolean;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, isOpen, onClose }) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isLoadingText, setIsLoadingText] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch text/code content if the file is a text/code file
  useEffect(() => {
    if (!file || !isOpen) {
      setTextContent(null);
      setZoomLevel(1);
      return;
    }

    const ext = file.extension?.toLowerCase() || '';
    const isTextFile = [
      '.txt',
      '.json',
      '.js',
      '.ts',
      '.jsx',
      '.tsx',
      '.html',
      '.css',
      '.md',
      '.csv',
      '.log',
      '.xml',
      '.yaml',
      '.yml',
      '.py',
      '.sql',
    ].includes(ext) || file.mimeType?.startsWith('text/');

    if (isTextFile && file.publicUrl) {
      setIsLoadingText(true);
      fetch(file.publicUrl)
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load text content');
          return res.text();
        })
        .then((text) => setTextContent(text))
        .catch((err) => {
          console.warn('Could not fetch text content:', err);
          setTextContent(null);
        })
        .finally(() => setIsLoadingText(false));
    } else {
      setTextContent(null);
    }
  }, [file, isOpen]);

  if (!isOpen || !file) return null;

  const ext = file.extension?.toLowerCase() || '';
  const mime = file.mimeType || '';

  const isImage =
    ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.bmp', '.ico'].includes(ext) ||
    mime.startsWith('image/');
  const isVideo =
    ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'].includes(ext) || mime.startsWith('video/');
  const isAudio =
    ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac'].includes(ext) || mime.startsWith('audio/');
  const isPdf = ext === '.pdf' || mime === 'application/pdf';
  const isText = textContent !== null || isLoadingText;

  const handleCopyLink = () => {
    if (file.publicUrl) {
      navigator.clipboard.writeText(file.publicUrl);
      setCopied(true);
      toast.success('Direct Cloudinary CDN URL copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (!file.publicUrl) return;
    const a = document.createElement('a');
    a.href = file.publicUrl;
    a.download = file.fileName;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success(`Download started for "${file.fileName}"`);
  };

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/75 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full h-[100dvh] sm:h-[88vh] sm:max-h-[900px] sm:max-w-5xl flex flex-col rounded-none sm:rounded-3xl bg-white dark:bg-[#090e1a] text-slate-900 dark:text-white border-0 sm:border border-slate-200/80 dark:border-white/15 shadow-[0_25px_70px_rgba(0,0,0,0.35)] dark:shadow-[0_25px_70px_rgba(0,0,0,0.95)] overflow-hidden m-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. TOP HEADER & CONTROLS */}
        <div className="flex items-center justify-between px-3 sm:px-5 py-3 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/95 dark:bg-black/60 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-slate-200/60 dark:bg-white/[0.08] shrink-0">
              {isImage && <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400" />}
              {isVideo && <Film className="w-4 h-4 sm:w-5 sm:h-5 text-violet-600 dark:text-violet-400" />}
              {isAudio && <Music className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 dark:text-amber-400" />}
              {isPdf && <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600 dark:text-rose-400" />}
              {isText && <Code className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600 dark:text-sky-400" />}
              {!isImage && !isVideo && !isAudio && !isPdf && !isText && (
                <File className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600 dark:text-sky-400" />
              )}
            </div>

            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[170px] sm:max-w-md md:max-w-lg" title={file.fileName}>
                {file.fileName}
              </h2>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                <span className="font-mono">{file.sizeFormatted}</span>
                <span>•</span>
                <span className="font-mono text-slate-600 dark:text-slate-300 truncate max-w-[100px] sm:max-w-none">{file.folderPath}</span>
                <span className="hidden sm:inline">•</span>
                <span className="hidden sm:inline px-1.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] text-sky-600 dark:text-sky-400 text-[10px]">
                  {file.cloudinaryAccount || 'primary'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Image zoom controls */}
            {isImage && (
              <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-white/[0.05] mr-1">
                <button
                  onClick={() => setZoomLevel((z) => Math.min(z + 0.25, 3))}
                  className="btn-ios p-1 text-slate-600 dark:text-slate-400 hover:text-foreground"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomLevel((z) => Math.max(z - 0.25, 0.5))}
                  className="btn-ios p-1 text-slate-600 dark:text-slate-400 hover:text-foreground"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomLevel(1)}
                  className="btn-ios p-1 text-slate-600 dark:text-slate-400 hover:text-foreground"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            )}

            <GhostButton
              variant="default"
              size="sm"
              onClick={handleCopyLink}
              className="rounded-full text-xs"
              title="Copy Direct Link"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
            </GhostButton>

            <GhostButton
              variant="primary"
              size="sm"
              onClick={handleDownload}
              className="rounded-full text-xs shadow-md"
              title="Download File"
            >
              <Download className="w-3.5 h-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Download</span>
            </GhostButton>

            <button
              onClick={onClose}
              className="btn-ios p-1.5 sm:p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-white/[0.1] transition-colors ml-0.5 sm:ml-1"
              title="Close Preview (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. MAIN PREVIEW CANVAS (PROPERLY CENTERED & RESPONSIVE) */}
        <div className="flex-1 w-full h-full overflow-auto bg-slate-100/80 dark:bg-black/70 flex items-center justify-center p-2 sm:p-5 relative select-text">
          {/* IMAGE PREVIEW */}
          {isImage && (
            <div className="w-full h-full flex items-center justify-center overflow-auto m-auto">
              <img
                src={file.publicUrl}
                alt={file.fileName}
                style={{ transform: `scale(${zoomLevel})` }}
                className="max-h-full max-w-full object-contain rounded-xl shadow-2xl transition-transform duration-150 m-auto"
              />
            </div>
          )}

          {/* VIDEO PREVIEW */}
          {isVideo && (
            <div className="w-full h-full flex items-center justify-center max-w-4xl max-h-[75vh] m-auto">
              <video
                src={file.publicUrl}
                controls
                autoPlay
                className="w-full max-h-full rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 bg-black outline-none m-auto"
              >
                Your browser does not support HTML5 video preview.
              </video>
            </div>
          )}

          {/* AUDIO PREVIEW */}
          {isAudio && (
            <div className="w-full max-w-lg p-6 sm:p-8 rounded-3xl bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-center space-y-5 shadow-2xl m-auto text-slate-900 dark:text-white">
              <div className="p-4 rounded-3xl bg-amber-500/15 text-amber-500 dark:text-amber-400 w-16 h-16 sm:w-20 sm:h-20 mx-auto flex items-center justify-center shadow-inner">
                <Music className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate max-w-xs mx-auto">{file.fileName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{file.sizeFormatted} • Audio Stream</p>
              </div>
              <audio src={file.publicUrl} controls autoPlay className="w-full outline-none">
                Your browser does not support HTML5 audio playback.
              </audio>
            </div>
          )}

          {/* PDF PREVIEW */}
          {isPdf && (
            <div className="w-full h-full rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border border-slate-200 dark:border-white/10 shadow-2xl bg-white m-auto">
              <iframe
                src={`${file.publicUrl}#toolbar=1`}
                title={file.fileName}
                className="w-full h-full"
              />
            </div>
          )}

          {/* TEXT / CODE PREVIEW */}
          {isText && (
            <div className="w-full h-full max-w-5xl rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0d1117] flex flex-col shadow-2xl m-auto">
              <div className="px-4 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono shrink-0">
                <span className="truncate max-w-xs">{file.fileName}</span>
                <span>{isLoadingText ? 'Loading text...' : `${(textContent || '').split('\n').length} lines`}</span>
              </div>
              <div className="flex-1 overflow-auto p-4 font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre selection:bg-sky-500/30">
                {isLoadingText ? (
                  <div className="py-12 text-center text-slate-400">Loading document text...</div>
                ) : textContent ? (
                  <code>{textContent}</code>
                ) : (
                  <div className="py-12 text-center text-slate-400">Could not render text preview.</div>
                )}
              </div>
            </div>
          )}

          {/* GENERIC / FALLBACK PREVIEW */}
          {!isImage && !isVideo && !isAudio && !isPdf && !isText && (
            <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-center space-y-4 shadow-2xl m-auto text-slate-900 dark:text-white">
              <div className="p-4 rounded-3xl bg-slate-100 dark:bg-white/10 text-foreground w-16 h-16 sm:w-20 sm:h-20 mx-auto flex items-center justify-center">
                <File className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">{file.fileName}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {file.extension?.toUpperCase() || 'Binary'} • {file.sizeFormatted}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                  No inline browser renderer available for this file extension. Download it directly.
                </p>
              </div>
              <GhostButton
                variant="primary"
                size="md"
                onClick={handleDownload}
                className="rounded-full text-xs shadow-md mx-auto"
              >
                <Download className="w-4 h-4 mr-2" />
                <span>Download File</span>
              </GhostButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
