import { Router } from 'express';
import path from 'path';
import crypto from 'crypto';
import { getFilesCollection, getFoldersCollection } from '../config/database.js';
import {
  uploadToCloudinary,
  deleteFromCloudinary,
  buildTransformedUrl
} from '../config/cloudinary.js';
import { invalidateDriveCache } from '../config/cache.js';
import { upload } from '../middleware/upload.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// Protect all file routes
router.use(authenticateToken);

/**
 * Format bytes to readable string (KB, MB, GB)
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Infer resource_type for Cloudinary based on MIME type
 */
function inferResourceType(mimeType) {
  if (!mimeType) return 'auto';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/') || mimeType.startsWith('audio/')) return 'video';
  return 'raw';
}

/**
 * Normalize virtual folder path (e.g. "documents/work/" -> "/documents/work")
 */
function normalizeFolderPath(folderPath) {
  if (!folderPath || folderPath.trim() === '') return '/';
  let clean = folderPath.trim().replace(/\\/g, '/');
  if (!clean.startsWith('/')) clean = '/' + clean;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean;
}

/**
 * POST /api/files/upload
 * Uploads one or multiple files to Cloudinary and saves rich file metadata in MongoDB
 */
router.post('/upload', upload.any(), async (req, res, next) => {
  try {
    const uploadedFiles = req.files || [];
    if (uploadedFiles.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_FILES_PROVIDED',
          message: 'No files uploaded. Send files in "file" or "files" field using multipart/form-data.'
        }
      });
    }

    const targetFolderPath = normalizeFolderPath(req.body.folderPath);
    const preferredAccount = req.body.account || null;
    const rawTags = req.body.tags;
    const tags = Array.isArray(rawTags)
      ? rawTags
      : typeof rawTags === 'string'
      ? rawTags.split(',').map((t) => t.trim()).filter(Boolean)
      : ['drive-upload'];

    const description = req.body.description || '';
    const filesCol = getFilesCollection();
    const results = [];

    for (const file of uploadedFiles) {
      const ext = path.extname(file.originalname).toLowerCase();
      const resourceType = inferResourceType(file.mimetype);

      // Upload to Cloudinary (flat storage without folders as required)
      const uploadResult = await uploadToCloudinary(
        file.buffer,
        {
          originalName: file.originalname,
          mimeType: file.mimetype,
          resourceType,
          tags
        },
        preferredAccount
      );

      const fileId = `file_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date();

      const doc = {
        _id: fileId,
        originalName: file.originalname,
        fileName: file.originalname,
        extension: ext,
        mimeType: file.mimetype,
        size: file.size,
        sizeFormatted: formatBytes(file.size),
        folderPath: targetFolderPath,
        publicUrl: uploadResult.result.secure_url,
        cloudinaryPublicId: uploadResult.result.public_id,
        cloudinaryAccount: uploadResult.accountUsed,
        cloudinaryResourceType: uploadResult.result.resource_type || resourceType,
        tags,
        description,
        metadata: {
          format: uploadResult.result.format || ext.replace('.', ''),
          width: uploadResult.result.width || null,
          height: uploadResult.result.height || null,
          bytes: uploadResult.result.bytes || file.size,
          version: uploadResult.result.version || null
        },
        createdAt: now,
        updatedAt: now
      };

      await filesCol.insertOne(doc);
      results.push(doc);
    }

    // Invalidate drive cache across all nodes
    await invalidateDriveCache();

    return res.status(201).json({
      success: true,
      message: `Successfully uploaded ${results.length} file(s)`,
      uploadedCount: results.length,
      files: results
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/files
 * List all files with filtering (folder, extension, mimeType, search) and pagination
 */
router.get('/', async (req, res, next) => {
  try {
    const filesCol = getFilesCollection();
    const {
      folderPath,
      extension,
      mimeType,
      search,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filter = {};

    if (folderPath) {
      filter.folderPath = normalizeFolderPath(folderPath);
    }

    if (extension) {
      filter.extension = extension.startsWith('.') ? extension.toLowerCase() : `.${extension.toLowerCase()}`;
    }

    if (mimeType) {
      filter.mimeType = mimeType;
    }

    if (search) {
      filter.$or = [
        { fileName: { $regex: search, $options: 'i' } },
        { originalName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const total = await filesCol.countDocuments(filter);
    const files = await filesCol.find(filter, { skip, limit: limitNum, sort }).toArray();

    return res.status(200).json({
      success: true,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1
      },
      filters: {
        folderPath: folderPath || null,
        extension: extension || null,
        mimeType: mimeType || null,
        search: search || null
      },
      files
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/files/:id
 * Retrieve full metadata for a specific file by its ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const filesCol = getFilesCollection();
    const file = await filesCol.findOne({ _id: req.params.id });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: `File with ID "${req.params.id}" was not found.`
        }
      });
    }

    return res.status(200).json({
      success: true,
      file
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/files/:id/move
 * Move a file to another virtual folder in the database or rename it
 * (Folder hierarchy is managed exclusively in MongoDB, not Cloudinary)
 */
router.patch('/:id/move', async (req, res, next) => {
  try {
    const { newFolderPath, newFileName } = req.body || {};

    if (!newFolderPath && !newFileName) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_MOVE_REQUEST',
          message: 'Provide "newFolderPath" and/or "newFileName" in request body.'
        }
      });
    }

    const filesCol = getFilesCollection();
    const file = await filesCol.findOne({ _id: req.params.id });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: `File with ID "${req.params.id}" does not exist.`
        }
      });
    }

    const updateFields = { updatedAt: new Date() };
    if (newFolderPath) {
      updateFields.folderPath = normalizeFolderPath(newFolderPath);
    }
    if (newFileName) {
      updateFields.fileName = newFileName.trim();
    }

    await filesCol.updateOne({ _id: req.params.id }, { $set: updateFields });
    await invalidateDriveCache();

    return res.status(200).json({
      success: true,
      message: 'File moved successfully',
      file: {
        _id: file._id,
        previousFolderPath: file.folderPath,
        newFolderPath: updateFields.folderPath || file.folderPath,
        fileName: updateFields.fileName || file.fileName,
        updatedAt: updateFields.updatedAt
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/files/:id/metadata
 * Update tags, description, or custom fields for a file
 */
router.patch('/:id/metadata', async (req, res, next) => {
  try {
    const { tags, description, customMeta } = req.body || {};
    const filesCol = getFilesCollection();
    const file = await filesCol.findOne({ _id: req.params.id });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: `File with ID "${req.params.id}" does not exist.`
        }
      });
    }

    const updateFields = { updatedAt: new Date() };
    if (tags !== undefined) updateFields.tags = Array.isArray(tags) ? tags : [tags];
    if (description !== undefined) updateFields.description = description;
    if (customMeta !== undefined) updateFields.customMeta = customMeta;

    await filesCol.updateOne({ _id: req.params.id }, { $set: updateFields });
    await invalidateDriveCache();

    const updated = await filesCol.findOne({ _id: req.params.id });
    return res.status(200).json({
      success: true,
      message: 'File metadata updated',
      file: updated
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/files/:id
 * Deletes file asset from Cloudinary (using owning account) AND deletes from MongoDB
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const filesCol = getFilesCollection();
    const file = await filesCol.findOne({ _id: req.params.id });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: `File with ID "${req.params.id}" does not exist.`
        }
      });
    }

    // 1. Delete from Cloudinary using the appropriate multi-account
    let cloudinaryResult = null;
    if (file.cloudinaryPublicId) {
      cloudinaryResult = await deleteFromCloudinary(
        file.cloudinaryPublicId,
        file.cloudinaryAccount || 'primary',
        file.cloudinaryResourceType || 'image'
      );
    }

    // 2. Delete record from MongoDB database
    await filesCol.deleteOne({ _id: req.params.id });

    // 3. Invalidate cache
    await invalidateDriveCache();

    return res.status(200).json({
      success: true,
      message: 'File deleted from Cloudinary and database',
      fileId: req.params.id,
      cloudinaryDeleted: true,
      accountUsed: file.cloudinaryAccount || 'primary',
      cloudinaryResponse: cloudinaryResult
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/files/batch-delete
 * Delete multiple files by IDs from Cloudinary and database
 */
router.post('/batch-delete', async (req, res, next) => {
  try {
    const { fileIds } = req.body || {};
    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_FILE_IDS',
          message: 'Provide an array of fileIds in the request body.'
        }
      });
    }

    const filesCol = getFilesCollection();
    const files = await filesCol.find({ _id: { $in: fileIds } }).toArray();

    const details = [];
    for (const file of files) {
      if (file.cloudinaryPublicId) {
        await deleteFromCloudinary(
          file.cloudinaryPublicId,
          file.cloudinaryAccount || 'primary',
          file.cloudinaryResourceType || 'image'
        );
      }
      await filesCol.deleteOne({ _id: file._id });
      details.push({ fileId: file._id, deleted: true });
    }

    await invalidateDriveCache();

    return res.status(200).json({
      success: true,
      message: 'Batch delete completed',
      requestedCount: fileIds.length,
      deletedCount: details.length,
      details
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/files/:id/transform
 * Generate transformed Cloudinary CDN delivery URL (width, height, crop, format, quality)
 */
router.get('/:id/transform', async (req, res, next) => {
  try {
    const filesCol = getFilesCollection();
    const file = await filesCol.findOne({ _id: req.params.id });

    if (!file) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: `File with ID "${req.params.id}" does not exist.`
        }
      });
    }

    const {
      width,
      height,
      crop = 'fill',
      format = 'auto',
      quality = 'auto',
      gravity = 'auto'
    } = req.query;

    const transformOptions = {
      crop,
      gravity,
      autoFormat: format === 'auto',
      quality
    };

    if (width) transformOptions.width = parseInt(width, 10);
    if (height) transformOptions.height = parseInt(height, 10);
    if (format !== 'auto') transformOptions.format = format;

    const transformedUrl = buildTransformedUrl(
      file.cloudinaryPublicId,
      transformOptions,
      file.cloudinaryAccount || 'primary'
    );

    return res.status(200).json({
      success: true,
      publicId: file.cloudinaryPublicId,
      account: file.cloudinaryAccount || 'primary',
      originalUrl: file.publicUrl,
      transformedUrl,
      transformationsApplied: transformOptions
    });
  } catch (error) {
    next(error);
  }
});

export default router;
