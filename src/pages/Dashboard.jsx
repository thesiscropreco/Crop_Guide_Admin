import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import defaultImg from "../images/gr.png";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase-config";
import DashboardAnalytics from "../components/DashboardAnalytics";
import { getAdminInfo } from "../utils/adminInfo";
import "../css/Dashboard.css";

const DashboardIcon = ({ name }) => {
  const paths = {
    home: "M3 10.8 12 3l9 7.8V21h-6v-6H9v6H3z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 3 3.9V21",
    leaf: "M20.8 3.2C11.3 3.4 5 5.2 3.1 11.1c-1.2 3.8 1.5 6.7 5 6.1 5.8-1 9.9-7.9 12.7-14ZM3 21c3.5-5.8 7.7-9.4 13-12",
    activity: "M8 4h8m-7 0V2h6v2m-9 4h10M6 4H4v18h16V4h-2m-8 8h6m-6 4h6",
    crop: "M12 3v18m-8-8h16M5 5l14 14m0-14L5 19",
    chart: "M4 19V5m0 14h17M8 15l4-4 3 2 5-6",
    profile: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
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

const Dashboard = () => {
  
  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: defaultImg,
  });

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [adminInfo] = useState(storedInfo);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState("");

  useEffect(() => {
    fetchDashboardOverview();
  }, []);

  const fetchDashboardOverview = async () => {
    try {
      const usersSnapshot = await getDocs(collection(db, "users"));

      setOverview({
        farmers: usersSnapshot.size,
      });
      setOverviewError("");
    } catch (error) {
      console.error("Error fetching dashboard overview:", error);
      setOverviewError("Dashboard overview could not be loaded. Please try again later.");
    }
  };

  const handleLogoutClick = (e) => {
    e.preventDefault();
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("adminInfo");
    window.location.href = "/";
  };

  // Cancel Logout
  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  return (
    <div className="dashboard-container">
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

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu">×</button>
        <Link className="dashboard-brand" to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <span className="dashboard-brand-mark"><DashboardIcon name="leaf" /></span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>
        <nav className="dashboard-nav" aria-label="Main navigation">
          <Link className="dashboard-nav-item active" to="/dashboard" onClick={() => setSidebarOpen(false)}>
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
          <Link className="dashboard-admin" to="/adminprofile" onClick={() => setSidebarOpen(false)}>
            <img src={storedInfo.image || defaultImg} alt="" />
            <span>
              <strong>{`${adminInfo.name || ""} ${adminInfo.lastName || ""}`.trim() || "Admin"}</strong>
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

      <div className="dashboard-main">
        <header className="dashboard-welcome">
          <h1>Dashboard</h1>
          <p className="dashboard-greeting">Welcome back, <strong>{`${adminInfo.name || ""} ${adminInfo.lastName || ""}`.trim() || "Admin"}!</strong></p>
          <p>Here’s what’s happening in your system today.</p>
        </header>

        <section className="dashboard-overview" aria-label="Dashboard overview">
          <Link className="dashboard-stat-card" to="/usermanage">
            <span className="dashboard-stat-icon"><DashboardIcon name="users" /></span>
            <span className="dashboard-stat-label">Registered Farmers</span>
            <strong className="dashboard-stat-value">{overview?.farmers ?? "—"}</strong>
            <span className="dashboard-stat-note" role={overviewError ? "alert" : undefined}>
              {overviewError || "Farmers in the system"}
            </span>
          </Link>
        </section>

        <DashboardAnalytics compact />

      </div>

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
};

export default Dashboard;