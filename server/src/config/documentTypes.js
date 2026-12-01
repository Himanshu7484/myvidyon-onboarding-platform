// The documents each type of user must upload.
// `key` is saved in the database, `label` is shown on the screen.
const DOCUMENT_TYPES = {
  STUDENT: [
    { key: 'marksheet', label: 'Previous marksheet' },
    { key: 'id-proof', label: 'ID proof' },
  ],
  INSTITUTION: [
    { key: 'registration-certificate', label: 'Registration certificate' },
    { key: 'authorization-letter', label: 'Authorization letter' },
  ],
  ADMIN: [],
};

const getDocumentTypesForRole = (role) => DOCUMENT_TYPES[role] || [];

module.exports = { getDocumentTypesForRole };