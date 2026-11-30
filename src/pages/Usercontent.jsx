import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import "../css/Usercontent.css";
import "../css/admin-size-change.css";
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db, storage } from "../config/firebase-config";
import { getAdminInfo } from "../utils/adminInfo";
import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";

import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import userImg from "../images/5.jpg";

const GuidePageIcon = ({ name }) => {
  const paths = {
    home: "M3 10.8 12 3l9 7.8V21h-6v-6H9v6H3z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 3 3.9V21",
    leaf: "M20.8 3.2C11.3 3.4 5 5.2 3.1 11.1c-1.2 3.8 1.5 6.7 5 6.1 5.8-1 9.9-7.9 12.7-14ZM3 21c3.5-5.8 7.7-9.4 13-12",
    crop: "M12 3v18m-8-8h16M5 5l14 14m0-14L5 19",
    activity: "M8 4h8m-7 0V2h6v2m-9 4h10M6 4H4v18h16V4h-2m-8 8h6m-6 4h6",
    chart: "M4 19V5m0 14h17M8 15l4-4 3 2 5-6",
    logout: "M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7",
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={name === "home" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
};

const categoryStyle = (category) => {
  const key = (category || "").toLowerCase();

  if (!category || category === "N/A") {
    return { background: "#f1f5f9", color: "#64748b", border: "1px solid #cbd5e1" };
  }
  if (key.includes("vegetable") || key.includes("gulay")) {
    return {
      background: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
      color: "#15803d",
      border: "1px solid #86efac",
    };
  }
  if (key.includes("fruit") || key.includes("prutas")) {
    return {
      background: "linear-gradient(135deg, #fed7aa 0%, #fdba74 100%)",
      color: "#7c2d12",
      border: "1px solid #fb923c",
    };
  }

  let hue = 0;
  for (const ch of key) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return {
    background: `hsl(${hue} 70% 92%)`,
    color: `hsl(${hue} 55% 28%)`,
    border: `1px solid hsl(${hue} 55% 70%)`,
  };
};

// "Vegetables / Gulay" -> "vegetables-" safe folder name for Storage paths
const toSafeCategory = (category) =>
  (category || "")
    .split("/")[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

// "Vegetables / Gulay" -> "vegetables" so small spelling differences still match
const catKey = (s) => (s || "").split("/")[0].trim().toLowerCase();

export default function UserContent() {
  const [categories, setCategories] = useState([]);
  const [cropNames, setCropNames] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("All");
  const [isCreating, setIsCreating] = useState(false);
  const [posting, setPosting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingContent, setViewingContent] = useState(null);
  const [editingContent, setEditingContent] = useState(null);
  const [contents, setContents] = useState([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const goPrev = () => setCurrentPage((p) => p - 1);
  const goNext = () => setCurrentPage((p) => p + 1);

  const [newContent, setNewContent] = useState({
    title: "",
    category: "",
    cropName: "",
    description: "",
    pdfFile: null,
    imageFile: null,
  });

  const [editContent, setEditContent] = useState({
    title: "",
    category: "",
    cropName: "",
    description: "",
    pdfFile: null,
    imageFile: null,
    pdfURL: "",
    imgURL: "",
  });

  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: userImg,
  });

  const [adminInfo] = useState(storedInfo);

  const rowsPerPage = 10;
  const filtered = contents.filter((c) => {
    const matchesSearch =
      (c.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.cropName || "").toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      sortBy === "All" ||
      (c.category && c.category.toLowerCase() === sortBy.toLowerCase());

    return matchesSearch && matchesCategory;
  });
  const currentRows = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );
  const totalPages = Math.ceil(filtered.length / rowsPerPage);

  // Keep the page in range (e.g. after deleting the last item on the last page)
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  async function fetchLists() {
    try {
      const [typeSnap, nameSnap] = await Promise.all([
        getDocs(collection(db, "crop_type_list")),
        getDocs(collection(db, "crop_name")),
      ]);
      setCategories(
        typeSnap.docs.map((d) => d.data().crop_type_name).filter(Boolean)
      );
      setCropNames(
        nameSnap.docs
          .map((d) => ({ name: d.data().crop_name, typeName: d.data().crop_type_name }))
          .filter((c) => c.name)
      );
    } catch (err) {
      console.error("Error loading crop lists:", err);
    }
  }

  async function fetchContents() {
    try {
      const snap = await getDocs(collection(db, "guide_data"));
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: data.title || "",
          category: data.category || "N/A",
          cropName: data.crop_type || "",
          description: data.description || "",
          pdfURL: data.pdfURL || "",
          imgURL: data.imgURL || "",
          createdAt: data.createdAt?.toMillis?.() || 0,
          date: data.createdAt?.toDate
            ? data.createdAt.toDate().toLocaleDateString()
            : "—",
        };
      });
      // newest first
      items.sort((a, b) => b.createdAt - a.createdAt);
      setContents(items);
    } catch (err) {
      console.error("Error loading guides:", err);
      Swal.fire("Error", "Could not load guides.", "error");
    }
  }

  useEffect(() => {
    fetchLists();
    fetchContents();
  }, []);

  // every category: crop_type_list + any category already used by a guide
  const categoryOptions = useMemo(() => {
    const set = new Set(categories);
    contents.forEach((c) => c.category && c.category !== "N/A" && set.add(c.category));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [categories, contents]);

  // crop types for a category (keeps the current value selectable)
  const cropsForCategory = (category, current) => {
    if (!category) return [];
    const key = catKey(category);
    const set = new Set();
    cropNames.forEach((c) => catKey(c.typeName) === key && set.add(c.name));
    contents.forEach((c) => catKey(c.category) === key && c.cropName && set.add(c.cropName));
    if (current) set.add(current);
    return [...set].sort((a, b) => a.localeCompare(b));
  };

  const withCurrent = (value) =>
    value && !categoryOptions.includes(value) ? [value, ...categoryOptions] : categoryOptions;

  const handleLogoutClick = (e) => {
    e.preventDefault();
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("adminInfo");
    window.location.href = "/";
  };

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  const handleCategoryChange = (e) => {
    const selectedCategory = e.target.value;
    setNewContent((n) => ({
      ...n,
      category: selectedCategory,
      cropName: "",
    }));
  };

  const handleEditCategoryChange = (e) => {
    const selectedCategory = e.target.value;
    setEditContent((n) => ({
      ...n,
      category: selectedCategory,
      cropName: "",
    }));
  };

  const handlePost = async () => {
    const { title, category, cropName, description, pdfFile, imageFile } = newContent;
    if (!title || !category || !cropName || !description || !pdfFile || !imageFile) {
      return Swal.fire(
        "Missing Fields",
        "Please fill out all fields including category.",
        "warning"
      );
    }

    if (posting) return;
    setPosting(true);

    try {
      const safeCategory = toSafeCategory(category);
      const pdfRef = ref(
        storage,
        `guides/pdfs/${safeCategory}/${Date.now()}_${pdfFile.name}`
      );
      const imageRef = ref(
        storage,
        `guides/images/${safeCategory}/${Date.now()}_${imageFile.name}`
      );

      await uploadBytes(pdfRef, pdfFile, { contentType: "application/pdf" });
      await uploadBytes(imageRef, imageFile, { contentType: imageFile.type });

      const pdfURL = await getDownloadURL(pdfRef);
      const imgURL = await getDownloadURL(imageRef);

      const docRef = await addDoc(collection(db, "guide_data"), {
        title,
        category,
        crop_type: cropName,
        description,
        pdfURL,
        imgURL,
        createdAt: serverTimestamp(),
      });
      const newEntry = {
        id: docRef.id,
        title,
        category,
        cropName,
        description,
        date: new Date().toLocaleDateString(),
        pdfURL,
        imgURL,
      };
      setContents((prev) => [newEntry, ...prev]);

      Swal.fire("Posted!", "Guide posted successfully.", "success");

      setIsCreating(false);
      setNewContent({
        title: "",
        category: "",
        cropName: "",
        description: "",
        pdfFile: null,
        imageFile: null,
      });
    } catch (err) {
      console.error("Post failed:", err);
      Swal.fire("Error", "Failed to post guide.", "error");
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (item) => {
    const res = await Swal.fire({
      title: "Are you sure?",
      text: "This cannot be undone.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
    });
    if (!res.isConfirmed) return;

    try {
      await deleteDoc(doc(db, "guide_data", item.id));
      if (item.imgURL) await deleteObject(ref(storage, item.imgURL));
      if (item.pdfURL) await deleteObject(ref(storage, item.pdfURL));
      setContents((prev) => prev.filter((c) => c.id !== item.id));
      Swal.fire("Deleted!", "Content removed.", "success");
    } catch (err) {
      console.error("Delete failed:", err);
      Swal.fire("Error", "Could not delete content.", "error");
    }
  };

  // Edit modal open
  const openEditModal = (content) => {
    setEditingContent(content);
    setEditContent({
      title: content.title,
      category: content.category === "N/A" ? "" : content.category,
      cropName: content.cropName,
      description: content.description,
      pdfFile: null,
      imageFile: null,
      pdfURL: content.pdfURL,
      imgURL: content.imgURL,
    });
  };

  // Edit modal save
  const handleEditSave = async () => {
    const { title, category, cropName, description, pdfFile, imageFile, pdfURL, imgURL } = editContent;
    if (!title || !category || !cropName || !description) {
      return Swal.fire("Missing Fields", "Please fill out all fields.", "warning");
    }

    let updatedPdfURL = pdfURL;
    let updatedImgURL = imgURL;

    try {
      const safeCategory = toSafeCategory(category);

      // If new PDF uploaded, replace old
      if (pdfFile) {
        if (pdfURL) await deleteObject(ref(storage, pdfURL));
        const pdfRef = ref(
          storage,
          `guides/pdfs/${safeCategory}/${Date.now()}_${pdfFile.name}`
        );
        await uploadBytes(pdfRef, pdfFile, { contentType: "application/pdf" });
        updatedPdfURL = await getDownloadURL(pdfRef);
      }
      // If new image uploaded, replace old
      if (imageFile) {
        if (imgURL) await deleteObject(ref(storage, imgURL));
        const imgRef = ref(
          storage,
          `guides/images/${safeCategory}/${Date.now()}_${imageFile.name}`
        );
        await uploadBytes(imgRef, imageFile, { contentType: imageFile.type });
        updatedImgURL = await getDownloadURL(imgRef);
      }

      await updateDoc(doc(db, "guide_data", editingContent.id), {
        title,
        category,
        crop_type: cropName,
        description,
        pdfURL: updatedPdfURL,
        imgURL: updatedImgURL,
      });

      setContents((prev) =>
        prev.map((c) =>
          c.id === editingContent.id
            ? {
                ...c,
                title,
                category,
                cropName,
                description,
                pdfURL: updatedPdfURL,
                imgURL: updatedImgURL,
              }
            : c
        )
      );
      Swal.fire("Updated!", "Content updated successfully.", "success");
      setEditingContent(null);
    } catch (err) {
      console.error("Edit failed:", err);
      Swal.fire("Error", "Could not update content.", "error");
    }
  };

  return (
    <div className="usercontent-admin-container">
      {/* Hamburger Menu Button */}
      <button
        className={`usercontent-menu-toggle ${sidebarOpen ? "hidden" : ""}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label="Toggle menu"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="usercontent-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`usercontent-admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <Link
          className="usercontent-admin-brand"
          to="/dashboard"
          onClick={() => setSidebarOpen(false)}
        >
          <span className="usercontent-admin-brand-mark">
            <GuidePageIcon name="leaf" />
          </span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>
        <button
          className="usercontent-sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          ×
        </button>
        <nav className="usercontent-admin-nav" aria-label="Main navigation">
          <Link to="/dashboard" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="home" /><span>Dashboard</span>
          </Link>
          <Link to="/usermanage" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="users" /><span>Manage Accounts</span>
          </Link>
          <Link className="active" to="/usercontent" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="leaf" /><span>Manage Crop Guides</span>
          </Link>
          <Link to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="crop" /><span>Manage Crop</span>
          </Link>
          <Link to="/logs" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="activity" /><span>Activity Log</span>
          </Link>
          <Link to="/reports" onClick={() => setSidebarOpen(false)}>
            <GuidePageIcon name="chart" /><span>Reports</span>
          </Link>
        </nav>
        <div className="usercontent-admin-sidebar-footer">
          <Link
            className="usercontent-admin-profile"
            to="/adminprofile"
            onClick={() => setSidebarOpen(false)}
          >
            <img src={adminInfo.image || userImg} alt="" />
            <span>
              <strong>{`${adminInfo.name || ""} ${adminInfo.lastName || ""}`.trim() || "Admin"}</strong>
              <small>Administrator</small>
            </span>
          </Link>
          <button
            type="button"
            className="usercontent-admin-logout"
            onClick={(event) => {
              handleLogoutClick(event);
              setSidebarOpen(false);
            }}
          >
            <GuidePageIcon name="logout" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="usercontent-admin-main">
        <div className="usercontent-list-toolbar">
          <header className="usercontent-page-header">
            <div>
              <h1>Manage Crop Guides</h1>
              <p>View and manage Crop Guide in the system</p>
            </div>
          </header>

          <div className="search-create-container">
            <div className="search-sort-wrapper">
              <input
                type="text"
                placeholder="Search for crop..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Search crop guides"
              />
              <select
                className="sort-dropdown"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="All">All Categories</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <button
              className="create-content-btn"
              onClick={() => setIsCreating(true)}
            >
              Create Guide
            </button>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="table-container">
          <table className="usercontent-table desktop-table">
            <thead>
              <tr>
                <th>Crop</th>
                <th>Category</th>
                <th>Crop Type</th>
                <th>Created in</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentRows.map((c) => (
                <tr key={c.id}>
                  <td>{c.title}</td>
                  <td>
                    <span className="category-badge" style={categoryStyle(c.category)}>
                      {c.category || "N/A"}
                    </span>
                  </td>
                  <td>{c.cropName}</td>
                  <td>{c.date}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="view-btn"
                        onClick={() => setViewingContent(c)}
                      >
                        View
                      </button>
                      <button
                        className="delete-btn"
                        style={{ marginRight: "10px" }}
                        onClick={() => handleDelete(c)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile Cards */}
          <div className="mobile-cards">
            {currentRows.map((c) => (
              <div key={c.id} className="content-card">
                <div className="content-card-header">
                  <div className="content-info">
                    <h3 className="content-title-mobile">{c.title}</h3>
                    <span className="category-badge" style={categoryStyle(c.category)}>
                      {c.category || "N/A"}
                    </span>
                  </div>
                </div>

                <div className="content-card-body">
                  <div className="content-detail">
                    <span className="detail-label" style={{ fontWeight: "bolder" }}> Crop Type:</span>
                    <span className="detail-value">{c.cropName}</span>
                  </div>
                  <div className="content-detail">
                    <span className="detail-label" style={{ fontWeight: "bolder" }}> Date Created:</span>
                    <span className="detail-value">{c.date}</span>
                  </div>
                </div>

                <div className="content-card-actions">
                  <button
                    className="view-btn mobile-btn"
                    onClick={() => setViewingContent(c)}
                  >
                    View Details
                  </button>
                  <button
                    className="delete-btn mobile-btn"
                    onClick={() => handleDelete(c)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pagination">
          <span className="pagination-info">
            Showing {filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}–
            {Math.min(currentPage * rowsPerPage, filtered.length)} of {filtered.length}
          </span>
          <div className="pagination-controls">
            <button
              className="pagination-btn"
              onClick={goPrev}
              disabled={currentPage === 1}
              aria-label="Previous page"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                key={page}
                className={`pagination-btn ${currentPage === page ? "active" : ""}`}
                onClick={() => setCurrentPage(page)}
                aria-label={`Page ${page}`}
                aria-current={currentPage === page ? "page" : undefined}
              >
                {page}
              </button>
            ))}
            <button
              className="pagination-btn"
              onClick={goNext}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </div>
      </main>

      {/* View Modal */}
      {viewingContent && (
        <div className="modal-overlay" onClick={() => setViewingContent(null)}>
          <div
            className="modal-box view-content view-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="view-header">
              <div className="view-title">
                <h2>{viewingContent.title}</h2>
                <span className="category-badge" style={categoryStyle(viewingContent.category)}>
                  {viewingContent.category || "N/A"}
                </span>
              </div>
              <div className="view-header-actions">
                <button
                  className="btn edit"
                  onClick={() => {
                    openEditModal(viewingContent);
                    setViewingContent(null);
                  }}
                >
                  Edit
                </button>
                <button
                  className="close-btn"
                  onClick={() => setViewingContent(null)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="view-body">
              <div className="view-details">
                {viewingContent.imgURL && (
                  <img
                    className="view-thumb"
                    src={viewingContent.imgURL}
                    alt={viewingContent.title}
                  />
                )}
                <div className="view-info">
                  <div className="view-meta">
                    <div>
                      <span className="view-label">Crop Type</span>
                      <span>{viewingContent.cropName || "—"}</span>
                    </div>
                    <div>
                      <span className="view-label">Created</span>
                      <span>{viewingContent.date || "—"}</span>
                    </div>
                  </div>
                  <span className="view-label">Description</span>
                  <p className="view-description">{viewingContent.description || "—"}</p>
                </div>
              </div>

              <div className="pdf-display">
                <div className="pdf-display-header">
                  <strong>PDF Guide</strong>
                  {viewingContent.pdfURL && (
                    <a href={viewingContent.pdfURL} target="_blank" rel="noopener noreferrer">
                      Open in new tab ↗
                    </a>
                  )}
                </div>
                {viewingContent.pdfURL ? (
                  <iframe
                    src={`${viewingContent.pdfURL}#view=FitH`}
                    title="PDF Preview"
                  />
                ) : (
                  <p className="pdf-empty">No PDF uploaded for this guide.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingContent && (
        <div className="modal-overlay" onClick={() => setEditingContent(null)}>
          <div className="modal-box edit-modal" onClick={(e) => e.stopPropagation()}>
            <div className="edit-modal-header">
              <h2>Edit Guide</h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => setEditingContent(null)}
              >
                ×
              </button>
            </div>
            <form
              className="create-content-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleEditSave();
              }}
            >
              <label htmlFor="edit-title">Title</label>
              <input
                id="edit-title"
                type="text"
                value={editContent.title}
                onChange={(e) =>
                  setEditContent((n) => ({ ...n, title: e.target.value }))
                }
              />

              <label htmlFor="edit-category">Category</label>
              <select
                id="edit-category"
                value={editContent.category}
                onChange={handleEditCategoryChange}
                style={{ marginBottom: "15px" }}
              >
                <option value="">Select category</option>
                {withCurrent(editContent.category).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <label htmlFor="edit-crop">Crop Type</label>
              <select
                id="edit-crop"
                value={editContent.cropName}
                onChange={(e) =>
                  setEditContent((n) => ({ ...n, cropName: e.target.value }))
                }
                disabled={!editContent.category}
              >
                <option value="">
                  {editContent.category ? "Select crop type" : "Select category first"}
                </option>
                {cropsForCategory(editContent.category, editContent.cropName).map((crop) => (
                  <option key={crop} value={crop}>{crop}</option>
                ))}
              </select>

              <label htmlFor="edit-desc">Description</label>
              <textarea
                id="edit-desc"
                rows="4"
                value={editContent.description}
                onChange={(e) =>
                  setEditContent((n) => ({ ...n, description: e.target.value }))
                }
              />

              <label htmlFor="edit-pdf">Replace PDF</label>
              <input
                id="edit-pdf"
                type="file"
                accept="application/pdf"
                onChange={(e) =>
                  setEditContent((n) => ({ ...n, pdfFile: e.target.files[0] }))
                }
              />
              {editContent.pdfURL && (
                <div className="current-file-info">
                  <strong>Current PDF: </strong>
                  <a
                    href={editContent.pdfURL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View current PDF document
                  </a>
                </div>
              )}

              <label htmlFor="edit-img">Replace Image</label>
              <input
                id="edit-img"
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setEditContent((n) => ({ ...n, imageFile: e.target.files[0] }))
                }
              />
              {editContent.imgURL && (
                <div className="current-image-preview">
                  <strong>Current Image:</strong>
                  <br />
                  <img
                    src={editContent.imgURL}
                    alt="Current guide image"
                  />
                </div>
              )}

              <div className="modal-buttons">
                <button
                  type="button"
                  className="btn cancel"
                  onClick={() => setEditingContent(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn primary"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {isCreating && (
        <div className="modal-overlay" onClick={() => setIsCreating(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>Create Guide</h2>
            <form
              className="create-content-form"
              onSubmit={(e) => {
                e.preventDefault();
                handlePost();
              }}
            >
              <label htmlFor="guide-title">Title</label>
              <input
                id="guide-title"
                type="text"
                placeholder="Enter guide title"
                value={newContent.title}
                onChange={(e) =>
                  setNewContent((n) => ({ ...n, title: e.target.value }))
                }
              />

              <label htmlFor="guide-category">Category</label>
              <select
                id="guide-category"
                value={newContent.category}
                onChange={handleCategoryChange}
                style={{ marginBottom: "15px" }}
              >
                <option value="">Select category</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <label htmlFor="guide-crop">Crop Type</label>
              <select
                id="guide-crop"
                value={newContent.cropName}
                onChange={(e) =>
                  setNewContent((n) => ({ ...n, cropName: e.target.value }))
                }
                disabled={!newContent.category}
              >
                <option value="">
                  {newContent.category ? "Select crop type" : "Select category first"}
                </option>
                {cropsForCategory(newContent.category, newContent.cropName).map((crop) => (
                  <option key={crop} value={crop}>{crop}</option>
                ))}
              </select>

              <label htmlFor="guide-desc">Description</label>
              <textarea
                id="guide-desc"
                rows="4"
                placeholder="Enter description"
                value={newContent.description}
                onChange={(e) =>
                  setNewContent((n) => ({ ...n, description: e.target.value }))
                }
              />

              <label htmlFor="guide-pdf">Upload PDF</label>
              <input
                id="guide-pdf"
                type="file"
                accept="application/pdf"
                onChange={(e) =>
                  setNewContent((n) => ({ ...n, pdfFile: e.target.files[0] }))
                }
              />

              <label htmlFor="guide-img">Upload Image</label>
              <input
                id="guide-img"
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setNewContent((n) => ({ ...n, imageFile: e.target.files[0] }))
                }
              />

              <div className="modal-buttons">
                <button
                  type="button"
                  className="btn cancel"
                  onClick={() => setIsCreating(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn primary"
                  disabled={posting}
                >
                  {posting ? "Posting…" : "Post"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="logout-modal-overlay" onClick={cancelLogout}>
          <div className="logout-modal" onClick={(e) => e.stopPropagation()}>
            <div className="logout-modal-header">
              <div className="logout-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.59L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"
                    fill="#dc3545"
                  />
                </svg>
              </div>
              <h3>Confirm Logout</h3>
              <button className="logout-close-btn" onClick={cancelLogout}>×</button>
            </div>
            <div className="logout-modal-body">
              <p>Are you sure you want to logout from your administrator account?</p>
              <p className="logout-warning">You will need to login again to access the admin panel.</p>
            </div>
            <div className="logout-modal-footer">
              <button className="logout-cancel-btn" onClick={cancelLogout}>
                <span>Cancel</span>
              </button>
              <button className="logout-confirm-btn" onClick={confirmLogout}>
                <span>Yes, Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}