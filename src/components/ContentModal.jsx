import React, { useState } from "react";

export default function ContentModal({ content, onClose, onUpdate, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ ...content });

  const handleEdit = () => {
    if (isEditing) {
      const confirmed = window.confirm("Save changes?");
      if (confirmed) {
        onUpdate(formData);
        setIsEditing(false);
        onClose(); // ✅ Automatically close after saving
      }
    } else {
      setIsEditing(true);
    }
  };
  

  const handleDelete = () => {
    const confirmed = window.confirm(`Are you sure you want to delete "${content.Name}"?`);
    if (confirmed) {
      onDelete(content);
      onClose();
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, image: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-box">
        <img
          src={formData.image}
          alt={formData.Name}
          className="modal-image"
        />

        {isEditing ? (
          <>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="modal-input-file"
            />
            <input
              type="text"
              value={formData.Name}
              onChange={(e) =>
                setFormData({ ...formData, Name: e.target.value })
              }
              placeholder="Title"
              className="modal-input"
            />
            <textarea
              value={formData.description || ""}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Description"
              className="modal-textarea"
            />
          </>
        ) : (
          <>
            <h2 className="modal-title">{formData.Name}</h2>
            <p className="modal-description">
              {formData.description || "No description."}
            </p>
          </>
        )}

        <div className="modal-buttons">
          <button className="modal-btn primary" onClick={handleEdit}>
            {isEditing ? "Save" : "Edit"}
          </button>
          <button className="modal-btn danger" onClick={handleDelete}>
            Delete
          </button>
          <button className="modal-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
