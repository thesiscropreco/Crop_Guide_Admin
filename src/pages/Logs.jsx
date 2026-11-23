import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import userImg from "../images/5.jpg";
import "../css/Logs.css";
import { db, db_admin } from "../config/firebase-config";
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from "firebase/firestore";
import { getAdminInfo } from "../utils/adminInfo";
import "../css/admin-size-change.css"; 


const LogsPageIcon = ({ name }) => {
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

export default function Logs() {
  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: userImg,
    email: "",
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("All");
  const [selectedDate, setSelectedDate] = useState("");
  const [logs, setLogs] = useState([]);
  const [, setAdminLogs] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [adminInfo] = useState(storedInfo);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogoutClick = (e) => {
    e.preventDefault();
    localStorage.clear();
    window.location.href = "/";
  };

  const rowsPerPage = 7;

  // Log admin open activity on mount
  useEffect(() => {
    if (storedInfo && storedInfo.name) {
      addDoc(collection(db_admin, "admin_log"), {
        adminName: storedInfo.name,
        adminEmail: storedInfo.email || "",
        activity: "Opened Admin Logs Page",
        date: serverTimestamp(),
      });
    }
  }, [storedInfo]);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (userSnap) => {
      const userMap = {};
      userSnap.docs.forEach((doc) => {
        const data = doc.data();
        userMap[doc.id] = {
          location: data.location || "—",
          firstName: data.firstName || "",
          lastName: data.lastName || "",
          email: data.email || "",
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
        };
      });

      const userLogs = userSnap.docs.map((doc) => {
        const data = doc.data();
        let regDate = "";
        let regTime = "";
        let timestamp = 0;
        if (data.createdAt?.toDate) {
          const dt = data.createdAt.toDate();
          regDate = dt.toLocaleDateString();
          regTime = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          timestamp = dt.getTime();
        }
        return {
          user: `${data.firstName || ""} ${data.lastName || ""}`.trim() || data.email,
          location: data.location || "—",
          date: regDate,
          time: regTime,
          activity: "Registered Account",
          createdAt: timestamp
        };
      });

      const unsubLogs = onSnapshot(
        query(collection(db, "farmer_log"), orderBy("date", "desc")),
        (logSnap) => {
          const activityLogs = logSnap.docs.map((doc) => {
            const data = doc.data();
            let logDate = "";
            let logTime = "";
            let timestamp = 0;
            if (data.date?.toDate) {
              const dt = data.date.toDate();
              logDate = dt.toLocaleDateString();
              logTime = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
              timestamp = dt.getTime();
            }
            let location = data.location || "—";
            if (location === "—" && data.userId && userMap[data.userId]) {
              location = userMap[data.userId].location;
            }
            let userName = "";
            if (data.firstName || data.lastName) {
              userName = `${data.firstName || ""} ${data.lastName || ""}`.trim();
            } else if (data.userId && userMap[data.userId]) {
              userName =
                `${userMap[data.userId].firstName} ${userMap[data.userId].lastName}`.trim() ||
                userMap[data.userId].email;
            } else {
              userName = data.email || "—";
            }
            let adminVerifier = data.verifiedByAdminName || "";
            let activity = data.activity || "—";
            if (adminVerifier) {
              activity += ` (Verified by: ${adminVerifier})`;
            }
            return {
              user: userName,
              location,
              date: logDate,
              time: logTime,
              activity,
              createdAt: timestamp
            };
          });

          const combinedLogs = [...userLogs, ...activityLogs].sort(
            (a, b) => b.createdAt - a.createdAt
          );
          setLogs(combinedLogs);
        }
      );

      return () => {
        unsubUsers();
        unsubLogs();
      };
    });
    return () => {
      if (typeof unsubUsers === "function") unsubUsers();
    };
  }, []);

  useEffect(() => {
    const unsubAdminLogs = onSnapshot(
      query(collection(db_admin, "admin_log"), orderBy("date", "desc")),
      (snap) => {
        setAdminLogs(
          snap.docs.map((doc) => {
            const data = doc.data();
            let logDate = "";
            let logTime = "";
            if (data.date?.toDate) {
              const dt = data.date.toDate();
              logDate = dt.toLocaleDateString();
              logTime = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            }
            return {
              adminName: data.adminName,
              adminEmail: data.adminEmail,
              activity: data.activity,
              date: logDate,
              time: logTime,
            };
          })
        );
      }
    );
    return () => {
      unsubAdminLogs && unsubAdminLogs();
    };
  }, []);

  // Filter logs by search, location, and date
  const filteredLogs = logs.filter((log) => {
    const matchesSearch = log.user?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation =
      selectedLocation === "All" || log.location === selectedLocation;
    const matchesDate =
      !selectedDate || log.date === new Date(selectedDate).toLocaleDateString();
    return matchesSearch && matchesLocation && matchesDate;
  });
  const locations = [
    "All",
    ...new Set(
      logs
        .map((log) => (log.location === "—" ? "" : log.location?.trim()))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
    ),
  ];

  // Pagination logic
  const totalPages = Math.ceil(filteredLogs.length / rowsPerPage);
  const currentRows = filteredLogs.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedLocation, selectedDate]);

  return (
    <div className="logs-admin-container">
      {/* Hamburger Menu */}
      <button 
        className={`logs-menu-toggle ${sidebarOpen ? "hidden" : ""}`}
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
          className="logs-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`logs-admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <Link
          className="logs-admin-brand"
          to="/dashboard"
          onClick={() => setSidebarOpen(false)}
        >
          <span className="logs-admin-brand-mark">
            <LogsPageIcon name="leaf" />
          </span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>
        <button
          className="logs-sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          ×
        </button>
        <nav className="logs-admin-nav" aria-label="Main navigation">
          <Link to="/dashboard" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="home" /><span>Dashboard</span>
          </Link>
          <Link to="/usermanage" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="users" /><span>Manage Accounts</span>
          </Link>
          <Link to="/usercontent" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="leaf" /><span>Manage Crop Guides</span>
          </Link>
          <Link to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="crop" /><span>Manage Crop</span>
          </Link>
          <Link className="active" to="/logs" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="activity" /><span>Activity Log</span>
          </Link>
          <Link to="/reports" onClick={() => setSidebarOpen(false)}>
            <LogsPageIcon name="chart" /><span>Reports</span>
          </Link>
        </nav>
        <div className="logs-admin-sidebar-footer">
        <Link
  className="logs-admin-profile"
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
            className="logs-admin-logout"
            onClick={(event) => {
              handleLogoutClick(event);
              setSidebarOpen(false);
            }}
          >
            <LogsPageIcon name="logout" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="logs-admin-main">
        <div className="logs-list-toolbar">
          <header className="logs-page-header">
            <h1>Activity Logs</h1>
            <p>Track systems activity</p>
          </header>
          {/* Farmer/User Log Filters */}
          <div className="logs-filters">
            <input
              type="text"
              placeholder="Search for names..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search activity logs by user"
            />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              aria-label="Filter logs by location"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "All" ? "All Locations" : loc}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter logs by date"
            />
          </div>
        </div>
        {/* Desktop Table */}
        <div className="table-container">
          <table className="logs-table desktop-table">
            <thead>
              <tr>
                <th>Date &amp; Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {currentRows.length > 0 ? (
                currentRows.map((log, idx) => (
                  <tr key={idx}>
                    <td>{log.date}{log.time ? ` · ${log.time}` : ""}</td>
                    <td>{log.user}</td>
                    <td>{log.activity}</td>
                    <td>{log.location}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="logs-empty-cell">
                    No logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Mobile Cards */}
          <div className="mobile-cards">
            {currentRows.length > 0 ? (
              currentRows.map((log, idx) => (
                <div key={idx} className="log-card">
                  <div className="log-card-header">
                    <h3 className="log-user-mobile">{log.user}</h3>
                    <span className="log-location-badge">{log.location}</span>
                  </div>
                  
                  <div className="log-card-body">
                    <div className="log-detail">
                      <span className="detail-label">Date:</span>
                      <span className="detail-value">{log.date}</span>
                    </div>
                    <div className="log-detail">
                      <span className="detail-label">Time:</span>
                      <span className="detail-value">{log.time}</span>
                    </div>
                    <div className="log-detail">
                      <span className="detail-label">Activity:</span>
                      <span className="detail-value">{log.activity}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-logs-message">
                <p>No logs found.</p>
              </div>
            )}
          </div>
        </div>
        <div className="logs-pagination">
          <span className="logs-pagination-info">
            Showing {filteredLogs.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}–
            {Math.min(currentPage * rowsPerPage, filteredLogs.length)} of {filteredLogs.length}
          </span>
          <div className="logs-pagination-controls">
            <button
              className="logs-pagination-btn"
              onClick={() => setCurrentPage((p) => p - 1)}
              disabled={currentPage === 1}
              aria-label="Previous page"
            >
              ‹
            </button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button
                key={page}
                className={`logs-pagination-btn ${currentPage === page ? "active" : ""}`}
                onClick={() => setCurrentPage(page)}
                aria-label={`Page ${page}`}
                aria-current={currentPage === page ? "page" : undefined}
              >
                {page}
              </button>
            ))}
            <button
              className="logs-pagination-btn"
              onClick={() => setCurrentPage((p) => p + 1)}
              disabled={currentPage === totalPages || totalPages === 0}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}