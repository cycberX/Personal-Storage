import { getFilesCollection, getFoldersCollection } from '../config/database.js';

/**
 * Format bytes to human-readable string (B, KB, MB, GB, TB)
 */
export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Categorize file based on MIME type and extension
 */
export function categorizeFile(mimeType = '', extension = '') {
  const mime = (mimeType || '').toLowerCase();
  const ext = (extension || '').toLowerCase();

  if (mime.startsWith('image/') || ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.avif', '.bmp', '.ico', '.tiff'].includes(ext)) {
    return 'Images';
  }
  if (mime.startsWith('video/') || ['.mp4', '.mkv', '.avi', '.mov', '.webm', '.flv', '.wmv'].includes(ext)) {
    return 'Videos';
  }
  if (mime.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.aac', '.flac', '.m4a'].includes(ext)) {
    return 'Audio';
  }
  if (
    mime.includes('pdf') ||
    mime.includes('word') ||
    mime.includes('excel') ||
    mime.includes('presentation') ||
    mime.startsWith('text/') ||
    ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.md', '.rtf', '.csv'].includes(ext)
  ) {
    return 'Documents';
  }
  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('tar') ||
    ['.zip', '.rar', '.7z', '.tar', '.gz', '.bz2'].includes(ext)
  ) {
    return 'Archives';
  }
  if (['.js', '.ts', '.jsx', '.tsx', '.json', '.html', '.css', '.py', '.java', '.c', '.cpp', '.sql', '.yaml', '.yml'].includes(ext)) {
    return 'Code';
  }

  return 'Other';
}

/**
 * Calculate comprehensive dashboard overview statistics from database data
 */
export async function getDashboardOverview() {
  const filesCol = getFilesCollection();
  const foldersCol = getFoldersCollection();

  // Retrieve files sorted newest first
  const [files, folders] = await Promise.all([
    filesCol.find({}, { sort: { createdAt: -1 } }).toArray(),
    foldersCol.find().toArray()
  ]);

  const totalFiles = files.length;
  let totalStorageBytes = 0;

  // Trackers
  const categoryMap = new Map();
  const extensionMap = new Map();
  const folderMap = new Map();
  const accountMap = new Map();
  const timelineMap = new Map();

  for (const file of files) {
    const size = typeof file.size === 'number' ? file.size : 0;
    totalStorageBytes += size;

    // 1. Category Breakdown
    const category = categorizeFile(file.mimeType, file.extension);
    const catData = categoryMap.get(category) || { count: 0, bytes: 0 };
    catData.count += 1;
    catData.bytes += size;
    categoryMap.set(category, catData);

    // 2. Extension Breakdown
    const ext = (file.extension || 'none').toLowerCase();
    const extData = extensionMap.get(ext) || { count: 0, bytes: 0 };
    extData.count += 1;
    extData.bytes += size;
    extensionMap.set(ext, extData);

    // 3. Virtual Folder Distribution
    const folderPath = file.folderPath || '/';
    const fData = folderMap.get(folderPath) || { count: 0, bytes: 0 };
    fData.count += 1;
    fData.bytes += size;
    folderMap.set(folderPath, fData);

    // 4. Cloudinary Multi-Account Distribution
    const account = file.cloudinaryAccount || 'primary';
    const accData = accountMap.get(account) || { count: 0, bytes: 0 };
    accData.count += 1;
    accData.bytes += size;
    accountMap.set(account, accData);

    // 5. Activity Timeline (by YYYY-MM-DD)
    const dateKey = file.createdAt
      ? new Date(file.createdAt).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];
    const timeData = timelineMap.get(dateKey) || { count: 0, bytes: 0 };
    timeData.count += 1;
    timeData.bytes += size;
    timelineMap.set(dateKey, timeData);
  }

  const averageFileSizeBytes = totalFiles > 0 ? Math.round(totalStorageBytes / totalFiles) : 0;

  // Format Categories
  const categories = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      filesCount: data.count,
      percentageOfFiles: totalFiles > 0 ? parseFloat(((data.count / totalFiles) * 100).toFixed(1)) : 0,
      totalBytes: data.bytes,
      formattedSize: formatBytes(data.bytes),
      percentageOfStorage: totalStorageBytes > 0 ? parseFloat(((data.bytes / totalStorageBytes) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.totalBytes - a.totalBytes);

  // Format Top Extensions (Top 10)
  const topExtensions = Array.from(extensionMap.entries())
    .map(([extension, data]) => ({
      extension,
      filesCount: data.count,
      totalBytes: data.bytes,
      formattedSize: formatBytes(data.bytes),
      percentageOfStorage: totalStorageBytes > 0 ? parseFloat(((data.bytes / totalStorageBytes) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.totalBytes - a.totalBytes)
    .slice(0, 10);

  // Format Folder Distributions (Top 10)
  const folderDistribution = Array.from(folderMap.entries())
    .map(([folderPath, data]) => ({
      folderPath,
      filesCount: data.count,
      totalBytes: data.bytes,
      formattedSize: formatBytes(data.bytes),
      percentageOfStorage: totalStorageBytes > 0 ? parseFloat(((data.bytes / totalStorageBytes) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.totalBytes - a.totalBytes)
    .slice(0, 10);

  // Format Cloudinary Accounts Breakdown
  const accountDistribution = Array.from(accountMap.entries())
    .map(([account, data]) => ({
      account,
      filesCount: data.count,
      totalBytes: data.bytes,
      formattedSize: formatBytes(data.bytes),
      percentageOfStorage: totalStorageBytes > 0 ? parseFloat(((data.bytes / totalStorageBytes) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.totalBytes - a.totalBytes);

  // Recent Uploads (Top 10)
  const recentUploads = files.slice(0, 10).map((f) => ({
    _id: f._id,
    fileName: f.fileName,
    extension: f.extension,
    mimeType: f.mimeType,
    size: f.size,
    sizeFormatted: f.sizeFormatted || formatBytes(f.size),
    folderPath: f.folderPath,
    publicUrl: f.publicUrl,
    cloudinaryAccount: f.cloudinaryAccount,
    createdAt: f.createdAt
  }));

  // Largest Files / Storage Hotspots (Top 10)
  const largestFiles = [...files]
    .sort((a, b) => (b.size || 0) - (a.size || 0))
    .slice(0, 10)
    .map((f) => ({
      _id: f._id,
      fileName: f.fileName,
      extension: f.extension,
      mimeType: f.mimeType,
      size: f.size,
      sizeFormatted: f.sizeFormatted || formatBytes(f.size),
      folderPath: f.folderPath,
      publicUrl: f.publicUrl,
      cloudinaryAccount: f.cloudinaryAccount,
      createdAt: f.createdAt
    }));

  // Activity Timeline (Sorted chronological)
  const activityTimeline = Array.from(timelineMap.entries())
    .map(([date, data]) => ({
      date,
      filesUploaded: data.count,
      bytesUploaded: data.bytes,
      formattedSize: formatBytes(data.bytes)
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    summary: {
      totalFiles,
      totalStorageBytes,
      totalStorageFormatted: formatBytes(totalStorageBytes),
      averageFileSizeBytes,
      averageFileSizeFormatted: formatBytes(averageFileSizeBytes),
      totalFolders: folders.length,
      categoriesCount: categories.length
    },
    categories,
    topExtensions,
    folderDistribution,
    accountDistribution,
    recentUploads,
    largestFiles,
    activityTimeline,
    generatedAt: new Date().toISOString()
  };
}

export default {
  formatBytes,
  categorizeFile,
  getDashboardOverview
};
