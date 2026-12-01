import React, { useEffect, useMemo, useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip as ChartTooltip,
  Legend as ChartLegend,
} from "chart.js";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../config/firebase-config";
import "../css/DashboardAnalytics.css";

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  ChartTooltip,
  ChartLegend
);

const locations = [
  "ALFONSO",
  "AMADEO",
  "BACOOR",
  "CARMONA",
  "CAVITE CITY",
  "DASMARINAS",
  "GENERAL EMILIO AGUINALDO",
  "GENERAL MARIANO ALVAREZ",
  "GENERAL TRIAS",
  "IMUS",
  "INDANG",
  "KAWIT",
  "MAGALLANES",
  "MARAGONDON",
  "MENDEZ",
  "NAIC",
  "NOVELETA",
  "ROSARIO",
  "SILANG",
  "TAGAYTAY",
  "TANZA",
  "TERNATE",
  "TRECE MARTIRES",
];

const harvestLocations = [
  "Alfonso",
  "Amadeo",
  "Bacoor",
  "Carmona",
  "Cavite City",
  "Dasmariñas",
  "General Emilio Aguinaldo",
  "General Mariano Alvarez",
  "General Trias",
  "Imus",
  "Indang",
  "Kawit",
  "Magallanes",
  "Maragondon",
  "Mendez",
  "Naic",
  "Noveleta",
  "Rosario",
  "Silang",
  "Tagaytay",
  "Tanza",
  "Ternate",
  "Trece Martires City",
];

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const cropTypes = [
  "Gulay (Vegetables)",
  "Legumbre (Legumes / Pulses)",
  "Pampalasa (Spices and Herbs)",
  "Prutas (Fruits)",
  "Ugat (Root Crops / Tubers)",
];

const colors = [
  "#3d6414",
  "#4caf50",
  "#81c784",
  "#a5d6a7",
  "#c8e6c9",
  "#66bb6a",
  "#388e3c",
  "#1b5e20",
];

const getDate = (value) => {
  if (value?.toDate) return value.toDate();
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const normalizeCropType = (raw) => {
  const value = (raw || "").trim();
  if (cropTypes.includes(value)) return value;
  const key = value.toLowerCase();
  if (key.includes("gulay") || key.includes("vegetable")) return cropTypes[0];
  if (key.includes("legum") || key.includes("pulse")) return cropTypes[1];
  if (key.includes("pampalasa") || key.includes("spice") || key.includes("herb")) return cropTypes[2];
  if (key.includes("prutas") || key.includes("fruit")) return cropTypes[3];
  if (key.includes("ugat") || key.includes("root") || key.includes("tuber")) return cropTypes[4];
  return null;
};

const isWithinDateRange = (date, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  if (!date) return false;

  const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
  const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null;
  return (!from || date >= from) && (!to || date <= to);
};

const DashboardAnalytics = ({ fromDate = "", toDate = "", compact = false }) => {
  const [analytics, setAnalytics] = useState(null);
  const [harvestPeriod, setHarvestPeriod] = useState("Monthly");
  const [totalRegistered, setTotalRegistered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [harvestError, setHarvestError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchAnalytics = async () => {
      setLoading(true);
      setError("");
      setHarvestError("");

      try {
        const usersSnapshot = await getDocs(collection(db, "users"));
        let harvestSnapshot = null;
        try {
          harvestSnapshot = await getDocs(collection(db, "harvested_crops"));
        } catch (fetchError) {
          console.error("Error fetching harvested crop analytics:", fetchError);
          if (active) {
            setHarvestError(
              "Harvest analytics could not be loaded. Check Firestore read access for harvested_crops."
            );
          }
        }

        const now = new Date();
        const byMunicipality = Object.fromEntries(
          locations.map((location) => [location, 0])
        );
        const farmersByLocation = new Map();
        const byMonth = Array(12).fill(0);
        const userLocations = new Map();
        const municipalityCropTotals = Object.fromEntries(
          harvestLocations.map((location) => [
            location,
            Object.fromEntries(cropTypes.map((type) => [type, 0])),
          ])
        );
        const monthlyCropTotals = Object.fromEntries(
          cropTypes.map((type) => [type, Array(12).fill(0)])
        );
        const harvestRecords = [];
        let periodTotal = 0;

        usersSnapshot.forEach((userDoc) => {
          const user = userDoc.data();
          const registrationDate = getDate(user.createdAt);
          const location = (user.location || "").trim();
          const normalizedLocation = location.toUpperCase();
          userLocations.set(userDoc.id, normalizedLocation);
          if (location) {
            const currentLocation = farmersByLocation.get(normalizedLocation);
            farmersByLocation.set(normalizedLocation, {
              name: currentLocation?.name || location,
              value: (currentLocation?.value || 0) + 1,
            });
          }
          if (!registrationDate) return;

          const inSelectedRange = isWithinDateRange(
            registrationDate,
            fromDate,
            toDate
          );
          const isToday = registrationDate.toDateString() === now.toDateString();

          if (inSelectedRange && (fromDate || toDate || isToday)) {
            periodTotal++;
            const municipality = location.toUpperCase();
            if (Object.hasOwn(byMunicipality, municipality)) {
              byMunicipality[municipality]++;
            }
          }

          if (inSelectedRange) {
            byMonth[registrationDate.getMonth()]++;
          }
        });

     harvestSnapshot?.forEach((cropDoc) => {
  const crop = cropDoc.data();
  const cropType = normalizeCropType(crop.cropType || crop.category);
  const location = userLocations.get(crop.userId);
  const harvestedDate = getDate(crop.harvestedDate) || getDate(crop.date);
  const kilos =
    parseFloat(String(crop.harvestedKilos ?? "").replace(/,/g, "")) || 0;

  if ((fromDate || toDate) && !isWithinDateRange(harvestedDate, fromDate, toDate)) {
    return;
  }

  // Weekly / monthly / yearly totals count every harvest, whatever its type
  if (harvestedDate) harvestRecords.push({ date: harvestedDate, kilos });

  // The per-crop-type charts still need a recognised type
  if (!cropType) return;

  const harvestLocation = harvestLocations.find(
    (item) => item.toUpperCase() === location
  );
  if (harvestLocation) {
    municipalityCropTotals[harvestLocation][cropType] += kilos;
  }

  if (harvestedDate) {
    monthlyCropTotals[cropType][harvestedDate.getMonth()] += kilos;
  }
});

        const municipalityChart = {
          labels: harvestLocations,
          datasets: cropTypes.map((type, index) => ({
            label: type,
            data: harvestLocations.map(
              (location) => municipalityCropTotals[location][type]
            ),
            backgroundColor: `rgba(${50 + index * 40}, ${120 + index * 20}, ${180 - index * 20}, 0.7)`,
            borderColor: "rgba(0,0,0,0.3)",
            borderWidth: 1,
          })),
        };
        const monthlyHarvestChart = {
          labels: months,
          datasets: cropTypes.map((type, index) => ({
            label: type,
            data: monthlyCropTotals[type],
            backgroundColor: `rgba(76, 175, 80, ${0.3 + index * 0.1})`,
            borderColor: "rgba(76, 175, 80, 1)",
            borderWidth: 1,
          })),
        };

        if (active) {
          setAnalytics({
            farmersByMunicipality: Object.entries(byMunicipality).map(
              ([name, value]) => ({ name, value })
            ),
            farmersByLocation: [...farmersByLocation.values()],
            farmersByMonth: months.map((name, index) => ({
              name,
              value: byMonth[index],
            })),
            harvestRecords,
            harvestsByMunicipality: harvestSnapshot ? municipalityChart : null,
            harvestsByMonth: harvestSnapshot ? monthlyHarvestChart : null,
            monthlyHarvestTotals: harvestSnapshot
              ? months.map((name, index) => ({
                  name,
                  value: cropTypes.reduce(
                    (total, type) => total + monthlyCropTotals[type][index],
                    0
                  ),
                }))
              : null,
          });
          setTotalRegistered(periodTotal);
        }
      } catch (fetchError) {
        console.error("Error fetching dashboard analytics:", fetchError);
        if (active) setError("Analytics could not be loaded. Please try again later.");
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchAnalytics();
    return () => {
      active = false;
    };
  }, [fromDate, toDate]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: {
          font: { size: window.innerWidth < 768 ? 10 : 12 },
          boxWidth: window.innerWidth < 768 ? 12 : 18,
        },
      },
    },
    scales: {
      x: {
        ticks: {
          font: { size: window.innerWidth < 768 ? 8 : 10 },
          maxRotation: window.innerWidth < 768 ? 45 : 0,
        },
      },
      y: {
        beginAtZero: true,
        ticks: { font: { size: window.innerWidth < 768 ? 8 : 10 } },
      },
    },
  };

  const compactHarvestTotals = useMemo(() => {
    if (!analytics?.harvestRecords) return [];
    const now = new Date();
    const recordsByPeriod = new Map();
    const periodCount =
      harvestPeriod === "Weekly" ? 7 : harvestPeriod === "Yearly" ? 5 : 12;

    for (let offset = periodCount - 1; offset >= 0; offset--) {
      if (harvestPeriod === "Weekly") {
        const date = new Date(now);
        date.setHours(0, 0, 0, 0);
        date.setDate(now.getDate() - offset);
        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        recordsByPeriod.set(key, {
          name: date.toLocaleDateString("en-US", { weekday: "short" }),
          value: 0,
        });
      } else if (harvestPeriod === "Yearly") {
        const year = now.getFullYear() - offset;
        recordsByPeriod.set(String(year), { name: String(year), value: 0 });
      } else {
        const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        const key = `${date.getFullYear()}-${date.getMonth()}`;
        recordsByPeriod.set(key, {
          name: date.toLocaleDateString("en-US", { month: "short" }),
          value: 0,
        });
      }
    }

    analytics.harvestRecords.forEach(({ date, kilos }) => {
      let key;
      if (harvestPeriod === "Weekly") {
        key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      } else if (harvestPeriod === "Yearly") {
        key = String(date.getFullYear());
      } else {
        key = `${date.getFullYear()}-${date.getMonth()}`;
      }
      const period = recordsByPeriod.get(key);
      if (period) period.value += kilos;
    });

    return [...recordsByPeriod.values()];
  }, [analytics, harvestPeriod]);

  if (compact) {
    const farmersByLocation = analytics?.farmersByLocation.filter(
      (location) => location.value > 0
    ) || [];
    const compactHarvestChart = {
      labels: compactHarvestTotals.map((period) => period.name),
      datasets: [
        {
          label: "Harvested (kg)",
          data: compactHarvestTotals.map((period) => period.value),
          backgroundColor: "#566f4b",
          borderRadius: 4,
          maxBarThickness: 26,
        },
      ],
    };
    const compactChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
          labels: { color: "#536c48", boxWidth: 8, font: { size: 9 } },
        },
        tooltip: {
          callbacks: {
            label: (context) => `${context.parsed.y.toLocaleString()} kg`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: "#536c48",
            font: { size: 9 },
            maxRotation: 55,
            minRotation: 35,
          },
        },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(86, 111, 75, 0.12)" },
          ticks: {
            color: "#536c48",
            font: { size: 9 },
            callback: (value) => `${Number(value).toLocaleString()} kg`,
          },
        },
      },
    };

    return (
      <section className="dashboard-compact-analytics" aria-label="Farm and harvest charts">
        {error ? (
          <p className="dashboard-compact-message" role="alert">{error}</p>
        ) : loading || !analytics ? (
          <p className="dashboard-compact-message">Loading dashboard charts...</p>
        ) : (
          <div className="dashboard-compact-chart-grid">
            <article className="dashboard-compact-chart-card">
              <h2>Per Sitio</h2>
              {farmersByLocation.length === 0 ? (
                <p className="dashboard-compact-empty">No registered farmers with a location.</p>
              ) : (
                <div className="dashboard-compact-pie-layout">
                  <div className="dashboard-compact-pie">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={farmersByLocation}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius="48%"
                        >
                          {farmersByLocation.map((entry, index) => (
                            <Cell key={entry.name} fill={colors[index % colors.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="dashboard-compact-legend">
                    {farmersByLocation.map((entry, index) => (
                      <li key={entry.name}>
                        <span
                          className="dashboard-compact-legend-dot"
                          style={{ backgroundColor: colors[index % colors.length] }}
                        />
                        <span>{entry.name}</span>
                        <strong>{entry.value}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
            <article className="dashboard-compact-chart-card dashboard-compact-harvest-card">
              <div className="dashboard-compact-chart-heading">
                <h2>Crops Harvested</h2>
                <select
                  aria-label="Harvest chart period"
                  value={harvestPeriod}
                  onChange={(event) => setHarvestPeriod(event.target.value)}
                >
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Yearly">Yearly</option>
                </select>
              </div>
              {harvestError ? (
                <p className="dashboard-compact-message" role="alert">
                  {harvestError}
                </p>
              ) : (
                <>
                  <div className="dashboard-compact-bar">
                    <Bar data={compactHarvestChart} options={compactChartOptions} />
                  </div>
                  {compactHarvestTotals.length > 0 && (
                    <p className="dashboard-compact-period-total">
                      Total harvested:{" "}
                      <strong>
                        {compactHarvestTotals
                          .reduce((total, period) => total + period.value, 0)
                          .toLocaleString()}{" "}
                        kg
                      </strong>
                    </p>
                  )}
                </>
              )}
            </article>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="dashboard-analytics-report" aria-labelledby="dashboard-analytics-title">
      <header className="dashboard-analytics-report-heading">
        <div>
          <h2 id="dashboard-analytics-title">Farm &amp; Harvest Analytics</h2>
          <p>Farmer registrations and harvested crops for the selected period.</p>
        </div>
        <span className="dashboard-period-total">
          Registered in period: <strong>{totalRegistered}</strong>
        </span>
      </header>

      {error ? (
        <p className="dashboard-analytics-message" role="alert">{error}</p>
      ) : loading || !analytics ? (
        <p className="dashboard-analytics-message">Loading analytics...</p>
      ) : (
        <>
          {harvestError && (
            <p className="dashboard-analytics-message" role="alert">
              {harvestError}
            </p>
          )}
          <div className="dashboard-chart-group">
            <div className="dashboard-chart-group-heading">
              <span className="dashboard-chart-group-icon" aria-hidden="true">01</span>
              <div>
                <h3>Farmer Registrations</h3>
                <p>Explore farmer distribution by municipality and month.</p>
              </div>
            </div>
            <div className="dashboard-chart-grid dashboard-pie-grid">
              <article className="dashboard-chart-card">
                <div className="dashboard-chart-card-heading">
                  <h4>By Municipality</h4>
                  <span>Farmers by location</span>
                </div>
                <div className="chart-legend-container">
                  <div className="pie-wrapper">
                    <PieChart width={250} height={250}>
                      <Pie
                        data={analytics.farmersByMunicipality}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={112}
                      >
                        {analytics.farmersByMunicipality.map((entry, index) => (
                          <Cell key={entry.name} fill={colors[index % colors.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </div>
                  <div className="legend-wrapper">
                    {analytics.farmersByMunicipality.map((entry, index) => (
                      <div key={entry.name} className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: colors[index % colors.length] }}
                        />
                        <span className="legend-label">{entry.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
              <article className="dashboard-chart-card">
                <div className="dashboard-chart-card-heading">
                  <h4>By Month</h4>
                  <span>Farmer registrations across the year</span>
                </div>
                <div className="chart-legend-container">
                  <div className="pie-wrapper">
                    <PieChart width={250} height={250}>
                      <Pie
                        data={analytics.farmersByMonth}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={112}
                      >
                        {analytics.farmersByMonth.map((entry, index) => (
                          <Cell key={entry.name} fill={colors[index % colors.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </div>
                  <div className="legend-wrapper">
                    {analytics.farmersByMonth.map((entry, index) => (
                      <div key={entry.name} className="legend-item">
                        <span
                          className="legend-dot"
                          style={{ backgroundColor: colors[index % colors.length] }}
                        />
                        <span className="legend-label">{entry.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            </div>
          </div>

          <div className="dashboard-chart-group">
            <div className="dashboard-chart-group-heading">
              <span className="dashboard-chart-group-icon" aria-hidden="true">02</span>
              <div>
                <h3>Harvest Insights</h3>
                <p>Compare harvested crop volumes across locations and months.</p>
              </div>
            </div>
            <div className="dashboard-chart-grid">
              <article className="dashboard-chart-card dashboard-harvest-card">
                <div className="dashboard-chart-card-heading">
                  <h4>By Municipality</h4>
                  <span>Harvested crops across Cavite</span>
                </div>
                {analytics.harvestsByMunicipality ? (
                  <div className="chart-container">
                    <Bar data={analytics.harvestsByMunicipality} options={chartOptions} />
                  </div>
                ) : (
                  <p className="dashboard-analytics-message" role="alert">
                    {harvestError}
                  </p>
                )}
              </article>
              <article className="dashboard-chart-card dashboard-harvest-card">
                <div className="dashboard-chart-card-heading">
                  <h4>By Month</h4>
                  <span>Harvested crop types throughout the year</span>
                </div>
                {analytics.harvestsByMonth ? (
                  <div className="chart-container">
                    <Bar data={analytics.harvestsByMonth} options={chartOptions} />
                  </div>
                ) : (
                  <p className="dashboard-analytics-message" role="alert">
                    {harvestError}
                  </p>
                )}
              </article>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default DashboardAnalytics;
