import React, { useCallback, useEffect, useState, useRef } from "react";
import "../css/Dashboard.css";
import "../css/Reports.css";
import { Link } from "react-router-dom";
import { signOut } from "firebase/auth";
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
import { auth_admin, db } from "../config/firebase-config";
import defaultImg from "../images/gr.png";
import { getAdminInfo } from "../utils/adminInfo";

const ReportsIcon = ({ name }) => {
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

const parseReportDate = (value) => {
  if (!value) return null;
  const date = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getReportDateRange = (period, startDate, endDate) => {
  if (startDate || endDate) {
    return {
      start: startDate ? new Date(`${startDate}T00:00:00`) : null,
      end: endDate ? new Date(`${endDate}T23:59:59.999`) : null,
    };
  }

  const now = new Date();
  if (period === "monthly") {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: now,
    };
  }
  if (period === "yearly") {
    return {
      start: new Date(now.getFullYear(), 0, 1),
      end: now,
    };
  }
  return { start: null, end: null };
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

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
  const [reportLoading, setReportLoading] = useState(true);
  const [userReportLoading, setUserReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Filters
  const [selectedUser, setSelectedUser] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedPeriod, setSelectedPeriod] = useState("monthly");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 7;

  const storedInfo = getAdminInfo({
    name: "Sofia",
    lastName: "Paraan",
    image: defaultImg,
  });

      const [adminInfo] = useState(storedInfo);
  

  const lineChartRef = useRef(null);
  const barChartRef = useRef(null);
  const pieChartRef = useRef(null);
  const yearlyChartRef = useRef(null);

  const fetchReports = useCallback(async () => {
    if (startDate && endDate && startDate > endDate) {
      setReportError("The start date must be on or before the end date.");
      return;
    }

    setReportLoading(true);
    setReportError("");
    try {
      const [userSnap, cropSnap] = await Promise.all([
        getDocs(collection(db, "users")),
        getDocs(collection(db, "harvested_crops")),
      ]);

      const usersMap = {};
      userSnap.forEach((doc) => {
        const user = doc.data();
        const createdAt = parseReportDate(user.createdAt);
        usersMap[doc.id] = {
          uid: doc.id,
          name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Unknown",
          email: user.email || "-",
          createdAt: createdAt?.toLocaleDateString() || "-",
          harvested: 0,
        };
      });

      const harvestsPerYear = {};
      const cropMap = {};
      const harvestsByDate = {};
      const harvestsByMonth = {};
      const { start: rangeStart, end: rangeEnd } = getReportDateRange(
        selectedPeriod,
        startDate,
        endDate
      );

      cropSnap.forEach((doc) => {
        const data = doc.data();
        const userId = data.userId;
        const cropType = data.cropType || "Unknown";
        const kilos = Number(data.harvestedKilos);
        const date = parseReportDate(data.harvestedDate) || parseReportDate(data.date);

        if (!date || !Number.isFinite(kilos)) return;

        if (selectedUser !== "all" && userId !== selectedUser) return;
        if (rangeStart && date < rangeStart) return;
        if (rangeEnd && date > rangeEnd) return;

        const dateKey = formatDateKey(date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const year = date.getFullYear();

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

      const harvestsPerDay = [];
      const dayLabels = [];
      const today = new Date();

      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(today.getDate() - i);
        const dateKey = formatDateKey(date);
        const monthDay = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

        const dayHarvest = harvestsByDate[dateKey] || 0;
        harvestsPerDay.push(dayHarvest);
        dayLabels.push(monthDay);
      }

      const harvestsPerMonth = [];
      const monthLabels = [];

      for (let i = 11; i >= 0; i--) {
        const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const monthName = date.toLocaleDateString("en-US", { month: "short" });

        const monthHarvest = harvestsByMonth[monthKey] || 0;
        harvestsPerMonth.push(monthHarvest);
        monthLabels.push(monthName);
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
      setReportError(
        err?.code === "permission-denied"
          ? "Firebase denied access to report data. Update Firestore rules to allow authorized administrators to read users and harvested_crops."
          : "Unable to load report data. Check your connection and try again."
      );
    } finally {
      setReportLoading(false);
    }
  }, [selectedUser, startDate, endDate, selectedPeriod]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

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
  const firstVisibleRow = filteredAndSearchedAccounts.length
    ? (currentPage - 1) * rowsPerPage + 1
    : 0;
  const lastVisibleRow = Math.min(
    currentPage * rowsPerPage,
    filteredAndSearchedAccounts.length
  );
  const firstVisiblePage = Math.max(1, Math.min(currentPage - 1, totalPages - 3));
  const visiblePages = Array.from(
    { length: Math.min(totalPages, 4) },
    (_, index) => firstVisiblePage + index
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedUser, startDate, endDate, selectedPeriod]);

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
          <td>${escapeHtml(label)}</td>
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
          <td>${escapeHtml(item.name)}</td>
          <td>${item.total}</td>
          <td>${item.percent}</td>
        </tr>
      `;
    });
    tableHtml += `</tbody></table>`;
    return tableHtml;
  };

  const generateUserSpecificAnalytics = async (userId) => {
    const cropSnap = await getDocs(collection(db, "harvested_crops"));
    const harvestsByDate = {};
    const harvestsByMonth = {};
    const harvestsPerYear = {};
    const cropMap = {};
    const { start: rangeStart, end: rangeEnd } = getReportDateRange(
      selectedPeriod,
      startDate,
      endDate
    );

    cropSnap.forEach((doc) => {
      const data = doc.data();
      if (data.userId !== userId) return;

      const kilos = Number(data.harvestedKilos);
      const cropType = data.cropType || "Unknown";
      const date = parseReportDate(data.harvestedDate) || parseReportDate(data.date);

      if (!date || !Number.isFinite(kilos)) return;
      if (rangeStart && date < rangeStart) return;
      if (rangeEnd && date > rangeEnd) return;

      const dateKey = formatDateKey(date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const year = date.getFullYear();

      harvestsByDate[dateKey] = (harvestsByDate[dateKey] || 0) + kilos;
      harvestsByMonth[monthKey] = (harvestsByMonth[monthKey] || 0) + kilos;
      harvestsPerYear[year] = (harvestsPerYear[year] || 0) + kilos;
      cropMap[cropType] = (cropMap[cropType] || 0) + kilos;
    });

    const today = new Date();
    const userHarvestsPerDay = [];
    const userDayLabels = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      userHarvestsPerDay.push(harvestsByDate[formatDateKey(date)] || 0);
      userDayLabels.push(date.toLocaleDateString("en-US", { month: "short", day: "numeric" }));
    }

    const userHarvestsPerMonth = [];
    const userMonthLabels = [];

    for (let i = 11; i >= 0; i--) {
      const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      userHarvestsPerMonth.push(harvestsByMonth[monthKey] || 0);
      userMonthLabels.push(date.toLocaleDateString("en-US", { month: "short" }));
    }

    const cropsArr = Object.entries(cropMap).map(([name, total]) => ({ name, total }));
    const totalAll = cropsArr.reduce((sum, crop) => sum + crop.total, 0);
    const userCropDistribution = cropsArr.map((crop) => ({
      name: crop.name,
      total: crop.total,
      percent: totalAll > 0 ? ((crop.total / totalAll) * 100).toFixed(1) : 0,
    }));

    return {
      harvestsPerDay: userHarvestsPerDay,
      harvestsPerMonth: userHarvestsPerMonth,
      harvestsPerYear,
      dayLabels: userDayLabels,
      monthLabels: userMonthLabels,
      cropDistribution: userCropDistribution,
    };
  };

  const generateReportHtml = (userToPrint) => {
    const title = userToPrint ? `${userToPrint.name}'s Report` : "Overall Analytics Report";
    let tableHtml = "";
    let chartsHtml = "";

    const accountsToDisplay = userToPrint ? [userToPrint] : filteredAndSearchedAccounts;

    tableHtml = `
      <h2>${escapeHtml(title)}</h2>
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
              <td>${escapeHtml(entry.name)}</td>
              <td>${escapeHtml(entry.email)}</td>
              <td>${escapeHtml(entry.createdAt)}</td>
              <td>${escapeHtml(entry.harvested)}</td>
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
      const yearLabels = Object.keys(dataToUse.harvestsPerYear).sort();
      
      chartsHtml = `
        <h3>Analytics Charts${userToPrint ? ` - ${escapeHtml(userToPrint.name)}` : ''}</h3>
        <div class="chart-container">
          <h4>Harvests Per Day (Last 7 Days)${userToPrint ? ` - ${escapeHtml(userToPrint.name)}` : ''}</h4>
          ${lineChartImage ? `<img src="${lineChartImage}" alt="Harvests Per Day Chart" />` : ""}
          ${generateChartTableHtml(dataToUse.dayLabels || ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], dataToUse.harvestsPerDay)}
        </div>
        <div class="chart-container">
          <h4>Harvests Per Month (Last 12 Months)${userToPrint ? ` - ${escapeHtml(userToPrint.name)}` : ''}</h4>
          ${barChartImage ? `<img src="${barChartImage}" alt="Harvests Per Month Chart" />` : ""}
          ${generateChartTableHtml(dataToUse.monthLabels || ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], dataToUse.harvestsPerMonth)}
        </div>
        <div class="chart-container">
            <h4>Harvests Per Year${userToPrint ? ` - ${escapeHtml(userToPrint.name)}` : ''}</h4>
            ${yearlyChartImage ? `<img src="${yearlyChartImage}" alt="Harvests Per Year Chart" />` : ""}
            ${generateChartTableHtml(yearLabels, yearLabels.map((year) => dataToUse.harvestsPerYear[year]))}
        </div>
        <div class="chart-container">
          <h4>Crop Distribution${userToPrint ? ` - ${escapeHtml(userToPrint.name)}` : ''}</h4>
          ${pieChartImage ? `<img src="${pieChartImage}" alt="Crop Distribution Chart" />` : ""}
          ${generatePieChartTableHtml(dataToUse.cropDistribution)}
        </div>
      `;
    }

    return `
      <html>
        <head>
          <title>${escapeHtml(title)}</title>
          <style>
            @page { margin: 16mm; }
            body { margin: 0; font: 12pt Arial, sans-serif; color: #222; }
            h2, h3, h4 { color: #316109; margin: 20px 0 10px; }
            h2 { font-size: 24pt; }
            h3 { font-size: 18pt; }
            h4 { font-size: 14pt; }
            p { margin: 5px 0; }
            .report-table { width: 100%; border-collapse: collapse; margin: 15px 0 25px; page-break-inside: auto; }
            .report-table th, .report-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .report-table th { background: #f2f2f2; }
            .report-table tbody tr { page-break-inside: avoid; }
            .chart-data-table { width: 60%; margin-top: 10px; }
            .chart-container { margin-bottom: 24px; page-break-inside: avoid; }
            .chart-container img { display: block; width: min(100%, 700px); max-height: 360px; object-fit: contain; margin: 0 auto; }
            @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          ${tableHtml}
          ${chartsHtml}
        </body>
      </html>
    `;
  };

  const openPrintWindow = (html) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setReportError("Allow pop-ups in your browser to print reports.");
      return false;
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    const waitForImages = Promise.all(
      Array.from(printWindow.document.images, (image) =>
        image.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
            })
      )
    );

    void Promise.all([waitForImages, printWindow.document.fonts?.ready]).then(() => {
      printWindow.requestAnimationFrame(() => {
        printWindow.focus();
        printWindow.print();
      });
    }).catch((error) => {
      console.error("Error preparing report for printing:", error);
      setReportError("Unable to prepare the report for printing. Please try again.");
      printWindow.close();
    });
    return true;
  };

  const handlePrint = () => {
    setReportError("");
    if (!analyticsData) {
      setReportError("Report data is not available yet. Load the reports before printing.");
      return;
    }

    try {
      openPrintWindow(generateReportHtml(null));
    } catch (error) {
      console.error("Error generating overall report:", error);
      setReportError("Unable to generate the overall report. Please try again.");
    }
  };

  const handlePrintUser = async (user) => {
    setReportError("");
    setUserReportLoading(true);
    try {
      const userAnalytics = await generateUserSpecificAnalytics(user.uid);

      const userReportHtml = `
          <html>
            <head>
              <title>${escapeHtml(user.name)}'s Report</title>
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
              <h2>${escapeHtml(user.name)}'s Report</h2>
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
                    <td>${escapeHtml(user.name)}</td>
                    <td>${escapeHtml(user.email)}</td>
                    <td>${escapeHtml(user.createdAt)}</td>
                    <td>${escapeHtml(user.harvested)}</td>
                  </tr>
                </tbody>
              </table>
              
              <h3>Analytics Data - ${escapeHtml(user.name)}</h3>
              
              <h4>Harvests Per Day (Last 7 Days) - ${escapeHtml(user.name)}</h4>
              ${generateChartTableHtml(userAnalytics.dayLabels, userAnalytics.harvestsPerDay)}
              
              <h4>Harvests Per Month (Last 12 Months) - ${escapeHtml(user.name)}</h4>
              ${generateChartTableHtml(userAnalytics.monthLabels, userAnalytics.harvestsPerMonth)}
              
              <h4>Harvests Per Year - ${escapeHtml(user.name)}</h4>
              ${generateChartTableHtml(Object.keys(userAnalytics.harvestsPerYear).sort(), Object.values(userAnalytics.harvestsPerYear))}
              
              <h4>Crop Distribution - ${escapeHtml(user.name)}</h4>
              ${generatePieChartTableHtml(userAnalytics.cropDistribution)}
            </body>
          </html>
        `;
        
      openPrintWindow(userReportHtml);
    } catch (error) {
      console.error("Error generating user report:", error);
      setReportError("Unable to generate this user's report. Check Firestore access and try again.");
    } finally {
      setUserReportLoading(false);
    }
  };

  const handleLogoutClick = (e) => {
    e.preventDefault();
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    try {
      await signOut(auth_admin);
      localStorage.removeItem("adminInfo");
      window.location.href = "/";
    } catch (error) {
      console.error("Error signing out:", error);
      setReportError("Unable to log out. Please try again.");
      setShowLogoutModal(false);
    }
  };

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  return (
    <div className="dashboard-container reports-container">
      {/* Hamburger Menu */}
      <button 
        className={`hamburger-menu ${sidebarOpen ? "hidden" : ""}`}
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
        <button
          className="sidebar-close"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          ×
        </button>
        <Link className="dashboard-brand" to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <span className="dashboard-brand-mark"><ReportsIcon name="leaf" /></span>
          <span>
            <strong>CropsGuide</strong>
            <small>Admin Portal</small>
          </span>
        </Link>

        <nav className="dashboard-nav" aria-label="Main navigation">
          <Link className="dashboard-nav-item" to="/dashboard" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="home" /><span>Dashboard</span>
          </Link>
          <Link className="dashboard-nav-item" to="/usermanage" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="users" /><span>Manage Accounts</span>
          </Link>
          <Link className="dashboard-nav-item" to="/usercontent" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="leaf" /><span>Manage Crop Guides</span>
          </Link>
          <Link className="dashboard-nav-item" to="/managecropcontents" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="crop" /><span>Manage Crop</span>
          </Link>
          <Link className="dashboard-nav-item" to="/logs" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="activity" /><span>Activity Log</span>
          </Link>
          <Link className="dashboard-nav-item active" to="/reports" onClick={() => setSidebarOpen(false)}>
            <ReportsIcon name="chart" /><span>Reports</span>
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
            <ReportsIcon name="logout" /><span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="report-main">
        <header className="reports-header">
          <h1>Reports</h1>
          <p>Summaries of all activities</p>
        </header>

        <div className="filter-wrapper">
          <label htmlFor="report-user-filter">User:</label>
          <select
            id="report-user-filter"
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
          >
            <option value="all">All Users</option>
            {registeredAccounts.map((user) => (
              <option key={user.uid} value={user.uid}>{user.name}</option>
            ))}
          </select>

          <label htmlFor="report-start-date">From:</label>
          <input
            id="report-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />

          <label htmlFor="report-end-date">To:</label>
          <input
            id="report-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />

          <button onClick={fetchReports} disabled={reportLoading}>Apply Filters</button>
        </div>

        <div className="reports-searchbar">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="text"
            placeholder="Search for names, emails..."
            aria-label="Search for names or emails"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <section className="reports-records" aria-labelledby="reports-records-title">
          <div className="reports-records-heading">
            <h2 id="reports-records-title">Overall Analytics Records</h2>
            <label className="reports-period-label" htmlFor="report-period">Period:</label>
            <select
              id="report-period"
              className="reports-period"
              value={selectedPeriod}
              onChange={(event) => setSelectedPeriod(event.target.value)}
              aria-label="Filter harvest totals by period"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="all">All Time</option>
            </select>
          </div>

          <div className="table-container">
            <table className="report-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Date Created</th>
                  <th scope="col">Total Harvested (kg)</th>
                </tr>
              </thead>
              <tbody>
                {currentRows.length > 0 ? (
                  currentRows.map((entry) => (
                    <tr
                      key={entry.uid}
                      className="reports-record-row"
                      onClick={() => setViewingUser(entry)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setViewingUser(entry);
                        }
                      }}
                      tabIndex={0}
                      aria-label={`View report for ${entry.name}`}
                    >
                      <td>{entry.name}</td>
                      <td>{entry.email}</td>
                      <td>{entry.createdAt}</td>
                      <td>{entry.harvested}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="reports-empty" colSpan={4}>
                      {reportLoading
                        ? "Loading reports..."
                        : reportError
                        ? "Unable to load report records. Please try again."
                          : "No accounts found."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="reports-table-footer">
            <span className="reports-count">
              Showing {firstVisibleRow}–{lastVisibleRow} of {filteredAndSearchedAccounts.length}
            </span>
            <nav className="pagination" aria-label="Report pages">
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage((page) => page - 1)}
                disabled={currentPage === 1}
                aria-label="Previous page"
              >
                ‹
              </button>
              {visiblePages.map((page) => (
                <button
                  key={page}
                  className={`pagination-btn ${currentPage === page ? "current-page" : ""}`}
                  onClick={() => setCurrentPage(page)}
                  aria-label={`Page ${page}`}
                  aria-current={currentPage === page ? "page" : undefined}
                >
                  {page}
                </button>
              ))}
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage((page) => page + 1)}
                disabled={currentPage === totalPages || totalPages === 0}
                aria-label="Next page"
              >
                ›
              </button>
            </nav>
          </div>
        </section>

        <div className="print-button-wrapper">
          <button
            className="report-print-btn"
            onClick={handlePrint}
            disabled={reportLoading || !analyticsData}
          >
            Print Overall Report
          </button>
        </div>
        {reportError && <p className="reports-error" role="alert">{reportError}</p>}

        {analyticsData && (
          <div className="analytics-grid reports-chart-renderer" aria-hidden="true">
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
                  disabled={userReportLoading}
                >
                  {userReportLoading ? "Preparing Report..." : "Print This User Report"}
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