import React, { useEffect, useState, useRef } from 'react';
import {
  Folder,
  FolderPlus,
  FolderTree,
  Upload,
  Search,
  FileText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Download,
  Trash2,
  ChevronRight,
  RefreshCw,
  FolderOpen,
  ArrowRight,
  Move,
  X,
  Grid,
  List,
  Check,
  HardDrive,
  File,
  Eye,
  Edit2,
  PanelRightClose,
  PanelRightOpen,
  Menu,
  Filter,
} from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { GhostButton } from '../ui/GhostButton';
import { useNavigation } from '../../context/NavigationContext';
import { useToast } from '../../context/ToastContext';
import { api, ApiFolder, ApiFile } from '../../services/api';
import { cn } from '../../lib/utils';

/**
 * FoldersView: Google Drive Folder Explorer & Manager
 * Complete hierarchical folder browsing, directory tree, subfolder cards, and file listing.
 * All blue background styling removed in favor of clean neutral theme backgrounds.
 */
export const FoldersView: React.FC = () => {
  const { currentFolderPath, setCurrentFolderPath, openFilePreview } = useNavigation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [subfolders, setSubfolders] = useState<ApiFolder[]>([]);
  const [allFolders, setAllFolders] = useState<ApiFolder[]>([]);
  const [files, setFiles] = useState<ApiFile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'image' | 'video' | 'pdf' | 'archive'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  // Right-side collapsible directory tree sidebar (hidden by default)
  const [isTreeSidebarOpen, setIsTreeSidebarOpen] = useState(false);

  // Mobile dropdown menu
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // New folder modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Move file modal state
  const [isMoveFileModalOpen, setIsMoveFileModalOpen] = useState(false);
  const [fileToMove, setFileToMove] = useState<ApiFile | null>(null);
  const [targetMoveFolder, setTargetMoveFolder] = useState<string>('/');

  // Move/Rename folder modal state
  const [isMoveFolderModalOpen, setIsMoveFolderModalOpen] = useState(false);
  const [targetFolderToMove, setTargetFolderToMove] = useState<ApiFolder | null>(null);
  const [destinationPath, setDestinationPath] = useState('');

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

  // Close mobile directory tree on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsTreeSidebarOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fetchContents = async (path = currentFolderPath) => {
    setIsLoading(true);
    try {
      const [contents, foldersList] = await Promise.all([
        api.getFolderContents(path),
        api.getFolders(),
      ]);
      setSubfolders(contents.subfolders || []);
      setFiles(contents.files || []);
      setAllFolders(foldersList || []);
    } catch (err) {
      console.error('Error loading folders & files:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchContents(currentFolderPath);
  }, [currentFolderPath]);

  // Google Drive Style Breadcrumbs with short graceful truncation
  const getBreadcrumbs = () => {
    if (!currentFolderPath || currentFolderPath === '/') {
      return [{ name: 'My Drive', path: '/' }];
    }
    const segments = currentFolderPath.split('/').filter(Boolean);
    const crumbs = [{ name: 'My Drive', path: '/' }];
    let acc = '';
    for (const seg of segments) {
      acc += '/' + seg;
      crumbs.push({ name: seg, path: acc });
    }
    return crumbs;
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

  const filteredFiles = files.filter((file) => {
    const matchesSearch =
      file.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.extension.toLowerCase().includes(searchQuery.toLowerCase());

    let matchesFilter = true;
    if (activeFilter === 'image') {
      matchesFilter = file.mimeType?.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(file.extension);
    } else if (activeFilter === 'video') {
      matchesFilter = file.mimeType?.startsWith('video/') || ['.mp4', '.mov'].includes(file.extension);
    } else if (activeFilter === 'pdf') {
      matchesFilter = file.extension === '.pdf';
    } else if (activeFilter === 'archive') {
      matchesFilter = ['.zip', '.rar', '.7z', '.tar', '.gz'].includes(file.extension);
    }

    return matchesSearch && matchesFilter;
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setIsUploading(true);
    const filesArray = Array.from(selectedFiles);
    toast.info(`Uploading ${filesArray.length} file(s) to ${currentFolderPath}...`, 'Cloudinary Upload');

    const res = await api.uploadFiles(filesArray, currentFolderPath);
    setIsUploading(false);

    if (res.success) {
      toast.success(`Successfully uploaded ${filesArray.length} file(s)`, 'Upload Complete');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await fetchContents();
    } else {
      toast.error(res.error || 'Failed to upload files', 'Upload Error');
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim().replace(/^\/+|\/+$/g, '');
    if (!cleanName) return;

    const fullPath =
      currentFolderPath === '/'
        ? `/${cleanName}`
        : `${currentFolderPath}/${cleanName}`;

    const res = await api.createFolder(fullPath);
    if (res.success) {
      toast.success(`Folder "${cleanName}" created`, 'Google Drive');
      setIsCreateModalOpen(false);
      setNewFolderName('');
      await fetchContents();
    } else {
      toast.error(res.error || 'Failed to create folder');
    }
  };

  const handleDeleteFile = async (file: ApiFile) => {
    if (!window.confirm(`Delete "${file.fileName}" from Cloudinary and database?`)) return;

    const res = await api.deleteFile(file._id);
    if (res.success) {
      toast.success(`Deleted "${file.fileName}"`, 'File Removed');
      await fetchContents();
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
      await fetchContents();
    } else {
      toast.error(res.error || 'Failed to move file');
    }
  };

  const handleDeleteFolder = async (folder: ApiFolder) => {
    if (!window.confirm(`Are you sure you want to delete folder "${folder.name}" and all contents?`)) {
      return;
    }

    const res = await api.deleteFolder(folder.path, true);
    if (res.success) {
      toast.success(`Deleted folder "${folder.name}"`, 'Folder Removed');
      await fetchContents();
    } else {
      toast.error(res.error || 'Failed to delete folder');
    }
  };

  const handleMoveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetFolderToMove) return;

    const res = await api.moveFolder(targetFolderToMove.path, destinationPath);
    if (res.success) {
      toast.success(`Moved folder to ${destinationPath}`, 'Folder Updated');
      setIsMoveFolderModalOpen(false);
      setTargetFolderToMove(null);
      await fetchContents();
    } else {
      toast.error(res.error || 'Failed to move folder');
    }
  };

  const filterOptions = [
    { id: 'all', label: 'All Files' },
    { id: 'image', label: 'Images' },
    { id: 'video', label: 'Videos' },
    { id: 'pdf', label: 'PDFs' },
    { id: 'archive', label: 'Archives' },
  ];

  return (
    <div className="w-full space-y-6 pb-12 p-3 sm:p-6 lg:p-8 rounded-3xl glassify border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl animate-in fade-in duration-200">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* 1. GOOGLE DRIVE TOP BAR: SEARCH & PRIMARY ACTIONS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pb-2 border-b border-slate-200/80 dark:border-white/10">
        {/* Drive Search Bar */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search folders & files..."
            className="input-interactive w-full pl-11 pr-4 py-2.5 text-xs text-foreground placeholder-muted outline-none bg-slate-100/60 dark:bg-white/[0.04]"
          />
        </div>

        {/* Action Controls Desktop (Hidden on mobile) */}
        <div className="hidden sm:flex items-center gap-2 self-start md:self-auto">
          {/* View Mode Toggle */}
          <div className="flex items-center p-1 rounded-2xl bg-slate-200/50 dark:bg-white/[0.05] border border-slate-300/40 dark:border-white/[0.06]">
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'btn-ios p-1.5 rounded-xl transition-colors',
                viewMode === 'list'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-muted hover:text-foreground'
              )}
              title="List View"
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
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>

          <GhostButton
            variant="default"
            size="sm"
            onClick={() => fetchContents()}
            className="rounded-full text-xs"
            title="Refresh Directory"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          </GhostButton>

          <GhostButton
            variant="default"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="rounded-full text-xs"
          >
            <FolderPlus className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            <span>New Folder</span>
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

          {/* Right Directory Tree Sidebar Toggle */}
          <GhostButton
            variant={isTreeSidebarOpen ? 'primary' : 'default'}
            size="sm"
            onClick={() => setIsTreeSidebarOpen(!isTreeSidebarOpen)}
            className="rounded-full text-xs"
            title={isTreeSidebarOpen ? 'Hide Directory Tree' : 'Show Directory Tree'}
          >
            <FolderTree className="w-3.5 h-3.5 mr-1.5" />
            <span>Tree</span>
          </GhostButton>
        </div>

        {/* Action Controls Mobile: Dropdown Menu with Actions & File Filters */}
        <div className="flex sm:hidden items-center justify-between gap-2 relative">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className="font-mono text-foreground font-semibold">
              {filteredFiles.length} files
            </span>
            <span>•</span>
            <span className="capitalize font-medium text-foreground">
              {activeFilter}
            </span>
          </div>

          <div className="relative" ref={mobileMenuRef}>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="btn-ios flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 text-foreground font-semibold text-xs border border-slate-300/80 dark:border-white/15"
              aria-label="Actions Menu"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>Actions & Filters</span>
              <ChevronRight className={cn('w-3.5 h-3.5 transition-transform', isMobileMenuOpen && 'rotate-90')} />
            </button>

            {/* Mobile Floating Dropdown Menu */}
            {isMobileMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl glassify bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-white/10 p-2.5 z-50 text-slate-900 dark:text-white space-y-2 animate-in fade-in duration-150">
                {/* Actions Group */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block">
                    Actions
                  </span>
                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsCreateModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors text-left"
                  >
                    <FolderPlus className="w-4 h-4 text-amber-500" />
                    <span>New Folder</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors text-left"
                  >
                    <Upload className="w-4 h-4 text-emerald-500" />
                    <span>Upload Files</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setViewMode(viewMode === 'list' ? 'grid' : 'list');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors text-left"
                  >
                    {viewMode === 'list' ? <Grid className="w-4 h-4" /> : <List className="w-4 h-4" />}
                    <span>Switch to {viewMode === 'list' ? 'Grid' : 'List'} View</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsTreeSidebarOpen(!isTreeSidebarOpen);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors text-left"
                  >
                    <FolderTree className="w-4 h-4 text-foreground" />
                    <span>{isTreeSidebarOpen ? 'Close Directory Tree' : 'Open Directory Tree'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      fetchContents();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors text-left"
                  >
                    <RefreshCw className="w-4 h-4 text-slate-400" />
                    <span>Refresh Directory</span>
                  </button>
                </div>

                {/* Filter Files Section */}
                <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted px-2.5 block flex items-center gap-1.5">
                    <Filter className="w-3 h-3 text-foreground" />
                    <span>Filter By Type</span>
                  </span>
                  <div className="grid grid-cols-2 gap-1 pt-1">
                    {filterOptions.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => {
                          setActiveFilter(opt.id as any);
                          setIsMobileMenuOpen(false);
                        }}
                        className={cn(
                          'px-2.5 py-1.5 text-xs rounded-xl font-medium text-left transition-colors',
                          activeFilter === opt.id
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. GOOGLE DRIVE BREADCRUMB & DESKTOP FILTER CHIPS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Breadcrumb Path with graceful shortening */}
        <div className="flex items-center gap-1.5 text-xs overflow-x-auto scrollbar-none py-1">
          {getBreadcrumbs().map((crumb, idx, arr) => {
            const isLast = idx === arr.length - 1;
            return (
              <React.Fragment key={crumb.path}>
                <button
                  onClick={() => setCurrentFolderPath(crumb.path)}
                  className={cn(
                    'btn-ios flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-colors border-none outline-none max-w-[150px] sm:max-w-[200px]',
                    isLast
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                      : 'text-muted hover:text-foreground hover:bg-slate-100/60 dark:hover:bg-white/[0.04]'
                  )}
                  title={crumb.name}
                >
                  {idx === 0 ? <HardDrive className="w-3.5 h-3.5 shrink-0" /> : <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                  <span className="truncate">{crumb.name}</span>
                </button>
                {!isLast && <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />}
              </React.Fragment>
            );
          })}
        </div>

        {/* Format Filter Chips (Desktop) */}
        <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {filterOptions.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id as any)}
              className={cn(
                'btn-ios px-3 py-1 text-xs font-semibold shrink-0 transition-all border-none outline-none rounded-full',
                activeFilter === tab.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-200/50 dark:bg-white/[0.04] text-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. MAIN WORKSPACE WITH RIGHT-SIDE COLLAPSIBLE DIRECTORY TREE */}
      <div className="flex flex-col lg:flex-row items-start gap-5 relative">
        {/* LEFT / CENTER: PRIMARY EXPLORER (FOLDERS & FILES MERGED) */}
        <div className="flex-1 w-full space-y-6 min-w-0">
          {/* FOLDERS SECTION */}
          {subfolders.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold text-muted uppercase tracking-wider">
                  Folders ({subfolders.length})
                </h2>
                <span className="text-[11px] text-muted">Click folder to open</span>
              </div>

              {/* FOLDER CARDS: clean neutral background, depth & path & explore button removed */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {subfolders.map((folder) => (
                  <div
                    key={folder._id}
                    onClick={() => setCurrentFolderPath(folder.path)}
                    className="group p-3.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] hover:bg-slate-200/80 dark:hover:bg-white/[0.08] transition-all border border-slate-200/80 dark:border-white/[0.08] cursor-pointer flex items-center justify-between gap-3 shadow-sm select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 shrink-0 shadow-inner">
                        <Folder className="w-5 h-5 fill-amber-500/30 text-amber-500" />
                      </div>
                      <span
                        className="text-xs font-semibold text-foreground truncate block group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors"
                        title={folder.name}
                      >
                        {folder.name}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1 opacity-75 group-hover:opacity-100 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          setTargetFolderToMove(folder);
                          setDestinationPath(folder.path);
                          setIsMoveFolderModalOpen(true);
                        }}
                        className="btn-ios p-1.5 text-muted hover:text-foreground rounded-lg"
                        title="Rename / Move Folder"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteFolder(folder)}
                        className="btn-ios p-1.5 text-muted hover:text-rose-500 rounded-lg"
                        title="Delete Folder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FILES SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold text-muted uppercase tracking-wider">
                Files ({filteredFiles.length})
              </h2>
              <span className="text-[11px] text-muted truncate max-w-[200px] sm:max-w-none">
                Location: <span className="font-mono text-foreground">{currentFolderPath}</span>
              </span>
            </div>

            {filteredFiles.length === 0 ? (
              <GlassCard className="p-12 text-center space-y-3 border border-slate-200/60 dark:border-white/[0.06] bg-slate-50/50 dark:bg-white/[0.02]">
                <FolderOpen className="w-12 h-12 text-muted mx-auto opacity-30" />
                <p className="text-sm font-semibold text-foreground">No files in this folder</p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Upload media or documents to <span className="font-mono text-foreground">{currentFolderPath}</span>.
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
            ) : viewMode === 'list' ? (
              /* GOOGLE DRIVE LIST TABLE: Account & Location removed, Type added, neutral colored background */
              <div className="rounded-2xl overflow-hidden border border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.03]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-white/[0.08] text-muted font-bold uppercase tracking-wider bg-slate-100/80 dark:bg-white/[0.04]">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Size</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.04]">
                    {filteredFiles.map((file) => (
                      <tr
                        key={file._id}
                        className="hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors group cursor-pointer"
                        onClick={() => openFilePreview(file)}
                      >
                        {/* Name Column with graceful truncation */}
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

                        {/* Size Column */}
                        <td className="py-3 px-4 font-mono text-muted whitespace-nowrap">
                          {file.sizeFormatted}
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
                            <button
                              onClick={() => {
                                setFileToMove(file);
                                setTargetMoveFolder(currentFolderPath);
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
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              /* GOOGLE DRIVE GRID VIEW: Neutral colored cards */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {filteredFiles.map((file) => {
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
                          className="btn-ios text-[10px] text-foreground font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setFileToMove(file);
                              setTargetMoveFolder(currentFolderPath);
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
        </div>

        {/* RIGHT SIDE: COLLAPSIBLE GLOBAL DIRECTORY TREE SIDEBAR */}
        {isTreeSidebarOpen && (
          <>
            {/* Desktop Docked Sidebar */}
            <aside className="hidden lg:flex flex-col w-72 lg:w-80 p-4 rounded-2xl glassify bg-white/60 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 shrink-0 space-y-3.5 shadow-xl">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/60 dark:border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-amber-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Directory Tree
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-muted font-mono">{allFolders.length} folders</span>
                  <button
                    onClick={() => setIsTreeSidebarOpen(false)}
                    className="btn-ios p-1 rounded-lg text-muted hover:text-foreground cursor-pointer"
                    title="Collapse Tree"
                  >
                    <PanelRightClose className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tree Items List */}
              <div className="space-y-1 max-h-[600px] overflow-y-auto scrollbar-none pr-1">
                {allFolders.map((f) => {
                  const isCurrent = currentFolderPath === f.path;
                  const indent = f.depth * 14;

                  return (
                    <div
                      key={f._id}
                      style={{ paddingLeft: `${indent + 8}px` }}
                      onClick={() => setCurrentFolderPath(f.path)}
                      className={cn(
                        'flex items-center justify-between py-1.5 pr-2 rounded-xl text-xs transition-colors cursor-pointer',
                        isCurrent
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                          : 'text-muted hover:text-foreground hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isCurrent ? (
                          <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        ) : (
                          <Folder className="w-3.5 h-3.5 text-amber-500/80 shrink-0" />
                        )}
                        <span className="truncate">{f.path}</span>
                      </div>

                      {isCurrent && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-800 text-foreground font-mono shrink-0">
                          active
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Quick Action inside Tree */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between">
                <GhostButton
                  variant="subtle"
                  size="sm"
                  onClick={() => setIsCreateModalOpen(true)}
                  className="w-full text-xs rounded-xl py-1.5"
                >
                  <FolderPlus className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                  <span>Create Subfolder</span>
                </GhostButton>
              </div>
            </aside>

            {/* Mobile / Tablet Drawer Overlay with foolproof close */}
            <div
              className="lg:hidden fixed inset-0 z-[9999] flex justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
              onClick={() => setIsTreeSidebarOpen(false)}
            >
              <aside
                className="w-80 max-w-[85vw] h-full p-4 glassify bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-white/10 flex flex-col justify-between overflow-y-auto text-slate-900 dark:text-white shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <FolderTree className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-bold">Global Directory Tree</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsTreeSidebarOpen(false)}
                      className="btn-ios p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.1] cursor-pointer"
                      title="Close Directory Tree"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {allFolders.map((f) => {
                      const isCurrent = currentFolderPath === f.path;
                      const indent = f.depth * 14;

                      return (
                        <div
                          key={f._id}
                          style={{ paddingLeft: `${indent + 8}px` }}
                          onClick={() => {
                            setCurrentFolderPath(f.path);
                            setIsTreeSidebarOpen(false);
                          }}
                          className={cn(
                            'flex items-center justify-between py-2.5 pr-2 rounded-xl text-xs transition-colors cursor-pointer',
                            isCurrent
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                            <span className="truncate">{f.path}</span>
                          </div>

                          {isCurrent && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-foreground font-mono">
                              active
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08]">
                  <GhostButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setIsTreeSidebarOpen(false);
                      setIsCreateModalOpen(true);
                    }}
                    className="w-full rounded-full text-xs shadow-md"
                  >
                    <FolderPlus className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                    <span>New Virtual Folder</span>
                  </GhostButton>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>

      {/* CREATE FOLDER MODAL (CENTERED & MOBILE FULLSCREEN) */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsCreateModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-md p-5 sm:p-6 rounded-none sm:rounded-3xl bg-white dark:bg-slate-900 border-0 sm:border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-white flex flex-col justify-start overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-500">
                  <FolderPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Create Virtual Folder</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Inside {currentFolderPath}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="btn-ios p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateFolder} className="space-y-4 pt-3 flex-1 flex flex-col justify-between sm:justify-start">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Parent Folder</label>
                  <input
                    type="text"
                    disabled
                    value={currentFolderPath}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Folder Name</label>
                  <input
                    type="text"
                    autoFocus
                    required
                    placeholder="e.g. projects or documents"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-900 dark:text-white bg-slate-100/90 dark:bg-white/[0.04] border border-slate-300 dark:border-white/10 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 mt-auto sm:mt-2 border-t border-slate-200 dark:border-white/[0.08] sm:border-t-0 shrink-0">
                <GhostButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => setIsCreateModalOpen(false)}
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
                  Create Folder
                </GhostButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MOVE FILE MODAL (CENTERED & MOBILE FULLSCREEN) */}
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

      {/* MOVE / RENAME FOLDER MODAL (CENTERED & MOBILE FULLSCREEN) */}
      {isMoveFolderModalOpen && targetFolderToMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 dark:bg-black/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsMoveFolderModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-md p-5 sm:p-6 rounded-none sm:rounded-3xl bg-white dark:bg-slate-900 border-0 sm:border border-slate-200/80 dark:border-white/10 shadow-2xl backdrop-blur-2xl text-slate-900 dark:text-white flex flex-col justify-start overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/[0.08] shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Move / Rename Folder</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Update path across shards</p>
              </div>
              <button
                type="button"
                onClick={() => setIsMoveFolderModalOpen(false)}
                className="btn-ios p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleMoveFolder} className="space-y-4 pt-3 flex-1 flex flex-col justify-between sm:justify-start">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Current Path</label>
                  <input
                    type="text"
                    disabled
                    value={targetFolderToMove.path}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-200/60 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.05]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">New Virtual Path</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. /documents/renamed"
                    value={destinationPath}
                    onChange={(e) => setDestinationPath(e.target.value)}
                    className="input-interactive w-full px-4 py-2.5 text-xs text-slate-900 dark:text-white bg-slate-100/90 dark:bg-white/[0.04] border border-slate-300 dark:border-white/10 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 mt-auto sm:mt-2 border-t border-slate-200 dark:border-white/[0.08] sm:border-t-0 shrink-0">
                <GhostButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => setIsMoveFolderModalOpen(false)}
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
                  Apply Move
                </GhostButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
