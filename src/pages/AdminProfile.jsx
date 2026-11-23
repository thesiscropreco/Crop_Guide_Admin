import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import defaultImg from "../images/gr.png";
import "../css/AdminProfile.css";

const DashboardIcon = ({ name }) => {
  const paths = {
    home: "M3 10.8 12 3l9 7.8V21h-6v-6H9v6H3z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 3 3.9V21",
    leaf: "M20.8 3.2C11.3 3.4 5 5.2 3.1 11.1c-1.2 3.8 1.5 6.7 5 6.1 5.8-1 9.9-7.9 12.7-14ZM3 21c3.5-5.8 7.7-9.4 13-12",
    activity: "M8 4h8m-7 0V2h6v2m-9 4h10M6 4H4v18h16V4h-2m-8 8h6m-6 4h6",
    crop: "M12 3v18m-8-8h16M5 5l14 14m0-14L5 19",
    chart: "M4 19V5m0 14h17M8 15l4-4 3 2 5-6",
    pencil: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z",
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

// Static admin details
const ADMIN_DEFAULTS = {
  firstName: "Admin",
  lastName: "Farmer",
  email: "thesiscropreco@gmail.com",
  mobile: "",
  location: "",
  image: "",
};

const PROFILE_KEY = "adminProfile";

const loadProfile = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
    // name and email always stay static
    return { ...ADMIN_DEFAULTS, ...(saved || {}), firstName: ADMIN_DEFAULTS.firstName, lastName: ADMIN_DEFAULTS.lastName, email: ADMIN_DEFAULTS.email };
  } catch {
    return ADMIN_DEFAULTS;
  }
};

// Shrinks the chosen photo so it stays small in localStorage.
const resizeImage = (file, size = 256) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const side = Math.min(img.width, img.height);
        canvas
          .getContext("2d")
          .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

export default function AdminProfile() {
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  const [profile, setProfile] = useState(loadProfile); 
  const [form, setForm] = useState(() => {
    const p = loadProfile();
    return { mobile: p.mobile, location: p.location };
  });
  const [editableImage, setEditableImage] = useState(() => loadProfile().image || defaultImg);
  const [mobileError, setMobileError] = useState("");
  const [notice, setNotice] = useState(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const showNotice = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  // Keep the sidebar on the other admin pages in sync with these details.
  const syncAdminInfo = (p) => {
    localStorage.setItem(
      "adminInfo",
      JSON.stringify({
        name: p.firstName,
        lastName: p.lastName,
        email: p.email,
        phone: p.mobile,
        image: p.image || defaultImg,
      })
    );
  };

  useEffect(() => {
    syncAdminInfo(profile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const savedImage = profile.image || defaultImg;
  const hasChanges =
    form.mobile !== profile.mobile ||
    form.location !== profile.location ||
    editableImage !== savedImage;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === "mobile") setMobileError("");
  };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      setEditableImage(await resizeImage(file));
    } catch {
      showNotice("error", "That image could not be read. Try a different file.");
    }
  };

  const handleResetChanges = () => {
    setForm({ mobile: profile.mobile, location: profile.location });
    setEditableImage(savedImage);
    setMobileError("");
  };

  const handleSaveChanges = () => {
    if (form.mobile && !/^09\d{9}$/.test(form.mobile.trim())) {
      setMobileError("Enter an 11-digit mobile number starting with 09.");
      return;
    }
    setShowSaveModal(true);
  };

  const handleConfirmSave = () => {
    const next = {
      ...profile,
      mobile: form.mobile.trim(),
      location: form.location.trim(),
      image: editableImage === defaultImg ? "" : editableImage,
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    syncAdminInfo(next);
    setProfile(next);
    setShowSaveModal(false);
    showNotice("success", "Your profile was saved.");
  };

  const handleConfirmDelete = () => {
    setEditableImage(defaultImg);
    setShowDeleteModal(false);
  };

  const handleLogoutClick = (e) => {
    e.preventDefault();
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("adminInfo");
    localStorage.removeItem(PROFILE_KEY);
    navigate("/");
  };

  const fullName = `${profile.firstName} ${profile.lastName}`;

  return (
    <div className="adminprofile-container">
      {/* Hamburger Menu */}
      <button
        className={`hamburger-menu ${sidebarOpen ? "hidden" : ""}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label="Toggle menu"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)}></div>
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <button
          className="sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          ×
        </button>
        <Link className="dashboard-brand" to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <span className="dashboard-brand-mark"><DashboardIcon name="leaf" /></span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <Link className="dashboard-nav-item" to="/dashboard" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="home" /><span>Dashboard</span>
          </Link>
          <Link className="dashboard-nav-item" to="/usermanage" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="users" /><span>Manage Accounts</span>
          </Link>
          <Link className="dashboard-nav-item" to="/usercontent" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="leaf" /><span>Manage Crop Guides</span>
          </Link>
          <Link className="dashboard-nav-item" to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="crop" /><span>Manage Crop</span>
          </Link>
          <Link className="dashboard-nav-item" to="/logs" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="activity" /><span>Activity Log</span>
          </Link>
          <Link className="dashboard-nav-item" to="/reports" onClick={() => setSidebarOpen(false)}>
            <DashboardIcon name="chart" /><span>Reports</span>
          </Link>
        </nav>
        <div className="dashboard-sidebar-footer">
          <Link
            className="dashboard-admin active"
            to="/adminprofile"
            onClick={() => setSidebarOpen(false)}
          >
            <img src={savedImage} alt="" />
            <span>
              <strong>{fullName}</strong>
              <small>Administrator</small>
            </span>
          </Link>
          <button
            type="button"
            className="dashboard-logout"
            onClick={(event) => {
              handleLogoutClick(event);
              setSidebarOpen(false);
            }}
          >
            <DashboardIcon name="logout" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="adminprofile-main">
        <header className="adminprofile-welcome">
          <h1>Admin Profile</h1>
          <p>View and update your account details.</p>
        </header>

        {notice && (
          <div className={`ap-notice ${notice.type}`} role="status">
            {notice.text}
          </div>
        )}

        {/* Identity card */}
        <section className="ap-identity" aria-label="Profile summary">
          <div className="ap-avatar">
            <img src={editableImage} alt="Admin" />
            <button
              type="button"
              className="ap-avatar-edit"
              title="Change picture"
              aria-label="Change picture"
              onClick={() => fileInputRef.current.click()}
            >
              <DashboardIcon name="pencil" />
            </button>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              style={{ display: "none" }}
              onChange={handleImageChange}
            />
          </div>

          <div className="ap-identity-text">
            <h2>{fullName}</h2>
            <p>{profile.email}</p>
            <div className="ap-identity-tags">
              <span className="ap-tag">Administrator</span>
              {profile.location && <span className="ap-tag">{profile.location}</span>}
            </div>
          </div>

          <button
            type="button"
            className="ap-btn ap-btn-danger-soft"
            onClick={() => setShowDeleteModal(true)}
            disabled={editableImage === defaultImg}
          >
            Remove picture
          </button>
        </section>

        <div className="ap-grid">
          {/* Details */}
          <section className="ap-card" aria-labelledby="ap-personal-title">
            <h2 id="ap-personal-title">Personal details</h2>
            <div className="ap-fields">
              <div className="ap-field">
                <label htmlFor="ap-firstName">First name</label>
                <input id="ap-firstName" type="text" value={profile.firstName} readOnly />
              </div>
              <div className="ap-field">
                <label htmlFor="ap-lastName">Last name</label>
                <input id="ap-lastName" type="text" value={profile.lastName} readOnly />
              </div>
              <div className="ap-field">
                <label htmlFor="ap-email">Email address</label>
                <input id="ap-email" type="email" value={profile.email} readOnly />
              </div>
              <div className="ap-field">
                <label htmlFor="ap-mobile">Mobile number</label>
                <input
                  id="ap-mobile"
                  type="tel"
                  name="mobile"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="09XXXXXXXXX"
                  value={form.mobile}
                  onChange={handleInputChange}
                  aria-invalid={!!mobileError}
                />
                {mobileError && <span className="ap-field-error">{mobileError}</span>}
              </div>
              <div className="ap-field">
                <label htmlFor="ap-location">Location</label>
                <input
                  id="ap-location"
                  type="text"
                  name="location"
                  placeholder="Municipality"
                  value={form.location}
                  onChange={handleInputChange}
                />
              </div>
            </div>

            <div className="ap-actions">
              <button
                type="button"
                className="ap-btn ap-btn-primary"
                onClick={handleSaveChanges}
                disabled={!hasChanges}
              >
                Save changes
              </button>
              <button
                type="button"
                className="ap-btn ap-btn-ghost"
                onClick={handleResetChanges}
                disabled={!hasChanges}
              >
                Discard changes
              </button>
            </div>
          </section>

          {/* Account info */}
          <section className="ap-card" aria-labelledby="ap-account-title">
            <h2 id="ap-account-title">Account information</h2>
            <dl className="ap-info-list">
              <div>
                <dt>Email address</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>Administrator</dd>
              </div>
            </dl>
            
          </section>
        </div>
      </main>

      {/* Save Changes Modal */}
      {showSaveModal && (
        <div className="ap-modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="ap-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Save changes?</h3>
            <p>Your updated details will replace the current ones.</p>
            <div className="ap-modal-actions">
              <button className="ap-btn ap-btn-ghost" onClick={() => setShowSaveModal(false)}>
                Cancel
              </button>
              <button className="ap-btn ap-btn-primary" onClick={handleConfirmSave}>
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Picture Modal */}
      {showDeleteModal && (
        <div className="ap-modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="ap-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Remove profile picture?</h3>
            <p>The default picture will be used until you save. You can still discard this change.</p>
            <div className="ap-modal-actions">
              <button className="ap-btn ap-btn-ghost" onClick={() => setShowDeleteModal(false)}>
                Cancel
              </button>
              <button className="ap-btn ap-btn-danger" onClick={handleConfirmDelete}>
                Remove picture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="logout-modal-overlay" onClick={() => setShowLogoutModal(false)}>
          <div className="logout-modal" onClick={(e) => e.stopPropagation()}>
            <div className="logout-modal-header">
              <div className="logout-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.59L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"
                    fill="#9c6256"
                  />
                </svg>
              </div>
              <h3>Confirm Logout</h3>
              <button className="logout-close-btn" onClick={() => setShowLogoutModal(false)}>×</button>
            </div>
            <div className="logout-modal-body">
              <p>Are you sure you want to logout from your administrator account?</p>
              <p className="logout-warning">You will need to login again to access the admin panel.</p>
            </div>
            <div className="logout-modal-footer">
              <button className="logout-cancel-btn" onClick={() => setShowLogoutModal(false)}>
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
