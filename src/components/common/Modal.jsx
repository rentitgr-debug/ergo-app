import { useEffect } from "react";


function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="overlay no-print" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="x" onClick={onClose}>
            ×
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export default Modal;
