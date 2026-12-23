// components/Toast.jsx
export default function Toast({ msg, type = 'success' }) {
  const icon = type === 'error' ? '⚠️' : '✅'
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div className={`toast ${type}`}>
        <span className="toast-icon">{icon}</span>
        {msg}
      </div>
    </div>
  )
}