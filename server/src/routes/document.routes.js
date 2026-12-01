const express = require('express');
const {
  listDocuments,
  uploadDocument,
  deleteDocument,
} = require('../controllers/document.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { handleUpload } = require('../middleware/upload.middleware');

const router = express.Router();

router.get('/', requireAuth, listDocuments);

// requireAuth runs first, so nobody can upload a file without being logged in
router.post('/', requireAuth, handleUpload, uploadDocument);

router.delete('/:id', requireAuth, deleteDocument);

module.exports = router;