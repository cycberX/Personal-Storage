import { Router } from 'express';
import { getFoldersCollection, getFilesCollection } from '../config/database.js';
import { deleteFromCloudinary } from '../config/cloudinary.js';
import { invalidateDriveCache } from '../config/cache.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();
router.use(authenticateToken);

/**
 * Normalize virtual folder path
 */
function normalizeFolderPath(folderPath) {
  if (!folderPath || folderPath.trim() === '') return '/';
  let clean = folderPath.trim().replace(/\\/g, '/');
  if (!clean.startsWith('/')) clean = '/' + clean;
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  return clean;
}

/**
 * Extract parent path from a folder path
 */
function getParentPath(folderPath) {
  if (folderPath === '/') return null;
  const segments = folderPath.split('/').filter(Boolean);
  if (segments.length <= 1) return '/';
  segments.pop();
  return '/' + segments.join('/');
}

/**
 * POST /api/folders
 * Create a new virtual folder in the database
 */
router.post('/', async (req, res, next) => {
  try {
    const { path: rawPath, description = '' } = req.body || {};
    if (!rawPath) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FOLDER_PATH',
          message: 'Folder "path" is required in request body (e.g. "/documents" or "/work/project").'
        }
      });
    }

    const folderPath = normalizeFolderPath(rawPath);
    if (folderPath === '/') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'ROOT_FOLDER_EXISTS',
          message: 'Root folder "/" already exists by default.'
        }
      });
    }

    const foldersCol = getFoldersCollection();
    const folderId = `folder_${folderPath.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const existing = (await foldersCol.findOne({ _id: folderId })) || (await foldersCol.findOne({ path: folderPath }));
    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'FOLDER_ALREADY_EXISTS',
          message: `Folder "${folderPath}" already exists.`
        }
      });
    }

    const segments = folderPath.split('/').filter(Boolean);
    const folderName = segments[segments.length - 1];
    const parentPath = getParentPath(folderPath);
    const depth = segments.length;
    const now = new Date();

    const folderDoc = {
      _id: folderId,
      name: folderName,
      path: folderPath,
      parentPath,
      depth,
      description,
      createdAt: now,
      updatedAt: now
    };

    try {
      await foldersCol.insertOne(folderDoc);
    } catch (insertErr) {
      if (
        insertErr.name === 'DuplicateIdError' ||
        insertErr.message?.includes('duplicate key') ||
        insertErr.details?.code === 'DUPLICATE_ID'
      ) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'FOLDER_ALREADY_EXISTS',
            message: `Folder "${folderPath}" already exists.`
          }
        });
      }
      throw insertErr;
    }
    await invalidateDriveCache();

    return res.status(201).json({
      success: true,
      message: 'Folder created successfully in database',
      folder: folderDoc
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/folders
 * List all folders or return a hierarchical folder tree (?tree=true)
 */
router.get('/', async (req, res, next) => {
  try {
    const foldersCol = getFoldersCollection();
    const { tree } = req.query;

    const allFolders = await foldersCol.find({}, { sort: { depth: 1, path: 1 } }).toArray();

    // Include virtual root folder if not present
    const hasRoot = allFolders.some((f) => f.path === '/');
    const folderList = hasRoot
      ? allFolders
      : [{ _id: 'folder_root', name: 'root', path: '/', parentPath: null, depth: 0 }, ...allFolders];

    if (tree === 'true' || tree === '1') {
      const map = new Map();
      folderList.forEach((f) => map.set(f.path, { ...f, children: [] }));
      const rootTree = [];

      for (const f of map.values()) {
        if (!f.parentPath) {
          rootTree.push(f);
        } else if (map.has(f.parentPath)) {
          map.get(f.parentPath).children.push(f);
        } else {
          rootTree.push(f);
        }
      }

      return res.status(200).json({
        success: true,
        tree: rootTree
      });
    }

    return res.status(200).json({
      success: true,
      totalFolders: folderList.length,
      folders: folderList
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/folders/contents
 * List both subfolders and files contained directly in a given folder path
 */
router.get('/contents', async (req, res, next) => {
  try {
    const targetPath = normalizeFolderPath(req.query.path || '/');
    const foldersCol = getFoldersCollection();
    const filesCol = getFilesCollection();

    // 1. Get immediate child folders
    const subfolders = await foldersCol.find({ parentPath: targetPath }).toArray();

    // 2. Get files inside this folder
    const files = await filesCol.find({ folderPath: targetPath }).toArray();

    return res.status(200).json({
      success: true,
      currentPath: targetPath,
      subfolders,
      files,
      counts: {
        subfoldersCount: subfolders.length,
        filesCount: files.length
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/folders/move
 * Move or rename a folder (cascades path updates to all subfolders and files)
 */
router.patch('/move', async (req, res, next) => {
  try {
    const { currentPath: rawCurrent, newPath: rawNew } = req.body || {};
    if (!rawCurrent || !rawNew) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_PATHS',
          message: 'Both "currentPath" and "newPath" are required.'
        }
      });
    }

    const currentPath = normalizeFolderPath(rawCurrent);
    const newPath = normalizeFolderPath(rawNew);

    if (currentPath === '/' || newPath === '/') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PATH',
          message: 'Root folder "/" cannot be moved or renamed.'
        }
      });
    }

    const foldersCol = getFoldersCollection();
    const filesCol = getFilesCollection();

    const folder = await foldersCol.findOne({ path: currentPath });
    if (!folder) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FOLDER_NOT_FOUND',
          message: `Folder "${currentPath}" does not exist.`
        }
      });
    }

    const newSegments = newPath.split('/').filter(Boolean);
    const newName = newSegments[newSegments.length - 1];
    const newParentPath = getParentPath(newPath);

    // 1. Update the folder itself
    await foldersCol.updateOne(
      { path: currentPath },
      {
        $set: {
          name: newName,
          path: newPath,
          parentPath: newParentPath,
          depth: newSegments.length,
          updatedAt: new Date()
        }
      }
    );

    // 2. Update nested subfolders
    const escapedCurrent = currentPath.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const childFolders = await foldersCol.find({ path: { $regex: `^${escapedCurrent}/` } }).toArray();

    for (const child of childFolders) {
      const updatedChildPath = child.path.replace(currentPath, newPath);
      const updatedChildParent = child.parentPath ? child.parentPath.replace(currentPath, newPath) : newPath;
      await foldersCol.updateOne(
        { _id: child._id },
        {
          $set: {
            path: updatedChildPath,
            parentPath: updatedChildParent,
            depth: updatedChildPath.split('/').filter(Boolean).length,
            updatedAt: new Date()
          }
        }
      );
    }

    // 3. Update files in this folder and its subfolders
    const directFiles = await filesCol.find({ folderPath: currentPath }).toArray();
    for (const file of directFiles) {
      await filesCol.updateOne({ _id: file._id }, { $set: { folderPath: newPath, updatedAt: new Date() } });
    }

    const nestedFiles = await filesCol.find({ folderPath: { $regex: `^${escapedCurrent}/` } }).toArray();
    for (const file of nestedFiles) {
      const updatedFilePath = file.folderPath.replace(currentPath, newPath);
      await filesCol.updateOne({ _id: file._id }, { $set: { folderPath: updatedFilePath, updatedAt: new Date() } });
    }

    await invalidateDriveCache();

    return res.status(200).json({
      success: true,
      message: 'Folder and contents moved successfully',
      previousPath: currentPath,
      newPath,
      affectedSubfoldersCount: childFolders.length,
      affectedFilesCount: directFiles.length + nestedFiles.length
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/folders
 * Delete a virtual folder and optionally all files inside it (deleting them from Cloudinary and DB)
 */
router.delete('/', async (req, res, next) => {
  try {
    const rawPath = req.query.path || (req.body && req.body.path);
    if (!rawPath) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FOLDER_PATH',
          message: 'Folder "path" query parameter is required.'
        }
      });
    }

    const folderPath = normalizeFolderPath(rawPath);
    if (folderPath === '/') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_DELETE_ROOT',
          message: 'Root folder "/" cannot be deleted.'
        }
      });
    }

    const recursive = req.query.recursive === 'true' || (req.body && req.body.recursive === true);
    const foldersCol = getFoldersCollection();
    const filesCol = getFilesCollection();

    const folder = await foldersCol.findOne({ path: folderPath });
    if (!folder) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FOLDER_NOT_FOUND',
          message: `Folder "${folderPath}" does not exist.`
        }
      });
    }

    const escapedPath = folderPath.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const filesToDelete = await filesCol.find({
      $or: [{ folderPath }, { folderPath: { $regex: `^${escapedPath}/` } }]
    }).toArray();

    if (filesToDelete.length > 0 && !recursive) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'FOLDER_NOT_EMPTY',
          message: `Folder contains ${filesToDelete.length} files. Pass "?recursive=true" to delete folder and all contained files from Cloudinary and database.`
        }
      });
    }

    // Delete files from Cloudinary and MongoDB
    let deletedCloudinaryCount = 0;
    for (const file of filesToDelete) {
      if (file.cloudinaryPublicId) {
        await deleteFromCloudinary(
          file.cloudinaryPublicId,
          file.cloudinaryAccount || 'primary',
          file.cloudinaryResourceType || 'image'
        );
        deletedCloudinaryCount++;
      }
      await filesCol.deleteOne({ _id: file._id });
    }

    // Delete subfolders and the folder itself
    await foldersCol.deleteMany({
      $or: [{ path: folderPath }, { path: { $regex: `^${escapedPath}/` } }]
    });

    await invalidateDriveCache();

    return res.status(200).json({
      success: true,
      message: 'Folder deleted successfully',
      deletedPath: folderPath,
      deletedFilesFromCloudinaryCount: deletedCloudinaryCount
    });
  } catch (error) {
    next(error);
  }
});

export default router;
