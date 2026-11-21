import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  File,
  X,
  CheckCircle2,
  AlertCircle,
  Folder,
  Cloud,
  ArrowRight,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiFolder, ApiFile } from '../../services/api';
import { cn } from '../../lib/utils';

export const UploadView: React.FC = () => {
  const { currentFolderPath, navigateToFolder } = useNavigation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [folders, setFolders] = useState<ApiFolder[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string>(currentFolderPath || '/');
  const [selectedAccount, setSelectedAccount] = useState<string>('primary');
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccessFiles, setUploadSuccessFiles] = useState<ApiFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    // 1. Fetch real virtual folders and default to active folder or root
    api.getFolders().then((f) => {
      setFolders(f);
      if (currentFolderPath && f.some((item) => item.path === currentFolderPath)) {
        setSelectedFolder(currentFolderPath);
      } else {
        setSelectedFolder('/');
      }
    });

    // 2. Fetch real Cloudinary storage accounts and auto-select primary default
    api.getAccounts().then((res) => {
      if (res?.accounts && res.accounts.length > 0) {
        setAccounts(res.accounts);
        const defaultAcc = res.accounts.find((a: any) => a.isDefault);
        if (defaultAcc) {
          setSelectedAccount(defaultAcc.name);
        } else {
          setSelectedAccount(res.accounts[0].name || 'primary');
        }
      }
    });
  }, [currentFolderPath]);

  const handleFileSelection = (newFiles: FileList | null) => {
    if (!newFiles || newFiles.length === 0) return;
    const fileArray = Array.from(newFiles);
    setFilesToUpload((prev) => [...prev, ...fileArray]);
  };

  const removeFileFromQueue = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      handleFileSelection(e.dataTransfer.files);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleUploadAll = async () => {
    if (filesToUpload.length === 0) {
      toast.warning('Please select at least one file to upload.');
      return;
    }

    setIsUploading(true);
    toast.info(`Uploading ${filesToUpload.length} file(s) to ${selectedFolder}...`, 'Upload Started');

    const res = await api.uploadFiles(filesToUpload, selectedFolder, selectedAccount);
    setIsUploading(false);

    if (res.success && res.files) {
      toast.success(`Successfully uploaded ${res.files.length} file(s) to Cloudinary!`, 'Upload Complete');
      setUploadSuccessFiles(res.files);
      setFilesToUpload([]);
    } else {
      toast.error(res.error || 'Failed to upload files', 'Upload Failed');
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 p-4 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Direct File Uploader
            </h1>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[var(--primary-badge-bg)] text-[var(--accent-icon)] font-semibold">
              Dedicated Upload Hub
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Fast, multi-tenant file ingest into virtual folders and Cloudinary storage shards.
          </p>
        </div>

        {uploadSuccessFiles.length > 0 && (
          <GhostButton
            variant="default"
            size="sm"
            onClick={() => navigateToFolder(selectedFolder, 'files')}
            className="rounded-full text-xs self-start sm:self-auto"
          >
            <span>View in Files Explorer</span>
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </GhostButton>
        )}
      </div>

      {/* 2. DRAG & DROP ZONE */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'relative w-full rounded-3xl border-2 border-dashed p-8 sm:p-14 text-center cursor-pointer transition-all duration-200 select-none',
          isDragging
            ? 'border-[var(--accent-ring)] bg-[var(--primary-badge-bg)] scale-[0.99]'
            : 'border-slate-300/40 dark:border-white/10 hover:border-[var(--accent-ring)]/60 bg-white/[0.02] hover:bg-white/[0.04]'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={(e) => handleFileSelection(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="p-4 rounded-3xl bg-[var(--primary-badge-bg)] text-[var(--accent-icon)] shadow-inner">
            <UploadCloud className="w-10 h-10 sm:w-12 sm:h-12" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-foreground">
              Drop your files here, or <span className="text-[var(--accent-icon)] underline">browse</span>
            </h3>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Supports documents, photos, 4K videos, audio, and archives up to 100 MB per file.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-muted bg-white/10 dark:bg-white/[0.05] px-3 py-1 rounded-full">
            <span>Destination:</span>
            <span className="font-mono text-foreground font-bold">{selectedFolder}</span>
          </div>
        </div>
      </div>

      {/* 4. QUEUED FILES LIST */}
      {filesToUpload.length > 0 && (
        <GlassCard className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Files Ready to Upload ({filesToUpload.length})
              </h3>
              <p className="text-xs text-muted">
                Total size:{' '}
                {formatFileSize(
                  filesToUpload.reduce((acc, curr) => acc + curr.size, 0)
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <GhostButton
                variant="subtle"
                size="sm"
                onClick={() => setFilesToUpload([])}
                className="rounded-full text-xs"
              >
                Clear All
              </GhostButton>

              <GhostButton
                variant="primary"
                size="sm"
                disabled={isUploading}
                onClick={handleUploadAll}
                className="rounded-full text-xs shadow-md"
              >
                <UploadCloud className={cn('w-3.5 h-3.5 mr-1.5', isUploading && 'animate-bounce')} />
                <span>{isUploading ? 'Uploading to Cloud...' : 'Upload All Files'}</span>
              </GhostButton>
            </div>
          </div>

          <div className="divide-y divide-white/[0.05] max-h-72 overflow-y-auto pr-1">
            {filesToUpload.map((file, idx) => (
              <div
                key={idx}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-slate-100 dark:bg-white/10 text-foreground shrink-0">
                    <File className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{file.name}</p>
                    <p className="text-[10px] text-muted">
                      {formatFileSize(file.size)} • {file.type || 'Binary asset'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => removeFileFromQueue(idx)}
                  className="btn-ios p-1.5 text-muted hover:text-rose-500 transition-colors"
                  title="Remove from queue"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {/* 5. RECENT UPLOAD RESULTS */}
      {uploadSuccessFiles.length > 0 && (
        <GlassCard className="p-5 sm:p-6 space-y-4 border border-emerald-500/20">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Uploaded Assets ({uploadSuccessFiles.length})
                </h3>
                <p className="text-xs text-muted">Directly delivered via Cloudinary CDN</p>
              </div>
            </div>

            <GhostButton
              variant="default"
              size="sm"
              onClick={() => navigateToFolder(selectedFolder, 'files')}
              className="rounded-full text-xs"
            >
              <span>Explore in {selectedFolder}</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </GhostButton>
          </div>

          <div className="divide-y divide-white/[0.05]">
            {uploadSuccessFiles.map((file) => (
              <div
                key={file._id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">{file.fileName}</p>
                  <p className="text-[10px] text-muted">
                    {file.sizeFormatted} • in {file.folderPath} • Account: {file.cloudinaryAccount}
                  </p>
                </div>

                {file.publicUrl && (
                  <a
                    href={file.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-ios text-[11px] font-semibold text-[var(--accent-icon)] hover:underline flex items-center gap-1"
                  >
                    <span>View URL</span>
                    <ArrowRight className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
};
