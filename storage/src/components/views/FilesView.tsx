import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Download,
  Trash2,
  ChevronRight,
  RefreshCw,
  Folder,
  Upload,
  Search,
  Grid,
  List,
  File,
  Eye,
  Calendar,
  Clock,
  ArrowUpDown,
  Move,
  X,
  Filter,
  Check,
  Menu,
  Layers,
  Share2,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiFile, ApiFolder } from '../../services/api';
import { cn } from '../../lib/utils';

type SortOrder = 'newest' | 'oldest';
type DateFilter = 'all' | 'today' | 'week' | 'month';
type FormatFilter = 'all' | 'image' | 'video' | 'audio' | 'pdf' | 'archive';
type ViewMode = 'timeline' | 'list' | 'grid';

/**
 * FilesView: Dedicated Chronological Files View
 * Displays ONLY files, beautifully organized and sorted by dates and time.
 * Includes Date/Time timeline grouping, table, and grid views with full search & filtering.
 * Clean neutral theme backgrounds (no blue background colors).
 */
export const FilesView: React.FC = () => {
  const { openFilePreview, currentFolderPath } = useNavigation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<ApiFile[]>([]);
  const [allFolders, setAllFolders] = useState<ApiFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  // Filters & Sorting state
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');

  // Mobile menu dropdown state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // Move file modal state
  const [isMoveFileModalOpen, setIsMoveFileModalOpen] = useState(false);
  const [fileToMove, setFileToMove] = useState<ApiFile | null>(null);
  const [targetMoveFolder, setTargetMoveFolder] = useState<string>('/');

  // Close mobile dropdown menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileMenuOpen]);

  const loadFiles = async () => {
    setIsLoading(true);
    try {
      const [filesRes, foldersRes] = await Promise.all([
        api.getFiles({ limit: 200 }),
        api.getFolders(),
      ]);

      setFiles(filesRes.files || []);
      setAllFolders(foldersRes || []);
    } catch (err) {
      console.error('Error fetching files:', err);
      toast.error('Could not load files from server');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
  }, []);

  // Helper: Format exact date & time
  const formatDateTime = (dateString?: string) => {
    if (!dateString) return { date: 'Unknown Date', time: '—', full: 'Unknown' };
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return { date: 'Unknown Date', time: '—', full: 'Unknown' };

    const date = d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    const time = d.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    return {
      date,
      time,
      full: `${date} • ${time}`,
    };
  };

  // Helper: Categorize file by date period
  const getDateCategory = (dateString?: string): string => {
    if (!dateString) return 'Undated';
    const fileDate = new Date(dateString);
    if (isNaN(fileDate.getTime())) return 'Undated';

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const targetDate = new Date(fileDate.getFullYear(), fileDate.getMonth(), fileDate.getDate());

    if (targetDate.getTime() === today.getTime()) {
      return 'Today';
    }
    if (targetDate.getTime() === yesterday.getTime()) {
      return 'Yesterday';
    }

    const diffDays = Math.floor((today.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays <= 7 && diffDays > 0) {
      return 'Previous 7 Days';
    }
    if (diffDays <= 30 && diffDays > 7) {
      return 'This Month';
    }

    return fileDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  };

  const getFileIcon = (file: ApiFile) => {
    const ext = file.extension?.toLowerCase() || '';
    const mime = file.mimeType || '';

    if (['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(ext) || mime.startsWith('image/')) {
      return <ImageIcon className="w-4 h-4 text-emerald-500 shrink-0" />;
    }
    if (['.mp4', '.mov', '.avi', '.mkv'].includes(ext) || mime.startsWith('video/')) {
      return <Film className="w-4 h-4 text-violet-500 shrink-0" />;
    }
    if (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext) || mime.startsWith('audio/')) {
      return <Music className="w-4 h-4 text-amber-500 shrink-0" />;
    }
    if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(ext)) {
      return <Archive className="w-4 h-4 text-rose-500 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
  };

  const getFileTypeLabel = (file: ApiFile) => {
    const ext = (file.extension || '').replace('.', '').toUpperCase();
    const mime = file.mimeType || '';

    if (['PNG', 'JPG', 'JPEG', 'WEBP', 'SVG', 'GIF'].includes(ext) || mime.startsWith('image/')) {
      return ext ? `Image (${ext})` : 'Image';
    }
    if (['MP4', 'MOV', 'AVI', 'MKV', 'WEBM'].includes(ext) || mime.startsWith('video/')) {
      return ext ? `Video (${ext})` : 'Video';
    }
    if (['MP3', 'WAV', 'OGG', 'M4A'].includes(ext) || mime.startsWith('audio/')) {
      return ext ? `Audio (${ext})` : 'Audio';
    }
    if (ext === 'PDF' || mime === 'application/pdf') {
      return 'PDF Document';
    }
    if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(ext)) {
      return ext ? `Archive (${ext})` : 'Archive';
    }
    if (['TXT', 'JSON', 'JS', 'TS', 'JSX', 'TSX', 'HTML', 'CSS', 'MD', 'PY'].includes(ext)) {
      return ext ? `Code (${ext})` : 'Document';
    }
    return ext ? `File (${ext})` : 'File';
  };

  // Filtered & Chronologically Sorted Files
  const processedFiles = useMemo(() => {
    let result = files.filter((file) => {
      // 1. Search filter
      const matchesSearch =
        file.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        file.extension.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (file.folderPath && file.folderPath.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      // 2. Format filter
      if (formatFilter === 'image') {
        const isImg = file.mimeType?.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(file.extension);
        if (!isImg) return false;
      } else if (formatFilter === 'video') {
        const isVid = file.mimeType?.startsWith('video/') || ['.mp4', '.mov', '.avi', '.mkv'].includes(file.extension);
        if (!isVid) return false;
      } else if (formatFilter === 'audio') {
        const isAud = file.mimeType?.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.m4a'].includes(file.extension);
        if (!isAud) return false;
      } else if (formatFilter === 'pdf') {
        if (file.extension !== '.pdf' && file.mimeType !== 'application/pdf') return false;
      } else if (formatFilter === 'archive') {
        if (!['.zip', '.rar', '.7z', '.tar', '.gz'].includes(file.extension)) return false;
      }

      // 3. Date range filter
      if (dateFilter !== 'all' && file.createdAt) {
        const fileTime = new Date(file.createdAt).getTime();
        const now = Date.now();
        const diffMs = now - fileTime;

        if (dateFilter === 'today' && diffMs > 24 * 60 * 60 * 1000) return false;
        if (dateFilter === 'week' && diffMs > 7 * 24 * 60 * 60 * 1000) return false;
        if (dateFilter === 'month' && diffMs > 30 * 24 * 60 * 60 * 1000) return false;
      }

      return true;
    });

    // Sort chronologically by date and time
    result.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.updatedAt || 0).getTime();
      const timeB = new Date(b.createdAt || b.updatedAt || 0).getTime();
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });

    return result;
  }, [files, searchQuery, formatFilter, dateFilter, sortOrder]);

  // Group files by date header for Timeline View
  const groupedFilesByDate = useMemo(() => {
    const groups: { category: string; files: ApiFile[] }[] = [];
    const map = new Map<string, ApiFile[]>();

    for (const file of processedFiles) {
      const category = getDateCategory(file.createdAt || file.updatedAt);
      if (!map.has(category)) {
        map.set(category, []);
        groups.push({ category, files: map.get(category)! });
      }
      map.get(category)!.push(file);
    }

    return groups;
  }, [processedFiles]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setIsUploading(true);
    const filesArray = Array.from(selectedFiles);
    toast.info(`Uploading ${filesArray.length} file(s)...`, 'Direct Ingest');

    const res = await api.uploadFiles(filesArray, currentFolderPath || '/');
    setIsUploading(false);

    if (res.success) {
      toast.success(`Successfully uploaded ${filesArray.length} file(s)`, 'Upload Complete');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadFiles();
    } else {
      toast.error(res.error || 'Failed to upload files', 'Upload Error');
    }
  };

  const handleDeleteFile = async (file: ApiFile) => {
    if (!window.confirm(`Delete "${file.fileName}" from Cloudinary and database?`)) return;

    const res = await api.deleteFile(file._id);
    if (res.success) {
      toast.success(`Deleted "${file.fileName}"`, 'File Removed');
      await loadFiles();
    } else {
      toast.error(res.error || 'Failed to delete file');
    }
  };

  const handleMoveFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToMove) return;

    const res = await api.moveFile(fileToMove._id, targetMoveFolder);
    if (res.success) {
      toast.success(`Moved "${fileToMove.fileName}" to ${targetMoveFolder}`, 'File Moved');
      setIsMoveFileModalOpen(false);
      setFileToMove(null);
      await loadFiles();
    } else {
      toast.error(res.error || 'Failed to move file');
    }
  };

  const copyFileLink = (file: ApiFile) => {
    if (file.publicUrl) {
      navigator.clipboard.writeText(file.publicUrl);
      toast.success('Public URL copied to clipboard!', file.fileName);
    }
  };

  const formatFilterOptions: { id: FormatFilter; label: string }[] = [
    { id: 'all', label: 'All Formats' },
    { id: 'image', label: 'Images' },
    { id: 'video', label: 'Videos' },
    { id: 'audio', label: 'Audio' },
    { id: 'pdf', label: 'PDFs' },
    { id: 'archive', label: 'Archives' },
  ];

  const dateFilterOptions: { id: DateFilter; label: string }[] = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'Past 7 Days' },
    { id: 'month', label: 'Past 30 Days' },
  ];

  return (
    <div className="w-full space-y-6 pb-12 p-3 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* Hidden file input for quick direct upload */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* 1. TOP BAR: SEARCH, CHRONOLOGICAL SORT & VIEW MODES */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pb-2 border-b border-slate-200/80 dark:border-white/10">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search all files by name, type, or folder..."
            className="input-interactive w-full pl-11 pr-4 py-2.5 text-xs text-foreground placeholder-muted outline-none bg-slate-100/60 dark:bg-white/[0.04]"
          />
        </div>

        {/* Action Controls Desktop */}
        <div className="hidden sm:flex items-center gap-2 self-start md:self-auto">
          {/* Chronological Sort Toggle */}
          <button
            onClick={() => setSortOrder(sortOrder === 'newest' ? 'oldest' : 'newest')}
            className="btn-ios flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-200/70 dark:bg-white/10 text-foreground border border-slate-300/60 dark:border-white/10"
            title="Toggle Date Order"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
            <ArrowUpDown className="w-3 h-3 text-muted ml-0.5" />
          </button>

          {/* View Mode Toggle: Timeline, List, Grid */}
          <div className="flex items-center p-1 rounded-2xl bg-slate-200/50 dark:bg-white/[0.05] border border-slate-300/40 dark:border-white/[0.06]">
            <button
              onClick={() => setViewMode('timeline')}
              className={cn(
                'btn-ios p-1.5 rounded-xl transition-colors',
                viewMode === 'timeline'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-muted hover:text-foreground'
              )}
              title="Timeline View (Grouped by Date & Time)"
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'btn-ios p-1.5 rounded-xl transition-colors',
                viewMode === 'list'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-muted hover:text-foreground'
              )}
              title="Table List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'btn-ios p-1.5 rounded-xl transition-colors',
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-muted hover:text-foreground'
              )}
              title="Card Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>

          <GhostButton
            variant="default"
            size="sm"
            onClick={loadFiles}
            className="rounded-full text-xs"
            title="Refresh Files"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          </GhostButton>

          <GhostButton
            variant="primary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full text-xs shadow-md"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            <span>Upload</span>
          </GhostButton>
        </div>

        {/* Action Controls Mobile: Dropdown Menu */}
        <div className="flex sm:hidden items-center justify-between gap-2 relative">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className="font-mono text-foreground font-semibold">
              {processedFiles.length} files
            </span>
            <span>•</span>
            <span className="capitalize font-medium text-foreground">
              {sortOrder === 'newest' ? 'Newest' : 'Oldest'}
            </span>
          </div>

          <div className="relative" ref={mobileMenuRef}>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="btn-ios flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold text-xs border border-slate-300/80 dark:border-white/15"
              aria-label="Actions & Filters"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>Filter & Sort</span>
              <ChevronRight className={cn('w-3.5 h-3.5 transition-transform', isMobileMenuOpen && 'rotate-90')} />
            </button>

            {/* Mobile Dropdown Menu */}
            {isMobileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl glassify bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-white/10 p-2.5 z-50 text-slate-900 dark:text-white space-y-2.5 animate-in fade-in duration-150">
                {/* View Mode Buttons */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block">
                    View Mode
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      onClick={() => {
                        setViewMode('timeline');
                        setIsMobileMenuOpen(false);
                      }}
                      className={cn(
                        'px-2 py-1.5 text-xs rounded-xl font-medium text-center transition-colors',
                        viewMode === 'timeline'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      )}
                    >
                      Timeline
                    </button>
                    <button
                      onClick={() => {
                        setViewMode('list');
                        setIsMobileMenuOpen(false);
                      }}
                      className={cn(
                        'px-2 py-1.5 text-xs rounded-xl font-medium text-center transition-colors',
                        viewMode === 'list'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      )}
                    >
                      List
                    </button>
                    <button
                      onClick={() => {
                        setViewMode('grid');
                        setIsMobileMenuOpen(false);
                      }}
                      className={cn(
                        'px-2 py-1.5 text-xs rounded-xl font-medium text-center transition-colors',
                        viewMode === 'grid'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      )}
                    >
                      Grid
                    </button>
                  </div>
                </div>

                {/* Sort Order */}
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block">
                    Sort Order
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      onClick={() => {
                        setSortOrder('newest');
                        setIsMobileMenuOpen(false);
                      }}
                      className={cn(
                        'px-2 py-1.5 text-xs rounded-xl font-medium text-center transition-colors',
                        sortOrder === 'newest'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      )}
                    >
                      Newest First
                    </button>
                    <button
                      onClick={() => {
                        setSortOrder('oldest');
                        setIsMobileMenuOpen(false);
                      }}
                      className={cn(
                        'px-2 py-1.5 text-xs rounded-xl font-medium text-center transition-colors',
                        sortOrder === 'oldest'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      )}
                    >
                      Oldest First
                    </button>
                  </div>
                </div>

                {/* Date Filter */}
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-foreground" />
                    <span>Date Range</span>
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {dateFilterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => {
                          setDateFilter(opt.id);
                          setIsMobileMenuOpen(false);
                        }}
                        className={cn(
                          'px-2 py-1 text-xs rounded-xl font-medium text-left transition-colors',
                          dateFilter === opt.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Format Filter */}
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block flex items-center gap-1.5">
                    <Filter className="w-3 h-3 text-foreground" />
                    <span>File Format</span>
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {formatFilterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => {
                          setFormatFilter(opt.id);
                          setIsMobileMenuOpen(false);
                        }}
                        className={cn(
                          'px-2 py-1 text-xs rounded-xl font-medium text-left transition-colors',
                          formatFilter === opt.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Upload Action */}
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2 text-xs rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload New File</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. CHRONOLOGICAL FILTER PILLS (DESKTOP) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Date Period Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
          <span className="text-[11px] font-bold text-muted uppercase tracking-wider mr-1 hidden sm:inline flex items-center gap-1">
            <Calendar className="w-3 h-3 text-muted" />
            <span>Time:</span>
          </span>
          {dateFilterOptions.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setDateFilter(tab.id)}
              className={cn(
                'btn-ios px-3 py-1 text-xs font-semibold shrink-0 transition-all border-none outline-none rounded-full',
                dateFilter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                  : 'bg-slate-200/50 dark:bg-white/[0.04] text-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Format Filter Chips */}
        <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {formatFilterOptions.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFormatFilter(tab.id)}
              className={cn(
                'btn-ios px-3 py-1 text-xs font-semibold shrink-0 transition-all border-none outline-none rounded-full',
                formatFilter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                  : 'bg-slate-200/50 dark:bg-white/[0.04] text-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. CHRONOLOGICAL FILES CONTENT (NO FOLDERS, ONLY FILES BY DATE AND TIME) */}
      <div className="space-y-6">
        {processedFiles.length === 0 ? (
          <GlassCard className="p-12 text-center space-y-3 border border-slate-200/60 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02]">
            <Clock className="w-12 h-12 text-muted mx-auto opacity-30" />
            <p className="text-sm font-semibold text-foreground">No files found matching criteria</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Upload files or clear search and filters to view all drive files by date and time.
            </p>
            <GhostButton
              variant="primary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-full text-xs shadow-md"
            >
              <Upload className="w-3.5 h-3.5 mr-1.5" />
              <span>Upload Files</span>
            </GhostButton>
          </GlassCard>
        ) : viewMode === 'timeline' ? (
          /* =========================================================================
             A. TIMELINE VIEW: Grouped by Date Headers ("Today", "Yesterday", etc.)
             ========================================================================= */
          <div className="space-y-6">
            {groupedFilesByDate.map((group) => (
              <div key={group.category} className="space-y-3">
                {/* Date Group Header */}
                <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200/60 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-foreground" />
                    <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
                      {group.category}
                    </h2>
                    <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-slate-200/70 dark:bg-white/10 text-muted">
                      {group.files.length} {group.files.length === 1 ? 'file' : 'files'}
                    </span>
                  </div>
                </div>

                {/* Timeline Items List */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {group.files.map((file) => {
                    const dt = formatDateTime(file.createdAt || file.updatedAt);
                    const ext = file.extension?.toLowerCase() || '';
                    const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(ext);

                    return (
                      <div
                        key={file._id}
                        onClick={() => openFilePreview(file)}
                        className="group p-3.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.04] hover:bg-slate-200/80 dark:hover:bg-white/[0.07] transition-all border border-slate-200/70 dark:border-white/[0.08] cursor-pointer flex flex-col justify-between gap-3 shadow-sm select-none"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {/* File Thumbnail or Icon */}
                          <div className="w-12 h-12 rounded-xl bg-black/10 dark:bg-white/[0.06] overflow-hidden shrink-0 flex items-center justify-center relative">
                            {isImage && file.publicUrl ? (
                              <img
                                src={file.publicUrl}
                                alt={file.fileName}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                loading="lazy"
                              />
                            ) : (
                              getFileIcon(file)
                            )}
                          </div>

                          {/* File Meta */}
                          <div className="min-w-0 flex-1">
                            <span
                              className="text-xs font-semibold text-foreground truncate block group-hover:text-primary transition-colors"
                              title={file.fileName}
                            >
                              {file.fileName}
                            </span>

                            {/* Prominent Date & Time */}
                            <div className="flex items-center gap-1.5 text-[11px] text-foreground font-mono mt-0.5">
                              <Clock className="w-3 h-3 text-muted shrink-0" />
                              <span className="font-semibold">{dt.time}</span>
                              <span className="text-muted">•</span>
                              <span className="text-muted">{dt.date}</span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-muted font-mono mt-1">
                              <span>{file.sizeFormatted}</span>
                              <span>•</span>
                              <span className="truncate">{getFileTypeLabel(file)}</span>
                              {file.folderPath && file.folderPath !== '/' && (
                                <>
                                  <span>•</span>
                                  <span className="truncate max-w-[80px]" title={file.folderPath}>
                                    {file.folderPath}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Actions Toolbar */}
                        <div
                          className="pt-2 border-t border-slate-200/50 dark:border-white/[0.05] flex items-center justify-between text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => openFilePreview(file)}
                            className="btn-ios text-[11px] text-foreground font-semibold inline-flex items-center gap-1 hover:text-primary"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>

                          <div className="flex items-center gap-1">
                            {file.publicUrl && (
                              <button
                                onClick={() => copyFileLink(file)}
                                className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                                title="Copy Public URL"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => {
                                setFileToMove(file);
                                setTargetMoveFolder(file.folderPath || '/');
                                setIsMoveFileModalOpen(true);
                              }}
                              className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                              title="Move File"
                            >
                              <Move className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleDeleteFile(file)}
                              className="btn-ios p-1.5 text-muted hover:text-rose-500 rounded-lg"
                              title="Delete File"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : viewMode === 'list' ? (
          /* =========================================================================
             B. TABLE / LIST VIEW: Explicit Date & Time Column
             ========================================================================= */
          <div className="rounded-2xl overflow-hidden border border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.03]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/70 dark:border-white/[0.08] text-muted font-bold uppercase tracking-wider bg-slate-100/80 dark:bg-white/[0.04]">
                  <th className="py-3 px-4">File Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Date & Time</span>
                  </th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Folder</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.04]">
                {processedFiles.map((file) => {
                  const dt = formatDateTime(file.createdAt || file.updatedAt);

                  return (
                    <tr
                      key={file._id}
                      className="hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors group cursor-pointer"
                      onClick={() => openFilePreview(file)}
                    >
                      {/* Name Column */}
                      <td className="py-3 px-4 max-w-[200px] sm:max-w-xs md:max-w-md">
                        <div className="flex items-center gap-3 min-w-0">
                          {getFileIcon(file)}
                          <span
                            className="font-medium text-foreground truncate block group-hover:text-primary transition-colors"
                            title={file.fileName}
                          >
                            {file.fileName}
                          </span>
                        </div>
                      </td>

                      {/* Type Column */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          {getFileTypeLabel(file)}
                        </span>
                      </td>

                      {/* Date & Time Column */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground font-mono">{dt.time}</span>
                          <span className="text-[10px] text-muted">{dt.date}</span>
                        </div>
                      </td>

                      {/* Size Column */}
                      <td className="py-3 px-4 font-mono text-muted whitespace-nowrap">
                        {file.sizeFormatted}
                      </td>

                      {/* Folder Column */}
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-muted text-[11px] truncate max-w-[120px]">
                        {file.folderPath || '/'}
                      </td>

                      {/* Actions Column */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          className="flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => openFilePreview(file)}
                            className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                            title="Preview File"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {file.publicUrl && (
                            <button
                              onClick={() => copyFileLink(file)}
                              className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                              title="Copy URL"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setFileToMove(file);
                              setTargetMoveFolder(file.folderPath || '/');
                              setIsMoveFileModalOpen(true);
                            }}
                            className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                            title="Move File"
                          >
                            <Move className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDeleteFile(file)}
                            className="btn-ios p-1.5 text-muted hover:text-rose-500 rounded-lg"
                            title="Delete File"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* =========================================================================
             C. CARD GRID VIEW: Prominent Date & Time Badge
             ========================================================================= */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
            {processedFiles.map((file) => {
              const dt = formatDateTime(file.createdAt || file.updatedAt);
              const ext = file.extension?.toLowerCase() || '';
              const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif'].includes(ext);

              return (
                <div
                  key={file._id}
                  onClick={() => openFilePreview(file)}
                  className="group p-3 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-all cursor-pointer border border-slate-200/60 dark:border-white/[0.08] flex flex-col justify-between space-y-2.5 shadow-sm"
                >
                  <div className="w-full aspect-video rounded-xl overflow-hidden bg-black/10 dark:bg-black/30 flex items-center justify-center relative">
                    {isImage && file.publicUrl ? (
                      <img
                        src={file.publicUrl}
                        alt={file.fileName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        loading="lazy"
                      />
                    ) : (
                      <div className="p-3 rounded-2xl bg-white/[0.08] text-foreground">
                        {getFileIcon(file)}
                      </div>
                    )}
                    <span className="absolute top-1.5 right-1.5 text-[9px] px-1.5 py-0.5 rounded-full bg-black/60 text-white font-mono">
                      {file.extension.toUpperCase()}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <span
                      className="text-xs font-semibold text-foreground truncate block group-hover:text-primary transition-colors"
                      title={file.fileName}
                    >
                      {file.fileName}
                    </span>

                    {/* Date & Time pill */}
                    <div className="flex items-center gap-1 text-[10px] text-foreground font-mono mt-1">
                      <Clock className="w-3 h-3 text-muted shrink-0" />
                      <span className="font-bold">{dt.time}</span>
                      <span className="text-muted">• {dt.date}</span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-muted font-mono mt-0.5">
                      <span>{file.sizeFormatted}</span>
                      <span className="truncate max-w-[80px]">{getFileTypeLabel(file)}</span>
                    </div>
                  </div>

                  <div
                    className="pt-2 border-t border-slate-200/40 dark:border-white/[0.05] flex items-center justify-between text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => openFilePreview(file)}
                      className="btn-ios text-[10px] text-foreground font-semibold inline-flex items-center gap-1 hover:text-primary"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setFileToMove(file);
                          setTargetMoveFolder(file.folderPath || '/');
                          setIsMoveFileModalOpen(true);
                        }}
                        className="btn-ios p-1 text-muted hover:text-foreground"
                        title="Move"
                      >
                        <Move className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleDeleteFile(file)}
                        className="btn-ios p-1 text-muted hover:text-rose-500"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MOVE FILE MODAL */}
      {isMoveFileModalOpen && fileToMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsMoveFileModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-md p-5 sm:p-6 rounded-none sm:rounded-3xl bg-white dark:bg-slate-900 border-0 sm:border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-white flex flex-col justify-start overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Move File to Folder</h3>
              <button
                type="button"
                onClick={() => setIsMoveFileModalOpen(false)}
                className="btn-ios p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMoveFile} className="space-y-4 pt-3 flex-1 flex flex-col justify-between sm:justify-start">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">File</label>
                  <input
                    type="text"
                    disabled
                    value={fileToMove.fileName}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Target Folder</label>
                  <select
                    value={targetMoveFolder}
                    onChange={(e) => setTargetMoveFolder(e.target.value)}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-900 dark:text-white bg-slate-100/90 dark:bg-slate-800 border border-slate-300 dark:border-white/10 outline-none"
                  >
                    <option value="/">Root Directory (/)</option>
                    {allFolders
                      .filter((f) => f.path !== '/')
                      .map((f) => (
                        <option key={f._id} value={f.path}>
                          {f.path}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 mt-auto sm:mt-2 border-t border-slate-200 dark:border-white/[0.08] sm:border-t-0 shrink-0">
                <GhostButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => setIsMoveFileModalOpen(false)}
                  className="rounded-full text-xs"
                >
                  Cancel
                </GhostButton>
                <GhostButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="rounded-full text-xs shadow-md"
                >
                  Move File
                </GhostButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
