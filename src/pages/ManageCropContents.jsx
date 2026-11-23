import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import userImg from "../images/5.jpg";
import "../css/managecropcontents.css";
import { db } from "../config/firebase-config";
import "../css/admin-size-change.css"; 

import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getAdminInfo } from "../utils/adminInfo";

const PLACEHOLDER_IMAGE =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
            <rect width="200" height="200" fill="#e8f0e2"/>
            <path d="M100 55c-28 2-45 14-48 38-2 16 12 26 26 22 20-5 34-30 22-60Z" fill="#9bbf84"/>
            <text x="100" y="160" font-family="Arial" font-size="16" text-anchor="middle" fill="#316109">No image</text>
        </svg>`
    );

const CropPageIcon = ({ name }) => {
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

export default function ManageCropContents() {
    const storedInfo = getAdminInfo({
        name: "Sofia",
        lastName: "Paraan",
        image: userImg,
    });
    

    const [crops, setCrops] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [editId, setEditId] = useState(null);
    const [form, setForm] = useState({
        name: "",
        image: "",
        description: "",
        fertilizerType: "Organic",
        fertilizerAmount: "",
    });
    const [imageFile, setImageFile] = useState(null);

    // For delete confirmation modal
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deleteId, setDeleteId] = useState(null);

    // For logout confirmation modal
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // PAGINATION STATES
    const [currentPage, setCurrentPage] = useState(1);
    const cropsPerPage = 7;
    const [adminInfo] = useState(storedInfo);

    // SEARCH STATE
    const [searchTerm, setSearchTerm] = useState("");

    const cropsCollection = collection(db, "crops");
    const storage = getStorage();

    const fetchCrops = async () => {
        const data = await getDocs(cropsCollection);
        setCrops(data.docs.map((doc) => ({ ...doc.data(), id: doc.id })));
    };

    useEffect(() => {
        fetchCrops();
    }, []);

const handleSave = async (e) => {
    e.preventDefault();
    try {
     
        let imageUrl = PLACEHOLDER_IMAGE;
        if (form.image && !form.image.startsWith("blob:")) {
            imageUrl = form.image;
        }

        if (imageFile) {
            try {
                const safeName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
                const storageRef = ref(storage, `crops/${Date.now()}_${safeName}`);
                await uploadBytes(storageRef, imageFile);
                imageUrl = await getDownloadURL(storageRef);
            } catch (uploadErr) {
                console.warn("Image upload failed, using placeholder:", uploadErr);
            }
        }

        const cropData = { ...form, image: imageUrl };

        if (editId) {
            await updateDoc(doc(db, "crops", editId), cropData);
        } else {
            await addDoc(cropsCollection, cropData);
        }

        setShowForm(false);
        setEditId(null);
        setForm({
            name: "",
            image: "",
            description: "",
            fertilizerType: "Organic",
            fertilizerAmount: "",
        });
        setImageFile(null);
        fetchCrops();
    } catch (err) {
        alert("Error: " + err.message);
    }
};

    const handleEdit = (crop) => {
        setForm(crop);
        setEditId(crop.id);
        setShowForm(true);
        setImageFile(null);
    };

    const handleDelete = (id) => {
        setDeleteId(id);
        setShowDeleteModal(true);
    };

    const confirmDelete = async () => {
        try {
            const cropDoc = doc(db, "crops", deleteId);
            await deleteDoc(cropDoc);
            setShowDeleteModal(false);
            setDeleteId(null);
            fetchCrops();
        } catch (err) {
            alert("Error: " + err.message);
        }
    };

    const cancelDelete = () => {
        setShowDeleteModal(false);
        setDeleteId(null);
    };

    // Handle Logout Click
    const handleLogoutClick = (e) => {
        e.preventDefault();
        setShowLogoutModal(true);
    };

    // Confirm Logout
    const confirmLogout = () => {
        localStorage.removeItem("adminInfo");
        window.location.href = "/";
    };

    // Cancel Logout
    const cancelLogout = () => {
        setShowLogoutModal(false);
    };

    // Handle Image Upload (preview + file)
    const handleImage = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImageFile(file);
            setForm((f) => ({
                ...f,
                image: URL.createObjectURL(file),
            }));
        }
    };

    // SEARCH + PAGINATION LOGIC
    const filteredCrops = crops.filter(
        (crop) =>
            (crop.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
            (crop.description || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
    const indexOfLastCrop = currentPage * cropsPerPage;
    const indexOfFirstCrop = indexOfLastCrop - cropsPerPage;
    const currentCrops = filteredCrops.slice(indexOfFirstCrop, indexOfLastCrop);
    const totalPages = Math.ceil(filteredCrops.length / cropsPerPage);

    const goToPage = (page) => {
        if (page < 1 || page > totalPages) return;
        setCurrentPage(page);
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    return (
        <div className="managecrop-admin-container">
            {/* Hamburger Menu Button */}
            <button
                className={`managecrop-menu-toggle ${sidebarOpen ? "hidden" : ""}`}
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
                    className="managecrop-sidebar-overlay"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={`managecrop-admin-sidebar ${sidebarOpen ? "open" : ""}`}>
                <Link
                    className="managecrop-admin-brand"
                    to="/dashboard"
                    onClick={() => setSidebarOpen(false)}
                >
                    <span className="managecrop-admin-brand-mark">
                        <CropPageIcon name="leaf" />
                    </span>
                    <span>
                        <strong>CropsGuide</strong>
                        <small>Admin Portal</small>
                    </span>
                </Link>
                <button
                    className="managecrop-sidebar-close"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close menu"
                >
                    ×
                </button>
                <nav className="managecrop-admin-nav" aria-label="Main navigation">
                    <Link to="/dashboard" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="home" /><span>Dashboard</span>
                    </Link>
                    <Link to="/usermanage" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="users" /><span>Manage Accounts</span>
                    </Link>
                    <Link to="/usercontent" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="leaf" /><span>Manage Crop Guides</span>
                    </Link>
                    <Link className="active" to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="crop" /><span>Manage Crop</span>
                    </Link>
                    <Link to="/logs" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="activity" /><span>Activity Log</span>
                    </Link>
                    <Link to="/reports" onClick={() => setSidebarOpen(false)}>
                        <CropPageIcon name="chart" /><span>Reports</span>
                    </Link>
                </nav>
                <div className="managecrop-admin-sidebar-footer">
                    <Link
    className="managecrop-admin-profile"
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
                        className="managecrop-admin-logout"
                        onClick={(event) => {
                            handleLogoutClick(event);
                            setSidebarOpen(false);
                        }}
                    >
                        <CropPageIcon name="logout" /><span>Logout</span>
                    </button>
                </div>
            </aside>
            {/* Main Content */}
            <main className="managecrop-admin-main">
                <div className="managecrop-list-toolbar">
                    <header className="managecrop-page-header">
                        <h1>Manage Crop</h1>
                        <p>View and manage Crops in the system</p>
                    </header>
                    <div className="managecrop-tools">
                        <input
                            type="text"
                            placeholder="Search for crop..."
                            value={searchTerm}
                            onChange={e => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                            aria-label="Search crops"
                        />
                        <button
                            className="managecrop-add-btn"
                            onClick={() => {
                                setShowForm(true);
                                setEditId(null);
                                setForm({
                                    name: "",
                                    image: "",
                                    description: "",
                                    fertilizerType: "Organic",
                                    fertilizerAmount: "",
                                });
                                setImageFile(null);
                            }}
                        >
                            Add Crop
                        </button>
                    </div>
                </div>
                {/* Desktop Table */}
                <div className="table-container">
                    <table className="usercontent-table desktop-table">
                        <thead>
                            <tr>
                                <th>Image</th>
                                <th>Name</th>
                                <th>Description</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentCrops.map((crop) => (
                                <tr key={crop.id}>
                                    <td className="managecrop-image-cell">
                                        {crop.image ? (
                                            <img src={crop.image} alt={crop.name} />
                                        ) : (
                                            <span className="managecrop-no-image">No image</span>
                                        )}
                                    </td>
                                    <td className="managecrop-name-cell">{crop.name}</td>
                                    <td className="managecrop-description-cell">{crop.description}</td>
                                    <td>
                                        <div className="managecrop-row-actions">
                                            <button
                                                className="managecrop-edit-btn"
                                                onClick={() => handleEdit(crop)}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                className="managecrop-delete-btn"
                                                onClick={() => handleDelete(crop.id)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {currentCrops.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="managecrop-empty-cell">
                                        No crops found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>

                    {/* Mobile Cards */}
                    <div className="mobile-cards">
                        {currentCrops.map((crop) => (
                            <div key={crop.id} className="crop-card">
                                <div className="crop-card-header">
                                    <div className="crop-info">
                                        <h3 className="crop-name-mobile">{crop.name}</h3>
                                        <div className="crop-image-container">
                                            {crop.image ? (
                                                <img 
                                                    src={crop.image} 
                                                    alt={crop.name} 
                                                    className="crop-image-mobile"
                                                />
                                            ) : (
                                                <div className="no-image-placeholder">No Image</div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="crop-card-body">
                                    <div className="crop-detail">
                                        <span className="detail-label">Description:</span>
                                        <span className="detail-value">{crop.description}</span>
                                    </div>
                                    <div className="crop-detail">
                                        <span className="detail-label">Fertilizer Type:</span>
                                        <span className="detail-value">{crop.fertilizerType}</span>
                                    </div>
                                    <div className="crop-detail">
                                        <span className="detail-label">Fertilizer Amount:</span>
                                        <span className="detail-value">{crop.fertilizerAmount}</span>
                                    </div>
                                </div>

                                <div className="crop-card-actions">
                                    <button
                                        className="edit-btn mobile-btn"
                                        onClick={() => handleEdit(crop)}
                                    >
                                        Edit Crop
                                    </button>
                                    <button
                                        className="delete-btn mobile-btn"
                                        onClick={() => handleDelete(crop.id)}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                        {currentCrops.length === 0 && (
                            <div className="no-crops-message">
                                <p>No crops found.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* PAGINATION CONTROLS */}
                <div className="managecrop-pagination">
                    <span className="managecrop-pagination-info">
                        Showing {filteredCrops.length === 0 ? 0 : indexOfFirstCrop + 1}–
                        {Math.min(indexOfLastCrop, filteredCrops.length)} of {filteredCrops.length}
                    </span>
                    <div className="managecrop-pagination-controls">
                    <button
                        className="pagination-btn"
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        aria-label="Previous page"
                    >
                        ‹
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                        <button
                            key={page}
                            className={`pagination-btn ${currentPage === page ? "active" : ""}`}
                            onClick={() => goToPage(page)}
                            aria-label={`Page ${page}`}
                            aria-current={currentPage === page ? "page" : undefined}
                        >
                            {page}
                        </button>
                    ))}
                    <button
                        className="pagination-btn"
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={currentPage === totalPages || totalPages === 0}
                        aria-label="Next page"
                    >
                        ›
                    </button>
                    </div>
                </div>

                {/* Add/Edit Form Modal */}
                {showForm && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(0,0,0,0.25)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 9999,
                        }}
                        onClick={() => {
                            setShowForm(false);
                            setImageFile(null);
                        }}
                    >
                        <form
                            style={{
                                background: "#fff",
                                borderRadius: 12,
                                padding: 32,
                                minWidth: 340,
                                boxShadow: "0 8px 32px rgba(49,97,9,0.15)",
                                position: "relative",
                                display: "flex",
                                flexDirection: "column",
                                gap: 14,
                            }}
                            onClick={e => e.stopPropagation()}
                            onSubmit={handleSave}
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    setShowForm(false);
                                    setImageFile(null);
                                }}
                                style={{
                                    position: "absolute",
                                    top: 12,
                                    right: 16,
                                    background: "#316109",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: "50%",
                                    width: 28,
                                    height: 28,
                                    fontSize: 18,
                                    cursor: "pointer",
                                }}
                            >
                                ×
                            </button>
                            <h2 style={{ color: "#316109", marginBottom: 10 }}>
                                {editId ? "Edit Crop" : "Add Crop"}
                            </h2>
                            <label>
                                Crop Name:
                                <input
                                    type="text"
                                    required
                                    value={form.name}
                                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                                    style={{ padding: 8, borderRadius: 6, border: "1px solid #b0c8a4", width: "100%" }}
                                />
                            </label>
                            <label>
                                Image:
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImage}
                                    style={{ marginTop: 4 }}
                                />
                                {form.image && (
                                    <img src={form.image} alt="preview" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 8, marginTop: 8 }} />
                                )}
                            </label>
                            <label>
                                Description:
                                <textarea
                                    required
                                    rows={3}
                                    value={form.description}
                                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                                    style={{ padding: 8, borderRadius: 6, border: "1px solid #b0c8a4", width: "100%" }}
                                />
                            </label>
                            <label>
                                Fertilizer Type:
                                <select
                                    value={form.fertilizerType}
                                    onChange={e => setForm(f => ({ ...f, fertilizerType: e.target.value }))}
                                    style={{ padding: 8, borderRadius: 6, border: "1px solid #b0c8a4", width: "100%" }}
                                >
                                    <option value="Organic">Organic</option>
                                    <option value="Inorganic">Inorganic</option>
                                </select>
                            </label>
                            <label>
                                Fertilizer Amount:
                                <input
                                    type="number"
                                    min="0"
                                    required
                                    value={form.fertilizerAmount}
                                    onChange={e => setForm(f => ({ ...f, fertilizerAmount: e.target.value }))}
                                    style={{ padding: 8, borderRadius: 6, border: "1px solid #b0c8a4", width: "100%" }}
                                />
                            </label>
                            <button
                                type="submit"
                                style={{
                                    background: "#316109",
                                    color: "#fff",
                                    border: "none",
                                    borderRadius: "6px",
                                    padding: "10px 0",
                                    fontWeight: 600,
                                    fontSize: 16,
                                    marginTop: 10,
                                    cursor: "pointer",
                                }}
                            >
                                {editId ? "Save Changes" : "Add Crop"}
                            </button>
                        </form>
                    </div>
                )}

                {/* Delete Confirmation Modal */}
                {showDeleteModal && (
                    <div
                        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(0,0,0,0.25)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 10000,
                        }}
                        onClick={cancelDelete}
                    >
                        <div
                            style={{
                                background: "#fff",
                                borderRadius: 12,
                                padding: 32,
                                minWidth: 320,
                                boxShadow: "0 8px 32px rgba(49,97,9,0.15)",
                                position: "relative",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: 18,
                            }}
                            onClick={e => e.stopPropagation()}
                        >
                            <h2 style={{ color: "#d32f2f", margin: 0 }}>Delete Crop</h2>
                            <p style={{ color: "#444", fontSize: 16, textAlign: "center" }}>
                                Are you sure you want to delete this crop?
                            </p>
                            <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
                                <button
                                    onClick={confirmDelete}
                                    style={{
                                        background: "#d32f2f",
                                        color: "#fff",
                                        border: "none",
                                        borderRadius: "6px",
                                        padding: "8px 24px",
                                        fontWeight: 600,
                                        fontSize: 15,
                                        cursor: "pointer",
                                    }}
                                >
                                    Delete
                                </button>
                                <button
                                    onClick={cancelDelete}
                                    style={{
                                        background: "#eee",
                                        color: "#316109",
                                        border: "none",
                                        borderRadius: "6px",
                                        padding: "8px 24px",
                                        fontWeight: 600,
                                        fontSize: 15,
                                        cursor: "pointer",
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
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
            </main>
        </div>
        
    );
}