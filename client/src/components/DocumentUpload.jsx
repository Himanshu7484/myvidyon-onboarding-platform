import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

function DocumentUpload({ token, locked, onChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  // Load the required documents and what has been uploaded
  useEffect(() => {
    apiRequest('/documents', { token })
      .then((result) => {
        setData(result);
        if (onChange) onChange(result);
      })
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleFileChange = async (typeKey, event) => {
    const file = event.target.files[0];
    event.target.value = ''; // lets the user choose the same file again later
    if (!file) return;

    // Check the file in the browser first
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only PDF, JPG and PNG files are allowed');
      return;
    }
    if (file.size > MAX_SIZE) {
      setError('File is too large. Maximum size is 5 MB');
      return;
    }

    setError('');
    setBusyKey(typeKey);

    try {
      const formData = new FormData();
      formData.append('type', typeKey);
      formData.append('file', file);

      const result = await apiRequest('/documents', {
        method: 'POST',
        body: formData,
        token,
      });
      setData(result);
      if (onChange) onChange(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  const handleDelete = async (typeKey, documentId) => {
    if (!window.confirm('Delete this document?')) return;

    setError('');
    setBusyKey(typeKey);

    try {
      const result = await apiRequest(`/documents/${documentId}`, {
        method: 'DELETE',
        token,
      });
      setData(result);
      if (onChange) onChange(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  };

  if (!data && error) {
    return <p className="error">{error}</p>;
  }

  if (!data) {
    return <p>Loading documents...</p>;
  }

  if (data.totalCount === 0) {
    return <p>No documents are required for this account.</p>;
  }

  return (
    <div className="documents">
      <p>
                {data.verifiedCount} of {data.totalCount} documents verified
      </p>

      {locked && (
        <p className="doc-note">Documents can no longer be changed.</p>
      )}

      {error && <p className="error">{error}</p>}

      {data.documents.map((item) => {
        const busy = busyKey === item.key;

        return (
          <div key={item.key} className="doc-card">
            <div className="doc-title">{item.label}</div>

              {item.uploaded ? (
              <div className="doc-status">
                <div>
                  {item.document.originalName}{' '}
                  <span
                    className={`doc-badge ${item.document.validationStatus.toLowerCase()}`}
                  >
                    {item.document.validationStatus}
                  </span>
                </div>

                {item.document.validationNotes && (
                  <div
                    className={`doc-notes ${item.document.validationStatus.toLowerCase()}`}
                  >
                    {item.document.validationNotes}
                    {item.document.validationStatus === 'REJECTED' &&
                      '. Choose a new file to replace it.'}
                  </div>
                )}

                {item.document.validationStatus === 'PENDING' && (
                  <div className="doc-notes">
                    This document was not checked. Please upload it again.
                  </div>
                )}
              </div>
            ) : (
              <div className="doc-status">Not uploaded yet</div>
            )}

            {!locked && (
              <div className="doc-actions">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  disabled={busy}
                  onChange={(e) => handleFileChange(item.key, e)}
                />

                {item.uploaded && (
                  <button
                    type="button"
                    className="doc-delete"
                    disabled={busy}
                    onClick={() => handleDelete(item.key, item.document.id)}
                  >
                    Delete
                  </button>
                )}

                {busy && <span className="doc-busy">Please wait...</span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default DocumentUpload;