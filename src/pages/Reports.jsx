import React, { useEffect, useState, useRef } from "react";
import "../css/Reports.css";
import { Link } from "react-router-dom";
import { Bar, Line, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase-config";
import userImg from "../images/5.jpg";
import DashboardAnalytics from "../components/DashboardAnalytics";
import { getAdminInfo } from "../utils/adminInfo";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function Reports() {
  const [registeredAccounts, setRegisteredAccounts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingUser, setViewingUser] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [filteredAccounts, setFilteredAccounts] = useState([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Filters
  const [selectedUser, setSelectedUser] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 7;

  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: userImg,
  });

      const [adminInfo] = useState(storedInfo);
  

  const lineChartRef = useRef(null);
  const barChartRef = useRef(null);
  const pieChartRef = useRef(null);
  const yearlyChartRef = useRef(null);

  useEffect(() => {
    fetchReports();
  }, [selectedUser, startDate, endDate]);

  const fetchReports = async () => {
    try {
      const userSnap = await getDocs(collection(db, "users"));
      const cropSnap = await getDocs(collection(db, "harvested_crops"));

      const usersMap = {};
      userSnap.forEach((doc) => {
        const user = doc.data();
        usersMap[doc.id] = {
          uid: doc.id,
          name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Unknown",
          email: user.email || "-",
          createdAt: user.createdAt?.toDate().toLocaleDateString() || "-",
          harvested: 0,
        };
      });

      const harvestsPerYear = {};
      const cropMap = {};
      const harvestsByDate = {}; 
      const harvestsByMonth = {};

      cropSnap.forEach((doc) => {
        const data = doc.data();
        const userId = data.userId;
        const cropType = data.cropType || "Unknown";
        const kilos = data.harvestedKilos || 0;
        
        let date;
        if (data.harvestedDate) {
          date = new Date(data.harvestedDate);
        } else if (data.date?.toDate) {
          date = data.date.toDate();
        } else if (data.date) {
          date = new Date(data.date);
        } else {
          date = new Date();
        }

        if (isNaN(date.getTime())) {
          console.warn('Invalid date found in harvest data:', data);
          return;
        }

        if (selectedUser !== "all" && userId !== selectedUser) return;
        if (startDate && date < new Date(`${startDate}T00:00:00`)) return;
        if (endDate && date > new Date(`${endDate}T23:59:59.999`)) return;

        const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; // YYYY-MM
        const year = date.getFullYear();

        console.log(`Processing harvest: Date=${dateKey}, Kilos=${kilos}, User=${userId}`);

        if (!harvestsByDate[dateKey]) harvestsByDate[dateKey] = 0;
        harvestsByDate[dateKey] += kilos;

        if (!harvestsByMonth[monthKey]) harvestsByMonth[monthKey] = 0;
        harvestsByMonth[monthKey] += kilos;
        
        if (!harvestsPerYear[year]) harvestsPerYear[year] = 0;
        harvestsPerYear[year] += kilos;
        
        if (!cropMap[cropType]) cropMap[cropType] = 0;
        cropMap[cropType] += kilos;

        if (usersMap[userId]) usersMap[userId].harvested += kilos;
      });

      console.log('All harvests by date:', harvestsByDate);
      console.log('All harvests by month:', harvestsByMonth);

      const harvestsPerDay = [];
      const dayLabels = [];
      const today = new Date();
      
      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        const dayHarvest = harvestsByDate[dateKey] || 0;
        harvestsPerDay.push(dayHarvest);
        dayLabels.push(monthDay);
        
        console.log(`Day ${monthDay} (${dateKey}): ${dayHarvest} kg`);
      }

      const harvestsPerMonth = [];
      const monthLabels = [];
      
      for (let i = 11; i >= 0; i--) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1); // Set to 1st day of month
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthName = date.toLocaleDateString('en-US', { month: 'short' }); // Remove year
        
        const monthHarvest = harvestsByMonth[monthKey] || 0;
        harvestsPerMonth.push(monthHarvest);
        monthLabels.push(monthName);
        
        console.log(`Month ${monthName} (${monthKey}): ${monthHarvest} kg`);
      }

      const allAccounts = Object.values(usersMap);
      setRegisteredAccounts(allAccounts);

      let currentFilteredAccounts;
      if (selectedUser === "all") {
          currentFilteredAccounts = allAccounts;
      } else {
          currentFilteredAccounts = allAccounts.filter(acc => acc.uid === selectedUser);
      }
      setFilteredAccounts(currentFilteredAccounts);

      const cropsArr = Object.entries(cropMap).map(([name, total]) => ({
        name,
        totalHarvested: total,
      }));
      
      const totalAll = cropsArr.reduce((sum, c) => sum + c.totalHarvested, 0);
      setAnalyticsData({
        harvestsPerDay,
        harvestsPerMonth,
        harvestsPerYear,
        dayLabels,
        monthLabels,
        cropDistribution: cropsArr.map((c) => ({
          name: c.name,
          total: c.totalHarvested,
          percent: totalAll > 0 ? ((c.totalHarvested / totalAll) * 100).toFixed(1) : 0,
        })),
      });
    } catch (err) {
      console.error("Error fetching reports:", err);
    }
  };

  const filteredAndSearchedAccounts = filteredAccounts.filter(
    (u) =>
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.ceil(filteredAndSearchedAccounts.length / rowsPerPage);
  const currentRows = filteredAndSearchedAccounts.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedUser, startDate, endDate]);

  const generateChartTableHtml = (labels, data) => {
    let tableHtml = `
      <table class="report-table chart-data-table">
        <thead>
          <tr>
            <th>Label</th>
            <th>Value (kg)</th>
          </tr>
        </thead>
        <tbody>
    `;
    labels.forEach((label, index) => {
      tableHtml += `
        <tr>
          <td>${label}</td>
          <td>${data[index]}</td>
        </tr>
      `;
    });
    tableHtml += `</tbody></table>`;
    return tableHtml;
  };

  const generatePieChartTableHtml = (data) => {
    let tableHtml = `
      <table class="report-table chart-data-table">
        <thead>
          <tr>
            <th>Crop</th>
            <th>Total Harvested (kg)</th>
            <th>Percentage (%)</th>
          </tr>
        </thead>
        <tbody>
    `;
    data.forEach((item) => {
      tableHtml += `
        <tr>
          <td>${item.name}</td>
          <td>${item.total}</td>
          <td>${item.percent}</td>
        </tr>
      `;
    });
    tableHtml += `</tbody></table>`;
    return tableHtml;
  };

  const generateUserSpecificAnalytics = async (userId) => {
    try {
      const cropSnap = await getDocs(collection(db, "harvested_crops"));
      
      const harvestsByDate = {};
      const harvestsByMonth = {};
      const harvestsPerYear = {};
      const cropMap = {};

      // Process harvest data for specific user only
      cropSnap.forEach((doc) => {
        const data = doc.data();
        if (data.userId !== userId) return; // Filter for specific user only
        
        const kilos = data.harvestedKilos || 0;
        const cropType = data.cropType || "Unknown";
        
        // Handle different date formats
        let date;
        if (data.harvestedDate) {
          date = new Date(data.harvestedDate);
        } else if (data.date?.toDate) {
          date = data.date.toDate();
        } else if (data.date) {
          date = new Date(data.date);
        } else {
          date = new Date();
        }

        if (isNaN(date.getTime())) return;

        // Apply date filters if they exist
        if (startDate && date < new Date(`${startDate}T00:00:00`)) return;
        if (endDate && date > new Date(`${endDate}T23:59:59.999`)) return;

        const dateKey = date.toISOString().split('T')[0];
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const year = date.getFullYear();

        // Aggregate data
        if (!harvestsByDate[dateKey]) harvestsByDate[dateKey] = 0;
        harvestsByDate[dateKey] += kilos;

        if (!harvestsByMonth[monthKey]) harvestsByMonth[monthKey] = 0;
        harvestsByMonth[monthKey] += kilos;
        
        if (!harvestsPerYear[year]) harvestsPerYear[year] = 0;
        harvestsPerYear[year] += kilos;
        
        if (!cropMap[cropType]) cropMap[cropType] = 0;
        cropMap[cropType] += kilos;
      });

      // Generate time series data
      const today = new Date();
      const userHarvestsPerDay = [];
      const userDayLabels = [];
      
      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        userHarvestsPerDay.push(harvestsByDate[dateKey] || 0);
        userDayLabels.push(monthDay);
      }

      const userHarvestsPerMonth = [];
      const userMonthLabels = [];
      
      for (let i = 11; i >= 0; i--) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthName = date.toLocaleDateString('en-US', { month: 'short' }); // Remove year
        
        userHarvestsPerMonth.push(harvestsByMonth[monthKey] || 0);
        userMonthLabels.push(monthName);
      }

      // Generate crop distribution
      const cropsArr = Object.entries(cropMap).map(([name, total]) => ({ name, total }));
      const totalAll = cropsArr.reduce((sum, c) => sum + c.total, 0);
      const userCropDistribution = cropsArr.map((c) => ({
        name: c.name,
        total: c.total,
        percent: totalAll > 0 ? ((c.total / totalAll) * 100).toFixed(1) : 0,
      }));

      return {
        harvestsPerDay: userHarvestsPerDay,
        harvestsPerMonth: userHarvestsPerMonth,
        harvestsPerYear,
        dayLabels: userDayLabels,
        monthLabels: userMonthLabels,
        cropDistribution: userCropDistribution
      };
    } catch (err) {
      console.error("Error generating user-specific analytics:", err);
      return null;
    }
  };

  const generateReportHtml = (userToPrint) => {
    let title = userToPrint ? `${userToPrint.name}'s Report` : `Overall Analytics Report`;
    let tableHtml = "";
    let chartsHtml = "";
    
    const accountsToDisplay = userToPrint ? [userToPrint] : filteredAccounts;

    tableHtml = `
      <style>
        body {
            font-family: Arial, sans-serif;
            font-size: 12pt;
            padding: 0;
            margin: 0;
        }

        .reports-container,
        .report-main {
            display: block !important;
            width: 100% !important;
            padding: 20px !important;
            margin: 0 !important;
        }

        h2, h3, h4 {
            color: #316109;
            margin-top: 20px;
        }
        h2 { font-size: 24pt; }
        h3 { font-size: 18pt; }
        h4 { font-size: 14pt; }
        p { margin: 5px 0; }

        .report-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            margin-bottom: 25px;
            font-size: 12pt;
            page-break-inside: auto;
        }
        .report-table th, .report-table td {
            border: 1px solid #ddd;
            padding: 10px;
            text-align: left;
        }
        .report-table th {
            background-color: #f2f2f2;
        }
        .report-table tbody tr {
            page-break-inside: avoid;
            page-break-after: auto;
        }
        .chart-data-table {
            margin-top: 10px;
            width: 60% !important;
        }

        .analytics-grid {
            display: block !important;
            margin-top: 20px;
        }
        .analytics-card {
            background: none;
            box-shadow: none;
            border: none;
            padding: 0;
            height: auto !important;
            margin-bottom: 30px;
            page-break-inside: avoid;
        }
    .analytics-card img {
      display: block;
      max-width: 100%;
      height: auto;
      margin: 0 auto;
      background: #eaf6e7; /* light green background for transparent areas */
      border-radius: 8px;
    }
      </style>
      
      <h2>${title}</h2>
      <p>Report generated on: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
      
      <h3>Account Summary</h3>
      <table class="report-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Date Created</th>
            <th>Total Harvested (kg)</th>
          </tr>
        </thead>
        <tbody>
          ${accountsToDisplay.map(entry => `
            <tr>
              <td>${entry.name}</td>
              <td>${entry.email}</td>
              <td>${entry.createdAt}</td>
              <td>${entry.harvested}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    
    // Use appropriate data source based on report type
    const dataToUse = analyticsData;
    
    if (dataToUse) {
      const lineChartImage = lineChartRef.current?.toBase64Image("image/png");
      const barChartImage = barChartRef.current?.toBase64Image("image/png");
      const pieChartImage = pieChartRef.current?.toBase64Image("image/png");
      const yearlyChartImage = yearlyChartRef.current?.toBase64Image("image/png");
      
      chartsHtml = `
        <h3>Analytics Charts${userToPrint ? ` - ${userToPrint.name}` : ''}</h3>
        <div class="chart-container">
          <h4>Harvests Per Day (Last 7 Days)${userToPrint ? ` - ${userToPrint.name}` : ''}</h4>
          <img src="${lineChartImage}" alt="Harvests Per Day Chart" />
          ${generateChartTableHtml(dataToUse.dayLabels || ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], dataToUse.harvestsPerDay)}
        </div>
        <div class="chart-container">
          <h4>Harvests Per Month (Last 12 Months)${userToPrint ? ` - ${userToPrint.name}` : ''}</h4>
          <img src="${barChartImage}" alt="Harvests Per Month Chart" />
          ${generateChartTableHtml(dataToUse.monthLabels || ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], dataToUse.harvestsPerMonth)}
        </div>
        <div class="chart-container">
            <h4>Harvests Per Year${userToPrint ? ` - ${userToPrint.name}` : ''}</h4>
            <img src="${yearlyChartImage}" alt="Harvests Per Year Chart" />
            ${generateChartTableHtml(Object.keys(dataToUse.harvestsPerYear).sort(), Object.values(dataToUse.harvestsPerYear))}
        </div>
        <div class="chart-container">
          <h4>Crop Distribution${userToPrint ? ` - ${userToPrint.name}` : ''}</h4>
          <img src="${pieChartImage}" alt="Crop Distribution Chart" />
          ${generatePieChartTableHtml(dataToUse.cropDistribution)}
        </div>
      `;
    }

    return `
      <html>
        <head>
          <title>${title}</title>
        </head>
        <body>
          ${tableHtml}
          ${chartsHtml}
        </body>
      </html>
    `;
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(generateReportHtml(null));
    printWindow.document.close();
    printWindow.print();
  };

  const handlePrintUser = async (user) => {
    try {
      // Generate user-specific analytics data
      const userAnalytics = await generateUserSpecificAnalytics(user.uid);
      
      if (userAnalytics) {
        // Create temporary charts with user-specific data and capture images
        // We'll use the current chart images but with user-specific data tables
        const printWindow = window.open("", "_blank");
        
        // Generate HTML with user-specific data in tables
        const userReportHtml = `
          <html>
            <head>
              <title>${user.name}'s Report</title>
              <style>
                body {
                    font-family: Arial, sans-serif;
                    font-size: 12pt;
                    padding: 20px;
                    margin: 0;
                }
                h2, h3, h4 {
                    color: #316109;
                    margin-top: 20px;
                }
                h2 { font-size: 24pt; }
                h3 { font-size: 18pt; }
                h4 { font-size: 14pt; }
                p { margin: 5px 0; }
                .report-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 15px;
                    margin-bottom: 25px;
                    font-size: 12pt;
                }
                .report-table th, .report-table td {
                    border: 1px solid #ddd;
                    padding: 10px;
                    text-align: left;
                }
                .report-table th {
                    background-color: #f2f2f2;
                }
                .chart-data-table {
                    margin-top: 10px;
                    width: 60% !important;
                }
              </style>
            </head>
            <body>
              <h2>${user.name}'s Report</h2>
              <p>Report generated on: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
              
              <h3>Account Summary</h3>
              <table class="report-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Date Created</th>
                    <th>Total Harvested (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>${user.name}</td>
                    <td>${user.email}</td>
                    <td>${user.createdAt}</td>
                    <td>${user.harvested}</td>
                  </tr>
                </tbody>
              </table>
              
              <h3>Analytics Data - ${user.name}</h3>
              
              <h4>Harvests Per Day (Last 7 Days) - ${user.name}</h4>
              ${generateChartTableHtml(userAnalytics.dayLabels, userAnalytics.harvestsPerDay)}
              
              <h4>Harvests Per Month (Last 12 Months) - ${user.name}</h4>
              ${generateChartTableHtml(userAnalytics.monthLabels, userAnalytics.harvestsPerMonth)}
              
              <h4>Harvests Per Year - ${user.name}</h4>
              ${generateChartTableHtml(Object.keys(userAnalytics.harvestsPerYear).sort(), Object.values(userAnalytics.harvestsPerYear))}
              
              <h4>Crop Distribution - ${user.name}</h4>
              ${generatePieChartTableHtml(userAnalytics.cropDistribution)}
            </body>
          </html>
        `;
        
        printWindow.document.write(userReportHtml);
        printWindow.document.close();
        printWindow.print();
      } else {
        // Fallback to regular report if user analytics fails
        const printWindow = window.open("", "_blank");
        printWindow.document.write(generateReportHtml(user));
        printWindow.document.close();
        printWindow.print();
      }
    } catch (error) {
      console.error("Error generating user report:", error);
      // Fallback to regular report
      const printWindow = window.open("", "_blank");
      printWindow.document.write(generateReportHtml(user));
      printWindow.document.close();
      printWindow.print();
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

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  return (
    <div className="reports-container">
      {/* Hamburger Menu */}
      <button 
        className="hamburger-menu"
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

      {/* Sidebar */}
      <div className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="profile">
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)}>×</button>
          <img src={storedInfo.image || userImg} alt="Admin" />
          <div>
            <div className="user-name">{adminInfo.name} {adminInfo.lastName}</div>
            <div className="role">Administrator</div>
          </div>
        </div>
        <ul>
          <li><Link to="/dashboard" onClick={() => setSidebarOpen(false)}>Dashboard</Link></li>
          <li><Link to="/usermanage" onClick={() => setSidebarOpen(false)}>Manage Accounts</Link></li>
          <li><Link to="/usercontent" onClick={() => setSidebarOpen(false)}>Manage Crop Guides</Link></li>
          <li><Link to="/managecropcontents" onClick={() => setSidebarOpen(false)}>Manage Crop</Link></li>
          <li><Link to="/logs" onClick={() => setSidebarOpen(false)}>Activity Log</Link></li>
          <li className="active"><Link to="/reports" onClick={() => setSidebarOpen(false)}>Reports</Link></li>
          <li><Link to="/adminprofile" onClick={() => setSidebarOpen(false)}>Profile</Link></li>
          <li>
            <Link to="#" onClick={(e) => { handleLogoutClick(e); setSidebarOpen(false); }}>
              Logout
            </Link>
          </li>
        </ul>
      </div>

      <div className="report-main">
        <h2 style={{ marginBottom: "5px", color: "#3d6414" }}>Reports</h2>
        <p>Summaries of all activities</p>
        <p className="report-date">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long", year: "numeric", month: "long", day: "numeric",
          })}
        </p>

        <div className="filter-wrapper">
          <label>User: </label>
          <select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}>
            <option value="all">All Users</option>
            {registeredAccounts.map(u => (
              <option key={u.uid} value={u.uid}>{u.name}</option>
            ))}
          </select>

          <label>From:</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />

          <label>To:</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />

          <button onClick={fetchReports}>Apply Filters</button>
        </div>

        <div className="reports-searchbar">
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Desktop Table */}
        <div className="table-container">
          <table className="report-table desktop-table">
            <thead>
              <tr style={{ background: "#316109", color: "#fff" }}>
                <th>Name</th>
                <th>Email</th>
                <th>Date Created</th>
                <th>Total Harvested (kg)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentRows.length > 0 ? (
                currentRows.map((entry, index) => (
                  <tr key={index}>
                    <td>{entry.name}</td>
                    <td>{entry.email}</td>
                    <td>{entry.createdAt}</td>
                    <td>{entry.harvested}</td>
                    <td>
                      <button
                        className="report-action-btn"
                        onClick={() => setViewingUser(entry)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#888" }}>
                    No accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Mobile Cards */}
          <div className="mobile-cards">
            {currentRows.length > 0 ? (
              currentRows.map((entry, index) => (
                <div key={index} className="report-card">
                  <div className="report-card-header">
                    <h3 className="report-user-mobile">{entry.name}</h3>
                    <span className="report-harvest-badge">{entry.harvested} kg</span>
                  </div>
                  
                  <div className="report-card-body">
                    <div className="report-detail">
                      <span className="detail-label">Email:</span>
                      <span className="detail-value">{entry.email}</span>
                    </div>
                    <div className="report-detail">
                      <span className="detail-label">Date Created:</span>
                      <span className="detail-value">{entry.createdAt}</span>
                    </div>
                    <div className="report-detail">
                      <span className="detail-label">Total Harvested:</span>
                      <span className="detail-value">{entry.harvested} kg</span>
                    </div>
                  </div>

                  <div className="report-card-actions">
                    <button
                      className="report-action-btn mobile-btn"
                      onClick={() => setViewingUser(entry)}
                    >
                      View Details
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-reports-message">
                <p>No accounts found.</p>
              </div>
            )}
          </div>
        </div>
        <div className="pagination">
          <button
            className="pagination-btn"
            onClick={() => setCurrentPage((p) => p - 1)}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span className="pagination-info">
            Page {currentPage} of {totalPages}
          </span>
          <button
            className="pagination-btn"
            onClick={() => setCurrentPage((p) => p + 1)}
            disabled={currentPage === totalPages || totalPages === 0}
          >
            Next
          </button>
        </div>

        {analyticsData && (
          <div className="analytics-grid">
            <div className="analytics-card">
              <h3>Harvests Per Day (Last 7 Days)</h3>
              <div className="chart-wrapper">
                <Line
                  ref={lineChartRef}
                  data={{
                    labels: analyticsData.dayLabels || ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],
                    datasets: [{
                      label: "Harvest (kg)",
                      data: analyticsData.harvestsPerDay,
                      borderColor: "#316109",
                      backgroundColor: "rgba(49,97,9,0.2)",
                      tension: 0.4,
                      fill: true,
                      pointRadius: window.innerWidth <= 768 ? 4 : 3,
                      pointHoverRadius: window.innerWidth <= 768 ? 6 : 5,
                    }]
                  }}
                  options={{ 
                    responsive: true, 
                    maintainAspectRatio: false,
                    interaction: {
                      intersect: false,
                      mode: 'index'
                    },
                    plugins: { 
                      legend: { display: false },
                      tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#000000',
                        bodyColor: '#000000',
                        borderColor: '#316109',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: false,
                        titleFont: {
                          size: window.innerWidth <= 768 ? 14 : 12
                        },
                        bodyFont: {
                          size: window.innerWidth <= 768 ? 13 : 11
                        }
                      }
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: {
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          }
                        }
                      },
                      y: {
                        grid: { 
                          color: 'rgba(49,97,9,0.1)',
                          drawBorder: false 
                        },
                        ticks: {
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
            </div>

            <div className="analytics-card">
              <h3>Harvests Per Month (Last 12 Months)</h3>
              <div className="chart-wrapper">
                <Bar
                  ref={barChartRef}
                  data={{
                    labels: analyticsData.monthLabels || ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
                    datasets: [{
                      label: "Harvest (kg)",
                      data: analyticsData.harvestsPerMonth,
                      backgroundColor: "#316109",
                      borderRadius: window.innerWidth <= 768 ? 6 : 4,
                      borderSkipped: false,
                    }]
                  }}
                  options={{ 
                    responsive: true, 
                    maintainAspectRatio: false,
                    interaction: {
                      intersect: false,
                      mode: 'index'
                    },
                    plugins: { 
                      legend: { display: false },
                      tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#000000',
                        bodyColor: '#000000',
                        borderColor: '#316109',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: false,
                        titleFont: {
                          size: window.innerWidth <= 768 ? 14 : 12
                        },
                        bodyFont: {
                          size: window.innerWidth <= 768 ? 13 : 11
                        }
                      }
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: {
                          maxRotation: window.innerWidth <= 768 ? 45 : 0,
                          font: {
                            size: window.innerWidth <= 768 ? 11 : 9
                          }
                        }
                      },
                      y: {
                        grid: { 
                          color: 'rgba(49,97,9,0.1)',
                          drawBorder: false 
                        },
                        ticks: {
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
            </div>

            <div className="analytics-card">
              <h3>Harvests Per Year</h3>
              <div className="chart-wrapper">
                <Bar
                  ref={yearlyChartRef}
                  data={{
                    labels: Object.keys(analyticsData.harvestsPerYear).sort(),
                    datasets: [{
                      label: "Harvest (kg)",
                      data: Object.values(analyticsData.harvestsPerYear),
                      backgroundColor: "#316109",
                      borderRadius: window.innerWidth <= 768 ? 6 : 4,
                      borderSkipped: false,
                    }]
                  }}
                  options={{ 
                    responsive: true, 
                    maintainAspectRatio: false,
                    interaction: {
                      intersect: false,
                      mode: 'index'
                    },
                    plugins: { 
                      legend: { display: false },
                      tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#000000',
                        bodyColor: '#000000',
                        borderColor: '#316109',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: false,
                        titleFont: {
                          size: window.innerWidth <= 768 ? 14 : 12
                        },
                        bodyFont: {
                          size: window.innerWidth <= 768 ? 13 : 11
                        }
                      }
                    },
                    scales: {
                      x: {
                        grid: { display: false },
                        ticks: {
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          }
                        }
                      },
                      y: {
                        grid: { 
                          color: 'rgba(49,97,9,0.1)',
                          drawBorder: false 
                        },
                        ticks: {
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          }
                        }
                      }
                    }
                  }}
                />
              </div>
            </div>

            <div className="analytics-card">
              <h3>Crop Distribution</h3>
              <div className="chart-wrapper pie-chart-wrapper">
                <Pie
                  ref={pieChartRef}
                  data={{
                    labels: analyticsData.cropDistribution.map(c => c.name),
                    datasets: [{
                      data: analyticsData.cropDistribution.map(c => c.total), // Use actual values instead of percentages
                      backgroundColor: ["#3d6414", "#4caf50", "#81c784", "#a5d6a7", "#c8e6c9", "#66bb6a", "#388e3c", "#1b5e20", "#2e7d32", "#43a047"],
                      borderWidth: window.innerWidth <= 768 ? 2 : 1,
                      borderColor: '#fff',
                      hoverBorderWidth: window.innerWidth <= 768 ? 3 : 2,
                    }]
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: {
                      intersect: false,
                      mode: 'nearest'
                    },
                    plugins: {
                      legend: {
                        display: true,
                        position: window.innerWidth <= 768 ? 'bottom' : 'right',
                        align: 'center',
                        labels: {
                          boxWidth: window.innerWidth <= 768 ? 15 : 12,
                          padding: window.innerWidth <= 768 ? 15 : 10,
                          font: {
                            size: window.innerWidth <= 768 ? 12 : 10
                          },
                          generateLabels: (chart) => {
                            const data = chart.data;
                            if (data.labels.length && data.datasets.length) {
                              const dataset = data.datasets[0];
                              const total = dataset.data.reduce((sum, value) => sum + value, 0);
                              
                              return data.labels.map((label, i) => {
                                const value = dataset.data[i];
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return {
                                  text: `${label} (${percentage}%)`,
                                  fillStyle: dataset.backgroundColor[i],
                                  strokeStyle: dataset.borderColor || '#fff',
                                  lineWidth: dataset.borderWidth || 1,
                                  hidden: false,
                                  index: i
                                };
                              });
                            }
                            return [];
                          }
                        }
                      },
                      tooltip: {
                        backgroundColor: '#ffffff',
                        titleColor: '#000000',
                        bodyColor: '#000000',
                        borderColor: '#316109',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: true,
                        titleFont: {
                          size: window.innerWidth <= 768 ? 14 : 12
                        },
                        bodyFont: {
                          size: window.innerWidth <= 768 ? 13 : 11
                        },
                        callbacks: {
                          label: (ctx) => {
                            const dataset = ctx.dataset;
                            const total = dataset.data.reduce((sum, value) => sum + value, 0);
                            const currentValue = ctx.raw;
                            const percentage = total > 0 ? ((currentValue / total) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${currentValue} kg (${percentage}%)`;
                          },
                        },
                      },
                    },
                  }}
                />
              </div>
            </div>
          </div>
        )}

        <DashboardAnalytics fromDate={startDate} toDate={endDate} />

        <div className="print-button-wrapper">
          <button className="report-print-btn" onClick={handlePrint}>
            Print Overall Report
          </button>
        </div>

        {/* User Details Modal */}
        {viewingUser && (
          <div className="modal-overlay" onClick={() => setViewingUser(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()}>
              <button className="close-btn"   style={{ paddingRight:"30px"}} onClick={() => setViewingUser(null)}>X</button>
              <h2 style={{ color: "#316109", marginBottom: 10, marginRight: 16 }}>Account Report Details </h2>
              <div className="modal-details">
                <p><strong>Name:</strong> {viewingUser.name}</p>
                <p><strong>Email:</strong> {viewingUser.email}</p>
                <p><strong>Date Created:</strong> {viewingUser.createdAt}</p>
                <p><strong>Total Harvested:</strong> {viewingUser.harvested} kg</p>
              </div>
              <div className="modal-footer">
                <button
                  className="report-print-btn"
                  onClick={() => handlePrintUser(viewingUser)}
                >
                  Print This User Report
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
      </div>
    </div>
  );
}