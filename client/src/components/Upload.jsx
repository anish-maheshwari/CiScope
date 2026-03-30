import { useCallback, useState } from 'react';

export default function Upload({ onFileSelect, file, disabled }) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragging(false);
      if (disabled) return;
      const dropped = e.dataTransfer.files[0];
      if (dropped) onFileSelect(dropped);
    },
    [onFileSelect, disabled]
  );

  const handleChange = (e) => {
    const f = e.target.files[0];
    if (f) onFileSelect(f);
    // Reset so the same file can be re-selected
    e.target.value = '';
  };

  const borderColor = dragging
    ? 'var(--accent)'
    : file
    ? 'var(--green)'
    : 'var(--border)';

  const bg = dragging
    ? 'rgba(88,166,255,0.06)'
    : file
    ? 'rgba(63,185,80,0.05)'
    : 'var(--card)';

  return (
    <label
      htmlFor="ci-file-upload"
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      className="block rounded-2xl transition-all duration-200"
      style={{
        background: bg,
        border: `2px dashed ${borderColor}`,
        padding: '2.5rem 2rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <input
        id="ci-file-upload"
        type="file"
        accept=".log,.txt"
        className="hidden"
        onChange={handleChange}
        disabled={disabled}
      />

      <div className="text-center">
        {file ? (
          <>
            <div className="text-4xl mb-2">✅</div>
            <p className="font-semibold" style={{ color: 'var(--green)' }}>
              {file.name}
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              {(file.size / 1024).toFixed(1)} KB · Click to change file
            </p>
          </>
        ) : (
          <>
            <div className="text-4xl mb-2">{dragging ? '📂' : '📋'}</div>
            <p
              className="font-semibold text-base"
              style={{ color: dragging ? 'var(--accent)' : 'var(--text)' }}
            >
              {dragging ? 'Drop your CI log here' : 'Drag & drop your CI log here'}
            </p>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              or click to browse · .log or .txt
            </p>
          </>
        )}
      </div>
    </label>
  );
}
