import React, { useState, useEffect, useRef } from "react";
import "../css/Usermanage.css";
import "../css/DocumentModal.css";
import emailjs from "emailjs-com";
import adminImg from "../images/14.png";
import { Link } from "react-router-dom";
import { getAdminInfo } from "../utils/adminInfo";
import {
  collection,
  updateDoc,
  doc,
  serverTimestamp,
  addDoc,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../config/firebase-config";
import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

const UserManageIcon = ({ name }) => {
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

const getProofUrl = (user) =>
  user.documentationURL ||
  user.proofPhotoURL ||
  user.proofImageURL ||
  user.proofPhoto ||
  user.proofImage ||
  user.photoProof ||
  user.idPhotoURL ||
  user.proofURL ||
  "";

export default function UserManage() {
  const [users, setUsers] = useState([]);
  const [usersError, setUsersError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [docsModalUser, setDocsModalUser] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [actionModalUser, setActionModalUser] = useState(null); // for accept/disable
  const [actionType, setActionType] = useState(""); // "accept" or "disable"
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [showNotif, setShowNotif] = useState(false);
  const [notifUser, setNotifUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showDenialModal, setShowDenialModal] = useState(false);
  const [denialUser, setDenialUser] = useState(null);
  const [selectedDenialReason, setSelectedDenialReason] = useState("");
  const notifTimeout = useRef(null);
  const rowsPerPage = 7;

  const denialReasons = [
    "Document image quality is insufficient for verification",
    "Personal information provided does not match identification documents",
    "Documents appear to be altered, damaged, or illegible",
    "Duplicate application detected for the same individual",
    "Other regulatory or compliance issues identified"
  ];
  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: adminImg,
    email: "",
  });

    const [adminInfo] = useState(storedInfo);


  useEffect(() => {
    let firstLoad = true;
    let lastUserIds = [];
    const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const userArr = snap.docs.map((d) => ({
          uid: d.id,
          ...d.data(),
        }));
        setUsers(userArr);
        setUsersError("");

        if (!firstLoad) {
          const newUsers = userArr.filter(
            (u) => !lastUserIds.includes(u.uid)
          );
          if (newUsers.length > 0) {
            setNotifUser(newUsers[0]);
            setShowNotif(true);
            if (notifTimeout.current) clearTimeout(notifTimeout.current);
            notifTimeout.current = setTimeout(() => setShowNotif(false), 5000);
          }
        }
        lastUserIds = userArr.map((u) => u.uid);
        firstLoad = false;
      },
      (error) => {
        console.error("Failed to load Manage Accounts users:", error);
        setUsersError(error.message);
        setUsers([]);
      }
    );
    return () => {
      unsub();
      if (notifTimeout.current) clearTimeout(notifTimeout.current);
    };
  }, []);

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

  const sendEmailNotification = (user, status) => {
emailjs.send(
  "service_ty4db5c", 
  "template_ntjtnxj", 
  {
    to_name: user.firstName,
    to_email: user.email,
    title: "Farmtech Account Update",
    status_message:
      status === "Verified" 
        ? "✅ Your Farmtech account has been verified. You may now log in and use the system."
        : "❌ Your Farmtech account has been denied. Please contact support for assistance. ",
  },
  "asQ4Ts-WI69SGysLa"  
);
};

  // Filter + paginate
 const normalizeLocation = (value) => (value || "").trim().toLowerCase();

const filtered = users.filter((u) => {
  const matchesSearch = `${u.firstName || ""} ${u.lastName || ""} ${u.email || ""} ${u.mobile || ""}`
    .toLowerCase()
    .includes(searchTerm.toLowerCase());
  const matchesLocation =
    selectedLocation === "All" ||
    normalizeLocation(u.location) === normalizeLocation(selectedLocation);
  const matchesStatus =
    selectedStatus === "All" ||
    (u.status || "Pending").toLowerCase() === selectedStatus.toLowerCase();
  return matchesSearch && matchesLocation && matchesStatus;
});
const locationMap = new Map();
users.forEach((user) => {
  const raw = (user.location || "").trim();
  if (raw && !locationMap.has(raw.toLowerCase())) {
    locationMap.set(raw.toLowerCase(), raw);
  }
});
  const locations = [
    "All",
    ...new Set(
      users
        .map((user) => (user.location || "").trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
    ),
  ];
  const totalPages = Math.ceil(filtered.length / rowsPerPage);
  const pageSlice = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );
  const firstResult = filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
  const lastResult = Math.min(currentPage * rowsPerPage, filtered.length);
  const firstPageNumber = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const pageNumbers = Array.from(
    { length: Math.min(totalPages, 5) },
    (_, index) => firstPageNumber + index
  );

  

const handleAccept = async (user) => {
  await updateDoc(doc(db, "users", user.uid), { status: "Verified" });
  await addDoc(collection(db, "farmer_log"), {
    userId: user.uid,
    activity: "Account accepted by admin after denial",
    date: serverTimestamp(),
    verifiedByAdminName: storedInfo.name,
    verifiedByAdminEmail: storedInfo.email || "",
  });

  sendEmailNotification(user, "Verified");

  Swal.fire({
    icon: "success",
    title: "Accepted",
    text: `${user.firstName}'s account is now Verified.`,
  });

  setUsers((us) =>
    us.map((u) => (u.uid === user.uid ? { ...u, status: "Verified" } : u))
  );
  setActionModalUser(null);
  setActionType("");
};

  

 const handleDisable = async (user) => {
  await updateDoc(doc(db, "users", user.uid), { status: "Denied" });
  await addDoc(collection(db, "farmer_log"), {
    userId: user.uid,
    activity: "Account disabled by admin",
    date: serverTimestamp(),
    verifiedByAdminName: storedInfo.name,
    verifiedByAdminEmail: storedInfo.email || "",
  });

  sendEmailNotification(user, "Denied");

  Swal.fire({
    icon: "info",
    title: "Disabled",
    text: `${user.firstName}'s account is now Disabled.`,
  });

  setUsers((us) =>
    us.map((u) => (u.uid === user.uid ? { ...u, status: "Denied" } : u))
  );
  setActionModalUser(null);
  setActionType("");
};


const handleVerify = async (user) => {
  const { isConfirmed } = await Swal.fire({
    icon: "question",
    title: `Verify ${user.firstName}?`,
    text: "This will mark their account as Verified.",
    showCancelButton: true,
    confirmButtonText: "Yes, verify",
  });
  if (!isConfirmed) return;

  await updateDoc(doc(db, "users", user.uid), { status: "Verified" });
  await addDoc(collection(db, "farmer_log"), {
    userId: user.uid,
    activity: "Account verified by admin",
    date: serverTimestamp(),
    verifiedByAdminName: storedInfo.name,
    verifiedByAdminEmail: storedInfo.email || "",
  });

  sendEmailNotification(user, "Verified");

  Swal.fire({
    icon: "success",
    title: "Verified",
    text: `${user.firstName}'s account is now Verified.`,
  });

  setUsers((us) =>
    us.map((u) => (u.uid === user.uid ? { ...u, status: "Verified" } : u))
  );
};

  const handleDeny = (user) => {
    setDenialUser(user);
    setSelectedDenialReason("");
    setShowDenialModal(true);
  };

  const confirmDenial = async () => {
    if (!selectedDenialReason) {
      Swal.fire({
        icon: "warning",
        title: "Reason Required",
        text: "Please select a reason for denying this account.",
      });
      return;
    }

    await updateDoc(doc(db, "users", denialUser.uid), { 
      status: "Denied",
      denialReason: selectedDenialReason,
      denialDate: serverTimestamp()
    });
    
    await addDoc(collection(db, "farmer_log"), {
      userId: denialUser.uid,
      activity: `Account denied by admin - Reason: ${selectedDenialReason}`,
      date: serverTimestamp(),
      verifiedByAdminName: storedInfo.name,
      verifiedByAdminEmail: storedInfo.email || "",
    });

    // Send email
    sendEmailNotification(denialUser, "Denied");

    Swal.fire({
      icon: "info",
      title: "Account Denied",
      text: `${denialUser.firstName}'s account has been denied.`,
    });

    setUsers((us) =>
      us.map((u) => (u.uid === denialUser.uid ? { ...u, status: "Denied", denialReason: selectedDenialReason } : u))
    );
    
    setShowDenialModal(false);
    setDenialUser(null);
    setSelectedDenialReason("");
  };


  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedLocation, selectedStatus]);

  return (
    <div className="usermanage-container" >
      {/* Hamburger Menu Button */}
      <button 
        className={`hamburger-menu ${sidebarOpen ? 'hidden' : ''}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label="Toggle menu"
        style={{
          opacity: sidebarOpen ? 0 : 1,
          pointerEvents: sidebarOpen ? 'none' : 'auto',
          transform: sidebarOpen ? 'scale(0.8)' : 'scale(1)'
        }}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Sidebar Overlay */}
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)}></div>}

      {/* Notification Popup */}
      {showNotif && notifUser && (
        <div className="admin-notif-popup">
          <div>
            <b>New Registration:</b> {notifUser.firstName} {notifUser.lastName} ({notifUser.email})
          </div>
          <button className="notif-close-btn" onClick={() => setShowNotif(false)}>
            ×
          </button>
        </div>
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`} style={{borderRadius:"0px"}}>
        <button
          className="sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          ×
        </button>
        <Link className="usermanage-brand" to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <span className="usermanage-brand-mark"><UserManageIcon name="leaf" /></span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>
        <nav className="usermanage-nav" aria-label="Main navigation">
          <Link className="usermanage-nav-item" to="/dashboard" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="home" /><span>Dashboard</span>
          </Link>
          <Link className="usermanage-nav-item active" to="/usermanage" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="users" /><span>Manage Accounts</span>
          </Link>
          <Link className="usermanage-nav-item" to="/usercontent" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="leaf" /><span>Manage Crop Guides</span>
          </Link>
          <Link className="usermanage-nav-item" to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="crop" /><span>Manage Crop</span>
          </Link>
          <Link className="usermanage-nav-item" to="/logs" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="activity" /><span>Activity Log</span>
          </Link>
          <Link className="usermanage-nav-item" to="/reports" onClick={() => setSidebarOpen(false)}>
            <UserManageIcon name="chart" /><span>Reports</span>
          </Link>
        </nav>
        <div className="usermanage-sidebar-footer">
          <Link className="usermanage-admin" to="/adminprofile" onClick={() => setSidebarOpen(false)}>
            <img src={storedInfo.image || adminImg} alt="" />
            <span>
              <strong>{`${adminInfo.name || ""} ${adminInfo.lastName || ""}`.trim()}</strong>
              <small>Administrator</small>
            </span>
          </Link>
          <button
            type="button"
            className="usermanage-logout"
            onClick={(event) => {
              handleLogoutClick(event);
              setSidebarOpen(false);
            }}
          >
            <UserManageIcon name="logout" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="usermanage-main-content">
        <header className="usermanage-page-header">
          <div className="usermanage-title-block">
            <h1>Manage Accounts</h1>
            <p>View and manage registered farmers in the system</p>
          </div>
          <div className="usermanage-toolbar">
            <label className="usermanage-search-box">
              <UserManageIcon name="search" />
              <input
                type="search"
                aria-label="Search users"
                placeholder="Search by name, email, or contact number"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </label>
            <label className="usermanage-select-wrap">
              <span className="sr-only">Filter by status</span>
              <select
                aria-label="Filter by status"
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="All">All Status</option>
                <option value="Pending">Pending</option>
                <option value="Verified">Verified</option>
                <option value="Denied">Denied</option>
              </select>
            </label>
            <label className="usermanage-select-wrap usermanage-location-filter">
              <span className="sr-only">Filter by location</span>
              <select
                aria-label="Filter by location"
                value={selectedLocation}
                onChange={(e) => {
                  setSelectedLocation(e.target.value);
                  setCurrentPage(1);
                }}
              >
                {locations.map((location) => (
                  <option key={location} value={location}>
                    {location === "All" ? "All Locations" : location}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>
        {/* Desktop Table */}
        <div className="table-container">
          <table className="usermanage-table desktop-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email Address</th>
                <th>Contact Number</th>
                <th>Location</th>
                <th>Proof Photo</th>
                <th>Date of Registration</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageSlice.length > 0 ? pageSlice.map((u) => (
                <tr key={u.uid}>
                  <td className="usermanage-name-cell">
                    {`${u.firstName || ""} ${u.lastName || ""}`.trim() || "—"}
                  </td>
                  <td>{u.email || "—"}</td>
                  <td>{u.mobile || "—"}</td>
                  <td>{u.location || "—"}</td>
                  <td>
                    {getProofUrl(u) ? (
                      <button
                        className="usermanage-action-btn document-action"
                        onClick={() => setDocsModalUser(u)}
                      >
                        View Proof
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {u.createdAt?.toDate
                      ? u.createdAt.toDate().toLocaleDateString()
                      : "—"}
                  </td>
                  <td>
                    <span
                      className={`status-tag ${(
                        u.status || "pending"
                      ).toLowerCase()}`}
                    >
                      {u.status || "Pending"}
                    </span>
                  </td>
                  <td className="usermanage-actions-cell">
                    {u.status === "Pending" && (
                      <>
                        <button
                          className="usermanage-action-btn verify-action"
                          onClick={() => handleVerify(u)}
                        >
                          Verify
                        </button>
                        <button
                          className="usermanage-action-btn deny-action"
                          onClick={() => handleDeny(u)}
                        >
                          Deny
                        </button>
                      </>
                    )}
                    {u.status === "Denied" && (
                      <button
                        className="usermanage-action-btn verify-action"
                        onClick={() => {
                          setActionModalUser(u);
                          setActionType("accept");
                        }}
                      >
                        Accept
                      </button>
                    )}
                    {u.status === "Verified" && (
                      <button
                        className="usermanage-action-btn deny-action"
                        onClick={() => {
                          setActionModalUser(u);
                          setActionType("disable");
                        }}
                      >
                        Disable
                      </button>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td className="usermanage-empty-state" colSpan={8}>
                    {usersError ? (
                      <>
                        Unable to load accounts from Firebase project{" "}
                        <strong>{db.app.options.projectId}</strong>: {usersError}
                      </>
                    ) : (
                      "No accounts match your search or filters."
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Mobile Cards */}
          <div className="mobile-cards">
            {pageSlice.map((u) => (
              <div key={u.uid} className="user-card">
                <div className="user-card-header">
                  <div className="user-info">
                    <h3 className="user-name-mobile">
                      {u.firstName} {u.lastName}
                    </h3>
                    <p className="user-email-mobile">{u.email}</p>
                  </div>
                  <span
                    className={`status-tag ${(
                      u.status || "pending"
                    ).toLowerCase()}`}
                  >
                    {u.status || "Pending"}
                  </span>
                </div>

                <div className="user-card-body">
                  <div className="user-detail">
                    <span className="detail-label">Contact:</span>
                    <span className="detail-value">{u.mobile || "—"}</span>
                  </div>
                  <div className="user-detail">
                    <span className="detail-label">Location:</span>
                    <span className="detail-value">{u.location || "—"}</span>
                  </div>
                  <div className="user-detail">
                    <span className="detail-label">Proof Photo:</span>
                    <span className="detail-value">
                      {getProofUrl(u) ? (
                        <button
                          className="view-doc-btn mobile-btn"
                          onClick={() => setDocsModalUser(u)}
                        >
                          View Proof
                        </button>
                      ) : (
                        "No proof photo"
                      )}
                    </span>
                  </div>
                  <div className="user-detail">
                    <span className="detail-label">Registered:</span>
                    <span className="detail-value">
                      {u.createdAt?.toDate
                        ? u.createdAt.toDate().toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                </div>

                <div className="user-card-actions">
                  {u.status === "Pending" && (
                    <>
                      <button
                        className="btn-verify mobile-btn"
                        onClick={() => handleVerify(u)}
                      >
                        Verify
                      </button>
                      <button
                        className="btn-deny mobile-btn"
                        onClick={() => handleDeny(u)}
                      >
                       Deny
                      </button>
                    </>
                  )}
                  {u.status === "Denied" && (
                    <button
                      className="btn-accept mobile-btn"
                      onClick={() => {
                        setActionModalUser(u);
                        setActionType("accept");
                      }}
                    >
                       Accept
                    </button>
                  )}
                  {u.status === "Verified" && (
                    <button
                      className="btn-disable mobile-btn"
                      onClick={() => {
                        setActionModalUser(u);
                        setActionType("disable");
                      }}
                    >
                       Disable
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <footer className="usermanage-pagination">
          <p>
            Showing <strong>{firstResult}–{lastResult}</strong> of{" "}
            <strong>{filtered.length}</strong> accounts
          </p>
          <nav className="usermanage-page-controls" aria-label="Account pages">
            <button
              type="button"
              className="usermanage-page-btn"
              aria-label="Previous page"
              onClick={() => setCurrentPage((page) => page - 1)}
              disabled={currentPage === 1}
            >
              ‹
            </button>
            {pageNumbers.map((page) => (
              <button
                type="button"
                key={page}
                className={`usermanage-page-btn ${currentPage === page ? "active" : ""}`}
                aria-current={currentPage === page ? "page" : undefined}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              className="usermanage-page-btn"
              aria-label="Next page"
              onClick={() => setCurrentPage((page) => page + 1)}
              disabled={currentPage >= totalPages}
            >
              ›
            </button>
          </nav>
        </footer>

        {/* ——— Docs Preview Modal ——— */}
        {docsModalUser && (
          <div className="modal-overlay" onClick={() => setDocsModalUser(null)}>
            <div
              className="modal-content docs-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="docs-modal-header">
                <h2>Registration Proof</h2>
                <div className="docs-user-info">
                  <strong>{docsModalUser.firstName} {docsModalUser.lastName}</strong>
                  <span>{docsModalUser.email}</span>
                </div>
              </div>

              <div className="docs-file-info">
                <div className="file-details">
                  <span className="file-name">
                    📄 {getProofUrl(docsModalUser).split('/').pop().split('?')[0] || 'Proof Photo'}
                  </span>
                  <a
                    href={getProofUrl(docsModalUser)}
                    target="_blank"
                    rel="noreferrer"
                    className="download-link"
                  >
                    📥 Download File
                  </a>
                </div>
              </div>

              <div className="docs-preview-container">
                {(() => {
                  const fileUrl = getProofUrl(docsModalUser);
                  const fileName = fileUrl.split('/').pop().split('?')[0].toLowerCase();
                  
                  // PDF files
                  if (fileName.includes('.pdf') || fileUrl.includes('pdf')) {
                    return (
                      <div className="pdf-viewer">
                        <iframe
                          src={fileUrl}
                          width="100%"
                          height="600px"
                          title="PDF Document"
                          style={{ border: 'none', borderRadius: '8px' }}
                        />
                        <div className="pdf-fallback">
                          <p>If the PDF doesn't load properly:</p>
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="pdf-fallback-link"
                          >
                            Open PDF in new tab
                          </a>
                        </div>
                      </div>
                    );
                  }
                  
                  // Image files
                  else if (fileName.match(/\.(jpg|jpeg|png|gif|bmp|webp)$/i)) {
                    return (
                      <div className="image-viewer">
                        <img
                          src={fileUrl}
                          alt="User proof photo"
                          style={{ 
                            maxWidth: "100%", 
                            maxHeight: "70vh", 
                            borderRadius: "8px",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                          }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'block';
                          }}
                        />
                        <div className="image-error" style={{ display: 'none' }}>
                          <p>Unable to display image. Please use the download link above.</p>
                        </div>
                      </div>
                    );
                  }
                  
                  // Document files (Word, Excel, etc.)
                  else if (fileName.match(/\.(doc|docx|xls|xlsx|ppt|pptx|txt)$/i)) {
                    return (
                      <div className="document-viewer">
                        <div className="document-placeholder">
                          <div className="document-icon">📄</div>
                          <h3>Document File Detected</h3>
                          <p>File Type: {fileName.split('.').pop().toUpperCase()}</p>
                          <p>This document type cannot be previewed directly in the browser.</p>
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="view-document-btn"
                          >
                            Download to View Document
                          </a>
                        </div>
                      </div>
                    );
                  }
                  
                  // Unknown file types
                  else {
                    return (
                      <div className="unknown-file-viewer">
                        <div className="unknown-file-placeholder">
                          <div className="unknown-file-icon">📎</div>
                          <h3>File Uploaded</h3>
                          <p>File type cannot be previewed in browser</p>
                          <p>Use the download link above to access the file</p>
                          <div className="file-type-info">
                            <small>Supported preview formats: PDF, JPG, PNG, GIF, WebP</small>
                          </div>
                        </div>
                      </div>
                    );
                  }
                })()}
              </div>

              <button
                className="close-btn close-btn-red"
                onClick={() => setDocsModalUser(null)}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Accept/Disable Modal */}
        {actionModalUser && (
          <div className="modal-overlay" onClick={() => setActionModalUser(null)}>
            <div
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: 400 }}
            >
              <h2>
                {actionType === "accept"
                  ? "Accept Denied Account"
                  : "Disable Verified Account"}
              </h2>
              <p>
                {actionType === "accept"
                  ? (
                    <>
                      Do you want to accept <b>{actionModalUser.firstName} {actionModalUser.lastName}</b>'s account? This will mark the account as <b>Verified</b>.
                    </>
                  )
                  : (
                    <>
                      Do you want to disable <b>{actionModalUser.firstName} {actionModalUser.lastName}</b>'s account? This action will <b>restrict</b> the farmers account from <b>logging in</b>.
                    </>
                  )
                }
              </p>
              <div className="modal-buttons">
                <button
                  className="confirm-btn"
                  style={{ marginRight: 60 }}
                  onClick={() =>
                    actionType === "accept"
                      ? handleAccept(actionModalUser)
                      : handleDisable(actionModalUser)
                  }
                >
                  {actionType === "accept" ? "Accept" : "Disable"}
                </button>
                <button
                  className="cancel-btn"
                  style={{ marginLeft: 60 }}
                  onClick={() => setActionModalUser(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Denial Reason Modal */}
       {showDenialModal && denialUser && (
          <div className="denial-modal" onClick={() => setShowDenialModal(false)}>
            <div className="denial-modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="denial-modal-header">
                <h2 className="denial-modal-title">Deny Account Registration</h2>
                <p className="denial-modal-subtitle">Please provide a reason for denying this registration</p>
              </div>
              
              <div className="denial-modal-body">
                <div className="denial-user-info">
                  <h3 className="denial-user-name">{denialUser.firstName} {denialUser.lastName}</h3>
                  <p className="denial-user-email">{denialUser.email}</p>
                </div>
                
                <div className="denial-reason-section">
                  <label className="denial-reason-label">Reason for Denial *</label>
                  <select 
                    className="denial-reason-select"
                    value={selectedDenialReason}
                    onChange={(e) => setSelectedDenialReason(e.target.value)}
                  >
                    <option value="">-- Select a professional reason --</option>
                    {denialReasons.map((reason, index) => (
                      <option key={index} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="denial-modal-actions">
                  <button 
                    className="denial-cancel-btn"
                    onClick={() => setShowDenialModal(false)}
                  >
                    Cancel
                  </button>
                  <button 
                    className="denial-confirm-btn"
                    onClick={confirmDenial}
                    disabled={!selectedDenialReason}
                  >
                    Confirm Denial
                  </button>
                </div>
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