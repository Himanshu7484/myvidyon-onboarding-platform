const fs = require('fs');
const path = require('path');
const prisma = require('../config/db');
const { getDocumentTypesForRole } = require('../config/documentTypes');
const { UPLOAD_DIR } = require('../middleware/upload.middleware');
const { validateDocument } = require('../utils/documentValidator');

const LOCKED_STATUSES = ['SUBMITTED', 'APPROVED', 'REJECTED'];

// Deletes a saved file from disk. A file that is already gone is not an error.
const removeFile = async (fileName) => {
  try {
    await fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(fileName)));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Could not delete file:', error.message);
    }
  }
};

// Documents cannot change after the upload step is completed
const isUploadStepCompleted = async (userId) => {
  const step = await prisma.onboardingStep.findUnique({
    where: { userId_stepName: { userId, stepName: 'upload-documents' } },
  });
  return Boolean(step && step.status === 'COMPLETED');
};

// The required documents of a user and what has been uploaded so far.
// The server file name is never sent to the client.
const buildDocumentList = async (userId, role) => {
  const required = getDocumentTypesForRole(role);

  const saved = await prisma.document.findMany({
    where: { userId },
    select: {
      id: true,
      type: true,
      originalName: true,
      validationStatus: true,
      validationNotes: true,
      uploadedAt: true,
    },
    orderBy: { uploadedAt: 'desc' },
  });

  const newestByType = {};
  saved.forEach((doc) => {
    if (!newestByType[doc.type]) {
      newestByType[doc.type] = doc;
    }
  });

  const documents = required.map((type) => ({
    key: type.key,
    label: type.label,
    uploaded: Boolean(newestByType[type.key]),
    document: newestByType[type.key] || null,
  }));

    const uploadedCount = documents.filter((d) => d.uploaded).length;
  const verifiedCount = documents.filter(
    (d) => d.uploaded && d.document.validationStatus === 'VERIFIED'
  ).length;

  return {
    documents,
    uploadedCount,
    verifiedCount,
    totalCount: required.length,
  };
};

// GET /api/documents
const listDocuments = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { role: true },
    });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const data = await buildDocumentList(req.user.id, user.role);
    res.json(data);
  } catch (error) {
    console.error('List documents error:', error.message);
    res.status(500).json({ message: 'Something went wrong' });
  }
};

// POST /api/documents  (form-data: file + type)
const uploadDocument = async (req, res) => {
  const file = req.file;
  let stored = false; // true once the database knows about the file

  try {
    const userId = req.user.id;
    const { type } = req.body || {};

    if (!file) {
      return res.status(400).json({ message: 'Please choose a file to upload' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, onboardingStatus: true },
    });
    if (!user) {
      await removeFile(file.filename);
      return res.status(404).json({ message: 'User not found' });
    }

    const allowedTypes = getDocumentTypesForRole(user.role);
    if (!allowedTypes.some((t) => t.key === type)) {
      await removeFile(file.filename);
      return res.status(400).json({ message: 'Invalid document type' });
    }

    if (LOCKED_STATUSES.includes(user.onboardingStatus)) {
      await removeFile(file.filename);
      return res
        .status(400)
        .json({ message: 'Onboarding is already submitted' });
    }

    if (await isUploadStepCompleted(userId)) {
      await removeFile(file.filename);
      return res.status(400).json({
        message: 'Documents are locked because the upload step is completed',
      });
    }

    // Look inside the file and decide if it is a real, usable document
    const result = await validateDocument(
      path.join(UPLOAD_DIR, file.filename),
      file.mimetype
    );

    const originalName = path.basename(file.originalname).slice(0, 200);
    const existing = await prisma.document.findFirst({
      where: { userId, type },
    });

    if (existing) {
      // Replace: update the row, then delete the old file
      await prisma.document.update({
        where: { id: existing.id },
        data: {
          originalName,
          filePath: file.filename,
          validationStatus: result.status,
          validationNotes: result.notes,
          uploadedAt: new Date(),
        },
      });
      stored = true;
      await removeFile(existing.filePath);
    } else {
      await prisma.document.create({
        data: {
          userId,
          type,
          originalName,
          filePath: file.filename,
          validationStatus: result.status,
          validationNotes: result.notes,
        },
      });
      stored = true;
    }

    const data = await buildDocumentList(userId, user.role);
    res.status(existing ? 200 : 201).json({
      message: existing ? 'Document replaced' : 'Document uploaded',
      validation: result,
      ...data,
    });
  } catch (error) {
    if (file && !stored) {
      await removeFile(file.filename);
    }
    console.error('Upload document error:', error.message);
    res.status(500).json({ message: 'Something went wrong' });
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid document id' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, onboardingStatus: true },
    });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (LOCKED_STATUSES.includes(user.onboardingStatus)) {
      return res
        .status(400)
        .json({ message: 'Onboarding is already submitted' });
    }

    if (await isUploadStepCompleted(userId)) {
      return res.status(400).json({
        message: 'Documents are locked because the upload step is completed',
      });
    }

    // The userId in the search makes sure users can only delete their own files
    const document = await prisma.document.findFirst({
      where: { id, userId },
    });
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    await prisma.document.delete({ where: { id } });
    await removeFile(document.filePath);

    const data = await buildDocumentList(userId, user.role);
    res.json({ message: 'Document deleted', ...data });
  } catch (error) {
    console.error('Delete document error:', error.message);
    res.status(500).json({ message: 'Something went wrong' });
  }
};

module.exports = {
  listDocuments,
  uploadDocument,
  deleteDocument,
  buildDocumentList,
};