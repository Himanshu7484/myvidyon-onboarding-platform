const fs = require('fs');

const MIN_FILE_SIZE = 1024; // 1 KB
const MIN_IMAGE_SIDE = 200; // pixels

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const TYPE_NAMES = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
};

// Finds out what a file really is by reading its first bytes
const detectType = (buf) => {
  if (buf.length >= 5 && buf.toString('latin1', 0, 5) === '%PDF-') {
    return 'application/pdf';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'image/png';
  }
  return null;
};

// Does the file end the way a complete file of this type should?
const isComplete = (buf, type) => {
  if (type === 'application/pdf') {
    const tail = buf.toString('latin1', Math.max(0, buf.length - 1024));
    return tail.includes('%%EOF');
  }
  if (type === 'image/png') {
    const tail = buf.toString('latin1', Math.max(0, buf.length - 32));
    return tail.includes('IEND');
  }
  // A JPG ends with the two bytes FF D9
  const tail = buf.subarray(Math.max(0, buf.length - 1024));
  for (let i = 0; i < tail.length - 1; i++) {
    if (tail[i] === 0xff && tail[i + 1] === 0xd9) {
      return true;
    }
  }
  return false;
};

// Reads the width and height of a PNG or JPG. Returns null if it cannot.
const getImageSize = (buf, type) => {
  try {
    if (type === 'image/png') {
      if (buf.toString('latin1', 12, 16) !== 'IHDR') {
        return null;
      }
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }

    // JPG: walk through the segments until the frame header is found
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = buf[i + 1];
      if (marker === 0xff) {
        i += 1;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const isFrameHeader =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isFrameHeader) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  } catch (error) {
    return null;
  }
  return null;
};

const reject = (notes) => ({ status: 'REJECTED', notes });

// Checks a saved file. Returns { status: 'VERIFIED' | 'REJECTED', notes }.
const validateDocument = async (filePath, declaredType) => {
  let buf;
  try {
    buf = await fs.promises.readFile(filePath);
  } catch (error) {
    return reject('The file could not be read');
  }

  if (buf.length < MIN_FILE_SIZE) {
    return reject('The file is too small to be a real document');
  }

  const realType = detectType(buf);
  if (!realType) {
    return reject('The file content is not a valid PDF, JPG or PNG');
  }

  if (realType !== declaredType) {
    return reject(
      `The file content is a ${TYPE_NAMES[realType]}, but it was sent as a ${TYPE_NAMES[declaredType]}`
    );
  }

  if (!isComplete(buf, realType)) {
    return reject('The file looks damaged or incomplete');
  }

  if (realType !== 'application/pdf') {
    const size = getImageSize(buf, realType);
    if (!size) {
      return reject('The image could not be read');
    }
    if (size.width < MIN_IMAGE_SIDE || size.height < MIN_IMAGE_SIDE) {
      return reject(
        `The image is too small (${size.width} x ${size.height}). Minimum is ${MIN_IMAGE_SIDE} x ${MIN_IMAGE_SIDE} pixels`
      );
    }
  }

  return { status: 'VERIFIED', notes: 'All checks passed' };
};

module.exports = { validateDocument };