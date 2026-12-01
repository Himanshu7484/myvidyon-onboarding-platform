const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Files are saved in server/uploads (this folder is ignored by Git)
const UPLOAD_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Allowed file types and the extension we save them with
const ALLOWED_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    // A random name, so files cannot overwrite each other
    const randomName = crypto.randomBytes(16).toString('hex');
    cb(null, randomName + ALLOWED_TYPES[file.mimetype]);
  },
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES[file.mimetype]) {
    cb(null, true);
  } else {
    cb(new Error('INVALID_TYPE'));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter,
}).single('file');

// Runs the upload and turns upload errors into clear messages
const handleUpload = (req, res, next) => {
  upload(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res
        .status(400)
        .json({ message: 'File is too large. Maximum size is 5 MB' });
    }
    if (err.message === 'INVALID_TYPE') {
      return res
        .status(400)
        .json({ message: 'Only PDF, JPG and PNG files are allowed' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res
        .status(400)
        .json({ message: 'Send the file in a field named "file"' });
    }

    console.error('Upload error:', err.message);
    res.status(500).json({ message: 'Something went wrong' });
  });
};

module.exports = { handleUpload, UPLOAD_DIR, MAX_SIZE };